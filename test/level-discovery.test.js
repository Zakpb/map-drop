import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createServer } from 'vite'
import { buildLevelPack } from '../engine/level-pack.js'

const boundaryFile = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    id: 'demo',
    properties: { name: 'Demo District' },
    geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]] },
  }],
}

async function loadDiscoveryFixture(context, folders) {
  const root = mkdtempSync(join(tmpdir(), 'map-drop-discovery-'))
  const cacheDirectory = join(root, '.vite')
  const files = []
  const directories = [root]
  let server
  context.after(async () => {
    await server?.close()
    for (const file of files) unlinkSync(file)
    if (existsSync(cacheDirectory)) rmdirSync(cacheDirectory)
    for (const directory of directories.reverse()) rmdirSync(directory)
  })
  const discoveryFile = join(root, 'discover.js')
  copyFileSync(new URL('../levels/discover.js', import.meta.url), discoveryFile)
  files.push(discoveryFile)
  for (const [folder, assets] of Object.entries(folders)) {
    const directory = join(root, folder)
    mkdirSync(directory)
    directories.push(directory)
    for (const [name, data] of Object.entries(assets)) {
      const file = join(directory, name)
      writeFileSync(file, JSON.stringify(data))
      files.push(file)
    }
  }
  server = await createServer({
    root, configFile: false, cacheDir: cacheDirectory, logLevel: 'silent',
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, watch: null },
  })
  return server.ssrLoadModule('/discover.js')
}

test('discovers two-file levels automatically, loads optional landmarks, and orders Debug last', async context => {
  const { packs } = await loadDiscoveryFixture(context, {
    'new-region': { 'level.json': { title: 'New Region' }, 'boundaries.geojson': boundaryFile },
    'first-pack': {
      'level.json': { title: 'First Pack', order: 0, landmarks: ['river'] },
      'boundaries.geojson': boundaryFile,
      'landmarks.json': { river: { name: 'Demo River', course: [[0.2, 0.5], [0.8, 0.5]] } },
    },
    'debug-pack': { 'level.json': { title: 'Debug', menuLast: true, order: -1 }, 'boundaries.geojson': boundaryFile },
  })
  assert.deepEqual(packs.map(pack => pack.manifest.title), ['First Pack', 'New Region', 'Debug'])
  const [first, newRegion, debug] = packs.flatMap(buildLevelPack)
  assert.equal(first.landmarks[0].name, 'Demo River')
  assert.equal(first.landmarks[0].courses[0].length, 2)
  assert.equal(newRegion.places[0].name, 'Demo District')
  assert.deepEqual(newRegion.landmarks, [])
  assert.notEqual(newRegion.bestTimeKey, debug.bestTimeKey)
})

test('reports the folder when a discovered level has no boundaries file', async context => {
  await assert.rejects(
    loadDiscoveryFixture(context, { 'missing-map': { 'level.json': { title: 'Missing Map' } } }),
    /Missing boundaries\.geojson in \.\/missing-map/,
  )
})
