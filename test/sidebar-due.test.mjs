import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CLIENT_SOURCE = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8')
const TONE_ATTR = 'data-ez-due-tone'
const STYLE_ATTR = 'data-matrix-todo-sidebar'
const NS = 'matrixTodo'
const PANEL_ID = 'matrix-todo'
const TODAY = '2026-01-15'
const YESTERDAY = '2026-01-14'
const FUTURE = '2026-01-20'

function todo(id, dueDate, done = false) {
  return { id, title: id, important: false, urgent: true, dueDate, done };
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function createClock(iso) {
  let now = new Date(iso).getTime()
  class FakeDate extends Date {
    constructor(...args) {
      if (args.length === 0) super(now)
      else super(...args)
    }
  }
  return {
    DateClass: FakeDate,
    set(nextIso) {
      now = new Date(nextIso).getTime()
    },
  }
}

function createFakeDocument() {
  const listeners = new Map()
  const headChildren = []
  const head = {
    children: headChildren,
    appendChild(node) {
      node.parentNode = head
      headChildren.push(node)
      return node
    },
    removeChild(node) {
      const index = headChildren.indexOf(node)
      if (index >= 0) headChildren.splice(index, 1)
      if (node.parentNode === head) node.parentNode = null
      return node
    },
  }
  const document = {
    baseURI: 'http://localhost/',
    visibilityState: 'visible',
    head,
    createElement(tagName) {
      return {
        tagName: String(tagName).toUpperCase(),
        attrs: {},
        textContent: '',
        parentNode: null,
        setAttribute(name, value) {
          this.attrs[name] = String(value)
        },
        getAttribute(name) {
          return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null
        },
        remove() {
          if (this.parentNode !== null) this.parentNode.removeChild(this)
        },
      }
    },
    querySelectorAll(selector) {
      const match = /^style\[([^\]]+)\]$/.exec(selector)
      if (!match) return []
      return headChildren.filter((node) => node.tagName === 'STYLE' && Object.prototype.hasOwnProperty.call(node.attrs, match[1]))
    },
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(listener)
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener)
    },
    dispatch(type) {
      for (const listener of Array.from(listeners.get(type) ?? [])) listener({ type })
    },
  }
  return document
}

function createReactBag() {
  const effects = []
  return {
    effects,
    reset() {
      effects.length = 0
    },
    react: {
      createElement(type, props, ...children) {
        return { type, props: props ?? {}, children }
      },
      useState(initial) {
        return [typeof initial === 'function' ? initial() : initial, () => {}]
      },
      useRef(initial) {
        return { current: initial }
      },
      useMemo(factory) {
        return factory()
      },
      useCallback(callback) {
        return callback
      },
      useEffect(effect) {
        effects.push(effect)
      },
      useSyncExternalStore(_subscribe, getSnapshot) {
        return getSnapshot()
      },
      Fragment: Symbol.for('react.fragment'),
    },
  }
}

function evaluateClient({ document, fetchImpl, DateClass }) {
  const definitions = []
  const intervals = new Map()
  let nextInterval = 1
  const windowObject = {
    __ModuleLoader__: {
      load(definition) {
        definitions.push(definition)
      },
    },
    setTimeout,
    clearTimeout,
    setInterval(callback, ms) {
      const id = nextInterval
      nextInterval += 1
      intervals.set(id, { callback, ms })
      return id
    },
    clearInterval(id) {
      intervals.delete(id)
    },
    innerWidth: 1440,
    innerHeight: 900,
  }
  const sandbox = {
    window: windowObject,
    document,
    fetch: fetchImpl,
    URL,
    console,
    setTimeout,
    clearTimeout,
    setInterval: windowObject.setInterval,
    clearInterval: windowObject.clearInterval,
    ...(DateClass === undefined ? {} : { Date: DateClass }),
  }
  vm.createContext(sandbox)
  // The host may evaluate the bundle more than once in the same global realm.
  vm.runInContext(CLIENT_SOURCE, sandbox)
  vm.runInContext(CLIENT_SOURCE, sandbox)
  return { definitions, intervals }
}

