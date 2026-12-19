# MavPulse: live campus conditions

A new feature in the app, and a new service. Step 4 of the build order (Dec 23-24). Requirements MP-1 to MP-19.

MavPulse already exists as a web app (`ecremellap/MavPulse`, plain JavaScript on Firebase). The revamp **rebuilds it in React Native as part of the map, with no login.** It drops accounts, email verification, points and the leaderboard, and moves reports off Firebase into the `mavpulse` schema.

## Reuse, don't rewrite

- `logic.js` holds the rules as pure functions with no screen or network code. **Reuse it and its tests (`tests.js`).** Don't rewrite the rules.
- `relay/worker.js` relays the TripShot shuttle feed and the Central Library headcount. Port it into the MavPulse service (shuttles are in this build).
- **The service is Node (TypeScript)** (decided Dec 18, 2026), so it runs `logic.js` unchanged, with its 114 tests. The **app** reuses the same file for the checks it runs on the phone. Keep the two copies identical; a rule change goes into both with a test.
- `parseTripShotRoute` in `logic.js` parses a shuttle route.
- The website says "Clear" when nobody has reported; **the app says "No reports"**.

## Screens

| File | Screen |
| --- | --- |
| `Map`, `Calm`, `Flat`, `Night` | The Right now line on the map ("Right now: Cooper blocked", "Right now: all quiet") |
| `Now` | The Right now sheet |
| `Cross` | Tap a crossing: Still blocked / It's clear |
| `Report` | What do you see? Rail crossing, Closed path, Parking lot, Study spot |
| `Sent` | Thanks, report sent |
| `Live` | Tap a marker on the map: Still closed / It's open |
| `Layers` | Map layers |
| `Study` | Study spots |
| `Bus` | Shuttles |
| `Route` | A shuttle drawn on the map |

Flows: `map-and-mavpulse-see-whats-happening-now-*`, `map-and-mavpulse-report-something-from-the-map-*`, `map-and-mavpulse-choose-what-the-map-shows-*`, `map-and-mavpulse-find-a-shuttle-*`.

## The Right now line and sheet (MP-16, MP-17, MP-1)

- **No MavPulse tab.** One line on the map, in every view, opens a sheet called **Right now**.
- The line always starts with **"Right now:"** and has an arrow. It names the most serious thing first: **a blocked crossing, then a closure, then a weather alert.** Two or more blocked crossings read "2 crossings blocked". With nothing to report it says **"all quiet"**.
- If the service can't be reached, say so. **Never show "all quiet" without fresh data.**
- The sheet starts with the six crossings, in this order: **Cooper, Center, Mesquite, Davis, Collins, Bowen**, each **Blocked**, **Clear** or **No reports**. Tapping one opens "Still blocked" / "It's clear" directly and skips the Report menu.
- **Don't put crossings on the map** (MP-16). They live in the sheet only.
- Below the crossings: one row each for **closures, study spots and shuttles**. Anything with nothing to report shares one gray line ("Nothing to report: weather, city road work").
- **Traffic (decided Dec 18, 2026):** live incidents from **TomTom**, plus official City of Arlington road work and student closure reports (road closed, lane closed, flooding, accident, construction, event traffic). MavPulse itself had no live traffic feed. The TomTom key lives only in the service. Details in `SERVICES_AGENT.md`, section 6.1.

## Reports (MP-2 to MP-6, MP-14, MP-15)

| ID | Rule |
| --- | --- |
| MP-2 | Anyone can report a crossing, closure, parking lot or study spot, without signing in |
| MP-3 | A blocked crossing is **confirmed** only when 2 different reporters report it within 5 minutes |
| MP-4 | Reports expire after **20 minutes** (crossings), **60** (study spots), **90** (parking lots), **12 hours** (closures) |
| MP-5, MP-14 | One report per place every **2 minutes** per reporter, and **six in 10 minutes**. "Clear" reports don't count toward the six. Enforce on the phone **and** on the service |
| MP-6 | Label everything as **official**, **posted** or **reported by students** |
| MP-15 | The database makes the report ID. The sender is stored only as a hidden code that the service **never returns** |

