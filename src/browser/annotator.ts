/**
 * Element inspection inside the guest.
 *
 * The guest runs with a fixed main-process policy and no custom preload, so the
 * only channel into the page is `executeJavaScript`. The injected script keeps
 * its result on a page global and the host polls it, which makes the whole
 * annotation path independent of the shell's own browser-annotation plugin.
 *
 * The script is injected on demand, never for the tab's lifetime: a new document
 * loses it, and the next inspection installs it again.
 */
import type { Guest } from './lease.ts'

/** One committed annotation, as the page reported it. */
export interface AnnotationPayload {
  readonly url: string
  readonly title: string
  readonly selector: string
  readonly tagName: string
  readonly text: string
  readonly note: string
  /** Whether the user asked for the element's screenshot. */
  readonly shot: boolean
  /** Element box in the page's viewport CSS pixels. */
  readonly rect: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
  /** Viewport size in CSS pixels, for the position line. */
  readonly viewport: { readonly width: number; readonly height: number }
}

/** What one poll found on the page. */
export type AnnotationPick =
  | { readonly kind: 'none' }
  | { readonly kind: 'invalid' }
  | { readonly kind: 'payload'; readonly payload: AnnotationPayload }

/** Copy the in-page popover shows, owned by the board's dictionaries. */
export interface AnnotatorLabels {
  readonly placeholder: string
  readonly shot: string
  readonly submit: string
  readonly cancel: string
}

/** Page global the injected script registers itself as. */
const SCRIPT_KEY = '__dshBoardInspectV1'

/** Page global the script leaves its committed result on. */
const RESULT_KEY = '__dshBoardAnnotation'

/** Page stylesheet for the note popover; injected once per document. */
const NOTE_CSS = `#__dshBoardNote {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 2147483001;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(600px, calc(100vw - 20px));
  padding: 10px 10px 8px;
  background: #fff;
  color: #111827;
  font: 13px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  border: 1px solid #e2e6ee;
  border-radius: 12px;
  box-shadow: 0 18px 44px rgba(15, 23, 42, .2), 0 2px 8px rgba(15, 23, 42, .08);
  transition: border-color .12s ease;
}
#__dshBoardNote:focus-within { border-color: #b9c8ef; }
#__dshBoardNote textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  min-height: 21px;
  max-height: 240px;
  margin: 0;
  padding: 2px 1px;
  border: 0;
  outline: 0;
  resize: none;
  overflow-y: auto;
  background: transparent;
  color: inherit;
  font: inherit;
}
#__dshBoardNote textarea::placeholder { color: #98a1b1; }
#__dshBoardNote .db-note-foot { display: flex; align-items: center; gap: 6px; }
#__dshBoardNote .db-note-shot {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 3px 7px 3px 3px;
  border-radius: 7px;
  color: #5b6472;
  font-size: 12px;
  cursor: pointer;
  user-select: none;
}
#__dshBoardNote .db-note-shot > span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#__dshBoardNote .db-note-shot:hover { background: #f3f6fb; }
#__dshBoardNote .db-note-shot input { position: absolute; opacity: 0; pointer-events: none; }
#__dshBoardNote .db-note-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border: 1px solid #c8cfdc;
  border-radius: 4px;
  background: #fff;
  transition: background .12s ease, border-color .12s ease;
}
#__dshBoardNote .db-note-box::after {
  content: '';
  width: 7px;
  height: 4px;
  border-left: 2px solid #fff;
  border-bottom: 2px solid #fff;
  transform: rotate(-45deg) translateY(-1px);
  opacity: 0;
}
#__dshBoardNote .db-note-shot input:checked + .db-note-box {
  background: #2f6fed;
  border-color: #2f6fed;
}
#__dshBoardNote .db-note-shot input:checked + .db-note-box::after { opacity: 1; }
#__dshBoardNote .db-note-shot input:focus-visible + .db-note-box {
  box-shadow: 0 0 0 3px rgba(47, 111, 237, .25);
}
#__dshBoardNote .db-note-spacer { flex: 1; }
#__dshBoardNote button { flex: none; font: inherit; border: 0; cursor: pointer; }
#__dshBoardNote .db-note-cancel {
  padding: 5px 9px;
  border-radius: 7px;
  background: transparent;
  color: #5b6472;
  font-size: 12px;
}
#__dshBoardNote .db-note-cancel:hover { background: #f3f6fb; color: #111827; }
#__dshBoardNote .db-note-submit {
  padding: 5px 12px;
  border-radius: 8px;
  background: #2f6fed;
  color: #fff;
  font-size: 12.5px;
  font-weight: 500;
  box-shadow: 0 1px 2px rgba(15, 23, 42, .18);
}
#__dshBoardNote .db-note-submit:hover { background: #2560d8; }
#__dshBoardNote .db-note-submit:active { background: #1f55c0; }
`

