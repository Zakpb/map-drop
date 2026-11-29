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

export function nearCourse([x, y], course, tolerance) {
  for (let index = 1; index < course.length; index += 1) {
    const [startX, startY] = course[index - 1]
    const [endX, endY] = course[index]
    const dx = endX - startX
    const dy = endY - startY
    const lengthSquared = dx * dx + dy * dy
    const fraction = lengthSquared ? Math.max(0, Math.min(1, ((x - startX) * dx + (y - startY) * dy) / lengthSquared)) : 0
    if (Math.hypot(x - startX - fraction * dx, y - startY - fraction * dy) < tolerance) return true
  }
  return false
}

export function matchesAreaTarget(point, polygons, dropTolerance = 0) {
  return polygons.some(([exterior, ...holes]) => pointInRing(point, exterior)
    ? !holes.some(hole => pointInRing(point, hole))
    : dropTolerance > 0 && nearCourse(point, exterior, dropTolerance))
}
