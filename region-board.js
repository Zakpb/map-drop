const colors = ['#8ee0bc', '#f3b66c', '#aebaff', '#79c6e8', '#f3a5ad', '#dfcd83', '#c5a9e9']

function bounds(points) {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const [x, y] of points) {
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = Math.max(bottom, y)
  }
  return { left, top, right, bottom }
}

function labelPosition(polygons) {
  // Use the widest crossing near the middle of the largest land mass.
  const landMasses = polygons.map(rings => ({ rings, ...bounds(rings[0]) }))
  const area = ({ left, top, right, bottom }) => (right - left) * (bottom - top)
  const largest = landMasses.reduce((current, polygon) => area(polygon) > area(current) ? polygon : current)
  const { rings, top, bottom } = largest
  let bestWidth = 0
  let position = rings[0][0]
  for (const fraction of [0.5, 0.4, 0.6, 0.3, 0.7]) {
    const y = top + (bottom - top) * fraction
    const crossings = []
    for (const ring of rings) {
      for (let index = 1; index < ring.length; index += 1) {
        const [x1, y1] = ring[index - 1]
        const [x2, y2] = ring[index]
        if ((y1 > y) !== (y2 > y)) crossings.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
      }
    }
    crossings.sort((a, b) => a - b)
    for (let index = 0; index + 1 < crossings.length; index += 2) {
      const width = crossings[index + 1] - crossings[index]
      if (width > bestWidth) {
        bestWidth = width
        position = [crossings[index] + width / 2, y]
      }
    }
  }
  return position
}

function fitProjection(places, landmarks, frame) {
  const points = places.flatMap(place => place.polygons.flat(2))
  // Unwrap longitudes relative to the map, including regions that cross 180°.
  const origin = points[0][0]
  const latitudeScale = Math.cos((points.reduce((sum, point) => sum + point[1], 0) / points.length) * Math.PI / 180)
  const flatten = ([longitude, latitude]) => [(((longitude - origin + 540) % 360) - 180) * latitudeScale, -latitude]
  const { left, top, right, bottom } = bounds([
    ...points.map(flatten),
    ...places.filter(place => place.capital).map(place => flatten(place.capital.coordinates)),
    ...landmarks.flatMap(({ polygons, course, coordinates }) =>
      (polygons?.flat(2) ?? course ?? [coordinates]).map(flatten),
    ),
  ])
  const scale = Math.min(frame.width / (right - left), frame.height / (bottom - top))
  return coordinates => {
    const [x, y] = flatten(coordinates)
    return [
      frame.x + frame.width / 2 + (x - (left + right) / 2) * scale,
      frame.y + frame.height / 2 + (y - (top + bottom) / 2) * scale,
    ]
  }
}

function preparePanel(places, landmarks, frame, layout) {
  const project = layout.coordinateSpace === 'board' ? coordinates => coordinates : fitProjection(places, landmarks, frame)
  const projectPolygons = polygons => polygons.map(polygon => polygon.map(ring => ring.map(project)))
  const fitted = places.map(place => {
    const tuning = layout.places?.[place.id]
    const polygons = projectPolygons(place.polygons)
    return {
      ...place,
      polygons,
      label: labelPosition(polygons),
      labelOptions: tuning?.label,
      spawn: tuning?.spawn ?? 460,
      color: tuning?.color,
      capital: place.capital && {
        ...place.capital,
        position: project(place.capital.coordinates),
        labelOptions: tuning?.capitalLabel,
      },
    }
  })
  return {
    places: fitted,
    landmarks: landmarks.map(landmark => {
      const tuning = layout.landmarks?.[landmark.id ?? landmark.name]
      const kind = landmark.kind ?? (landmark.course ? 'river' : landmark.polygons ? 'lake' : 'point')
      const prepared = { ...landmark, kind, spawn: tuning?.spawn ?? 460, labelOptions: tuning?.label }
      if (landmark.polygons) {
        const polygons = projectPolygons(landmark.polygons)
        return { ...prepared, polygons, label: labelPosition(polygons) }
      }
      if (landmark.course) {
        const course = landmark.course.map(project)
        const label = course[Math.floor(course.length / 2)]
        return { ...prepared, course, label }
      }
      return { ...prepared, position: project(landmark.coordinates) }
    }),
  }
}

export function buildRound(round, places) {
  const layout = round.layout ?? {}
  const selected = new Map((round.ids ?? Object.keys(places)).map(id => [String(id), places[id]]))
  if (!selected.size || [...selected.values()].some(place => !place?.polygons?.length)) {
    throw new Error(`Level "${round.title}" needs valid boundaries for every selected place.`)
  }
  const insetIds = new Set((round.inset?.ids ?? []).map(String))
  if (round.inset && (!insetIds.size || [...insetIds].some(id => !selected.has(id)))) {
    throw new Error(`Inset in "${round.title}" needs place IDs selected by the level.`)
  }
  const inset = round.inset && { x: 30, y: 405, size: 216, ...layout.inset }
  const entries = [...selected].map(([id, place]) => ({ ...place, id }))
  const main = entries.filter(place => !insetIds.has(place.id))
  const mainX = inset ? 272 : 72
  const frame = layout.frame ?? { x: mainX, y: 157, width: 848 - mainX, height: 524 }
  const fitted = main.length
    ? preparePanel(main, round.landmarks ?? [], frame, layout)
    : { places: [], landmarks: [] }
  if (!main.length && round.landmarks?.length) {
    throw new Error(`Move landmarks in "${round.title}" into its inset or add a main-panel place.`)
  }
  if (inset) {
    const insetMap = preparePanel(entries.filter(place => insetIds.has(place.id)), round.inset.landmarks ?? [], {
      x: inset.x + 14, y: inset.y + 14, width: inset.size - 28, height: inset.size - 28,
    }, layout)
    fitted.places.push(...insetMap.places)
    fitted.landmarks.push(...insetMap.landmarks)
  }
  return {
    title: round.title,
    summary: round.summary,
    pieceName: round.pieceName,
    piecePlural: round.piecePlural,
    labelStyle: round.labelStyle,
    inset,
    places: fitted.places.map((place, index) => ({ ...place, color: place.color ?? colors[index % colors.length] })),
    landmarks: fitted.landmarks,
  }
}
