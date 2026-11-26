import polygonClipping from 'polygon-clipping'
import boundaries from './boundaries.json'
import rivers from './rivers.json'
import './style.css'

const sections = [{ title: 'Pacific Northwest', states: [
  { name: 'Oregon', color: '#f3b66c', label: [331, 525], spawn: 515, capital: { name: 'Salem', coordinates: [-123.0230068, 44.9238996] } },
  { name: 'Washington', color: '#8ee0bc', label: [332, 282], spawn: 530, capital: { name: 'Olympia', coordinates: [-122.8950005, 47.0406042] } },
  { name: 'Idaho', color: '#aebaff', label: [675, 549], spawn: 440, capital: { name: 'Boise', coordinates: [-116.2298173, 43.5993346] } },
], landmarks: [
  { name: 'Columbia River', kind: 'river', spawn: 435, label: [373, 207] },
  { name: 'Snake River', kind: 'river', spawn: 400, label: [661, 642] },
  { name: 'Crater Lake', kind: 'lake', coordinates: [-122.08919, 42.97568], spawn: 430 },
  { name: 'Mount Rainier', kind: 'mountain', coordinates: [-121.76, 46.85306], spawn: 470 },
] }]

const width = 920
const height = 720
const pieceScale = 0.23
const capitalRadius = 12
const capitalDropTolerance = 6
const svg = 'http://www.w3.org/2000/svg'
const map = document.querySelector('#map')
const capitals = document.querySelector('#capitals')
const landmarks = document.querySelector('#landmarks')
const labels = document.querySelector('#labels')
const silhouette = document.querySelector('#piece')
const feedback = document.querySelector('#feedback')
const start = document.querySelector('#start')
const count = document.querySelector('#count')
const activity = document.querySelector('#activity')
const roundTitle = document.querySelector('#round-title')
const namePiece = document.querySelector('#name-piece')
const nameText = namePiece.querySelector('text')
const progressBar = document.querySelector('.segments')
const pressed = new Set()

let index = 0
let sectionIndex = 0
let order = []
let phase = 'ready'
let x = 0
let y = 0
let lastFrame = 0

function pathData(polygons) {
  return polygons.flat().map(ring => `M${ring.join('L')}Z`).join('')
}

const starRing = Array.from({ length: 10 }, (_, point) => {
  const angle = point * Math.PI / 5 - Math.PI / 2
  const radius = point % 2 === 0 ? 21 : 9
  return [Math.cos(angle) * radius, Math.sin(angle) * radius]
})
starRing.push(starRing[0])
const star = [[starRing]]
namePiece.querySelector('path').setAttribute('d', pathData(star))

function projectLocation([longitude, latitude]) {
  // Fit the board coordinates to Idaho's straight meridian and parallel borders.
  return [500.72 + (longitude + 117.026) * 49.02, 658.7 - (latitude - 42) * 70.03]
}

function capitalMarker() {
  const marker = document.createElementNS(svg, 'g')
  marker.classList.add('capital-marker')
  const circle = document.createElementNS(svg, 'circle')
  circle.setAttribute('r', capitalRadius)
  const symbol = document.createElementNS(svg, 'path')
  symbol.setAttribute('d', pathData(star))
  symbol.setAttribute('transform', 'scale(.42)')
  marker.append(circle, symbol)
  return marker
}

const fallingCapital = capitalMarker()
namePiece.prepend(fallingCapital)
const landmarkIcons = {
  mountain: 'M-11 6L0-6L11 6',
  river: 'M-12 0Q-6-8 0 0T12 0',
  lake: 'M-12 0a12 7 0 1 0 24 0a12 7 0 1 0-24 0ZM-8 0Q-4-5 0 0T8 0',
}
const fallingLandmark = document.createElementNS(svg, 'path')
fallingLandmark.classList.add('landmark-marker')
namePiece.prepend(fallingLandmark)

// Natural Earth 1:10m river and reservoir centerlines, simplified for the board.
function riverPath(points) {
  return `M${points.join('L')}`
}

for (const landmark of sections.flatMap(section => section.landmarks ?? [])) {
  landmark.marker = document.createElementNS(svg, 'path')
  landmark.marker.classList.add('landmark-marker')
  landmark.marker.setAttribute('data-kind', landmark.kind)
  landmark.fallingPath = landmarkIcons[landmark.kind]
  if (landmark.kind === 'river') {
    landmark.course = rivers[landmark.name].map(projectLocation)
    landmark.marker.setAttribute('d', riverPath(landmark.course))
  } else {
    landmark.position = projectLocation(landmark.coordinates)
    landmark.marker.setAttribute('d', landmark.fallingPath)
    landmark.marker.setAttribute('transform', `translate(${landmark.position.join(' ')})`)
  }
  const [labelX, labelY] = landmark.label ?? [landmark.position[0], landmark.position[1] + 27]
  landmark.text = document.createElementNS(svg, 'text')
  landmark.text.classList.add('landmark-label')
  landmark.text.setAttribute('x', labelX)
  landmark.text.setAttribute('y', labelY)
  landmark.text.textContent = landmark.name
}

