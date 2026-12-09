/**
 * POC annotator: an injected inspection mode plus its host-side bridge.
 *
 * The guest runs with a fixed main-process policy and no custom preload, so the
 * only channel into the page is `executeJavaScript`. The injected script keeps
 * its payload on a page global; the host polls it for the committed result.
 */
import type { PocGuest } from './guest.ts'

/** One committed annotation, as the page reports it. */
export interface AnnotationPayload {
  url: string
  title: string
  selector: string
  tagName: string
  text: string
  note: string
}

/** Global the injected script installs itself as. */
const SCRIPT_KEY = '__dshPocAnnotatorV1'

/**
 * The inspection script.
 *
 * Written as one IIFE string because it crosses into the page as source text.
 * It has no build step of its own: hover highlights the deepest element under
 * the pointer, a click freezes the selection and opens the note box, and
 * `Esc` leaves the mode. The committed payload is stored on
 * `window.__dshPocAnnotation` for the host to consume.
 */
const ANNOTATOR_SOURCE = String.raw`(function () {
  'use strict'
  var KEY = '${SCRIPT_KEY}'
  if (window[KEY]) return 'already-installed'
  var BOX_ID = '__dshPocBox'
  var NOTE_ID = '__dshPocNote'
  var active = false
  var selected = null
  var box = null
  var note = null

  function own(node) {
    return node instanceof Element && node.closest('#' + BOX_ID + ', #' + NOTE_ID) !== null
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
    box.id = BOX_ID
    box.style.cssText = [
      'position:fixed', 'pointer-events:none', 'z-index:2147483000',
      'border:2px solid #4c8dff', 'background:rgba(76,141,255,.14)',
      'border-radius:3px', 'display:none', 'box-sizing:border-box',
      'transition:none'
    ].join(';')
    document.documentElement.appendChild(box)
    return box
  }

  function paint(target) {
    var rect = target.getBoundingClientRect()
    var element = ensureBox()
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

  function commit(text) {
    var el = selected
    if (el === null) return null
    var payload = {
      url: location.href,
      title: document.title,
      selector: selectorOf(el),
      tagName: el.tagName.toLowerCase(),
      text: (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 400),
      note: String(text || '').slice(0, 2000)
    }
    window.__dshPocAnnotation = payload
    stop()
    return payload
  }

  function showNote(el) {
    selected = el
    closeNote()
    selected = el
    var panel = document.createElement('div')
    panel.id = NOTE_ID
    panel.style.cssText = [
      'position:fixed', 'right:16px', 'top:16px', 'width:300px',
      'z-index:2147483001', 'background:#fff', 'color:#111',
      'font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      'padding:10px', 'border-radius:8px', 'box-shadow:0 12px 32px rgba(0,0,0,.35)',
      'box-sizing:border-box'
    ].join(';')
    var head = document.createElement('div')
    head.textContent = '标注：' + el.tagName.toLowerCase() + (el.id ? '#' + el.id : '')
    head.style.cssText = 'font-weight:500;margin-bottom:6px'
    var area = document.createElement('textarea')
    area.placeholder = '写下要改什么…'
    area.style.cssText = [
      'width:100%', 'height:72px', 'box-sizing:border-box', 'resize:vertical',
      'font:inherit', 'padding:6px', 'border:1px solid #d0d4dc', 'border-radius:6px'
    ].join(';')
    var row = document.createElement('div')
    row.style.cssText = 'display:flex;gap:6px;justify-content:flex-end;margin-top:6px'
    var cancel = document.createElement('button')
    cancel.textContent = '取消'
    cancel.style.cssText = 'font:inherit;padding:4px 10px;border:1px solid #d0d4dc;background:#fff;border-radius:6px;cursor:pointer'
    var submit = document.createElement('button')
    submit.textContent = '提交标注'
    submit.style.cssText = 'font:inherit;padding:4px 10px;border:0;background:#2f6fed;color:#fff;border-radius:6px;cursor:pointer'
    cancel.addEventListener('click', function (event) { event.stopPropagation(); stop() })
    submit.addEventListener('click', function (event) {
      event.stopPropagation()
      commit(area.value)
    })
    area.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { event.stopPropagation(); stop() }
    })
    row.appendChild(cancel)
    row.appendChild(submit)
    panel.appendChild(head)
    panel.appendChild(area)
    panel.appendChild(row)
    document.documentElement.appendChild(panel)
    note = panel
    area.focus()
  }

  function onMove(event) {
    if (!active || selected !== null) return
    var target = document.elementFromPoint(event.clientX, event.clientY)
    if (target === null || own(target) || target === document.documentElement || target === document.body) {
      hideBox()
      return
    }
    paint(target)
  }

  function onClick(event) {
    if (!active || selected !== null) return
    var target = document.elementFromPoint(event.clientX, event.clientY)
    if (target === null || own(target) || target === document.documentElement || target === document.body) return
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
      var payload = window.__dshPocAnnotation || null
      window.__dshPocAnnotation = null
      return payload
    }
  }
  return 'installed'
})()`

/** Host-side annotator bound to one guest. */
export class PocAnnotator {
  private timer: number | undefined

  constructor(private readonly log: (line: string) => void) {}

  /**
   * Install the script in the current document when it is missing.
   * @param guest - attached, ready guest.
   * @returns whether the script is present afterwards.
   */
  async ensure(guest: PocGuest): Promise<boolean> {
    try {
      const present = await guest.eval(`typeof window.${SCRIPT_KEY} === 'object'`)
      if (present === true) return true
      const result = await guest.eval(ANNOTATOR_SOURCE)
      this.log(`annotator injected: ${String(result)}`)
      return result === 'installed' || result === 'already-installed'
    } catch (error: unknown) {
      this.log(`inject failed: ${error instanceof Error ? error.message : String(error)}`)
      return false
    }
  }

  /**
   * Enter inspection mode.
   * @param guest - attached, ready guest.
   * @returns whether the page entered the mode.
   */
  async start(guest: PocGuest): Promise<boolean> {
    if (!(await this.ensure(guest))) return false
    const result = await guest.eval(`window.${SCRIPT_KEY}.start()`)
    this.log(`inspect mode: ${String(result)}`)
    return result === 'started'
  }

  /**
   * Poll the page for a committed payload.
   * @param guest - attached, ready guest.
   * @param onPayload - called once per committed annotation.
   * @param intervalMs - poll spacing.
   * @returns a function that stops polling.
   */
  poll(guest: PocGuest, onPayload: (payload: AnnotationPayload) => void, intervalMs = 400): () => void {
    this.stopPolling()
    const tick = (): void => {
      void guest.eval(`window.${SCRIPT_KEY} ? window.${SCRIPT_KEY}.consume() : null`).then((value) => {
        if (value === null || typeof value !== 'object') return
        const payload = value as Partial<AnnotationPayload>
        if (typeof payload.note !== 'string' || typeof payload.selector !== 'string') return
        onPayload(payload as AnnotationPayload)
      }).catch(() => undefined)
    }
    this.timer = window.setInterval(tick, intervalMs)
    return () => { this.stopPolling() }
  }

  /** Stop polling for payloads. */
  stopPolling(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer)
    this.timer = undefined
  }
}
