// Turns raw OpenStreetMap (Overpass `out geom`) data into Three.js geometry.
// World axes: 1 unit = 1 m, +x east, -z north, origin at the middle of Front Campus.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const ORIGIN = { lat: 43.66175, lon: -79.39518 }
const M_PER_DEG = 111320

// Returns [east, north] in metres
export const project = ({ lat, lon }) => [
  (lon - ORIGIN.lon) * M_PER_DEG * Math.cos((ORIGIN.lat * Math.PI) / 180),
  (lat - ORIGIN.lat) * M_PER_DEG,
]

const same = (a, b) => a.lat === b.lat && a.lon === b.lon

// Multipolygon outlines are often split across several ways; join them end to end into closed rings
export function stitch(ways) {
  const open = ways.map((w) => [...w])
  const rings = []
  while (open.length) {
    const ring = open.shift()
    while (!same(ring[0], ring.at(-1))) {
      const end = ring.at(-1)
      const i = open.findIndex((w) => same(w[0], end) || same(w.at(-1), end))
      if (i < 0) break // outline leaves the downloaded area: close it with a straight edge
      const [next] = open.splice(i, 1)
      if (!same(next[0], end)) next.reverse()
      ring.push(...next.slice(1))
    }
    if (ring.length > 2) rings.push(ring.map(project))
  }
  return rings
}

function inside([x, y], ring) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i]
    const [bx, by] = ring[j]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
  }
  return hit
}

function shapes(el) {
  const members = (role) => (el.members ?? []).filter((m) => m.role === role && m.geometry).map((m) => m.geometry)
  const outers = stitch(el.type === 'way' ? [el.geometry] : members('outer'))
  const holes = stitch(members('inner'))
  const vec = (ring) => ring.map(([x, y]) => new THREE.Vector2(x, y))
  return outers.map((outer) => {
    const shape = new THREE.Shape(vec(outer))
    shape.holes = holes.filter((h) => inside(h[0], outer)).map((h) => new THREE.Path(vec(h)))
    return shape
  })
}

// Guessed heights (m) for landmarks that OSM leaves out or under-tags
const LANDMARK_HEIGHT = {
  'University College': 18,
  'Convocation Hall': 25,
  'Hart House': 16,
  'Bahen Centre for Information Technology': 28,
}

export function height(tags) {
  return LANDMARK_HEIGHT[tags.name] || parseFloat(tags.height) || parseFloat(tags['building:levels']) * 3.5 || 10
}

const WALLS = ['#b5533c', '#c4694a', '#d9c7a3', '#c9b089', '#b9b2a6']
const BRICK = /University College|Hart House|Knox|Trinity|Convocation|Victoria|Wycliffe|Massey/
const CONCRETE = /Robarts|Sidney Smith|Bahen|Myhal/

function wallColor({ id, tags }) {
  if (BRICK.test(tags.name)) return WALLS[0]
  if (CONCRETE.test(tags.name)) return WALLS[4]
  return WALLS[id % WALLS.length]
}

// One colour per vertex lets everything merge into a single mesh (one draw call, one collider)
function paint(geo, color, roofColor = color) {
  const wall = new THREE.Color(color)
  const roof = new THREE.Color(roofColor)
  const normal = geo.attributes.normal
  const colors = new Float32Array(normal.count * 3)
  for (let i = 0; i < normal.count; i++) (normal.getY(i) > 0.9 ? roof : wall).toArray(colors, i * 3)
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.deleteAttribute('uv')
  return geo
}

function building(el) {
  const color = wallColor(el)
  const roof = '#' + new THREE.Color(color).multiplyScalar(0.7).getHexString()
  return shapes(el).map((shape) => {
    const geo = new THREE.ExtrudeGeometry(shape, { depth: height(el.tags), bevelEnabled: false })
    return paint(geo.rotateX(-Math.PI / 2), color, roof)
  })
}

function green(el) {
  return shapes(el).map((shape) => {
    const geo = new THREE.ShapeGeometry(shape).toNonIndexed().rotateX(-Math.PI / 2).translate(0, 0.02, 0)
    return paint(geo, '#8a9a5b')
  })
}

const ROAD = { primary: 14, primary_link: 8, secondary: 12, tertiary: 10, residential: 8, unclassified: 8, living_street: 6, service: 4, pedestrian: 5, cycleway: 2, footway: 2, path: 2, steps: 2 }
const FOOT = new Set(['pedestrian', 'footway', 'path', 'steps'])

function road(el) {
  const kind = el.tags.highway
  const width = ROAD[kind]
  if (!width || el.tags.tunnel || el.tags.indoor) return []
  const foot = FOOT.has(kind)
  const y = foot ? 0.04 : 0.06
  const pts = el.geometry.map(project)
  const verts = []
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = [pts[i - 1][0], -pts[i - 1][1]]
    const [bx, bz] = [pts[i][0], -pts[i][1]]
    const len = Math.hypot(bx - ax, bz - az)
    if (!len) continue
    const [dx, dz] = [(bx - ax) / len, (bz - az) / len]
    const h = width / 2
    // each end is extended by half the width so bends have no gaps
    const [sx, sz, ex, ez] = [ax - dx * h, az - dz * h, bx + dx * h, bz + dz * h]
    const p1 = [sx + dz * h, y, sz - dx * h]
    const p2 = [sx - dz * h, y, sz + dx * h]
    const p3 = [ex + dz * h, y, ez - dx * h]
    const p4 = [ex - dz * h, y, ez + dx * h]
    verts.push(...p1, ...p2, ...p3, ...p3, ...p2, ...p4)
  }
  if (!verts.length) return []
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  geo.computeVertexNormals()
  return [paint(geo, foot ? '#e6dcc6' : '#6f6a64')]
}

// Roofs/canopies and underground structures would wall off places you can really walk
export const isSolid = ({ tags }) =>
  Boolean(tags?.building) && tags.building !== 'roof' && tags.location !== 'underground' && !(Number(tags.layer) < 0)

export function buildCampus(osm) {
  const solid = []
  const flat = []
  for (const el of osm.elements) {
    if (el.tags?.building) {
      if (isSolid(el)) solid.push(...building(el))
    } else if (el.tags?.highway) flat.push(...road(el))
    else flat.push(...green(el))
  }
  return { buildings: mergeGeometries(solid), ground: mergeGeometries(flat) }
}
