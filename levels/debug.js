import boundaries from './assets/boundaries.json'
import rivers from './assets/rivers.json'

// The prototype's outlines already use board coordinates. Align its other
// assets to the same coordinates before passing them to the board builder.
function project([longitude, latitude]) {
  return [500.72 + (longitude + 117.026) * 49.02, 658.7 - (latitude - 42) * 70.03]
}

export const debugPlaces = {
  OR: { name: 'Oregon', polygons: boundaries.Oregon, capital: { name: 'Salem', coordinates: project([-123.0230068, 44.9238996]) } },
  WA: { name: 'Washington', polygons: boundaries.Washington, capital: { name: 'Olympia', coordinates: project([-122.8950005, 47.0406042]) } },
  ID: { name: 'Idaho', polygons: boundaries.Idaho, capital: { name: 'Boise', coordinates: project([-116.2298173, 43.5993346]) } },
}

export const debugBoard = {
  title: 'Debug Board',
  summary: 'Three-state test board',
  pieceName: 'state',
  labelStyle: 'large',
  ids: ['OR', 'WA', 'ID'],
  landmarks: [
    { name: 'Columbia River', kind: 'river', course: rivers['Columbia River'].map(project) },
    { name: 'Snake River', kind: 'river', course: rivers['Snake River'].map(project) },
    { name: 'Crater Lake', kind: 'lake', coordinates: project([-122.08919, 42.97568]) },
    { name: 'Mount Rainier', kind: 'mountain', coordinates: project([-121.76, 46.85306]) },
  ],
  layout: {
    coordinateSpace: 'board',
    places: {
      OR: { color: '#f3b66c', spawn: 515, label: { position: [331, 525] } },
      WA: { color: '#8ee0bc', spawn: 530, label: { position: [332, 282] } },
      ID: { color: '#aebaff', spawn: 440, label: { position: [675, 549] } },
    },
    landmarks: {
      'Columbia River': { spawn: 435, label: { position: [373, 207], side: 'center' } },
      'Snake River': { spawn: 400, label: { position: [661, 642], side: 'center' } },
      'Crater Lake': { spawn: 430 },
      'Mount Rainier': { spawn: 470 },
    },
  },
}
