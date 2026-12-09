#!/usr/bin/env node
/**
 * Regenerate `design-skills/` from the pinned OpenDesign upstream revision.
 *
 * The bundle ships these skills as plain `SKILL.md` directories so the
 * `preset-designer` declaration can scan them through `skill-filesystem`; nothing
 * is copied into the user's DSH home. Every entry is pinned to UPSTREAM_SHA so a
 * rebuild is byte-stable and a source change is a reviewable diff.
 *
 * Usage: node scripts/sync-design-skills.mjs [--check]
 *   --check  regenerate into a temporary directory and diff against disk; exits
 *            non-zero when the checked-in copy is stale.
 */
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Upstream repository and revision every generated skill is pinned to. */
const UPSTREAM = {
  repo: 'nexu-io/open-design',
  sha: '7a50edc86d8bfc64dd702b3ebf33b438c4c22ac5',
  license: 'Apache-2.0',
}

/**
 * Design systems, split by the project type the user designs for.
 * `source` is the `design-systems/<source>/DESIGN.md` directory name.
 */
const SYSTEMS = [
  // 管理端 / B 端中后台
  { source: 'ant', name: 'od-admin-ant', description: '管理端中后台：Ant Design 官方视觉语言（配色、字号、间距、圆角、组件规范）。和 antd 6 对齐的后台页面优先用它。' },
  { source: 'linear-app', name: 'od-admin-linear', description: '管理端中后台：Linear 式密集中台——侧边栏、列表密度、细节控制与克制动效。' },
  { source: 'clickhouse', name: 'od-admin-clickhouse', description: '管理端中后台：数据密集型界面——宽表、指标卡、列对齐与紧凑行高。' },
  { source: 'stripe', name: 'od-admin-stripe', description: '管理端中后台：金额、表单、审批流的可信感——精细边框、分级灰阶、数字排版。' },
  { source: 'notion', name: 'od-admin-notion', description: '管理端中后台：文档型信息分层——块结构、层级标题、轻量分隔。' },
  { source: 'github', name: 'od-admin-github', description: '管理端中后台：开发者工具式后台——状态标签、列表行、代码与 diff 展示。' },
  // C 端商城 / 宣传页
  { source: 'shopify', name: 'od-store-shopify', description: 'C 端商城：电商交易链路（列表、详情、购物车、结算）的完整视觉与信息层级。' },
  { source: 'nike', name: 'od-store-nike', description: 'C 端商城宣传页：强视觉冲击的商品叙事——大图、满幅、运动感排版。' },
  { source: 'starbucks', name: 'od-store-starbucks', description: 'C 端商城宣传页：品牌温度与会员活动页——暖色、圆润版式、生活方式叙事。' },
  { source: 'apple', name: 'od-store-apple', description: 'C 端商城宣传页：产品分层叙事——黑/浅交替章节、大标题、胶囊按钮。' },
  { source: 'editorial', name: 'od-store-editorial', description: 'C 端商城宣传页：杂志式排版——栏宽、字号对比、留白节奏。' },
  { source: 'bento', name: 'od-store-bento', description: 'C 端商城宣传页：卖点宫格——一屏讲清多个功能，块状对比与统一圆角。' },
]

/** Functional skills copied verbatim apart from the frontmatter. */
const SKILLS = [
  // 管理端
  { source: 'web-design-guidelines', name: 'od-admin-web-guidelines', description: '开工前的页面规范基线：栅格、间距节奏、层级、可读性下限。做管理端页面时先读它。' },
  { source: 'login-flow', name: 'od-admin-login-flow', description: '登录 / 注册 / 找回 / 多步验证流程的页面结构与状态覆盖。' },
  { source: 'data-report', name: 'od-admin-data-report', description: '报表页结构：指标区、图表区、明细表的分工与排布。' },
  { source: 'design-review', name: 'od-admin-design-review', description: '交付前的设计自检清单：层级、对齐、对比度、状态覆盖。' },
  { source: 'impeccable-design-polish', name: 'od-admin-polish', description: '观感打磨：对齐、间距、光学修正、交互反馈的收尾清单。' },
  // C 端商城
  { source: 'copywriting', name: 'od-store-copywriting', description: '宣传页文案结构与标题写法：卖点排序、副标题、行动号召。' },
  { source: 'marketing-psychology', name: 'od-store-marketing-psychology', description: '转化心理：锚定、稀缺、社会证明、损失厌恶在页面上的落点。' },
  { source: 'brand-guidelines', name: 'od-store-brand-guidelines', description: '品牌一致性约束：标志用法、语气、色彩与图像基调。' },
  { source: 'screenshots-marketing', name: 'od-store-screenshots', description: '把产品截图包装成宣传素材：取景、叠加文案、多尺寸导出。' },
  { source: 'ad-creative', name: 'od-store-ad-creative', description: '投放素材的多尺寸变体：主视觉、文案层级、平台规格。' },
]

const RAW = `https://raw.githubusercontent.com/${UPSTREAM.repo}/${UPSTREAM.sha}`

/**
 * Fetch one upstream document.
 * @param path - repository-relative path.
 * @returns file text.
 * @throws {Error} when the response is not OK, so a missing source fails the sync.
 */
