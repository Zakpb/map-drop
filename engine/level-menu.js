const svgNamespace = 'http://www.w3.org/2000/svg'

function pathData(polygons) {
  return polygons.flat().map(ring => `M${ring.join('L')}Z`).join('')
}

export function createLevelMenu(root, rounds, { onSelect, bestTimeFor, formatTime, signal }) {
  const levelCardList = root.querySelector('#level-list')
  const practiceLevels = root.querySelector('#practice-levels')
  const atlasMenus = new Map()
  const bestTimeDisplays = new Map()
  const levelMenuEntries = new Map()
  const listen = (element, event, handler) => element.addEventListener(event, handler, { signal })

  function showBestTime(display, seconds) {
    display.hidden = seconds === null
    display.textContent = seconds === null ? '' : `Best ${formatTime(seconds)}`
  }

  function createAtlasPreview(level) {
    const preview = document.createElementNS(svgNamespace, 'svg')
    preview.classList.add('atlas-preview')
    preview.setAttribute('aria-hidden', 'true')
    let left = Infinity
    let top = Infinity
    let right = -Infinity
    let bottom = -Infinity
    for (const place of level.places) {
      for (const [x, y] of place.polygons.flat(2)) {
        left = Math.min(left, x)
        top = Math.min(top, y)
        right = Math.max(right, x)
        bottom = Math.max(bottom, y)
      }
      const outline = place.outline.cloneNode()
      outline.style.fill = place.color
      preview.append(outline)
    }
    for (const landmark of level.landmarks.filter(landmark => landmark.polygons || landmark.courses)) {
      for (const [x, y] of landmark.polygons?.flat(2) ?? landmark.courses.flat()) {
        left = Math.min(left, x)
        top = Math.min(top, y)
        right = Math.max(right, x)
        bottom = Math.max(bottom, y)
      }
      preview.append(landmark.marker.cloneNode(true))
    }
    const padding = Math.max(right - left, bottom - top) * 0.075
    preview.setAttribute('viewBox', `${left - padding} ${top - padding} ${right - left + 2 * padding} ${bottom - top + 2 * padding}`)
    return preview
  }

  function createAtlasMenu(atlas) {
    const section = document.createElement('section')
    section.className = 'atlas-menu'
    const map = document.createElementNS(svgNamespace, 'svg')
    map.classList.add('atlas-map')
    map.setAttribute('viewBox', '0 0 920 720')
    map.setAttribute('aria-hidden', 'true')
    for (const frame of atlas.insetFrames) {
      const outline = document.createElementNS(svgNamespace, 'rect')
      outline.classList.add('atlas-inset')
      for (const [attribute, value] of Object.entries(frame)) outline.setAttribute(attribute, value)
      map.append(outline)
    }
    const regionLayer = document.createElementNS(svgNamespace, 'g')
    const regionLabelLayer = document.createElementNS(svgNamespace, 'g')
    regionLabelLayer.classList.add('atlas-region-labels')
    map.append(regionLayer, regionLabelLayer)
    const sidebar = document.createElement('div')
    sidebar.className = 'atlas-sidebar'
    const heading = document.createElement('h2')
    heading.textContent = atlas.title
    const regionList = document.createElement('div')
    regionList.className = 'atlas-region-list'
    sidebar.append(heading, regionList)
    section.append(map, sidebar)
    levelCardList.before(section)
    return { regionLayer, regionLabelLayer, regionList, regionCount: 0 }
  }

  function addAtlasRegion(level, button) {
    const atlas = level.atlas
    if (!atlasMenus.has(atlas)) atlasMenus.set(atlas, createAtlasMenu(atlas))
    const menu = atlasMenus.get(atlas)
    const colors = ['#a6b990', '#deaf74', '#a2bfca', '#dca58f', '#c6afc4', '#d5c781']
    const color = colors[menu.regionCount % colors.length]
    menu.regionCount += 1

    const region = document.createElementNS(svgNamespace, 'g')
    region.classList.add('atlas-region')
    region.style.setProperty('--region-color', color)
    const places = level.places.map(place => atlas.placesById.get(place.id))
    for (const place of places) {
      const outline = document.createElementNS(svgNamespace, 'path')
      outline.setAttribute('d', pathData(place.polygons))
      outline.setAttribute('fill-rule', 'evenodd')
      region.append(outline)
    }
    const label = document.createElementNS(svgNamespace, 'text')
    const labelPlaces = level.places.filter(place => !place.inInset).map(place => atlas.placesById.get(place.id))
    const anchorPlaces = labelPlaces.length ? labelPlaces : places
    const labelPosition = anchorPlaces.reduce(([sumX, sumY], { label: [x, y] }) => [sumX + x, sumY + y], [0, 0])
    label.setAttribute('x', labelPosition[0] / anchorPlaces.length)
    label.setAttribute('y', labelPosition[1] / anchorPlaces.length)
    label.textContent = level.atlasLabel ?? level.title
    menu.regionLabelLayer.append(label)

    button.className = 'atlas-region-button'
    button.style.setProperty('--region-color', color)
    const highlight = active => {
      region.classList.toggle('is-highlighted', active)
      button.classList.toggle('is-highlighted', active)
    }
    listen(region, 'click', () => { if (!button.disabled) button.click() })
    for (const control of [region, button]) {
      listen(control, 'pointerenter', () => highlight(true))
      listen(control, 'pointerleave', () => highlight(false))
    }
    listen(button, 'focus', () => highlight(true))
    listen(button, 'blur', () => highlight(false))
    menu.regionLayer.append(region)
    menu.regionList.append(button)
    return region
  }

  for (const level of rounds) {
    const button = document.createElement('button')
    button.type = 'button'
    const compact = level.menuStyle === 'compact'
    button.className = compact ? 'practice-level' : 'level-card'
    const title = document.createElement('strong')
    title.textContent = level.title
    const detail = document.createElement('span')
    detail.textContent = level.summary ?? `${level.places.length} ${level.places.length === 1 ? level.pieceName ?? 'place' : level.piecePlural ?? 'places'}`
    if (compact) {
      button.append(title, detail)
      practiceLevels.hidden = false
      practiceLevels.append(button)
    } else {
      const caption = document.createElement('span')
      caption.className = 'atlas-caption'
      const details = document.createElement('span')
      details.className = 'atlas-details'
      const bestTime = document.createElement('span')
      bestTime.className = 'atlas-best'
      showBestTime(bestTime, bestTimeFor(level))
      bestTimeDisplays.set(level, bestTime)
      details.append(detail, bestTime)
      caption.append(title, details)
      if (level.atlas) {
        button.append(caption)
        levelMenuEntries.set(level, { button, region: addAtlasRegion(level, button) })
      } else {
        button.append(createAtlasPreview(level), caption)
        levelCardList.append(button)
        levelMenuEntries.set(level, { button })
      }
    }
    listen(button, 'click', () => { if (!button.disabled) onSelect(level, button) })
  }

  return {
    update({ isRoadTrip, completedLevels, nextLevel }) {
      practiceLevels.hidden = isRoadTrip || practiceLevels.children.length === 0
      for (const [level, { button, region }] of levelMenuEntries) {
        const completed = completedLevels.has(level.bestTimeKey)
        const locked = isRoadTrip && !completed && level !== nextLevel
        button.disabled = locked
        for (const element of region ? [button, region] : [button]) {
          element.classList.toggle('trip-uncolored', isRoadTrip && !completed)
          element.classList.toggle('trip-next', isRoadTrip && level === nextLevel)
          element.classList.toggle('trip-locked', locked)
        }
      }
    },
    showBestTime(level, seconds) {
      const display = bestTimeDisplays.get(level)
      if (display) showBestTime(display, seconds)
    },
    focusLevel(level) {
      const entry = levelMenuEntries.get(level)
      if (!entry) return false
      entry.button.focus()
      return true
    },
  }
}
