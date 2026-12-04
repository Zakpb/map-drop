const manifestsByPath = import.meta.env.DEV
  ? import.meta.glob('./*/level.json', { import: 'default', eager: true })
  : import.meta.glob(['./*/level.json', '!./debug/**'], { import: 'default', eager: true })
const boundaryTextByPath = import.meta.env.DEV
  ? import.meta.glob('./*/boundaries.geojson', { query: '?raw', import: 'default', eager: true })
  : import.meta.glob(['./*/boundaries.geojson', '!./debug/**'], { query: '?raw', import: 'default', eager: true })
const landmarksByPath = import.meta.env.DEV
  ? import.meta.glob('./*/landmarks.json', { import: 'default', eager: true })
  : import.meta.glob(['./*/landmarks.json', '!./debug/**'], { import: 'default', eager: true })

export const packs = Object.entries(manifestsByPath)
  .map(([manifestPath, manifest]) => {
    const folder = manifestPath.slice(0, -'/level.json'.length)
    const boundaryText = boundaryTextByPath[`${folder}/boundaries.geojson`]
    if (!boundaryText) throw new Error(`Missing boundaries.geojson in ${folder}.`)
    return {
      folder,
      manifest,
      boundaries: JSON.parse(boundaryText),
      landmarks: landmarksByPath[`${folder}/landmarks.json`],
    }
  })
  .sort((a, b) =>
    Number(Boolean(a.manifest.menuLast)) - Number(Boolean(b.manifest.menuLast)) ||
    (a.manifest.order ?? 100) - (b.manifest.order ?? 100) ||
    a.folder.localeCompare(b.folder),
  )
