import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { mountMapDrop } from '../engine/index.js'
import { mockGameDom } from '../test-support/game-dom.js'

const rectangle = (left, top, right, bottom) => [
  [left, top], [right, top], [right, bottom], [left, bottom], [left, top],
]

function practicePack({ capital = false, capitals, landmarks = {}, inset } = {}) {
  return {
    manifest: {
      title: 'Engine Practice',
      landmarks: Object.keys(landmarks),
      layout: { coordinateSpace: 'board' },
      inset,
    },
    boundaries: {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        id: 'practice',
        properties: {
          name: 'Practice Place',
          ...(capital && { capital: { name: 'Practice Capital', coordinates: [460, 300] } }),
          ...(capitals && { capitals }),
        },
        geometry: { type: 'Polygon', coordinates: [rectangle(350, 220, 570, 420)] },
      }],
    },
    landmarks,
  }
}

function piecePosition(game, selector = '#piece') {
  const transform = game.element(selector).getAttribute('transform')
  return transform.slice('translate('.length, -1).split(' ').map(Number)
}

function fallTo(game, y, selector = '#piece') {
  for (let frame = 0; frame < 420; frame += 1) {
    if (piecePosition(game, selector)[1] >= y) return
    game.advance(20)
  }
  assert.fail(`The piece never reached y=${y}`)
}

function startPractice(game, options) {
  mountMapDrop(game.root, [practicePack(options)])
  game.element('#open-level-select').click()
  game.element('#level-list').children[0].click()
  game.element('#start').click()
}

const text = (game, selector) => game.element(selector).textContent
const place = game => game.keydown(' ')

test('plays shapes, names, capitals, and point, river and lake landmarks to completion', context => {
  const game = mockGameDom(context)
  startPractice(game, {
    capital: true,
    landmarks: {
      peak: { name: 'Peak', kind: 'mountain', coordinates: [460, 300] },
      river: { name: 'River', course: [[400, 300], [520, 300]] },
      lake: { name: 'Lake', polygons: [[rectangle(445, 285, 475, 315)]] },
    },
  })
  assert.equal(text(game, '#activity'), 'Drop the shapes in')
  fallTo(game, 250)
  game.keydown(' ')
  assert.equal(text(game, '#activity'), 'Place the names')
  fallTo(game, 280, '#name-piece')
  place(game)
  assert.equal(text(game, '#activity'), 'Place the capitals')
  const [capitalMarker] = game.element('#capitals').children
  assert.equal(capitalMarker.classList.has('placed'), false)
  assert.equal(text(game, '#score'), '100')
  fallTo(game, 285, '#name-piece')
  place(game)
  assert.equal(text(game, '#score'), '126')
  assert.equal(capitalMarker.classList.has('placed'), true)
  assert.equal(text(game, '#activity'), 'Place the landmarks')
  for (let target = 0; target < 3; target += 1) {
    fallTo(game, 300, '#name-piece')
    place(game)
  }
  assert.equal(text(game, '#count'), '3 / 3')
  assert.equal(text(game, '#activity'), 'Level complete')
  assert.equal(text(game, '#miss-count'), '0')
  assert.equal(game.element('#labels').children.length, 5)
  assert.ok(game.element('#landmarks').children.every(marker => marker.classList.has('placed')))
  game.element('#start').click()
  assert.equal(capitalMarker.classList.has('placed'), false)
})

