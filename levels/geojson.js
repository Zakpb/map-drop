export function placesFromGeoJSON(collection, metadata = feature => ({
  id: feature.id ?? feature.properties?.id ?? feature.properties?.name,
  name: feature.properties?.name,
})) {
  if (collection?.type !== 'FeatureCollection') {
    throw new Error('Expected a GeoJSON FeatureCollection for place boundaries.')
  }
  const entries = new Map()
  for (const feature of collection.features) {
    const { id, name, ...details } = metadata(feature) ?? {}
    const { type, coordinates } = feature.geometry ?? {}
    if (id == null || !name || entries.has(String(id))) {
      throw new Error(`Each place needs a unique ID and a name: ${name ?? id ?? 'unnamed feature'}`)
    }
    if ((type !== 'Polygon' && type !== 'MultiPolygon') || !coordinates?.length) {
      throw new Error(`Place "${name}" needs a Polygon or MultiPolygon boundary.`)
    }
    entries.set(String(id), { ...details, name, polygons: type === 'Polygon' ? [coordinates] : coordinates })
  }
  return Object.fromEntries(entries)
}
