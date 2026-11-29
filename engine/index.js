import { gameMarkup } from './shell.js'
import { mountGame } from './game-engine.js'
import { buildLevelPack } from './level-pack.js'

const mountedGames = new WeakMap()

export function mountMapDrop(root, packs) {
  const boards = packs.flatMap(buildLevelPack)
  mountedGames.get(root)?.()
  root.classList.add('map-drop')
  root.innerHTML = gameMarkup
  const stopGame = mountGame(root, boards)
  function unmount() {
    if (mountedGames.get(root) !== unmount) return
    mountedGames.delete(root)
    stopGame()
    root.classList.remove('map-drop')
    root.classList.remove('retro-mode')
    root.replaceChildren()
  }
  mountedGames.set(root, unmount)
  return unmount
}
