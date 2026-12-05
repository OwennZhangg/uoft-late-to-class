import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { project, stitch, height, buildCampus } from './campus.js'

const osm = JSON.parse(readFileSync(new URL('./campus.json', import.meta.url)))

test('stitch joins split and reversed ways into one ring', () => {
  const [a, b, c] = [{ lat: 0, lon: 0 }, { lat: 1, lon: 0 }, { lat: 1, lon: 1 }]
  const rings = stitch([[a, b], [c, b], [c, a]])
  assert.equal(rings.length, 1)
  assert.deepEqual(rings[0], [a, b, c, a].map(project))
})

test('height prefers tags, falls back to levels then a default', () => {
  assert.equal(height({ height: '63' }), 63)
  assert.equal(height({ 'building:levels': '4' }), 14)
  assert.equal(height({}), 10)
})

test('real campus builds, and the spawn point on Front Campus is clear', () => {
  const { buildings, ground } = buildCampus(osm)
  for (const geo of [buildings, ground]) {
    assert.ok(geo.attributes.position.count > 1000)
    assert.ok(geo.attributes.position.array.every(Number.isFinite))
  }
  const mesh = new THREE.Mesh(buildings, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
  const down = new THREE.Raycaster(new THREE.Vector3(0, 500, 0), new THREE.Vector3(0, -1, 0))
  assert.equal(down.intersectObject(mesh).length, 0)
})
