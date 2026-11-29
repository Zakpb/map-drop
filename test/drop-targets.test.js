import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchesAreaTarget, nearCourse, pointInPolygon } from '../engine/drop-targets.js'

const square = (min, max) => [[min, min], [max, min], [max, max], [min, max], [min, min]]
const lakeWithIsland = [square(0, 20), square(8, 12)]

test('lake matches water and rejects an island and distant land', () => {
  assert.equal(pointInPolygon([4, 4], lakeWithIsland), true)
  assert.equal(matchesAreaTarget([4, 4], [lakeWithIsland]), true)
  assert.equal(matchesAreaTarget([10, 10], [lakeWithIsland], 5), false)
  assert.equal(matchesAreaTarget([-10, 10], [lakeWithIsland], 5), false)
})

test('area tolerance accepts a drop just outside the shoreline when enabled', () => {
  assert.equal(matchesAreaTarget([-3, 10], [lakeWithIsland]), false)
  assert.equal(matchesAreaTarget([-3, 10], [lakeWithIsland], 5), true)
})

test('river matching measures distance to the segment, including its endpoints', () => {
  const course = [[0, 0], [20, 0], [20, 0]]
  assert.equal(nearCourse([10, 3], course, 4), true)
  assert.equal(nearCourse([22, 0], course, 4), true)
  assert.equal(nearCourse([26, 0], course, 4), false)
})
