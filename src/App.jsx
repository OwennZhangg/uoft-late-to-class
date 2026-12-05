import { useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { KeyboardControls, useKeyboardControls, CameraControls, Bvh } from '@react-three/drei'
import { Physics, RigidBody, CuboidCollider } from '@react-three/rapier'
import { Ecctrl } from 'ecctrl'
import { buildCampus } from './campus.js'
import osm from './campus.json'

// Warm, low-poly palette in the spirit of hoone.net
const C = { sky: '#f3e6d0', grass: '#8a9a5b', navy: '#1e3765', skin: '#e0ac69', pack: '#c98b2b', pavement: '#cdbfa3' }

const keyMap = [
  { name: 'forward', keys: ['ArrowUp', 'KeyW'] },
  { name: 'backward', keys: ['ArrowDown', 'KeyS'] },
  { name: 'leftward', keys: ['ArrowLeft', 'KeyA'] },
  { name: 'rightward', keys: ['ArrowRight', 'KeyD'] },
  { name: 'jump', keys: ['Space'] },
  { name: 'run', keys: ['Shift'] },
]

const campus = buildCampus(osm)

function Student() {
  const flat = { flatShading: true }
  return (
    <group>
      <mesh castShadow position={[0, -0.05, 0]}>
        <capsuleGeometry args={[0.3, 0.6, 3, 8]} />
        <meshStandardMaterial color={C.navy} {...flat} />
      </mesh>
      <mesh castShadow position={[0, 0.55, 0]}>
        <icosahedronGeometry args={[0.22, 0]} />
        <meshStandardMaterial color={C.skin} {...flat} />
      </mesh>
      {/* backpack sits on -Z, the back of the character */}
      <mesh castShadow position={[0, 0.05, -0.3]}>
        <boxGeometry args={[0.4, 0.45, 0.2]} />
        <meshStandardMaterial color={C.pack} {...flat} />
      </mesh>
    </group>
  )
}

function Player({ buildings }) {
  const ctrl = useRef()
  const cam = useRef()
  const sun = useRef()
  const [, getKeys] = useKeyboardControls()

  useFrame(() => {
    if (!ctrl.current) return
    // ecctrl v2 does not read the keyboard itself; feed it every frame
    ctrl.current.setMovement(getKeys())
    const p = ctrl.current.currPos
    cam.current?.moveTo(p.x, p.y + 0.6, p.z, true)
    // the shadow area is small to stay sharp, so the sun travels with the player
    sun.current.position.set(p.x + 60, 100, p.z + 40)
    sun.current.target.position.copy(p)
    sun.current.target.updateMatrixWorld()
  })

  return (
    <>
      <directionalLight ref={sun} intensity={1.6} castShadow
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-60} shadow-camera-right={60}
        shadow-camera-top={60} shadow-camera-bottom={-60} shadow-camera-far={300} shadow-bias={-0.0005} />
      <Ecctrl ref={ctrl} position={[0, 2, 0]} maxWalkVel={3} maxRunVel={7}>
        <Student />
      </Ecctrl>
      {/* colliderMeshes pulls the camera in front of walls instead of letting it go inside them */}
      <CameraControls ref={cam} makeDefault smoothTime={0.1} minDistance={3} maxDistance={14}
        maxPolarAngle={Math.PI / 2.1} colliderMeshes={buildings ? [buildings] : []} />
    </>
  )
}

export default function App() {
  const [buildings, setBuildings] = useState(null)

  return (
    <KeyboardControls map={keyMap}>
      <Canvas shadows camera={{ position: [0, 4, 8], fov: 55, near: 0.5 }}>
        <color attach="background" args={[C.sky]} />
        <fog attach="fog" args={[C.sky, 80, 450]} />
        <hemisphereLight args={['#fff4e0', C.grass, 0.9]} />
        <Physics>
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[1000, 0.5, 1000]} position={[0, -0.5, 0]} />
            <mesh receiveShadow rotation-x={-Math.PI / 2}>
              <planeGeometry args={[2000, 2000]} />
              <meshStandardMaterial color={C.pavement} />
            </mesh>
          </RigidBody>
          <mesh geometry={campus.ground} receiveShadow>
            <meshStandardMaterial vertexColors />
          </mesh>
          {/* Bvh indexes the triangles so the camera wall raycasts do not test all of them every frame */}
          <Bvh firstHitOnly>
            <RigidBody type="fixed" colliders="trimesh">
              <mesh ref={setBuildings} geometry={campus.buildings} castShadow receiveShadow>
                <meshStandardMaterial vertexColors flatShading />
              </mesh>
            </RigidBody>
          </Bvh>
          <Player buildings={buildings} />
        </Physics>
      </Canvas>
      {/* required by the OpenStreetMap licence (ODbL) */}
      <div style={{ position: 'fixed', right: 8, bottom: 6, font: '12px system-ui', color: '#2b231d', background: '#fff9f0cc', padding: '2px 8px', borderRadius: 6 }}>
        Unofficial fan project · Map data <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
      </div>
    </KeyboardControls>
  )
}
