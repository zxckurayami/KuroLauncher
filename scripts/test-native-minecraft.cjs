// Optional end-to-end smoke test. Reads immutable caches, never launches in real user profiles.
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { chromium } = require('playwright')
async function linkCache(source, destination) {
  await fs.mkdir(destination, { recursive: true })
  for (const entry of await fs.readdir(source, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue
    const from = path.join(source, entry.name), to = path.join(destination, entry.name)
    if (entry.isDirectory()) await linkCache(from, to)
    else if (entry.isFile()) { try { await fs.link(from, to) } catch { await fs.copyFile(from, to) } }
  }
}
async function main() {
  const fixture = process.env.KURO_TEST_RUNTIME_FIXTURE || await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-minecraft-060-'))
  const canonicalFixture = await fs.realpath(fixture), canonicalTemp = await fs.realpath(os.tmpdir())
  assert(canonicalFixture.startsWith(canonicalTemp + path.sep) && path.basename(canonicalFixture).startsWith('kuro-minecraft-060-'), 'Expected an isolated runtime fixture in the temporary directory')
  const cache = process.env.KURO_TEST_CACHE || path.join(process.env.APPDATA, 'KuroLauncher/kuro')
  const version = process.env.KURO_TEST_MC || '1.20.1'
  const loader = process.env.KURO_TEST_LOADER || 'forge'
  const loaderVersion = process.env.KURO_TEST_LOADER_VERSION || '47.4.6'
  const derived = loader === 'vanilla' ? version : loader === 'neoforge' && version !== '1.20.1' ? `neoforge-${loaderVersion}` : loader === 'fabric' || loader === 'quilt' ? `${loader}-loader-${loaderVersion}-${version}` : `${version}-forge-${loaderVersion}`
  assert(['forge', 'fabric', 'quilt', 'neoforge', 'vanilla'].includes(loader))
  for (const id of [version, derived]) assert(/^[A-Za-z0-9._+-]+$/.test(id) && id !== '..' && id !== '.', 'Invalid test version id')
  for (const folder of ['assets', 'libraries']) {
    const destination = path.join(fixture, 'minecraft', folder)
    if (!await fs.stat(destination).catch(() => null)) await linkCache(path.join(cache, 'minecraft', folder), destination)
  }
  for (const id of [version, derived]) {
    const destination = path.join(fixture, 'minecraft/versions', id)
    await fs.mkdir(destination, { recursive: true })
    for (const ext of ['json', 'jar']) {
      const source = path.join(cache, 'minecraft/versions', id, `${id}.${ext}`)
      if (await fs.stat(source).catch(() => null)) await fs.copyFile(source, path.join(destination, `${id}.${ext}`))
    }
  }
  const child = spawn(process.env.KURO_TEST_EXE || path.resolve('src-tauri/target/release/KuroLauncher.exe'), [], { windowsHide: true, env: {
    ...process.env, KURO_USER_DATA: fixture, KURO_TEST_HIDE: '1', WEBVIEW2_USER_DATA_FOLDER: path.join(fixture, 'webview'),
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=19363'
  } })
  child.stderr.on('data', data => console.error(String(data).trim()))
  let browser, gamePid
  try {
    for (let i = 0; i < 100; i++) {
      try { browser = await chromium.connectOverCDP('http://127.0.0.1:19363'); break } catch { await new Promise(r => setTimeout(r, 300)) }
    }
    assert(browser, 'Native application did not start')
    const page = browser.contexts().flatMap(c => c.pages())[0]
    await page.waitForFunction(() => window.launcher && document.querySelector('.sidebar-version'))
    const call = (method, ...args) => page.evaluate(({ method, args }) => window.launcher[method](...args), { method, args })
    const settings = await call('getSettings')
    await call('saveSettings', { ...settings, profileName: 'KuroNativeTest', ram: '2G', kuroBoost: false, fullscreen: false, checkUpdates: false })
    const { profile } = await call('createCustomModpack', { name: `Isolated ${loader} runtime test`, versionId: version, loader, loaderVersion })
    await call('saveProfile', { ...profile, ram: '2G', javaPath: process.env.KURO_TEST_JAVA || 'java' })
    await page.evaluate(id => {
      window.__nativeLaunch = { events: [], result: null }
      window.launcher.onLaunchProgress((_event, value) => window.__nativeLaunch.events.push(value))
      window.launcher.launchProfile(id).then(value => { window.__nativeLaunch.result = { ok: value } }).catch(error => { window.__nativeLaunch.result = { error: String(error) } })
    }, profile.id)
    await page.waitForFunction(() => window.__nativeLaunch.events.some(e => e.gameStarted) || window.__nativeLaunch.result, undefined, { timeout: 240000 })
    let launch = await page.evaluate(() => window.__nativeLaunch)
    assert(!launch.result?.error, launch.result?.error)
    gamePid = launch.events.find(e => e.gameStarted).processId
    const logPath = path.join(profile.modpackPath, 'logs/latest.log')
    const launcherLogPath = path.join(profile.modpackPath, 'logs/kuro-launcher.log')
    let output = '', ready = false
    for (let i = 0; i < 180; i++) {
      // NeoForge can write latest.log relative to its bootstrap working directory.
      // The per-profile launch log always captures this process's stdout/stderr.
      output = await fs.readFile(logPath, 'utf8').catch(() => fs.readFile(launcherLogPath, 'utf8').catch(() => ''))
      if (/OpenAL initialized|Sound engine started|Created:.*atlas/i.test(output)) { ready = true; break }
      launch = await page.evaluate(() => window.__nativeLaunch)
      if (launch.result) break
      await new Promise(r => setTimeout(r, 1000))
    }
    assert(ready, `Minecraft failed before renderer initialization: ${JSON.stringify(launch.result)}\n${output.slice(-5000)}`)
    const launcherLog = await fs.readFile(launcherLogPath, 'utf8')
    assert(launcherLog.includes('RAM 2048 MiB; player KuroNativeTest'))
    const lan = loader === 'vanilla' ? 'disabled' : 'enabled'
    assert(launcherLog.includes(`[LAN] Offline LAN compatibility: ${lan}`))
    console.log(`PASS actual Minecraft ${version} / ${loader} ${loaderVersion}: renderer/audio initialized, exact RAM/nickname, offline LAN agent ${lan}`)
    console.log(`Isolated runtime fixture: ${fixture}`)
  } finally {
    const activePage = browser?.contexts().flatMap(c => c.pages())[0]
    if (activePage && !gamePid) gamePid = await activePage.evaluate(() => window.__nativeLaunch?.events.find(e => e.gameStarted)?.processId).catch(() => undefined)
    // Only the process id emitted for this test launch; intentional termination is a crash.
    if (gamePid) { try { process.kill(gamePid) } catch {} }
    if (browser) {
      const page = browser.contexts().flatMap(c => c.pages())[0]
      if (page) await page.evaluate(() => window.windowControls.close()).catch(() => {})
      await browser.close().catch(() => {})
    }
    if (child.exitCode === null) child.kill()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