test('counts misses, leaves fall-through free, freezes the final score, and resets on replay', context => {
  const game = mockGameDom(context)
  startPractice(game)
  game.advance(1000)
  game.keydown(' ', { repeat: true })
  assert.equal(text(game, '#miss-count'), '0')
  game.keydown(' ')
  const popup = game.element('#score-popup')
  assert.equal(text(game, '#score'), '-10')
  assert.equal(text(game, '#miss-count'), '1')
  assert.equal(popup.querySelector('text').textContent, '?10')
  assert.ok(popup.classList.has('score-loss'))
  place(game)
  assert.equal(text(game, '#score'), '-20')
  assert.ok(popup.animations[0].canceled)

  game.advance(7200)
  assert.equal(text(game, '#miss-count'), '2')
  fallTo(game, 397)
  place(game)
  assert.equal(text(game, '#score'), '5')
  assert.equal(popup.querySelector('text').textContent, '+25')
  assert.equal(popup.classList.has('score-loss'), false)
  fallTo(game, 280, '#name-piece')
  place(game)
  assert.equal(text(game, '#activity'), 'Level complete')
  assert.equal(text(game, '#score'), '55')
  assert.deepEqual([...game.storage.values()], ['55'])
  game.advance(4000)
  assert.equal(text(game, '#score'), '55')
  game.element('#start').click()
  assert.equal(text(game, '#score'), '0')
  assert.equal(text(game, '#miss-count'), '0')
  assert.equal(game.element('#labels').children.length, 0)
})

test('a shape and a marker wrap to the top at their current horizontal position', context => {
  const game = mockGameDom(context)
  startPractice(game)

  function checkWrap(selector, direction, spawnY) {
    const [spawnX] = piecePosition(game, selector)
    game.keydown(direction)
    game.advance(600)
    game.keyup(direction)
    const [steeredX] = piecePosition(game, selector)
    assert.notEqual(steeredX, spawnX)
    fallTo(game, 715, selector)
    for (let frame = 0; frame < 10 && piecePosition(game, selector)[1] >= 715; frame += 1) {
      game.advance(20)
    }
    assert.deepEqual(piecePosition(game, selector), [steeredX, spawnY])
  }

  checkWrap('#piece', 'ArrowRight', 24)
  game.element('#start').click()
  fallTo(game, 250)
  place(game)
  checkWrap('#name-piece', 'ArrowLeft', 62)
  assert.equal(text(game, '#score'), '50')
  assert.equal(text(game, '#miss-count'), '0')
})

test('held steering accelerates and board gestures steer, speed up, and place', context => {
  const game = mockGameDom(context)
  startPractice(game)
  const startX = piecePosition(game)[0]
  game.keydown('ArrowRight')
  game.advance(20)
  const firstNudge = piecePosition(game)[0] - startX
  game.advance(280)
  const beforeFastNudge = piecePosition(game)[0]
  game.advance(20)
  assert.ok(piecePosition(game)[0] - beforeFastNudge > 2 * firstNudge)
  game.keyup('ArrowRight')
  game.keydown('ArrowLeft')
  const beforeReversal = piecePosition(game)[0]
  game.advance(20)
  assert.ok(Math.abs(beforeReversal - piecePosition(game)[0] - firstNudge) < 0.001)
  game.blur()

  const board = game.element('#board')
  const touch = (type, clientX, clientY) => board.emit(type, { pointerType: 'touch', pointerId: 4, clientX, clientY })
  const beforeSwipe = piecePosition(game)[0]
  touch('pointerdown', 100, 100)
  assert.equal(board.capturedPointer, 4)
  touch('pointermove', 135, 102)
  touch('pointerup', 135, 102)
  game.advance(20)
  assert.equal(piecePosition(game)[0], beforeSwipe + 35)
  assert.equal(text(game, '#miss-count'), '0')

  touch('pointerdown', 100, 100)
  touch('pointermove', 103, 135)
  game.advance(300)
  const beforeFastFall = piecePosition(game)
  game.advance(20)
  const afterFastFall = piecePosition(game)
  assert.equal(afterFastFall[0], beforeFastFall[0])
  assert.ok(afterFastFall[1] - beforeFastFall[1] > 5)
  touch('pointercancel', 103, 135)
  game.advance(20)
  assert.ok(Math.abs(piecePosition(game)[1] - afterFastFall[1] - 86 * 0.02) < 0.001)
  assert.equal(text(game, '#miss-count'), '0')
  fallTo(game, 250)
  touch('pointerdown', 100, 100)
  touch('pointerup', 102, 101)
  assert.equal(text(game, '#activity'), 'Place the names')

  game.resize(368, 480)
  game.element('#start').click()
  assert.equal(board.getAttribute('viewBox'), '0 -480 920 1200')
  assert.equal(piecePosition(game)[1], -456)
})

