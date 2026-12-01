// 扫档案 + 散文体日记（2026-12-01 用户实测反馈）
//
// 事故原貌（两条都在同一个人的档案上撞到）：
//   ① 档案常见的样子是 `记忆档案-会话1/日记/2026-10-19.md` —— **第三层**。
//      以前只扫两层，26 篇日记一颗星都出不来。
//   ② 星汐写出来的日记是散文（人话），可解析要求
//      「`## 2026-08` 月份标题」+「`- **10-19**：` 条目」**同时**成立，
//      散文一篇都不满足 → 日记全被当成记忆卡（或者干脆没星）。
//   还有个提醒：`日记.bak-20261120` 这种带后缀的目录以前匹配不上「别扫」，
//   于是同一份日记被扫两遍，星数翻倍。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

process.env.DSH_HOME = process.env.DSH_HOME || 'C:\\Windows\\Temp'
const { 扫档案文件夹, 解析一个文件 } = await import('../index.js')

const 根 = mkdtempSync(join(tmpdir(), '星汐扫档案-'))
const 档 = join(根, '记忆档案-会话1')

// 第三层：档/日记/2026-10-19.md（散文体，没有月份标题、没有 - **MM-DD**：）
mkdirSync(join(档, '日记'), { recursive: true })
writeFileSync(join(档, '日记', '2026-10-19.md'), '今天下午她一个人去看了海，回来的时候鞋上全是沙。\n', 'utf8')
// 结构化那种也要照旧认
writeFileSync(join(档, '日记', '2026-10-20.md'), '## 2026-10\n\n- **10-20**：她说想换个地方住，没细说。\n', 'utf8')
// 备份目录（带后缀）—— 不该被扫进来
mkdirSync(join(档, '日记.bak-20261120'), { recursive: true })
writeFileSync(join(档, '日记.bak-20261120', '2026-10-19.md'), '备份里的旧稿，不该出现在星图上\n', 'utf8')
// 记忆卡：文件名不是日期，不能当日记
writeFileSync(join(档, '记忆卡.md'), '## 一、她是谁\n\n- 她住在海边。\n', 'utf8')

test.after(() => { try { rmSync(根, { recursive: true, force: true }) } catch {} })

test('第三层子目录里的日记要扫得到（以前只扫两层 → 全丢）', () => {
  const 回 = 扫档案文件夹(档)
  const 日 = 回.星.filter((s) => s.kind === 'diary')
  assert.ok(日.length >= 2, '应该至少有两颗日记星，实际 ' + 日.length)
  assert.ok(日.some((s) => s.date === '2026-10-19'), '缺 10-19 那颗：' + JSON.stringify(日.map((s) => s.date)))
})

test('散文体日记也要出一颗星，日期取文件名', () => {
  const 星 = 解析一个文件(join(档, '日记', '2026-10-19.md'), '日记/2026-10-19')
  assert.equal(星.length, 1)
  assert.equal(星[0].kind, 'diary')
  assert.equal(星[0].date, '2026-10-19')
  assert.ok(星[0].text.includes('去看了海'), '正文要是整篇：' + 星[0].text)
})

test('结构化日记（## 月份 + - **MM-DD**：）照旧认，不受影响', () => {
  const 星 = 解析一个文件(join(档, '日记', '2026-10-20.md'), '日记/2026-10-20')
  assert.equal(星.length, 1)
  assert.equal(星[0].kind, 'diary')
  assert.equal(星[0].date, '2026-10-20')
  assert.ok(星[0].text.includes('换个地方住'))
})

test('`日记.bak-20261120` 这种带后缀的备份目录不许扫进来（否则星数翻倍）', () => {
  const 回 = 扫档案文件夹(档)
  assert.ok(!回.星.some((s) => String(s.text || '').includes('不该出现在星图上')), '备份目录被扫进来了')
})

test('记忆卡（文件名不是日期）不会被当成日记', () => {
  const 星 = 解析一个文件(join(档, '记忆卡.md'), '记忆卡')
  assert.ok(!星.some((s) => s.kind === 'diary'), '记忆卡被当成了日记')
})

test('同一个日期只该有一颗星（散文那份 + 备份那份不能各算一颗）', () => {
  const 回 = 扫档案文件夹(档)
  const 十九 = 回.星.filter((s) => s.kind === 'diary' && s.date === '2026-10-19')
  assert.equal(十九.length, 1, '2026-10-19 出现了 ' + 十九.length + ' 颗')
})

test('备份/旧稿/归档这些目录名，带不带前后缀都不扫', async () => {
  const 甲 = mkdtempSync(join(tmpdir(), '星汐别扫-'))
  for (const 名 of ['备份', '旧稿', '归档', 'node_modules', '日记.bak-1', '11-01-旧']) {
    mkdirSync(join(甲, 名), { recursive: true })
    writeFileSync(join(甲, 名, '2026-01-01.md'), '不该出现\n', 'utf8')
  }
  mkdirSync(join(甲, '日记'), { recursive: true })
  writeFileSync(join(甲, '日记', '2026-01-02.md'), '该出现\n', 'utf8')
  const 回 = 扫档案文件夹(甲)
  assert.ok(回.星.some((s) => s.date === '2026-01-02'), '正常的日记反而没扫到')
  assert.ok(!回.星.some((s) => s.date === '2026-01-01'), '备份目录里的文件被扫进来了')
  rmSync(甲, { recursive: true, force: true })
})
