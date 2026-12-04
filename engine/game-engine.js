import polygonClipping from 'polygon-clipping'
import { areaOfPolygons, distanceToCourse, pointInPolygon } from './drop-targets.js'
import { createLevelMenu } from './level-menu.js'

export function mountGame(root, rounds) {
  const eventController = new AbortController()
  const { signal } = eventController
  const listen = (element, event, handler) => element.addEventListener(event, handler, { signal })
  let animationFrame
  const baseBoardWidth = 920
  const boardHeight = 720
  const shapeSpawnY = 24
  const markerSpawnY = 62
  const pieceScale = 0.23
  const capitalRadius = 12
  const capitalDropTolerance = 6
  const svgNamespace = 'http://www.w3.org/2000/svg'
  const board = root.querySelector('#board')
  const grid = root.querySelector('#board-grid')
  const launchLine = board.querySelector('.launch-line')
  let boardLeft = 0
  let boardRight = baseBoardWidth
  let boardTop = 0
  let insetOffsetX = 0
  let insetOffsetY = 0
  const placeLayer = root.querySelector('#map')
  const insetLayer = root.querySelector('#inset')
  const levelMenu = root.querySelector('#level-menu')
  const mainMenu = root.querySelector('#main-menu')
  const settingsMenu = root.querySelector('#settings-menu')
  const settingsButton = root.querySelector('#open-settings')
  const dropSpeedInput = root.querySelector('#drop-speed')
  const dropSpeedValue = root.querySelector('#drop-speed-value')
  const expertModeInput = root.querySelector('#expert-mode')
  const retroModeInput = root.querySelector('#retro-mode')
  const settingsStorageKey = 'map-drop:settings'
  const fallSpeeds = [52, 69, 86, 108, 133]
  let playerSettings = loadPlayerSettings()
  root.classList.toggle('retro-mode', playerSettings.retroMode)
  const expertAnswerForm = root.querySelector('#expert-answer')
  const expertQuestion = root.querySelector('#expert-question')
  const expertResponse = root.querySelector('#expert-response')
  const expertAnswerFeedback = root.querySelector('#expert-answer-feedback')
  let expertAnswerKind = null
  let remainingExpertCapitals = []
  const menuTitle = root.querySelector('#menu-title')
  const roadTripProgress = root.querySelector('#road-trip-progress')
  const roadTripButtonTitle = root.querySelector('#road-trip-button-title')
  const gameView = root.querySelector('#level')
  const portraitTouch = window.matchMedia('(pointer: coarse) and (orientation: portrait)')
  const backToMapButton = root.querySelector('#back')
  const sessionBestScores = new Map()
  const tripLevels = rounds.filter(level => level.menuStyle !== 'compact')
  const roadTripStorageKey = 'map-drop:road-trip'
  let menuMode = 'select'
  let returnToTripAtMs = null
  const instructions = root.querySelector('.instructions')
  let selectedLevelButton
  const capitalLayer = root.querySelector('#capitals')
  const landmarkLayer = root.querySelector('#landmarks')
  const labelLayer = root.querySelector('#labels')
  const labelLeaders = root.querySelector('#label-leaders')
  const fallingShape = root.querySelector('#piece')
  const startButton = root.querySelector('#start')
  const progressCount = root.querySelector('#count')
  const roundStatus = root.querySelector('#activity')
  const scorePanel = root.querySelector('#round-score')
  const missCountDisplay = root.querySelector('#miss-count')
  const scoreDisplay = root.querySelector('#score')
  const popupPosition = root.querySelector('#score-popup-position')
  const scorePopup = root.querySelector('#score-popup')
  const popupValue = scorePopup.querySelector('text')
  const pointsPerDrop = 50
  const missPenalty = 10
  let popupAnimation
  let score = 0
  let misses = 0
  const roundTitle = root.querySelector('#round-title')
  const fallingMarker = root.querySelector('#name-piece')
  const fallingMarkerLabel = fallingMarker.querySelector('text')
  const progressBar = root.querySelector('.segments')
  const pressedKeys = new Set()
  let boardGesture
  const completionKeys = 'zak'
  const completionWindowMs = 1000
  let completionKeyIndex = 0
  let completionStartedAtMs = 0

  let targetIndex = 0
  let activeRound
  let phaseTargets = []
  let phase = 'ready'
  let pieceX = 0
  let pieceY = 0
  let lastFrameAtMs = 0
  let steeringDirection = 0
  let steeringHeldSeconds = 0
  let fastFallHeldSeconds = 0
  let fallingLabelHalfWidth = 0
  const completedTripLevels = loadTripProgress()

  function loadPlayerSettings() {
    let saved
    try {
      saved = JSON.parse(window.localStorage.getItem(settingsStorageKey))
    } catch {
      // Defaults work even if stored settings are unavailable or invalid.
    }
    const speed = saved?.dropSpeed
    return {
      dropSpeed: Number.isInteger(speed) && speed >= 1 && speed <= fallSpeeds.length ? speed : 3,
      expertMode: saved?.expertMode === true,
      retroMode: saved?.retroMode === true,
    }
  }

  function showPlayerSettings() {
    dropSpeedInput.value = String(playerSettings.dropSpeed)
    dropSpeedValue.textContent = String(playerSettings.dropSpeed)
    expertModeInput.checked = playerSettings.expertMode
    retroModeInput.checked = playerSettings.retroMode
  }

  function savePlayerSettings() {
    playerSettings = {
      dropSpeed: Number(dropSpeedInput.value),
      expertMode: expertModeInput.checked,
      retroMode: retroModeInput.checked,
    }
    dropSpeedValue.textContent = String(playerSettings.dropSpeed)
    root.classList.toggle('retro-mode', playerSettings.retroMode)
    try {
      window.localStorage.setItem(settingsStorageKey, JSON.stringify(playerSettings))
    } catch {
      // Keep preferences for the current session if storage is unavailable.
    }
  }

  function loadTripProgress() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(roadTripStorageKey))
      return new Set(Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [])
    } catch {
      return new Set()
    }
  }

  function nextTripLevel() {
    return tripLevels.find(level => !completedTripLevels.has(level.bestTimeKey))
  }

  function updateLevelMenu() {
    const isRoadTrip = menuMode === 'trip'
    const completedCount = tripLevels.filter(level => completedTripLevels.has(level.bestTimeKey)).length
    const nextLevel = nextTripLevel()
    roadTripButtonTitle.textContent = completedCount
      ? (nextLevel ? 'Continue Road Trip' : 'View Road Trip') : 'Road Trip'
    menuTitle.textContent = isRoadTrip ? 'Road Trip' : 'Select a level'
    roadTripProgress.hidden = !isRoadTrip
    roadTripProgress.textContent = nextLevel
      ? `${completedCount} of ${tripLevels.length} regions completed · Next: ${nextLevel.title}`
      : `Road Trip complete · ${completedCount} of ${tripLevels.length} regions`
    levelMenuView.update({ isRoadTrip, completedLevels: completedTripLevels, nextLevel })
  }

  function showLevelMenu(mode = menuMode) {
    menuMode = mode
    returnToTripAtMs = null
    phase = 'ready'
    clearMovement()
    completionKeyIndex = 0
    closeExpertAnswer()
    gameView.hidden = true
    mainMenu.hidden = true
    settingsMenu.hidden = true
    levelMenu.hidden = false
    updateLevelMenu()
  }

  function completeTripLevel() {
    completedTripLevels.add(activeRound.bestTimeKey)
    try {
      window.localStorage.setItem(roadTripStorageKey, JSON.stringify([...completedTripLevels]))
    } catch {
      // Keep trip progress in memory if storage is unavailable.
    }
    returnToTripAtMs = performance.now() + 1600
  }

  function clearMovement() {
    pressedKeys.clear()
    boardGesture = undefined
    steeringDirection = 0
    steeringHeldSeconds = 0
    fastFallHeldSeconds = 0
  }

  function releaseMovement(key) {
    if (!pressedKeys.delete(key)) return
    if (key === 'ArrowDown') fastFallHeldSeconds = 0
    else steeringHeldSeconds = 0
  }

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
  fallingMarker.querySelector('path').setAttribute('d', pathData(star))

  function capitalMarker() {
    const marker = document.createElementNS(svgNamespace, 'g')
    marker.classList.add('capital-marker')
    const circle = document.createElementNS(svgNamespace, 'circle')
    circle.setAttribute('r', capitalRadius)
    const symbol = document.createElementNS(svgNamespace, 'path')
    symbol.setAttribute('d', pathData(star))
    symbol.setAttribute('transform', 'scale(.42)')
    marker.append(circle, symbol)
    return marker
  }

  const fallingCapital = capitalMarker()
  fallingMarker.prepend(fallingCapital)
  const landmarkIcons = {
    point: 'M6 0a6 6 0 1 1-12 0a6 6 0 1 1 12 0Z',
    mountain: 'M-11 6L0-6L11 6',
    river: 'M-12 0Q-6-8 0 0T12 0',
    lake: 'M-12 0a12 7 0 1 0 24 0a12 7 0 1 0-24 0ZM-8 0Q-4-5 0 0T8 0',
  }
  const fallingLandmark = document.createElementNS(svgNamespace, 'path')
  fallingLandmark.classList.add('landmark-marker')
  fallingMarker.prepend(fallingLandmark)

  function riverPath(points) {
    return `M${points.join('L')}`
  }

  function prepareLandmark(landmark) {
    landmark.marker = document.createElementNS(svgNamespace, 'path')
    landmark.marker.classList.add('landmark-marker')
    landmark.marker.setAttribute('data-kind', landmark.kind)
    landmark.fallingPath = landmarkIcons[landmark.kind] ?? landmarkIcons.point
    if (landmark.polygons) {
      landmark.marker.classList.add('landmark-outline')
      landmark.marker.setAttribute('d', pathData(landmark.polygons))
      landmark.marker.setAttribute('fill-rule', 'evenodd')
    } else if (landmark.courses) {
      const path = landmark.courses.map(riverPath).join('')
      const course = landmark.marker
      course.setAttribute('d', path)
      course.classList.add('river-course')
      const casing = document.createElementNS(svgNamespace, 'path')
      casing.classList.add('river-casing')
      casing.setAttribute('d', path)
      landmark.marker = document.createElementNS(svgNamespace, 'g')
      landmark.marker.setAttribute('data-kind', 'river')
      landmark.marker.append(casing, course)
    } else {
      landmark.marker.setAttribute('d', landmark.fallingPath)
      landmark.marker.setAttribute('transform', `translate(${landmark.position.join(' ')})`)
    }
    const [labelX, labelY] = landmark.label ?? [landmark.position[0], landmark.position[1] + 27]
    landmark.text = document.createElementNS(svgNamespace, 'text')
    landmark.text.classList.add('landmark-label')
    landmark.text.setAttribute('x', labelX)
    landmark.text.setAttribute('y', labelY)
    landmark.text.textContent = landmark.labelOptions?.text ?? landmark.name
  }

  function preparePlace(place) {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    for (const [px, py] of place.polygons.flat(2)) {
      minX = Math.min(minX, px)
      minY = Math.min(minY, py)
      maxX = Math.max(maxX, px)
    }
    place.width = (maxX - minX) * pieceScale
    place.piece = place.polygons.map(polygon => polygon.map(ring =>
      ring.map(([px, py]) => [(px - minX) * pieceScale, (py - minY) * pieceScale]),
    ))

    place.outline = document.createElementNS(svgNamespace, 'path')
    place.outline.setAttribute('d', pathData(place.polygons))
    place.outline.setAttribute('fill-rule', 'evenodd')
    place.outline.classList.add('place-boundary')
    for (const capital of place.capitals) {
      const [capitalX, capitalY] = capital.position
      capital.marker = capitalMarker()
      capital.marker.setAttribute('transform', `translate(${capitalX} ${capitalY})`)
      capital.text = document.createElementNS(svgNamespace, 'text')
      capital.text.classList.add('capital-label')
      capital.text.setAttribute('x', capitalX + 17)
      capital.text.setAttribute('y', capitalY + 6)
      capital.text.textContent = capital.labelOptions?.text ?? capital.name
    }

    place.text = document.createElementNS(svgNamespace, 'text')
    place.text.setAttribute('x', place.label[0])
    place.text.setAttribute('y', place.label[1])
    place.text.textContent = place.labelOptions?.text ?? place.shortName ?? place.name
  }

  function layoutLabels() {
    const landmarks = activeRound.landmarks ?? []
    const occupiedBoxes = [
      ...activeRound.capitalTargets.map(capital => boardPosition(capital.position, capital)),
      ...landmarks.filter(landmark => landmark.position).map(landmark => boardPosition(landmark.position, landmark)),
    ].map(([x, y]) => [x - 15, y - 15, x + 15, y + 15])
    const entries = [
      ...activeRound.places.map(place => ({
        text: place.text, anchor: place.label, side: 'center', options: place.labelOptions, polygons: place.polygons, item: place,
      })),
      ...activeRound.capitalTargets.map(capital => ({
        text: capital.text, anchor: capital.position, side: 'right', options: capital.labelOptions, item: capital,
      })),
      ...landmarks.map(landmark => ({
        text: landmark.text,
        anchor: landmark.position ?? landmark.label,
        side: landmark.position ? 'below' : landmark.courses ? 'above' : 'center',
        options: landmark.labelOptions,
        item: landmark,
      })),
    ]
    labelLeaders.replaceChildren()
    for (const { text, anchor, side: defaultSide, options, polygons, item } of entries) {
      if (!labelLayer.contains(text)) continue
      const [anchorX, anchorY] = boardPosition(anchor, item)
      const [preferredX, preferredY] = boardPosition(options?.position ?? anchor, item)
      const side = options?.side ?? (options?.position ? 'center' : defaultSide)
      const box = text.getBBox()
      const offsetX = box.x + box.width / 2 - Number(text.getAttribute('x'))
      const offsetY = box.y + box.height / 2 - Number(text.getAttribute('y'))
      const halfWidth = box.width / 2 + 4
      const halfHeight = box.height / 2 + 4
      const directions = {
        center: [0, 0],
        right: [1, 0],
        left: [-1, 0],
        above: [0, -1],
        below: [0, 1],
      }
      const preferredSides = [side, ...Object.keys(directions).filter(direction => direction !== side && direction !== 'center')]
      let chosenOffset
      for (const gap of [17, 25, 35, 49, 68, 92, 125]) {
        const distanceX = halfWidth + gap
        const distanceY = halfHeight + gap
        const offsets = preferredSides.map(direction => {
          const [dx, dy] = directions[direction]
          return [dx * distanceX, dy * distanceY]
        })
        offsets.push([distanceX, -distanceY], [-distanceX, -distanceY], [distanceX, distanceY], [-distanceX, distanceY])
        chosenOffset = offsets.find(([dx, dy]) => {
          const left = preferredX + dx - halfWidth
          const top = preferredY + dy - halfHeight
          const right = preferredX + dx + halfWidth
          const bottom = preferredY + dy + halfHeight
          return left >= boardLeft + 8 && right <= boardRight - 8 && top >= 116 && bottom <= boardHeight - 8
            && occupiedBoxes.every(([x1, y1, x2, y2]) => right <= x1 || left >= x2 || bottom <= y1 || top >= y2)
        })
        if (chosenOffset) break
      }
      const [dx, dy] = chosenOffset ?? [0, 0]
      const x = Math.max(boardLeft + 8 + halfWidth, Math.min(boardRight - 8 - halfWidth, preferredX + dx))
      const y = Math.max(116 + halfHeight, Math.min(boardHeight - 8 - halfHeight, preferredY + dy))
      text.setAttribute('x', x - offsetX)
      text.setAttribute('y', y - offsetY)
      if (polygons) {
        const labelCornerOffsetX = Math.max(0, halfWidth - 5)
        const labelCornerOffsetY = Math.max(0, halfHeight - 5)
        const corners = [[x - labelCornerOffsetX, y - labelCornerOffsetY], [x + labelCornerOffsetX, y - labelCornerOffsetY], [x - labelCornerOffsetX, y + labelCornerOffsetY], [x + labelCornerOffsetX, y + labelCornerOffsetY]]
        text.classList.toggle('off-map-label', !corners.every(point =>
          polygons.some(polygon => pointInPolygon(boardPosition(point, item, -1), polygon)),
        ))
      }
      occupiedBoxes.push([x - halfWidth, y - halfHeight, x + halfWidth, y + halfHeight])

      const edgeX = Math.max(x - halfWidth, Math.min(x + halfWidth, anchorX))
      const edgeY = Math.max(y - halfHeight, Math.min(y + halfHeight, anchorY))
      const distance = Math.hypot(edgeX - anchorX, edgeY - anchorY)
      if (distance > 24 && options?.leader !== false) {
        const line = document.createElementNS(svgNamespace, 'line')
        const leaderStartFraction = defaultSide === 'center' ? 0 : 13 / distance
        line.setAttribute('x1', anchorX + (edgeX - anchorX) * leaderStartFraction)
        line.setAttribute('y1', anchorY + (edgeY - anchorY) * leaderStartFraction)
        line.setAttribute('x2', edgeX)
        line.setAttribute('y2', edgeY)
        labelLeaders.append(line)
      }
    }
  }

  function shuffle(items) {
    const shuffled = [...items]
    for (let position = shuffled.length - 1; position > 0; position -= 1) {
      const other = Math.floor(Math.random() * (position + 1))
      const item = shuffled[position]
      shuffled[position] = shuffled[other]
      shuffled[other] = item
    }
    return shuffled
  }

  function drawPiece() {
    const piece = phase === 'shape' ? fallingShape : fallingMarker
    piece.setAttribute('transform', `translate(${pieceX} ${pieceY})`)
    if (phase !== 'shape') {
      fallingMarkerLabel.setAttribute('x', Math.max(boardLeft + fallingLabelHalfWidth, Math.min(boardRight - fallingLabelHalfWidth, pieceX)) - pieceX)
    }
  }

  function spawnPiece() {
    const target = phaseTargets[targetIndex]
    if (phase !== 'shape') {
      pieceX = target.spawn + (target.inInset ? insetOffsetX : 0)
      pieceY = boardTop + markerSpawnY
      fallingMarkerLabel.textContent = target.name
      fallingMarker.classList.toggle('capital-piece', phase === 'capital')
      fallingMarker.classList.toggle('landmark-piece', phase === 'landmark')
      if (phase === 'landmark') {
        fallingLandmark.setAttribute('d', target.fallingPath)
        fallingLandmark.setAttribute('data-kind', target.kind)
      }
      fallingMarker.style.removeProperty('display')
      fallingLabelHalfWidth = fallingMarkerLabel.getComputedTextLength() / 2 + 8
    } else {
      pieceX = target.spawn + (target.inInset ? insetOffsetX : 0) - target.width / 2
      pieceY = boardTop + shapeSpawnY
      fallingShape.setAttribute('d', pathData(target.piece))
      fallingShape.setAttribute('fill', target.color)
    }
    drawPiece()
  }

  function updateProgress() {
    const progressLabels = { shape: 'Shapes matched', name: 'Names placed', capital: 'Capitals placed', landmark: 'Landmarks placed' }
    root.querySelector('#progress-label').textContent = progressLabels[phase]
    progressCount.textContent = `${targetIndex} / ${phaseTargets.length}`
    progressBar.replaceChildren(...phaseTargets.map((target, position) => {
      const segment = document.createElement('i')
      if (position < targetIndex) segment.style.background = target.color ?? 'var(--accent)'
      return segment
    }))
  }

  function showInset(inset) {
    insetLayer.replaceChildren()
    if (!inset) return
    const frame = document.createElementNS(svgNamespace, 'rect')
    frame.setAttribute('x', inset.x + insetOffsetX)
    frame.setAttribute('y', inset.y + insetOffsetY)
    frame.setAttribute('width', inset.size)
    frame.setAttribute('height', inset.size)
    insetLayer.append(frame)
  }

  function boardPosition([x, y], item, direction = 1) {
    return item.inInset ? [x + insetOffsetX * direction, y + insetOffsetY * direction] : [x, y]
  }

  function updateBoardViewport() {
    if (!activeRound || gameView.hidden) return
    const viewportSize = board.getBoundingClientRect()
    if (!viewportSize.width || !viewportSize.height) return
    const visibleWidth = Math.max(baseBoardWidth, Math.floor(viewportSize.width / viewportSize.height * boardHeight))
    const visibleHeight = Math.max(boardHeight, Math.floor(viewportSize.height / viewportSize.width * baseBoardWidth))
    boardTop = boardHeight - visibleHeight
    boardLeft = (baseBoardWidth - visibleWidth) / 2
    boardRight = boardLeft + visibleWidth
    board.setAttribute('viewBox', `${boardLeft} ${boardTop} ${visibleWidth} ${visibleHeight}`)
    grid.setAttribute('x', boardLeft)
    grid.setAttribute('y', boardTop)
    grid.setAttribute('width', visibleWidth)
    grid.setAttribute('height', visibleHeight)
    launchLine.setAttribute('d', `M${boardLeft} ${boardTop + 110}H${boardRight}`)

    const inset = activeRound.inset
    const canDockInset = inset?.dockY != null && -boardLeft >= inset.size + 5
    insetOffsetX = canDockInset ? 10 - inset.size - inset.x : 0
    insetOffsetY = canDockInset ? inset.dockY - inset.y : 0
    for (const place of activeRound.places.filter(place => place.inInset)) {
      place.outline.setAttribute('transform', `translate(${insetOffsetX} ${insetOffsetY})`)
    }
    for (const capital of activeRound.capitalTargets.filter(capital => capital.inInset)) {
      capital.marker.setAttribute('transform', `translate(${boardPosition(capital.position, capital).join(' ')})`)
    }
    for (const landmark of activeRound.landmarks.filter(landmark => landmark.inInset)) {
      const position = boardPosition(landmark.position ?? [0, 0], landmark)
      landmark.marker.setAttribute('transform', `translate(${position.join(' ')})`)
    }
    showInset(inset)
    layoutLabels()
  }

  function showRound() {
    popupAnimation?.cancel()
    closeExpertAnswer()
    placeLayer.replaceChildren(...activeRound.places.map(place => place.outline))
    for (const capital of activeRound.capitalTargets) capital.marker.classList.remove('placed')
    capitalLayer.replaceChildren(...activeRound.capitalTargets.map(capital => capital.marker))
    const roundLandmarks = activeRound.landmarks ?? []
    for (const landmark of roundLandmarks) landmark.marker.classList.remove('placed')
    landmarkLayer.replaceChildren(...roundLandmarks.map(landmark => landmark.marker))
    labelLayer.replaceChildren()
    labelLeaders.replaceChildren()
    fallingMarker.style.display = 'none'
    fallingShape.removeAttribute('d')
    for (const place of activeRound.places) place.outline.style.removeProperty('fill')
    clearMovement()
    completionKeyIndex = 0
    updateBoardViewport()
  }

  function startRound() {
    if (portraitTouch.matches) return
    returnToTripAtMs = null
    showRound()
    resetScore()
    targetIndex = 0
    phaseTargets = shuffle(activeRound.places)
    phase = 'shape'
    startButton.textContent = 'Restart round'
    roundStatus.textContent = `Drop the ${activeRound.piecePlural ?? 'shapes'} in`
    updateProgress()
    spawnPiece()
  }

  function openExpertAnswer(kind) {
    expertAnswerKind = kind
    const place = phaseTargets[targetIndex]
    expertQuestion.textContent = kind === 'place'
      ? `Name this ${activeRound.pieceName ?? 'place'}`
      : place.capitals.length === 1 ? `What is the capital of ${place.name}?`
        : `Name a capital of ${place.name} (${place.capitals.length - remainingExpertCapitals.length + 1} of ${place.capitals.length})`
    expertResponse.value = ''
    expertAnswerFeedback.textContent = ''
    expertAnswerForm.hidden = false
    roundStatus.textContent = kind === 'place' ? 'Type the name' : 'Type the capital'
    expertResponse.focus()
  }

  function closeExpertAnswer() {
    if (expertAnswerKind) expertResponse.blur()
    expertAnswerKind = null
    remainingExpertCapitals = []
    expertAnswerForm.hidden = true
    expertResponse.value = ''
    expertAnswerFeedback.textContent = ''
  }

  function normalizeAnswer(value) {
    return value.normalize('NFD').toLowerCase().replace(/\p{M}/gu, '')
      .replace(/[.'’]/g, '').replace(/\bst\b/g, 'saint').trim().replace(/\s+/g, ' ')
  }

  function submitExpertAnswer(event) {
    event.preventDefault()
    if (!expertAnswerKind) return
    const place = phaseTargets[targetIndex]
    const isPlaceName = expertAnswerKind === 'place'
    const answer = normalizeAnswer(expertResponse.value)
    const matchedTarget = (isPlaceName ? [place] : remainingExpertCapitals)
      .find(target => normalizeAnswer(target.name) === answer)
    if (!matchedTarget) {
      expertAnswerFeedback.textContent = 'Try again.'
      return
    }
    const [x, y] = boardPosition(matchedTarget.position ?? matchedTarget.label, matchedTarget)
    changeScore(pointsPerDrop, x, y)
    if (!isPlaceName) matchedTarget.marker.classList.add('placed')
    labelLayer.append(matchedTarget.text)
    layoutLabels()
    remainingExpertCapitals = isPlaceName
      ? place.capitals
      : remainingExpertCapitals.filter(capital => capital !== matchedTarget)
    if (remainingExpertCapitals.length) {
      openExpertAnswer('capital')
      return
    }

    closeExpertAnswer()
    targetIndex += 1
    updateProgress()
    if (targetIndex === phaseTargets.length) {
      if (!startLandmarkPhase()) completeRound()
      return
    }
    roundStatus.textContent = `Drop the ${activeRound.piecePlural ?? 'shapes'} in`
    spawnPiece()
  }

  function startLandmarkPhase() {
    if (!activeRound.landmarks?.length) return false
    phase = 'landmark'
    targetIndex = 0
    phaseTargets = shuffle(activeRound.landmarks)
    roundStatus.textContent = 'Place the landmarks'
    updateProgress()
    spawnPiece()
    return true
  }

  function resetScore() {
    score = 0
    misses = 0
    scorePanel.hidden = false
    scoreDisplay.textContent = '0'
    missCountDisplay.textContent = '0'
  }

  function changeScore(points, x, y) {
    score += points
    scoreDisplay.textContent = String(score)
    missCountDisplay.textContent = String(misses)
    popupAnimation?.cancel()
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    popupPosition.setAttribute('transform', `translate(${Math.max(boardLeft + 30, Math.min(boardRight - 30, x))} ${Math.max(boardTop + 37, Math.min(boardHeight - 15, y - 14))})`)
    scorePopup.classList.toggle('score-loss', points < 0)
    popupValue.textContent = points < 0 ? `?${-points}` : `+${points}`
    popupAnimation = scorePopup.animate(reducedMotion
      ? [{ opacity: 1 }, { opacity: 1 }]
      : [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0, transform: 'translateY(-20px)' }],
    { duration: 900, easing: 'ease-out' })
  }

  function completeRound() {
    if (!scorePanel.hidden) {
      recordBestScore(activeRound, score)
      if (menuMode === 'trip') completeTripLevel()
    }
    phase = 'complete'
    clearMovement()
    roundStatus.textContent = 'Level complete'
    startButton.textContent = 'Play again'
  }

  function revealCompletedBoard() {
    showRound()
    scorePanel.hidden = true
    for (const place of activeRound.places) place.outline.style.fill = place.color
    for (const capital of activeRound.capitalTargets) capital.marker.classList.add('placed')
    for (const landmark of activeRound.landmarks) landmark.marker.classList.add('placed')
    labelLayer.append(
      ...activeRound.places.map(place => place.text),
      ...activeRound.capitalTargets.map(capital => capital.text),
      ...activeRound.landmarks.map(landmark => landmark.text),
    )
    layoutLabels()

    phase = 'name'
    phaseTargets = activeRound.places
    if (activeRound.landmarks.length) {
      phase = 'landmark'
      phaseTargets = activeRound.landmarks
    } else if (activeRound.capitalTargets.length) {
      phase = 'capital'
      phaseTargets = activeRound.capitalTargets
    }
    targetIndex = phaseTargets.length
    updateProgress()
    completeRound()
    roundStatus.textContent = 'Board preview'
  }

  function handleCompletionKeys(event) {
    if (event.repeat) return
    if (event.ctrlKey || event.altKey || event.metaKey) {
      completionKeyIndex = 0
      return
    }
    if (event.timeStamp - completionStartedAtMs > completionWindowMs) completionKeyIndex = 0
    const key = event.key.toLowerCase()
    if (key === completionKeys[0]) {
      completionStartedAtMs = event.timeStamp
      completionKeyIndex = 1
    } else if (completionKeyIndex && key === completionKeys[completionKeyIndex]) {
      completionKeyIndex += 1
      if (completionKeyIndex === completionKeys.length) revealCompletedBoard()
    } else {
      completionKeyIndex = 0
    }
  }

  function selectRound(selectedRound, button) {
    activeRound = selectedRound
    selectedLevelButton = button
    levelMenu.hidden = true
    gameView.hidden = false
    backToMapButton.textContent = menuMode === 'trip' ? '← Road Trip map' : '← Levels'
    resetScore()
    gameView.classList.toggle('large-labels', activeRound.labelStyle === 'large')
    roundTitle.textContent = activeRound.title
    const pieceName = activeRound.pieceName ?? 'place'
    const capitalsText = activeRound.capitalTargets.length ? ' and capitals' : ''
    instructions.textContent = (playerSettings.expertMode
      ? `Match each ${pieceName} shape, then type its name${activeRound.capitalTargets.length ? ' and capital' : ''}.`
      : `Match the ${pieceName} shapes, then place their names${capitalsText}.`) +
      (activeRound.landmarks?.length ? ' Finish the round with its landmarks.' : '')
    phase = 'shape'
    targetIndex = 0
    phaseTargets = activeRound.places
    updateProgress()
    phase = 'ready'
    startButton.textContent = 'Start round'
    roundStatus.textContent = 'Ready'
    showRound()
    startButton.focus()
  }

  function dropPrecision(target) {
    const point = boardPosition([pieceX, pieceY], target, -1)
    const [x, y] = point
    if (phase === 'landmark' && target.polygons) {
      let precision = -1
      for (const polygon of target.polygons) {
        if (pointInPolygon(point, polygon)) return 1
        const [exterior] = polygon
        if (target.dropTolerance > 0 && !pointInPolygon(point, [exterior])) {
          precision = Math.max(precision, 1 - distanceToCourse(point, exterior) / target.dropTolerance)
        }
      }
      return precision
    }
    if (phase === 'landmark' && target.courses) {
      const distance = Math.min(...target.courses.map(course => distanceToCourse(point, course)))
      return 1 - distance / 22
    }
    if (phase === 'capital' || phase === 'landmark') {
      const [targetX, targetY] = target.position
      const distance = Math.hypot(x - targetX, y - targetY)
      return 1 - distance / (2 * capitalRadius + capitalDropTolerance)
    }
    const piece = phase === 'name' ? star : target.piece
    const translated = piece.map(polygon => polygon.map(ring =>
      ring.map(([px, py]) => [px + x, py + y]),
    ))
    const overlap = areaOfPolygons(polygonClipping.intersection(target.polygons, translated))
    return overlap > 0 ? Math.min(1, overlap / areaOfPolygons(piece)) : -1
  }

  function placePiece() {
    if (expertAnswerKind || portraitTouch.matches) return
    if (phase === 'ready' || phase === 'complete') {
      startRound()
      return
    }

    const target = phaseTargets[targetIndex]
    const precision = dropPrecision(target)
    const popupX = pieceX + (phase === 'shape' ? target.width / 2 : 0)
    if (precision < 0) {
      misses += 1
      changeScore(-missPenalty, popupX, pieceY)
      return
    }

    changeScore(Math.round(precision * pointsPerDrop), popupX, pieceY)

    if (phase === 'shape') {
      target.outline.style.fill = target.color
      if (playerSettings.expertMode) {
        fallingShape.removeAttribute('d')
        clearMovement()
        openExpertAnswer('place')
        return
      }
      targetIndex += 1
      if (targetIndex === phaseTargets.length) {
        phase = 'name'
        targetIndex = 0
        phaseTargets = shuffle(activeRound.places)
        fallingShape.removeAttribute('d')
        roundStatus.textContent = 'Place the names'
      }
      updateProgress()
      spawnPiece()
      return
    }

    fallingMarker.style.display = 'none'
    if (phase === 'capital' || phase === 'landmark') target.marker.classList.add('placed')
    labelLayer.append(target.text)
    layoutLabels()
    targetIndex += 1
    updateProgress()

    if (targetIndex === phaseTargets.length) {
      if (phase === 'name' && activeRound.capitalTargets.length) {
        phase = 'capital'
        targetIndex = 0
        phaseTargets = shuffle(activeRound.capitalTargets)
        roundStatus.textContent = 'Place the capitals'
        updateProgress()
        spawnPiece()
        return
      }
      if (phase !== 'landmark' && startLandmarkPhase()) return
      completeRound()
      return
    }

    spawnPiece()
  }

  function movePieceHorizontally(distance) {
    const minX = boardLeft + (phase === 'shape' ? 8 : 20)
    const maxX = boardRight - (phase === 'shape' ? phaseTargets[targetIndex].width + 8 : 20)
    pieceX = Math.min(maxX, Math.max(minX, pieceX + distance))
  }

  function animate(now) {
    const frameSeconds = Math.min((now - lastFrameAtMs) / 1000, 0.05)
    lastFrameAtMs = now
    if (returnToTripAtMs !== null && now >= returnToTripAtMs) {
      showLevelMenu()
      if (!levelMenuView.focusLevel(nextTripLevel())) selectedLevelButton.focus()
    }

    if (!portraitTouch.matches && phase !== 'ready' && phase !== 'complete' && !expertAnswerKind) {
      const direction = Number(pressedKeys.has('ArrowRight')) - Number(pressedKeys.has('ArrowLeft'))
      if (direction !== steeringDirection) steeringHeldSeconds = 0
      steeringDirection = direction
      steeringHeldSeconds = direction ? steeringHeldSeconds + frameSeconds : 0
      const steeringSpeed = Math.min(560, 110 + 820 * steeringHeldSeconds)
      movePieceHorizontally(direction * steeringSpeed * frameSeconds)
      const fastFall = pressedKeys.has('ArrowDown') || boardGesture?.fastFall
      fastFallHeldSeconds = fastFall ? fastFallHeldSeconds + frameSeconds : 0
      const baseFallSpeed = fallSpeeds[playerSettings.dropSpeed - 1]
      const fallSpeed = baseFallSpeed + (fastFall ? Math.min(354, 44 + 580 * fastFallHeldSeconds) : 0)
      pieceY += fallSpeed * frameSeconds
      if (pieceY >= boardHeight) {
        pieceY = boardTop + (phase === 'shape' ? shapeSpawnY : markerSpawnY)
      }
      drawPiece()
    }

    animationFrame = requestAnimationFrame(animate)
  }

  function bestScoreFor(level) {
    if (sessionBestScores.has(level)) return sessionBestScores.get(level)
    try {
      const value = window.localStorage.getItem(`map-drop:best-score:${level.bestTimeKey}`)
      const points = Number(value)
      if (value !== null && Number.isSafeInteger(points)) return points
    } catch {
      // Private or embedded sessions can still keep scores in memory.
    }
    return null
  }

  function recordBestScore(level, points) {
    if (level.menuStyle === 'compact') return
    const previousBest = bestScoreFor(level)
    if (previousBest !== null && points <= previousBest) return
    sessionBestScores.set(level, points)
    try {
      window.localStorage.setItem(`map-drop:best-score:${level.bestTimeKey}`, String(points))
    } catch {
      // The current session still shows the new best.
    }
    levelMenuView.showBestScore(level, points)
  }

  listen(window, 'keydown', event => {
    if (gameView.hidden || portraitTouch.matches || event.target?.closest?.('input')) return
    handleCompletionKeys(event)
    if (event.code === 'Space' && !event.target.closest?.('button')) {
      event.preventDefault()
      if (!event.repeat) placePiece()
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown'].includes(event.key)) {
      event.preventDefault()
      pressedKeys.add(event.key)
    }
  })
  listen(window, 'keyup', event => releaseMovement(event.key))
  listen(portraitTouch, 'change', clearMovement)
  listen(window, 'blur', () => {
    clearMovement()
    completionKeyIndex = 0
  })
  listen(startButton, 'click', () => {
    startRound()
    startButton.blur()
  })
  listen(expertAnswerForm, 'submit', submitExpertAnswer)

  const gestureThreshold = 10
  listen(board, 'pointerdown', event => {
    if (event.pointerType !== 'touch' || portraitTouch.matches || boardGesture || expertAnswerKind) return
    board.setPointerCapture(event.pointerId)
    boardGesture = { id: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX }
  })
  listen(board, 'pointermove', event => {
    if (boardGesture?.id !== event.pointerId) return
    const dx = event.clientX - boardGesture.startX
    const dy = event.clientY - boardGesture.startY
    if (!boardGesture.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= gestureThreshold) {
      boardGesture.axis = Math.abs(dx) >= Math.abs(dy) ? 'horizontal' : 'vertical'
    }
    if (boardGesture.axis === 'horizontal' && phase !== 'ready' && phase !== 'complete') {
      const { width } = board.getBoundingClientRect()
      if (width) movePieceHorizontally((event.clientX - boardGesture.lastX) * (boardRight - boardLeft) / width)
      boardGesture.lastX = event.clientX
    }
    boardGesture.fastFall = boardGesture.axis === 'vertical' && dy >= gestureThreshold
  })
  listen(board, 'pointerup', event => {
    if (boardGesture?.id !== event.pointerId) return
    const tap = !boardGesture.axis && Math.max(
      Math.abs(event.clientX - boardGesture.startX), Math.abs(event.clientY - boardGesture.startY),
    ) < gestureThreshold
    boardGesture = undefined
    if (tap) placePiece()
  })
  for (const eventType of ['pointercancel', 'lostpointercapture']) {
    listen(board, eventType, event => {
      if (boardGesture?.id === event.pointerId) boardGesture = undefined
    })
  }

  for (const level of rounds) {
    level.places.forEach(preparePlace)
    level.capitalTargets = level.places.flatMap(place => place.capitals)
    level.landmarks?.forEach(prepareLandmark)
  }
  const levelMenuView = createLevelMenu(root, rounds, { onSelect: selectRound, bestScoreFor, signal })

  listen(backToMapButton, 'click', () => {
    showLevelMenu()
    selectedLevelButton.focus()
  })
  const roadTripButton = root.querySelector('#open-road-trip')
  roadTripButton.disabled = tripLevels.length === 0
  listen(roadTripButton, 'click', () => {
    showLevelMenu('trip')
    const firstLevel = nextTripLevel() ?? tripLevels[0]
    levelMenuView.focusLevel(firstLevel)
  })
  const levelSelectButton = root.querySelector('#open-level-select')
  listen(levelSelectButton, 'click', () => {
    showLevelMenu('select')
    root.querySelector('#back-to-main-menu').focus()
  })
  listen(root.querySelector('#back-to-main-menu'), 'click', () => {
    levelMenu.hidden = true
    mainMenu.hidden = false
    ;(menuMode === 'trip' ? roadTripButton : levelSelectButton).focus()
  })
  listen(settingsButton, 'click', () => {
    showPlayerSettings()
    mainMenu.hidden = true
    settingsMenu.hidden = false
    dropSpeedInput.focus()
  })
  listen(root.querySelector('#settings-back'), 'click', () => {
    settingsMenu.hidden = true
    mainMenu.hidden = false
    settingsButton.focus()
  })
  listen(dropSpeedInput, 'input', savePlayerSettings)
  listen(expertModeInput, 'change', savePlayerSettings)
  listen(retroModeInput, 'change', savePlayerSettings)
  updateLevelMenu()
  const resizeObserver = new ResizeObserver(updateBoardViewport)
  resizeObserver.observe(board)
  animationFrame = requestAnimationFrame(animate)

  return () => {
    eventController.abort()
    resizeObserver.disconnect()
    cancelAnimationFrame(animationFrame)
    popupAnimation?.cancel()
  }
}
