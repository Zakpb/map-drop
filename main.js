import './style.css'
import { mountGame } from './game-engine.js'
import { levels } from './levels/catalog.js'
import { buildRound } from './region-board.js'

mountGame(levels.map(({ definition, places }) => buildRound(definition, places)))