/**
 * The inspection script.
 *
 * One IIFE string because it crosses into the page as source text. Hover paints
 * a box around the deepest element under the pointer, a click selects it and
 * opens the note panel, and `Esc` leaves the mode without committing.
 * @param labels - panel copy, already localized.
 * @returns the script source.
 */
export function annotationScript(labels: AnnotatorLabels): string {
  return String.raw`(function () {
  'use strict'
  var KEY = '${SCRIPT_KEY}'
  var RESULT = '${RESULT_KEY}'
  var LABELS = ${JSON.stringify(labels)}
  var CSS = ${JSON.stringify(NOTE_CSS)}
  var own = ['__dshBoardBox', '__dshBoardNote']
  if (window[KEY]) return 'already-installed'
  var active = false
  var selected = null
  var box = null
  var note = null
  var concealed = false

  function mine(node) {
    for (var i = 0; i < own.length; i += 1) {
      if (node instanceof Element && node.closest('#' + own[i]) !== null) return true
    }
    return false
  }

  function selectorOf(el) {
    var parts = []
    var node = el
    while (node && node.nodeType === 1 && parts.length < 8) {
      var part = node.tagName.toLowerCase()
      if (node.id) {
        parts.unshift(part + '#' + node.id)
        break
      }
      var cls = typeof node.className === 'string' ? node.className.trim().split(/\s+/).filter(Boolean).slice(0, 2) : []
      if (cls.length > 0) part += '.' + cls.join('.')
      var parent = node.parentElement
      if (parent) {
        var same = Array.prototype.filter.call(parent.children, function (child) {
          return child.tagName === node.tagName
        })
        if (same.length > 1) part += ':nth-of-type(' + (same.indexOf(node) + 1) + ')'
      }
      parts.unshift(part)
      node = parent
    }
    return parts.join(' > ')
  }

  function ensureBox() {
    if (box !== null) return box
    box = document.createElement('div')
    box.id = '__dshBoardBox'
    box.style.cssText = [
      'position:fixed', 'pointer-events:none', 'z-index:2147483000',
      'border:2px solid #4c8dff', 'background:rgba(76,141,255,.14)',
      'border-radius:3px', 'display:none', 'box-sizing:border-box', 'transition:none'
    ].join(';')
    document.documentElement.appendChild(box)
    return box
  }

  function paint(target) {
    var rect = target.getBoundingClientRect()
    var element = ensureBox()
    if (concealed) return
    element.style.display = 'block'
    element.style.left = rect.left + 'px'
    element.style.top = rect.top + 'px'
    element.style.width = rect.width + 'px'
    element.style.height = rect.height + 'px'
  }

  function hideBox() {
    if (box !== null) box.style.display = 'none'
  }

  function closeNote() {
    if (note !== null) {
      note.remove()
      note = null
    }
    selected = null
  }

  function stop() {
    active = false
    hideBox()
    closeNote()
    document.removeEventListener('mousemove', onMove, true)
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('keydown', onKey, true)
  }

  function commit(area, shot, el) {
    var rect = el.getBoundingClientRect()
    var payload = {
      url: location.href,
      title: document.title,
      selector: selectorOf(el),
      tagName: el.tagName.toLowerCase(),
      text: (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 400),
      note: String(area.value || '').slice(0, 2000),
      shot: shot === true,
      rect: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
      viewport: { width: window.innerWidth, height: window.innerHeight }
    }
    window[RESULT] = payload
    stop()
    return payload
  }

  function ensureNoteStyle() {
    if (document.getElementById('__dshBoardNoteStyle') !== null) return
    var style = document.createElement('style')
    style.id = '__dshBoardNoteStyle'
    style.textContent = CSS
    document.documentElement.appendChild(style)
  }

  // Follow the note's line count, up to a ceiling; the popover is re-placed so
  // it keeps flipping inside the viewport while it grows.
  function growNote(area, panel, at) {
    area.style.height = 'auto'
    area.style.height = Math.min(240, Math.max(21, area.scrollHeight || 21)) + 'px'
    place(panel, at)
  }

  function showNote(el, at) {
    closeNote()
    selected = el
    ensureNoteStyle()
    var panel = document.createElement('div')
    panel.id = '__dshBoardNote'
    var area = document.createElement('textarea')
    area.rows = 1
    area.placeholder = LABELS.placeholder
    var foot = document.createElement('div')
    foot.className = 'db-note-foot'
    var shotRow = document.createElement('label')
    shotRow.className = 'db-note-shot'
    var shotBox = document.createElement('input')
    shotBox.type = 'checkbox'
    var shotMark = document.createElement('span')
    shotMark.className = 'db-note-box'
    var shotText = document.createElement('span')
    shotText.textContent = LABELS.shot
    shotRow.appendChild(shotBox)
    shotRow.appendChild(shotMark)
    shotRow.appendChild(shotText)
    var spacer = document.createElement('span')
    spacer.className = 'db-note-spacer'
    var cancel = document.createElement('button')
    cancel.type = 'button'
    cancel.className = 'db-note-cancel'
    cancel.textContent = LABELS.cancel
    var submit = document.createElement('button')
    submit.type = 'button'
    submit.className = 'db-note-submit'
    submit.textContent = LABELS.submit
    cancel.addEventListener('click', function (event) { event.stopPropagation(); stop() })
    submit.addEventListener('click', function (event) {
      event.stopPropagation()
      commit(area, shotBox.checked, el)
    })
    area.addEventListener('keydown', function (event) {
      event.stopPropagation()
      if (event.key === 'Escape') { event.preventDefault(); stop(); return }
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        submit.click()
      }
    })
    area.addEventListener('input', function () { growNote(area, panel, at) })
    foot.appendChild(shotRow)
    foot.appendChild(spacer)
    foot.appendChild(cancel)
    foot.appendChild(submit)
    panel.appendChild(area)
    panel.appendChild(foot)
    document.documentElement.appendChild(panel)
    note = panel
    place(panel, at)
    growNote(area, panel, at)
    area.focus()
  }

  // Beside the click, not beside the element: a box that fills the page would
  // otherwise push its own note off screen. Flipped to stay inside the viewport.
  function place(panel, at) {
    var gap = 8
    var width = panel.offsetWidth
    var height = panel.offsetHeight
    var x = at.x + gap
    var y = at.y + gap
    if (x + width > window.innerWidth - gap) x = Math.max(gap, at.x - width - gap)
    if (y + height > window.innerHeight - gap) y = Math.max(gap, at.y - height - gap)
    panel.style.left = Math.round(x) + 'px'
    panel.style.top = Math.round(y) + 'px'
  }

  function onMove(event) {
    if (!active || selected !== null) return
    var target = document.elementFromPoint(event.clientX, event.clientY)
    if (target === null || mine(target) || target === document.documentElement || target === document.body) {
      hideBox()
      return
    }
    paint(target)
  }

  function onClick(event) {
    if (!active) return
    // Clicks inside the popover belong to it, not to the page.
    if (mine(event.target)) return
    var target = document.elementFromPoint(event.clientX, event.clientY)
    if (target === null || target === document.documentElement || target === document.body) return
    // The popover sits above the pointer, so the page element under it is not
    // the one being pointed at.
    if (mine(target)) return
    event.preventDefault()
    event.stopPropagation()
    // A click while the popover is open retargets it to what is under the pointer.
    paint(target)
    showNote(target, { x: event.clientX, y: event.clientY })
  }

  function onKey(event) {
    if (event.key !== 'Escape') return
    event.preventDefault()
    stop()
  }

  window[KEY] = {
    start: function () {
      active = true
      selected = null
      document.addEventListener('mousemove', onMove, true)
      document.addEventListener('click', onClick, true)
      document.addEventListener('keydown', onKey, true)
      return 'started'
    },
    stop: function () { stop(); return 'stopped' },
    state: function () { return { active: active, selected: selected !== null } },
    consume: function () {
      var payload = window[RESULT] || null
      window[RESULT] = null
      return payload
    },
    conceal: function () {
      concealed = true
      if (box !== null) box.style.display = 'none'
      if (note !== null) note.style.visibility = 'hidden'
      return 'concealed'
    },
    reveal: function () {
      concealed = false
      if (note !== null) note.style.visibility = 'visible'
      if (selected !== null) paint(selected)
      return 'revealed'
    }
  }
  return 'installed'
})()`
}

