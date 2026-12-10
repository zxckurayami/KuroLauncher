// Tests the actual packaged Rust backend inside WebView2, not a browser mock.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { spawn } = require('node:child_process')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')

async function main() {
  const root = path.resolve(__dirname, '..')
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-native-060-'))
  await fs.writeFile(path.join(fixture, 'settings.json'), JSON.stringify({ checkUpdates: false }))
  const port = 19361
  const executable = process.env.KURO_TEST_EXE || path.join(root, 'src-tauri/target/release/KuroLauncher.exe')
  const child = spawn(executable, [], { windowsHide: true, env: {
    ...process.env, KURO_USER_DATA: fixture, KURO_TEST_HIDE: '1',
    WEBVIEW2_USER_DATA_FOLDER: path.join(fixture, 'webview'),
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port} --disable-background-timer-throttling --disable-renderer-backgrounding`
  } })
  child.on('error', error => console.error('Native process:', error))
  child.stderr.on('data', data => console.error(String(data).trim()))
  let browser
  try {
    for (let attempt = 0; attempt < 100; attempt++) {
      try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`); break }
      catch { await new Promise(resolve => setTimeout(resolve, 300)) }
    }
    assert(browser, 'WebView2 debugging endpoint did not start')
    const page = browser.contexts().flatMap(context => context.pages()).find(p => !p.url().startsWith('devtools:'))
    assert(page, 'No launcher WebView found')
    page.setDefaultTimeout(30000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.waitForFunction(() => window.launcher && document.querySelector('.sidebar-version'))
    const call = (method, ...args) => page.evaluate(async ({ method, args }) => window.launcher[method](...args), { method, args })
    const defaults = await call('getSettings')
    assert.equal(defaults.language, 'ru')
    let update = await call('checkForUpdates')
    for (let i = 0; update.status === 'checking' && i < 100; i++) {
      await page.waitForTimeout(300)
      update = await call('getUpdateState')
    }
    assert.equal(update.currentVersion, '0.6.0')
    assert.equal(update.status, 'idle', JSON.stringify(update))
    assert.equal((await call('getRecentLogs')).entries.length, 0)
    assert.equal((await call('registerUser', 'NativePlayer', '')).ok, false)
    assert.equal((await call('registerUser', 'NativePlayer', 'native-test-password')).ok, true)
    assert.equal((await call('getAuthState')).name, 'NativePlayer')
    await call('logoutUser')
    assert.equal((await call('getAuthState')).loggedIn, false)
    assert.equal((await call('loginUser', 'nativeplayer', 'native-test-password')).ok, true)
    assert.equal((await call('loginUser', 'nativeplayer', '')).ok, false)
    assert.equal((await call('getAuthState')).loggedIn, true)
    const account = JSON.parse(await fs.readFile(path.join(fixture, 'auth.json'), 'utf8'))
    assert(account.password.startsWith('scrypt:'))
    assert(!JSON.stringify(await call('getAuthState')).includes('scrypt:'))
    const pack = await call('createCustomModpack', { name: 'Native test pack', versionId: '1.20.1', loader: 'forge', loaderVersion: '47.4.6' })
    assert(pack.success)
    const profile = pack.profile
    await call('saveProfile', { ...profile, ram: '4G' })
    assert.equal((await call('getProfiles'))[0].ram, '4G')
    const addon = path.join(profile.modpackPath, 'mods', 'fixture.jar')
    await fs.writeFile(addon, 'test fixture')
    const addons = await call('getInstalledModrinthAddons')
    assert.equal(addons.find(a => a.name === 'fixture.jar').origin.projectTitle, 'Native test pack')
    await call('toggleInstalledAddon', 'mods', 'fixture.jar', false, addon)
    assert((await fs.stat(`${addon}.disabled`)).isFile())
    await call('toggleInstalledAddon', 'mods', 'fixture.jar', true, `${addon}.disabled`)
    assert((await fs.stat(addon)).isFile())
    const skin = await fs.readFile(path.join(root, 'skins/default-skin.png'))
    // Vanilla keeps the preview without installing a mod in this UI smoke test.
    await call('saveProfile', { ...profile, loader: 'vanilla' })
    assert((await call('saveSkin', profile.id, skin.toString('base64'), { model: 'classic', username: 'NativePlayer' })).ok)
    assert((await call('getSkinUrl', profile.id)).startsWith('data:image/png;base64,'))
    assert((await call('deleteSkin', profile.id)).ok)
    const marker = JSON.parse(await fs.readFile(path.join(profile.modpackPath, 'CustomSkinLoader/kuro-launcher.json'), 'utf8'))
    assert.equal(marker.disabled, true)

    // Compile a real JVM process and launch it through the production Rust path.
    const jdk = process.env.KURO_TEST_JDK || 'C:/Program Files/Eclipse Adoptium/jdk-17.0.20.8-hotspot'
    const versionId = 'kuro-launch-probe'
    const versionDir = path.join(fixture, 'minecraft/versions', versionId)
    await fs.mkdir(versionDir, { recursive: true })
    execFileSync(path.join(jdk, 'bin/javac.exe'), ['-d', versionDir, path.join(root, 'scripts/fixtures/LaunchProbe.java')], { windowsHide: true })
    execFileSync(path.join(jdk, 'bin/jar.exe'), ['--create', '--file', path.join(versionDir, `${versionId}.jar`), '-C', versionDir, 'LaunchProbe.class'], { windowsHide: true })
    const metadata = { id: versionId, type: 'release', javaVersion: { majorVersion: 17 }, mainClass: 'LaunchProbe', libraries: [], arguments: { jvm: [], game: ['--username', '${auth_player_name}', '--uuid', '${auth_uuid}', '--accessToken', '${auth_access_token}'] } }
    const metadataPath = path.join(versionDir, `${versionId}.json`)
    await fs.writeFile(metadataPath, JSON.stringify(metadata))
    const probeProfile = { ...profile, loader: 'vanilla', versionId, ram: '1536M', javaPath: path.join(jdk, 'bin/java.exe') }
    await call('saveSettings', { ...defaults, ram: '1G', profileName: 'LaunchProbe', kuroBoost: false })
    await call('saveProfile', probeProfile)
    assert.equal(await call('launchProfile', profile.id), true)
    const launchLog = await fs.readFile(path.join(profile.modpackPath, 'logs/kuro-launcher.log'), 'utf8')
    assert(launchLog.includes('PROBE_ARGS=--username|LaunchProbe|--uuid|'))
    assert(launchLog.includes('|--accessToken|0'))
    assert(launchLog.includes('-Xmx1536M'))
    assert(launchLog.includes('PROBE_AFTER_BINARY'), 'A non-UTF8 output byte stopped log draining')
    assert(!launchLog.includes('-Xmx1024M'))
    assert.equal((await call('getRecentLogs')).entries.length, 0)
    for (const mode of ['fatal-zero', 'exit-one']) {
      await fs.writeFile(metadataPath, JSON.stringify({ ...metadata, arguments: { ...metadata.arguments, game: [...metadata.arguments.game, mode] } }))
      await assert.rejects(call('launchProfile', profile.id))
      assert.equal((await call('getRecentLogs')).entries.length, 1, `one notification for ${mode}`)
      assert((await call('clearLogs')).ok)
    }
    await fs.writeFile(metadataPath, JSON.stringify(metadata))
    await fs.writeFile(path.join(profile.modpackPath, 'options.txt'), 'fov:95\n')
    await call('saveSettings', { ...defaults, ram: '1G', profileName: 'LaunchProbe', kuroBoost: true })
    assert.equal(await call('launchProfile', profile.id), true)
    const boostPlan = JSON.parse(await fs.readFile(path.join(profile.modpackPath, '.kuroboost/last-plan.json'), 'utf8'))
    assert(boostPlan.hardware.cpu.cores > 0)
    assert.equal(typeof boostPlan.hardware.laptop, 'boolean')
    assert(boostPlan.jvmArgs.includes('-Dkuroboost.preset=ai-optimized'))
    assert((await fs.readFile(path.join(profile.modpackPath, 'options.txt'), 'utf8')).includes('fov:95'))
    assert((await fs.readFile(path.join(profile.modpackPath, 'logs/kuro-launcher.log'), 'utf8')).includes('-Xmx1536M'))
    const search = await call('searchModrinth', 'mod menu', { gameVersion: '1.20.1', loader: 'fabric', pageSize: 2, page: 2 })
    assert.equal(search.offset, 2)
    assert(search.hits.length > 0)
    for (const loader of ['fabric', 'forge', 'quilt', 'neoforge']) {
      const versions = await call('getLoaderVersions', '1.20.1', loader)
      assert(versions.length > 0, `No ${loader} versions`)
    }
    console.log('PASS native commands, real JVM launch, crash classification, live Modrinth and loader APIs')

    let layouts = 0
    for (const language of ['ru', 'en']) for (const theme of ['dark', 'light']) for (const fontStyle of ['classic', 'minecraft']) {
      await call('saveSettings', { ...defaults, language, theme, fontStyle, accent: 'pink' })
      await page.reload()
      await page.waitForFunction(() => document.querySelector('.sidebar-logo')?.naturalWidth === 2048)
      await page.waitForFunction(({ language, theme, fontStyle }) => document.documentElement.lang === language && document.body.classList.contains(`theme-${theme}`) && document.body.dataset.font === fontStyle, { language, theme, fontStyle })
      await page.waitForTimeout(1100)
      await page.evaluate(() => document.fonts.ready)
      for (const width of [1320, 1100]) {
        const cdp = await browser.contexts()[0].newCDPSession(page)
        await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: 860, deviceScaleFactor: 1, mobile: false })
        const layout = await page.evaluate(() => ({
          version: document.querySelector('.sidebar-version').textContent,
          overflow: document.documentElement.scrollWidth > innerWidth,
          news: [...document.querySelectorAll('.news-grid .rich-news-card')].map(n => n.textContent),
          language: document.documentElement.lang
        }))
        assert.equal(layout.version, 'v0.6.0')
        assert.equal(layout.news.length, 3, 'The dashboard must contain exactly three news items')
        assert.equal(layout.overflow, false)
        assert.equal(layout.language, language)
        await page.getByRole('button', { name: language === 'en' ? 'Notifications' : 'Уведомления', exact: true }).click()
        await page.getByText(language === 'en' ? 'No notifications yet' : 'Уведомлений пока нет', { exact: true }).waitFor()
        // Wait for the actual enter animation, not the previous 350ms budget.
        await page.waitForFunction(() => {
          const panel = document.querySelector('.notifications-panel')
          return panel && getComputedStyle(panel).opacity === '1'
        })
        const panel = await page.locator('.notifications-panel').evaluate(el => ({ background: getComputedStyle(el).backgroundColor, opacity: getComputedStyle(el).opacity }))
        assert.match(panel.background, /^rgb\(/)
        assert.equal(panel.opacity, '1')
        await page.keyboard.press('Escape')
        await page.waitForFunction(() => !document.querySelector('.notifications-panel'))
        if (fontStyle === 'classic' && width === 1320) await page.screenshot({ path: path.join(fixture, `launcher-${language}-${theme}.png`) })
        layouts++
      }
      const settingsLabel = language === 'en' ? 'Settings' : 'Настройки'
      await page.locator('.launcher-sidebar').getByRole('button', { name: settingsLabel, exact: true }).click()
      await page.locator('.settings-page-grid').waitFor()
      await page.getByRole('button', { name: language === 'en' ? 'Check for updates' : 'Проверить обновления', exact: true }).waitFor()
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
      if (fontStyle === 'classic') {
        await page.screenshot({ path: path.join(fixture, `settings-${language}-${theme}.png`) })
        await page.locator('.launcher-sidebar').getByRole('button', { name: language === 'en' ? 'Skins' : 'Скины', exact: true }).click()
        await page.waitForFunction(() => {
          const canvas = document.querySelector('.skin-viewer-surface')
          return canvas && canvas.width > 100 && canvas.height > 100
        })
        const preview = await page.locator('.skin-preview-canvas').evaluate(el => {
          const canvas = el.querySelector('canvas').getBoundingClientRect()
          const container = el.getBoundingClientRect()
          return { canvas: canvas.width, container: container.width }
        })
        assert(Math.abs(preview.canvas - preview.container) <= 2, 'Skin canvas does not fill the preview width')
        await page.screenshot({ path: path.join(fixture, `skins-${language}-${theme}.png`) })
      }
    }
    // Cached display fixture only: installation always re-fetches real GitHub metadata.
    await call('saveSettings', { ...defaults, checkUpdates: false })
    await fs.writeFile(path.join(fixture, 'update_state.json'), JSON.stringify({ status: 'available', currentVersion: '0.6.0', version: '0.6.1', checkedAt: Date.now(), notes: 'Controlled update display fixture', releaseUrl: 'https://github.com/zxckurayami/KuroLauncher/releases/tag/v0.6.1' }))
    await page.reload()
    await page.getByRole('button', { name: 'Уведомления', exact: true }).click()
    await page.locator('.notification-update').getByText('KuroLauncher 0.6.1', { exact: true }).waitFor()
    await page.locator('.notification-update').getByRole('button', { name: 'Скачать и установить', exact: true }).waitFor()
    await page.screenshot({ path: path.join(fixture, 'launcher-update-notification.png') })
    await page.getByRole('button', { name: 'Скрыть уведомление об обновлении', exact: true }).click()
    await page.waitForFunction(() => !document.querySelector('.notification-update'))
    await page.keyboard.press('Escape')
    const logDir = path.join(profile.modpackPath, 'logs')
    await fs.mkdir(logDir, { recursive: true })
    const note = { id: 'native-test-crash', message: 'Controlled test crash', profileName: profile.name, version: '1.20.1', exitCode: 1 }
    const line = `[2026-12-07T02:00:00.000Z] [notification] ${JSON.stringify(note)}\n`
    await fs.writeFile(path.join(logDir, 'kuro-launcher.log'), line)
    await fs.writeFile(path.join(logDir, 'kuro-notifications.log'), line)
    assert.equal((await call('getRecentLogs')).entries.length, 1)
    assert((await call('clearLogs')).ok)
    assert.equal((await call('getRecentLogs')).entries.length, 0)
    await assert.rejects(fs.stat(path.join(logDir, 'kuro-notifications.log')))
    assert.deepEqual(errors, [])
    console.log(`PASS native backend: real JVM launch/RAM/nickname/clean exit/crash dedup, GitHub version checks/update notification, live Modrinth/loaders, accounts, profiles, addons, skins, disk cleanup; ${layouts} RU/EN dark/light font layouts`)
    console.log(`Screenshots and isolated fixture: ${fixture}`)
  } catch (error) {
    const page = browser?.contexts().flatMap(c => c.pages())[0]
    if (page) await page.screenshot({ path: path.join(fixture, 'failure.png') }).catch(() => {})
    console.error(`Failed test fixture: ${fixture}`)
    throw error
  } finally {
    if (browser) {
      const page = browser.contexts().flatMap(c => c.pages())[0]
      if (page) await page.evaluate(() => window.windowControls.close()).catch(() => {})
      await browser.close().catch(() => {})
    }
    if (child.exitCode === null) child.kill()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
