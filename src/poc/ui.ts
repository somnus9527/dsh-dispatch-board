/**
 * POC strip: a body-level control surface for the browser experiments.
 *
 * It is deliberately plain DOM, not React: the strip has to stay on screen
 * after the board panel unmounts, which is the very behavior POC 1 measures.
 */
import { createCarrier, type PocCarrier } from './carrier.ts'
import { PocGuest, desktopBridge, errorMessage, type PocGuestState } from './guest.ts'
import { PocAnnotator } from './annotate.ts'

/** Test page the POC drives; it has to be an allowed http(s) address. */
const TEST_URL = 'https://example.com/'

/** Persistence baseline captured before a panel switch. */
interface Baseline {
  sentinel: string
  scrollY: number
  url: string
}

/** Fixture injected into the test page: a sentinel field, height, and scroll. */
const TEST_FIXTURE = String.raw`(function () {
  var existing = document.getElementById('poc-sentinel')
  if (existing) return existing.value
  var spacer = document.createElement('div')
  spacer.style.cssText = 'height:1800px;background:linear-gradient(180deg,#eef2ff,#fef2f2)'
  document.body.appendChild(spacer)
  var box = document.createElement('div')
  box.style.cssText = 'position:absolute;left:24px;top:1200px'
  box.innerHTML = '<label style="display:block;font:14px system-ui">POC sentinel</label>'
    + '<input id="poc-sentinel" style="width:320px;padding:8px;font:14px system-ui;border:1px solid #cbd5e1;border-radius:6px">'
  document.body.appendChild(box)
  var field = document.getElementById('poc-sentinel')
  field.value = 'SENTINEL-' + Date.now()
  window.scrollTo(0, 900)
  return field.value
})()`

/** Read the sentinel, scroll position, and address in one round trip. */
const READ_SENTINEL = String.raw`(function () {
  var field = document.getElementById('poc-sentinel')
  return {
    sentinel: field ? field.value : '',
    scrollY: Math.round(window.scrollY || 0),
    url: location.href
  }
})()`

/** Public handle the plugin body keeps for the POC. */
export interface BrowserPoc {
  /** Whether the desktop bridge can acquire a guest at all. */
  available(): boolean
  /** Show the strip, creating it on first use. */
  toggle(): void
  /** Release the guest and remove the strip. */
  dispose(): void
}

/**
 * Create the POC controller.
 * @returns a controller that creates nothing until it is first shown.
 */