- **The hidden code:** the app creates a random code on the first report and reuses it after that, so the limits work without an account. It isn't tied to the device's identity, a person or a login. The service never returns it in any response (rule 4).
- The service also needs a per-address limit, since a code can be reset by reinstalling. Keep it generous for campus Wi-Fi.
- A report sends only the spot the user confirms, never the phone's position (rule 3, NFR-7).
- The rail crossing has four states in the requirements' state diagram, based on MP-3 and MP-4. The 20 minutes count from the latest blocked report. "Likely blocked" comes only from a confirmed crossing nearby, never from a single report. Use `logic.js`, which already implements this.

## On the map (MP-12)

- Show **closures, parking lots and study spots** as markers in both views, placed with the latitude/longitude converter. A shuttle route appears only after the user taps it.
- `Layers` turns them on and off: Closures (always on), Parking lots (how full), Study spots (open or busy), Weather alerts (official). The requirements' MP-9 (layers start turned off) is a Should; follow the design.
- Tapping a marker opens `Live` with "Still closed" / "It's open".

## Study spots (MP-19)

- List study spots with their hours, marked **official** or **posted**, and the latest student report. **Open ones first.**
- Tapping one opens its building screen (`Place` in `03-map.md`).
- Hours come from MavPulse's sources: **official** library hours from UTA Libraries' LibCal feed (Central, Science & Engineering, West Campus, and spaces inside Central), and University Center's **posted** hours from MavPulse's reference data. The Central Library also has a live headcount (UTA Libraries' occupancy counter, cached 60 seconds). No table is needed.

## Shuttles (MP-18)

**In this build**, and UTA allows the app to use the live shuttle feed (decided Dec 18, 2026).

- List routes running now, with the next stop and minutes. Tapping one draws its line and buses on the campus map.
- Port `relay/worker.js` into the MavPulse service, reuse `parseTripShotRoute`, and cache the feed for **10 seconds**.
- Convert coordinates with the function from `03-map.md`.
- Ask for new data **only while a shuttle screen is open.**
- Without live data, show the posted schedule and label it as posted.
- **Show no rider counts.**

## Blocked crossings and routes

Send the crossings MavPulse reports as blocked to the route API in `blocked` (see `04-directions.md`). MavPulse and Routes never call each other; the app passes them along.

## The service

Owns the `mavpulse` schema (`place`, `condition_report`; see `09-database.md`).

| Address | Does |
| --- | --- |
| `GET /mavnav/pulse/conditions` | Everything Right now and the map layers need, in one request: crossing states, closures, parking lots, study spots, weather alerts, each labeled official / posted / reported. Never `reported_by` |
| `POST /mavnav/pulse/reports` | `{place_id, status, code}`. Checks the MP-5 limits, saves, returns the report without the code |
| `GET /mavnav/pulse/shuttles` | Live shuttle routes, cached 10 seconds |
| `POST /mavnav/pulse/events/{id}/view`, `GET /mavnav/pulse/events/views` | The event view counter (decided: it lives here; see `06-events-and-grubs.md`) |
| `GET /health` | |

- **MP-13:** the service collects the public feeds, so the phone makes one request instead of calling each feed. Today MavPulse's app calls most feeds directly; that work moves here.
- Feeds: National Weather Service (alerts), Open-Meteo (weather, for a fixed campus point), City of Arlington GIS (road work), UTA Libraries (LibCal hours, Central Library headcount), TripShot (shuttles). MavPulse's Arlington Police safety layer is not in this build. The team doesn't control any of them; each can change or stop, so the service must keep working without any one of them.
- Expire reports by time rather than deleting on read, and clean up old rows daily.
- The places table needs seeding with the six crossings (positions are in the routing service's `settings.json`), the lots, study spots and any standing closures. MavPulse has checked coordinates for these.
- False reports are removed by the developer directly in the database (MP-7); nothing in the app.
- **Seed the University Center as an official closure**: it's being demolished and rebuilt. Don't list it as a study spot until the developer confirms what's open inside.

## Not in this build

MP-8 (detour drawing), MP-9 to MP-11 (optional layers, notifications, offline queue), unless everything else is finished.

## Done when

- MavPulse's tests pass.
- Two phones can confirm a blocked crossing, the line on the map names it, and a driving route then avoids it.
- No response contains the hidden code.
- With the service stopped, the line says live conditions can't be reached, and the rest of the map works.
