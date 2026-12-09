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

/** Copy the in-page panel shows, owned by the board's dictionaries. */
export interface AnnotatorLabels {
  readonly titlePrefix: string
  readonly placeholder: string
  readonly shot: string
  readonly submit: string
  readonly cancel: string
  readonly hint: string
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

  function showNote(el) {
    closeNote()
    selected = el
    var panel = document.createElement('div')
    panel.id = '__dshBoardNote'
    panel.style.cssText = [
      'position:fixed', 'right:16px', 'top:16px', 'width:300px',
      'z-index:2147483001', 'background:#fff', 'color:#111',
      'font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      'padding:10px', 'border-radius:8px', 'box-shadow:0 12px 32px rgba(0,0,0,.35)',
      'box-sizing:border-box'
    ].join(';')
    var head = document.createElement('div')
    head.textContent = LABELS.titlePrefix + ' ' + el.tagName.toLowerCase() + (el.id ? '#' + el.id : '')
    head.style.cssText = 'font-weight:500;margin-bottom:6px'
    var area = document.createElement('textarea')
    area.placeholder = LABELS.placeholder
    area.style.cssText = [
      'width:100%', 'height:72px', 'box-sizing:border-box', 'resize:vertical',
      'font:inherit', 'padding:6px', 'border:1px solid #d0d4dc', 'border-radius:6px'
    ].join(';')
    var shotRow = document.createElement('label')
    shotRow.style.cssText = 'display:flex;align-items:center;gap:6px;margin-top:6px;font-size:12px;color:#444'
    var shotBox = document.createElement('input')
    shotBox.type = 'checkbox'
    var shotText = document.createElement('span')
    shotText.textContent = LABELS.shot
    shotRow.appendChild(shotBox)
    shotRow.appendChild(shotText)
    var hint = document.createElement('div')
    hint.textContent = LABELS.hint
    hint.style.cssText = 'margin-top:4px;font-size:11px;color:#7a8090'
    var row = document.createElement('div')
    row.style.cssText = 'display:flex;gap:6px;justify-content:flex-end;margin-top:8px'
    var cancel = document.createElement('button')
    cancel.textContent = LABELS.cancel
    cancel.style.cssText = 'font:inherit;padding:4px 10px;border:1px solid #d0d4dc;background:#fff;border-radius:6px;cursor:pointer'
    var submit = document.createElement('button')
    submit.textContent = LABELS.submit
    submit.style.cssText = 'font:inherit;padding:4px 10px;border:0;background:#2f6fed;color:#fff;border-radius:6px;cursor:pointer'
    cancel.addEventListener('click', function (event) { event.stopPropagation(); stop() })
    submit.addEventListener('click', function (event) {
      event.stopPropagation()
      commit(area, shotBox.checked, el)
    })
    area.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { event.stopPropagation(); stop() }
    })
    row.appendChild(cancel)
    row.appendChild(submit)
    panel.appendChild(head)
    panel.appendChild(area)
    panel.appendChild(shotRow)
    panel.appendChild(hint)
    panel.appendChild(row)
    document.documentElement.appendChild(panel)
    note = panel
    area.focus()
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
    if (!active || selected !== null) return
    var target = document.elementFromPoint(event.clientX, event.clientY)
    if (target === null || mine(target) || target === document.documentElement || target === document.body) return
    event.preventDefault()
    event.stopPropagation()
    paint(target)
    showNote(target)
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
 * @param guest - an attached, ready guest.
 * @returns the validated payload, or `null`.
 */
export async function takePayload(guest: Guest): Promise<AnnotationPayload | null> {
  let value: unknown
  try {
    value = await guest.evaluate(`window.${SCRIPT_KEY} ? window.${SCRIPT_KEY}.consume() : null`)
  } catch {
    return null
  }
  return readPayload(value)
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
  const frame = readBox(viewport)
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
