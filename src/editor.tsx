/**
 * Shared Lexical input for the board's composers.
 *
 * The shell seeds `react` and `react-dom` but not `lexical`, so this module's
 * dependency travels inside the plugin bundle (see tsdown.config.ts). It exists
 * because a textarea cannot hold anything inline: the board's quotes have to sit
 * in the text they will travel with, the way the Session composer's do.
 *
 * One quote is an inline decorator, exactly like the Session composer's: typing
 * continues after it on the same line. The prompt still carries it as a Markdown
 * blockquote of its own, which `$draftText()` lays out when the draft is read.
 */
import { useCallback, useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react'
import {
  $createParagraphNode, $createTextNode, $getRoot, $getSelection, $isParagraphNode, $isRangeSelection,
  $getNodeByKey, $isElementNode, $isTextNode, COMMAND_PRIORITY_CRITICAL, DecoratorNode, KEY_ENTER_COMMAND,
  createEditor,
} from 'lexical'
import type { LexicalEditor, LexicalNode, SerializedLexicalNode, Spread } from 'lexical'
import { registerPlainText } from '@lexical/plain-text'
import { createEmptyHistoryState, registerHistory } from '@lexical/history'

/** Serialized form of one inline quote inside the editor state. */
export type SerializedQuoteChip = Spread<{ markdown: string; label: string }, SerializedLexicalNode>

/** Serialized form of one inline annotation inside the editor state. */
export type SerializedAnnotationChip = Spread<{ block: string; label: string; shot: boolean }, SerializedLexicalNode>

/** One page annotation a draft carries as an inline chip. */
export interface AnnotationEntry {
  /** Structured block the prompt carries for this annotation. */
  readonly block: string
  /** Short face shown in the draft. */
  readonly label: string
  /** Whether a screenshot travels with it. */
  readonly shot: boolean
  /** Accessible name of the chip's remove control. */
  readonly remove: string
}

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
 * One quoted excerpt, inline in the text it will be sent with.
 *
 * Typing continues after the chip on the same line, the way the Session
 * composer's quote does. Its `getTextContent()` is the blockquote Markdown, so
 * a draft read straight off the tree still carries the quote where it belongs.
 */
class QuoteChipNode extends DecoratorNode<HTMLElement> {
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

  static override clone(node: QuoteChipNode): QuoteChipNode {
    return new QuoteChipNode(node.__markdown, node.__label, node.__remove, node.__key)
  }

  static override importJSON(json: SerializedQuoteChip): QuoteChipNode {
    return new QuoteChipNode(json.markdown, json.label, '')
  }

  override exportJSON(): SerializedQuoteChip {
    return { ...super.exportJSON(), type: 'board-quote', version: 1, markdown: this.__markdown, label: this.__label }
  }

  /** Blockquote Markdown this chip stands for. */
  getQuoteMarkdown(): string {
    return this.__markdown
  }

  override getTextContent(): string {
    // One blank line after the quote keeps the ask out of the blockquote when a
    // plain read of the tree is sent, and separates two quotes. The draft writer
    // lays out the prompt itself, so this only has to keep lines apart.
    return `${this.__markdown}\n\n`
  }

  override createDOM(): HTMLElement {
    const chip = document.createElement('span')
    chip.className = 'db-quote-chip'
    chip.dataset.quoteChip = 'true'
    // The caret may sit beside a quote but never inside it.
    chip.contentEditable = 'false'
    // The chip clips a long excerpt, so the hover title is where it reads whole.
    chip.title = this.__label
    const mark = document.createElement('span')
    mark.className = 'db-quote-chip-mark'
    mark.setAttribute('aria-hidden', 'true')
    mark.textContent = '“'
    const body = document.createElement('span')
    body.className = 'db-quote-chip-text'
    body.textContent = this.__label
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'db-quote-chip-x'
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
      const host = chip.closest('[data-lexical-editor]')
      const owner = host === null ? undefined : editorOfSurface.get(host as HTMLElement)
      if (owner === undefined) return
      // A node object is only valid inside the update that owns it, so the key
      // is what travels from the click handler into the callback.
      const key = this.getKey()
      owner.update(() => { $getNodeByKey(key)?.remove() })
    })
    chip.append(mark, body, remove)
    return chip
  }

  override updateDOM(): false {
    return false
  }

  override isInline(): true {
    return true
  }

  override isKeyboardSelectable(): false {
    return false
  }

  override decorate(): HTMLElement {
    return this.createDOM()
  }
}