function createContext() {
  const effectCleanups = []
  const injectCleanups = []
  const registrations = []
  const injections = []
  let registered = null
  const locale = {
    register(namespace, dictionaries) {
      registered = { namespace, dictionaries }
      return () => {
        registered = null
      }
    },
    bind(namespace) {
      return (key) => {
        if (registered !== null && registered.namespace === namespace) {
          const dictionary = registered.dictionaries.en ?? {}
          if (Object.prototype.hasOwnProperty.call(dictionary, key)) return dictionary[key]
        }
        return key
      }
    },
    subscribe() {
      return () => {}
    },
    getSnapshot() {
      return { locale: 'en', revision: 0 }
    },
  }
  const slots = {
    inject(name, factory) {
      injections.push(name)
      const disposer = factory()
      injectCleanups.push(() => {
        if (typeof disposer === 'function') disposer()
      })
      return () => {}
    },
    register(options, component) {
      const entry = { options, component, disposed: false }
      entry.dispose = () => {
        entry.disposed = true
      }
      registrations.push(entry)
      return entry.dispose
    },
  }
  const ctx = {
    locale,
    slots,
    effect(factory, label) {
      const disposer = factory()
      effectCleanups.push({ label, dispose: disposer })
      return () => {
        if (typeof disposer === 'function') disposer()
      }
    },
  }
  return {
    ctx,
    effectCleanups,
    injectCleanups,
    registrations,
    injections,
    getRegistered() {
      return registered
    },
  }
}

function createHarness({ fetchHandler, clock = createClock('2026-01-15T12:00:00') } = {}) {
  const document = createFakeDocument()
  const reactBag = createReactBag()
  const fetchCalls = []
  const fetchImpl = async (url, init = {}) => {
    const method = String(url).split('/').pop()
    const body = init.body ? JSON.parse(init.body) : {}
    fetchCalls.push({ method, body })
    const result = await fetchHandler({ method, body, url: String(url) })
    return {
      ok: true,
      json: async () => ({ ok: true, result: result ?? {} }),
    }
  }
  const client = evaluateClient({ document, fetchImpl, DateClass: clock.DateClass })
  const extraCleanups = []
  let ctxBag = null
  let definitionIndex = 0

  const requireStub = (request) => {
    if (request === 'react') return reactBag.react
    throw new Error('Unexpected client require: ' + request)
  }

  function activate() {
    const definition = client.definitions[Math.min(definitionIndex, client.definitions.length - 1)]
    definitionIndex += 1
    const plugin = definition.factory(requireStub)
    const bag = createContext()
    plugin.apply(bag.ctx)
    ctxBag = bag
    return bag
  }

  function runEffects(effects) {
    for (const effect of effects) {
      const cleanup = effect()
      if (typeof cleanup === 'function') extraCleanups.push(cleanup)
    }
  }

  function findRegistration(name) {
    assert.ok(ctxBag !== null, 'plugin is not active')
    const matches = ctxBag.registrations.filter((entry) => !entry.disposed && entry.options?.name === name)
    assert.equal(matches.length, 1, `expected one active ${name} registration, found ${matches.length}`)
    return matches[0]
  }

  function cleanupCurrent() {
    const bag = ctxBag
    if (bag === null) return
    ctxBag = null
    for (const { dispose } of bag.effectCleanups) {
      if (typeof dispose === 'function') dispose()
    }
    for (const cleanup of bag.injectCleanups) cleanup()
    for (const cleanup of extraCleanups.splice(0)) cleanup()
  }

  activate()

  return {
    client,
    clock,
    document,
    fetchCalls,
    reactBag,
    get ctxBag() {
      return ctxBag
    },
    findRegistration,
    activeRegistrations() {
      return (ctxBag?.registrations ?? []).filter((entry) => !entry.disposed)
    },
    markerElement() {
      reactBag.reset()
      const element = findRegistration('sidebar.panellist.trailing').component({})
      reactBag.reset()
      return element
    },
    mountMarker() {
      reactBag.reset()
      const element = findRegistration('sidebar.panellist.trailing').component({})
      const effects = reactBag.effects.splice(0)
      runEffects(effects)
      return element
    },
    mountPanel() {
      const registration = findRegistration('main')
      const props = registration.options.inject()
      reactBag.reset()
      const tree = registration.component(props)
      const effects = reactBag.effects.splice(0)
      runEffects(effects)
      return tree
    },
    async waitForTone(expected) {
      for (let attempt = 0; attempt < 120; attempt += 1) {
        const element = this.markerElement()
        if (element.props[TONE_ATTR] === expected) return element
        await sleep(5)
      }
      throw new Error('Timed out waiting for sidebar tone ' + expected + '; last props: ' + JSON.stringify(this.markerElement().props))
    },
    reactivate() {
      cleanupCurrent()
      return activate()
    },
    dispose: cleanupCurrent,
  }
}

