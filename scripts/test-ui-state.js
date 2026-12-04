const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

// Test the renderer's actual TypeScript reducer without depending on emitted
// files or a particular Node.js version's native TypeScript support.
const source = fs.readFileSync(path.join(__dirname, '../src/launcher-activity.ts'), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText
const activityModule = import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)

test('crash notice is terminal, survives operation cleanup, and expires in 15 seconds', async () => {
  const { launcherActivityReducer: reduce, initialLauncherActivity: initial, ERROR_NOTICE_DURATION_MS } = await activityModule
  assert.equal(ERROR_NOTICE_DURATION_MS, 15000)
  let state = reduce(initial, { type: 'event', data: { message: 'Игра завершена с кодом -1', gameExited: true, exitCode: -1 } })
  assert.equal(state.tone, 'error')
  assert.equal(state.isBusy, false)
  assert.equal(state.progressInfo.label, state.status)
  state = reduce(state, { type: 'progress', info: null })
  state = reduce(state, { type: 'busy', value: false })
  assert.equal(state.progressInfo.tone, 'error')
  state = reduce(state, { type: 'expire', revision: state.revision })
  assert.equal(state.status, 'Готово')
  assert.equal(state.progressInfo, null)
})

test('new installation replaces both crash fields and a stale timer cannot clear it', async () => {
  const { launcherActivityReducer: reduce, initialLauncherActivity: initial } = await activityModule
  let state = reduce(initial, { type: 'status', message: 'Ошибка запуска: Java' })
  const crashRevision = state.revision
  state = reduce(state, { type: 'busy', value: true })
  state = reduce(state, { type: 'status', message: 'Установка новой сборки...' })
  assert.equal(state.tone, 'info')
  assert.equal(state.progressInfo.label, state.status)
  state = reduce(state, { type: 'event', data: { message: 'Скачивание модов', progress: { current: 4, total: 10 } } })
  assert.equal(state.status, 'Скачивание модов')
  assert.deepEqual(state.progressInfo, { label: state.status, current: 4, total: 10, tone: 'info' })
  assert.equal(reduce(state, { type: 'expire', revision: crashRevision }), state)
  state = reduce(state, { type: 'status', message: 'Сборка установлена' })
  state = reduce(state, { type: 'busy', value: false })
  assert.equal(state.progressInfo, null)
  assert.equal(state.status, 'Сборка установлена')
})

test('any informational update dismisses an old error in both places', async () => {
  const { launcherActivityReducer: reduce, initialLauncherActivity: initial } = await activityModule
  const error = reduce(initial, { type: 'status', message: 'Ошибка запуска' })
  const updated = reduce(error, { type: 'status', message: 'Настройки сохранены' })
  assert.equal(updated.status, 'Настройки сохранены')
  assert.equal(updated.tone, 'info')
  assert.equal(updated.progressInfo, null)
  assert.equal(reduce(updated, { type: 'expire', revision: error.revision }), updated)
})

test('older error timer cannot dismiss a newer error', async () => {
  const { launcherActivityReducer: reduce, initialLauncherActivity: initial } = await activityModule
  const first = reduce(initial, { type: 'status', message: 'Ошибка запуска' })
  const second = reduce(first, { type: 'status', message: 'Ошибка установки' })
  assert.equal(reduce(second, { type: 'expire', revision: first.revision }), second)
})

test('game startup finishes progress and runtime logs cannot resurrect it', async () => {
  const { launcherActivityReducer: reduce, initialLauncherActivity: initial } = await activityModule
  let state = reduce(initial, { type: 'event', data: { message: 'Подготовка игры' } })
  assert.equal(state.isBusy, true)
  state = reduce(state, { type: 'event', data: { message: 'Игра запущена', gameStarted: true, phase: 'running' } })
  assert.equal(state.isBusy, false)
  assert.equal(state.progressInfo, null)
  assert.equal(reduce(state, { type: 'event', data: { message: 'Minecraft stdout', stream: 'log', phase: 'preparing' } }), state)
  state = reduce(state, { type: 'event', data: { message: 'Вылет', tone: 'error', phase: 'error' } })
  assert.equal(reduce(state, { type: 'event', data: { message: 'Delayed stdout', stream: 'log' } }), state)
})

test('normal exit is not an error and preparation errors do not leave the launcher busy', async () => {
  const { launcherActivityReducer: reduce, initialLauncherActivity: initial } = await activityModule
  const closed = reduce(initial, { type: 'event', data: { message: 'Игра завершена успешно', gameExited: true, exitCode: 0 } })
  assert.equal(closed.status, 'Готово')
  assert.equal(closed.tone, 'info')
  assert.equal(closed.progressInfo, null)
  const failed = reduce(initial, { type: 'event', data: { message: 'Нет Java', tone: 'error', phase: 'error' } })
  assert.equal(failed.isBusy, false)
  assert.equal(failed.progressInfo.label, 'Нет Java')
})

test('a code-zero crash remains an error, while a genuinely clean close resets both status fields', async () => {
  const { launcherActivityReducer: reduce, initialLauncherActivity: initial } = await activityModule
  const crashed = reduce(initial, { type: 'event', data: { message: 'Minecraft crash report', gameExited: true, exitCode: 0, tone: 'error', phase: 'error' } })
  assert.equal(crashed.tone, 'error')
  assert.equal(crashed.progressInfo.label, 'Minecraft crash report')
  const closed = reduce(crashed, { type: 'event', data: { message: 'Игра завершена успешно', gameExited: true, exitCode: 0 } })
  assert.equal(closed.status, 'Готово')
  assert.equal(closed.tone, 'info')
  assert.equal(closed.progressInfo, null)
  assert.equal(closed.isBusy, false)
})