/**
 * Install the script in the guest's current document when it is missing.
 * @param guest - an attached, ready guest.
 * @param labels - panel copy.
 * @returns whether the script is present afterwards.
 */
async function ensureScript(guest: Guest, labels: AnnotatorLabels): Promise<boolean> {
  const present = await guest.evaluate(`typeof window.${SCRIPT_KEY} === 'object'`)
  if (present === true) return true
  const result = await guest.evaluate(annotationScript(labels))
  return result === 'installed' || result === 'already-installed'
}

/**
 * Enter inspection mode in the guest's current document.
 * @param guest - an attached, ready guest.
 * @param labels - panel copy.
 * @returns whether the page entered the mode.
 */
export async function startInspection(guest: Guest, labels: AnnotatorLabels): Promise<boolean> {
  try {
    if (!(await ensureScript(guest, labels))) return false
    return await guest.evaluate(`window.${SCRIPT_KEY}.start()`) === 'started'
  } catch {
    return false
  }
}

/**
 * Leave inspection mode without committing.
 * @param guest - an attached, ready guest.
 */
export async function stopInspection(guest: Guest): Promise<void> {
  try {
    await guest.evaluate(`window.${SCRIPT_KEY} ? window.${SCRIPT_KEY}.stop() : 'absent'`)
  } catch {
    // A document that navigated away has nothing to stop.
  }
}

