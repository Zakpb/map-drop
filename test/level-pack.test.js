import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { matchesAreaTarget } from '../engine/drop-targets.js'
import { buildLevelPack } from '../engine/level-pack.js'

const readPackData = filename => JSON.parse(readFileSync(new URL(`../levels/united-states/${filename}`, import.meta.url), 'utf8'))
const unitedStates = buildLevelPack({
  manifest: readPackData('level.json'),
  boundaries: readPackData('boundaries.geojson'),
  landmarks: readPackData('landmarks.json'),
})

test('U.S. pack covers all 50 states once and retains its inset targets', () => {
  const places = unitedStates.flatMap(board => board.places)
  assert.equal(places.length, 50)
  assert.equal(new Set(places.map(place => place.id)).size, 50)
  assert.deepEqual(places.filter(place => place.inInset).map(place => place.id), ['AK', 'HI'])
  assert.ok(places.some(place => place.id === 'UT' && place.capitals[0]?.name === 'Salt Lake City'))
})

test('the revised eastern regions include their reassigned states and landmarks', () => {
  const [,, midwest, southeast, northeast] = unitedStates
  assert.equal(unitedStates.length, 5)
  assert.ok(midwest.places.some(place => place.id === 'MO'))
  assert.ok(midwest.landmarks.some(landmark => landmark.name === 'Lake of the Ozarks'))
  for (const id of ['KY', 'AR', 'LA', 'TN', 'MS', 'AL']) {
    assert.ok(southeast.places.some(place => place.id === id), id)
  }
  assert.ok(northeast.places.some(place => place.id === 'WV'))
  assert.ok(southeast.landmarks.some(landmark => landmark.name === 'Mount Magazine'))
  const mississippi = southeast.landmarks.find(landmark => landmark.name === 'Mississippi River')
  assert.ok(mississippi.courses.flat().every(([x, y]) => x >= 46 && x <= 874 && y >= 127 && y <= 703))
})

test('Great Salt Lake accepts a drop just outside its projected shoreline', () => {
  const west = unitedStates.find(board => board.title === 'West & Southwest')
  const lake = west.landmarks.find(landmark => landmark.name === 'Great Salt Lake')
  const westernShore = lake.polygons.flat(2).reduce((leftmost, point) => point[0] < leftmost[0] ? point : leftmost)
  const [shoreX, shoreY] = westernShore
  assert.ok(matchesAreaTarget(lake.label, lake.polygons))
  assert.equal(matchesAreaTarget([shoreX - 9, shoreY], lake.polygons), false)
  assert.ok(matchesAreaTarget([shoreX - 9, shoreY], lake.polygons, lake.dropTolerance))
  assert.equal(matchesAreaTarget([shoreX - 25, shoreY], lake.polygons, lake.dropTolerance), false)
})

test('named GeoJSON boundaries are sufficient to build a new board', () => {
  const boundaries = {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      id: 'example',
      properties: { name: 'Example Country' },
      geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]] },
    }],
  }
  const [board] = buildLevelPack({ manifest: { title: 'Example Region' }, boundaries })
  assert.equal(board.places[0].name, 'Example Country')
  assert.deepEqual(board.places[0].capitals, [])
  assert.deepEqual(board.landmarks, [])
  assert.throws(
    () => buildLevelPack({ manifest: { title: 'Example Region', landmarks: ['missing'] }, boundaries }),
    /unknown landmark "missing"/,
  )
})

test('rejects duplicate IDs, non-area boundaries, and missing level or inset IDs', () => {
  const boundaries = {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      id: 'demo',
      properties: { name: 'Demo Place' },
      geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]] },
    }],
  }
  const manifest = { title: 'Example Region' }
  const [feature] = boundaries.features
  assert.throws(() => buildLevelPack({
    manifest, boundaries: { ...boundaries, features: [feature, feature] },
  }), /unique ID/)
  assert.throws(() => buildLevelPack({
    manifest, boundaries: { ...boundaries, features: [{ ...feature, geometry: { type: 'Point', coordinates: [0, 0] } }] },
  }), /Polygon or MultiPolygon/)
  assert.throws(() => buildLevelPack({
    manifest: { ...manifest, ids: ['unknown'] }, boundaries,
  }), /valid boundaries/)
  assert.throws(() => buildLevelPack({
    manifest: { ...manifest, inset: { ids: ['unknown'] } }, boundaries,
  }), /Inset.*place IDs/)
})
