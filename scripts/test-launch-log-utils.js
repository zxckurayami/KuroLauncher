const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { MAX_RECENT_LOG_ENTRIES, MAX_LOG_TAIL_BYTES, findLatestLaunchLog,
  parseRecentLogEntries, readRecentLaunchLog, clearGameLogs, parseCrashNotifications,
  readCrashNotifications, detectFatalLaunchOutput, isCrashExit, summarizeCrashReport } = require('../electron/launch-log-utils')

test('Notifications are empty without a real launch log', async () => {
  assert.deepEqual(await readRecentLaunchLog([]), { entries: [], hasLog: false, updatedAt: null })
  assert.deepEqual(parseRecentLogEntries('KuroLauncher\n{"profile":"example"}\n[bad date] [debug] ignored'), [])
})

test('Only the newest bounded set of real records appears, newest first', () => {
  const lines = Array.from({ length: 100 }, (_, index) => `[2026-09-17T12:00:00.000Z] [minecraft] Real message ${index}`)
  const entries = parseRecentLogEntries(lines.join('\n'))
  assert.equal(entries.length, MAX_RECENT_LOG_ENTRIES)
  assert.equal(entries[0].message, 'Real message 99')
  assert.equal(entries.at(-1).message, `Real message ${100 - MAX_RECENT_LOG_ENTRIES}`)
})

test('Redaction happens before messages are truncated; error/warning tones are preserved', () => {
  const records = parseRecentLogEntries('[2026-09-17T12:00:00Z] [error] secret-token exception\n[2026-09-17T12:01:00Z] [minecraft] Warning: test',
    value => value.replace('secret-token', '<redacted>'))
  assert.equal(records[1].message.includes('secret-token'), false)
  assert.equal(records[1].tone, 'error')
  assert.equal(records[0].tone, 'warning')
  assert.equal(parseRecentLogEntries(`[2026-09-17T12:00:00Z] [minecraft] ${'x'.repeat(5000)}`)[0].message.length, 1200)
})

test('Latest log is selected across profile folders, not just the global directory', async () => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-log-test-'))
  try {
    const older = path.join(temporary, 'global.log'), latest = path.join(temporary, 'profile.log')
    await fs.writeFile(older, '[2026-09-17T12:00:00Z] [minecraft] old')
    await fs.writeFile(latest, '[2026-09-17T12:01:00Z] [minecraft] latest')
    await fs.utimes(older, 1, 1)
    await fs.utimes(latest, 2, 2)
    assert.equal((await findLatestLaunchLog([older, temporary, latest, latest, path.join(temporary, 'missing')])).path, latest)
    const snapshot = await readRecentLaunchLog([older, latest])
    assert.equal(snapshot.hasLog, true)
    assert.equal(snapshot.entries[0].message, 'latest')
  } finally { await fs.rm(temporary, { recursive: true, force: true }) }
})

test('Large logs read only a bounded tail and discard the incomplete first line', async () => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-log-tail-'))
  try {
    const filename = path.join(temporary, 'large.log')
    await fs.writeFile(filename, `${'x'.repeat(MAX_LOG_TAIL_BYTES * 3)}\n[2026-09-17T12:01:00Z] [minecraft] Tail message\n`)
    const snapshot = await readRecentLaunchLog([filename])
    assert.equal(snapshot.entries.length, 1)
    assert.equal(snapshot.entries[0].message, 'Tail message')
  } finally { await fs.rm(temporary, { recursive: true, force: true }) }
})

async function withCleanupFixture(run) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-log-cleanup-'))
  const write = async (name, value = 'old log') => {
    const filename = path.join(root, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, value)
    return filename
  }
  try { await run({ root, write }) }
  finally { await fs.rm(root, { recursive: true, force: true }) }
}

test('Cleanup removes launcher, Minecraft, archived logs and crashes in every game folder, but preserves game data', async () => {
  await withCleanupFixture(async ({ root, write }) => {
    const removed = []
    const preserved = []
    for (const directory of ['global', 'pack']) {
      for (const name of ['logs/kuro-launcher.log', 'logs/latest.log', 'logs/debug.log.1', 'logs/2026-09-17-1.log.gz', 'crash-reports/crash-2026-09-17-client.txt']) {
        removed.push(await write(`${directory}/${name}`))
      }
      for (const name of ['options.txt', 'mods/other.jar', 'saves/world/level.dat', 'logs/README.txt', 'logs/unrelated.json', 'crash-reports/metadata.json']) {
        preserved.push(await write(`${directory}/${name}`))
      }
    }
    const directories = ['global', 'pack', 'global'].map(name => path.join(root, name))
    assert.deepEqual(await clearGameLogs(directories), { ok: true, deletedFiles: 10, truncatedFiles: 0, failedFiles: 0 })
    for (const filename of removed) await assert.rejects(fs.stat(filename), { code: 'ENOENT' })
    for (const filename of preserved) assert.equal(await fs.readFile(filename, 'utf8'), 'old log')
    assert.deepEqual(await clearGameLogs(directories), { ok: true, deletedFiles: 0, truncatedFiles: 0, failedFiles: 0 })
    const candidate = path.join(root, 'pack/logs/kuro-launcher.log')
    assert.deepEqual(await readRecentLaunchLog([candidate]), { entries: [], hasLog: false, updatedAt: null })
    await fs.appendFile(candidate, '[2026-09-17T12:00:00Z] [minecraft] New record after cleanup\n')
    assert.deepEqual((await readRecentLaunchLog([candidate])).entries.map(entry => entry.message), ['New record after cleanup'])
  })
})

