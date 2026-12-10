/* Regression coverage for the actual Tauri/WebView2 interface, using disposable data only. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { spawn } = require('node:child_process')
const { chromium } = require('playwright')

const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))

async function waitForFile(file, present = true) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const exists = await fs.stat(file).then(stat => stat.isFile(), () => false)
    if (exists === present) return
    await sleep(100)
  }
  assert.fail(`Expected file to be ${present ? 'present' : 'absent'}: ${file}`)
}

async function assertInterfaceBounds(page, label) {
  const problems = await page.evaluate(() => {
    const issues = []
    if (document.documentElement.scrollWidth > innerWidth + 2) issues.push('document overflows horizontally')
    for (const element of document.querySelectorAll('.content, .settings-page-grid, .installed-addons-panel')) {
      if (element.scrollWidth > element.clientWidth + 3) {
        issues.push(`${element.className}: horizontal content overflow ${element.scrollWidth}/${element.clientWidth}`)
      }
    }
    for (const button of document.querySelectorAll('button')) {
      const bounds = button.getBoundingClientRect()
      const style = getComputedStyle(button)
      if (!bounds.width || !bounds.height || style.visibility === 'hidden' || style.display === 'none') continue
      const text = (button.textContent || button.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 100)
      if (button.scrollWidth > button.clientWidth + 3 || button.scrollHeight > button.clientHeight + 3) {
        issues.push(`button "${text}" scrolls beyond its box (${button.scrollWidth}x${button.scrollHeight}/${button.clientWidth}x${button.clientHeight})`)
      }
      const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim()) continue
        // Ellipsized navigation/select values are intentionally clipped; their
        // complete label remains in the accessibility tree, not outside the UI.
        let ancestor = node.parentElement, ellipsized = false
        while (ancestor && ancestor !== button) {
          const ancestorStyle = getComputedStyle(ancestor)
          if (ancestorStyle.textOverflow === 'ellipsis' && ancestorStyle.overflowX === 'hidden') ellipsized = true
          ancestor = ancestor.parentElement
        }
        if (ellipsized) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const rect of range.getClientRects()) {
          if (!rect.width || !rect.height) continue
          if (rect.left < bounds.left - 3 || rect.right > bounds.right + 3 || rect.top < bounds.top - 3 || rect.bottom > bounds.bottom + 3) {
            issues.push(`button "${text}" has text outside its bounds`)
            break
          }
        }
      }
    }
    return [...new Set(issues)]
  })
  assert.deepEqual(problems, [], `${label}: ${problems.join('; ')}`)
}

async function main() {
  const root = path.resolve(__dirname, '..')
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-ui-polish-060-'))
  const port = 19365
  const executable = process.env.KURO_TEST_EXE || path.join(root, 'src-tauri/target/release/KuroLauncher.exe')
  await fs.writeFile(path.join(fixture, 'settings.json'), JSON.stringify({ checkUpdates: false, kuroBoost: false }))
  const child = spawn(executable, [], {
    windowsHide: true,
    env: {
      ...process.env,
      KURO_USER_DATA: fixture,
      KURO_TEST_HIDE: '1',
      WEBVIEW2_USER_DATA_FOLDER: path.join(fixture, 'webview'),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port} --disable-background-timer-throttling --disable-renderer-backgrounding`
    }
  })
  child.on('error', error => console.error('Native process:', error))
  child.stderr.on('data', data => console.error(String(data).trim()))
  let browser
  let page
  let currentCase = 'startup'
  try {
    for (let attempt = 0; attempt < 100; attempt++) {
      try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`); break }
      catch { await sleep(300) }
    }
    assert(browser, 'WebView2 debugging endpoint did not start')
    page = browser.contexts().flatMap(context => context.pages()).find(candidate => !candidate.url().startsWith('devtools:'))
    assert(page, 'No launcher WebView found')
    page.setDefaultTimeout(30000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.waitForFunction(() => window.launcher && document.querySelector('.sidebar-version'))
    const call = (method, ...args) => page.evaluate(async ({ method, args }) => window.launcher[method](...args), { method, args })
    const defaults = await call('getSettings')
    const result = await call('createCustomModpack', { name: 'NeverCraft v1.0.4', versionId: '1.20.1', loader: 'forge', loaderVersion: '47.4.6' })
    assert.equal(result.success, true)
    const packDirectory = path.resolve(result.profile.modpackPath)
    assert(packDirectory.toLowerCase().startsWith(`${path.resolve(fixture).toLowerCase()}${path.sep}`), 'Refusing to write fixtures outside isolated launcher data')
    const packMods = path.join(packDirectory, 'mods')
    const standaloneMods = path.join(fixture, 'minecraft', 'mods')
    await Promise.all([fs.mkdir(packMods, { recursive: true }), fs.mkdir(standaloneMods, { recursive: true })])
    const filenames = Array.from({ length: 20 }, (_, index) => `(Forge)GlowingPlus-1.20.x-1.2.0-compatible-client-addon-with-a-deliberately-long-filename-${String(index + 1).padStart(3, '0')}.jar`)
    const standaloneNames = ['Standalone-client-addon-for-Forge-1.20.1-example-one.jar', 'Standalone-client-addon-for-Forge-1.20.1-example-two.jar']
    await Promise.all([
      ...filenames.map(name => fs.writeFile(path.join(packMods, name), 'UI test fixture, not an executable Minecraft mod.\n')),
      ...standaloneNames.map(name => fs.writeFile(path.join(standaloneMods, name), 'UI test fixture, not an executable Minecraft mod.\n'))
    ])
    const installed = await call('getInstalledModrinthAddons')
    assert.equal(installed.length, 22)
    assert.equal(installed.filter(addon => !addon.origin).length, 2)
    const cdp = await browser.contexts()[0].newCDPSession(page)
    const navigate = async (language, section) => {
      const names = { home: language === 'en' ? 'Home' : 'Главная', settings: language === 'en' ? 'Settings' : 'Настройки', mods: language === 'en' ? 'Mods' : 'Моды' }
      await page.locator('.launcher-sidebar').getByRole('button', { name: names[section], exact: true }).click()
      await page.waitForFunction(expected => document.querySelector('.content')?.dataset.page === expected && !document.documentElement.dataset.uiTransition, { home: 'Dashboard', settings: 'Settings', mods: 'Mods' }[section])
      await page.evaluate(() => { const content = document.querySelector('.content'); if (content) content.scrollTop = 0 })
    }
    let layouts = 0
    for (const language of ['ru', 'en']) for (const theme of ['dark', 'light']) for (const fontStyle of ['classic', 'minecraft']) {
      await call('saveSettings', { ...defaults, checkUpdates: false, kuroBoost: false, language, theme, fontStyle, accent: 'red' })
      await page.reload()
      await page.waitForFunction(({ language, theme, fontStyle }) => document.documentElement.lang === language && document.body.classList.contains(`theme-${theme}`) && document.body.dataset.font === fontStyle, { language, theme, fontStyle })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(1100)
      for (const width of [1100, 1320, 1600]) {
        if (process.env.KURO_TEST_UI_CASE && process.env.KURO_TEST_UI_CASE !== `${width}/${language}/${theme}/${fontStyle}`) continue
        currentCase = `${width}px ${language} ${theme} ${fontStyle}`
        await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: 860, deviceScaleFactor: 1, mobile: false })
        const screenshotCase = fontStyle === 'classic' && width === 1320
        const screenshot = name => page.screenshot({ path: path.join(fixture, `${name}-${language}-${theme}.png`) })
        await navigate(language, 'home')
        await page.locator('.news-grid .rich-news-card').first().waitFor()
        assert.equal(await page.locator('.news-grid .rich-news-card').count(), 3, `${currentCase}: exactly three news cards`)
        assert.equal((await page.locator('.sidebar-version').textContent()).trim(), 'v0.6.0')
        await assertInterfaceBounds(page, `${currentCase}, home`)
        if (screenshotCase) await screenshot('home')

        await navigate(language, 'settings')
        await page.locator('.settings-page-grid').waitFor()
        const settings = await page.locator('.settings-page-grid').evaluate(grid => {
          const rect = element => { const box = element.getBoundingClientRect(); return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height } }
          const mainStack = grid.querySelector(':scope > .settings-main-stack')
          const stack = grid.querySelector('.settings-side-stack')
          const stackStyle = getComputedStyle(stack)
          const stackBox = rect(stack)
          const columns = stackStyle.display === 'grid' ? stackStyle.gridTemplateColumns.split(/\s+/).map(Number.parseFloat) : [stackBox.width]
          const main = mainStack?.querySelector(':scope > .settings-main-panel')
          const profile = mainStack?.querySelector(':scope > .settings-profile-panel')
          const panels = [...stack.children].filter(child => child.classList.contains('panel'))
          const internalHoles = []
          // The profile surface intentionally fills the left column's spare
          // height. General/launch/account/update content must remain natural.
          for (const panel of [main, ...panels].filter(Boolean)) {
            const style = getComputedStyle(panel)
            const children = [...panel.children].filter(child => child.getClientRects().length && getComputedStyle(child).display !== 'none')
            if (!children.length || style.display !== 'flex' || style.flexDirection !== 'column') continue
            const number = value => Number.parseFloat(value) || 0
            const panelBox = rect(panel)
            const firstStyle = getComputedStyle(children[0])
            const lastStyle = getComputedStyle(children[children.length - 1])
            const leading = rect(children[0]).top - panelBox.top - number(style.borderTopWidth) - number(style.paddingTop) - number(firstStyle.marginTop)
            const trailing = panelBox.bottom - rect(children[children.length - 1]).bottom - number(style.borderBottomWidth) - number(style.paddingBottom) - number(lastStyle.marginBottom)
            if (leading > 3 || trailing > 3) internalHoles.push(`${panel.className}: leading ${leading.toFixed(1)}px/trailing ${trailing.toFixed(1)}px beyond padding`)
            for (let index = 1; index < children.length; index++) {
              const previous = children[index - 1], current = children[index]
              const gap = rect(current).top - rect(previous).bottom
              const expected = number(style.rowGap) + number(getComputedStyle(previous).marginBottom) + number(getComputedStyle(current).marginTop)
              if (gap > expected + 3) internalHoles.push(`${panel.className}: internal gap ${gap.toFixed(1)}px exceeds natural ${expected.toFixed(1)}px`)
            }
          }
          const profileStyle = profile ? getComputedStyle(profile) : null
          const profileChildren = profile ? [...profile.children].filter(child => child.getClientRects().length && getComputedStyle(child).display !== 'none') : []
          const lastProfileChild = profileChildren[profileChildren.length - 1]
          const naturalProfileHeight = profile && profileStyle && lastProfileChild
            ? rect(lastProfileChild).bottom - rect(profile).top + (Number.parseFloat(profileStyle.paddingBottom) || 0) + (Number.parseFloat(profileStyle.borderBottomWidth) || 0)
            : null
          return {
            mainStack: mainStack ? rect(mainStack) : null,
            sideStack: stackBox,
            main: main ? rect(main) : null,
            toggle: rect(grid.querySelector('.settings-launch-panel .settings-toggle-card')),
            profile: profile ? rect(profile) : null,
            columns,
            twoColumns: getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length > 1,
            naturalProfileHeight,
            profileControls: profile ? [...profile.querySelectorAll('.profile-settings-form input, .profile-settings-form textarea, .profile-settings-save')].map(rect) : [],
            panels: panels.map(rect),
            internalHoles
          }
        })
        assert(settings.toggle.height > 0 && settings.toggle.height <= 180, `${currentCase}: fullscreen toggle must have a natural height, got ${settings.toggle.height}`)
        assert(settings.mainStack && settings.main && settings.profile, `${currentCase}: general settings and profile must share the main stack`)
        assert(Math.abs(settings.profile.left - settings.mainStack.left) <= 2 && Math.abs(settings.profile.right - settings.mainStack.right) <= 2, `${currentCase}: launcher profile does not fill the main column`)
        assert(Math.abs(settings.profile.top - settings.main.bottom - 16) <= 2, `${currentCase}: profile must follow general settings with a 16px gap`)
        assert(Math.abs(settings.profile.bottom - settings.mainStack.bottom) <= 2, `${currentCase}: profile must finish at the bottom of its stack`)
        if (settings.twoColumns) {
          const naturalLeftBottom = settings.main.bottom + 16 + settings.naturalProfileHeight
          assert(Math.abs(settings.profile.bottom - Math.max(naturalLeftBottom, settings.sideStack.bottom)) <= 2, `${currentCase}: only the profile should absorb the shorter column's remaining height`)
          if (naturalLeftBottom <= settings.sideStack.bottom + 2) {
            assert(Math.abs(settings.profile.bottom - settings.sideStack.bottom) <= 2, `${currentCase}: profile and right column bottoms must align when left content is shorter`)
          }
        } else {
          assert(Math.abs(settings.profile.height - settings.naturalProfileHeight) <= 2, `${currentCase}: single-column profile must retain its natural height`)
        }
        assert.equal(settings.profileControls.length, 3, `${currentCase}: expected profile name/status fields and save button`)
        for (const control of settings.profileControls) assert(Math.abs(control.height - 44) <= 2, `${currentCase}: profile field/button was vertically stretched to ${control.height}px`)
        assert.equal(settings.panels.length, 3, `${currentCase}: expected update, launch and account panels`)
        for (const [index, panel] of settings.panels.entries()) {
          assert(Math.abs(panel.width - settings.columns[index % settings.columns.length]) <= 3, `${currentCase}: side panel does not fill its column (${panel.width}/${settings.columns})`)
          if (index) assert(Math.abs(panel.top - settings.panels[index - 1].bottom - 16) <= 2, `${currentCase}: adjacent sidebar panels must have a 16px gap`)
        }
        assert.deepEqual(settings.internalHoles, [], `${currentCase}: stretched panel content: ${settings.internalHoles.join('; ')}`)
        const launchPanel = page.locator('.settings-launch-panel')
        const fullscreen = launchPanel.locator('.settings-toggle-card')
        const initialFullscreen = await fullscreen.getAttribute('aria-pressed')
        assert(['true', 'false'].includes(initialFullscreen), `${currentCase}: fullscreen toggle must expose its pressed state`)
        await fullscreen.focus()
        await page.keyboard.press('Enter')
        await page.waitForFunction(expected => document.querySelector('.settings-launch-panel .settings-toggle-card')?.getAttribute('aria-pressed') === expected, initialFullscreen === 'true' ? 'false' : 'true')
        await page.keyboard.press('Enter')
        await page.waitForFunction(expected => document.querySelector('.settings-launch-panel .settings-toggle-card')?.getAttribute('aria-pressed') === expected, initialFullscreen)
        assert.equal(await launchPanel.locator('button.settings-folder-button').count(), 1, `${currentCase}: game-folder button must be in launch settings`)
        await assertInterfaceBounds(page, `${currentCase}, settings`)
        if (screenshotCase) {
          await screenshot('settings')
          await page.locator('.settings-profile-panel').scrollIntoViewIfNeeded()
          await screenshot('settings-profile')
        }

        await navigate(language, 'mods')
        const sidebar = page.locator('.installed-addons-panel')
        await sidebar.waitFor()
        const pack = sidebar.locator('.modpack-section').filter({ has: page.locator('.modpack-toggle').filter({ hasText: 'NeverCraft v1.0.4' }) })
        assert.equal(await pack.count(), 1)
        const packToggle = pack.locator('.modpack-toggle')
        if (await packToggle.getAttribute('aria-expanded') === 'true') {
          await packToggle.focus()
          await page.keyboard.press('Enter')
          await page.waitForFunction(() => [...document.querySelectorAll('.installed-addons-panel .modpack-toggle')].find(button => button.textContent.includes('NeverCraft v1.0.4'))?.getAttribute('aria-expanded') === 'false')
        }
        await packToggle.focus()
        await page.keyboard.press('Enter')
        await pack.locator('.addon-row').first().waitFor()
        assert.equal(await packToggle.getAttribute('aria-expanded'), 'true', `${currentCase}: keyboard expansion failed`)
        assert.equal(await pack.locator('.addon-row').count(), filenames.length)
        const row = pack.locator('.addon-row').filter({ hasText: filenames[0] })
        const name = row.locator('.addon-filename')
        assert.equal((await name.textContent()).trim(), filenames[0])
        assert.equal(await name.getAttribute('title'), filenames[0])
        const addonLayout = await row.evaluate(element => {
          const box = target => { const rect = target.getBoundingClientRect(); return { top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height } }
          const name = element.querySelector('.addon-filename')
          return {
            main: box(element.querySelector('.addon-row-main')),
            actions: box(element.querySelector('.addon-row-actions')),
            buttons: [...element.querySelectorAll('.addon-row-actions button')].map(box),
            nameClipped: name.scrollWidth > name.clientWidth + 3 || name.scrollHeight > name.clientHeight + 3
          }
        })
        assert.equal(addonLayout.buttons.length, 2)
        assert(addonLayout.actions.top >= addonLayout.main.bottom - 2, `${currentCase}: addon buttons should be below the filename`)
        assert(Math.abs(addonLayout.buttons[0].top - addonLayout.buttons[1].top) <= 2 && Math.abs(addonLayout.buttons[0].width - addonLayout.buttons[1].width) <= 2, `${currentCase}: addon actions must be two equal columns`)
        assert.equal(addonLayout.nameClipped, false, `${currentCase}: full addon filename is clipped`)

        const toggleName = enabled => language === 'en' ? (enabled ? 'Disable' : 'Enable') : (enabled ? 'Отключить' : 'Включить')
        await row.getByRole('button', { name: toggleName(true), exact: true }).click()
        await waitForFile(path.join(packMods, `${filenames[0]}.disabled`))
        await waitForFile(path.join(packMods, filenames[0]), false)
        await row.getByRole('button', { name: toggleName(false), exact: true }).click()
        await waitForFile(path.join(packMods, filenames[0]))
        await waitForFile(path.join(packMods, `${filenames[0]}.disabled`), false)

        await row.getByRole('button', { name: language === 'en' ? 'Delete' : 'Удалить', exact: true }).click()
        await page.locator('.modal-content').waitFor()
        await page.locator('.modal-content').getByRole('button', { name: language === 'en' ? 'Cancel' : 'Отмена', exact: true }).click()
        await page.waitForFunction(() => !document.querySelector('.modal-content'))
        await waitForFile(path.join(packMods, filenames[0]))
        const standaloneDelete = sidebar.locator('.standalone-delete-all')
        assert.equal(await standaloneDelete.count(), 1)
        await standaloneDelete.click()
        await page.locator('.modal-content').waitFor()
        await page.locator('.modal-content').getByRole('button', { name: language === 'en' ? 'Cancel' : 'Отмена', exact: true }).click()
        await page.waitForFunction(() => !document.querySelector('.modal-content'))
        for (const filename of standaloneNames) await waitForFile(path.join(standaloneMods, filename))
        await assertInterfaceBounds(page, `${currentCase}, mods`)
        if (screenshotCase) {
          await page.evaluate(() => { document.querySelector('.content').scrollTop = 0 })
          await screenshot('mods')
          await sidebar.screenshot({ path: path.join(fixture, `installed-addons-${language}-${theme}.png`) })
        }
        layouts++
        console.log(`PASS ${currentCase}: three news, settings geometry, complete filenames, equal addon actions, keyboard and file operations`)
      }
    }
    assert.deepEqual(errors, [], 'Unhandled frontend exceptions')
    console.log(`PASS ${layouts} real Tauri UI layouts; version remains 0.6.0. Screenshots and isolated fixture: ${fixture}`)
  } catch (error) {
    if (page) console.error(await page.evaluate(() => [...document.querySelectorAll('.installed-addons-panel .modpack-toggle *')].map(el => {
      const css = getComputedStyle(el), r = el.getBoundingClientRect()
      return { cls: el.className?.baseVal ?? el.className, text: el.textContent?.slice(0, 70), width: r.width, scroll: el.scrollWidth, display: css.display, wrap: css.flexWrap, shrink: css.flexShrink, minWidth: css.minWidth, columns: css.gridTemplateColumns }
    })).catch(() => []))
    if (page) await page.screenshot({ path: path.join(fixture, 'failure.png') }).catch(() => {})
    console.error(`Failed case: ${currentCase}. Isolated test fixture: ${fixture}`)
    throw error
  } finally {
    if (page) await page.evaluate(() => window.windowControls.close()).catch(() => {})
    if (browser) await browser.close().catch(() => {})
    if (child.exitCode === null) child.kill()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