/** @param node - candidate node. @returns whether it is one of this module's quotes. */
function $isQuoteChip(node: LexicalNode | null | undefined): node is QuoteChipNode {
  return node instanceof QuoteChipNode
}

/**
 * One page annotation, held as a single inline unit.
 *
 * The chip shows the short face `label`; `getTextContent()` is the structured
 * block the prompt carries, so a draft reads as a few chips while the model
 * still receives url, element, box, screenshot, and note for each one.
 */
class AnnotationChipNode extends DecoratorNode<HTMLElement> {
  __block: string
  __label: string
  __shot: boolean
  __remove: string

  constructor(block: string, label: string, shot: boolean, remove: string, key?: string) {
    super(key)
    this.__block = block
    this.__label = label
    this.__shot = shot
    this.__remove = remove
  }

  static override getType(): string {
    return 'board-annotation'
  }

  static override clone(node: AnnotationChipNode): AnnotationChipNode {
    return new AnnotationChipNode(node.__block, node.__label, node.__shot, node.__remove, node.__key)
  }

  static override importJSON(json: SerializedAnnotationChip): AnnotationChipNode {
    return new AnnotationChipNode(json.block, json.label, json.shot === true, '')
  }

  override exportJSON(): SerializedAnnotationChip {
    return {
      ...super.exportJSON(), type: 'board-annotation', version: 1,
      block: this.__block, label: this.__label, shot: this.__shot,
    }
  }

  /** Structured block this chip stands for. */
  getAnnotationBlock(): string {
    return this.__block
  }

  override getTextContent(): string {
    // The draft writer owns the layout; this only keeps the block off the
    // surrounding text when the tree is read plainly.
    return `${this.__block}\n\n`
  }

  override createDOM(): HTMLElement {
    const chip = document.createElement('span')
    chip.className = 'db-quote-chip db-anno-chip'
    chip.dataset.annotationChip = 'true'
    chip.contentEditable = 'false'
    chip.title = this.__label
    const mark = document.createElement('span')
    mark.className = 'db-quote-chip-mark db-anno-mark'
    mark.setAttribute('aria-hidden', 'true')
    mark.textContent = '⌖'
    const body = document.createElement('span')
    body.className = 'db-quote-chip-text'
    body.textContent = this.__label
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'db-quote-chip-x'
    remove.setAttribute('aria-label', this.__remove)
    remove.title = this.__remove
    remove.textContent = '×'
    remove.addEventListener('mousedown', (event) => {
      event.preventDefault()
      event.stopPropagation()
    })
    remove.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      const host = chip.closest('[data-lexical-editor]')
      const owner = host === null ? undefined : editorOfSurface.get(host as HTMLElement)
      if (owner === undefined) return
      const key = this.getKey()
      owner.update(() => { $getNodeByKey(key)?.remove() })
    })
    chip.append(mark, body, remove)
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
}

/** @param node - candidate node. @returns whether it is one of this module's annotations. */
function $isAnnotationChip(node: LexicalNode | null | undefined): node is AnnotationChipNode {
  return node instanceof AnnotationChipNode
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
  /** Add one quoted excerpt at the caret, inline in the text around it. */
  insertQuote(text: string): void
  /** Current draft text: quotes and typing, exactly what a prompt would carry. */
  text(): string
  /** Replace the whole draft with plain text (used when restoring a saved draft). */
  setText(text: string): void
  /** Add text after whatever the draft already holds, at the end. */
  append(text: string): void
  /** Add one page annotation as an inline chip at the end of the draft. */
  appendAnnotation(entry: AnnotationEntry): void
}

/** Copy for the find bar every draft carries. */
export interface DraftFindLabels {
  readonly placeholder: string
  readonly none: string
  readonly prev: string
  readonly next: string
  readonly close: string
}

/** One block of the draft's rendered text, with the nodes it came from. */
interface FindSegment {
  readonly text: string
  readonly nodes: readonly Text[]
}

/** Registry name painting every match. */
const FIND_ALL = 'db-find-all'

/** Registry name painting the match the bar is on. */
const FIND_ACTIVE = 'db-find-active'

