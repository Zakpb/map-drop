import { placesFromGeoJSON } from './geojson.js'
import { buildRound } from './region-board.js'

function buildAtlas(atlas, definitions, places) {
  const insetIds = new Set((atlas.insets ?? []).flatMap(inset => inset.ids))
  const selectedIds = [...new Set(definitions.flatMap(definition => definition.ids ?? Object.keys(places)))]
  const panels = [
    { ids: selectedIds.filter(id => !insetIds.has(id)), frame: atlas.frame },
    ...(atlas.insets ?? []),
  ]
  const projectedPlaces = panels.flatMap(({ ids, frame }) =>
    ids.length ? buildRound({ title: atlas.title, ids, layout: { frame } }, places).places : [],
  )
  return {
    title: atlas.title,
    placesById: new Map(projectedPlaces.map(place => [place.id, place])),
    insetFrames: (atlas.insets ?? []).map(inset => inset.frame),
  }
}

export function buildLevelPack({ folder, manifest, boundaries, landmarks = {} }) {
  const places = placesFromGeoJSON(boundaries)
  const definitions = manifest.rounds ?? [manifest]
  const atlas = manifest.atlas && buildAtlas(manifest.atlas, definitions, places)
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
    return {
      ...board,
      sources: manifest.sources ?? [],
      menuStyle: definition.menuStyle,
      atlas,
      atlasLabel: definition.atlasLabel,
      bestTimeKey: JSON.stringify([manifest.id ?? folder ?? '', definition.id ?? title]),
    }
  })
}