test('touch rounds start and advance only in landscape', context => {
  const game = mockGameDom(context)
  game.setPortraitTouch(true)
  startPractice(game)
  assert.equal(text(game, '#activity'), 'Ready')
  game.setPortraitTouch(false)
  game.element('#start').click()
  const position = piecePosition(game)
  game.setPortraitTouch(true)
  game.advance(1000)
  place(game)
  assert.deepEqual(piecePosition(game), position)
  assert.equal(text(game, '#miss-count'), '0')
  game.setPortraitTouch(false)
  game.advance(20)
  assert.ok(piecePosition(game)[1] > position[1])
})

test('Settings defaults to speed 3, saves preferences, and applies speed 5 to base falling', context => {
  const game = mockGameDom(context)
  mountMapDrop(game.root, [practicePack({ capital: true })])
  game.element('#open-settings').click()
  assert.equal(game.element('#main-menu').hidden, true)
  assert.equal(game.element('#settings-menu').hidden, false)
  assert.equal(game.element('#drop-speed').value, '3')
  assert.equal(game.element('#expert-mode').checked, false)
  assert.equal(game.element('#retro-mode').checked, false)

  game.element('#drop-speed').value = '5'
  game.element('#drop-speed').emit('input')
  game.element('#expert-mode').checked = true
  game.element('#expert-mode').emit('change')
  game.element('#retro-mode').checked = true
  game.element('#retro-mode').emit('change')
  assert.ok(game.root.classList.has('retro-mode'))
  assert.equal(text(game, '#drop-speed-value'), '5')
  assert.deepEqual(JSON.parse(game.storage.get('map-drop:settings')), {
    dropSpeed: 5, expertMode: true, retroMode: true,
  })

  game.element('#settings-back').click()
  assert.equal(game.focusTracker.activeElement, game.element('#open-settings'))
  game.element('#open-level-select').click()
  game.element('#level-list').children[0].click()
  game.element('#start').click()
  const spawnY = piecePosition(game)[1]
  game.advance(1000)
  assert.ok(Math.abs(piecePosition(game)[1] - spawnY - 133) < 0.001)
  fallTo(game, 250)
  place(game)
  assert.equal(text(game, '#activity'), 'Type the name')
})

test('Settings restores saved choices on load', context => {
  const preferences = { dropSpeed: 1, expertMode: true, retroMode: true }
  const game = mockGameDom(context, { storage: new Map([['map-drop:settings', JSON.stringify(preferences)]]) })
  mountMapDrop(game.root, [practicePack()])
  game.element('#open-settings').click()
  assert.equal(game.element('#drop-speed').value, '1')
  assert.equal(game.element('#expert-mode').checked, true)
  assert.equal(game.element('#retro-mode').checked, true)
  assert.ok(game.root.classList.has('retro-mode'))
  game.element('#retro-mode').checked = false
  game.element('#retro-mode').emit('change')
  assert.equal(game.root.classList.has('retro-mode'), false)
  assert.equal(JSON.parse(game.storage.get('map-drop:settings')).retroMode, false)
})

function submitAnswer(game, value) {
  game.element('#expert-response').value = value
  game.element('#expert-answer').emit('submit', { preventDefault() {} })
}

