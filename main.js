import './engine/style.css'
import { mountMapDrop } from './engine/index.js'
import { packs } from './levels/discover.js'

mountMapDrop(document.querySelector('#map-drop'), packs)