test('Cleanup is safe and idempotent when no logs or game directories exist', async () => {
  await withCleanupFixture(async ({ root }) => {
    assert.deepEqual(await clearGameLogs([root, path.join(root, 'missing')]), { ok: true, deletedFiles: 0, truncatedFiles: 0, failedFiles: 0 })
  })
})

test('Cleanup never follows linked game folders, log folders or linked parent directories', async () => {
  await withCleanupFixture(async ({ root, write }) => {
    const outside = await write('outside/logs/keep.log')
    await fs.mkdir(path.join(root, 'game'))
    await fs.symlink(path.join(root, 'outside/logs'), path.join(root, 'game/logs'), 'junction')
    await fs.symlink(path.join(root, 'outside'), path.join(root, 'linked-game'), 'junction')
    await fs.mkdir(path.join(root, 'outside/nested/logs'), { recursive: true })
    const nested = await write('outside/nested/logs/keep.log')
    const result = await clearGameLogs([path.join(root, 'game'), path.join(root, 'linked-game'), path.join(root, 'linked-game/nested')])
    assert.equal(result.ok, false)
    assert.equal(result.failedFiles, 3)
    assert.equal(result.deletedFiles, 0)
    assert.equal(await fs.readFile(outside, 'utf8'), 'old log')
    assert.equal(await fs.readFile(nested, 'utf8'), 'old log')
  })
})

test('A locked current log is emptied; archive failures are reported, not silently ignored', async () => {
  await withCleanupFixture(async ({ root, write }) => {
    const locked = await write('game/logs/latest.log')
    const archive = await write('game/logs/old.log.gz')
    await write('game/logs/kuro-launcher.log')
    const io = { ...fs, unlink: async filename => {
      if ([locked, archive].includes(filename)) throw Object.assign(new Error('locked'), { code: 'EPERM' })
      return fs.unlink(filename)
    } }
    assert.deepEqual(await clearGameLogs([path.join(root, 'game')], io), { ok: false, deletedFiles: 1, truncatedFiles: 1, failedFiles: 1 })
    assert.equal(await fs.readFile(locked, 'utf8'), '')
    assert.equal(await fs.readFile(archive, 'utf8'), 'old log')
  })
})

test('A failed truncation leaves the file intact and reports a failure', async () => {
  await withCleanupFixture(async ({ root, write }) => {
    const locked = await write('game/logs/latest.log')
    const failure = () => { throw Object.assign(new Error('locked'), { code: 'EBUSY' }) }
    const result = await clearGameLogs([path.join(root, 'game')], { ...fs, unlink: failure, truncate: failure })
    assert.deepEqual(result, { ok: false, deletedFiles: 0, truncatedFiles: 0, failedFiles: 1 })
    assert.equal(await fs.readFile(locked, 'utf8'), 'old log')
  })
})

const notificationLine = (id, timestamp = '2026-09-17T12:00:00Z', message = 'One Minecraft crash') =>
  `[${timestamp}] [notification] ${JSON.stringify({ id, message, profileName: 'NeverCraft', version: '1.20.1', exitCode: 1 })}\n`

test('Ordinary Minecraft output, mod warnings and two code-zero close records do not create notifications', () => {
  const text = '[2026-09-17T12:00:00Z] [minecraft] [main/WARN] missing mods.toml\n'
    + '[2026-09-17T12:01:00Z] [close] MCLC close event: 0\n'
    + '[2026-09-17T12:01:00Z] [close] Minecraft process closed with code 0\n'
  assert.deepEqual(parseCrashNotifications(text, 'game/logs/kuro-launcher.log'), [])
})

test('Legacy duplicate close and exception lines are grouped as one crash notification', () => {
  const text = 'KuroLauncher launch 2026-09-17T12:00:00Z\n'
    + '[2026-09-17T12:00:00Z] [minecraft] Exception in thread "main" java.lang.RuntimeException: failed\n'
    + '[2026-09-17T12:01:00Z] [close] MCLC close event: 1\n'
    + '[2026-09-17T12:01:00Z] [close] Minecraft process closed with code 1\n'
  const records = parseCrashNotifications(text, 'game/logs/kuro-launcher.log')
  assert.equal(records.length, 1)
  assert.equal(records[0].exitCode, 1)
  assert.match(records[0].message, /RuntimeException/)
})