/** Minimal typed view of the CSS Custom Highlight API. */
interface HighlightRegistry {
  set(name: string, value: unknown): void
  delete(name: string): void
}

/** Constructor shape of `Highlight`, which the DOM lib may not declare. */
type HighlightCtor = new (...ranges: Range[]) => unknown

/**
 * The highlight registry, when the renderer ships the Custom Highlight API.
 *
 * Paint-only: matches are shown by the browser without touching the editor's
 * DOM, so the Lexical reconciler never sees foreign markup.
 * @returns the registry and constructor, or `null`.
 */
function highlightApi(): { registry: HighlightRegistry; ctor: HighlightCtor } | null {
  const scope = window as Window & { CSS?: { highlights?: HighlightRegistry }; Highlight?: HighlightCtor }
  const registry = scope.CSS?.highlights
  const ctor = scope.Highlight
  return registry !== undefined && typeof ctor === 'function' ? { registry, ctor } : null
}

/**
 * Show every match, with the current one in a stronger colour.
 * @param ranges - match ranges in document order.
 * @param active - index of the current match.
 */
function paintMatches(ranges: readonly Range[], active: number): void {
  const api = highlightApi()
  if (api === null) return
  api.registry.delete(FIND_ALL)
  api.registry.delete(FIND_ACTIVE)
  if (ranges.length === 0) return
  api.registry.set(FIND_ALL, new api.ctor(...ranges))
  const current = ranges[Math.min(Math.max(active, 0), ranges.length - 1)]
  if (current !== undefined) api.registry.set(FIND_ACTIVE, new api.ctor(current))
}

/**
 * Split the rendered draft into blocks.
 *
 * Matches are searched per block so one cannot run across a paragraph break,
 * and the text-node list keeps the mapping back to document offsets.
 * @param root - the editor's editable element.
 * @returns one segment per rendered block.
 */
function findSegments(root: HTMLElement): FindSegment[] {
  const segments: FindSegment[] = []
  let nodes: Text[] = []
  let text = ''
  let block: Element | null = null
  const flush = (): void => {
    if (nodes.length > 0) segments.push({ text, nodes })
    nodes = []
    text = ''
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const textNode = node as Text
    const owner = textNode.parentElement?.closest('p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th') ?? root
    if (owner !== block) {
      flush()
      block = owner
    }
    nodes.push(textNode)
    text += textNode.data
  }
  flush()
  return segments
}

/**
 * Locate one text offset inside a segment.
 * @param segment - the block the offset belongs to.
 * @param offset - offset in the segment's concatenated text.
 * @returns the DOM node and offset inside it, or `null` past the end.
 */
function nodeAt(segment: FindSegment, offset: number): { node: Text; offset: number } | null {
  let left = offset
  for (const node of segment.nodes) {
    if (left <= node.data.length) return { node, offset: left }
    left -= node.data.length
  }
  return null
}

/**
 * Find every occurrence of the query in the rendered draft.
 *
 * Matching is case-insensitive until the query carries an uppercase letter,
 * which is what makes typing `Button` narrow the list while `button` does not.
 * @param root - the editor's editable element.
 * @param query - what the find bar holds.
 * @returns match ranges in document order.
 */
function findRanges(root: HTMLElement, query: string): Range[] {
  const ranges: Range[] = []
  if (query.length === 0) return ranges
  const sensitive = /[A-Z]/.test(query)
  const needle = sensitive ? query : query.toLowerCase()
  for (const segment of findSegments(root)) {
    const haystack = sensitive ? segment.text : segment.text.toLowerCase()
    let at = haystack.indexOf(needle)
    while (at !== -1) {
      const start = nodeAt(segment, at)
      const end = nodeAt(segment, at + query.length)
      if (start !== null && end !== null) {
        const range = document.createRange()
        range.setStart(start.node, start.offset)
        range.setEnd(end.node, end.offset)
        ranges.push(range)
      }
      at = haystack.indexOf(needle, at + Math.max(needle.length, 1))
    }
  }
  return ranges
}

/**
 * Scroll the draft so one match is visible.
 * @param root - the editor's editable element.
 * @param range - the match to bring into view.
 */
