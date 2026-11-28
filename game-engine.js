import polygonClipping from 'polygon-clipping'

export function mountGame(rounds) {
  const width = 920
  const height = 720
  const pieceScale = 0.23
  const capitalRadius = 12
  const capitalDropTolerance = 6
  const svg = 'http://www.w3.org/2000/svg'
  const map = document.querySelector('#map')
  const insetLayer = document.querySelector('#inset')
  const menu = document.querySelector('#level-menu')
  const layout = document.querySelector('#level')
  const levelList = document.querySelector('#level-list')
  const instructions = document.querySelector('.instructions')
  let activeButton
  const capitals = document.querySelector('#capitals')
  const landmarks = document.querySelector('#landmarks')
  const labels = document.querySelector('#labels')
  const labelLeaders = document.querySelector('#label-leaders')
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
  let round
  let order = []
  let phase = 'ready'
  let x = 0
  let y = 0
  let lastFrame = 0
  let fallingLabelHalfWidth = 0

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
    point: 'M6 0a6 6 0 1 1-12 0a6 6 0 1 1 12 0Z',
    mountain: 'M-11 6L0-6L11 6',
    river: 'M-12 0Q-6-8 0 0T12 0',
    lake: 'M-12 0a12 7 0 1 0 24 0a12 7 0 1 0-24 0ZM-8 0Q-4-5 0 0T8 0',
  }
  const fallingLandmark = document.createElementNS(svg, 'path')
  fallingLandmark.classList.add('landmark-marker')
  namePiece.prepend(fallingLandmark)

  function riverPath(points) {
    return `M${points.join('L')}`
  }

  function prepareLandmark(landmark) {
    landmark.marker = document.createElementNS(svg, 'path')
    landmark.marker.classList.add('landmark-marker')
    landmark.marker.setAttribute('data-kind', landmark.kind)
    landmark.fallingPath = landmarkIcons[landmark.kind] ?? landmarkIcons.point
    if (landmark.polygons) {
      landmark.marker.classList.add('landmark-outline')
      landmark.marker.setAttribute('d', pathData(landmark.polygons))
      landmark.marker.setAttribute('fill-rule', 'evenodd')
    } else if (landmark.course) {
      landmark.marker.setAttribute('d', riverPath(landmark.course))
    } else {
      landmark.marker.setAttribute('d', landmark.fallingPath)
      landmark.marker.setAttribute('transform', `translate(${landmark.position.join(' ')})`)
    }
    const [labelX, labelY] = landmark.label ?? [landmark.position[0], landmark.position[1] + 27]
    landmark.text = document.createElementNS(svg, 'text')
    landmark.text.classList.add('landmark-label')
    landmark.text.setAttribute('x', labelX)
    landmark.text.setAttribute('y', labelY)
    landmark.text.textContent = landmark.labelOptions?.text ?? landmark.name
  }

  function preparePlace(item) {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    for (const [px, py] of item.polygons.flat(2)) {
      minX = Math.min(minX, px)
      minY = Math.min(minY, py)
      maxX = Math.max(maxX, px)
    }
    item.width = (maxX - minX) * pieceScale
    item.piece = item.polygons.map(polygon => polygon.map(ring =>
      ring.map(([px, py]) => [(px - minX) * pieceScale, (py - minY) * pieceScale]),
    ))

    item.outline = document.createElementNS(svg, 'path')
    item.outline.setAttribute('d', pathData(item.polygons))
    item.outline.setAttribute('fill-rule', 'evenodd')
    item.outline.classList.add('place-boundary')
    if (item.capital) {
      const [capitalX, capitalY] = item.capital.position
      item.capitalMarker = capitalMarker()
      item.capitalMarker.setAttribute('transform', `translate(${capitalX} ${capitalY})`)
      item.capitalText = document.createElementNS(svg, 'text')
      item.capitalText.classList.add('capital-label')
      item.capitalText.setAttribute('x', capitalX + 17)
      item.capitalText.setAttribute('y', capitalY + 6)
      item.capitalText.textContent = item.capital.labelOptions?.text ?? item.capital.name
    }

    item.text = document.createElementNS(svg, 'text')
    item.text.setAttribute('x', item.label[0])
    item.text.setAttribute('y', item.label[1])
    item.text.textContent = item.labelOptions?.text ?? item.shortName ?? item.name
  }

  function layoutLabels() {
    const landmarks = round.landmarks ?? []
    const occupied = [
      ...round.capitalPlaces.map(place => place.capital.position),
      ...landmarks.filter(landmark => landmark.position).map(landmark => landmark.position),
    ].map(([x, y]) => [x - 15, y - 15, x + 15, y + 15])
    const entries = [
      ...round.places.map(place => ({ text: place.text, anchor: place.label, side: 'center', options: place.labelOptions })),
      ...round.capitalPlaces.map(place => ({
        text: place.capitalText, anchor: place.capital.position, side: 'right', options: place.capital.labelOptions,
      })),
      ...landmarks.map(landmark => ({
        text: landmark.text,
        anchor: landmark.position ?? landmark.label,
        side: landmark.position ? 'below' : landmark.course ? 'above' : 'center',
        options: landmark.labelOptions,
      })),
    ]
    labelLeaders.replaceChildren()
    for (const { text, anchor: [ax, ay], side: defaultSide, options } of entries) {
      if (!labels.contains(text)) continue
      const [preferredX, preferredY] = options?.position ?? [ax, ay]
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
      const preferred = [side, ...Object.keys(directions).filter(direction => direction !== side && direction !== 'center')]
      let position
      for (const gap of [17, 25, 35, 49, 68, 92, 125]) {
        const distanceX = halfWidth + gap
        const distanceY = halfHeight + gap
        const offsets = preferred.map(direction => {
          const [dx, dy] = directions[direction]
          return [dx * distanceX, dy * distanceY]
        })
        offsets.push([distanceX, -distanceY], [-distanceX, -distanceY], [distanceX, distanceY], [-distanceX, distanceY])
        position = offsets.find(([dx, dy]) => {
          const left = preferredX + dx - halfWidth
          const top = preferredY + dy - halfHeight
          const right = preferredX + dx + halfWidth
          const bottom = preferredY + dy + halfHeight
          return left >= 8 && right <= width - 8 && top >= 138 && bottom <= height - 8
            && occupied.every(([x1, y1, x2, y2]) => right <= x1 || left >= x2 || bottom <= y1 || top >= y2)
        })
        if (position) break
      }
      const [dx, dy] = position ?? [0, 0]
      const x = Math.max(8 + halfWidth, Math.min(width - 8 - halfWidth, preferredX + dx))
      const y = Math.max(138 + halfHeight, Math.min(height - 8 - halfHeight, preferredY + dy))
      text.setAttribute('x', x - offsetX)
      text.setAttribute('y', y - offsetY)
      occupied.push([x - halfWidth, y - halfHeight, x + halfWidth, y + halfHeight])

      const edgeX = Math.max(x - halfWidth, Math.min(x + halfWidth, ax))
      const edgeY = Math.max(y - halfHeight, Math.min(y + halfHeight, ay))
      const distance = Math.hypot(edgeX - ax, edgeY - ay)
      if (distance > 24 && options?.leader !== false) {
        const line = document.createElementNS(svg, 'line')
        const start = defaultSide === 'center' ? 0 : 13 / distance
        line.setAttribute('x1', ax + (edgeX - ax) * start)
        line.setAttribute('y1', ay + (edgeY - ay) * start)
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
    const piece = phase === 'shape' ? silhouette : namePiece
    piece.setAttribute('transform', `translate(${x} ${y})`)
    if (phase !== 'shape') {
      nameText.setAttribute('x', Math.max(fallingLabelHalfWidth, Math.min(width - fallingLabelHalfWidth, x)) - x)
    }
  }

  function spawnPiece() {
    const item = order[index]
    if (phase !== 'shape') {
      x = item.spawn
      y = 62
      nameText.textContent = phase === 'capital' ? item.capital.name : item.name
      namePiece.classList.toggle('capital-piece', phase === 'capital')
      namePiece.classList.toggle('landmark-piece', phase === 'landmark')
      if (phase === 'landmark') {
        fallingLandmark.setAttribute('d', item.fallingPath)
        fallingLandmark.setAttribute('data-kind', item.kind)
      }
      namePiece.style.removeProperty('display')
      fallingLabelHalfWidth = nameText.getComputedTextLength() / 2 + 8
    } else {
      x = item.spawn - item.width / 2
      y = 24
      silhouette.setAttribute('d', pathData(item.piece))
      silhouette.setAttribute('fill', item.color)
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

  function showInset(inset) {
    insetLayer.replaceChildren()
    if (!inset) return
    const frame = document.createElementNS(svg, 'rect')
    frame.setAttribute('x', inset.x)
    frame.setAttribute('y', inset.y)
    frame.setAttribute('width', inset.size)
    frame.setAttribute('height', inset.size)
    insetLayer.append(frame)
  }

  function showRound() {
    map.replaceChildren(...round.places.map(place => place.outline))
    capitals.replaceChildren(...round.capitalPlaces.map(place => place.capitalMarker))
    const roundLandmarks = round.landmarks ?? []
    for (const landmark of roundLandmarks) landmark.marker.classList.remove('placed')
    landmarks.replaceChildren(...roundLandmarks.map(landmark => landmark.marker))
    showInset(round.inset)
    labels.replaceChildren()
    labelLeaders.replaceChildren()
    namePiece.style.display = 'none'
    silhouette.removeAttribute('d')
    for (const place of round.places) place.outline.style.removeProperty('fill')
    pressed.clear()
  }

  function startRound() {
    showRound()
    index = 0
    order = shuffle(round.places)
    phase = 'shape'
    start.textContent = 'Restart round'
    activity.textContent = 'Match the shapes'
    feedback.textContent = 'Find the matching outline.'
    updateProgress()
    spawnPiece()
  }

  function selectRound(selected, button) {
    round = selected
    activeButton = button
    menu.hidden = true
    layout.hidden = false
    layout.classList.toggle('large-labels', round.labelStyle === 'large')
    roundTitle.textContent = round.title
    const pieceName = round.pieceName ?? 'place'
    const capitalsText = round.capitalPlaces.length ? ' and capitals' : ''
    instructions.textContent = `Match the ${pieceName} shapes, then place their names${capitalsText}.` +
      (round.landmarks?.length ? ' Finish the round with its landmarks.' : '')
    phase = 'shape'
    index = 0
    order = round.places
    updateProgress()
    phase = 'ready'
    start.textContent = 'Start round'
    activity.textContent = 'Ready'
    feedback.textContent = 'Press Start round or Space to begin.'
    showRound()
    start.focus()
  }

  function pointInRing([x, y], ring) {
    let inside = false
    for (let index = 1; index < ring.length; index += 1) {
      const [x1, y1] = ring[index - 1]
      const [x2, y2] = ring[index]
      if ((y1 > y) !== (y2 > y) && x < x1 + (y - y1) * (x2 - x1) / (y2 - y1)) inside = !inside
    }
    return inside
  }

  function overlapsTarget(item) {
    if (phase === 'landmark' && item.polygons) {
      const point = [x, y]
      return item.polygons.some(([shore, ...islands]) =>
        pointInRing(point, shore) && !islands.some(island => pointInRing(point, island)),
      )
    }
    if (phase === 'landmark' && item.course) {
      return item.course.slice(1).some(([endX, endY], index) => {
        const [startX, startY] = item.course[index]
        const dx = endX - startX
        const dy = endY - startY
        const lengthSquared = dx * dx + dy * dy
        const fraction = lengthSquared ? Math.max(0, Math.min(1, ((x - startX) * dx + (y - startY) * dy) / lengthSquared)) : 0
        return Math.hypot(x - startX - fraction * dx, y - startY - fraction * dy) < 22
      })
    }
    if (phase === 'capital' || phase === 'landmark') {
      const [targetX, targetY] = phase === 'capital' ? item.capital.position : item.position
      return Math.hypot(x - targetX, y - targetY) < 2 * capitalRadius + capitalDropTolerance
    }
    const piece = phase === 'name' ? star : item.piece
    const translated = piece.map(polygon => polygon.map(ring =>
      ring.map(([px, py]) => [px + x, py + y]),
    ))
    return polygonClipping.intersection(item.polygons, translated).length > 0
  }

  function placePiece() {
    if (phase === 'ready' || phase === 'complete') {
      startRound()
      return
    }

    const item = order[index]
    if (!overlapsTarget(item)) {
      feedback.textContent = 'Miss. Keep steering and try again.'
      return
    }

    if (phase === 'shape') {
      item.outline.style.fill = item.color
      index += 1
      if (index === order.length) {
        phase = 'name'
        index = 0
        order = shuffle(round.places)
        silhouette.removeAttribute('d')
        activity.textContent = 'Place the names'
        feedback.textContent = `All shapes matched. Steer each star into the ${round.pieceName ?? 'place'} it names.`
      } else {
        feedback.textContent = 'Shape matched. Here comes the next shape.'
      }
      updateProgress()
      spawnPiece()
      return
    }

    namePiece.style.display = 'none'
    if (phase === 'landmark') {
      item.marker.classList.add('placed')
      labels.append(item.text)
    } else {
      labels.append(phase === 'capital' ? item.capitalText : item.text)
    }
    layoutLabels()
    index += 1
    updateProgress()

    if (index === order.length) {
      if (phase === 'name' && round.capitalPlaces.length) {
        phase = 'capital'
        index = 0
        order = shuffle(round.capitalPlaces)
        activity.textContent = 'Place the capitals'
        feedback.textContent = 'All names placed. Match each capital to its circled star.'
        updateProgress()
        spawnPiece()
        return
      }
      const sectionLandmarks = round.landmarks
      if (phase !== 'landmark' && sectionLandmarks?.length) {
        phase = 'landmark'
        index = 0
        order = shuffle(sectionLandmarks)
        activity.textContent = 'Place the landmarks'
        feedback.textContent = 'Match each landmark to its outline, course, or symbol.'
        updateProgress()
        spawnPiece()
        return
      }
      const placedName = phase === 'capital' ? item.capital.name : item.name
      phase = 'complete'
      activity.textContent = 'Complete'
      start.textContent = 'Play again'
      feedback.textContent = `${placedName} placed. Round complete!`
      return
    }

    feedback.textContent = phase === 'landmark' ? `${item.name} placed. Here comes the next landmark.` : phase === 'capital'
      ? `Correct. ${item.capital.name} placed. Here comes the next capital.`
      : `Correct. That’s ${item.name}. Here comes the next name.`
    spawnPiece()
  }

  function animate(now) {
    const elapsed = Math.min((now - lastFrame) / 1000, 0.05)
    lastFrame = now

    if (phase !== 'ready' && phase !== 'complete') {
      const direction = Number(pressed.has('ArrowRight')) - Number(pressed.has('ArrowLeft'))
      const minX = phase === 'shape' ? 8 : 20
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
    if (layout.hidden) return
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

  for (const level of rounds) {
    level.places.forEach(preparePlace)
    level.capitalPlaces = level.places.filter(place => place.capital)
    level.landmarks?.forEach(prepareLandmark)

    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'level-card'
    const preview = document.createElementNS(svg, 'svg')
    preview.setAttribute('viewBox', '0 135 920 560')
    preview.setAttribute('aria-hidden', 'true')
    for (const place of level.places) {
      const outline = place.outline.cloneNode()
      outline.style.fill = place.color
      preview.append(outline)
    }
    const title = document.createElement('strong')
    title.textContent = level.title
    const detail = document.createElement('span')
    detail.textContent = level.summary ?? `${level.places.length} ${level.places.length === 1 ? level.pieceName ?? 'place' : level.piecePlural ?? 'places'}`
    button.append(preview, title, detail)
    button.addEventListener('click', () => selectRound(level, button))
    levelList.append(button)
  }

  document.querySelector('#back').addEventListener('click', () => {
    phase = 'ready'
    pressed.clear()
    layout.hidden = true
    menu.hidden = false
    activeButton.focus()
  })
  requestAnimationFrame(animate)
}
