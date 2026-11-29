const placeColors = ['#b6c7a0', '#e5bb82', '#c6bdd5', '#b1cad4', '#e2afa1', '#ded29a', '#cab3c6']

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
  const referenceLongitude = points[0][0]
  const averageLatitude = points.reduce((sum, point) => sum + point[1], 0) / points.length
  const longitudeScale = Math.cos(averageLatitude * Math.PI / 180)
  const projectToPlane = ([longitude, latitude]) => [
    (((longitude - referenceLongitude + 540) % 360) - 180) * longitudeScale,
    -latitude,
  ]
  const { left, top, right, bottom } = bounds([
    ...points.map(projectToPlane),
    ...places.flatMap(place => place.capitals.map(capital => projectToPlane(capital.coordinates))),
    ...landmarks.flatMap(({ polygons, course, courses, coordinates }) =>
      (polygons?.flat(2) ?? courses?.flat() ?? course ?? [coordinates]).map(projectToPlane),
    ),
  ])
  const scale = Math.min(frame.width / (right - left), frame.height / (bottom - top))
  return coordinates => {
    const [x, y] = projectToPlane(coordinates)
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
      capitals: place.capitals.map(capital => ({
        ...capital,
        position: project(capital.coordinates),
        spawn: tuning?.spawn ?? 460,
        labelOptions: tuning?.capitalLabels?.[capital.id ?? capital.name] ?? tuning?.capitalLabel,
      })),
    }
  })
  return {
    places: fitted,
    landmarks: landmarks.map(landmark => {
      const tuning = layout.landmarks?.[landmark.id ?? landmark.name]
      const lines = landmark.courses ?? (landmark.course ? [landmark.course] : null)
      const kind = landmark.kind ?? (lines ? 'river' : landmark.polygons ? 'lake' : 'point')
      const prepared = { ...landmark, kind, spawn: tuning?.spawn ?? 460, labelOptions: tuning?.label }
      if (landmark.polygons) {
        const polygons = projectPolygons(landmark.polygons)
        return { ...prepared, polygons, label: labelPosition(polygons) }
      }
      if (lines) {
        const courses = lines.map(line => line.map(project))
        const courseWithMostPoints = courses.reduce((best, line) => line.length > best.length ? line : best)
        const label = courseWithMostPoints[Math.floor(courseWithMostPoints.length / 2)]
        return { ...prepared, courses, label }
      }
      return { ...prepared, position: project(landmark.coordinates) }
    }),
  }
}

export function buildRound(round, places) {
  const layout = round.layout ?? {}
  const selectedPlaces = new Map((round.ids ?? Object.keys(places)).map(id => [String(id), places[id]]))
  if (!selectedPlaces.size || [...selectedPlaces.values()].some(place => !place?.polygons?.length)) {
    throw new Error(`Level "${round.title}" needs valid boundaries for every selected place.`)
  }
  const insetIds = new Set((round.inset?.ids ?? []).map(String))
  if (round.inset && (!insetIds.size || [...insetIds].some(id => !selectedPlaces.has(id)))) {
    throw new Error(`Inset in "${round.title}" needs place IDs selected by the level.`)
  }
  const inset = round.inset && { x: 30, y: 405, size: 216, ...layout.inset }
  const placesWithIds = [...selectedPlaces].map(([id, { capital, capitals, ...place }]) => ({
    ...place, id, capitals: capitals ?? (capital ? [capital] : []),
  }))
  const mainPlaces = placesWithIds.filter(place => !insetIds.has(place.id))
  const mainX = inset ? 252 : 46
  const frame = layout.frame ?? { x: mainX, y: 127, width: 874 - mainX, height: 575 }
  const fitted = mainPlaces.length
    ? preparePanel(mainPlaces, round.landmarks ?? [], frame, layout)
    : { places: [], landmarks: [] }
  if (!mainPlaces.length && round.landmarks?.length) {
    throw new Error(`Move landmarks in "${round.title}" into its inset or add a main-panel place.`)
  }
  if (inset) {
    const insetMap = preparePanel(placesWithIds.filter(place => insetIds.has(place.id)), round.inset.landmarks ?? [], {
      x: inset.x + 14, y: inset.y + 14, width: inset.size - 28, height: inset.size - 28,
    }, layout)
    fitted.places.push(...insetMap.places.map(place => ({
      ...place, inInset: true, capitals: place.capitals.map(capital => ({ ...capital, inInset: true })),
    })))
    fitted.landmarks.push(...insetMap.landmarks.map(landmark => ({ ...landmark, inInset: true })))
  }
  return {
    title: round.title,
    summary: round.summary,
    pieceName: round.pieceName,
    piecePlural: round.piecePlural,
    labelStyle: round.labelStyle,
    inset,
    places: fitted.places.map((place, index) => ({ ...place, color: place.color ?? placeColors[index % placeColors.length] })),
    landmarks: fitted.landmarks,
  }
}