for (const state of sections.flatMap(section => section.states)) {
  state.polygons = boundaries[state.name]
  const points = state.polygons.flat(2)
  const minX = Math.min(...points.map(point => point[0]))
  const minY = Math.min(...points.map(point => point[1]))
  state.width = (Math.max(...points.map(point => point[0])) - minX) * pieceScale
  state.piece = state.polygons.map(polygon => polygon.map(ring =>
    ring.map(([px, py]) => [(px - minX) * pieceScale, (py - minY) * pieceScale]),
  ))

  state.outline = document.createElementNS(svg, 'path')
  state.outline.setAttribute('d', pathData(state.polygons))
  state.outline.setAttribute('fill-rule', 'evenodd')
  state.outline.classList.add('state')
  state.capital.position = projectLocation(state.capital.coordinates)
  const [capitalX, capitalY] = state.capital.position
  state.capitalMarker = capitalMarker()
  state.capitalMarker.setAttribute('transform', `translate(${capitalX} ${capitalY})`)
  state.capitalText = document.createElementNS(svg, 'text')
  state.capitalText.classList.add('capital-label')
  state.capitalText.setAttribute('x', capitalX + 17)
  state.capitalText.setAttribute('y', capitalY + 6)
  state.capitalText.textContent = state.capital.name

  state.text = document.createElementNS(svg, 'text')
  state.text.setAttribute('x', state.label[0])
  state.text.setAttribute('y', state.label[1])
  state.text.textContent = state.name
}

function shuffle(states) {
  const shuffled = [...states]
  for (let position = shuffled.length - 1; position > 0; position -= 1) {
    const other = Math.floor(Math.random() * (position + 1))
    const state = shuffled[position]
    shuffled[position] = shuffled[other]
    shuffled[other] = state
  }
  return shuffled
}

function drawPiece() {
  const piece = phase === 'shape' ? silhouette : namePiece
  piece.setAttribute('transform', `translate(${x} ${y})`)
}

function spawnPiece() {
  const state = order[index]
  if (phase !== 'shape') {
    x = state.spawn
    y = 62
    nameText.textContent = phase === 'capital' ? state.capital.name : state.name
    namePiece.classList.toggle('capital-piece', phase === 'capital')
    namePiece.classList.toggle('landmark-piece', phase === 'landmark')
    if (phase === 'landmark') {
      fallingLandmark.setAttribute('d', state.fallingPath)
      fallingLandmark.setAttribute('data-kind', state.kind)
    }
    namePiece.style.removeProperty('display')
  } else {
    x = state.spawn - state.width / 2
    y = 24
    silhouette.setAttribute('d', pathData(state.piece))
    silhouette.setAttribute('fill', state.color)
  }
  drawPiece()
}

function updateProgress() {
  const progressLabels = { shape: 'Shapes matched', name: 'Names placed', capital: 'Capitals placed', landmark: 'Landmarks placed' }
  document.querySelector('#progress-label').textContent = progressLabels[phase]
  count.textContent = `${index} / ${order.length}`
  progressBar.replaceChildren(...order.map((item, position) => {
    const segment = document.createElement('i')
    if (position < index) segment.style.background = item.color ?? 'var(--accent)'
    return segment
  }))
}

function startRound() {
  sectionIndex = 0
  startSection()
}

function showSection(section) {
  map.replaceChildren(...section.states.map(state => state.outline))
  capitals.replaceChildren(...section.states.map(state => state.capitalMarker))
  const sectionLandmarks = section.landmarks ?? []
  for (const landmark of sectionLandmarks) landmark.marker.classList.remove('placed')
  landmarks.replaceChildren(...sectionLandmarks.map(landmark => landmark.marker))
}

function startSection() {
  const section = sections[sectionIndex]
  index = 0
  order = shuffle(section.states)
  phase = 'shape'
  namePiece.style.display = 'none'
  pressed.clear()
  roundTitle.textContent = section.title
  labels.replaceChildren()
  showSection(section)
  for (const state of section.states) {
    state.outline.style.removeProperty('fill')
  }
  start.textContent = 'Restart round'
  activity.textContent = 'Match the shapes'
  feedback.textContent = 'Find the matching outline.'
  updateProgress()
  spawnPiece()
}

