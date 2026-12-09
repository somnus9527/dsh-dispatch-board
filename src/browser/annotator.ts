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

  function showNote(el, at) {
    closeNote()
    selected = el
    var panel = document.createElement('div')
    panel.id = '__dshBoardNote'
    panel.style.cssText = [
      'position:fixed', 'left:0', 'top:0', 'width:min(284px,calc(100vw - 16px))', 'box-sizing:border-box',
      'z-index:2147483001', 'background:#fff', 'color:#111',
      'font:13px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      'border:1px solid #d7dbe4', 'border-radius:10px', 'padding:8px 10px 7px',
      'box-shadow:0 16px 40px rgba(15,23,42,.28)', 'display:flex', 'flex-direction:column', 'gap:6px'
    ].join(';')
    var area = document.createElement('textarea')
    area.rows = 1
    area.placeholder = LABELS.placeholder
    area.style.cssText = [
      'width:100%', 'box-sizing:border-box', 'resize:none', 'border:0', 'outline:0',
      'padding:2px 0', 'min-height:24px', 'max-height:88px', 'overflow-y:auto',
      'font:inherit', 'color:inherit', 'background:transparent', 'display:block'
    ].join(';')
    var foot = document.createElement('div')
    foot.style.cssText = 'display:flex;align-items:center;gap:7px'
    var shotRow = document.createElement('label')
    shotRow.style.cssText = 'display:flex;align-items:center;gap:5px;font-size:12px;color:#5b6472;cursor:pointer;user-select:none'
    var shotBox = document.createElement('input')
    shotBox.type = 'checkbox'
    shotBox.style.cssText = 'margin:0;cursor:pointer'
    var shotText = document.createElement('span')
    shotText.textContent = LABELS.shot
    shotRow.appendChild(shotBox)
    shotRow.appendChild(shotText)
    var spacer = document.createElement('span')
    spacer.style.cssText = 'flex:1'
    var cancel = document.createElement('button')
    cancel.type = 'button'
    cancel.textContent = LABELS.cancel
    cancel.style.cssText = [
      'font:inherit', 'font-size:12px', 'padding:4px 8px', 'border:0', 'border-radius:7px',
      'background:transparent', 'color:#5b6472', 'cursor:pointer'
    ].join(';')
    var submit = document.createElement('button')
    submit.type = 'button'
    submit.textContent = LABELS.submit
    submit.style.cssText = [
      'font:inherit', 'font-size:12px', 'padding:4px 10px', 'border:0', 'border-radius:7px',
      'background:#2f6fed', 'color:#fff', 'cursor:pointer'
    ].join(';')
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
    area.addEventListener('input', function () {
      // Grow with the note instead of scrolling a one-line box.
      area.style.height = 'auto'
      area.style.height = Math.min(88, Math.max(24, area.scrollHeight)) + 'px'
      place(panel, at)
    })
    foot.appendChild(shotRow)
    foot.appendChild(spacer)
    foot.appendChild(cancel)
    foot.appendChild(submit)
    panel.appendChild(area)
    panel.appendChild(foot)
    document.documentElement.appendChild(panel)
    note = panel
    place(panel, at)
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
 * Plain text, appended after whatever the draft already holds: a selector, the
 * element's own words, and where it sits on the page, followed by the user's
 * note. Everything here is text the user can edit before sending.
 * @param payload - the committed annotation.
 * @returns the block, ending with a newline.
 */
export function annotationText(payload: AnnotationPayload): string {
  const { rect, viewport } = payload
  const x = viewport.width === 0 ? 0 : Math.round((rect.x / viewport.width) * 100)
  const y = viewport.height === 0 ? 0 : Math.round((rect.y / viewport.height) * 100)
  const horizontal = x <= 33 ? '左' : x >= 67 ? '右' : '中'
  const vertical = y <= 33 ? '上' : y >= 67 ? '下' : '中'
  const lines = [
    '【标注】',
    `页面：${payload.url}`,
    `标题：${payload.title}`,
    `元素：${payload.selector}`,
    `文字：${payload.text.length > 0 ? payload.text : '（无文字）'}`,
    `方位：${horizontal}${vertical} · ${Math.round(rect.width)}×${Math.round(rect.height)}px · ${x}% / ${y}%`,
    `我的备注：${payload.note.length > 0 ? payload.note : '（无）'}`,
  ]
  return `${lines.join('\n')}\n`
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