test('Expert Mode asks for a typed place and capital, then moves directly to landmarks', context => {
  const game = mockGameDom(context, { storage: new Map([['map-drop:settings', '{"expertMode":true}']]) })
  startPractice(game, { capital: true, landmarks: { peak: { name: 'Peak', coordinates: [460, 300] } } })
  fallTo(game, 250)
  place(game)
  assert.equal(game.element('#expert-answer').hidden, false)
  assert.equal(game.focusTracker.activeElement, game.element('#expert-response'))
  assert.equal(game.element('#piece').getAttribute('d'), null)

  submitAnswer(game, 'Wrong place')
  assert.equal(text(game, '#expert-answer-feedback'), 'Try again.')
  assert.equal(text(game, '#miss-count'), '0')
  game.advance(1000)
  assert.equal(text(game, '#score'), '50')
  place(game)
  assert.equal(text(game, '#activity'), 'Type the name')

  submitAnswer(game, '  PRACTICE   PLACE ')
  assert.equal(text(game, '#expert-question'), 'What is the capital of Practice Place?')
  assert.equal(game.element('#labels').children.length, 1)
  submitAnswer(game, 'Practice Capital')
  assert.equal(text(game, '#score'), '150')
  assert.equal(game.element('#capitals').children[0].classList.has('placed'), true)
  assert.equal(game.element('#expert-answer').hidden, true)
  assert.equal(text(game, '#activity'), 'Place the landmarks')
  fallTo(game, 300, '#name-piece')
  place(game)
  assert.equal(text(game, '#activity'), 'Level complete')
  assert.equal(game.element('#labels').children.length, 3)
})

test('Expert Mode finishes a level that has boundaries and no capitals', context => {
  const game = mockGameDom(context, { storage: new Map([['map-drop:settings', '{"expertMode":true}']]) })
  startPractice(game)
  fallTo(game, 250)
  place(game)
  submitAnswer(game, 'Practice Place')
  assert.equal(game.element('#expert-answer').hidden, true)
  assert.equal(text(game, '#activity'), 'Level complete')
  game.element('#start').click()
  assert.equal(text(game, '#activity'), 'Drop the shapes in')
  assert.equal(game.element('#labels').children.length, 0)
})

const twoCapitals = [
  { name: 'Sucre', coordinates: [460, 275] },
  { name: 'La Paz', coordinates: [460, 345] },
]

test('a two-capital place has two separate targets in its capital phase', context => {
  const game = mockGameDom(context)
  startPractice(game, { capitals: twoCapitals })
  fallTo(game, 250)
  place(game)
  fallTo(game, 280, '#name-piece')
  place(game)
  assert.equal(text(game, '#count'), '0 / 2')
  assert.equal(game.element('#capitals').children.length, 2)
  for (let drop = 0; drop < twoCapitals.length; drop += 1) {
    const fallingName = game.element('#name-piece').querySelector('text').textContent
    const target = twoCapitals.find(capital => capital.name === fallingName)
    fallTo(game, target.coordinates[1], '#name-piece')
    place(game)
  }
  assert.equal(text(game, '#activity'), 'Level complete')
  assert.equal(text(game, '#miss-count'), '0')
})

test('Expert Mode accepts both capitals in either order and rejects a repeat', context => {
  const game = mockGameDom(context, { storage: new Map([['map-drop:settings', '{"expertMode":true}']]) })
  startPractice(game, { capitals: twoCapitals })
  fallTo(game, 250)
  place(game)
  submitAnswer(game, 'Practice Place')
  assert.match(text(game, '#expert-question'), /1 of 2/)
  submitAnswer(game, 'La Paz')
  assert.match(text(game, '#expert-question'), /2 of 2/)
  submitAnswer(game, 'La Paz')
  assert.equal(text(game, '#expert-answer-feedback'), 'Try again.')
  submitAnswer(game, 'Sucre')
  assert.equal(text(game, '#activity'), 'Level complete')
  assert.deepEqual(game.element('#labels').children.map(label => label.textContent), ['Practice Place', 'La Paz', 'Sucre'])
})

