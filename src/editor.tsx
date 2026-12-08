/**
 * Shared Lexical input for the board's composers.
 *
 * The shell seeds `react` and `react-dom` but not `lexical`, so this module's
 * dependency travels inside the plugin bundle (see tsdown.config.ts). It exists
 * because a textarea cannot hold anything inline: the board's quotes have to sit
 * in the text they will travel with, the way the Session composer's do.
 *
 * One quote is a block-level decorator whose prompt text is the blockquote
 * Markdown, so the composed draft is ordinary text — no second payload has to
 * ride beside it.
 */
import { useCallback, useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react'
import {
  $createParagraphNode, $createTextNode, $getRoot, $getSelection, $isParagraphNode, $isRangeSelection,
  $getNodeByKey, $isElementNode, $isTextNode, COMMAND_PRIORITY_CRITICAL, DecoratorNode, KEY_ENTER_COMMAND,
  $isDecoratorNode, createEditor,
} from 'lexical'
import type { LexicalEditor, LexicalNode, SerializedLexicalNode, Spread } from 'lexical'
import { registerPlainText } from '@lexical/plain-text'
import { createEmptyHistoryState, registerHistory } from '@lexical/history'

/** Serialized form of one quote block inside the editor state. */
export type SerializedQuoteBlock = Spread<{ markdown: string; label: string }, SerializedLexicalNode>

/** What one picked reference, session, workspace, skill, or command is. */
export interface InlineChip {
  /** Source of the pick; decides the chip's tint. */
  kind: 'file' | 'session' | 'workspace' | 'command' | 'skill'
  /** Text the prompt carries for this pick, e.g. `@src/app.ts`. */
  text: string
  /** What the chip shows; defaults to the prompt text. */
  label?: string
}

/** Serialized form of one inline chip. */
export type SerializedChip = Spread<{ kind: InlineChip['kind']; text: string; label: string }, SerializedLexicalNode>

/**
 * Editor behind each editable surface.
 *
 * A decorator builds its own DOM, so its remove control has no editor argument;
 * the surface it renders inside is the only link back, and that is what this
 * table records.
 */
const editorOfSurface = new WeakMap<HTMLElement, LexicalEditor>()

/** Update tag that keeps a programmatic rewrite from scrolling the page. */
const SKIP_SCROLL = 'skip-scroll-into-view'

/**
 * One-line chip face for a quoted excerpt.
 *
 * The whole excerpt stays in the chip: how much of it fits is the chip's width
 * to decide, so the same quote reads the same here as in a Session composer,
 * and the hover title carries the rest.
 */
function quoteLabel(text: string): string {
  return text.replace(/\s+/gu, ' ').trim()
}

/**
 * One quoted excerpt, as a block of its own above the typed text.
 *
 * Its `getTextContent()` is the blockquote Markdown, so the whole draft reads
 * back as one plain string that already carries the quotes where they belong.
 */
class QuoteBlockNode extends DecoratorNode<HTMLElement> {
  __markdown: string
  __label: string

  __remove: string

  constructor(markdown: string, label: string, remove: string, key?: string) {
    super(key)
    this.__markdown = markdown
    this.__label = label
    this.__remove = remove
  }

  static override getType(): string {
    return 'board-quote'
  }

  static override clone(node: QuoteBlockNode): QuoteBlockNode {
    return new QuoteBlockNode(node.__markdown, node.__label, node.__remove, node.__key)
  }

  static override importJSON(json: SerializedQuoteBlock): QuoteBlockNode {
    return new QuoteBlockNode(json.markdown, json.label, '')
  }

  override exportJSON(): SerializedQuoteBlock {
    return { ...super.exportJSON(), type: 'board-quote', version: 1, markdown: this.__markdown, label: this.__label }
  }

  override getTextContent(): string {
    // One blank line after the quote keeps the ask out of the blockquote when
    // the transcript renders it as Markdown, and separates two stacked quotes.
    return `${this.__markdown}\n\n`
  }

  override createDOM(): HTMLElement {
    const block = document.createElement('div')
    block.className = 'db-quote-block'
    block.dataset.quoteBlock = 'true'
    // The chip clips a long excerpt, so the hover title is where it reads whole.
    block.title = this.__label
    const body = document.createElement('span')
    body.className = 'db-quote-block-text'
    body.textContent = this.__label
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'db-quote-block-x'
    remove.setAttribute('aria-label', this.__remove)
    remove.title = this.__remove
    remove.textContent = '×'
    // Dismissing the chip must not pull the caret out of the draft, and the
    // removal itself has to run inside an editor update.
    remove.addEventListener('mousedown', (event) => {
      event.preventDefault()
      event.stopPropagation()
    })
    remove.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      const host = block.closest('[data-lexical-editor]')
      const owner = host === null ? undefined : editorOfSurface.get(host as HTMLElement)
      if (owner === undefined) return
      // A node object is only valid inside the update that owns it, so the key
      // is what travels from the click handler into the callback.
      const key = this.getKey()
      owner.update(() => { $getNodeByKey(key)?.remove() })
    })
    block.append(body, remove)
    return block
  }

  override updateDOM(): false {
    return false
  }

  override isInline(): false {
    return false
  }

  override isIsolated(): true {
    return true
  }

  override decorate(): HTMLElement {
    return this.createDOM()
  }
}