const RED = [todo('over', YESTERDAY), todo('today', TODAY), todo('future', FUTURE)]

test('client.js evaluates twice in one realm without top-level declarations', () => {
  const harness = createHarness({ fetchHandler: async () => ({ seeded: true, todos: [] }) })
  try {
    assert.equal(harness.client.definitions.length, 2)
    for (const definition of harness.client.definitions) {
      assert.equal(definition.id, 'dsh-matrix-todo')
      assert.equal(typeof definition.factory, 'function')
    }
  } finally {
    harness.dispose()
  }
})

test('apply registers the row, the marker and the panel and injects the reminder CSS', () => {
  const harness = createHarness({ fetchHandler: async () => ({ seeded: true, todos: [] }) })
  try {
    assert.deepEqual(harness.ctxBag.injections, ['sidebar.panellist', 'sidebar.panellist.trailing', 'main'])

    const row = harness.findRegistration('sidebar.panellist')
    assert.equal(row.options.id, PANEL_ID)
    assert.equal(row.options.locale, NS)
    assert.equal(row.options.label(), 'Todo matrix')
    assert.equal(typeof row.component, 'function')

    const marker = harness.findRegistration('sidebar.panellist.trailing')
    assert.equal(marker.options.id, PANEL_ID)
    assert.equal(typeof marker.component, 'function')

    const main = harness.findRegistration('main')
    assert.equal(main.options.key, PANEL_ID)
    assert.equal(main.options.locale, NS)
    assert.equal(typeof main.component, 'function')

    const styles = harness.document.head.children.filter((node) => node.tagName === 'STYLE')
    assert.equal(styles.length, 1, 'exactly one reminder stylesheet should be injected')
    assert.equal(styles[0].getAttribute(STYLE_ATTR), '')
    assert.match(styles[0].textContent, /\.ez-sidebar-due\{display:none\}/)
    assert.match(styles[0].textContent, /button:has\(\[data-ez-due-tone="red"\]\)>span:nth-child\(2\):not\(\[id\]\)\{color:var\(--dsw-alias-state-error-primary\)\}/)
    assert.match(styles[0].textContent, /button:has\(\[data-ez-due-tone="yellow"\]\)>span:nth-child\(2\):not\(\[id\]\)\{color:var\(--dsw-alias-state-warn-primary\)\}/)

    const registered = harness.ctxBag.getRegistered()
    assert.equal(registered.namespace, NS)
    assert.deepEqual(Object.keys(registered.dictionaries.en).sort(), Object.keys(registered.dictionaries.zh).sort())
  } finally {
    harness.dispose()
  }
})

test('a red marker wins when any open to-do is overdue and ignores completed rows', async () => {
  const list = [
    todo('over', YESTERDAY),
    todo('today', TODAY),
    todo('future', FUTURE),
    todo('done-over', '2026-01-10', true),
    todo('done-today', TODAY, true),
  ]
  const harness = createHarness({ fetchHandler: async () => ({ seeded: true, todos: list }) })
  try {
    harness.mountMarker()
    const element = await harness.waitForTone('red')
    assert.equal(element.props[TONE_ATTR], 'red')
    assert.equal(element.props['data-ez-due-overdue'], '1')
    assert.equal(element.props['data-ez-due-today'], '1')
  } finally {
    harness.dispose()
  }
})

test('a yellow marker shows for today-only due items; no tone when nothing is due', async (t) => {
  await t.test('today plus completed overdue rows', async () => {
    const list = [todo('today', TODAY), todo('future', FUTURE), todo('done-over', YESTERDAY, true)]
    const harness = createHarness({ fetchHandler: async () => ({ seeded: true, todos: list }) })
    try {
      harness.mountMarker()
      const element = await harness.waitForTone('yellow')
      assert.equal(element.props[TONE_ATTR], 'yellow')
      assert.equal(element.props['data-ez-due-overdue'], '0')
      assert.equal(element.props['data-ez-due-today'], '1')
    } finally {
      harness.dispose()
    }
  })

  await t.test('future and completed rows only', async () => {
    const list = [todo('future', FUTURE), todo('done-over', YESTERDAY, true), todo('done-today', TODAY, true)]
    const harness = createHarness({ fetchHandler: async () => ({ seeded: true, todos: list }) })
    try {
      harness.mountMarker()
      for (let attempt = 0; attempt < 80 && harness.fetchCalls.length === 0; attempt += 1) await sleep(5)
      assert.equal(harness.fetchCalls.length, 1)
      await sleep(15)
      const element = harness.markerElement()
      assert.equal(element.props[TONE_ATTR], undefined)
      assert.equal(element.props['data-ez-due-overdue'], '0')
      assert.equal(element.props['data-ez-due-today'], '0')
    } finally {
      harness.dispose()
    }
  })
})

