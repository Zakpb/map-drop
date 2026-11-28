import { usPlaces, usRounds } from './us.js'
import { debugBoard, debugPlaces } from './debug.js'

export const levels = [
  ...usRounds.map(definition => ({ definition, places: usPlaces })),
  { definition: debugBoard, places: debugPlaces },
]
