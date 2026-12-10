const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

// Compile just the two source modules in memory. These tests neither build the
// launcher nor require a browser, React renderer or writable application data.
function sourceModule(filename) {
  const module = { exports: {} }
  const javascript = ts.transpileModule(fs.readFileSync(path.join(__dirname, filename), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText
  vm.runInNewContext(javascript, {
    module,
    exports: module.exports,
    console,
    require(name) {
      if (name === 'react') return {}
      if (name === 'react-dom') return { flushSync: callback => callback() }
      if (name === './motion') return sourceModule('motion.ts')
      throw new Error(`Unexpected dependency: ${name}`)
    }
  }, { filename })
  return module.exports
}

const { createUiMotionController } = sourceModule('useUiMotion.ts')
const tick = () => new Promise(resolve => setImmediate(resolve))
function deferred() {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

function host({ native = true, reduced = false } = {}) {
  const transitions = []
  const animations = []
  const listeners = new Set()
  const media = {
    matches: reduced,
    addEventListener(name, callback) { assert.equal(name, 'change'); listeners.add(callback) },
    removeEventListener(name, callback) { assert.equal(name, 'change'); listeners.delete(callback) }
  }
  const element = {
    isConnected: true,
    animate(frames, options) {
      const completion = deferred()
      const animation = {
        frames, options, finished: completion.promise, cancelled: false,
        cancel() { animation.cancelled = true; completion.reject(new Error('cancelled')) },
        finish() { completion.resolve() }
      }
      animations.push(animation)
      return animation
    }
  }
  const document = {
    documentElement: { isConnected: true, dataset: {} },
    hidden: false,
    visibilityState: 'visible',
    readyState: 'complete',
    body: element,
    querySelector() { return element }
  }
  if (native) document.startViewTransition = callback => {
    const ready = deferred(), update = deferred(), finished = deferred()
    const transition = {
      ready: ready.promise,
      updateCallbackDone: update.promise,
      finished: finished.promise,
      skipped: false,
      skipTransition() { transition.skipped = true; ready.reject(new Error('skipped')) },
      commit() { callback(); update.resolve() },
      finish() { ready.resolve(); finished.resolve() }
    }
    transitions.push(transition)
    return transition
  }
  let flushes = 0
  const controller = createUiMotionController({
    document,
    window: { matchMedia: () => media },
    flush(callback) { flushes++; callback() }
  })
  controller.start()
  return {
    controller, document, transitions, animations, listeners,
    get flushes() { return flushes },
    preference(matches) {
      media.matches = matches
      for (const listener of listeners) listener({ matches })
    }
  }
}

test('shared motion contract uses one ease and seconds-based timings', () => {
  const contract = sourceModule('motion.ts')
  assert.equal(contract.motionEase.join(','), '0.25,0.1,0.25,1')
  assert.deepEqual(JSON.parse(JSON.stringify(contract.motionTiming)), {
    feedback: 0.20, enter: 0.48, exit: 0.30, layout: 0.40, appearance: 0.64
  })
})

test('rapid mixed requests coalesce per kind; stale callbacks cannot consume commits or clear markers', async () => {
  const state = host()
  const commits = []
  state.controller.run('page', () => commits.push('old page'))
  state.controller.run('appearance', () => commits.push('appearance'))
  state.controller.run('page', () => commits.push('latest page'))
  assert.equal(state.document.documentElement.dataset.uiTransition, 'appearance')
  assert(state.transitions[0].skipped && state.transitions[1].skipped)
  state.transitions[0].commit()
  state.transitions[1].commit()
  assert.deepEqual(commits, [])
  state.transitions[2].commit()
  assert.deepEqual(commits, ['latest page', 'appearance'])
  assert.equal(state.flushes, 1)
  state.transitions[0].finish()
  state.transitions[1].finish()
  await tick()
  assert.equal(state.document.documentElement.dataset.uiTransition, 'appearance')
  state.transitions[2].finish()
  await tick()
  assert.equal(state.document.documentElement.dataset.uiTransition, undefined)
  state.controller.dispose()
})

test('a completed older callback cannot clear the marker of a newer page transition', async () => {
  const state = host()
  const commits = []
  state.controller.run('appearance', () => commits.push('appearance'))
  state.transitions[0].commit()
  state.controller.run('page', () => commits.push('page'))
  state.transitions[0].finish()
  await tick()
  assert.equal(state.document.documentElement.dataset.uiTransition, 'page')
  state.transitions[1].commit()
  state.transitions[1].finish()
  await tick()
  assert.deepEqual(commits, ['appearance', 'page'])
  assert.equal(state.document.documentElement.dataset.uiTransition, undefined)
  state.controller.dispose()
})

test('unsupported browsers commit synchronously, animate only the target, and cancel stale fallbacks', async () => {
  const state = host({ native: false })
  const commits = []
  state.controller.run('page', () => commits.push('page'))
  assert.deepEqual(commits, ['page'])
  assert.equal(state.animations[0].frames[0].opacity, 0.92)
  assert.equal(state.animations[0].frames[0].transform, 'translateY(6px)')
  assert.equal(state.animations[0].options.duration, 480)
  state.controller.run('appearance', () => commits.push('appearance'))
  assert.equal(state.animations[0].cancelled, true)
  assert.equal(state.animations[1].frames[0].opacity, 0.94)
  assert.equal(state.animations[1].options.duration, 640)
  await tick()
  assert.equal(state.document.documentElement.dataset.uiTransition, 'appearance')
  state.animations[1].finish()
  await tick()
  assert.equal(state.document.documentElement.dataset.uiTransition, undefined)
  state.controller.dispose()
})

test('reduced motion is instantaneous and preference changes safely flush pending work', async () => {
  const state = host({ reduced: true })
  const commits = []
  state.controller.run('page', () => commits.push('page'))
  assert.deepEqual(commits, ['page'])
  assert.equal(state.transitions.length, 0)
  assert.equal(state.animations.length, 0)
  assert.equal(state.document.documentElement.dataset.uiTransition, undefined)
  state.preference(false)
  state.controller.run('appearance', () => commits.push('appearance'))
  assert.equal(state.transitions.length, 1)
  state.preference(true)
  assert.deepEqual(commits, ['page', 'appearance'])
  state.transitions[0].commit()
  state.transitions[0].finish()
  await tick()
  assert.deepEqual(commits, ['page', 'appearance'])
  assert.equal(state.document.documentElement.dataset.uiTransition, undefined)
  state.controller.dispose()
  assert.equal(state.listeners.size, 0)
})

test('hidden and still-loading documents commit without captures or fallback animations', () => {
  for (const property of ['hidden', 'loading']) {
    const state = host()
    if (property === 'hidden') state.document.hidden = true
    else state.document.readyState = 'loading'
    let committed = false
    state.controller.run('appearance', () => { committed = true })
    assert.equal(committed, true)
    assert.equal(state.transitions.length, 0)
    assert.equal(state.animations.length, 0)
    assert.equal(state.document.documentElement.dataset.uiTransition, undefined)
    state.controller.dispose()
  }
})

test('unmount discards pending work, ignores delayed callbacks and supports StrictMode setup again', async () => {
  const state = host()
  const commits = []
  state.controller.run('appearance', () => commits.push('stale'))
  state.controller.dispose()
  assert.equal(state.listeners.size, 0)
  state.transitions[0].commit()
  state.transitions[0].finish()
  state.controller.run('page', () => commits.push('unmounted'))
  await tick()
  assert.deepEqual(commits, [])
  assert.equal(state.document.documentElement.dataset.uiTransition, undefined)
  state.controller.start()
  state.controller.run('page', () => commits.push('mounted again'))
  state.transitions[1].commit()
  state.transitions[1].finish()
  await tick()
  assert.deepEqual(commits, ['mounted again'])
  state.controller.dispose()
})

test('an unavailable native capture cannot prevent a state commit', () => {
  const state = host()
  state.document.startViewTransition = () => { throw new Error('capture unavailable') }
  let committed = false
  state.controller.run('appearance', () => { committed = true })
  assert.equal(committed, true)
  assert.equal(state.animations.length, 0)
  assert.equal(state.document.documentElement.dataset.uiTransition, undefined)
  state.controller.dispose()
})