/**
 * The editable surface, with the editor instance reachable from the DOM.
 *
 * jsdom cannot produce real contenteditable keystrokes, so the smoke run drives
 * the editor directly through this handle instead of faking input events.
 */
interface EditorHost extends HTMLElement {
  __boardEditor?: LexicalEditor
  __boardInput?: BoardInputHandle
}

/**
 * One picked reference, held as a single unit the caret cannot walk into.
 *
 * Its `getTextContent()` is the token the prompt carries, so a chip changes how
 * a pick looks, never what the model reads.
 */
class ChipNode extends DecoratorNode<HTMLElement> {
  __kind: InlineChip['kind']
  __text: string
  __label: string

  constructor(kind: InlineChip['kind'], text: string, label: string, key?: string) {
    super(key)
    this.__kind = kind
    this.__text = text
    this.__label = label
  }

  static override getType(): string {
    return 'board-chip'
  }

  static override clone(node: ChipNode): ChipNode {
    return new ChipNode(node.__kind, node.__text, node.__label, node.__key)
  }

  static override importJSON(json: SerializedChip): ChipNode {
    return new ChipNode(json.kind, json.text, json.label)
  }

  override exportJSON(): SerializedChip {
    return {
      ...super.exportJSON(), type: 'board-chip', version: 1, kind: this.__kind, text: this.__text, label: this.__label,
    }
  }

  override getTextContent(): string {
    return this.__text
  }

  override createDOM(): HTMLElement {
    const chip = document.createElement('span')
    chip.className = `db-chip is-${this.__kind}`
    chip.dataset.chip = this.__kind
    chip.textContent = this.__label
    chip.title = this.__text
    // The caret may sit beside a chip but never inside it.
    chip.contentEditable = 'false'
    return chip
  }

  override updateDOM(): false {
    return false
  }

  override isInline(): true {
    return true
  }

  override isKeyboardSelectable(): true {
    return true
  }

  override decorate(editor: LexicalEditor): HTMLElement {
    const chip = this.createDOM()
    chip.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      const key = this.getKey()
      // Backspace-like removal from one click, so a wrong pick costs nothing.
      editor.update(() => { $getNodeByKey(key)?.remove() })
    })
    return chip
  }
}

/** One composer's editor instance, exposed to the component that owns the draft. */
export interface BoardInputHandle {
  /** Put the caret in the editable area. */
  focus(): void
  /** Plain-text offset of the caret, matching the draft string. */
  caret(): number
  /**
   * Text of the paragraph the caret is in, with the caret's offset inside it.
   *
   * Trigger menus read this instead of the whole draft: a candidate token can
   * only be typed in the paragraph being edited.
   */
  paragraph(): { text: string; caret: number } | null
  /**
   * Replace a range of the caret's paragraph with one atomic chip.
   * @param start - offset inside {@link paragraph}.
   * @param end - offset inside {@link paragraph}.
   * @param chip - the pick; `null` deletes the range instead.
   */
  replaceWithChip(start: number, end: number, chip: InlineChip | null): void
  /**
   * Replace a range of the caret's paragraph with plain text.
   * @param start - offset inside {@link paragraph}.
   * @param end - offset inside {@link paragraph}.
   * @param value - text to insert; empty deletes the range.
   */
  replaceWithText(start: number, end: number, value: string): void
  /** Add one quoted excerpt at the caret, where the next line of the ask goes. */
  insertQuote(text: string): void
  /** Current draft text: quotes and typing, exactly what a prompt would carry. */
  text(): string
  /** Replace the whole draft with plain text (used when restoring a saved draft). */
  setText(text: string): void
  /** Add text after whatever the draft already holds, at the end. */
  append(text: string): void
}

