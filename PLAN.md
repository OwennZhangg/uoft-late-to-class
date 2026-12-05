# UofT: Late to Class

A browser game where you play a low-poly student sprinting across UofT St. George campus to reach class before the bell.

---

## 1. Pitch

- You spawn outside one building. A card pops up: **"MAT137 · Sidney Smith 2118 · 3:00"**.
- The timer starts. You run through Front Campus, cut across St. George St and dodge crowds, bikes and the College streetcar.
- Reach the classroom door before the bell and you **win**. Your score is the time you have left.
- Miss the bell and you get **"You missed the midterm."**
- **Day mode** chains 4–5 classes into one run.

Style: a third-person camera behind a low-poly character, a flat-colour stylized world, bright and readable.

**Reference: [hoone.net](https://hoone.net/)**, "a free daily driving game in your browser, like Wordle with a car". It's built with Three.js. Ideas to borrow:
- **Look:** warm, low-poly, earthy palette (cream sky, terracotta, olive) with chunky rounded UI buttons.
- **Daily route:** one new start → class route every day, the same for everyone, so friends can compare times. It needs a date-based seed only, no server.
- **Ghosts:** race a see-through replay of your best run. Record the player's position each frame and play it back.
- **Leaderboard:** a later milestone, and the only feature that needs a backend.

Unlike hoone, you run on foot instead of driving.

**Scene look and data:** all visual style, datasets and the campus-modelling plan live in **[designscene.md](designscene.md)**. That includes what uoftsimulator.com used, and the "playful real" style we're going for.

---

## 2. Tech stack

The goal is to write as little engine code as possible.

| Need | Use |
|---|---|
| Build tool | Vite |
| 3D rendering | Three.js via **React Three Fiber** (`@react-three/fiber`) |
| Helpers (model loading, keyboard, sky) | `@react-three/drei` |
| Physics and collisions | `@react-three/rapier` |
| Third-person character controller | **`ecctrl`** v2, a ready-made physics run/jump controller, so we don't write our own (the camera follow is drei `CameraControls`) |
| Model compression | `npx gltfjsx campus.glb --transform` (Draco and texture resize) |
| Hosting | GitHub Pages, Netlify or Vercel (all free) |

### M0 setup (done)

The project lives in this folder. To run it:

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173. **WASD / arrows** move, **Shift** sprints, **Space** jumps, and **mouse drag** orbits the camera.

The whole scene is in [`src/App.jsx`](src/App.jsx). Things to know:
- **ecctrl v2 does not read the keyboard by itself**, despite its README. `Player` reads drei's `useKeyboardControls` and passes the keys to `ctrl.setMovement()` every frame.
- The camera is drei `CameraControls`, moved to the player with `moveTo()` every frame. Movement follows the camera's direction.
- The student is a placeholder made from a capsule, a head and a backpack.

### M1 campus (done, without Blender)

- [`src/campus.json`](src/campus.json) is raw OpenStreetMap data for the bounding box in section 3 (about 3 MB, downloaded from the Overpass API).
- [`src/campus.js`](src/campus.js) turns it into geometry in the browser: extruded buildings (one mesh, used as the collider) plus flat roads, paths and green areas. No `.glb` or Blender needed.
- The origin is the middle of Front Campus. 1 unit = 1 m, +x is east, -z is north.
- Heights come from OSM tags, then `levels × 3.5 m`, then 10 m. A few landmark heights are guesses in `LANDMARK_HEIGHT`; most buildings have only a level count or nothing.
- `npm test` checks the geometry builds and the spawn point is clear.
- Blender is still the plan for the hand-modelled landmarks (M4); load those as separate `.glb` files and skip their OSM boxes.
- Testing tip: a hidden browser pane or background tab throttles the game to a few fps. That isn't a game bug.

---

## 3. How to model UofT in 3D

> M1 skipped Blender and builds the campus in code (see section 2). The Blender steps below now apply to the M4 landmarks.

Don't build the campus by hand. Pull the real layout from **OpenStreetMap**, extrude it in **Blender**, stylize it, then hand-model only the famous buildings.

### Step 1: Get the map data (OpenStreetMap)

OSM is free and already has every campus building footprint, many building heights (`height` or `building:levels`), roads, paths and green spaces.

Approximate St. George bounding box (check it on [openstreetmap.org/export](https://www.openstreetmap.org/export)):

| Edge | Street | Value |
|---|---|---|
| North | Bloor St W | ~43.6695 |
| South | College St | ~43.6575 |
| West | Spadina Ave | ~-79.4035 |
| East | Queen's Park / University Ave | ~-79.3885 |

That is roughly **1.2 km × 1.3 km**. You can shrink it to just the core (King's College Circle, St. George St, Front Campus) for the first version.

The OSM export page may say the area is "too large". That's fine: use the page only to check the box, because Blosm in step 2 downloads the data itself.

### Step 2: Import into Blender

1. Install **Blender** (free).
2. Install the **Blosm** add-on (check its page for what the free version includes). It downloads OSM data for a bounding box and extrudes every building footprint to its tagged height in one click.
   - Fallback: **BlenderGIS** does the same job.
   - Alternative: **CADMapper** exports buildings and roads as a 3D file, but its free tier is capped at 1 km², so export two halves or crop the area.
3. Paste in the bounding box from step 1 and import buildings, roads, paths and green areas.

### Step 3: Clean up

- **Scale:** 1 Blender unit = 1 metre. Three.js and Rapier both assume metres.
- **Origin:** put (0,0,0) at the centre of King's College Circle, so every coordinate in the game reads relative to campus.
- **Terrain:** flatten it. Campus is basically flat; Philosopher's Walk can come later.
- **Heights:** any building with no height gets `levels × 3.5 m`. Any with neither gets a guess from Street View.
- **Trim:** delete buildings outside the play area and merge or delete tiny sheds and kiosks.
- **Roads:** turn road lines into flat strips a few cm above the ground (Blosm can do this). St. George St, College St and Hoskin Ave matter most for gameplay.

### Step 4: Stylize (low-poly look)

Use flat colours with no textures. This keeps the file small and looks clean.

| Thing | Colour idea |
|---|---|
| Old colleges (UC, Trinity, Knox, Hart House) | warm brick / sandstone |
| Brutalist and modern (Robarts, Sid Smith, Bahen, Myhal) | concrete grey |
| Front Campus field, Queen's Park | grass green |
| Roads | dark grey |
| Walkways | light grey / beige |
| Roofs | one shade darker than the walls |

Fill the world with free **CC0** low-poly props such as trees, benches, bikes, lamp posts and people from **Kenney** and **Quaternius**. CC0 means no attribution is required.

### Step 5: Hand-model the landmarks

The OSM boxes are good enough for 90% of campus. Players recognise UofT from a handful of buildings, so replace those boxes with hand-modelled blockouts, built from Google Maps 3D view and Street View photos:

1. **Robarts Library**, the concrete "peacock"
2. **University College**, plus the Front Campus field
3. **Convocation Hall**, the round dome
4. **Hart House and Soldiers' Tower**
5. **Sidney Smith Hall**
6. **Bahen Centre / Myhal Centre**

Start each one as rough boxes and cylinders that only need the right silhouette, then add windows, arches and trim later.

### Step 6: Collisions

- The extruded OSM buildings are already simple boxes, so they work directly as Rapier colliders (`colliders="trimesh"` or `"hull"`).
- Detailed landmarks get separate simple box colliders. Name them `col_*` in Blender, hide them in game, and use them only for physics.
- Every classroom door gets a sensor box, the goal trigger in the M0 snippet.

### Step 7: Export

1. Blender: **File → Export → glTF 2.0 (.glb)**, with "Apply Modifiers" turned on.
2. Compress: `npx gltfjsx campus.glb --transform`. This writes `campus-transformed.glb` with Draco compression, 1024px webp textures and pruning, and leaves the original untouched. Load the transformed file in the game.
3. Aim for **under ~10 MB** so the game loads fast on a phone or a campus Wi-Fi connection.

### Step 8: Legal and credits

- OSM data is **ODbL**. Put **"© OpenStreetMap contributors"** in the credits screen.
- **Don't** use the official UofT crest, logo or wordmark. Building and street names are fine.
- Label the game as an unofficial fan project.

---

## 4. Gameplay

### MVP (build this first)

- Character controller (ecctrl)
- Campus model with collisions
- One fixed start → goal route
- Countdown timer in the HUD
- Waypoint arrow pointing at the goal door
- Win and lose screens with a restart button

### Later

- **Sprint with stamina**, plus **coffee pickups** that refill it
- **NPC crowds** on St. George St: capsules walking between random points that slow you on contact
- **Cyclists** in the St. George bike lane
- **Streetcar** on College St that knocks you back and costs you seconds
- **Construction fences** that block the obvious route
- **Shortcuts** through buildings (Sidney Smith, Bahen) with doors that are only open sometimes
- **Day mode**: chain classes together, with the score as total time left
- **Minimap**: a top-down orthographic render of the campus
- **Daily route** (hoone-style): today's date seeds which start and class you get
- **Ghost**: a see-through replay of your best run on today's route, saved in localStorage

---

## 5. Milestones

| # | Goal | Done when |
|---|---|---|
| M0 ✅ | Project setup | The character runs and jumps on a flat plane in the browser |
| M1 ✅ | Campus in game | The OSM campus loads and you can walk around it without clipping through buildings |
| M2 | Game loop | Timer, start/goal trigger, HUD and win/lose screens work end to end |
| M3 | Obstacles and pickups | Crowds, bikes, streetcar and coffee are in |
| M1.5 | Playful real campus | The steps in [designscene.md](designscene.md) §5: Toronto massing, colours, roofs, windows, trees |
| M4 | Landmarks and polish | The 6 landmarks are modelled; lighting, sound and a title screen are done |
| M5 | Ship it | Deployed to a public URL to share with friends |

---

## 6. Links

| Tool | Link |
|---|---|
| OpenStreetMap export | https://www.openstreetmap.org/export |
| OSM licence / attribution | https://www.openstreetmap.org/copyright |
| Blender | https://www.blender.org |
| Blosm (OSM → Blender) | https://prochitecture.gumroad.com/l/blender-osm |
| BlenderGIS | https://github.com/domlysz/BlenderGIS |
| CADMapper | https://cadmapper.com |
| Kenney (CC0 assets) | https://kenney.nl/assets |
| Quaternius (CC0 assets) | https://quaternius.com |
| React Three Fiber | https://github.com/pmndrs/react-three-fiber |
| drei | https://github.com/pmndrs/drei |
| @react-three/rapier | https://github.com/pmndrs/react-three-rapier |
| ecctrl | https://github.com/pmndrs/ecctrl |
| gltfjsx | https://github.com/pmndrs/gltfjsx |