test('remount and teardown stop old input, animation frames and resize callbacks', context => {
  const game = mockGameDom(context)
  const firstUnmount = mountMapDrop(game.root, [practicePack()])
  const oldMenuButton = game.element('#open-level-select')
  const oldGameView = game.element('#level')
  const secondUnmount = mountMapDrop(game.root, [practicePack()])
  firstUnmount()
  assert.ok(game.animationScheduled && game.watchingResize && game.keyboardListenerAttached)
  oldMenuButton.click()
  assert.equal(oldGameView.hidden, true)
  game.element('#open-level-select').click()
  game.element('#level-list').children[0].click()
  game.element('#start').click()
  const pieceBeforeUnmount = piecePosition(game)
  secondUnmount()
  secondUnmount()
  assert.equal(game.animationScheduled, false)
  assert.equal(game.watchingResize, false)
  assert.equal(game.keyboardListenerAttached, false)
  assert.equal(game.root.classList.has('map-drop'), false)
  game.keydown(' ')
  game.advance(2000)
  assert.deepEqual(piecePosition(game), pieceBeforeUnmount)
  assert.equal(text(game, '#miss-count'), '0')
})

test('preview shortcut expires, stays unscored, and replay restores the score panel', context => {
  const game = mockGameDom(context)
  startPractice(game)
  game.keydown('z')
  game.advance(1100)
  game.keydown('a')
  game.keydown('k')
  assert.equal(text(game, '#activity'), 'Drop the shapes in')
  for (const key of ['z', 'a', 'k']) game.keydown(key)
  assert.equal(text(game, '#activity'), 'Board preview')
  assert.equal(game.element('#round-score').hidden, true)
  assert.equal(game.storage.size, 0)
  game.element('#start').click()
  assert.equal(game.element('#round-score').hidden, false)
  assert.equal(text(game, '#activity'), 'Drop the shapes in')
})

test('keeps the higher score and stores a new best separately from legacy times', context => {
  const levelKey = JSON.stringify(['', 'Engine Practice'])
  const oldTimeKey = 'map-drop:best:' + levelKey
  const storageKey = 'map-drop:best-score:' + levelKey
  const storage = new Map([[oldTimeKey, '2'], [storageKey, '95']])
  const game = mockGameDom(context, { storage })
  startPractice(game)
  place(game)
  fallTo(game, 250)
  place(game)
  fallTo(game, 280, '#name-piece')
  place(game)
  assert.equal(text(game, '#activity'), 'Level complete')
  assert.equal(storage.get(storageKey), '95')
  game.element('#back').click()
  const card = game.element('#level-list').children[0]
  assert.equal(card.children[1].children[1].children[1].textContent, 'Best 95 pts')
  card.click()
  game.element('#start').click()
  fallTo(game, 250)
  place(game)
  fallTo(game, 280, '#name-piece')
  place(game)
  assert.equal(storage.get(storageKey), '100')
  assert.equal(storage.get(oldTimeKey), '2')
  assert.equal(card.children[1].children[1].children[1].textContent, 'Best 100 pts')
})

const readUnitedStates = filename => JSON.parse(readFileSync(
  new URL(`../levels/united-states/${filename}`, import.meta.url),
  'utf8',
))

function tripPracticePacks() {
  return ['First Region', 'Second Region', 'Debug'].map((title, index) => {
    const pack = practicePack()
    return {
      ...pack,
      folder: './practice-' + index,
      manifest: { ...pack.manifest, title, ...(title === 'Debug' && { menuStyle: 'compact' }) },
    }
  })
}

function finishPractice(game) {
  game.element('#start').click()
  fallTo(game, 250)
  place(game)
  fallTo(game, 280, '#name-piece')
  place(game)
}

