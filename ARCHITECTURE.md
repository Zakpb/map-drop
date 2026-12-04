# Map Drop architecture

A level author can add a region by dropping in a folder of data. The game engine can also be used in another JavaScript app by passing it the same data.

```text
engine/                   Reusable engine, level menu, board projection, game markup, and styles
levels/
  united-states/          Five rounds sharing state boundaries and landmark assets
  debug/                  The three-state Debug Board, shown last in local development
  discover.js             Vite-specific discovery of all level folders
main.js                   Connects the level folders to the engine
```

## Add a playable level

1. Create a folder such as `levels/europe/`.
2. Add `boundaries.geojson`. Use a GeoJSON FeatureCollection with Polygon or MultiPolygon features in longitude, latitude order. Give each feature a unique `id` and a `properties.name`. The loader also accepts `properties.id` or a unique name as its ID.
3. Add `level.json` with a title. Open the dev site or rebuild the app and select the level from the menu. Folder discovery requires no imports or catalog edits.

```json
{
  "title": "Europe",
  "pieceName": "country",
  "piecePlural": "countries"
}
```

That level uses every feature and plays through shapes and names. Add `properties.shortName` to shorten a map label or `properties.capital` with a `name` and `coordinates` for one capital target. Use `properties.capitals` for an array of targets. Each city gets its own drop in standard play, and Expert Mode accepts the city's name in any order after the place name. Places without city data require only the place name.

## Add landmarks or tune the layout

Add an optional `landmarks.json` object whose keys identify landmarks. Each landmark has a `name` and one geometry field. Use `coordinates` for a point, `course` for a line, `courses` for several lines, or `polygons` for one or more outlined areas. Polygon rings use GeoJSON order, with an exterior followed by any holes. A `kind` such as `mountain`, `lake`, or `river` chooses the marker. A small lake can use `dropTolerance` in board units to accept nearby drops.

In `level.json`, use `landmarks` to select landmark keys and `ids` to select boundary feature IDs. Keep layout overrides in the same file. For example, a level can prefer a label position and a different capital label direction:

```json
{
  "title": "Europe",
  "ids": ["FR", "DE"],
  "landmarks": ["rhine"],
  "layout": {
    "places": {
      "FR": { "label": { "text": "FR", "position": [340, 470] } },
      "DE": { "capitalLabel": { "side": "left" } }
    },
    "landmarks": {
      "Rhine": { "label": { "side": "above" } }
    }
  }
}
```

The example assumes the boundary IDs `FR` and `DE` and a landmark keyed `rhine` with the name `Rhine`.

- `layout.places[id]` supports `color`, `spawn`, `label`, and `capitalLabel`. Use `capitalLabels[cityIdOrName]` to tune one city independently. `layout.landmarks[idOrName]` supports `spawn` and `label`. Use the landmark's name or its explicit `id` field for overrides.
- Labels support `text`, a preferred `position: [x, y]`, a preferred `side` (`center`, `left`, `right`, `above`, or `below`), and `leader: false`. The engine can move labels to avoid collisions.
- Use `inset: { ids, landmarks }` to fit selected places and landmarks into a separate panel. `layout.inset: { x, y, size, dockY }` controls its square and optional wide-screen dock. `layout.frame: { x, y, width, height }` controls the main map area. These and label positions use the base 920 by 720 board coordinate system.
- For several rounds that share geography, put a `rounds` array of level definitions in `level.json`. Use the top-level `order` to sort packs and `sources: [{ label, url }]` to credit data. The Debug Board uses `menuLast: true` so it stays after normal packs.
- Geographic coordinates are the default. The Debug Board uses `layout.coordinateSpace: "board"` because its legacy geometry is already projected. When using this setting, supply all geometry in board coordinates.

See [the U.S. pack](levels/united-states/level.json) for shared assets and inset overrides, and [the Debug Board pack](levels/debug/level.json) for an authored layout.

The Debug Board is available through `npm run dev`. `npm run build` excludes the board and its level data. Publish the generated `dist/` directory for static hosting.

## Use the engine in another app

Import `mountMapDrop` from `engine/index.js` and include `engine/style.css`. The engine needs the `polygon-clipping` dependency to resolve in the host app. Give it an empty element and an array of parsed packs shaped like `{ manifest, boundaries, landmarks }`. The first two fields are the contents of `level.json` and `boundaries.geojson`. Pass `landmarks` only if the pack uses it. The engine builds the menu and game in that element. Call the returned cleanup function when removing the game. Mounting again on the same element automatically stops the previous instance. The host chooses how it loads the files and orders the packs. This app uses Vite folder discovery.

## Design decisions

- **Keep the dependency one-way.** The host gives data to the engine. Levels define geography and tuning. The engine owns projection, rendering, controls, matching, timing, scoring, and transitions.
- **Keep boundaries, landmarks, and tuning separate.** Store shared geometry once. Use stable IDs when selecting assets and keep attribution with the pack manifest.
- **Make named boundaries enough.** Derive map fit and label positions automatically. Optional phases run only when they have targets. Point, line, and area matching use the same rules across regions.
- **Prove the boundary with a drop-in level.** A new region folder should appear in the menu and play through without changes to JavaScript. Existing U.S. rounds and the Debug Board use that same path.

## Asset rights and open-source licenses

- Use original material created for Map Drop, verified public-domain material, or material under an open license that permits commercial use and redistribution. Never add or ship third-party copyrighted material without a verified license that covers how Map Drop uses it. If the source or rights are unclear, leave the material out until they can be verified.
- Record every third-party asset and open-source dependency in [Third-Party Notices](public/third-party-notices.txt) when adding or updating it. Include its source, version or revision when available, license, and required attribution. Keep the full license text and required notices with every copy of the distributed app. The package lockfile inventories transitive development dependencies. Add their notices to the distribution if any of that code ships with the app.
- Apply the same rules to imported level packs, fonts, images, audio, map data, and code. Level packs should also list their geographic sources in the manifest. Keep a source record for original generated artwork, including the tool used, so it can be distinguished from third-party artwork.

## Run the tests

Run `npm test` for geometry rules, level-pack validation, Vite folder discovery, and gameplay integration. Gameplay tests drive the real engine with a simulated clock and DOM so input, scoring, and transitions stay repeatable. Run `npm run build` to check the production bundle. Visual layout and browser rendering still need a browser check.
