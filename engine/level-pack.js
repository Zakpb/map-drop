import { placesFromGeoJSON } from './geojson.js'
import { buildRound } from './region-board.js'

export function buildLevelPack({ manifest, boundaries, landmarks = {} }) {
  const places = placesFromGeoJSON(boundaries)
  const definitions = manifest.rounds ?? [manifest]
  const resolveLandmarks = (ids = [], title) => ids.map(id => {
    if (!Object.hasOwn(landmarks, id)) throw new Error(`Level "${title}" references an unknown landmark "${id}".`)
    return landmarks[id]
  })

  return definitions.map(definition => {
    const { title, inset } = definition
    if (!title) throw new Error('Each level needs a title.')
    const board = buildRound({
      ...definition,
      landmarks: resolveLandmarks(definition.landmarks, title),
      inset: inset && { ...inset, landmarks: resolveLandmarks(inset.landmarks, title) },
    }, places)
    return { ...board, sources: manifest.sources ?? [] }
  })
}
