# The campus map

The Map tab, rebuilt. Steps 1 and 2 of the build order (Dec 18 risk check, Dec 19-20 build). Requirements FR-1 to FR-14 and FR-28.

## Screens

| File | Screen |
| --- | --- |
| `Map` | Map, with the Right now line, 2D button, layers, position, search and report button |
| `Calm` | Map with nothing to report |
| `Flat` | Map in 2D |
| `Night` | Map at night |
| `Place` | Building, after a tap or a search |
| `Search` | Search results |
| `Filter` | Filter buildings |
| `Loc` | Ask for location |
| `NoMatch`, `Offline` | Shared screens (see `02-app-foundation.md`) |

Flows: `map-and-mavpulse-filter-buildings-*`, `shared-search-finds-nothing-*`, `shared-no-connection-*`.

## The model

Use `uta_campus_mobile.glb` from `handoff/coding-agent/map/`. Copy it into `assets/models/` and stop shipping `university.glb`.

| | V1 `university.glb` | `uta_campus_mobile.glb` | `uta_campus_mobile_plain.glb` (backup) |
| --- | --- | --- | --- |
| Size | 47.7 MB | 2.6 MB | 6.4 MB |
| Triangles / draw calls | ~758,000 / 1,501 parts | ~122,000 / 21 | same as mobile |
| Extensions | | `EXT_meshopt_compression`, `KHR_mesh_quantization`, `EXT_texture_webp`, `KHR_materials_unlit` | `KHR_mesh_quantization`, `KHR_materials_unlit` |
| Drawn on | | desktop browser only | desktop browser only |

Ship only one of the two new files.

### Step 1 risk check: does it load on a phone?

The mobile model uses meshopt compression. Before loading, call `loader.setMeshoptDecoder(MeshoptDecoder)`. **The decoder needs WebAssembly, which React Native's standard JavaScript engine may not provide.** WebP textures also need checking on each phone.

- Load `uta_campus_mobile.glb` on both test phones.
- If it fails, use `uta_campus_mobile_plain.glb` and tell the developer. It needs no decoder.
- If both fail, stop and tell the developer.

**Done when** the new model draws on both phones.

### What's inside

- Frame: Y is up, north is +Z, east is **-X**, and 1 unit is about 225 m.
- Nodes: `Campus` > `Ground` (`Ground_Base`, `Water`, `Parking_Lots`, `Streets`, `Walkways`, `Lawns`, `Lawns_Curbs`, `Athletic_Fields`, `Athletic_Fields_Curbs`), `Trees` (`Tree_Crowns`, `Tree_Trunks`), `Buildings` (one mesh per facade material plus `Buildings_Roofs`), `Labels` (`Labels_Buildings`, `Labels_Streets`, `Labels_Parking_Lots`).
- Every building vertex carries a `_BUILDING_ID` attribute, exposed by three.js as `geometry.attributes._building_id`. It indexes the building table in the `Buildings` node's `userData.buildings`. Verify whether the index starts at 0.
- **131 buildings: 91 named and 40 generic** ("Building NN", `generic: true`, not labeled on the UTA map). Each entry has:

```json
{ "name": "Justin D. Wilson Batting Facility", "abbr": "BBC", "type": "athletic",
  "floors": 1, "height_m": 4.8, "center": [7.676, 0, -3.750],
  "label_point": [7.734, 0.021, -3.794], "generic": false }
```

- Heights are estimates and some floor counts were adjusted by hand. Don't present heights as exact.
- The model comes from the September 2025 UTA campus map, so later construction is missing.
- **The University Center is being demolished and rebuilt** (started 2026; no published end date, a 2024 estimate said about three years). The model still shows the old building. Mark it under construction on its building screen, and get the current fences and open entrances from the developer; MavPulse lists it as a closure. UTA's interactive map (maps.uta.edu) is a JavaScript app whose data couldn't be read automatically, so anything else under construction has to come from the developer or a site walk.

## Requirements

### Showing the campus (FR-1, FR-2, FR-28)

- Show buildings, streets, walkways and parking lots. Pan, zoom and rotate by touch. The map **always opens in 3D**.
- **2D view:** one button above the position button switches views. Use the **same loaded model** with an orthographic camera looking straight down, north at the top. Hide the trees, use flat colors, allow pan and zoom but no tilt. Don't load a second model or a map from another site. Keep the same place in view when switching. Search, taps, the pointer, position, routes and live conditions all work in both views.
- **Redraw only when something changes** (NFR-11): use on-demand rendering, not a continuous loop. Expect no frames while the map is idle.
- **Lighting:** ship the lighting file in the app, or use simple lights. V1's `Environment preset="city"` downloads it from another site. Remove it.
- **Load time:** usable within 5 seconds of opening the app; at least 30 frames a second while moving (NFR-1, NFR-2), on a mid-range phone.