export function createBrowserPoc(): BrowserPoc {
  let carrier: PocCarrier | undefined
  let guest: PocGuest | undefined
  let annotator: PocAnnotator | undefined
  let strip: HTMLElement | undefined
  let state: PocGuestState | undefined
  let baseline: Baseline | undefined
  let stopPoll: (() => void) | undefined
  const lines: string[] = []

  const log = (line: string): void => {
    const clock = new Date().toLocaleTimeString('zh-CN', { hour12: false })
    lines.push(`${clock} ${line}`)
    while (lines.length > 14) lines.shift()
    if (logElement !== undefined) logElement.textContent = lines.join('\n')
  }

  let statusElement: HTMLElement | undefined
  let logElement: HTMLElement | undefined
  let verifyElement: HTMLElement | undefined

  const render = (): void => {
    if (statusElement === undefined || state === undefined) return
    const rows = [
      `阶段 ${state.phase}`,
      `租约 ${state.lease === '' ? '—' : state.lease.slice(0, 8)}`,
      `地址 ${state.url === '' ? '—' : state.url.slice(0, 68)}`,
      `标题 ${state.title === '' ? '—' : state.title.slice(0, 60)}`,
      `加载 ${state.loading ? '中' : '完成'}${state.error === '' ? '' : ` · 错误 ${state.error.slice(0, 60)}`}`,
      `载体 ${carrier?.visible === true ? '显示' : '隐藏'}${guest?.webview === undefined ? ' · 无元素' : ' · 元素在'}`,
    ]
    statusElement.textContent = rows.join('\n')
  }

  const waitReady = async (): Promise<boolean> => {
    if (guest === undefined) return false
    for (let attempt = 0; attempt < 24; attempt += 1) {
      try {
        const ready = await guest.eval('document.readyState')
        if (ready === 'complete' || ready === 'interactive') return true
      } catch {
        // The document is between navigations; retry until it settles.
      }
      await new Promise<void>((resolve) => { window.setTimeout(resolve, 250) })
    }
    return false
  }

  const readSentinel = async (): Promise<Baseline | undefined> => {
    if (guest === undefined) return undefined
    try {
      const value = await guest.eval(READ_SENTINEL)
      if (value === null || typeof value !== 'object') return undefined
      const record = value as Partial<Baseline>
      if (typeof record.sentinel !== 'string' || typeof record.scrollY !== 'number') return undefined
      return { sentinel: record.sentinel, scrollY: record.scrollY, url: String(record.url ?? '') }
    } catch (error: unknown) {
      log(`读取页面状态失败：${errorMessage(error)}`)
      return undefined
    }
  }

  const button = (label: string, run: () => void): HTMLButtonElement => {
    const element = document.createElement('button')
    element.type = 'button'
    element.textContent = label
    element.style.cssText = [
      'font:12px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      'padding:4px 8px', 'border:1px solid #3a3a46', 'border-radius:6px',
      'background:#1a1a22', 'color:#e7e7ee', 'cursor:pointer', 'white-space:nowrap',
    ].join(';')
    element.addEventListener('click', () => {
      try {
        run()
      } catch (error: unknown) {
        log(`操作失败：${errorMessage(error)}`)
      }
    })
    return element
  }

  const buildStrip = (): void => {
    carrier ??= createCarrier(45)
    carrier.place({ left: 16, top: 64, width: 380, height: 320 })
    annotator ??= new PocAnnotator(log)
    guest ??= new PocGuest({
      carrier,
      workspace: 'dispatch-board-poc',
      log,
      onState: (next) => {
        state = next
        render()
      },
      onNavigated: (url) => {
        // A committed navigation replaces the document, so the injected script
        // is gone until the next inspection request installs it again.
        log(`已导航 ${url.slice(0, 60)}`)
      },
      onOpenRequested: (url) => {
        log(`页面请求新窗口，转为导航：${url.slice(0, 60)}`)
        void guest?.open(url).catch((error: unknown) => { log(`打开失败：${errorMessage(error)}`) })
      },
    })

    strip = document.createElement('div')
    strip.id = 'db-poc-strip'
    strip.style.cssText = [
      'position:fixed', 'left:16px', 'top:420px', 'z-index:2147482900',
      'width:380px', 'box-sizing:border-box', 'padding:10px',
      'background:#14141b', 'color:#e7e7ee', 'border:1px solid #2c2c38',
      'border-radius:10px', 'box-shadow:0 12px 32px rgba(0,0,0,.45)',
      'font:12px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
    ].join(';')

    const head = document.createElement('div')
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px'
    const title = document.createElement('strong')
    title.textContent = '浏览器 POC'
    title.style.cssText = 'font-size:13px;font-weight:500'
    const close = button('隐藏', () => { toggle() })
    head.append(title, close)

    const actions = document.createElement('div')
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px'
    actions.append(
      button('载入测试页', () => { void loadTestPage() }),
      button('记录基线', () => { void captureBaseline() }),
      button('校验保活', () => { void verifyPersistence() }),
      button('进入检视', () => { void startInspect() }),
      button('重建实例', () => { void rebuild() }),
      button('释放', () => { void guest?.release() }),
    )

    const status = document.createElement('pre')
    status.style.cssText = 'margin:0 0 8px;padding:6px;background:#0d0d12;border-radius:6px;font:11px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre-wrap;color:#c8d3e8'

    const verify = document.createElement('div')
    verify.style.cssText = 'margin-bottom:8px;font-weight:500'

    const logBox = document.createElement('pre')
    logBox.style.cssText = 'margin:0;padding:6px;background:#0d0d12;border-radius:6px;font:10.5px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre-wrap;max-height:110px;overflow:auto;color:#8f9bb3'

    strip.append(head, actions, status, verify, logBox)
    document.body.append(strip)
    statusElement = status
    verifyElement = verify
    logElement = logBox
    logBox.textContent = lines.join('\n')
    if (state !== undefined) render()
    log('POC 已就绪（桌面端才可申请网页实例）')
  }

  const loadTestPage = async (): Promise<void> => {
    if (guest === undefined) return
    log(`载入 ${TEST_URL}`)
    await guest.open(TEST_URL)
    if (!(await waitReady())) {
      log('页面未在 6 秒内就绪')
      return
    }
    try {
      const sentinel = await guest.eval(TEST_FIXTURE)
      log(`测试夹具已注入，sentinel=${String(sentinel)}`)
    } catch (error: unknown) {
      log(`注入夹具失败：${errorMessage(error)}`)
    }
  }

  const captureBaseline = async (): Promise<void> => {
    const current = await readSentinel()
    if (current === undefined) {
      log('基线读取失败：页面未就绪')
      return
    }
    baseline = current
    log(`基线：sentinel=${current.sentinel} scrollY=${current.scrollY}`)
    if (verifyElement !== undefined) verifyElement.textContent = '基线已记录，切走再回来看校验'
  }

  const verifyPersistence = async (): Promise<void> => {
    if (baseline === undefined) {
      log('先记录基线，再校验')
      return
    }
    const current = await readSentinel()
    if (current === undefined) {
      if (verifyElement !== undefined) verifyElement.textContent = '校验失败：读不到页面'
      log('校验失败：页面不可读（元素可能已被销毁）')
      return
    }
    const sameSentinel = current.sentinel === baseline.sentinel
    const sameScroll = Math.abs(current.scrollY - baseline.scrollY) <= 4
    const verdict = sameSentinel && sameScroll ? '通过：页面未重新加载' : '失败：页面状态丢失'
    if (verifyElement !== undefined) verifyElement.textContent = verdict
    log(`${verdict}（sentinel ${sameSentinel ? '一致' : '不一致'}，scrollY ${current.scrollY}/${baseline.scrollY}）`)
  }

  const startInspect = async (): Promise<void> => {
    if (guest === undefined || annotator === undefined) return
    if (!(await annotator.start(guest))) {
      log('检视模式未启动')
      return
    }
    stopPoll?.()
    stopPoll = annotator.poll(guest, (payload) => {
      log(`标注已回传：${payload.tagName} · ${payload.note.slice(0, 40)}`)
      if (verifyElement !== undefined) {
        verifyElement.textContent = `标注回传成功：${payload.selector}`
        verifyElement.title = JSON.stringify(payload)
      }
    })
    log('检视模式：悬停高亮，单击选中，Esc 退出')
  }

  const rebuild = async (): Promise<void> => {
    if (guest === undefined) return
    stopPoll?.()
    log('释放旧租约并重建（验证 lease 一次性）')
    await guest.rebuild()
  }

  const toggle = (): void => {
    if (strip === undefined) {
      buildStrip()
      return
    }
    const hidden = strip.style.display === 'none'
    strip.style.display = hidden ? 'block' : 'none'
    carrier?.place(hidden ? { left: 16, top: 64, width: 380, height: 320 } : null)
  }

  return {
    available() {
      return desktopBridge() !== undefined
    },
    toggle,
    dispose() {
      stopPoll?.()
      guest?.dispose().catch(() => undefined)
      carrier?.dispose()
      strip?.remove()
      strip = undefined
      carrier = undefined
      guest = undefined
    },
  }
}