/**
 * Whether the page still owns an active inspection session.
 * @param guest - an attached, ready guest.
 * @returns `false` when the script is gone or the user pressed Esc.
 */
export async function inspectionActive(guest: Guest): Promise<boolean> {
  try {
    const value = await guest.evaluate(`window.${SCRIPT_KEY} ? window.${SCRIPT_KEY}.state().active : false`)
    return value === true
  } catch {
    return false
  }
}

/**
 * Take the committed annotation, if one is waiting.
 *
 * The payload sits on a page global and is cleared by this call, so the three
 * outcomes have to stay apart: nothing waiting, a payload that failed
 * validation, and a payload the host can use.
 * @param guest - an attached, ready guest.
 * @returns what the page handed over.
 */
export async function takePayload(guest: Guest): Promise<AnnotationPick> {
  let value: unknown
  try {
    value = await guest.evaluate(`window.${SCRIPT_KEY} ? window.${SCRIPT_KEY}.consume() : null`)
  } catch {
    return { kind: 'none' }
  }
  if (value === null || value === undefined) return { kind: 'none' }
  const payload = readPayload(value)
  return payload === null ? { kind: 'invalid' } : { kind: 'payload', payload }
}

/**
 * Hide the overlay so a capture cannot contain it.
 * @param guest - an attached, ready guest.
 */
export async function concealOverlay(guest: Guest): Promise<void> {
  try {
    await guest.evaluate(`window.${SCRIPT_KEY} ? window.${SCRIPT_KEY}.conceal() : 'absent'`)
  } catch {
    // Nothing to conceal in a document that navigated away.
  }
}

/**
 * Restore the overlay after a capture.
 * @param guest - an attached, ready guest.
 */
export async function revealOverlay(guest: Guest): Promise<void> {
  try {
    await guest.evaluate(`window.${SCRIPT_KEY} ? window.${SCRIPT_KEY}.reveal() : 'absent'`)
  } catch {
    // Nothing to reveal in a document that navigated away.
  }
}

/**
 * Validate a payload that crossed the page boundary.
 * @param value - whatever the page returned.
 * @returns the payload, or `null` when a field is missing or mistyped.
 */
export function readPayload(value: unknown): AnnotationPayload | null {
  if (typeof value !== 'object' || value === null) return null
  const row = value as Record<string, unknown>
  const { url, title, selector, tagName, text, note, shot, rect, viewport } = row
  if (typeof url !== 'string' || typeof title !== 'string') return null
  if (typeof selector !== 'string' || selector.length === 0) return null
  if (typeof tagName !== 'string' || typeof text !== 'string' || typeof note !== 'string') return null
  const box = readBox(rect)
  const frame = readViewport(viewport)
  if (box === null || frame === null) return null
  return { url, title, selector, tagName, text, note, shot: shot === true, rect: box, viewport: frame }
}

function readBox(value: unknown): { x: number; y: number; width: number; height: number } | null {
  if (typeof value !== 'object' || value === null) return null
  const row = value as Record<string, unknown>
  const { x, y, width, height } = row
  if (![x, y, width, height].every(item => typeof item === 'number' && Number.isFinite(item))) return null
  return { x: x as number, y: y as number, width: width as number, height: height as number }
}

