import { gameMarkup } from './shell.js'
import { mountGame } from './game-engine.js'
import { buildLevelPack } from './level-pack.js'

export function mountMapDrop(root, packs) {
  const boards = packs.flatMap(buildLevelPack)
  root.classList.add('map-drop')
  root.innerHTML = gameMarkup
  mountGame(root, boards)
}