function overlapsTarget(state) {
  if (phase === 'landmark' && state.kind === 'river') {
    return state.course.slice(1).some(([endX, endY], index) => {
      const [startX, startY] = state.course[index]
      const dx = endX - startX
      const dy = endY - startY
      const lengthSquared = dx * dx + dy * dy
      const fraction = Math.max(0, Math.min(1, ((x - startX) * dx + (y - startY) * dy) / lengthSquared))
      return Math.hypot(x - startX - fraction * dx, y - startY - fraction * dy) < 22
    })
  }
  if (phase === 'capital' || phase === 'landmark') {
    const [targetX, targetY] = phase === 'capital' ? state.capital.position : state.position
    return Math.hypot(x - targetX, y - targetY) < 2 * capitalRadius + capitalDropTolerance
  }
  const piece = phase === 'name' ? star : state.piece
  const translated = piece.map(polygon => polygon.map(ring =>
    ring.map(([px, py]) => [px + x, py + y]),
  ))
  return polygonClipping.intersection(state.polygons, translated).length > 0
}

function placePiece() {
  if (phase === 'ready' || phase === 'complete') {
    startRound()
    return
  }

  const state = order[index]
  if (!overlapsTarget(state)) {
    feedback.textContent = 'Miss. Keep steering and try again.'
    return
  }

  if (phase === 'shape') {
    state.outline.style.fill = state.color
    index += 1
    if (index === order.length) {
      phase = 'name'
      index = 0
      order = shuffle(sections[sectionIndex].states)
      silhouette.removeAttribute('d')
      activity.textContent = 'Place the names'
      feedback.textContent = 'All shapes matched. Steer each star into the state it names.'
    } else {
      feedback.textContent = 'Shape matched. Here comes the next shape.'
    }
    updateProgress()
    spawnPiece()
    return
  }

  namePiece.style.display = 'none'
  if (phase === 'landmark') {
    state.marker.classList.add('placed')
    labels.append(state.text)
  } else {
    labels.append(phase === 'capital' ? state.capitalText : state.text)
  }
  index += 1
  updateProgress()

  if (index === order.length) {
    if (phase === 'name') {
      phase = 'capital'
      index = 0
      order = shuffle(sections[sectionIndex].states)
      activity.textContent = 'Place the capitals'
      feedback.textContent = 'All state names placed. Match each capital to its circled star.'
      updateProgress()
      spawnPiece()
      return
    }
    const sectionLandmarks = sections[sectionIndex].landmarks
    if (phase === 'capital' && sectionLandmarks?.length) {
      phase = 'landmark'
      index = 0
      order = shuffle(sectionLandmarks)
      activity.textContent = 'Place the landmarks'
      feedback.textContent = 'Match rivers to their blue courses, and lakes and mountains to their symbols.'
      updateProgress()
      spawnPiece()
      return
    }
    if (sectionIndex + 1 < sections.length) {
      sectionIndex += 1
      startSection()
      return
    }
    const placedName = phase === 'landmark' ? state.name : state.capital.name
    phase = 'complete'
    activity.textContent = 'Complete'
    start.textContent = 'Play again'
    feedback.textContent = `${placedName} placed. Round complete!`
    return
  }

  feedback.textContent = phase === 'landmark' ? `${state.name} placed. Here comes the next landmark.` : phase === 'capital'
    ? `Correct. ${state.capital.name} placed. Here comes the next capital.`
    : `Correct. That’s ${state.name}. Here comes the next name.`
  spawnPiece()
}

function animate(now) {
  const elapsed = Math.min((now - lastFrame) / 1000, 0.05)
  lastFrame = now

  if (phase !== 'ready' && phase !== 'complete') {
    const direction = Number(pressed.has('ArrowRight')) - Number(pressed.has('ArrowLeft'))
    const minX = phase === 'shape' ? 8 : 125
    const maxX = phase === 'shape' ? width - order[index].width - 8 : width - minX
    x = Math.min(maxX, Math.max(minX, x + direction * 295 * elapsed))
    const fallSpeed = pressed.has('ArrowDown') ? 258 : 86
    y += fallSpeed * elapsed
    if (y >= height) {
      feedback.textContent = 'The same piece is falling again.'
      spawnPiece()
    }
    drawPiece()
  }

  requestAnimationFrame(animate)
}

window.addEventListener('keydown', event => {
  if (event.code === 'Space' && !event.target.closest?.('button')) {
    event.preventDefault()
    if (!event.repeat) placePiece()
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowDown'].includes(event.key)) {
    event.preventDefault()
    pressed.add(event.key)
  }
})
window.addEventListener('keyup', event => pressed.delete(event.key))
window.addEventListener('blur', () => pressed.clear())
start.addEventListener('click', () => {
  startRound()
  start.blur()
})
document.querySelector('#place').addEventListener('click', placePiece)

for (const button of document.querySelectorAll('[data-steer]')) {
  button.addEventListener('pointerdown', event => {
    button.setPointerCapture(event.pointerId)
    pressed.add(button.dataset.steer)
  })
  button.addEventListener('lostpointercapture', () => pressed.delete(button.dataset.steer))
}

showSection(sections[0])
requestAnimationFrame(animate)