/**
 * Read the page's viewport size.
 *
 * The page reports only `width` and `height`: a frame carries no origin, so a
 * box validation would reject it.
 * @param value - whatever the page reported as `viewport`.
 * @returns the size, or `null` when either side is missing or not a number.
 */
function readViewport(value: unknown): { width: number; height: number } | null {
  if (typeof value !== 'object' || value === null) return null
  const row = value as Record<string, unknown>
  const { width, height } = row
  if (typeof width !== 'number' || !Number.isFinite(width)) return null
  if (typeof height !== 'number' || !Number.isFinite(height)) return null
  return { width, height }
}

/**
 * The block an annotation inserts into a draft.
 *
 * A draft can collect several annotations, so each one is a self-contained
 * block a reader (human or model) can split on: where it came from, which
 * element, how big it is on the page, the image that shows it, and the request.
 * The screenshot's file name is the same as the attached file, which is what
 * ties one block to one image.
 * @param payload - the committed annotation.
 * @param screenshot - file name attached to the same draft, or `null`.
 * @returns the block, ending with a newline.
 */
export function annotationText(payload: AnnotationPayload, screenshot: string | null = null): string {
  const { rect, viewport } = payload
  const x = viewport.width === 0 ? 0 : Math.round((rect.x / viewport.width) * 100)
  const y = viewport.height === 0 ? 0 : Math.round((rect.y / viewport.height) * 100)
  const horizontal = x <= 33 ? 'left' : x >= 67 ? 'right' : 'center'
  const vertical = y <= 33 ? 'top' : y >= 67 ? 'bottom' : 'middle'
  const lines = [
    '<page_annotation>',
    `url: ${payload.url.slice(0, 1000)}`,
    `title: ${payload.title.length > 0 ? payload.title.slice(0, 200) : '(untitled)'}`,
    `element: ${payload.selector}`,
    `element_text: ${payload.text.length > 0 ? payload.text : '(none)'}`,
    `box: ${Math.round(rect.width)}x${Math.round(rect.height)}px at ${horizontal} ${x}% / ${vertical} ${y}% of ${viewport.width}x${viewport.height}`,
  ]
  if (screenshot !== null) {
    const subject = payload.text.length > 0 ? `${payload.selector} (${payload.text.slice(0, 80)})` : payload.selector
    lines.push(`screenshot: ${screenshot} — attached to this message, cropped to ${subject}`)
  }
  lines.push(`note: ${payload.note.length > 0 ? payload.note : '(none)'}`)
  lines.push('</page_annotation>')
  return `${lines.join('\n')}\n`
}

/**
 * Short face for the annotation's chip in a draft.
 *
 * The user's own words are what they will recognise in the draft, so the note
 * leads; an annotation written without one falls back to the element's text,
 * then to its selector.
 * @param payload - the committed annotation.
 * @returns at most 32 characters, ellipsized.
 */
export function annotationTarget(payload: AnnotationPayload): string {
  const note = payload.note.replace(/\s+/gu, ' ').trim()
  const text = payload.text.replace(/\s+/gu, ' ').trim()
  const face = note.length > 0 ? note : text.length > 0 ? text : payload.selector
  return face.length > 32 ? `${face.slice(0, 32)}…` : face
}

/**
 * Name an annotation's screenshot after the moment it was taken.
 * @param at - capture time.
 * @returns a readable, unique PNG name.
 */
export function annotationFileName(at: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `annotation-${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}-`
    + `${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}.png`
}

/**
 * Convert a capture rectangle from the page's CSS pixels into the guest's pixels.
 *
 * `capturePage` works in the guest's device-independent pixels, which carry the
 * page's zoom factor; the clamped result keeps the request inside the widget.
 * @param rect - element box in the page's viewport CSS pixels.
 * @param zoom - the guest's current zoom factor.
 * @param size - the guest's own pixel box.
 * @returns the rectangle to capture.
 */
export function captureRect(
  rect: { x: number; y: number; width: number; height: number },
  zoom: number,
  size: { width: number; height: number },
): { x: number; y: number; width: number; height: number } {
  const scale = zoom > 0 ? zoom : 1
  const x = Math.min(Math.max(0, rect.x * scale), Math.max(0, size.width - 1))
  const y = Math.min(Math.max(0, rect.y * scale), Math.max(0, size.height - 1))
  const width = Math.min(Math.max(1, rect.width * scale), Math.max(1, size.width - x))
  const height = Math.min(Math.max(1, rect.height * scale), Math.max(1, size.height - y))
  return { x, y, width, height }
}
