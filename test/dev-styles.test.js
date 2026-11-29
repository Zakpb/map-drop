import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'vite'

test('Vite serves the app stylesheet and its referenced local assets in dev mode', async context => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  })
  context.after(() => server.close())
  await server.listen()
  const origin = server.resolvedUrls.local[0]

  async function readModule(path) {
    const response = await fetch(new URL(path, origin))
    const body = await response.text()
    assert.ok(response.ok, `${path} returned ${response.status}: ${body.slice(0, 400)}`)
    return body
  }

  const entryModule = await readModule('/main.js')
  const styleImports = [...entryModule.matchAll(/^\s*import\s+["']([^"']+\.css(?:\?[^"']*)?)["']/gm)]
  assert.ok(styleImports.length, 'Expected the app entry to import a stylesheet')
  const localAssets = new Set()
  for (const [, path] of styleImports) {
    const stylesheetModule = await readModule(path)
    for (const [, url] of stylesheetModule.matchAll(/url\(\s*(?:\\?["'])?(\/(?!\/)[^\s"'\\)]+)(?:\\?["'])?\s*\)/g)) {
      localAssets.add(url)
    }
  }

  assert.ok(localAssets.size, 'Expected the stylesheet to reference bundled artwork or fonts')
  for (const path of localAssets) {
    const response = await fetch(new URL(path, origin))
    assert.ok(response.ok, `${path} returned ${response.status}`)
    assert.ok((await response.arrayBuffer()).byteLength, `${path} must contain data`)
    assert.doesNotMatch(response.headers.get('content-type') ?? '', /^text\/html/i, `${path} must serve an asset instead of the app shell`)
  }
})
