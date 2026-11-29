class TestElement {
  children = []
  siblings = []
  attributes = new Map()
  listeners = new Map()
  selectors = new Map()
  animations = []
  style = {
    setProperty(name, value) { this[name] = value },
    removeProperty(name) { delete this[name] },
  }
  classList = Object.assign(new Set(), {
    remove(name) { this.delete(name) },
    toggle(name, enabled) { enabled ? this.add(name) : this.delete(name) },
  })

  constructor(tagName = '', focusTracker = {}) {
    this.tagName = tagName
    this.focusTracker = focusTracker
  }

  querySelector(selector) {
    if (!this.selectors.has(selector)) {
      this.selectors.set(selector, new TestElement('', this.focusTracker))
    }
    return this.selectors.get(selector)
  }

  setAttribute(name, value) { this.attributes.set(name, String(value)) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  removeAttribute(name) { this.attributes.delete(name) }
  addEventListener(name, listener, { signal } = {}) {
    this.listeners.set(name, listener)
    signal?.addEventListener('abort', () => {
      if (this.listeners.get(name) === listener) this.listeners.delete(name)
    }, { once: true })
  }
  emit(name, event = {}) { this.listeners.get(name)?.(event) }
  click() { this.emit('click') }
  focus() { this.focusTracker.activeElement = this; this.emit('focus') }
  blur() { this.focusTracker.activeElement = null; this.emit('blur') }
  closest(selector) { return selector === this.tagName ? this : null }
  setPointerCapture(pointerId) { this.capturedPointer = pointerId }
  append(...children) { this.children.push(...children) }
  prepend(...children) { this.children.unshift(...children) }
  replaceChildren(...children) { this.children = children }
  before(sibling) { this.siblings.push(sibling) }
  contains(child) { return this.children.includes(child) }
  cloneNode(deep) {
    const clone = new TestElement(this.tagName, this.focusTracker)
    for (const name of this.classList) clone.classList.add(name)
    clone.attributes = new Map(this.attributes)
    if (deep) clone.children = this.children.map(child => child.cloneNode(true))
    return clone
  }
  getComputedTextLength() { return this.textContent.length * 8 }
  getBBox() {
    return {
      x: Number(this.getAttribute('x')),
      y: Number(this.getAttribute('y')) - 12,
      width: this.getComputedTextLength(),
      height: 16,
    }
  }
  animate(keyframes) {
    const animation = { keyframes, cancel() { this.canceled = true } }
    this.animations.push(animation)
    return animation
  }
}

export function mockGameDom(context, { storage = new Map(), width = 920, height = 720 } = {}) {
  let currentTime = 0
  let nextFrame
  let frameId = 0
  let onResize
  let viewport = { width, height }
  const focusTracker = {}
  const createElement = tag => new TestElement(tag, focusTracker)
  const root = createElement('main')
  const element = selector => root.querySelector(selector)
  const browser = createElement('window')
  const touchButtons = Object.fromEntries(['ArrowLeft', 'ArrowRight', 'ArrowDown'].map(key => {
    const button = createElement('button')
    button.dataset = { steer: key }
    return [key, button]
  }))
  root.querySelectorAll = () => Object.values(touchButtons)
  Object.defineProperty(root, 'innerHTML', {
    set() {
      root.selectors.clear()
      element('#level').hidden = true
      element('#practice-levels').hidden = true
      element('#board').getBoundingClientRect = () => viewport
    },
  })
  browser.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  }
  browser.matchMedia = () => ({ matches: false })

  const globals = {
    window: browser,
    document: { createElement, createElementNS: (_, tag) => createElement(tag) },
    ResizeObserver: class {
      constructor(callback) { onResize = callback }
      observe() {}
      disconnect() { onResize = undefined }
    },
    requestAnimationFrame: callback => { nextFrame = callback; return ++frameId },
    cancelAnimationFrame: canceledId => { if (canceledId === frameId) nextFrame = undefined },
  }
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value, writable: true, configurable: true })
    context.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous)
      else delete globalThis[name]
    })
  }
  context.mock.method(performance, 'now', () => currentTime)

  return {
    root, element, storage, touchButtons, focusTracker,
    keydown: (key, options = {}) => browser.emit('keydown', {
      key, code: key === ' ' ? 'Space' : key, timeStamp: currentTime,
      target: root, preventDefault() {}, ...options,
    }),
    keyup: key => browser.emit('keyup', { key }),
    blur: () => browser.emit('blur'),
    get animationScheduled() { return Boolean(nextFrame) },
    get watchingResize() { return Boolean(onResize) },
    get keyboardListenerAttached() { return browser.listeners.has('keydown') },
    advance(ms) {
      const endTime = currentTime + ms
      while (currentTime < endTime) {
        currentTime = Math.min(endTime, currentTime + 20)
        nextFrame?.(currentTime)
      }
    },
    resize(width, height) {
      viewport = { width, height }
      onResize?.()
    },
  }
}