/** Props shared by every place the board edits text. */
export interface BoardInputProps {
  /** Text the editor starts with; later changes are pushed through `onChange`. */
  initialText: string
  placeholder: string
  /** Fires on every edit with the draft text, caret offset, and caret paragraph. */
  onChange(text: string, caret: number, paragraph: { text: string; caret: number } | null): void
  /** ⌘/Ctrl + Enter. */
  onSubmit(): void
  /** Files dropped or pasted onto the box. */
  onFiles?(files: readonly File[]): void
  /** Refuses edits, e.g. while the answer is already on its way. */
  disabled?: boolean
  /** Class applied to the editable surface, so each box keeps its own metrics. */
  className?: string
  /** Class applied to the surrounding box. */
  boxClassName?: string
  /** Minimum height of the editable surface, in the box's own units. */
  minHeight?: number
  /** Placeholder text announced when the draft is empty. */
  label?: string
  /** Accessible name of the chip's remove control. */
  removeQuoteLabel?: string
  /** Keys the owning box handles itself, such as a candidate menu. */
  onKeyDown?(event: React.KeyboardEvent<HTMLDivElement>): void
  /**
   * Enter, arbitrated before the editor turns it into a line break.
   *
   * A candidate menu owns Enter while it is open, and only this hook runs
   * before the plain-text extension inserts the break, so the box has to answer
   * here rather than from a DOM key listener.
   * @param event - the keydown that carried Enter.
   * @returns whether the box consumed the key.
   */
  onEnter?(event: KeyboardEvent): boolean
}

/** Quote Markdown for one excerpt, matching the board's own fallback. */
function quoteMarkdown(text: string): string {
  return text.replace(/\r\n?/gu, '\n').split('\n').map(line => `> ${line}`).join('\n')
}

/** Split a stored draft into paragraphs, keeping blank lines. */
function seedParagraphs(text: string): void {
  const root = $getRoot()
  root.clear()
  for (const line of text.split('\n')) {
    const paragraph = $createParagraphNode()
    if (line.length > 0) paragraph.append($createTextNode(line))
    root.append(paragraph)
  }
  if (root.getChildrenSize() === 0) root.append($createParagraphNode())
}

/**
 * Plain-text offset of the caret, counting the same string the draft reports.
 *
 * Chips contribute their prompt text here, so the offsets a trigger scan sees
 * agree with the text the prompt would carry.
 * @returns the offset, or the end of the draft when the caret is elsewhere.
 */
function $caretOffset(): number {
  const selection = $getSelection()
  const root = $getRoot()
  const blocks = root.getChildren()
  let offset = 0
  const anchor = $isRangeSelection(selection) ? selection.anchor : null
  for (const [index, block] of blocks.entries()) {
    // A quote block is a decorator: it owns text but no children to walk.
    if ($isDecoratorNode(block)) {
      if (anchor !== null && block.getKey() === anchor.key) return offset
      offset += block.getTextContent().length
      if (index < blocks.length - 1) offset += 1
      continue
    }
    // Root children are paragraphs or this module's own block decorator; the
    // decorator was handled above, so what is left walks like an element.
    const children = $isElementNode(block) ? block.getChildren() : []
    for (const child of children) {
      if (anchor !== null && child.getKey() === anchor.key) {
        return offset + (anchor.type === 'text' ? anchor.offset : child.getTextContent().length)
      }
      offset += child.getTextContent().length
    }
    // An element-level caret sits after this block's text, not before it.
    if (anchor !== null && block.getKey() === anchor.key) return offset + block.getTextContentSize()
    if (index < blocks.length - 1) offset += 1
  }
  return offset
}