### Labels (FR-4)

Building labels stay upright from every direction. **Hide the model's own `Labels` node**: those labels lie flat and read upside down from the south. Draw labels in the app at each building's `label_point`. The designs label only some buildings at a time, so thin them out as the camera zooms out.

### Load failure (FR-5)

Show an error with a retry button if the model fails to load (shared `Offline` screen: "The map didn't load", search still works).

### Tapping a building (FR-6, FR-7, FR-8)

- A tap finds the building under the finger by raycasting and reading `_building_id` at the hit. Don't recolor the building.
- Show its name, abbreviation, type and floors in the `Place` sheet.
- Pop up the pointer on its roof:
  - Stand the pointer's tip on the roof: `center` x and z, at height `height_m / 225` in model units.
  - Keep it facing the camera at a fixed size on screen, about 64 wide.
  - It pops up with a small bounce in about 0.45 seconds, and without motion when the phone asks for reduced motion.
  - It stays on the destination during directions.
  - Load it from one file (`mavnavigate-pointer.svg`) so it can be swapped.
- The 40 generic buildings: say the building has no known name when tapped, and show what's known.

**`Place` also shows** walking, riding and driving times, study spot status, and events in that building. Times need a position and a route request; open the route only when the user asks. Study spots come from MavPulse (`05-mavpulse.md`), events from the events feed (`06-events-and-grubs.md`). Every part of the sheet must work when those services don't answer.

### Search (FR-9, FR-10, FR-11)

- **Codes:** the model's `abbr` values match UTA's official room codes (checked against UTA OIT's classroom list), such as CARH for Carlisle Hall and LS for Life Sciences. People also use other codes (LSB, ELB, FAB) and names ("W.A. Baker Chemistry Research Building"); match the `searchAliases` in `building-departments.json` too. Watch the clashes noted there: **CH** is College Hall, not Carlisle Hall, and **ARC** is the Amphibian and Reptile Diversity Research Center, not the aerodynamics building (ARB).

- Search by full or partial name or abbreviation, ignoring case. Results within 300 ms of typing (NFR-3).
- **No network calls** (rule 1, NFR-12): search reads the building table in the app. It must work in airplane mode (NFR-9).
- Leave the 40 generic buildings out of results.
- Choosing a result centers the map on it and selects it.
- No match: the shared `NoMatch` screen, keeping the text for editing.
- The design shows a walking time beside each result ("4 min walk"). That can't come from the route service without breaking rule 1; estimate it on the phone from straight-line distance when position is known, or leave it out. Ask the developer which.

### Filter by department (FR-12)

**Off the to-do list since Dec 30, 2026 (the developer's choice). Don't build it.** Search finds buildings by name, code and other names, not by department.

- Filter buildings by department. A building can hold several departments.
- The developer supplied departments for **24 of the 91 named buildings**: `revamp/data/building-departments.json`, keyed by the model's building names. Ask for the rest, starting with Ransom Hall, Preston Hall, SEIR, College Hall and the University Administration Building.
- Add it to the app's building data, not the model, so it can change without a rebuild (NFR-10). Each building gets `departments` (a list) and later `campusArea` (one value).
- The `Filter` screen also shows campus area (FR-25), which isn't in this build unless everything else is done, and class schedule import (FR-26, FR-27), which comes later: `16-schedule-import.md`.

### Position (FR-13, FR-14)

- Ask for location **only when it's first needed** (tapping the position button, or starting directions), with the `Loc` screen first. V1 asks as the map opens; remove that.
- Show the position on the map, or say the user is off campus and how far away. **Never turn off-campus users away**: they can get directions from where they are (FR-29).
- Location stays on the phone (rule 3). Never log it.
- **Weather:** if the map shows weather, request it for a fixed campus point. Weather in the revamp design comes from MavPulse's weather alerts, so V1's weather widget may simply go; ask the developer.

### Latitude/longitude conversion

Not built yet. Needed for position, routes, MavPulse markers and shuttles.

- Write **one function** from latitude and longitude to model coordinates, and **one** back.
- Model frame: Y up, north +Z, east -X, 1 unit ≈ 225 m.
- Fit it using buildings whose real coordinates are known (MavPulse has checked ones). Test it on buildings you didn't use for the fit.
- **Don't use** V1's sample coordinates in `constants/buildings.ts`; at least three are 200 to 340 m off.
- The limit is 15 m on the test buildings (a suggested number; keep it in the settings file).

## Done when

- An automated test taps all 131 buildings in both views and gets the right one (NFR-5).
- Search works in airplane mode.
- The converter is within 15 m on the test buildings.
- No frames are drawn while the map is idle.