test('Road Trip colors completed regions, unlocks them in order, and returns to the map', context => {
  const game = mockGameDom(context)
  mountMapDrop(game.root, tripPracticePacks())
  game.element('#open-road-trip').click()
  const [first, second] = game.element('#level-list').children
  assert.equal(game.element('#main-menu').hidden, true)
  assert.equal(game.element('#practice-levels').hidden, true)
  assert.match(text(game, '#road-trip-progress'), /0 of 2.*First Region/)
  assert.ok(first.classList.has('trip-uncolored') && first.classList.has('trip-next'))
  assert.equal(second.disabled, true)
  second.click()
  assert.equal(game.element('#level-menu').hidden, false)

  first.click()
  for (const key of ['z', 'a', 'k']) game.keydown(key)
  assert.equal(game.storage.has('map-drop:road-trip'), false)
  game.advance(1800)
  assert.equal(game.element('#level').hidden, false)
  finishPractice(game)
  assert.equal(text(game, '#activity'), 'Level complete')
  game.advance(1600)
  assert.equal(game.element('#level-menu').hidden, false)
  assert.match(text(game, '#road-trip-progress'), /1 of 2.*Second Region/)
  assert.equal(first.classList.has('trip-uncolored'), false)
  assert.ok(second.classList.has('trip-next') && !second.disabled)
  assert.equal(game.focusTracker.activeElement, second)

  second.click()
  finishPractice(game)
  game.advance(1600)
  assert.match(text(game, '#road-trip-progress'), /Road Trip complete.*2 of 2/)
  assert.ok([first, second].every(button => !button.classList.has('trip-uncolored')))
  assert.equal(JSON.parse(game.storage.get('map-drop:road-trip')).length, 2)
})

test('saved trip progress resumes and standalone play stays separate', context => {
  const firstRegionKey = JSON.stringify(['./practice-0', 'First Region'])
  const progress = JSON.stringify([firstRegionKey])
  const storage = new Map([['map-drop:road-trip', progress]])
  const game = mockGameDom(context, { storage })
  mountMapDrop(game.root, tripPracticePacks())
  assert.equal(text(game, '#road-trip-button-title'), 'Continue Road Trip')
  game.element('#open-level-select').click()
  const [first, second] = game.element('#level-list').children
  assert.ok([first, second].every(button => !button.disabled && !button.classList.has('trip-uncolored')))
  assert.equal(game.element('#practice-levels').hidden, false)
  second.click()
  finishPractice(game)
  game.advance(1600)
  assert.equal(game.element('#level').hidden, false)
  assert.equal(storage.get('map-drop:road-trip'), progress)
  game.element('#back').click()
  game.element('#back-to-main-menu').click()
  game.element('#open-road-trip').click()
  assert.match(text(game, '#road-trip-progress'), /1 of 2.*Second Region/)
  assert.equal(first.classList.has('trip-uncolored'), false)
  assert.ok(second.classList.has('trip-next'))
})

test('atlas labels paint above all region paths and atlas clicks open a playable board', context => {
  const game = mockGameDom(context, { width: 1360 })
  mountMapDrop(game.root, [{
    manifest: readUnitedStates('level.json'),
    boundaries: readUnitedStates('boundaries.geojson'),
    landmarks: readUnitedStates('landmarks.json'),
  }])
  game.element('#open-level-select').click()
  const [atlas] = game.element('#level-list').siblings
  const [atlasMap, sidebar] = atlas.children
  const [regionPaths, regionLabels] = atlasMap.children.slice(-2)
  assert.equal(regionPaths.children.length, 5)
  assert.equal(regionLabels.children.length, 5)
  assert.ok(regionLabels.classList.has('atlas-region-labels'))
  assert.ok(regionLabels.children.some(label => label.textContent === 'Southeast'))
  assert.ok(regionPaths.children.every(region => region.children.every(path => path.tagName === 'path')))

  const [northwestButton] = sidebar.children[1].children
  regionPaths.children[0].click()
  assert.match(text(game, '#round-title'), /Pacific Northwest/)
  assert.equal(game.element('#board').getAttribute('viewBox'), '-220 0 1360 720')
  assert.equal(game.element('#inset').children[0].getAttribute('x'), '-180')
  for (const key of ['z', 'a', 'k']) game.keydown(key)
  const alaskaLabel = game.element('#labels').children.find(label => label.textContent === 'AK')
  assert.ok(Number(alaskaLabel.getAttribute('x')) < 0)
  game.resize(920, 720)
  assert.equal(game.element('#board').getAttribute('viewBox'), '0 0 920 720')
  assert.ok(Number(alaskaLabel.getAttribute('x')) > 0)
  assert.equal(text(game, '#activity'), 'Board preview')
  game.element('#back').click()
  assert.equal(game.focusTracker.activeElement, northwestButton)
})