/** The paragraph the caret sits in, or null when the caret is elsewhere. */
function $caretParagraph(): { text: string; caret: number } | null {
  const selection = $getSelection()
  if (!$isRangeSelection(selection)) return null
  const node = selection.anchor.getNode()
  const paragraph = $isParagraphNode(node) ? node : node.getParent()
  if (paragraph === null || !$isParagraphNode(paragraph)) return null
  let offset = 0
  for (const child of paragraph.getChildren()) {
    if (child.getKey() === selection.anchor.key) {
      offset += selection.anchor.type === 'text' ? selection.anchor.offset : child.getTextContent().length
      return { text: paragraph.getTextContent(), caret: offset }
    }
    offset += child.getTextContent().length
  }
  return { text: paragraph.getTextContent(), caret: paragraph.getTextContentSize() }
}

/**
 * Replace a range of one paragraph with a chip, or delete it.
 *
 * The range always comes from a typed trigger token, so it only ever covers
 * text runs; a chip inside it is dropped with them.
 * @param start - offset inside the paragraph's text.
 * @param end - offset inside the paragraph's text.
 * @param replacement - node to put in the range, or null to delete it.
 * @returns whether the caret's paragraph was edited.
 */
function $replaceParagraphRange(
  start: number,
  end: number,
  replacement: LexicalNode | null,
): boolean {
  const target = $caretParagraph()
  if (target === null) return false
  const selection = $getSelection()
  if (!$isRangeSelection(selection)) return false
  const node = selection.anchor.getNode()
  const paragraph = $isParagraphNode(node) ? node : node.getParent()
  if (paragraph === null || !$isParagraphNode(paragraph)) return false

  const from = Math.max(0, Math.min(start, target.text.length))
  const to = Math.max(from, Math.min(end, target.text.length))
  const parts: LexicalNode[] = []
  let placed = replacement === null
  let offset = 0
  for (const child of paragraph.getChildren()) {
    const size = child.getTextContent().length
    const childStart = offset
    const childEnd = offset + size
    offset = childEnd
    if (childEnd <= from || childStart >= to) {
      parts.push(child)
      continue
    }
    if (!$isTextNode(child)) {
      if (!placed) { parts.push(replacement as ChipNode); placed = true }
      continue
    }
    const text = child.getTextContent()
    const before = text.slice(0, Math.max(0, from - childStart))
    const after = text.slice(Math.min(text.length, Math.max(0, to - childStart)))
    if (before.length > 0) parts.push($createTextNode(before))
    if (!placed) { parts.push(replacement as ChipNode); placed = true }
    if (after.length > 0) parts.push($createTextNode(after))
  }
  if (!placed) parts.push(replacement as ChipNode)
  paragraph.clear()
  for (const part of parts) paragraph.append(part)
  // An element-level caret after the pick needs no text rect, and leaves the
  // trigger scan reading the rewritten paragraph's end.
  paragraph.selectEnd()
  return true
}

/**
 * Put the caret at the end of the paragraph holding one plain-text offset.
 *
 * Element-level selection is deliberate: it needs no text rect, so a host
 * without layout still lands the caret in the right block.
 * @param offset - plain-text offset to land on; `Infinity` means the draft end.
 */
function $selectParagraphAt(offset: number): void {
  const blocks = $getRoot().getChildren()
  let remaining = offset
  for (const [index, block] of blocks.entries()) {
    if ($isParagraphNode(block)) {
      const size = block.getTextContentSize()
      if (remaining <= size) { block.selectEnd(); return }
      remaining -= size
    }
    if (index < blocks.length - 1) {
      if (remaining === 0) { block.selectEnd(); return }
      remaining -= 1
    }
  }
  const last = blocks[blocks.length - 1]
  if (last !== undefined) last.selectEnd()
}

/**
 * Leave the caret on the first line below an inserted quote block.
 *
 * A decorator is a block, so it cannot share a paragraph: the block that
 * followed the caret becomes the line typing continues on, and a draft that
 * ended at the quote gets a fresh paragraph for it.
 * @param block - the quote block just inserted.
 */
function $caretBelow(block: LexicalNode): void {
  const inserted = block.getLatest()
  const next = inserted.getNextSibling()
  if ($isParagraphNode(next)) {
    next.selectStart()
    return
  }
  const paragraph = $createParagraphNode()
  if (next === null) $getRoot().append(paragraph)
  else next.insertBefore(paragraph)
  paragraph.selectStart()
}

