/**
 * Standalone renderer for the dispatch board's client half.
 *
 * The plugin is normally mounted by the DSH shell, which supplies the slots,
 * locale, workspace/session snapshots, and Session status map. This page
 * supplies the same values from fixtures so the panel can be opened in a plain
 * browser while its layout and interactions are verified; nothing here ships
 * with the plugin.
 */
(function () {
  const React = window.React
  const ReactDOM = window.ReactDOM
  const STORE_KEY = 'dsh.dispatch-board.v1'
  const NS = 'dispatch.board'
  // `?no-presets=1` exercises the deployment that mounts the Agent-preset
  // domain with an empty roster: the picker must still show the default.
  const noAgentPresets = new URLSearchParams(location.search).get('no-presets') === '1'

  const DICTS = {} // filled by the plugin's own register call
  const slotRegistrations = []
  let moduleExports = null

  // The bundle is built with the automatic JSX runtime, and the React UMD
  // build ships no `react/jsx-runtime`, so the table answers with a shim.
  const jsx = (type, props, key) => React.createElement(type, key === undefined ? props : { ...props, key })
  const jsxRuntime = { jsx, jsxs: jsx, Fragment: React.Fragment }

  window.__ModuleLoader__ = {
    load(spec) {
      moduleExports = spec.factory((name) => {
        if (name === 'react') return React
        if (name === 'react-dom') return ReactDOM
        if (name === 'react/jsx-runtime' || name === 'react/jsx-dev-runtime') return jsxRuntime
        if (name === '@deepseek-ai/dsh-client-ui-primitives') return primitivesStub()
        throw new Error(`unexpected require: ${name}`)
      })
    },
  }


  /**
   * The platform primitives the panel reads, reduced to what a page needs to
   * show a report and a file: inline-code paths become openers, and code lines
   * keep their own elements so line jumps and the find bar have targets.
   */
  function primitivesStub() {
    const Delegate = React.createContext({})
    const MarkdownDelegateProvider = ({ children, ...rest }) => React.createElement(Delegate.Provider, { value: rest }, children)
    const MarkdownText = (props) => {
      const delegate = React.useContext(Delegate)
      const tokens = [...new Set([...String(props.text ?? '').matchAll(/`([^`]+)`/g)].map((match) => match[1]))]
      const parts = []
      let rest = String(props.text ?? '')
      for (const token of tokens) {
        const at = rest.indexOf(`\`${token}\``)
        if (at === -1) continue
        parts.push(rest.slice(0, at))
        parts.push(React.createElement('button', {
          key: `token-${token}`,
          type: 'button',
          className: 'stub-file',
          'data-path': token.replace(/:\d+$/, ''),
          onClick: () => delegate.openFile?.(token.replace(/:\d+$/, ''), (() => { const line = Number(/:(\d+)$/.exec(token)?.[1] ?? 0); return line > 0 ? { line } : undefined })()),
        }, token))
        rest = rest.slice(at + `\`${token}\``.length)
      }
      parts.push(rest)
      return React.createElement('div', { className: 'stub-markdown' }, parts)
    }
    const CodeBlock = (props) => React.createElement(
      'pre',
      { 'data-code-block': '', className: 'stub-code' },
      String(props.code ?? '').split('\n').map((line, index) => React.createElement(
        'span', { key: index, className: 'line', style: { display: 'block' } }, line,
      )),
    )
    return {
      MarkdownText,
      MarkdownDelegateProvider,
      CodeBlock,
      languageForPath: () => undefined,
      formatQuoteText: (text) => String(text ?? ''),
    }
  }

  window.__harnessStart = function () {
    if (moduleExports === null) {
      document.getElementById('root').textContent = 'plugin bundle did not load'
      return
    }
    const plugin = moduleExports
    const ctx = createContext()
    plugin.apply(ctx)
    const entry = slotRegistrations.find((item) => item.name === 'main')
    if (!entry) {
      document.getElementById('root').textContent = 'main panel was not registered'
      return
    }
    const injected = entry.options.inject ? entry.options.inject() : {}
    const props = {
      ...injected,
      t: makeT(),
      useWorkspaces: (select) => select({ items: FIXTURE.workspaces }),
      useSessions: (select) => select({ ids: FIXTURE.sessionIds, byId: FIXTURE.sessions }),
      useSessionStatus: (select) => select(FIXTURE.statuses),
    }
    ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(entry.component, props))
    // `?dock=1` also mounts the conversation-view return control, which the
    // panel harness otherwise never shows. Click a card's 打开会话 to make the
    // board publish a return target for that Session.
    if (new URLSearchParams(location.search).get('dock') === '1') {
      const dock = slotRegistrations.find((item) => item.name === 'conversation.input.dock')
      if (dock) {
        const holder = document.createElement('div')
        holder.id = 'harness-dock'
        holder.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:200;background:var(--dsw-alias-bg-base);border-top:1px solid var(--dsw-alias-border-l1);padding:8px 16px'
        document.body.appendChild(holder)
        const injected = dock.options.inject ? dock.options.inject() : {}
        ReactDOM.createRoot(holder).render(React.createElement(dock.component, { ...injected, sessionId: 's1', t: makeT() }))
      }
    }
  }

  // -------------------------------------------------------------------------
  // Fixtures
  // -------------------------------------------------------------------------

  window.__harnessCalls = []
  const now = Date.now()
  const minutes = (n) => n * 60_000

  function thumbnail() {
    const canvas = document.createElement('canvas')
    canvas.width = 480
    canvas.height = 270
    const context = canvas.getContext('2d')
    const gradient = context.createLinearGradient(0, 0, 480, 270)
    gradient.addColorStop(0, '#3b4a6b')
    gradient.addColorStop(0.5, '#8b9cc4')
    gradient.addColorStop(1, '#d8c8a8')
    context.fillStyle = gradient
    context.fillRect(0, 0, 480, 270)
    context.fillStyle = 'rgba(255,255,255,.85)'
    context.font = '20px -apple-system, sans-serif'
    context.fillText('screenshot.png', 20, 250)
    return canvas.toDataURL('image/jpeg', 0.7)
  }

  const shot = thumbnail()

  const workspaces = [
    { workspaceId: 'w-deepseek', title: 'deepseek-harness', path: '/Users/somnuszyy9527/workspace/test/deepseek-harness', sessionIds: ['s1', 's2', 's3', 's4', 's5'] },
    { workspaceId: 'w-house', title: 'house-design', path: '/Users/somnuszyy9527/workspace/house-design', sessionIds: ['s6'] },
    { workspaceId: 'w-b2b', title: 'b2b-web', path: '/Users/somnuszyy9527/workspace/test/test-web-architecture/b2b', sessionIds: ['s7', 's8'] },
    { workspaceId: 'w-mono', title: 'monorepo-cook', path: '/Users/somnuszyy9527/workspace/test/test-web-architecture/monorepo-cook', sessionIds: [] },
    { workspaceId: 'w-admin', title: 'hongxing-admin-web', path: '/Users/somnuszyy9527/workspace/hongxing/hongxing-admin-web', sessionIds: ['s9'] },
    { workspaceId: 'w-stock', title: 'stock-front', path: '/Users/somnuszyy9527/workspace/stock-front', sessionIds: [] },
    { workspaceId: 'w-live', title: 'livestream-ai', path: '/Users/somnuszyy9527/workspace/livestream-ai', sessionIds: ['s10'] },
    { workspaceId: 'w-bot', title: 'bot-infra', path: '/Users/somnuszyy9527/workspace/bot-infra', sessionIds: [] },
    { workspaceId: 'w-novel', title: 'novel-writer', path: '/Users/somnuszyy9527/workspace/novel-writer', sessionIds: [] },
    { workspaceId: 'w-factory', title: 'project-factory', path: '/Users/somnuszyy9527/workspace/project-factory', sessionIds: [] },
    { workspaceId: 'w-sketch', title: 'sketch-notes', path: '/Users/somnuszyy9527/workspace/sketch-notes', sessionIds: [] },
    { workspaceId: 'w-sec', title: 'security-audit', path: '/Users/somnuszyy9527/workspace/security-audit', sessionIds: [] },
  ]

  function session(id, title, options = {}) {
    const pressure = options.pressure === undefined ? 42 : options.pressure
    // A Session the project never titled reports its directory as the display
    // title; `untitled` reproduces that without inventing a title.
    const untitled = options.untitled === true
    return {
      id,
      displayTitle: untitled ? 'deepseek-harness' : title,
      ...untitled ? {} : { title },
      running: options.running === true,
      blank: false,
      updatedAt: now - minutes(options.age ?? 8),
      projectionValues: {
        contextPressure: { pressureTokens: pressure * 1000, projectedTokens: pressure * 1000, contextWindow: 200_000 },
        sessionListMetadata: { blank: false, lastPromptAt: now - minutes(options.age ?? 8) },
        // The pickers name the preset a Session runs, so the fixtures carry the
        // same durable folds a real Session row does.
        permissions: { currentValue: options.permission ?? 'workspace-write' },
        agentPreset: options.agentPreset ?? 'standard',
        ...(options.modelSelection === undefined ? {} : { modelSelection: options.modelSelection }),
      },
    }
  }

  const sessionList = [
    session('s1', '调度台：停止本轮挪到右下角', { running: true, pressure: 17, age: 3 }),
    session('s2', '工作区面板与收纳交互', {
      pressure: 54,
      age: 12,
      permission: 'read-only',
      agentPreset: 'creator',
      modelSelection: {
        next: { provider: 'deepseek', model: 'deepseek-v4.1-pro', reasoningEffort: 'high' },
        lastUsed: { provider: 'deepseek', model: 'deepseek-v4.1-pro', reasoningEffort: 'high' },
      },
    }),
    session('s3', '插件设置面板重构', { pressure: 38, age: 26 }),
    session('s4', '会话标签跳转与返回调度台', { pressure: 81, age: 44 }),
    session('s5', '卡片按钮样式统一', { pressure: 22, age: 61 }),
    session('s6', '户型图墙体交互', { pressure: 33, age: 90 }),
    session('s7', '登录页样式返工', { pressure: 46, age: 120 }),
    session('s8', '权限菜单实现', { pressure: 12, age: 200 }),
    session('s9', '订单列表分页', { pressure: 66, age: 240 }),
    session('s10', '直播链路压测', { pressure: 28, age: 300 }),
  ]
  const sessions = Object.fromEntries(sessionList.map((row) => [row.id, row]))

  function pendingQuestion() {
    let snapshot = { countdown: { remainingMs: 240_000 } }
    const listeners = new Set()
    return {
      kind: 'question',
      key: 'q-1',
      sessionId: 's2',
      title: '需要你确认',
      questions: [
        {
          id: 'q-1',
          header: '调度台 / 布局',
          question: '已收纳卡片恢复后，是否自动关闭当前文件夹弹窗？',
          detail: '恢复会把卡片放回任务面板。如果这一批只剩最后一张，弹窗关掉更顺手；但如果还要继续恢复，保持打开更连贯。',
          multiSelect: false,
          options: [
            { label: '自动关闭（推荐）', description: '文件夹空了就淡出，不留下空弹窗' },
            { label: '保持打开', description: '恢复多张时不用反复点开文件夹' },
          ],
        },
        {
          id: 'q-2',
          header: '调度台 / 概览',
          question: '概览面板默认展开还是收起？',
          multiSelect: false,
          options: [
            { label: '默认展开' },
            { label: '默认收起' },
            { label: '记住上次状态' },
          ],
        },
      ],
      subscribe(listener) {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      getSnapshot() {
        return snapshot
      },
      answer() {
        snapshot = {}
        listeners.forEach((listener) => listener())
        return Promise.resolve()
      },
    }
  }

  // The prose the pending turn wrote before it asked: the board folds it from
  // the Session's own events, so the fixture feeds it through the stream.
  const pendingProse = [
    '先在本地核对了一圈，避免改错地方：',
    '',
    '- 搜过工作区所有 markdown 文档、全部会话日志（含 zstd 压缩包，约 1GB）、`~/.dsh/memory` 与 mneme 库；',
    '- 结果：`P3-10` 只出现在你这条消息里；`P1-3 / P2-6 / P2-7` 同时出现的唯一文档是 `docs/analysis/2026-12-07-auth-permission-hardening-plan.md`，但那份的 P3 只有一条 `P3-1`，而且这三项在那里已标「已实施」；',
    '- 会话里也没有第二份带 `P3-10` 的清单。',
    '',
    '所以先确认口径再动手：',
  ].join('\n')

  const question = pendingQuestion()
  const statuses = new Map([['s2', { pendingInteraction: question }]])

  const report = [
    '结论：完成',
    '改动：把停止本轮挪到卡片底部操作行右侧；操作按钮改成描边胶囊；工作区卡片加红色跑马灯边框。',
    '验证：`node build.mjs`；浏览器里逐项点过一遍。',
    '遗留：概览面板的 CPU/GPU 总占用拿不到浏览器 API，改用主线程延迟与帧率。',
    '交接：关键改动在 src/client.tsx 的 CSS 段与 ThreadCard。',
  ].join('\n')

  const threads = [
    {
      // Three turns: the card shows the newest one and keeps the earlier asks
      // and answers behind 展开全部.
      id: 't-running',
      turns: [
        {
          id: 't-running:1',
          task: '调度台里的回复区太挤，先把卡片信息层级理一遍，正文和附件分开。',
          status: 'done',
          createdAt: now - minutes(38),
          startedAt: now - minutes(38),
          endedAt: now - minutes(34),
          attachments: [{ kind: 'image', name: 'layout.png', bytes: 182_004, thumb: shot }],
          report: '已把卡片拆成「正文 + 附件」和「回复」两块，中间用一条虚线分开。',
        },
        {
          id: 't-running:2',
          task: '继续：把工作区徽标换成品牌色胶囊，暗色主题也要能看清。',
          status: 'done',
          createdAt: now - minutes(30),
          startedAt: now - minutes(30),
          endedAt: now - minutes(24),
          report: '徽标改成品牌色底 + 主色字，暗色下对比度 4.8:1。',
        },
        {
          id: 't-running:3',
          task: '继续：把停止本轮挪到右下角，和工作区卡片的红色跑马灯一起看效果。',
          status: 'running',
          createdAt: now - minutes(6),
          startedAt: now - minutes(6),
          requestId: 'rq-fixture-running',
        },
      ],
      workspaceId: 'w-deepseek',
      workspaceTitle: 'deepseek-harness',
      title: '1. 为什么调度台里输入 @ 和 / 无法触发原生输入框的提示，不要丢失原生输入框的能力',
      task: '1. 为什么调度台里输入 @ 和 / 无法触发原生输入框的提示，不要丢失原生输入框的能力\n2. 参考截图1，停止本轮按钮给我挪到右下角来，和打开会话这些按钮放在同一行\n3. 参考截图2，工作区面板中，有正在执行任务的 workspace 卡片，边框上做一个红色线无限滚动的动画',
      mode: 'continue',
      sessionId: 's1',
      sessionTitle: '调度台：停止本轮挪到右下角',
      createdAt: now - minutes(38),
      updatedAt: now - minutes(1),
    },
    {
      // A dispatch that created its own Session and left the default "new" mode
      // is not a continuation: no session tag, however the list names the row.
      id: 't-fresh',
      workspaceId: 'w-deepseek',
      workspaceTitle: 'deepseek-harness',
      title: '把概览面板的右边缘和对话框右侧对齐',
      mode: 'new',
      pendingKey: 'q-1',
      sessionId: 's2',
      sessionTitle: '工作区面板与收纳交互',
      createdAt: now - minutes(22),
      updatedAt: now - minutes(4),
      turns: [{
        id: 't-fresh:1',
        task: '把概览面板的右边缘和对话框右侧对齐；顺带检查窄窗口下概览不会压住停止本轮。',
        status: 'needs-input',
        createdAt: now - minutes(22),
        startedAt: now - minutes(22),
        requestId: 'rq-fixture-fresh',
      }],
    },
    {
      // A running turn with replies waiting behind it: the live turn stays on
      // top, and the queue has its own strip below it.
      id: 't-live',
      workspaceId: 'w-deepseek',
      workspaceTitle: 'deepseek-harness',
      title: '调度台插件现在 steer 为什么没做，问题在哪里，给我理由',
      mode: 'continue',
      sessionId: 's1',
      sessionTitle: '调度台：steer 与排队',
      createdAt: now - minutes(76),
      updatedAt: now - minutes(1),
      turns: [
        {
          id: 't-live:1',
          task: '先不聊 steer，看一下截图：\n1. 第一轮还在执行，后续轮次在排队的时候，应该是 running 态的展示在最上面，而不是排队的展示在上面\n2. 第一轮在 running，这时候直接取消正在排队的，直接删了就行，不需要展示“本轮已停止”，没啥意义\n3. 我觉得排队应该是一个独立的队列展示，排队的没必要直接进入 turn 卡片\n4. turn 卡片不好看，优化一下展示\n5. 原生 session 就有排队和插话的原生逻辑吧？我们不能直接利用原生的能力吗，我们只做 UI 交互可不可以',
          status: 'running',
          createdAt: now - minutes(76),
          startedAt: now - minutes(76),
          requestId: 'rq-fixture-live',
          steers: [{ text: '先按这个改，别动接口签名', at: now - minutes(40) }],
        },
        {
          id: 't-live:2',
          task: '测试 running 态继续，不用回复我',
          status: 'queued',
          createdAt: now - minutes(2),
          requestId: 'rq-fixture-q1',
        },
        {
          id: 't-live:3',
          task: '再补一条排队，确认队列只占一行、不挤进任务卡',
          status: 'queued',
          createdAt: now - minutes(1),
          requestId: 'rq-fixture-q2',
          steering: true,
          steerAtTurn: 2,
          attachments: [{ kind: 'image', name: 'before.png', bytes: 180_224 }],
        },
      ],
    },
    {
      // Two finished turns: the newest answer is open, the earlier one folded.
      id: 't-done',
      workspaceId: 'w-b2b',
      workspaceTitle: 'b2b-web',
      title: '登录页样式返工，顺便把表单校验文案统一成英文',
      mode: 'continue',
      sessionId: 's7',
      sessionTitle: '登录页样式返工',
      createdAt: now - minutes(90),
      updatedAt: now - minutes(48),
      turns: [
        {
          id: 't-done:1',
          task: '登录页样式返工，先把表单校验文案统一成英文。',
          status: 'done',
          createdAt: now - minutes(90),
          startedAt: now - minutes(90),
          endedAt: now - minutes(70),
          attachments: [{ kind: 'image', name: 'before.png', bytes: 180_224 }],
          report: '登录页已按新版式重排，校验文案统一为英文。',
        },
        {
          id: 't-done:2',
          task: '继续：顺手把「记住我」那一行和按钮的间距对齐。',
          status: 'done',
          createdAt: now - minutes(60),
          startedAt: now - minutes(60),
          endedAt: now - minutes(48),
          report: '登录页已按新版式重排，校验文案统一为英文。回调改动在 `src/client.tsx:400`，另外看 `src/other.ts`。',
          // The change block and the file rail read this list the way the card
          // reads the Host summary; the viewer's comparison comes from the page.
          changes: {
            seq: 7,
            turn: 2,
            files: [
              { path: 'src/client.tsx', display: 'src/client.tsx', added: 12, deleted: 3 },
              { path: 'src/other.ts', display: 'src/other.ts', added: 4, deleted: 1 },
            ],
            total: 2,
            added: 16,
            deleted: 4,
          },
        },
      ],
    },
    {
      id: 't-failed',
      workspaceId: 'w-admin',
      workspaceTitle: 'hongxing-admin-web',
      title: '订单列表分页改成服务端分页',
      task: '订单列表分页改成服务端分页，接口分页参数按 page/size 传。',
      mode: 'fork',
      status: 'failed',
      sessionId: 's9',
      sessionTitle: '订单列表分页',
      createdAt: now - minutes(200),
      updatedAt: now - minutes(150),
      endedAt: now - minutes(150),
      error: '分叉失败：parent session is busy',
    },
    {
      id: 't-filed-1',
      workspaceId: 'w-deepseek',
      workspaceTitle: 'deepseek-harness',
      title: '插件设置面板：点击空白处自动关闭',
      task: '插件设置面板：点击空白处自动关闭，并且把设置项排版重新做一遍。',
      mode: 'new',
      status: 'done',
      sessionId: 's3',
      sessionTitle: '插件设置面板重构',
      createdAt: now - minutes(400),
      updatedAt: now - minutes(360),
      endedAt: now - minutes(360),
      filed: true,
      filedAt: now - minutes(300),
      report,
    },
    {
      id: 't-filed-2',
      workspaceId: 'w-deepseek',
      workspaceTitle: 'deepseek-harness',
      title: '卡片按钮样式统一成描边胶囊',
      task: '卡片按钮样式统一成描边胶囊，文字颜色保持不变。',
      mode: 'new',
      status: 'done',
      sessionId: 's5',
      sessionTitle: '卡片按钮样式统一',
      createdAt: now - minutes(500),
      updatedAt: now - minutes(470),
      endedAt: now - minutes(470),
      filed: true,
      filedAt: now - minutes(420),
      report,
    },
    {
      id: 't-filed-3',
      workspaceId: 'w-b2b',
      workspaceTitle: 'b2b-web',
      title: '权限菜单按角色渲染',
      task: '权限菜单按角色渲染，去掉硬编码的 admin 分支。',
      mode: 'new',
      status: 'done',
      sessionId: 's8',
      sessionTitle: '权限菜单实现',
      createdAt: now - minutes(700),
      updatedAt: now - minutes(660),
      endedAt: now - minutes(660),
      filed: true,
      filedAt: now - minutes(640),
      report,
    },
  ]

  const FIXTURE = {
    workspaces,
    sessions,
    sessionIds: sessionList.map((row) => row.id),
    statuses,
  }

  // One card keeps its turns; the fixtures above that still carry a single
  // prompt on the card are read as card 1 with one turn.
  const ledgerThreads = threads.map((thread) => {
    if (Array.isArray(thread.turns)) {
      return {
        id: thread.id,
        workspaceId: thread.workspaceId,
        workspaceTitle: thread.workspaceTitle,
        title: thread.title,
        mode: thread.mode,
        ...(thread.sessionId === undefined ? {} : { sessionId: thread.sessionId }),
        ...(thread.sessionTitle === undefined ? {} : { sessionTitle: thread.sessionTitle }),
        createdAt: thread.createdAt,
        updatedAt: thread.updatedAt,
        ...(thread.filed ? { filed: true, filedAt: thread.filedAt } : {}),
        ...(thread.pendingKey === undefined ? {} : { pendingKey: thread.pendingKey }),
        ...(thread.agentPreset === undefined ? {} : { agentPreset: thread.agentPreset }),
        turns: thread.turns,
      }
    }
    return {
      id: thread.id,
      workspaceId: thread.workspaceId,
      workspaceTitle: thread.workspaceTitle,
      title: thread.title,
      mode: thread.mode,
      ...(thread.sessionId === undefined ? {} : { sessionId: thread.sessionId }),
      ...(thread.sessionTitle === undefined ? {} : { sessionTitle: thread.sessionTitle }),
      createdAt: thread.createdAt,
      updatedAt: thread.updatedAt,
      ...(thread.filed ? { filed: true, filedAt: thread.filedAt } : {}),
      ...(thread.pendingKey === undefined ? {} : { pendingKey: thread.pendingKey }),
      turns: [{
        id: `${thread.id}:1`,
        task: thread.task,
        status: thread.status,
        createdAt: thread.createdAt,
        ...(thread.startedAt === undefined ? {} : { startedAt: thread.startedAt }),
        ...(thread.endedAt === undefined ? {} : { endedAt: thread.endedAt }),
        ...(thread.report === undefined ? {} : { report: thread.report }),
        ...(thread.error === undefined ? {} : { error: thread.error }),
        ...(thread.attachments === undefined ? {} : { attachments: thread.attachments }),
      }],
    }
  })

  window.localStorage.setItem(STORE_KEY, JSON.stringify({
    v: 4,
    threads: ledgerThreads,
    settings: {
      defaultMode: 'new',
      suggestNewAbove: 75,
      maxHandoffChars: 3000,
      reportFormat: '结论：完成 / 部分完成 / 阻塞\n改动：涉及的文件与要点\n验证：跑过的命令与结果\n遗留：需要我决策的事\n交接：给下一个会话的最小上下文',
    },
    ui: { workspaceCollapsed: false, filedCollapsed: false, selectedWorkspaceId: 'w-deepseek' },
  }))

  // -------------------------------------------------------------------------
  // Shell stubs
  // -------------------------------------------------------------------------

  function makeT() {
    return function t(key, params) {
      const template = DICTS.zh?.[key] ?? key
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''))
    }
  }

  function createContext() {
    return {
      effect(fn) {
        const disposer = fn()
        return () => { if (typeof disposer === 'function') disposer() }
      },
      inject(dependencies, callback) {
        // Every stub service exists here, so the scope resolves immediately.
        callback(this)
        return () => {}
      },
      get() { return undefined },
      locale: {
        register(namespace, dictionaries) {
          Object.assign(DICTS, dictionaries)
          return () => {}
        },
        bind() { return makeT() },
        resolveText() { return undefined },
      },
      slots: {
        inject(name, register) { register() },
        register(options, component) {
          slotRegistrations.push({ name: options.name, id: options.id, options, component })
          return () => {}
        },
      },
      layout: { selectPanel() {} },
      workspaces: { list: { getSnapshot: () => ({ items: FIXTURE.workspaces }) } },
      sessions: {
        list: { getSnapshot: () => ({ ids: FIXTURE.sessionIds, byId: FIXTURE.sessions }) },
        refresh: async () => undefined,
        create: async (options) => {
          window.__harnessCalls.push(['create', options])
          return 's-new'
        },
        fork: async () => 's-new',
        using: async (sessionId, options, callback) => callback({
          binding: { session: { getSnapshot: () => ({ openState: 'open' }) } },
        }),
      },
      uiSession: {
        sessionStatus: {
          subscribe: () => () => {},
          getSnapshot: () => FIXTURE.statuses,
        },
      },
      uiWorkspace: { openSession() {} },
      remote: {
        fileReferences: {
          list: async (sessionId, query) => {
            window.__harnessCalls.push(['fileReferences', sessionId, query])
            const rows = [
              { path: 'src', kind: 'directory' },
              { path: 'src/client.tsx', kind: 'file' },
              { path: 'src/pay/callback.ts', kind: 'file' },
              { path: 'docs/read me.md', kind: 'file' },
            ]
            const needle = String(query ?? '').toLowerCase()
            return { ok: true, value: rows.filter(row => needle.length === 0 || row.path.toLowerCase().includes(needle)) }
          },
        },
        commands: {
          list: async () => ({
            ok: true,
            value: [
              { name: 'compact', description: '压缩较早的会话历史' },
              { name: 'goal', description: '设置长任务目标', input: { hint: '[<objective>]', attachments: true } },
              { name: 'permission', description: '切换权限预设', input: { hint: '<preset>' } },
            ],
          }),
          execute: async (sessionId, line) => {
            window.__harnessCalls.push(['execute', sessionId, line])
            return { ok: true, value: { kind: 'ok', text: '' } }
          },
        },
        skills: {
          list: async () => ({
            ok: true,
            value: { skills: [
              { name: 'dsh-code-review', description: '审查 PR', modelInvocable: true },
              { name: 'private-skill', description: '仅用户可调用', modelInvocable: false },
            ] },
          }),
        },
        workspaceFiles: {
          stat: async (sessionId, path) => ({
            ok: true,
            value: { absolutePath: `/Users/somnuszyy9527/workspace/test/deepseek-harness/${String(path).replace(/^\//, '')}`, bytes: 4096 },
          }),
          read: async (sessionId, path, options) => {
            const offset = Number(options?.offset ?? 1)
            const start = Math.max(0, offset - 1)
            const page = Array.from({ length: 120 }, (_, index) => `const line${start + index + 1} = ${start + index + 1} // ${path}`)
            return { ok: true, value: { text: page.join('\n'), eof: start + page.length >= 600 } }
          },
        },
        session: {
          // Desktop path gestures: the settings read this capability and the
          // open rules hand files through it.
          canOpenWorkspacePath: async () => ({ ok: true, value: true }),
          workspacePathApplications: async (request) => {
            window.__harnessCalls.push(['applications', request])
            return { ok: true, value: [
              { id: '/Applications/Visual Studio Code.app', name: 'Visual Studio Code', default: true, icon: null },
              { id: '/Applications/Cursor.app', name: 'Cursor', default: false, icon: null },
              { id: '/Applications/Preview.app', name: 'Preview', default: false, icon: null },
            ] }
          },
          openWorkspacePath: async (request) => {
            window.__harnessCalls.push(['openPath', request])
            return { ok: true, value: { opened: true } }
          },
          wait: () => new Promise(() => {}),
          state: async () => ({ ok: true, value: { cursor: 0, running: false, queue: [] } }),
          updateQueue: async () => ({ ok: true, value: { accepted: true } }),
          // Fixture Sessions are not driven by a Host, so the stream only has
          // to open and stay quiet: the running card keeps its state.
          follow: async function* follow(request, signal) {
            const sessionId = request?.address?.sessionId
            const records = sessionId === 's2'
              ? [{
                  type: 'event',
                  event: {
                    type: 'assistant/message',
                    seq: 2,
                    time: Date.now() - minutes(4),
                    data: { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: pendingProse }] } },
                  },
                }]
              : []
            yield { type: 'snapshot', header: { id: sessionId }, cursor: 0, records, hasMore: false, projections: {} }
            while (!signal?.aborted) await new Promise(resolve => setTimeout(resolve, 1000))
          },
          // Handoff reads a Session's log tail; two messages are enough to build
          // a brief, and every fixture Session gets its own wording.
          events: async (request) => {
            const id = request?.address?.sessionId
            const row = sessions[id]
            if (!row) return { ok: true, value: { records: [], hasMore: false } }
            const records = [
              { event: { seq: 1, type: 'user/message', data: { content: [{ type: 'text', text: `把「${row.displayTitle}」这块接着改完。` }] } } },
              { event: { seq: 2, type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '已改完并通过构建；剩下的交互细节下次继续。' }] } } } },
            ]
            return { ok: true, value: { records, hasMore: false } }
          },
          prompt: async (request) => { window.__harnessCalls.push(['prompt', request.sessionId]); return { ok: true } },
          cancel: async () => ({ ok: true }),
          selectModel: async (request) => {
            window.__harnessCalls.push(['selectModel', `${request.provider}/${request.model}`, request.sessionId])
            return { ok: true, value: { selected: request } }
          },
          modelCatalog: async () => ({
            ok: true,
            value: {
              default: { provider: 'deepseek', model: 'deepseek-v4.1-flash' },
              routableProviders: ['deepseek', 'deepseek-account'],
              groups: [
                { id: 'deepseek', name: 'DeepSeek', models: [
                  {
                    id: 'deepseek-v4.1-flash',
                    name: 'DeepSeek V4.1 Flash',
                    reasoning: {
                      defaultEffort: 'medium',
                      efforts: [
                        { id: 'off', name: '关闭' },
                        { id: 'low', name: '低' },
                        { id: 'medium', name: '中' },
                        { id: 'high', name: '高' },
                        { id: 'xhigh', name: '极高', description: '更慢，适合难问题' },
                      ],
                    },
                  },
                  {
                    id: 'deepseek-v4.1-pro',
                    name: 'DeepSeek V4.1 Pro',
                    reasoning: {
                      defaultEffort: 'high',
                      efforts: [
                        { id: 'low', name: '低' },
                        { id: 'high', name: '高' },
                        { id: 'max', name: '最大' },
                      ],
                    },
                  },
                  { id: 'deepseek-embedding', name: 'DeepSeek Embedding' },
                ] },
                { id: 'deepseek-account', name: 'DeepSeek Account', models: [
                  { id: 'deepseek-chat', name: 'deepseek-chat' },
                  { id: 'deepseek-reasoner', name: 'deepseek-reasoner' },
                ] },
                { id: 'local', name: '本地 llama.cpp', models: [
                  { id: 'qwen2.5-coder-14b', name: 'qwen2.5-coder-14b' },
                ] },
              ],
              failures: [],
            },
          }),
        },
        commands: {
          execute: async (sessionId, line) => {
            window.__harnessCalls.push(['command', line, sessionId])
            return { ok: true, value: { commandId: 'c1', result: { kind: 'success', text: line } } }
          },
        },
        agentPresets: {
          list: async () => ({
            ok: true,
            value: {
              presets: noAgentPresets
                ? []
                : [
                    { id: 'standard', name: '标准模式', description: '处理代码、文件和资料', isDefault: true },
                    { id: 'creator', name: '创造模式', description: '用对话定制 DSH' },
                    { id: 'broken-one', name: '坏掉的模式', broken: 'missing plugin' },
                  ],
            },
          }),
        },
        permissionPresets: {
          catalog: async () => ({
            ok: true,
            value: {
              options: [
                { value: 'read-only', name: '只读', description: '不能写文件' },
                { value: 'workspace-write', name: '工作区可写', description: '只能改工作区内的文件' },
                { value: 'full-access', name: '完全访问', description: '可以执行任意命令' },
                { value: 'auto', name: '自动', description: '自动判断' },
              ],
              defaultOptions: [{ value: 'workspace-write', name: '工作区可写' }],
              defaultPreset: 'workspace-write',
            },
          }),
        },
      },
    }
  }

  if (new URLSearchParams(location.search).get('theme') === 'dark') {
    document.body.dataset.dsDarkTheme = ''
  }
})()
