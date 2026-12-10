// Exercises the packaged Rust supervisor and actual HWND state, never mocked IPC.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { spawn, execFileSync } = require('node:child_process')
const { chromium } = require('playwright')

const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))

function nativeWindows(processId) {
  assert(Number.isSafeInteger(processId) && processId > 0, 'Expected the spawned launcher PID')
  // EnumWindows includes hidden top-level windows. Filtering by our exact PID
  // avoids confusing the launcher with a WebView2 helper or another installation.
  const script = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class KuroLifecycleWindowProbe {
    public delegate bool WindowVisitor(IntPtr handle, IntPtr parameter);
    [StructLayout(LayoutKind.Sequential)]
    public struct Rect { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll")] public static extern bool EnumWindows(WindowVisitor visitor, IntPtr parameter);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr handle, out uint processId);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr handle);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr handle);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr handle, out Rect rectangle);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr handle, StringBuilder text, int count);
}
'@
$nativeRows = New-Object 'System.Collections.Generic.List[object]'
$nativeVisitor = [KuroLifecycleWindowProbe+WindowVisitor] {
    param($windowHandle, $parameter)
    [uint32]$windowOwner = 0
    [void][KuroLifecycleWindowProbe]::GetWindowThreadProcessId($windowHandle, [ref]$windowOwner)
    if ($windowOwner -eq ${processId}) {
        $windowText = New-Object System.Text.StringBuilder 512
        [void][KuroLifecycleWindowProbe]::GetWindowText($windowHandle, $windowText, $windowText.Capacity)
        $windowRect = New-Object KuroLifecycleWindowProbe+Rect
        [void][KuroLifecycleWindowProbe]::GetWindowRect($windowHandle, [ref]$windowRect)
        $nativeRows.Add([pscustomobject]@{
            handle = $windowHandle.ToInt64().ToString()
            title = $windowText.ToString()
            visible = [KuroLifecycleWindowProbe]::IsWindowVisible($windowHandle)
            iconic = [KuroLifecycleWindowProbe]::IsIconic($windowHandle)
            width = $windowRect.Right - $windowRect.Left
            height = $windowRect.Bottom - $windowRect.Top
        })
    }
    return $true
}
[void][KuroLifecycleWindowProbe]::EnumWindows($nativeVisitor, [IntPtr]::Zero)
ConvertTo-Json -InputObject @($nativeRows.ToArray()) -Depth 3 -Compress
`
  const output = execFileSync('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')
  ], { windowsHide: true, encoding: 'utf8', timeout: 15000, maxBuffer: 1024 * 1024 })
  const result = JSON.parse(output.trim().replace(/^\uFEFF/, ''))
  return Array.isArray(result) ? result : [result]
}

async function main() {
  assert.equal(process.platform, 'win32', 'This test observes native Windows HWND visibility')
  const root = path.resolve(__dirname, '..')
  const executable = process.env.KURO_TEST_EXE || path.join(root, 'src-tauri/target/release/KuroLauncher.exe')
  const jdk = process.env.KURO_TEST_JDK || 'C:/Program Files/Eclipse Adoptium/jdk-17.0.20.8-hotspot'
  const java = path.join(jdk, 'bin/java.exe')
  for (const required of [executable, java, path.join(jdk, 'bin/javac.exe'), path.join(jdk, 'bin/jar.exe')]) {
    assert((await fs.stat(required)).isFile(), `Missing lifecycle test prerequisite: ${required}`)
  }
  const port = 19367
  const endpoint = `http://127.0.0.1:${port}`
  const occupied = await fetch(`${endpoint}/json/version`, { signal: AbortSignal.timeout(700) }).then(() => true, () => false)
  assert.equal(occupied, false, `CDP port ${port} is already occupied; refusing to attach to another application`)

  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-lifecycle-060-'))
  const marker = path.basename(fixture)
  await fs.writeFile(path.join(fixture, 'settings.json'), JSON.stringify({
    checkUpdates: false, language: 'ru', theme: 'dark', fontStyle: 'classic',
    profileName: 'LifecycleProbe', profileStatus: marker, kuroBoost: false,
    ram: '512M', javaPath: java, offlineLanCompatibility: 'disabled', fullscreen: false
  }))
  const environment = {
    ...process.env, KURO_USER_DATA: fixture, JAVA_HOME: jdk,
    WEBVIEW2_USER_DATA_FOLDER: path.join(fixture, 'webview'),
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port} --disable-background-timer-throttling --disable-renderer-backgrounding`
  }
  delete environment.KURO_TEST_HIDE
  const child = spawn(executable, [], { windowsHide: true, env: environment })
  let spawnError
  child.on('error', error => { spawnError = error })
  child.stderr.on('data', data => console.error(String(data).trim()))
  child.stdout.on('data', data => { if (process.env.KURO_TEST_VERBOSE) console.log(String(data).trim()) })
  const windowSnapshots = []
  const completedRuns = []
  const releaseFiles = new Set()
  let browser, page, mainHandle, activeGamePid
  const pageErrors = []

  function assertAlive(label) {
    assert.equal(child.exitCode, null, `Launcher exited during ${label} (code ${child.exitCode})`)
    assert.equal(child.signalCode, null, `Launcher was terminated during ${label}`)
    assert.equal(child.killed, false, `Launcher was killed during ${label}`)
    process.kill(child.pid, 0)
  }

  function observeWindow(label) {
    assertAlive(label)
    const windows = nativeWindows(child.pid)
    const window = mainHandle
      ? windows.find(row => row.handle === mainHandle)
      : windows.find(row => row.title === 'KuroLauncher' && row.width >= 500 && row.height >= 400)
    windowSnapshots.push({ label, timestamp: Date.now(), windows })
    if (window && !mainHandle) mainHandle = window.handle
    return window
  }

  async function waitWindow(visible, label) {
    const deadline = Date.now() + 15000
    let last
    do {
      last = observeWindow(label)
      if (last && last.visible === visible && (!visible || !last.iconic)) return last
      await pause(100)
    } while (Date.now() < deadline)
    assert.fail(`${label}: expected the same HWND ${visible ? 'visible and not minimized' : 'hidden'}, got ${JSON.stringify(last)}`)
  }

  try {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (spawnError) throw spawnError
      assertAlive('CDP startup')
      try { browser = await chromium.connectOverCDP(endpoint, { timeout: 1500 }); break }
      catch { await pause(300) }
    }
    assert(browser, 'WebView2 debugging endpoint did not start')
    page = browser.contexts().flatMap(context => context.pages()).find(candidate => !candidate.url().startsWith('devtools:'))
    assert(page, 'No launcher WebView found')
    page.setDefaultTimeout(30000)
    page.on('pageerror', error => pageErrors.push(error.message))
    await page.waitForFunction(() => window.launcher && window.windowControls && document.querySelector('.sidebar-version'), null, { polling: 100 })
    const call = (method, ...args) => page.evaluate(async ({ method, args }) => window.launcher[method](...args), { method, args })
    assert.equal((await call('getSettings')).profileStatus, marker, 'CDP is not attached to the isolated fixture')
    await waitWindow(true, 'initial visible launcher')

    const versionId = 'kuro-lifecycle-probe'
    const versionDir = path.join(fixture, 'minecraft/versions', versionId)
    await fs.mkdir(versionDir, { recursive: true })
    execFileSync(path.join(jdk, 'bin/javac.exe'), ['-d', versionDir, path.join(root, 'scripts/fixtures/LaunchProbe.java')], { windowsHide: true, timeout: 30000 })
    execFileSync(path.join(jdk, 'bin/jar.exe'), ['--create', '--file', path.join(versionDir, `${versionId}.jar`), '-C', versionDir, 'LaunchProbe.class'], { windowsHide: true, timeout: 30000 })
    const metadata = {
      id: versionId, type: 'release', javaVersion: { majorVersion: 17 }, mainClass: 'LaunchProbe', libraries: [],
      arguments: { jvm: [], game: ['--username', '${auth_player_name}', '--uuid', '${auth_uuid}', '--accessToken', '${auth_access_token}'] }
    }
    const metadataPath = path.join(versionDir, `${versionId}.json`)
    await fs.writeFile(metadataPath, JSON.stringify(metadata))
    const pack = await call('createCustomModpack', { name: 'Lifecycle probe', versionId, loader: 'vanilla' })
    assert(pack.success && pack.profile, 'Could not create the isolated probe profile')
    const profile = { ...pack.profile, ram: '512M', javaPath: java, fullscreenMode: 'off' }
    await call('saveProfile', profile)
    await page.reload()
    await page.waitForFunction(() => window.launcher && document.querySelector('.sidebar-version'), null, { polling: 100 })
    await page.evaluate(() => {
      window.__lifecycleTest = { current: null, events: [] }
      window.__lifecycleRemove = window.launcher.onLaunchProgress((_event, data) => {
        const entry = { ...data, observedAt: Date.now() }
        window.__lifecycleTest.events.push(entry)
        window.__lifecycleTest.current?.events.push(entry)
      })
    })
    // Every real bridge command awaits subscription.ready before invoking Rust.
    // This barrier prevents missing the first very fast gameStarted event.
    await call('getSettings')

    async function begin(profileId, label) {
      await page.evaluate(({ profileId, label }) => {
        const record = { label, events: [], settled: false }
        window.__lifecycleTest.current = record
        void window.launcher.launchProfile(profileId).then(value => {
          Object.assign(record, { settled: true, ok: true, value })
        }, error => {
          Object.assign(record, { settled: true, ok: false, error: String(error?.message || error) })
        })
      }, { profileId, label })
    }

    async function settled(label) {
      await page.waitForFunction(() => window.__lifecycleTest.current?.settled === true, null, { polling: 100, timeout: 30000 })
      const result = await page.evaluate(() => window.__lifecycleTest.current)
      assert.equal(result.label, label)
      completedRuns.push(result)
      return result
    }

    async function notificationScreenshot(label, expected) {
      await page.getByRole('button', { name: 'Уведомления', exact: true }).click()
      await page.waitForFunction(count => document.querySelectorAll('.notification-log').length === count && !!document.querySelector('.notifications-panel'), expected, { polling: 100 })
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.notifications-panel')).opacity === '1', null, { polling: 100 })
      await page.screenshot({ path: path.join(fixture, `${label}.png`) })
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !document.querySelector('.notifications-panel'), null, { polling: 100 })
    }

    async function run(mode, closeWhileRunning = false) {
      const label = mode || 'clean'
      assert((await call('clearLogs')).ok, `Could not clear logs before ${label}`)
      await waitWindow(true, `${label}: before spawn`)
      const release = path.join(fixture, `release-${label}.signal`)
      releaseFiles.add(release)
      await fs.writeFile(metadataPath, JSON.stringify({
        ...metadata, arguments: { ...metadata.arguments, game: [...metadata.arguments.game, '--wait-for-file', release, ...(mode ? [mode] : [])] }
      }))
      await begin(profile.id, label)
      await page.waitForFunction(() => window.__lifecycleTest.current?.events.some(event => event.gameStarted), null, { polling: 100, timeout: 30000 })
      const started = await page.evaluate(() => window.__lifecycleTest.current.events.find(event => event.gameStarted))
      assert(Number.isSafeInteger(started.processId) && started.processId > 0, 'Missing real JVM process PID')
      activeGamePid = started.processId
      process.kill(activeGamePid, 0)
      await waitWindow(false, `${label}: game running`)
      assert.equal(await page.evaluate(() => window.__lifecycleTest.current.settled), false, 'Probe did not wait for its release file')

      if (closeWhileRunning) {
        await assert.rejects(call('launchProfile', profile.id), /уже запущен|already.*running/i)
        await waitWindow(false, `${label}: rejected overlapping launch`)
        assert.equal(await page.evaluate(() => window.__lifecycleTest.current.settled), false, 'Rejected second launch disturbed the active session')
        process.kill(activeGamePid, 0)
        await page.evaluate(() => window.windowControls.close())
        await pause(200)
        assertAlive('CloseRequested while Minecraft is running')
        await waitWindow(false, `${label}: close request is deferred`)
        assert.equal(await page.evaluate(() => window.__lifecycleTest.current.settled), false, 'CloseRequested terminated the supervisor or game')
        process.kill(activeGamePid, 0)
      }

      await fs.writeFile(release, 'release controlled JVM\n')
      await waitWindow(true, `${label}: restored after JVM exit`)
      await page.waitForFunction(() => window.__lifecycleTest.current?.events.some(event => event.gameExited), null, { polling: 100 })
      const result = await settled(label)
      activeGamePid = undefined
      assert.equal(result.events.filter(event => event.gameStarted).length, 1, `${label}: duplicate gameStarted`)
      assert.equal(result.events.filter(event => event.gameExited).length, 1, `${label}: duplicate gameExited`)
      const exit = result.events.find(event => event.gameExited)
      assert.equal(exit.exitCode, mode === 'exit-one' ? 1 : 0)
      assert.equal(result.ok, !mode, `${label}: unexpected completion ${JSON.stringify(result)}`)
      if (!mode) {
        assert.equal(result.value, true)
        assert.notEqual(exit.tone, 'error')
        assert(!result.events.some(event => event.tone === 'error'), 'A clean JVM exit generated an error event')
      } else {
        assert.equal(exit.tone, 'error')
        assert.equal(exit.phase, 'error')
        assert(result.error)
      }
      const notifications = await call('getRecentLogs')
      assert.equal(notifications.entries.length, mode ? 1 : 0, `${label}: one crash must yield one notification; clean exit must yield none`)
      if (mode) {
        const persistent = await fs.readFile(path.join(profile.modpackPath, 'logs/kuro-notifications.log'), 'utf8')
        assert.equal(persistent.split(/\r?\n/).filter(line => line.includes('[notification]')).length, 1, `${label}: duplicate persistent crash records`)
      }
      await notificationScreenshot(label, mode ? 1 : 0)
      assert.equal((await call('getRecentLogs')).entries.length, mode ? 1 : 0, `${label}: delayed duplicate notification`)
      console.log(`PASS ${label}: actual HWND hidden during JVM, visible/non-minimized after exit${closeWhileRunning ? '; overlapping launch rejected and close request safely deferred' : ''}`)
    }

    async function preparationFailure(profileId, label, expectedError) {
      assert((await call('clearLogs')).ok)
      await waitWindow(true, `${label}: before failed preparation`)
      await begin(profileId, label)
      let observations = 0
      do {
        const window = observeWindow(`${label}: preparing`)
        assert(window && window.visible && !window.iconic, `${label}: preparation failure hid or minimized the launcher`)
        observations++
        if (await page.evaluate(() => window.__lifecycleTest.current.settled)) break
        await pause(100)
      } while (observations < 15)
      const result = await settled(label)
      assert.equal(result.ok, false, `${label}: expected preparation to fail`)
      assert.match(result.error, expectedError)
      assert.equal(result.events.filter(event => event.gameStarted).length, 0, `${label}: preparation unexpectedly spawned Minecraft`)
      await waitWindow(true, `${label}: still visible after failed preparation`)
      await page.screenshot({ path: path.join(fixture, `${label}.png`) })
      console.log(`PASS ${label}: preparation rejected without hiding the actual launcher HWND`)
    }

    await preparationFailure('missing-lifecycle-profile', 'missing-profile', /profile.*not found/i)
    await run('', true)
    // Invalid javaPath alone intentionally falls back to JAVA_HOME. An invalid
    // mainClass then guarantees an offline preparation error before JVM spawn,
    // without forcing runtime downloads or pretending fallback is a failure.
    await call('saveProfile', { ...profile, javaPath: path.join(fixture, 'missing-java/java.exe') })
    await fs.writeFile(metadataPath, JSON.stringify({ ...metadata, mainClass: '' }))
    await preparationFailure(profile.id, 'invalid-java-path-preparation', /mainClass unavailable/i)
    await call('saveProfile', profile)
    await run('fatal-zero')
    await run('exit-one')
    assert.deepEqual(pageErrors, [], 'Unexpected frontend exceptions')
    await fs.writeFile(path.join(fixture, 'lifecycle-results.json'), JSON.stringify({ executable, launcherPid: child.pid, mainHandle, windowSnapshots, completedRuns }, null, 2))
    console.log(`PASS native launcher lifecycle; screenshots and HWND observations: ${fixture}`)
  } catch (error) {
    if (page) await page.screenshot({ path: path.join(fixture, 'failure.png') }).catch(() => {})
    await fs.writeFile(path.join(fixture, 'lifecycle-failure.json'), JSON.stringify({ error: String(error?.stack || error), windowSnapshots, completedRuns }, null, 2)).catch(() => {})
    console.error(`Lifecycle failure fixture: ${fixture}`)
    throw error
  } finally {
    // Release only files in the unique fixture we created. Never leave the JVM
    // waiting if an assertion fails while its launcher is deliberately hidden.
    for (const release of releaseFiles) await fs.writeFile(release, 'cleanup release\n').catch(() => {})
    if (page && child.exitCode === null) {
      await page.waitForFunction(() => !window.__lifecycleTest?.current || window.__lifecycleTest.current.settled, null, { polling: 100, timeout: 5000 }).catch(() => {})
    }
    if (activeGamePid) { try { process.kill(activeGamePid) } catch {} }
    if (page && child.exitCode === null) {
      await page.evaluate(() => { window.__lifecycleRemove?.() }).catch(() => {})
      await page.evaluate(() => window.windowControls.close()).catch(() => {})
    }
    if (browser) await browser.close().catch(() => {})
    if (child.exitCode === null) child.kill()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