/**
 * Insert one quote block where the caret is.
 *
 * A block cannot live inside a paragraph, so inserting at the caret splits it:
 * the text above the caret stays, the quote follows it, and the text below
 * continues in a paragraph underneath the quote.
 * @param block - the quote block to insert.
 */
function $insertQuoteAtCaret(block: QuoteBlockNode): void {
  const selection = $getSelection()
  if (!$isRangeSelection(selection)) {
    // No caret yet, so this box was never focused: the draft's end is where
    // typing would go. An empty last paragraph is the line below the quote.
    const root = $getRoot()
    const tail = root.getLastChild()
    if ($isParagraphNode(tail) && tail.getTextContentSize() === 0) {
      tail.insertBefore(block)
      tail.selectStart()
      return
    }
    root.append(block)
    const paragraph = $createParagraphNode()
    root.append(paragraph)
    paragraph.selectStart()
    return
  }
  // The selection's own insert splits the paragraph at the caret and puts the
  // block between the halves, which is the position the user is typing in.
  selection.insertNodes([block])
  $caretBelow(block)
}

/**
 * Persistent editor bound to one board draft.
 *
 * The component keeps the draft's plain text in React state so the owner's
 * submit/disabled logic stays a string check; the editor itself is the source of
 * truth for where quotes and typing sit.
 */