test('panel list loads update the sidebar marker immediately', async () => {
  let serverTodos = [todo('today', TODAY)]
  const harness = createHarness({ fetchHandler: async () => ({ seeded: true, todos: serverTodos }) })
  try {
    harness.mountMarker()
    await harness.waitForTone('yellow')
    assert.equal(harness.fetchCalls.length, 1)

    // An open panel now reads an overdue + today list. The marker must follow
    // the panel's list, not wait for its own 30-second poll.
    serverTodos = [todo('over', YESTERDAY), todo('today', TODAY)]
    harness.mountPanel()
    const element = await harness.waitForTone('red')
    assert.equal(element.props['data-ez-due-overdue'], '1')
    assert.equal(element.props['data-ez-due-today'], '1')
    assert.deepEqual(harness.fetchCalls.map((call) => call.method), ['list', 'list'])
  } finally {
    harness.dispose()
  }
})

test('a slow sidebar refresh cannot overwrite a newer list', async () => {
  const slow = deferred()
  const fast = deferred()
  let calls = 0
  const harness = createHarness({
    fetchHandler: () => {
      calls += 1
      return calls === 1 ? slow.promise : fast.promise
    },
  })
  try {
    harness.mountMarker()
    for (let attempt = 0; attempt < 80 && harness.fetchCalls.length < 1; attempt += 1) await sleep(5)
    assert.equal(harness.fetchCalls.length, 1)

    harness.document.dispatch('visibilitychange')
    for (let attempt = 0; attempt < 80 && harness.fetchCalls.length < 2; attempt += 1) await sleep(5)
    assert.equal(harness.fetchCalls.length, 2)

    fast.resolve({ seeded: true, todos: [todo('today', TODAY)] })
    await harness.waitForTone('yellow')

    slow.resolve({ seeded: true, todos: [todo('over', YESTERDAY)] })
    await sleep(20)
    const element = harness.markerElement()
    assert.equal(element.props[TONE_ATTR], 'yellow')
    assert.equal(element.props['data-ez-due-overdue'], '0')
    assert.equal(element.props['data-ez-due-today'], '1')
  } finally {
    harness.dispose()
  }
})

test('midnight crosses the cached list from today to overdue without another fetch', async () => {
  const clock = createClock('2026-01-15T12:00:00')
  const harness = createHarness({
    clock,
    fetchHandler: async () => ({ seeded: true, todos: [todo('today', TODAY)] }),
  })
  try {
    harness.mountMarker()
    await harness.waitForTone('yellow')
    assert.equal(harness.fetchCalls.length, 1)
    assert.equal(harness.client.intervals.size, 1)
    const [{ callback, ms }] = Array.from(harness.client.intervals.values())
    assert.equal(ms, 30 * 1000)

    clock.set('2026-01-16T00:00:05')
    callback()
    const element = harness.markerElement()
    assert.equal(element.props[TONE_ATTR], 'red')
    assert.equal(element.props['data-ez-due-overdue'], '1')
    assert.equal(element.props['data-ez-due-today'], '0')
    assert.equal(harness.fetchCalls.length, 1, 'rolling over must reuse the cached list')
  } finally {
    harness.dispose()
  }
})

test('closing the plugin removes its stylesheet and re-activating registers everything again', async () => {
  const harness = createHarness({ fetchHandler: async () => ({ seeded: true, todos: [todo('today', TODAY)] }) })
  try {
    harness.mountMarker()
    await harness.waitForTone('yellow')
    assert.equal(harness.client.intervals.size, 1)

    harness.dispose()
    assert.equal(harness.document.head.children.filter((node) => node.tagName === 'STYLE').length, 0)
    assert.equal(harness.client.intervals.size, 0)
    assert.equal(harness.activeRegistrations().length, 0)

    harness.reactivate()
    assert.deepEqual(
      harness.activeRegistrations().map((entry) => entry.options.name).sort(),
      ['main', 'sidebar.panellist', 'sidebar.panellist.trailing'],
    )
    assert.equal(harness.document.head.children.filter((node) => node.tagName === 'STYLE').length, 1)

    harness.mountMarker()
    await harness.waitForTone('yellow')
    assert.equal(harness.client.intervals.size, 1)
  } finally {
    harness.dispose()
  }
})