test('Notifications deduplicate by launch id across the detailed log and persistent history; later healthy launches preserve history', async () => {
  await withCleanupFixture(async ({ root, write }) => {
    const launcher = await write('game/logs/kuro-launcher.log', notificationLine('crash-one'))
    await write('game/logs/kuro-notifications.log', notificationLine('crash-one'))
    let snapshot = await readCrashNotifications([path.join(root, 'game'), path.join(root, 'game')])
    assert.equal(snapshot.entries.length, 1)
    assert.equal(snapshot.entries[0].profileName, 'NeverCraft')
    assert.equal(snapshot.entries[0].version, '1.20.1')
    assert.equal(snapshot.updatedAt, Date.parse('2026-09-17T12:00:00Z'))
    await fs.writeFile(launcher, '[2026-09-17T12:10:00Z] [close] Minecraft process closed with code 0\n')
    snapshot = await readCrashNotifications([path.join(root, 'game')])
    assert.equal(snapshot.entries.length, 1)
    assert.equal(snapshot.hasLog, true)
    assert.equal(snapshot.updatedAt, Date.parse('2026-09-17T12:00:00Z'))
    await clearGameLogs([path.join(root, 'game')])
    assert.deepEqual(await readCrashNotifications([path.join(root, 'game')]), { entries: [], hasLog: false, updatedAt: null })
  })
})

test('Only the newest 24 crashes across all folders are shown, without raw stdout messages', async () => {
  await withCleanupFixture(async ({ root, write }) => {
    for (const folder of ['global', 'pack']) {
      await write(`${folder}/logs/kuro-notifications.log`, Array.from({ length: 20 }, (_, index) =>
        notificationLine(`${folder}-${index}`, `2026-09-17T12:${String(index + (folder === 'pack' ? 20 : 0)).padStart(2, '0')}:00Z`)).join(''))
    }
    const snapshot = await readCrashNotifications(['global', 'pack'].map(folder => path.join(root, folder)))
    assert.equal(snapshot.entries.length, MAX_RECENT_LOG_ENTRIES)
    assert.equal(snapshot.entries[0].id, 'pack-19')
    assert.equal(snapshot.entries.at(-1).id, 'global-16')
  })
})

test('Crash notifications redact secrets, bound text and ignore malformed/partial JSON records', () => {
  const text = '[2026-09-17T12:00:00Z] [notification] {bad json}\n'
    + notificationLine('redaction-test', undefined, `--accessToken private-token ${'x'.repeat(2000)}`)
  const records = parseCrashNotifications(text, 'history.log', value => value.replace('private-token', '<redacted>'))
  assert.equal(records.length, 1)
  assert.equal(records[0].message.includes('private-token'), false)
  assert.equal(records[0].message.length, 1200)
})

test('A fresh crash report detects a code-zero crash; stale reports cannot turn a normal close into a crash', async () => {
  await withCleanupFixture(async ({ root, write }) => {
    const game = path.join(root, 'game')
    const report = await write('game/crash-reports/crash.txt', 'Description: Mod initialization failed\njava.lang.RuntimeException: example\nCaused by: java.lang.IllegalStateException: broken mod\n')
    await fs.utimes(report, 1000, 1000)
    const fresh = await summarizeCrashReport(game, 999000)
    assert.match(fresh.message, /Mod initialization failed/)
    assert.equal(isCrashExit({ code: 0, crashSummary: fresh }), true)
    const stale = await summarizeCrashReport(game, 1001000)
    assert.equal(stale, null)
    assert.equal(isCrashExit({ code: 0, crashSummary: stale }), false)
  })
})

test('Nonzero exits, signals and explicit fatal output count as crashes, not recoverable warnings or generic exceptions', () => {
  assert.equal(isCrashExit({ code: 1 }), true)
  assert.equal(isCrashExit({ code: null, signal: 'SIGTERM' }), true)
  assert.equal(isCrashExit({ code: 0, hasFatalOutput: true }), true)
  for (const line of ['Exception in thread "main" java.lang.RuntimeException: crash', '---- Minecraft Crash Report ----', 'Crash report saved to file', 'Could not find or load main class example']) {
    assert.equal(detectFatalLaunchOutput(line), true)
  }
  for (const line of ['[main/WARN] missing mods.toml', 'Caught java.lang.RuntimeException: recoverable', 'Minecraft process closed with code 0']) {
    assert.equal(detectFatalLaunchOutput(line), false)
  }
})
