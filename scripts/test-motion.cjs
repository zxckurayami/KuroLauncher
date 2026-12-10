/* Actual Tauri/WebView2 motion checks. No mocked IPC or application components. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { spawn } = require('node:child_process')
const { chromium } = require('playwright')

const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))

function installMotionProbe() {
  const probe = window.__motionProbe = { records: [], faults: [], notificationFaults: [], frames: [], enabled: false, native: typeof document.startViewTransition === 'function' }
  function scrollGeometry(selector) {
    const element = document.querySelector(selector)
    if (!element) return null
    const style = getComputedStyle(element)
    const borderHeight = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0)
    const borderWidth = (parseFloat(style.borderLeftWidth) || 0) + (parseFloat(style.borderRightWidth) || 0)
    return {
      selector, overflowX: style.overflowX, overflowY: style.overflowY,
      clientWidth: element.clientWidth, scrollWidth: element.scrollWidth, offsetWidth: element.offsetWidth,
      clientHeight: element.clientHeight, scrollHeight: element.scrollHeight, offsetHeight: element.offsetHeight,
      scrollLeft: element.scrollLeft, scrollTop: element.scrollTop,
      horizontalScrollbar: Math.max(0, element.offsetHeight - element.clientHeight - borderHeight),
      verticalScrollbar: Math.max(0, element.offsetWidth - element.clientWidth - borderWidth)
    }
  }
  if (probe.native) {
    const original = document.startViewTransition.bind(document)
    const wrapper = (...args) => {
      const record = { at: performance.now(), kind: document.documentElement.dataset.uiTransition, ready: 'pending', finished: 'pending' }
      probe.records.push(record)
      let transition
      try { transition = original(...args) }
      catch (error) { record.ready = record.finished = `threw:${error.name}`; throw error }
      transition.ready.then(() => { record.ready = 'fulfilled' }, error => { record.ready = error.name || 'rejected' })
      transition.finished.then(() => { record.finished = 'fulfilled' }, error => { record.finished = error.name || 'rejected' })
      return transition
    }
    document.startViewTransition = wrapper
    window.__restoreMotionApi = () => { document.startViewTransition = wrapper }
  }
  function frame() {
    if (probe.enabled) {
      const panel = document.querySelector('.notifications-panel')
      const panelStyle = panel ? getComputedStyle(panel) : null
      const panelBefore = panel ? getComputedStyle(panel, '::before') : null
      const notificationOpacity = panelStyle ? Number(panelStyle.opacity) : 0
      const sample = {
        at: performance.now(), theme: document.body.classList.contains('theme-light') ? 'light' : document.body.classList.contains('theme-dark') ? 'dark' : null,
        themeCount: Number(document.body.classList.contains('theme-light')) + Number(document.body.classList.contains('theme-dark')),
        font: document.body.dataset.font || null, language: document.documentElement.lang,
        transition: document.documentElement.dataset.uiTransition || null, page: document.querySelector('.content')?.dataset.page,
        notificationPresent: Boolean(panel),
        notificationHeight: panel?.getBoundingClientRect().height || 0,
        notificationOpacity,
        notificationVisible: Boolean(panel && panelStyle.display !== 'none' && panelStyle.visibility !== 'hidden' && notificationOpacity > 0.01),
        notificationPseudoContent: panelBefore?.content || null,
        notificationPseudoDisplay: panelBefore?.display || null,
        notificationScrollContainers: ['.notification-log-list', '.notifications-body', '.launcher-update-notes'].map(scrollGeometry).filter(Boolean)
      }
      probe.frames.push(sample)
      if (sample.themeCount !== 1 || !['classic', 'minecraft'].includes(sample.font)) probe.faults.push(sample)
      if (panel && !['none', 'normal'].includes(sample.notificationPseudoContent)) probe.notificationFaults.push({ reason: 'decorative notification stripe', ...sample })
      if (sample.notificationVisible && sample.notificationHeight < 80) probe.notificationFaults.push({ reason: 'visible notification panel collapsed into a strip', ...sample })
      if (sample.notificationVisible) {
        for (const scroll of sample.notificationScrollContainers) {
          if (scroll.horizontalScrollbar > 1) probe.notificationFaults.push({ reason: 'horizontal scrollbar stripe', scroll, ...sample })
          if (scroll.scrollWidth > scroll.clientWidth + 1 && !['hidden', 'clip'].includes(scroll.overflowX)) {
            probe.notificationFaults.push({ reason: 'scrollable horizontal notification overflow', scroll, ...sample })
          }
        }
      }
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

async function main() {
  const root = path.resolve(__dirname, '..')
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-motion-060-'))
  const env = {
    ...process.env, KURO_USER_DATA: fixture,
    WEBVIEW2_USER_DATA_FOLDER: path.join(fixture, 'webview'),
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=19366 --disable-background-timer-throttling --disable-renderer-backgrounding'
  }
  // This must be a visible native window: hidden WebViews skip native captures.
  // windowsHide below only hides an incidental child console, not this GUI.
  delete env.KURO_TEST_HIDE
  await fs.writeFile(path.join(fixture, 'settings.json'), JSON.stringify({ checkUpdates: false, kuroBoost: false, language: 'ru', theme: 'dark', fontStyle: 'classic', motionTestFixture: path.basename(fixture) }))
  const child = spawn(process.env.KURO_TEST_EXE || path.join(root, 'src-tauri/target/release/KuroLauncher.exe'), [], { windowsHide: true, env })
  child.on('error', error => console.error('Native process:', error))
  child.stderr.on('data', data => console.error(String(data).trim()))
  let browser, page
  let phase = 'startup'
  const snapshots = []
  const probes = []
  const updateExits = []
  const errors = []
  try {
    for (let attempt = 0; attempt < 100; attempt++) {
      try { browser = await chromium.connectOverCDP('http://127.0.0.1:19366'); break }
      catch { await sleep(300) }
    }
    assert(browser, 'No native WebView2 debugging endpoint')
    const context = browser.contexts()[0]
    page = context.pages().find(candidate => !candidate.url().startsWith('devtools:'))
    assert(page, 'No launcher WebView')
    page.setDefaultTimeout(30000)
    page.on('pageerror', error => errors.push(error.message))
    // The machine's accessibility preference must not silently turn the normal
    // test into another reduced-motion run. Both modes are exercised explicitly.
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.addInitScript(installMotionProbe)
    // The CDP endpoint can appear while the native WebView is still about:blank.
    // Wait for the actual embedded document, not a transient origin null.
    await page.waitForFunction(() => location.origin !== 'null' && document.querySelector('script[src]'))
    await page.reload()
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1320, height: 860, deviceScaleFactor: 1, mobile: false })
    const call = (method, ...args) => page.evaluate(async ({ method, args }) => window.launcher[method](...args), { method, args })
    const ready = async () => {
      await page.bringToFront()
      await page.waitForFunction(() => window.launcher && document.querySelector('.content[data-page]') && document.body.dataset.font && (document.body.classList.contains('theme-dark') || document.body.classList.contains('theme-light')))
      await page.waitForFunction(() => !document.hidden && document.visibilityState === 'visible')
      await page.evaluate(async () => { await document.fonts.ready; window.__motionProbe.enabled = true })
    }
    const collect = () => page.evaluate(() => ({
      ...window.__motionProbe,
      url: location.href,
      visibility: document.visibilityState,
      currentTransition: document.documentElement.dataset.uiTransition || null
    }))
    const settled = async () => {
      await page.waitForFunction(() => {
        const marker = document.documentElement.dataset.uiTransition
        const running = document.getAnimations().some(animation => animation.playState === 'running' && !(animation instanceof CSSAnimation) && !(animation instanceof CSSTransition))
        return !marker && !running
      }, undefined, { timeout: 3000, polling: 'raf' })
      const state = await page.evaluate(() => ({
        marker: document.documentElement.dataset.uiTransition || null,
        animations: document.getAnimations().filter(animation => animation.playState === 'running' && !(animation instanceof CSSAnimation) && !(animation instanceof CSSTransition)).map(animation => ({ target: animation.effect?.target?.className || 'unknown', time: animation.currentTime }))
      }))
      assert.equal(state.marker, null, `${phase}: stale transition marker`)
      assert.deepEqual(state.animations, [], `${phase}: unfinished WAAPI animations`)
    }
    const capture = async (label, action) => {
      const started = Date.now()
      await action()
      for (const target of [0, 80, 180, 400, 600, 850]) {
        await sleep(Math.max(0, target - (Date.now() - started)))
        const file = `${label}-${String(target).padStart(3, '0')}.png`
        const state = await page.evaluate(() => ({ at: performance.now(), transition: document.documentElement.dataset.uiTransition || null, page: document.querySelector('.content')?.dataset.page, theme: document.body.className, font: document.body.dataset.font, notification: document.querySelector('.notifications-panel')?.getBoundingClientRect().height || 0 }))
        snapshots.push({ file, targetMilliseconds: target, actualMilliseconds: Date.now() - started, ...state })
        await page.screenshot({ path: path.join(fixture, file) })
      }
    }
    const navigation = page.locator('.launcher-sidebar .nav-button')
    const go = async index => {
      await navigation.nth(index).click()
      await page.waitForFunction(expected => document.querySelector('.content')?.dataset.page === expected, ['Dashboard', 'Versions', 'Profiles', 'Mods', 'Author', 'Skins', 'Settings'][index])
    }
    const choose = async (field, name) => {
      await page.locator('.settings-form-grid .custom-select-trigger').nth(field).click()
      await page.getByRole('option', { name, exact: true }).click()
    }
    const normalAppearance = async () => {
      await page.waitForFunction(() => document.body.classList.contains('theme-light') && document.body.dataset.accent === 'pink' && document.body.dataset.font === 'minecraft' && document.documentElement.lang === 'en')
    }
    const rapidAppearance = () => page.evaluate(async () => {
      const changes = [
        [1, '^(Тёмная|Dark)$'], [0, '^(Фиолетовый|Violet|Purple)$'], [3, '^(Классический|Classic)$'], [2, '^(Русский|Russian)$'],
        [1, '^(Светлая|Light)$'], [0, '^(Розовый|Pink)$'], [3, '^(Майнкрафт|Minecraft)$'], [2, '^(Английский|English)$']
      ]
      for (const [index, pattern] of changes) {
        const started = performance.now()
        const deadline = started + 1500
        const label = new RegExp(pattern)
        let trigger, select, requestedTrigger
        let option
        // Wait for React's painted menu, not one global RAF or an outgoing
        // menu from another field. Reacquire after every frame: rapid language
        // changes can replace nodes while a preceding menu is still exiting.
        // This is not a global motion settle; selections still overlap at 20ms.
        while (!option && performance.now() < deadline) {
          await new Promise(requestAnimationFrame)
          trigger = document.querySelectorAll('.settings-form-grid .custom-select-trigger')[index]
          if (!trigger?.isConnected) continue
          if (trigger !== requestedTrigger) {
            requestedTrigger = trigger
            if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click()
          }
          select = trigger.closest('.custom-select')
          const list = select?.querySelector('[role="listbox"]:not([inert]):not([aria-hidden="true"])')
          if (!list?.isConnected || trigger.getAttribute('aria-expanded') !== 'true') continue
          const style = getComputedStyle(list)
          const rect = list.getBoundingClientRect()
          if (style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && rect.width > 0 && rect.height > 0) {
            option = [...list.querySelectorAll('[role="option"]')].find(element => element.isConnected && label.test(element.textContent.trim()))
          }
        }
        if (!option) throw new Error(`Missing actual UI option ${pattern}: ${JSON.stringify({ elapsed: performance.now() - started, expanded: trigger?.getAttribute('aria-expanded'), connected: trigger?.isConnected, menu: select?.textContent, listboxes: select?.querySelectorAll('[role="listbox"]').length, inert: select?.querySelector('[role="listbox"]')?.inert, transition: document.documentElement.dataset.uiTransition })}`)
        option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
        await new Promise(resolve => setTimeout(resolve, 20))
      }
    })

    await ready()
    const embeddedHtml = await fs.readFile(path.join(root, 'dist', 'index.html'), 'utf8')
    const expectedScript = embeddedHtml.match(/<script[^>]+src="([^"]+)"/)[1]
    const expectedStyle = embeddedHtml.match(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/)[1]
    assert.equal(await page.locator('script[type="module"][src]').getAttribute('src'), expectedScript, 'The native executable embeds an older frontend bundle')
    assert.equal(await page.locator('link[rel="stylesheet"]').getAttribute('href'), expectedStyle, 'The native executable embeds an older stylesheet')
    console.log(`PASS current embedded production assets: ${expectedScript}, ${expectedStyle}`)
    assert.equal((await call('getSettings')).motionTestFixture, path.basename(fixture), 'CDP connected to another launcher instance instead of this isolated fixture')
    assert.equal((await collect()).native, true, 'This WebView2 must support native View Transitions for the primary test')
    phase = 'all seven pages'
    await capture('page', () => go(1))
    await settled()
    for (const index of [2, 3, 4, 5, 6, 0]) { await go(index); await settled() }
    const newsCard = page.locator('.rich-news-card').first()
    assert((await newsCard.evaluate(element => getComputedStyle(element).transitionProperty)).split(',').map(property => property.trim()).includes('transform'), 'News hover transform has no CSS transition')
    await newsCard.hover()
    await page.waitForTimeout(220)
    assert(await newsCard.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m42 < 0), 'News hover feedback did not run')
    await page.locator('.launcher-sidebar .nav-button').first().hover()
    await settled()
    phase = 'rapid page navigation'
    await page.evaluate(() => { const buttons = document.querySelectorAll('.launcher-sidebar .nav-button'); for (const index of [1, 3, 4, 0, 5, 2, 6]) buttons[index].click() })
    await page.waitForFunction(() => document.querySelector('.content')?.dataset.page === 'Settings')
    await settled()
    console.log('PASS seven pages and rapid page navigation')

    const javaPath = 'C:\\KuroMotionFixture\\typed-not-saved-java.exe'
    const java = page.locator('.settings-form-grid > label').filter({ hasText: /Java/ }).locator('input')
    await java.fill(javaPath)
    await java.evaluate(element => { window.__motionJavaInput = element })
    const assertSameForm = async () => {
      assert.equal(await java.inputValue(), javaPath, `${phase}: typed Java path was lost`)
      assert.equal(await java.evaluate(element => element === window.__motionJavaInput), true, `${phase}: appearance change remounted the form input`)
    }
    phase = 'theme appearance'
    await capture('appearance', () => choose(1, /^(Светлая|Light)$/))
    await settled()
    await assertSameForm()
    phase = 'accent, language and font appearance'
    await choose(0, /^(Розовый|Pink)$/); await settled()
    await choose(2, /^(Английский|English)$/); await settled()
    await choose(3, /^(Майнкрафт|Minecraft)$/); await settled()
    await normalAppearance()
    await assertSameForm()
    phase = 'rapid mixed appearance changes'
    await rapidAppearance()
    await normalAppearance()
    await settled()
    await assertSameForm()
    const nativeRecords = (await collect()).records
    assert(nativeRecords.some(record => record.kind === 'page' && record.ready === 'fulfilled' && record.finished === 'fulfilled'), 'No real page transition reached ready/finished')
    assert(nativeRecords.some(record => record.kind === 'appearance' && record.ready === 'fulfilled' && record.finished === 'fulfilled'), 'No real appearance transition reached ready/finished')
    console.log('PASS native page/appearance captures, rapid appearance changes and preserved form DOM')

    phase = 'reduced motion'
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(50)
    assert.deepEqual(await page.evaluate(() => {
      const background = document.querySelector('.live-bg'), grid = document.querySelector('.noise-overlay')
      return [getComputedStyle(background).animationName, getComputedStyle(background, '::before').animationName, getComputedStyle(background, '::after').animationName, getComputedStyle(grid).animationName]
    }), ['none', 'none', 'none', 'none'], 'Reduced motion still animates the light-theme background')
    const beforeReduced = (await collect()).records.length
    await choose(1, /^(Тёмная|Dark)$/)
    await page.waitForFunction(() => document.body.classList.contains('theme-dark'))
    await settled()
    await assertSameForm()
    assert.equal((await collect()).records.length, beforeReduced, 'Reduced motion still starts native captures')
    await page.evaluate(() => { const buttons = document.querySelectorAll('.launcher-sidebar .nav-button'); for (const index of [0, 1, 4, 6]) buttons[index].click() })
    await page.waitForFunction(() => document.querySelector('.content')?.dataset.page === 'Settings')
    await settled()
    assert.equal((await collect()).records.length, beforeReduced)
    await page.locator('.notifications-trigger').click()
    await page.waitForFunction(() => {
      const panel = document.querySelector('.notifications-panel')
      return panel && getComputedStyle(panel).opacity === '1' && getComputedStyle(panel).transform === 'none'
    })
    await page.keyboard.press('Escape')
    await page.locator('.notifications-panel').waitFor({ state: 'detached' })
    assert.equal((await collect()).records.length, beforeReduced)
    console.log('PASS reduced motion')

    phase = 'unsupported API fallback'
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(50)
    await page.evaluate(() => { document.startViewTransition = undefined })
    const beforeFallback = (await collect()).records.length
    await choose(1, /^(Светлая|Light)$/)
    await settled()
    await rapidAppearance()
    await normalAppearance()
    await settled()
    await go(0); await settled()
    await go(6); await settled()
    assert.equal((await collect()).records.length, beforeFallback)
    console.log('PASS unsupported-API fallback and rapid changes')
    await page.evaluate(() => window.__restoreMotionApi())
    await choose(3, /^(Классический|Classic)$/); await settled()
    await choose(2, /^(Русский|Russian)$/); await settled()
    await choose(1, /^(Тёмная|Dark)$/); await settled()

    phase = 'notification open and rapid close/reopen'
    const trigger = page.locator('.notifications-trigger')
    await capture('notification-open', () => trigger.click())
    await settled()
    assert.match(await page.locator('.notifications-panel').evaluate(element => getComputedStyle(element).backgroundColor), /^rgb\(/, 'Notification surface must be opaque')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(20)
    const exiting = await page.locator('.notifications-panel').evaluateAll(elements => elements.map(element => ({ inert: element.inert, hidden: element.getAttribute('aria-hidden') })))
    assert(exiting.every(element => element.inert && element.hidden === 'true'), 'Departing panel remains interactive')
    await page.locator('.notifications-panel').waitFor({ state: 'detached' })
    await trigger.evaluate(async element => { for (let index = 0; index < 12; index++) { element.click(); await new Promise(resolve => setTimeout(resolve, 25)) } })
    await settled()
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false')
    assert.equal(await page.locator('.notifications-panel').count(), 0)

    phase = 'delayed real notification files, horizontal overflow and vertical scrolling'
    const logs = path.join(fixture, 'minecraft', 'logs')
    await fs.mkdir(logs, { recursive: true })
    const timestamp = new Date().toISOString()
    const notificationCount = 18
    const longProfileName = `MotionFixture_${'LongProfileName'.repeat(8)}`
    const unbrokenMessage = 'UnbrokenMotionLogToken_'.repeat(32)
    const records = Array.from({ length: notificationCount }, (_, index) => `[${timestamp}] [notification] ${JSON.stringify({ id: `motion-crash-${index}`, timestamp, tone: 'error', profileName: `${longProfileName}-${index + 1}`, version: '1.20.1', exitCode: 1, message: `Controlled motion notification ${index + 1}, not an actual Minecraft crash. ${unbrokenMessage}` })}\n`)
    const writeNotificationCount = async count => {
      const lines = records.slice(0, count).join('')
      await fs.writeFile(path.join(logs, 'kuro-notifications.log'), lines)
      await fs.writeFile(path.join(logs, 'kuro-launcher.log'), lines)
    }
    await trigger.click()
    await page.getByText('Уведомлений пока нет', { exact: true }).waitFor()
    await settled()
    // Populate actual files after the popup is already open. Its own native
    // polling must replace the empty state; no IPC response is mocked/delayed.
    await capture('notification-delayed-log-load', async () => {
      await sleep(180)
      await writeNotificationCount(1)
    })
    for (const count of [1, 2, 3, 8, notificationCount]) {
      phase = `real notification count ${count}, horizontal overflow and scrollbar-gutter transition`
      if (count !== 1) await writeNotificationCount(count)
      assert.equal((await call('getRecentLogs')).entries.length, count)
      await page.waitForFunction(expected => document.querySelectorAll('.notification-log.tone-error').length === expected, count)
      await capture(`notification-count-${count}`, async () => {})
      await settled()
    }
    assert((await page.locator('.notification-profile-name').first().textContent()).includes(longProfileName), 'The long profile-name fixture was not loaded by native IPC')
    assert((await page.locator('.notification-log-message').first().textContent()).includes(unbrokenMessage), 'The unbroken log-message fixture was not loaded by native IPC')
    await page.keyboard.press('Escape')
    await page.locator('.notifications-panel').waitFor({ state: 'detached' })
    await capture('notification-long-open', () => trigger.click())
    await settled()
    await trigger.evaluate(async element => { for (let index = 0; index < 4; index++) { element.click(); await new Promise(resolve => setTimeout(resolve, 35)) } })
    await settled()
    assert.equal(await trigger.getAttribute('aria-expanded'), 'true')
    assert.equal(await page.locator('.notification-log.tone-error').count(), notificationCount)
    const list = page.locator('.notification-log-list')
    const vertical = await list.evaluate(element => ({ overflowY: getComputedStyle(element).overflowY, clientHeight: element.clientHeight, scrollHeight: element.scrollHeight }))
    assert(['auto', 'scroll'].includes(vertical.overflowY), 'Long notifications must retain an operable vertical scroll container')
    assert(vertical.scrollHeight > vertical.clientHeight + 100, 'The long notification fixture must require vertical scrolling')
    await list.hover()
    await page.mouse.wheel(0, 600)
    await page.waitForFunction(() => document.querySelector('.notification-log-list')?.scrollTop > 0)
    await list.evaluate(element => { element.scrollTop = 0 })
    phase = 'real notification files and clearing'
    await capture('notification-clear', async () => {
      const clear = page.locator('.notifications-delete')
      await clear.focus()
      await clear.press('Enter')
    })
    await page.getByText('Уведомлений пока нет', { exact: true }).waitFor()
    await settled()
    assert.equal(await page.locator('.notification-log.tone-error').count(), 0)
    assert.equal((await call('getRecentLogs')).entries.length, 0)
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('notifications-close')), true, 'Keyboard log cleanup lost dialog focus')
    for (const file of ['kuro-notifications.log', 'kuro-launcher.log']) {
      const size = await fs.stat(path.join(logs, file)).then(stat => stat.size, error => {
        if (error.code === 'ENOENT') return 0
        throw error
      })
      assert.equal(size, 0, `Cleared log still contains data: ${file}`)
    }
    const height = await page.locator('.notifications-panel').evaluate(element => element.getBoundingClientRect().height)
    await page.waitForTimeout(250)
    assert(Math.abs(height - await page.locator('.notifications-panel').evaluate(element => element.getBoundingClientRect().height)) <= 1, 'Notification panel height keeps drifting after clear')
    console.log('PASS notification rapid cycles, delayed real logs, long text, horizontal-overflow guards, vertical wheel scrolling and disk cleanup')
    await page.keyboard.press('Escape')
    await page.locator('.notifications-panel').waitFor({ state: 'detached' })
    probes.push(await collect())

    // Display fixtures only. No update-install command is invoked by this test.
    for (const reduced of [false, true]) {
      phase = `cached update watermark, keyboard dismiss and retained content (${reduced ? 'reduced' : 'normal'})`
      await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' })
      await fs.writeFile(path.join(fixture, 'update_state.json'), JSON.stringify({ status: 'available', currentVersion: '0.6.0', version: '0.6.1', checkedAt: Date.now(), notes: `Controlled motion update display fixture\n${'UnbrokenUpdateNotes_'.repeat(36)}`, releaseUrl: 'https://github.com/zxckurayami/KuroLauncher/releases/tag/v0.6.1' }))
      await page.reload({ waitUntil: 'commit' })
      // Open as soon as the actual app mounts, rather than waiting for cached
      // update IPC or fonts to finish. Exercise close/reopen during that load.
      await page.waitForFunction(() => {
        const themed = Number(document.body.classList.contains('theme-dark')) + Number(document.body.classList.contains('theme-light')) === 1
        return window.__motionProbe && window.launcher && themed && ['classic', 'minecraft'].includes(document.body.dataset.font) && document.querySelector('.notifications-trigger')
      })
      await page.evaluate(() => { window.__motionProbe.enabled = true })
      await capture(`update-async-open-${reduced ? 'reduced' : 'normal'}`, () => page.locator('.notifications-trigger').evaluate(async element => {
        for (let index = 0; index < 3; index++) { element.click(); await new Promise(resolve => setTimeout(resolve, 35)) }
      }))
      await ready()
      assert.equal(await page.locator('.notifications-trigger').getAttribute('aria-expanded'), 'true')
      await page.locator('.notification-update').getByText('KuroLauncher 0.6.1', { exact: true }).waitFor()
      await settled()
      assert.equal(await page.locator('.notifications-dot').count(), 0, `${phase}: opening an update should mark it read`)
      await page.locator('.notifications-delete').focus()
      await page.locator('.notifications-delete').press('Enter')
      await settled()
      assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('notifications-close')), true, `${phase}: keyboard log cleanup lost dialog focus`)
      assert.equal(await page.locator('.notification-update').count(), 1, `${phase}: clearing logs must not dismiss an available update`)
      assert.equal(await page.locator('.notifications-dot').count(), 0, `${phase}: clearing logs made an already viewed update unread again`)
      await page.evaluate(() => {
        window.__updateExitFrames = []
        const start = performance.now()
        const record = () => {
          const item = document.querySelector('.notification-update-wrap')
          if (item) window.__updateExitFrames.push({ at: performance.now() - start, hidden: item.getAttribute('aria-hidden'), inert: item.inert, text: item.textContent })
          if (performance.now() - start < 650) requestAnimationFrame(record)
        }
        requestAnimationFrame(record)
      })
      await capture(`update-dismiss-${reduced ? 'reduced' : 'normal'}`, async () => {
        const dismiss = page.locator('.update-dismiss')
        await dismiss.focus()
        await dismiss.press('Enter')
      })
      await settled()
      const exitFrames = await page.evaluate(() => window.__updateExitFrames)
      updateExits.push({ reduced, frames: exitFrames })
      const retained = exitFrames.filter(frame => frame.hidden === 'true')
      if (!reduced) assert(retained.length > 0, 'No retained exit frame was observed for the update card')
      assert(retained.every(frame => frame.inert && frame.text.includes('KuroLauncher 0.6.1') && frame.text.includes('Controlled motion update display fixture')), 'Departing update card lost its content or remained interactive')
      assert.equal(await page.locator('.notification-update').count(), 0)
      assert.equal((await call('getUpdateState')).dismissedVersion, '0.6.1')
      assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('notifications-close')), true, `${phase}: keyboard dismissal lost focus instead of returning it to notifications-close`)
      await page.getByText('Уведомлений пока нет', { exact: true }).waitFor()
      probes.push(await collect())
      console.log(`PASS update watermark, retained exit content and keyboard focus (${reduced ? 'reduced' : 'normal'})`)
    }
    for (const probe of probes) {
      assert.equal(probe.visibility, 'visible')
      assert.deepEqual(probe.faults, [], 'A rendered frame lost its theme or font')
      assert.deepEqual(probe.notificationFaults, [], 'A rendered notification frame showed a decorative/horizontal-scrollbar stripe, scrollable X overflow or collapsed panel')
      assert.equal(probe.currentTransition, null)
      assert(probe.frames.length > 0)
      assert(probe.records.every(record => record.ready !== 'pending' && record.finished !== 'pending'), 'A native transition never settled')
    }
    assert.deepEqual(errors, [], 'Unhandled frontend exceptions')
    await fs.writeFile(path.join(fixture, 'motion-results.json'), JSON.stringify({ mode: 'embedded-production', snapshots, probes, updateExits }, null, 2))
    console.log(`PASS actual native View Transitions, seven pages, rapid changes, preserved form DOM, reduced motion, fallback, notifications and log cleanup. Isolated fixture/screenshots: ${fixture}`)
  } catch (error) {
    if (page) {
      await page.screenshot({ path: path.join(fixture, 'failure.png') }).catch(() => {})
      probes.push(await page.evaluate(() => ({ ...window.__motionProbe, url: location.href })).catch(() => null))
    }
    await fs.writeFile(path.join(fixture, 'motion-results.json'), JSON.stringify({ phase, snapshots, probes, updateExits, errors }, null, 2)).catch(() => {})
    console.error(`Failed phase: ${phase}. Isolated fixture: ${fixture}`)
    throw error
  } finally {
    if (page) await page.evaluate(() => window.windowControls.close()).catch(() => {})
    if (browser) await browser.close().catch(() => {})
    if (child.exitCode === null) child.kill()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