export const BoardInput = forwardRef<BoardInputHandle, BoardInputProps>(function BoardInput(props, ref) {
  const {
    initialText, placeholder, onChange, onSubmit, onFiles, disabled, className, boxClassName, minHeight, label,
    onKeyDown, onEnter, removeQuoteLabel,
  } = props
  const [editor] = useState<LexicalEditor>(() => createEditor({
    namespace: 'dsh-dispatch-board',
    nodes: [QuoteBlockNode, ChipNode],
    onError: (error: Error) => { throw error },
  }))
  const [empty, setEmpty] = useState(initialText.trim().length === 0)
  const [historyState] = useState(() => createEmptyHistoryState())
  const surface = useRef<HTMLDivElement | null>(null)
  const latest = useRef({ onChange, onSubmit, onEnter })
  latest.current = { onChange, onSubmit, onEnter }

  // The editable surface attaches once; the editor keeps it for the component's
  // lifetime, and the shell's DOM is the only one it ever sees.
  useEffect(() => {
    const element = surface.current
    editor.setRootElement(element)
    if (element !== null) {
      editorOfSurface.set(element, editor)
      ;(element as EditorHost).__boardEditor = editor
    }
    return () => { editor.setRootElement(null) }
  }, [editor])

  useEffect(() => {
    editor.update(() => { seedParagraphs(initialText) }, { discrete: true })
    // Seeded once: later drafts arrive through `setText`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor])

  // A keystroke is handled by this registration, not by the browser: the editor
  // cancels the native insertion and dispatches `CONTROLLED_TEXT_INSERTION_COMMAND`,
  // and nothing else answers that command.
  useEffect(() => registerPlainText(editor), [editor])

  // Undo is the editor's own history now that it owns the DOM: the browser's
  // native undo would fight the reconciler instead of removing what was typed.
  useEffect(() => registerHistory(editor, historyState, 1000), [editor, historyState])

  useEffect(() => editor.registerUpdateListener(({ editorState }) => {
    editorState.read(() => {
      const text = $getRoot().getTextContent()
      setEmpty(text.trim().length === 0)
      latest.current.onChange(text, $caretOffset(), $caretParagraph())
    })
  }), [editor])

  // Enter belongs to the box before the editor sees it: the plain-text
  // extension answers the same command at editor priority by inserting a line
  // break, and that break would rewrite the draft under a menu that is about to
  // consume the key.
  useEffect(() => editor.registerCommand(KEY_ENTER_COMMAND, (event: KeyboardEvent | null) => {
    if (event === null) return false
    if (event.metaKey || event.ctrlKey) {
      event.preventDefault()
      latest.current.onSubmit()
      return true
    }
    const owner = latest.current.onEnter
    if (owner === undefined || !owner(event)) return false
    event.preventDefault()
    return true
  }, COMMAND_PRIORITY_CRITICAL), [editor])

  const text = useCallback(
    () => editor.getEditorState().read(() => $getRoot().getTextContent()),
    [editor],
  )
  const setText = useCallback((value: string) => {
    // Rewriting the draft leaves the caret at its end, which is where typing
    // resumes; a scroll to that point would fight the panel's own focus handling.
    editor.update(() => {
      seedParagraphs(value)
      $selectParagraphAt(Number.POSITIVE_INFINITY)
    }, { discrete: true, tag: SKIP_SCROLL })
  }, [editor])
  const insertQuote = useCallback((value: string) => {
    const trimmed = value.trim()
    if (trimmed.length === 0) return
    editor.update(() => {
      const block = new QuoteBlockNode(quoteMarkdown(trimmed), quoteLabel(trimmed), removeQuoteLabel ?? '')
      $insertQuoteAtCaret(block)
    }, { discrete: true, tag: SKIP_SCROLL })
    editor.focus()
  }, [editor, removeQuoteLabel])

  const append = useCallback((value: string) => {
    editor.update(() => {
      const root = $getRoot()
      const lines = value.split('\n')
      // An empty last paragraph is where typing would have continued, so the
      // first line goes there instead of opening another blank line.
      const tail = root.getLastChild()
      if ($isParagraphNode(tail) && tail.getTextContentSize() === 0 && lines.length > 0) {
        tail.append($createTextNode(lines[0] ?? ''))
        lines.shift()
      }
      for (const line of lines) {
        const paragraph = $createParagraphNode()
        if (line.length > 0) paragraph.append($createTextNode(line))
        root.append(paragraph)
      }
      $selectParagraphAt(Number.POSITIVE_INFINITY)
    }, { discrete: true, tag: SKIP_SCROLL })
    editor.focus()
  }, [editor])

  const caret = useCallback(() => editor.getEditorState().read(() => $caretOffset()), [editor])
  const paragraph = useCallback(
    () => editor.getEditorState().read(() => $caretParagraph()),
    [editor],
  )
  const replaceWithChip = useCallback((start: number, end: number, chip: InlineChip | null) => {
    // Focus first: focusing after the update resets the caret the update placed.
    editor.focus()
    editor.update(() => {
      const node = chip === null ? null : new ChipNode(chip.kind, chip.text, chip.label ?? chip.text)
      $replaceParagraphRange(start, end, node)
    }, { discrete: true, tag: SKIP_SCROLL })
  }, [editor])
  const replaceWithText = useCallback((start: number, end: number, value: string) => {
    editor.focus()
    editor.update(() => {
      $replaceParagraphRange(start, end, value.length === 0 ? null : $createTextNode(value))
    }, { discrete: true, tag: SKIP_SCROLL })
  }, [editor])
  const handle: BoardInputHandle = {
    focus: () => { editor.focus() }, caret, paragraph, replaceWithChip, replaceWithText,
    text, setText, append, insertQuote,
  }
  useImperativeHandle(ref, () => handle, [handle])
  // The same surface for the smoke run, which cannot type into contenteditable.
  useEffect(() => {
    const element = surface.current
    if (element !== null) (element as EditorHost).__boardInput = handle
  })

  const dropFiles = useCallback((files: FileList | null) => {
    if (!files || files.length === 0 || onFiles === undefined) return
    onFiles([...files])
  }, [onFiles])

  return (
    <div className={boxClassName ?? 'db-input-box'}>
      {empty ? <div className="db-input-placeholder" aria-hidden>{placeholder}</div> : null}
      <div
        ref={surface}
        className={className ?? 'db-input'}
        style={minHeight === undefined ? undefined : { minHeight }}
        contentEditable={disabled !== true}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={label ?? placeholder}
        onPaste={(event) => {
          const files = event.clipboardData?.files
          if (files && files.length > 0 && onFiles !== undefined) {
            event.preventDefault()
            dropFiles(files)
          }
        }}
        onKeyDown={onKeyDown}
        onDragOver={event => { if (onFiles !== undefined) event.preventDefault() }}
        onDrop={(event) => {
          if (onFiles === undefined) return
          event.preventDefault()
          dropFiles(event.dataTransfer?.files ?? null)
        }}
      />
    </div>
  )
})

export { QuoteBlockNode }