async function fetchText(path) {
  const response = await fetch(`${RAW}/${path}`)
  if (!response.ok) throw new Error(`GET ${path} failed: ${String(response.status)}`)
  return response.text()
}

/**
 * Strip a leading YAML frontmatter block from an upstream skill document.
 * @param text - raw document.
 * @returns the body without frontmatter.
 */
function bodyAfterFrontmatter(text) {
  if (!text.startsWith('---')) return text
  const end = text.indexOf('\n---', 3)
  if (end < 0) return text
  return text.slice(text.indexOf('\n', end + 1) + 1).replace(/^\n+/, '')
}

/**
 * Quote a value for a single-line YAML string.
 * @param value - description text.
 * @returns the quoted scalar.
 */
function yamlString(value) {
  return `'${value.replaceAll("'", "''")}'`
}

/**
 * Compose one skill document.
 * @param name - skill name.
 * @param description - one-line routing description.
 * @param body - skill body markdown.
 * @param source - upstream path the body came from.
 * @returns the SKILL.md text.
 */
function renderSkill(name, description, body, source) {
  return [
    '---',
    `name: ${name}`,
    `description: ${yamlString(description)}`,
    'metadata:',
    `  upstream: ${yamlString(`https://github.com/${UPSTREAM.repo}/blob/${UPSTREAM.sha}/${source}`)}`,
    `  license: ${UPSTREAM.license}`,
    '---',
    '',
    body.replace(/\s+$/, ''),
    '',
  ].join('\n')
}

/**
 * Build every skill document in memory.
 * @returns skill name to document text.
 */
async function build() {
  /** @type {Map<string, string>} */
  const files = new Map()
  for (const system of SYSTEMS) {
    const source = `design-systems/${system.source}/DESIGN.md`
    const body = await fetchText(source)
    files.set(system.name, renderSkill(system.name, system.description, body, source))
  }
  for (const skill of SKILLS) {
    const source = `skills/${skill.source}/SKILL.md`
    const body = bodyAfterFrontmatter(await fetchText(source))
    files.set(skill.name, renderSkill(skill.name, skill.description, body, source))
  }
  files.set(
    '_SOURCE.json',
    `${JSON.stringify({
      upstream: UPSTREAM.repo,
      revision: UPSTREAM.sha,
      license: UPSTREAM.license,
      note: 'Generated by scripts/sync-design-skills.mjs. Do not edit by hand.',
      systems: SYSTEMS.map(({ source, name }) => ({ source: `design-systems/${source}/DESIGN.md`, name })),
      skills: SKILLS.map(({ source, name }) => ({ source: `skills/${source}/SKILL.md`, name })),
    }, null, 2)}\n`,
  )
  return files
}

/**
 * Write generated files into a directory.
 * @param root - target `design-skills` directory.
 * @param files - generated documents.
 */
async function writeAll(root, files) {
  await rm(root, { recursive: true, force: true })
  await mkdir(root, { recursive: true })
  for (const [name, text] of files) {
    if (name === '_SOURCE.json') {
      await writeFile(join(root, name), text)
      continue
    }
    await mkdir(join(root, name), { recursive: true })
    await writeFile(join(root, name, 'SKILL.md'), text)
  }
}

/**
 * Compare generated files with the checked-in directory.
 * @param root - checked-in `design-skills` directory.
 * @param files - generated documents.
 * @returns mismatched skill names, or an empty array when identical.
 */
async function diff(root, files) {
  if (!existsSync(root)) return ['(design-skills directory missing)']
  const mismatched = []
  const onDisk = new Set(await readdir(root))
  for (const [name, text] of files) {
    const path = name === '_SOURCE.json' ? join(root, name) : join(root, name, 'SKILL.md')
    if (!existsSync(path)) {
      mismatched.push(name)
      continue
    }
    if ((await readFile(path, 'utf8')) !== text) mismatched.push(name)
    onDisk.delete(name)
  }
  for (const extra of onDisk) mismatched.push(`(unexpected) ${extra}`)
  return mismatched
}

const here = dirname(fileURLToPath(import.meta.url))
const target = join(here, '..', 'design-skills')
const check = process.argv.includes('--check')
const files = await build()

if (check) {
  const stale = await diff(target, files)
  if (stale.length > 0) {
    console.error(`design-skills is stale (${String(stale.length)}):\n${stale.join('\n')}`)
    process.exit(1)
  }
  console.log(`design-skills is up to date with ${UPSTREAM.repo}@${UPSTREAM.sha.slice(0, 7)} (${String(files.size - 1)} skills)`)
} else {
  const scratch = await mkdtemp(join(tmpdir(), 'design-skills-'))
  await writeAll(scratch, files)
  await rm(target, { recursive: true, force: true })
  await mkdir(dirname(target), { recursive: true })
  // Move the finished tree into place only after every fetch succeeded.
  const { cp } = await import('node:fs/promises')
  await cp(scratch, target, { recursive: true })
  await rm(scratch, { recursive: true, force: true })
  console.log(`wrote ${String(files.size - 1)} skills to ${target}`)
}
