import polygonClipping from 'polygon-clipping'
import { matchesAreaTarget, nearCourse, pointInPolygon } from './drop-targets.js'

export function mountGame(root, rounds) {
  const baseBoardWidth = 920
  const boardHeight = 720
  const pieceScale = 0.23
  const capitalRadius = 12
  const capitalDropTolerance = 6
  const svgNamespace = 'http://www.w3.org/2000/svg'
  const board = root.querySelector('#board')
  const grid = root.querySelector('#board-grid')
  const launchLine = board.querySelector('.launch-line')
  let boardLeft = 0
  let boardRight = baseBoardWidth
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
  const expertAnswerForm = root.querySelector('#expert-answer')
  const expertQuestion = root.querySelector('#expert-question')
  const expertResponse = root.querySelector('#expert-response')
  const expertAnswerFeedback = root.querySelector('#expert-answer-feedback')
  let expertAnswerKind = null
  const menuTitle = root.querySelector('#menu-title')
  const roadTripProgress = root.querySelector('#road-trip-progress')
  const roadTripButtonTitle = root.querySelector('#road-trip-button-title')
  const gameView = root.querySelector('#level')
  const backToMapButton = root.querySelector('#back')
  const levelCardList = root.querySelector('#level-list')
  const practiceLevels = root.querySelector('#practice-levels')
  const atlasMenus = new Map()
  const bestTimeDisplays = new Map()
  const sessionBestTimes = new Map()
  const tripLevels = rounds.filter(level => level.menuStyle !== 'compact')
  const levelMenuEntries = new Map()
  const roadTripStorageKey = 'map-drop:road-trip'
  let menuMode = 'select'
  let returnToTripAtMs = null
  const instructions = root.querySelector('.instructions')
  const mapSources = root.querySelector('#map-sources')
  let selectedLevelButton
  const capitalLayer = root.querySelector('#capitals')
  const landmarkLayer = root.querySelector('#landmarks')
  const labelLayer = root.querySelector('#labels')
  const labelLeaders = root.querySelector('#label-leaders')
  const fallingShape = root.querySelector('#piece')
  const feedback = root.querySelector('#feedback')
  const startButton = root.querySelector('#start')
  const progressCount = root.querySelector('#count')
  const roundStatus = root.querySelector('#activity')
  const scorePanel = root.querySelector('#round-score')
  const elapsedTimeDisplay = root.querySelector('#elapsed-time')
  const missCountDisplay = root.querySelector('#miss-count')
  const adjustedTimeDisplay = root.querySelector('#adjusted-time')
  const missPopup = root.querySelector('#miss-popup')
  const missPenaltySeconds = 10
  let timerFlash
  let popupAnimation
  let runStartedAtMs = null
  let misses = 0
  let lastDisplayedSeconds = -1
  const roundTitle = root.querySelector('#round-title')
  const fallingMarker = root.querySelector('#name-piece')
  const fallingMarkerLabel = fallingMarker.querySelector('text')
  const progressBar = root.querySelector('.segments')
  const pressedKeys = new Set()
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
    practiceLevels.hidden = isRoadTrip || practiceLevels.children.length === 0
    for (const [level, { button, region }] of levelMenuEntries) {
      const completed = completedTripLevels.has(level.bestTimeKey)
      const locked = isRoadTrip && !completed && level !== nextLevel
      button.disabled = locked
      for (const element of region ? [button, region] : [button]) {
        element.classList.toggle('trip-uncolored', isRoadTrip && !completed)
        element.classList.toggle('trip-next', isRoadTrip && level === nextLevel)
        element.classList.toggle('trip-locked', locked)
      }
    }
  }

  function showLevelMenu(mode = menuMode) {
    menuMode = mode
    returnToTripAtMs = null
    phase = 'ready'
    runStartedAtMs = null
    clearMovement()
    completionKeyIndex = 0
    closeExpertAnswer()
    gameView.hidden = true
    mainMenu.hidden = true
    settingsMenu.hidden = true
    levelMenu.hidden = false
    mapSources.replaceChildren()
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
    if (place.capital) {
      const [capitalX, capitalY] = place.capital.position
      place.capitalMarker = capitalMarker()
      place.capitalMarker.setAttribute('transform', `translate(${capitalX} ${capitalY})`)
      place.capitalText = document.createElementNS(svgNamespace, 'text')
      place.capitalText.classList.add('capital-label')
      place.capitalText.setAttribute('x', capitalX + 17)
      place.capitalText.setAttribute('y', capitalY + 6)
      place.capitalText.textContent = place.capital.labelOptions?.text ?? place.capital.name
    }

    place.text = document.createElementNS(svgNamespace, 'text')
    place.text.setAttribute('x', place.label[0])
    place.text.setAttribute('y', place.label[1])
    place.text.textContent = place.labelOptions?.text ?? place.shortName ?? place.name
  }

  function layoutLabels() {
    const landmarks = activeRound.landmarks ?? []
    const occupiedBoxes = [
      ...activeRound.capitalPlaces.map(place => boardPosition(place.capital.position, place)),
      ...landmarks.filter(landmark => landmark.position).map(landmark => boardPosition(landmark.position, landmark)),
    ].map(([x, y]) => [x - 15, y - 15, x + 15, y + 15])
    const entries = [
      ...activeRound.places.map(place => ({
        text: place.text, anchor: place.label, side: 'center', options: place.labelOptions, polygons: place.polygons, item: place,
      })),
      ...activeRound.capitalPlaces.map(place => ({
        text: place.capitalText, anchor: place.capital.position, side: 'right', options: place.capital.labelOptions, item: place,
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
      pieceY = 62
      fallingMarkerLabel.textContent = phase === 'capital' ? target.capital.name : target.name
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
      pieceY = 24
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
    if (!viewportSize.height) return
    const visibleWidth = Math.max(baseBoardWidth, Math.floor(viewportSize.width / viewportSize.height * boardHeight))
    boardLeft = (baseBoardWidth - visibleWidth) / 2
    boardRight = boardLeft + visibleWidth
    board.setAttribute('viewBox', `${boardLeft} 0 ${visibleWidth} ${boardHeight}`)
    grid.setAttribute('x', boardLeft)
    grid.setAttribute('width', visibleWidth)
    launchLine.setAttribute('d', `M${boardLeft} 110H${boardRight}`)

    const inset = activeRound.inset
    const canDockInset = inset?.dockY != null && -boardLeft >= inset.size + 5
    insetOffsetX = canDockInset ? 10 - inset.size - inset.x : 0
    insetOffsetY = canDockInset ? inset.dockY - inset.y : 0
    for (const place of activeRound.places.filter(place => place.inInset)) {
      place.outline.setAttribute('transform', `translate(${insetOffsetX} ${insetOffsetY})`)
      if (place.capitalMarker) {
        place.capitalMarker.setAttribute('transform', `translate(${boardPosition(place.capital.position, place).join(' ')})`)
      }
    }
    for (const landmark of activeRound.landmarks.filter(landmark => landmark.inInset)) {
      const position = boardPosition(landmark.position ?? [0, 0], landmark)
      landmark.marker.setAttribute('transform', `translate(${position.join(' ')})`)
    }
    showInset(inset)
    layoutLabels()
  }

  function showRound() {
    timerFlash?.cancel()
    popupAnimation?.cancel()
    closeExpertAnswer()
    placeLayer.replaceChildren(...activeRound.places.map(place => place.outline))
    capitalLayer.replaceChildren(...activeRound.capitalPlaces.map(place => place.capitalMarker))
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
    returnToTripAtMs = null
    showRound()
    resetScore()
    targetIndex = 0
    phaseTargets = shuffle(activeRound.places)
    phase = 'shape'
    startButton.textContent = 'Restart round'
    roundStatus.textContent = 'Match the shapes'
    feedback.textContent = 'Find the matching outline.'
    updateProgress()
    runStartedAtMs = performance.now()
    spawnPiece()
  }

  function openExpertAnswer(kind) {
    expertAnswerKind = kind
    const place = phaseTargets[targetIndex]
    expertQuestion.textContent = kind === 'place'
      ? `Name this ${activeRound.pieceName ?? 'place'}`
      : `What is the capital of ${place.name}?`
    expertResponse.value = ''
    expertAnswerFeedback.textContent = ''
    expertAnswerForm.hidden = false
    roundStatus.textContent = kind === 'place' ? 'Type the name' : 'Type the capital'
    expertResponse.focus()
  }

  function closeExpertAnswer() {
    if (expertAnswerKind) expertResponse.blur()
    expertAnswerKind = null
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
    const expected = isPlaceName ? place.name : place.capital.name
    if (normalizeAnswer(expertResponse.value) !== normalizeAnswer(expected)) {
      expertAnswerFeedback.textContent = 'Try again.'
      return
    }
    labelLayer.append(isPlaceName ? place.text : place.capitalText)
    layoutLabels()
    if (isPlaceName && place.capital) {
      openExpertAnswer('capital')
      return
    }

    closeExpertAnswer()
    targetIndex += 1
    updateProgress()
    if (targetIndex === phaseTargets.length) {
      if (!startLandmarkPhase()) completeRound(`${place.name} placed. Round complete!`)
      return
    }
    roundStatus.textContent = 'Match the shapes'
    feedback.textContent = 'Correct. Here comes the next shape.'
    spawnPiece()
  }

  function startLandmarkPhase() {
    if (!activeRound.landmarks?.length) return false
    phase = 'landmark'
    targetIndex = 0
    phaseTargets = shuffle(activeRound.landmarks)
    roundStatus.textContent = 'Place the landmarks'
    feedback.textContent = 'Match each landmark to its outline, course, or symbol.'
    updateProgress()
    spawnPiece()
    return true
  }

  function formatTime(seconds) {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  }

  function showScore(now = performance.now()) {
    const seconds = runStartedAtMs === null ? 0 : Math.floor(Math.max(0, now - runStartedAtMs) / 1000)
    if (seconds === lastDisplayedSeconds) return
    lastDisplayedSeconds = seconds
    elapsedTimeDisplay.textContent = formatTime(seconds)
    missCountDisplay.textContent = String(misses)
    adjustedTimeDisplay.textContent = formatTime(seconds + misses * missPenaltySeconds)
  }

  function resetScore() {
    runStartedAtMs = null
    misses = 0
    lastDisplayedSeconds = -1
    scorePanel.hidden = false
    showScore()
  }

  function showMissPenalty(target) {
    timerFlash?.cancel()
    popupAnimation?.cancel()
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const red = 'var(--penalty)'
    timerFlash = adjustedTimeDisplay.animate(reducedMotion
      ? [{ color: red }, { color: red }]
      : [{ color: red }, { color: 'var(--ink)' }, { color: red }, { color: 'var(--ink)' }],
    { duration: 650 })

    const pieceCenterX = pieceX + (phase === 'shape' ? target.width / 2 : 0)
    missPopup.setAttribute('x', Math.max(boardLeft + 55, Math.min(boardRight - 55, pieceCenterX)))
    missPopup.setAttribute('y', Math.max(26, Math.min(boardHeight - 10, pieceY - 12)))
    missPopup.textContent = `+${missPenaltySeconds} sec`
    popupAnimation = missPopup.animate(reducedMotion
      ? [{ opacity: 1 }, { opacity: 1 }]
      : [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0, transform: 'translateY(-20px)' }],
    { duration: 900, easing: 'ease-out' })
  }

  function completeRound(message) {
    if (runStartedAtMs !== null) {
      showScore()
      recordBestTime(activeRound, lastDisplayedSeconds + misses * missPenaltySeconds)
      if (menuMode === 'trip') completeTripLevel()
    }
    runStartedAtMs = null
    phase = 'complete'
    clearMovement()
    roundStatus.textContent = 'Level complete'
    startButton.textContent = 'Play again'
    feedback.textContent = message
  }

  function revealCompletedBoard() {
    showRound()
    runStartedAtMs = null
    scorePanel.hidden = true
    for (const place of activeRound.places) place.outline.style.fill = place.color
    for (const landmark of activeRound.landmarks) landmark.marker.classList.add('placed')
    labelLayer.append(
      ...activeRound.places.map(place => place.text),
      ...activeRound.capitalPlaces.map(place => place.capitalText),
      ...activeRound.landmarks.map(landmark => landmark.text),
    )
    layoutLabels()

    phase = 'name'
    phaseTargets = activeRound.places
    if (activeRound.landmarks.length) {
      phase = 'landmark'
      phaseTargets = activeRound.landmarks
    } else if (activeRound.capitalPlaces.length) {
      phase = 'capital'
      phaseTargets = activeRound.capitalPlaces
    }
    targetIndex = phaseTargets.length
    updateProgress()
    completeRound('Board preview · No score')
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
    mapSources.replaceChildren(...activeRound.sources.filter(source => /^https?:\/\//i.test(source.url)).map(source => {
      const link = document.createElement('a')
      link.href = source.url
      link.textContent = source.label
      return link
    }))
    const pieceName = activeRound.pieceName ?? 'place'
    const capitalsText = activeRound.capitalPlaces.length ? ' and capitals' : ''
    instructions.textContent = (playerSettings.expertMode
      ? `Match each ${pieceName} shape, then type its name${activeRound.capitalPlaces.length ? ' and capital' : ''}.`
      : `Match the ${pieceName} shapes, then place their names${capitalsText}.`) +
      (activeRound.landmarks?.length ? ' Finish the round with its landmarks.' : '')
    phase = 'shape'
    targetIndex = 0
    phaseTargets = activeRound.places
    updateProgress()
    phase = 'ready'
    startButton.textContent = 'Start round'
    roundStatus.textContent = 'Ready'
    feedback.textContent = 'Press Start round or Space to begin.'
    showRound()
    startButton.focus()
  }

  function overlapsTarget(target) {
    const [targetSpaceX, targetSpaceY] = boardPosition([pieceX, pieceY], target, -1)
    if (phase === 'landmark' && target.polygons) {
      return matchesAreaTarget([targetSpaceX, targetSpaceY], target.polygons, target.dropTolerance)
    }
    if (phase === 'landmark' && target.courses) {
      return target.courses.some(course => nearCourse([targetSpaceX, targetSpaceY], course, 22))
    }
    if (phase === 'capital' || phase === 'landmark') {
      const [targetX, targetY] = phase === 'capital' ? target.capital.position : target.position
      return Math.hypot(targetSpaceX - targetX, targetSpaceY - targetY) < 2 * capitalRadius + capitalDropTolerance
    }
    const piece = phase === 'name' ? star : target.piece
    const translated = piece.map(polygon => polygon.map(ring =>
      ring.map(([px, py]) => [px + targetSpaceX, py + targetSpaceY]),
    ))
    return polygonClipping.intersection(target.polygons, translated).length > 0
  }

  function placePiece() {
    if (expertAnswerKind) return
    if (phase === 'ready' || phase === 'complete') {
      startRound()
      return
    }

    const target = phaseTargets[targetIndex]
    if (!overlapsTarget(target)) {
      misses += 1
      lastDisplayedSeconds = -1
      showScore()
      showMissPenalty(target)
      feedback.textContent = `Miss · +${missPenaltySeconds} seconds. Keep steering and try again.`
      return
    }

    if (phase === 'shape') {
      target.outline.style.fill = target.color
      if (playerSettings.expertMode) {
        fallingShape.removeAttribute('d')
        clearMovement()
        feedback.textContent = 'Shape matched.'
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
        feedback.textContent = `All shapes matched. Steer each star into the ${activeRound.pieceName ?? 'place'} it names.`
      } else {
        feedback.textContent = 'Shape matched. Here comes the next shape.'
      }
      updateProgress()
      spawnPiece()
      return
    }

    fallingMarker.style.display = 'none'
    if (phase === 'landmark') {
      target.marker.classList.add('placed')
      labelLayer.append(target.text)
    } else {
      labelLayer.append(phase === 'capital' ? target.capitalText : target.text)
    }
    layoutLabels()
    targetIndex += 1
    updateProgress()

    if (targetIndex === phaseTargets.length) {
      if (phase === 'name' && activeRound.capitalPlaces.length) {
        phase = 'capital'
        targetIndex = 0
        phaseTargets = shuffle(activeRound.capitalPlaces)
        roundStatus.textContent = 'Place the capitals'
        feedback.textContent = 'All names placed. Match each capital to its circled star.'
        updateProgress()
        spawnPiece()
        return
      }
      if (phase !== 'landmark' && startLandmarkPhase()) return
      const placedName = phase === 'capital' ? target.capital.name : target.name
      completeRound(`${placedName} placed. Round complete!`)
      return
    }

    feedback.textContent = phase === 'landmark' ? `${target.name} placed. Here comes the next landmark.` : phase === 'capital'
      ? `Correct. ${target.capital.name} placed. Here comes the next capital.`
      : `Correct. That’s ${target.name}. Here comes the next name.`
    spawnPiece()
  }

  function animate(now) {
    const frameSeconds = Math.min((now - lastFrameAtMs) / 1000, 0.05)
    lastFrameAtMs = now
    if (returnToTripAtMs !== null && now >= returnToTripAtMs) {
      showLevelMenu()
      ;(levelMenuEntries.get(nextTripLevel())?.button ?? selectedLevelButton).focus()
    }

    if (phase !== 'ready' && phase !== 'complete') showScore(now)
    if (phase !== 'ready' && phase !== 'complete' && !expertAnswerKind) {
      const direction = Number(pressedKeys.has('ArrowRight')) - Number(pressedKeys.has('ArrowLeft'))
      if (direction !== steeringDirection) steeringHeldSeconds = 0
      steeringDirection = direction
      steeringHeldSeconds = direction ? steeringHeldSeconds + frameSeconds : 0
      const steeringSpeed = Math.min(560, 110 + 820 * steeringHeldSeconds)
      const minX = boardLeft + (phase === 'shape' ? 8 : 20)
      const maxX = boardRight - (phase === 'shape' ? phaseTargets[targetIndex].width + 8 : 20)
      pieceX = Math.min(maxX, Math.max(minX, pieceX + direction * steeringSpeed * frameSeconds))
      const fastFall = pressedKeys.has('ArrowDown')
      fastFallHeldSeconds = fastFall ? fastFallHeldSeconds + frameSeconds : 0
      const baseFallSpeed = fallSpeeds[playerSettings.dropSpeed - 1]
      const fallSpeed = baseFallSpeed + (fastFall ? Math.min(354, 44 + 580 * fastFallHeldSeconds) : 0)
      pieceY += fallSpeed * frameSeconds
      if (pieceY >= boardHeight) {
        feedback.textContent = 'The same piece is falling again.'
        spawnPiece()
      }
      drawPiece()
    }

    requestAnimationFrame(animate)
  }

  function bestTimeFor(level) {
    if (sessionBestTimes.has(level.bestTimeKey)) return sessionBestTimes.get(level.bestTimeKey)
    try {
      const value = window.localStorage.getItem(`map-drop:best:${level.bestTimeKey}`)
      const seconds = Number(value)
      if (value !== null && Number.isSafeInteger(seconds) && seconds >= 0) return seconds
    } catch {
      // Private or embedded sessions can still keep best times in memory.
    }
    return null
  }

  function showBestTime(display, seconds) {
    display.hidden = seconds === null
    display.textContent = seconds === null ? '' : `Best ${formatTime(seconds)}`
  }

  function recordBestTime(level, seconds) {
    const display = bestTimeDisplays.get(level)
    if (!display) return
    const previousBest = bestTimeFor(level)
    if (previousBest !== null && seconds >= previousBest) return
    sessionBestTimes.set(level.bestTimeKey, seconds)
    try {
      window.localStorage.setItem(`map-drop:best:${level.bestTimeKey}`, String(seconds))
    } catch {
      // The current session still shows the new best.
    }
    showBestTime(display, seconds)
  }

  function createAtlasPreview(level) {
    const preview = document.createElementNS(svgNamespace, 'svg')
    preview.classList.add('atlas-preview')
    preview.setAttribute('aria-hidden', 'true')
    let left = Infinity
    let top = Infinity
    let right = -Infinity
    let bottom = -Infinity
    for (const place of level.places) {
      for (const [x, y] of place.polygons.flat(2)) {
        left = Math.min(left, x)
        top = Math.min(top, y)
        right = Math.max(right, x)
        bottom = Math.max(bottom, y)
      }
      const outline = place.outline.cloneNode()
      outline.style.fill = place.color
      preview.append(outline)
    }
    for (const landmark of level.landmarks.filter(landmark => landmark.polygons || landmark.courses)) {
      for (const [x, y] of landmark.polygons?.flat(2) ?? landmark.courses.flat()) {
        left = Math.min(left, x)
        top = Math.min(top, y)
        right = Math.max(right, x)
        bottom = Math.max(bottom, y)
      }
      preview.append(landmark.marker.cloneNode(true))
    }
    const padding = Math.max(right - left, bottom - top) * 0.075
    preview.setAttribute('viewBox', `${left - padding} ${top - padding} ${right - left + 2 * padding} ${bottom - top + 2 * padding}`)
    return preview
  }

  function createAtlasMenu(atlas) {
    const section = document.createElement('section')
    section.className = 'atlas-menu'
    const map = document.createElementNS(svgNamespace, 'svg')
    map.classList.add('atlas-map')
    map.setAttribute('viewBox', '0 0 920 720')
    map.setAttribute('aria-hidden', 'true')
    for (const frame of atlas.insetFrames) {
      const outline = document.createElementNS(svgNamespace, 'rect')
      outline.classList.add('atlas-inset')
      for (const [attribute, value] of Object.entries(frame)) outline.setAttribute(attribute, value)
      map.append(outline)
    }
    const regionLayer = document.createElementNS(svgNamespace, 'g')
    const regionLabelLayer = document.createElementNS(svgNamespace, 'g')
    regionLabelLayer.classList.add('atlas-region-labels')
    map.append(regionLayer, regionLabelLayer)
    const sidebar = document.createElement('div')
    sidebar.className = 'atlas-sidebar'
    const heading = document.createElement('h2')
    heading.textContent = atlas.title
    const regionList = document.createElement('div')
    regionList.className = 'atlas-region-list'
    sidebar.append(heading, regionList)
    section.append(map, sidebar)
    levelCardList.before(section)
    return { regionLayer, regionLabelLayer, regionList, regionCount: 0 }
  }

  function addAtlasRegion(level, button) {
    const atlas = level.atlas
    if (!atlasMenus.has(atlas)) atlasMenus.set(atlas, createAtlasMenu(atlas))
    const menu = atlasMenus.get(atlas)
    const colors = ['#a6b990', '#deaf74', '#a2bfca', '#dca58f', '#c6afc4', '#d5c781']
    const color = colors[menu.regionCount % colors.length]
    menu.regionCount += 1

    const region = document.createElementNS(svgNamespace, 'g')
    region.classList.add('atlas-region')
    region.style.setProperty('--region-color', color)
    const places = level.places.map(place => atlas.placesById.get(place.id))
    for (const place of places) {
      const outline = document.createElementNS(svgNamespace, 'path')
      outline.setAttribute('d', pathData(place.polygons))
      outline.setAttribute('fill-rule', 'evenodd')
      region.append(outline)
    }
    const label = document.createElementNS(svgNamespace, 'text')
    const labelPlaces = level.places.filter(place => !place.inInset).map(place => atlas.placesById.get(place.id))
    const anchorPlaces = labelPlaces.length ? labelPlaces : places
    const labelPosition = anchorPlaces.reduce(([sumX, sumY], { label: [x, y] }) => [sumX + x, sumY + y], [0, 0])
    label.setAttribute('x', labelPosition[0] / anchorPlaces.length)
    label.setAttribute('y', labelPosition[1] / anchorPlaces.length)
    label.textContent = level.atlasLabel ?? level.title
    menu.regionLabelLayer.append(label)

    button.className = 'atlas-region-button'
    button.style.setProperty('--region-color', color)
    const highlight = active => {
      region.classList.toggle('is-highlighted', active)
      button.classList.toggle('is-highlighted', active)
    }
    region.addEventListener('click', () => { if (!button.disabled) button.click() })
    for (const control of [region, button]) {
      control.addEventListener('pointerenter', () => highlight(true))
      control.addEventListener('pointerleave', () => highlight(false))
    }
    button.addEventListener('focus', () => highlight(true))
    button.addEventListener('blur', () => highlight(false))
    menu.regionLayer.append(region)
    menu.regionList.append(button)
    return region
  }

  window.addEventListener('keydown', event => {
    if (gameView.hidden || event.target?.closest?.('input')) return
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
  window.addEventListener('keyup', event => releaseMovement(event.key))
  window.addEventListener('blur', () => {
    clearMovement()
    completionKeyIndex = 0
  })
  startButton.addEventListener('click', () => {
    startRound()
    startButton.blur()
  })
  root.querySelector('#place').addEventListener('click', placePiece)
  expertAnswerForm.addEventListener('submit', submitExpertAnswer)

  for (const button of root.querySelectorAll('[data-steer]')) {
    button.addEventListener('pointerdown', event => {
      button.setPointerCapture(event.pointerId)
      pressedKeys.add(button.dataset.steer)
    })
    button.addEventListener('lostpointercapture', () => releaseMovement(button.dataset.steer))
  }

  for (const level of rounds) {
    level.places.forEach(preparePlace)
    level.capitalPlaces = level.places.filter(place => place.capital)
    level.landmarks?.forEach(prepareLandmark)

    const button = document.createElement('button')
    button.type = 'button'
    const compact = level.menuStyle === 'compact'
    button.className = compact ? 'practice-level' : 'level-card'
    const title = document.createElement('strong')
    title.textContent = level.title
    const detail = document.createElement('span')
    detail.textContent = level.summary ?? `${level.places.length} ${level.places.length === 1 ? level.pieceName ?? 'place' : level.piecePlural ?? 'places'}`
    if (compact) {
      button.append(title, detail)
      practiceLevels.hidden = false
      practiceLevels.append(button)
    } else {
      const caption = document.createElement('span')
      caption.className = 'atlas-caption'
      const details = document.createElement('span')
      details.className = 'atlas-details'
      const bestTime = document.createElement('span')
      bestTime.className = 'atlas-best'
      showBestTime(bestTime, bestTimeFor(level))
      bestTimeDisplays.set(level, bestTime)
      details.append(detail, bestTime)
      caption.append(title, details)
      if (level.atlas) {
        button.append(caption)
        levelMenuEntries.set(level, { button, region: addAtlasRegion(level, button) })
      } else {
        button.append(createAtlasPreview(level), caption)
        levelCardList.append(button)
        levelMenuEntries.set(level, { button })
      }
    }
    button.addEventListener('click', () => { if (!button.disabled) selectRound(level, button) })
  }

  backToMapButton.addEventListener('click', () => {
    showLevelMenu()
    selectedLevelButton.focus()
  })
  const roadTripButton = root.querySelector('#open-road-trip')
  roadTripButton.disabled = tripLevels.length === 0
  roadTripButton.addEventListener('click', () => {
    showLevelMenu('trip')
    const firstLevel = nextTripLevel() ?? tripLevels[0]
    levelMenuEntries.get(firstLevel)?.button.focus()
  })
  const levelSelectButton = root.querySelector('#open-level-select')
  levelSelectButton.addEventListener('click', () => {
    showLevelMenu('select')
    root.querySelector('#back-to-main-menu').focus()
  })
  root.querySelector('#back-to-main-menu').addEventListener('click', () => {
    levelMenu.hidden = true
    mainMenu.hidden = false
    ;(menuMode === 'trip' ? roadTripButton : levelSelectButton).focus()
  })
  settingsButton.addEventListener('click', () => {
    showPlayerSettings()
    mainMenu.hidden = true
    settingsMenu.hidden = false
    dropSpeedInput.focus()
  })
  root.querySelector('#settings-back').addEventListener('click', () => {
    settingsMenu.hidden = true
    mainMenu.hidden = false
    settingsButton.focus()
  })
  dropSpeedInput.addEventListener('input', savePlayerSettings)
  expertModeInput.addEventListener('change', savePlayerSettings)
  retroModeInput.addEventListener('change', savePlayerSettings)
  updateLevelMenu()
  new ResizeObserver(updateBoardViewport).observe(board)
  requestAnimationFrame(animate)
}