function revealRange(root: HTMLElement, range: Range): void {
  // Robust to a DOM without range geometry (jsdom, the smoke harness).
  if (typeof range.getBoundingClientRect !== 'function') return
  const rect = range.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) return
  const box = root.getBoundingClientRect()
  if (rect.top < box.top + 4) root.scrollTop -= box.top - rect.top + 8
  else if (rect.bottom > box.bottom - 4) root.scrollTop += rect.bottom - box.bottom + 8
}

/** Props shared by every place the board edits text. */
export interface BoardInputProps {
  /** Text the editor starts with; later changes are pushed through `onChange`. */
  initialText: string
  placeholder: string
  /** Fires on every edit with the draft text and the caret's paragraph. */
  onChange(text: string, paragraph: { text: string; caret: number } | null): void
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
  /** Copy for the in-draft find bar. */
  find: DraftFindLabels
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

/** Blank line the draft writer puts between a quote and what stands beside it. */
const QUOTE_SEPARATOR = '\n\n'

/** One run of the draft: typed text, or a quote that travels as its own block. */
interface DraftRun {
  quote: boolean
  text: string
}

/**
 * The draft as one string, with every quote lifted onto a block of its own.
 *
 * While editing, a quote sits inline and text continues after it on the same
 * line. The prompt cannot carry it that way: text on the same line as a
 * blockquote would be read as part of the quote, so the writer trims the text
 * that meets a quote, puts one blank line either side, and keeps two quotes
 * apart the same way. That is the rewrite the Session composer applies when it
 * sends a draft, so both carry the same prompt for the same input.
 * @returns the prompt text this draft would send.
 */
function $draftText(): string {
  const runs: DraftRun[] = []
  const pushText = (value: string): void => {
    if (value.length === 0) return
    const last = runs[runs.length - 1]
    if (last !== undefined && !last.quote) last.text += value
    else runs.push({ quote: false, text: value })
  }
  const blocks = $getRoot().getChildren()
  for (const [index, block] of blocks.entries()) {
    if ($isQuoteChip(block)) {
      runs.push({ quote: true, text: block.getQuoteMarkdown() })
      continue
    }
    if ($isAnnotationChip(block)) {
      runs.push({ quote: true, text: block.getAnnotationBlock() })
      continue
    }
    if ($isElementNode(block)) {
      for (const child of block.getChildren()) {
        if ($isQuoteChip(child)) runs.push({ quote: true, text: child.getQuoteMarkdown() })
        else if ($isAnnotationChip(child)) runs.push({ quote: true, text: child.getAnnotationBlock() })
        else pushText(child.getTextContent())
      }
    }
    if (index < blocks.length - 1) pushText('\n')
  }
  return normalizeQuoteRuns(runs)
}

/** Lay out the runs so no text shares a line with a blockquote. */
function normalizeQuoteRuns(runs: readonly DraftRun[]): string {
  const spaced: DraftRun[] = []
  for (const run of runs) {
    if (!run.quote) {
      const last = spaced[spaced.length - 1]
      if (last === undefined || last.quote) spaced.push({ ...run })
      else last.text += run.text
      continue
    }
    const previous = spaced[spaced.length - 1]
    if (previous !== undefined && !previous.quote) {
      previous.text = previous.text.trimEnd()
      if (previous.text.length > 0) previous.text += QUOTE_SEPARATOR
      else spaced.pop()
    }
    if (spaced[spaced.length - 1]?.quote === true) spaced.push({ quote: false, text: QUOTE_SEPARATOR })
    spaced.push({ ...run })
  }
  for (const [index, run] of spaced.entries()) {
    if (!run.quote) continue
    const next = spaced[index + 1]
    if (next === undefined || next.quote) continue
    if (next.text === QUOTE_SEPARATOR && spaced[index + 2]?.quote === true) continue
    next.text = next.text.trimStart()
    if (next.text.length > 0) next.text = `${QUOTE_SEPARATOR}${next.text}`
  }
  // The draft is still being typed, so its own edges stay as typed: a trailing
  // space is what the next token or argument goes after, and the send path
  // trims the prompt it actually carries.
  return spaced.filter(run => run.text.length > 0).map(run => run.text).join('')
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
 * Put one quote chip where the caret is.
 *
 * The chip is inline, so text on either side keeps its place: whatever was
 * typed before the caret stays before it on the same line, and typing resumes
 * right after it.
 * @param chip - the quote to insert.
 */
function $insertQuoteAtCaret(chip: QuoteChipNode): void {
  const selection = $getSelection()
  if ($isRangeSelection(selection)) {
    // The selection inserts the chip into the paragraph and leaves the caret
    // after it, which is where the ask it belongs to continues.
    selection.insertNodes([chip])
    return
  }
  // No caret yet, so this box was never focused: the draft's end is where
  // typing would go.
  const root = $getRoot()
  const tail = root.getLastChild()
  if (tail !== null && $isElementNode(tail)) {
    tail.append(chip)
    tail.selectEnd()
    return
  }
  const paragraph = $createParagraphNode()
  paragraph.append(chip)
  root.append(paragraph)
  paragraph.selectEnd()
}

/**
 * Put one annotation chip at the end of the draft.
 *
 * An annotation arrives from a click in the page, so this box's caret is stale;
 * the end is where the ask it belongs to is written next.
 * @param chip - the annotation to append.
 */
function $appendAnnotationChip(chip: AnnotationChipNode): void {
  const root = $getRoot()
  const tail = root.getLastChild()
  if (tail !== null && $isElementNode(tail)) {
    tail.append(chip)
    tail.selectEnd()
    return
  }
  const paragraph = $createParagraphNode()
  paragraph.append(chip)
  root.append(paragraph)
  paragraph.selectEnd()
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
    onKeyDown, onEnter, removeQuoteLabel, find,
  } = props
  const [editor] = useState<LexicalEditor>(() => createEditor({
    namespace: 'dsh-dispatch-board',
    nodes: [QuoteChipNode, AnnotationChipNode, ChipNode],
    onError: (error: Error) => { throw error },
  }))
  const [empty, setEmpty] = useState(initialText.trim().length === 0)
  const [historyState] = useState(() => createEmptyHistoryState())
  const surface = useRef<HTMLDivElement | null>(null)
  const latest = useRef({ onChange, onSubmit, onEnter })
  latest.current = { onChange, onSubmit, onEnter }

  // -- find in draft -------------------------------------------------------
  const [findOpen, setFindOpen] = useState(false)
  const [findQuery, setFindQuery] = useState('')
  const [findTotal, setFindTotal] = useState(0)
  const [findAt, setFindAt] = useState(0)
  const findInput = useRef<HTMLInputElement | null>(null)
  const matches = useRef<Range[]>([])
  /** The bar's own values, readable from editor listeners and timers. */
  const findLive = useRef({ open: false, query: '', at: 0 })
  findLive.current = { open: findOpen, query: findQuery, at: findAt }
  const findFrame = useRef<number | null>(null)

  /** Re-read the draft and repaint the matches. */
  const applyFind = useCallback((query: string, preferred: number) => {
    const root = surface.current
    const ranges = root === null ? [] : findRanges(root, query)
    matches.current = ranges
    const at = ranges.length === 0 ? 0 : Math.min(Math.max(preferred, 0), ranges.length - 1)
    setFindTotal(ranges.length)
    setFindAt(at)
    paintMatches(ranges, at)
    const current = ranges[at]
    if (root !== null && current !== undefined) revealRange(root, current)
  }, [])

  const openFind = useCallback(() => {
    // A selection inside the draft becomes the query, the way browsers seed
    // their find bar from the highlighted text.
    const root = surface.current
    const selection = window.getSelection()
    const inside = selection !== null && root !== null && selection.anchorNode !== null && root.contains(selection.anchorNode)
    const picked = inside ? selection.toString().replace(/\s+/gu, ' ').trim().slice(0, 80) : ''
    const query = picked.length > 0 ? picked : findLive.current.query
    setFindOpen(true)
    setFindQuery(query)
    applyFind(query, 0)
    window.requestAnimationFrame(() => {
      findInput.current?.focus()
      findInput.current?.select()
    })
  }, [applyFind])

  const closeFind = useCallback((refocus: boolean) => {
    setFindOpen(false)
    setFindTotal(0)
    setFindAt(0)
    matches.current = []
    paintMatches([], 0)
    if (findFrame.current !== null) {
      window.cancelAnimationFrame(findFrame.current)
      findFrame.current = null
    }
    if (refocus) editor.focus()
  }, [editor])

  const stepFind = useCallback((delta: number) => {
    const ranges = matches.current
    if (ranges.length === 0) return
    const at = (findLive.current.at + delta + ranges.length) % ranges.length
    setFindAt(at)
    paintMatches(ranges, at)
    const root = surface.current
    const current = ranges[at]
    if (root !== null && current !== undefined) revealRange(root, current)
  }, [])

  const changeFindQuery = useCallback((value: string) => {
    setFindQuery(value)
    applyFind(value, 0)
  }, [applyFind])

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
      const text = $draftText()
      setEmpty(text.trim().length === 0)
      latest.current.onChange(text, $caretParagraph())
    })
    if (!findLive.current.open || findFrame.current !== null) return
    // The new text reaches the DOM after this listener, so re-read it next frame
    // instead of matching against the previous draft.
    findFrame.current = window.requestAnimationFrame(() => {
      findFrame.current = null
      const live = findLive.current
      const root = surface.current
      if (!live.open || root === null) return
      const ranges = findRanges(root, live.query)
      matches.current = ranges
      const at = ranges.length === 0 ? 0 : Math.min(live.at, ranges.length - 1)
      setFindTotal(ranges.length)
      setFindAt(at)
      paintMatches(ranges, at)
    })
  }), [editor])

  // The highlight registry is document-wide, so a box that unmounts with its bar
  // open has to take its paint down with it.
  useEffect(() => () => {
    if (findFrame.current !== null) window.cancelAnimationFrame(findFrame.current)
    paintMatches([], 0)
  }, [])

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
    () => editor.getEditorState().read(() => $draftText()),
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
      $insertQuoteAtCaret(new QuoteChipNode(quoteMarkdown(trimmed), quoteLabel(trimmed), removeQuoteLabel ?? ''))
    }, { discrete: true, tag: SKIP_SCROLL })
    editor.focus()
  }, [editor, removeQuoteLabel])

  const appendAnnotation = useCallback((entry: AnnotationEntry) => {
    editor.update(() => {
      $appendAnnotationChip(new AnnotationChipNode(entry.block, entry.label, entry.shot, entry.remove))
    }, { discrete: true, tag: SKIP_SCROLL })
    editor.focus()
  }, [editor])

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
    focus: () => { editor.focus() }, paragraph, replaceWithChip, replaceWithText,
    text, setText, append, appendAnnotation, insertQuote,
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
    <div
      className={boxClassName ?? 'db-input-box'}
      onBlur={(event) => {
        if (!findOpen) return
        // Focus moving between the draft and the bar keeps it open; leaving the
        // box closes it without pulling focus back from wherever the user went.
        const next = event.relatedTarget
        if (next instanceof Node && event.currentTarget.contains(next)) return
        closeFind(false)
      }}
    >
      {findOpen ? (
        <div className="db-find" role="search">
          <input
            ref={findInput}
            className="db-find-input"
            type="text"
            spellCheck={false}
            autoComplete="off"
            placeholder={find.placeholder}
            aria-label={find.placeholder}
            value={findQuery}
            onChange={event => changeFindQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                closeFind(true)
                return
              }
              if (event.key === 'Enter') {
                event.preventDefault()
                event.stopPropagation()
                stepFind(event.shiftKey ? -1 : 1)
                return
              }
              if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
                event.preventDefault()
                findInput.current?.select()
              }
            }}
          />
          <span className="db-find-count" aria-live="polite">
            {findQuery.length === 0 ? '' : findTotal === 0 ? find.none : `${findAt + 1}/${findTotal}`}
          </span>
          <button
            type="button"
            className="db-find-btn"
            title={find.prev}
            aria-label={find.prev}
            disabled={findTotal === 0}
            onClick={() => stepFind(-1)}
          >↑</button>
          <button
            type="button"
            className="db-find-btn"
            title={find.next}
            aria-label={find.next}
            disabled={findTotal === 0}
            onClick={() => stepFind(1)}
          >↓</button>
          <button
            type="button"
            className="db-find-btn"
            title={find.close}
            aria-label={find.close}
            onClick={() => closeFind(true)}
          >×</button>
        </div>
      ) : null}
      {empty && !findOpen ? <div className="db-input-placeholder" aria-hidden>{placeholder}</div> : null}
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
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'f') {
            event.preventDefault()
            openFind()
            return
          }
          onKeyDown?.(event)
        }}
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

export { QuoteChipNode }
