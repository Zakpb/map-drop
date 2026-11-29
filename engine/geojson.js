export function placesFromGeoJSON(collection, readPlaceMetadata = feature => ({
  id: feature.id ?? feature.properties?.id ?? feature.properties?.name,
  name: feature.properties?.name,
  shortName: feature.properties?.shortName,
  capital: feature.properties?.capital,
  capitals: feature.properties?.capitals,
})) {
  if (collection?.type !== 'FeatureCollection') {
    throw new Error('Expected a GeoJSON FeatureCollection for place boundaries.')
  }
  const placesById = new Map()
  for (const feature of collection.features) {
    const { id, name, ...placeMetadata } = readPlaceMetadata(feature) ?? {}
    const { type, coordinates } = feature.geometry ?? {}
    if (id == null || !name || placesById.has(String(id))) {
      throw new Error(`Each place needs a unique ID and a name: ${name ?? id ?? 'unnamed feature'}`)
    }
    if ((type !== 'Polygon' && type !== 'MultiPolygon') || !coordinates?.length) {
      throw new Error(`Place "${name}" needs a Polygon or MultiPolygon boundary.`)
    }
    placesById.set(String(id), { ...placeMetadata, name, polygons: type === 'Polygon' ? [coordinates] : coordinates })
  }
  return Object.fromEntries(placesById)
}
