# Map Drop architecture

Map Drop should be able to generate a playable level from geographic data without changing the game engine. The U.S. rounds are the first application of that design.

## Current state

- `main.js` loads the level catalog, prepares boards through `region-board.js`, and passes them to `game-engine.js`. The engine imports no geographic assets and knows nothing about individual levels.
- `levels/catalog.js` registers the U.S. rounds and Debug Board through the same interface. `levels/geojson.js` adapts geographic Polygon and MultiPolygon features into place assets. The Debug Board's adapter preserves its legacy board-coordinate assets.

## Design decisions

1. **Keep level data independent of gameplay.** Level data describes what to play. The engine owns controls, falling pieces, matching, scoring or progress, and round transitions. The application loads a level catalog and hands prepared boards to the engine. U.S. and Debug Board details belong in their level definitions or asset adapters.
2. **Keep geographic data separate from board coordinates.** Asset adapters convert source data into a common format. The board builder projects and fits each map panel, applying the same transform to boundaries, capitals, and landmarks in that panel. Insets are declared in level data. The engine receives a board ready to render and match against.
3. **Require only named boundaries.** The minimum level supplies a title and named places with stable IDs and polygon or multipolygon boundaries. Capitals and landmarks are optional. Shapes and names work on their own. The engine skips empty phases and includes only the places that have capital targets in the capital phase.
4. **Choose matching behavior by geometry.** A point matches near a marker, a line matches along its course, and an outlined area matches inside its boundary. The same rules apply regardless of location. Level data can choose whether a lake uses a point marker or a shoreline target.
5. **Make defaults playable, with overrides in level data.** Derive map fit, spawn positions, and label placement automatically. Allow level authors to set insets and adjust labels or layout where the defaults are crowded. Keep UI wording configurable where it depends on the kind of place, such as states or countries.
6. **Share assets across levels.** Store geometry once and let rounds select places by ID. Keep source attribution with the assets. Retain the Debug Board as the last menu option and use the same loading interface for it.

## How we know it works

Register a non-U.S. level using only asset files, a level definition, and the catalog. Start and complete it without editing the engine or board builder. Verify that a boundaries-only level finishes after names, that optional point, line, and polygon targets can be added through data, and that the seven U.S. rounds and Debug Board still work through the same interface.

## Adding or tuning a level

Put shared asset files in `levels/assets/`. A geographic boundary file can be a GeoJSON FeatureCollection in longitude/latitude order. Features need a name and a unique ID. By default the adapter uses `properties.name` and reads the ID from `feature.id`, `properties.id`, or the name. Supply a metadata callback if an asset uses other fields or needs to be joined with capital data.

Create a level definition in `levels/` and register its `{ definition, places }` entry in `levels/catalog.js` before the Debug Board. A level without `ids` uses every place in its asset.

```js
import boundaries from './assets/example.json'
import { placesFromGeoJSON } from './geojson.js'

export const places = placesFromGeoJSON(boundaries)
export const definition = {
  title: 'Example Region',
  pieceName: 'country',
  piecePlural: 'countries',
  ids: ['AA', 'BB'],
  layout: {
    places: {
      AA: { label: { text: 'AA', position: [350, 450] } },
      BB: { capitalLabel: { side: 'left' } },
    },
  },
}
```

- A place can supply `shortName` for its map label and `capital: { name, coordinates }` for a capital target.
- Add `landmarks` entries with a `name` and one geometry field. Use `coordinates` for a point, `course` for a line, or `polygons` for an outlined area. Each polygon contains its exterior ring followed by any hole rings. A `kind` such as `mountain`, `lake`, or `river` chooses the icon. An optional landmark `id` lets layout overrides address it independently of its name.
- Set `inset: { ids, landmarks }` to put selected places and their landmarks in a separate panel. Set `layout.inset: { x, y, size }` to move or resize the square and `layout.frame: { x, y, width, height }` to adjust the main map area.
- Use `layout.places[id]` for `color`, `spawn`, `label`, and `capitalLabel`. Use `layout.landmarks[idOrName]` for `spawn` and `label`. Label options include `text`, a preferred `position: [x, y]`, a preferred `side` (`center`, `left`, `right`, `above`, or `below`), and `leader: false` to hide its connector. The engine may move the label to avoid a collision.
- Layout positions and spawn X values use the 920 × 720 SVG board coordinates. Geometry uses geographic coordinates by default. Set `layout.coordinateSpace: 'board'` only if all geometry for that level is already expressed in board coordinates, as in the Debug Board.
