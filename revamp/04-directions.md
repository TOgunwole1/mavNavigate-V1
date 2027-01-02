# Directions

Routes on and off campus, drawn in the app. Step 3 of the build order (Dec 21-22). Requirements FR-15 to FR-19, FR-21 to FR-24, FR-29 to FR-32, and EV-5 and SO-21, which reuse the same route screen.

The server side is in `08-routes-service.md`.

## Screens

| File | Screen |
| --- | --- |
| `Dir` | Choose a route (on campus): from, to, Walk / Ride / Drive with times, step-free switch, Start |
| `Start` | Choose a start: my location or a building; says when you're off campus |
| `Go` | On the way: next turn, arrival time, distance left, End |
| `NoStep` | No step-free route |
| `NoRoute` | Route can't be drawn: Apple Maps / Google Maps / Try again |
| `Away` | Choose a route from off campus |
| `Permit` | Say where you can park |
| `DriveIn` | Driving in on the street map |
| `Enter` | Reaching campus: the street map hands over to the 3D campus |
| `Park` | At the lot: check the sign, walk the rest, "This lot is full" |
| `RideIn` | Riding in to the nearest bike rack |
| `WalkIn` | Walking in from off campus |

Flows: `map-and-mavpulse-get-directions-from-the-tab-bar-*`, `map-and-mavpulse-no-route-to-show-*`, `map-and-mavpulse-drive-in-from-off-campus-*`, `map-and-mavpulse-ride-or-walk-in-*`. The street map in those screens is a drawing; the times and lot name are examples.

## How a route works

1. The user picks a destination: a building from search or a tap, an event's building, or a post's building.
2. The start is the current position (asking for location first if needed) or a building they choose (FR-16).
3. They pick walk, ride (scooter or bike) or drive (FR-22), and optionally step-free.
4. For drive and ride, the **app** picks where the trip ends before asking (see Parking below).
5. **One request** to `POST /mavnav/route` (rule 1; until the gateway is in front, `POST /v1/route` on the Funnel host), including the blocked crossings from MavPulse in `blocked`.
6. Draw `points` on the map with the latitude/longitude converter from `03-map.md`, in UTA Blue. Show distance and time (FR-17) and the step list.
7. Show "© OpenStreetMap contributors" wherever a route is shown (rule 9).

The request and reply are in `08-routes-service.md`. Keep each step's `text` available to the directions screen; spoken directions (FR-33) come after this build and will read it.

## Requirements

| ID | What to build |
| --- | --- |
| FR-15, FR-22, FR-23 | Routes for walking, scooter or bike, and driving, only on paths where that way of travel is allowed, one-way streets included. The server already does this |
| FR-16 | Choose a start building instead of the current position. Required when location is refused |
| FR-17 | Show distance and estimated time |
| FR-18 | Step-free option. When none exists, show `NoStep` ("We won't send you up stairs without asking") with Choose another start and Show the route with stairs. **Never quietly use stairs** |
| FR-19 | Ask for a new route when the user is more than **30 m** off the line for **10 seconds**, at most **once every 15 seconds**. These numbers aren't approved; keep them in the settings file |
| FR-21 | When the service can't answer (no reply, `routing_unavailable`, `outside_area`), offer Apple Maps or Google Maps (`NoRoute`). Trips that start outside Dallas-Fort Worth always go this way |
| FR-24 | Driving ends at the nearest parking lot to the building that the user's permit allows, then walks. "This lot is full" picks the next nearest |
| FR-29 | Trips can start anywhere in Dallas-Fort Worth, by car, scooter or bike, or on foot |
| FR-30 | Walking ends at the building. Riding ends at the nearest known bike rack, or at the building when none is known |
| FR-31 | Off campus, draw the route on a street map; at the campus edge, switch to the 3D campus and keep the same route and instructions |
| FR-32 | Ask for the UTA permit the first time someone taps Drive, with a Skip button. Store it **on the phone only**; never send it |

A ride may still include stairs when going around them is very long; the server marks that step `"stairs": true`. Show it clearly in the step list.

## Parking and bike racks (FR-24, FR-30, FR-32)

**Off the to-do list since Dec 30, 2026 (the developer's choice). Don't build it.** Drives end at the nearest street, then on foot, and rides end at the building.

The route service stops a drive at the nearest street. It doesn't know about lots or permits, and it mustn't learn the permit. So:

- **Ship a list of lots in the app**: position and accepted permits, from UTA Parking and Transportation. Also a list of bike racks, if one can be found.
- The permit choices on `Permit`: Commuter East, Commuter West, Commuter South, Resident, Faculty or staff, Visitor or no permit, and garages and meters you can pay for. Confirm the real list against UTA's published permits.
- **Pick the lot on the phone**: nearest to the building that the permit allows. "This lot is full" moves to the next nearest.
- Send it as the optional `park` point. The service must be changed to accept it: drive to `park`, then walk to `to` (see `08-routes-service.md`).
- Riding uses the same `park` point for the nearest rack.

The lot and rack lists, the street map, and ending at a lot are **not built yet**.

## Off campus (FR-29 to FR-31)

**Trips from off campus are in this build** (decided Dec 18, 2026).

- **Changed Dec 24, 2026:** the developer chose to try `react-native-maps`, which works in Expo Go. The next three points describe the earlier plan, MapLibre.
- The 3D model has no streets outside campus. Draw those routes on a street map with `@maplibre/maplibre-react-native` and OpenStreetMap vector tiles for Dallas-Fort Worth, styled in the app's colors.
- It needs a development build, not Expo Go. **Check that its version matches the app's Expo and React Native versions first**, especially if Expo is upgraded.
- The route service doesn't provide map tiles. Where the tiles come from (a tile host, or self-hosted on the developer's server) is undecided; ask the developer. Tile requests must not carry the user's position beyond what the map view needs.
- At the campus edge, switch to the 3D campus and carry on with the same route and instructions (`Enter`).
- Scooters and bikes use walking paths for now, even off campus. Whether they should use streets and bike lanes off campus is an open question.

## Entry points that reuse this screen

- **Map:** search result or tapped building, then Directions.
- **Event page (EV-5):** Directions to the event's building. Events give a location name; match it to a building in the model by name. If no building matches, offer the outside map app.
- **Social post (SO-21):** the post's building. Don't build a second route screen.
- **Study spot list (MP-19):** opens the building screen, which has Directions.

## Done when

- 20 building pairs each return a route in under 2 seconds (NFR-4).
- All three modes and step-free work on a phone outdoors.
- Turning the route service off offers the outside map app.
- A route with a blocked crossing avoids it, once MavPulse is in.
