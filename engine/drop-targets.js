function pointInRing([x, y], ring) {
  let inside = false
  for (let index = 1; index < ring.length; index += 1) {
    const [x1, y1] = ring[index - 1]
    const [x2, y2] = ring[index]
    if ((y1 > y) !== (y2 > y) && x < x1 + (y - y1) * (x2 - x1) / (y2 - y1)) inside = !inside
  }
  return inside
}

export function pointInPolygon(point, [exterior, ...holes]) {
  return pointInRing(point, exterior) && !holes.some(hole => pointInRing(point, hole))
}

export function distanceToCourse([x, y], course) {
  let distance = Infinity
  for (let index = 1; index < course.length; index += 1) {
    const [startX, startY] = course[index - 1]
    const [endX, endY] = course[index]
    const dx = endX - startX
    const dy = endY - startY
    const lengthSquared = dx * dx + dy * dy
    const fraction = lengthSquared ? Math.max(0, Math.min(1, ((x - startX) * dx + (y - startY) * dy) / lengthSquared)) : 0
    distance = Math.min(distance, Math.hypot(x - startX - fraction * dx, y - startY - fraction * dy))
  }
  return distance
}

export function nearCourse(point, course, tolerance) {
  return distanceToCourse(point, course) < tolerance
}

export function matchesAreaTarget(point, polygons, dropTolerance = 0) {
  return polygons.some(([exterior, ...holes]) => pointInRing(point, exterior)
    ? !holes.some(hole => pointInRing(point, hole))
    : dropTolerance > 0 && nearCourse(point, exterior, dropTolerance))
}

function ringArea(ring) {
  const [originX, originY] = ring[0]
  let twiceArea = 0
  for (let index = 1; index < ring.length; index += 1) {
    const [x1, y1] = ring[index - 1]
    const [x2, y2] = ring[index]
    twiceArea += (x1 - originX) * (y2 - originY) - (x2 - originX) * (y1 - originY)
  }
  return Math.abs(twiceArea) / 2
}

export function areaOfPolygons(polygons) {
  return polygons.reduce((area, [exterior, ...holes]) =>
    area + ringArea(exterior) - holes.reduce((sum, hole) => sum + ringArea(hole), 0), 0)
}
