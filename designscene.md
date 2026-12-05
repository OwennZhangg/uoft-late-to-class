# Scene design: how the campus looks

This file covers the visual style, the data sources and the plan for the 3D campus.
For milestones and gameplay, see [PLAN.md](PLAN.md).

**Goal:** the real St. George layout, but **playful**: toy-like, warm and readable, like [hoone.net](https://hoone.net/). We use real data for *where* things are, and the style for *how they look*. Nothing should look photoreal.

---

## 1. How uoftsimulator.com ("UofT World") built theirs

We studied this on 2026-12-04 by watching what the site downloads. It uses the same base as ours: **Three.js r187 + Vite**.

### Their data sources (from their own credits list)

| Source | What it gives | Licence |
|---|---|---|
| City of Toronto **3D Massing** (2025) | Real building outlines and heights, split into parts | Open Government Licence – Toronto |
| Natural Resources Canada **HRDEM 1 m** (terrain + surface models) | Real ground height, e.g. the Philosopher's Walk dip | OGL – Canada 2.0 |
| City of Toronto **Street Tree Data** and **Topographic Mapping – Trees** | Every tree's position | OGL – Toronto |
| City of Toronto **Street Furniture** (benches, bins, transit shelters, wayfinding pillars, publication boxes, bike racks) and **Poles** | Props at their real locations | OGL – Toronto |
| **Bike Share Toronto** (GBFS) | Bike Share docks | OGL – Toronto |
| **OpenStreetMap** via Overpass | Roads, paths, lawns, names, entrances | ODbL |

### How they package it

A pre-built "world pack" of about 3 MB, so the browser never touches raw data:
- `world.json`: 5,537 buildings (outline, height, base), lawns, paths, roads (width, lanes, bike lane), 470 building entrances, 8 spawn points, and 146 named areas with joke captions, such as Robarts as "a concrete peacock"
- `terrain_core/outer.uwp`, `trees.uwp`: compact binary files
- `styles.json`: **a written style entry for each of 156 notable buildings**:
  - architectural family (victorian, collegiate gothic, brutalist and so on)
  - materials (red brick, slate and so on)
  - window pattern and spacing
  - roof type and pitch
  - features such as bay windows, dormers and chimneys, with the direction each one faces
  - photo sources and a confidence score

  Their code generates the facades from this, so nothing is hand-modelled.

They also have a server for accounts and the "N on campus now" counter.

**Rules for us:** their raw sources are open data we can use too. Their processed pack, styles and code are their own work, **so don't copy them**. Our game is a different idea: a timed daily race to class, not an open world to explore.

---

## 2. What we found in the raw data

From test downloads on 2026-12-04. The files are not in the repo.

- **3D Massing 2025 shapefile** (81 MB zip, 428,184 buildings city-wide):
  - The file is named "WGS84", but the coordinates are actually **Web Mercator metres**. Filter it by its `LONGITUDE`/`LATITUDE` columns, or convert the coordinates first.
  - Useful fields:
    - `MAX_HEIGHT`, the roof peak
    - `AVG_HEIGHT`, roughly the eave height
    - `SURF_ELEV`, ground elevation, a free terrain sample
    - `HEIGHT_SRC` (Lidar-Derived / Site Plan)
  - `MAX_HEIGHT − AVG_HEIGHT` tells us how tall a pitched roof is.
- **Topographic tree points** (61 MB zip): **2,467 trees in our campus box**, each with `DERIVED_HE` (tree height in m) and `ELEVATION`.
- **OpenStreetMap** (already in `src/campus.json`), out of 797 buildings:
  - 255 have names
  - 148 have `building:material` (97 brick, 23 stone, 14 concrete)
  - 106 have `building:colour`
  - 22 have `roof:shape`
- **Reading shapefiles** needs a small Node package such as `shapefile`, used only in the build script, not in the game.

---

## 3. Our pipeline (to build)

```
raw data (gitignored data/raw/) ──► scripts/build-world.mjs ──► src/world.json (small) ──► src/campus.js ──► meshes
```

- The build script downloads or reads the raw files, crops them to the campus box, converts them to our metres (origin at Front Campus), simplifies them and writes one compact `world.json`.
- The game only loads `world.json`. That also fixes the 132k-line `campus.json` in the repo.
- Building outlines and heights come from **Toronto Massing**. **OSM** adds names and materials (matched by checking which OSM outline each massing building sits inside).

---

## 4. Visual style: "playful real"

| Rule | Why |
|---|---|
| Warm pastel palette: cream sky, terracotta, sage, butter yellow, soft navy | hoone's look; never grey and gloomy |
| A few big flat colour blocks, no textures | Toy-like and cheap to draw |
| Soft, slightly rounded shapes (bevelled edges, puffy trees) | Friendlier than sharp boxes |
| Exaggerate landmarks a bit: taller Soldiers' Tower, rounder Con Hall dome | Makes them recognisable at a glance |
| Warm hemisphere light + one sun, soft shadows, light fog far away | Depth without realism |
| Optional thin dark outlines on buildings | Cartoon readability; test whether it looks good |

### Palette (start)

| Use | Colour |
|---|---|
| Sky / fog | `#f3e6d0` |
| Old brick colleges | `#c4694a` terracotta |
| Stone (UC, Knox, Hart House) | `#e2cfa5` sand |
| Concrete (Robarts, Sid Smith) | `#bdb5a8` warm grey, never cold grey |
| Glass / modern | `#9fc4c9` soft teal |
| Roofs | Wall colour × 0.7, or slate `#6d6a7a` |
| Lawns | `#9bb067` |
| Paths | `#efe3c8` |
| Roads | `#7a726b` |
| Student | `#1e3765` navy, `#e0a43a` backpack |

---

## 5. What to add, in order

1. **Real buildings from Toronto Massing.** Correct outlines and heights, with a building split into parts where its height steps.
2. **Colour by material.** OSM `building:material`/`building:colour` → palette above, plus name rules for landmarks, plus a seeded random pick from the palette for the rest.
3. **Pitched roofs on small buildings.** Where `MAX_HEIGHT − AVG_HEIGHT` > ~1.5 m and the footprint is house-sized, walls go up to `AVG_HEIGHT` and a simple hip or pyramid roof rises to `MAX_HEIGHT`. This turns the Annex houses into cute little houses.
4. **Windows without modelling.** A small shader draws a grid of window rectangles on walls only, using world position, floor height ~3.5 m and spacing ~3 m. Use a lighter glass colour and skip the ground floor and the top strip. Optional later: lit windows at dusk.
5. **Trees.** The 2,467 real trees, drawn as instanced, low-poly puffy blobs on a short trunk, scaled by `DERIVED_HE`, with a small random tilt and colour variation. Trunks are solid in physics; canopies are not.
6. **Terrain.** Start with `SURF_ELEV` samples from the massing data; use NRCan HRDEM 1 m if that isn't good enough. Philosopher's Walk is the main dip. Rapier needs a heightfield collider.
7. **Street props.** City benches, bins, bike racks, transit shelters and Bike Share docks as tiny chunky models from Kenney/Quaternius (CC0). Some become obstacles in M3.
8. **Landmark blockouts (M4).** Robarts, UC, Con Hall, Hart House + Soldiers' Tower, Sid Smith, Bahen/Myhal, each a hand-made playful version that replaces its massing block.
9. **Playful extras.**
   - Name signs that pop up as you pass a building, with our own joke captions
   - Squirrels and geese
   - Bouncy squash-and-stretch on the student when landing
   - Dust puffs while sprinting

### Size budget

Keep `world.json` + trees + terrain **under ~3 MB** compressed, and the game at **60 fps** on a laptop. Use one merged mesh per kind of thing, and instancing for trees and props.

### Credits to show

"© OpenStreetMap contributors", "Contains information licensed under the Open Government Licence – Toronto", and the Canada OGL if we use HRDEM. Also keep "Unofficial fan project".
