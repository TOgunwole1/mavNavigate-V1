# Routes service

The one service that already exists: Valhalla, an open-source routing engine, behind a small Node API, in Docker. Source: `handoff/coding-agent/mavnavigate-routing/`. Read its `README.md` and `DEPLOY_VALHALLA.md` before changing anything.

**Status (Dec 18, 2026): deployed and public** at `https://mavnavigate-routes.tailcfc509.ts.net` through Tailscale Funnel. `POST /v1/route` and `GET /health/routes` answer from the internet; `/health` and everything else get 404. Earlier: 18 tests passed on a tiny made-up campus with Valhalla 3.9.3.

**Live check on the real map (Dec 18, 2026)**, `test/live.mjs` against `https://mavnavigate-routes.tailcfc509.ts.net`: 8 of 9 checks pass. Walking, riding, step-free, driving in and walking in from off campus all return believable routes in 0.24 to 1.12 seconds; outside Dallas-Fort Worth and bad requests are refused; the step-free route on the test pair has no stairs.

**It failed one: blocked crossings weren't avoided at three of the six.** **Fixed and deployed Dec 18, 2026.** Applied on the server at `/opt/mavnavigate-routing` (gateway rebuilt, Valhalla untouched). `live.mjs` afterwards: **all checks pass**. Blocked, Cooper stays 182 m away, Davis 113 m, Collins 159 m, Bowen 202 m, Center 192 m; Mesquite still untested by its drive. Server notes: the gateway is published on `127.0.0.1:8090` (not 8080), Docker needs `sudo`, and `test/live.mjs` lives only on the developer's laptop. Backup of the pre-fix code: `~/routing-backup-2026-12-18-2257.tgz` on the server.

What was wrong, for the record: A drive across each crossing, with and without it in `blocked`:

| Crossing | Closest point, open | Closest point, blocked | Warning |
| --- | --- | --- | --- |
| Cooper | 8 m | 8 m (same route) | none |
| Davis | 6 m | 6 m | none |
| Collins | 7 m | 7 m | none |
| Bowen | 4 m | 202 m | none |
| Center | 2 m | 192 m | none |
| Mesquite | test route didn't pass it (116 m) | | |

So a driver can be sent straight over a crossing students marked blocked, with no warning. Likely causes, to confirm:

1. `exclude_locations` removes only the road segment nearest each point. Where the street is two one-way roadways (Cooper's route includes "Make a left U-turn to stay on North Cooper Street"), or the point sits slightly off the street, the segment the route uses isn't the one excluded.
2. `server.mjs` sets `warning` only when Valhalla finds no route with the exclusion. It never checks whether the route it got still passes the crossing.

**The fix** (20 of 20 tests on the made-up campus; the patch and the updated `test/live.mjs` are kept outside this repo, in `~/Downloads/mavnavigate/routing-fix-deployed/`):
- Exclude a small area instead of a point: Valhalla's `exclude_polygons` with a box of roughly 15 to 20 m around each blocked crossing, which removes every segment crossing it. Check that Valhalla 3.9.3 accepts it, and keep the box small enough not to close parallel streets.
- After routing, measure the route's distance to each blocked crossing. If it's within about 25 m, set `warning: "blocked_crossing_on_route"`.
- Add a made-up-campus test with a two-roadway street, and rerun `live.mjs` plus the six-crossing check above.
- Also confirm the six crossing positions in `gateway/settings.json` sit on the road where it meets the track.

**Also check on the server:** the rate limit counts visitors by the last `X-Forwarded-For` address (`TRUST_PROXY=yes`). Confirm that Tailscale Funnel, or whatever sits between it and the service, sets that header to the real visitor's address. If it doesn't, every phone shares one limit of 600 a minute.

## Layout

| Part | What it is |
| --- | --- |
| `valhalla/` | The engine image, and `build.sh`, which downloads Texas from Geofabrik, cuts out Dallas-Fort Worth, applies the campus rules and builds the routing tiles |
| `gateway/server.mjs` | The API. Despite the folder name, this is the **Routes service**, not the API gateway |
| `gateway/settings.json` | Area, rate limit, walking and riding speeds, crossing positions, distance limits |
| `config/campus-rules.json` | Changes to single paths by OpenStreetMap way ID. Empty for now |
| `test/run.sh`, `test/api.test.mjs`, `test/make_map.py` | The 18 tests on a made-up campus |
| `test/live.mjs` | Checks a running server against the real map |
| `docker-compose.yml` | `build-map` (run once), `valhalla` (private, no ports), `gateway` on `127.0.0.1:8080` |

Map data is from OpenStreetMap, so the app must show "© OpenStreetMap contributors". Valhalla is MIT licensed.

## The API

```http
POST /v1/route
{ "mode": "walk" | "ride" | "drive", "stepFree": false, "blocked": ["cooper"],
  "from": {"lat": 32.7297, "lon": -97.1129}, "to": {"lat": 32.7318, "lon": -97.1106} }
```

| Field | Values |
| --- | --- |
| `mode` | `walk`, `ride` (scooter or bike), `drive` |
| `stepFree` | `true` or `false`. Avoids all stairs, also on the final walk after driving |
| `blocked` | Crossings to avoid: `bowen`, `davis`, `cooper`, `center`, `mesquite`, `collins` |

Reply: `mode`, `stepFree`, `meters`, `minutes`, `legs`, `metersLeftAtEnd`, `warning`, `credit`. Each leg has `mode`, `meters`, `seconds`, `points` (the line to draw) and `steps`. Each step has `text`, `meters`, `seconds`, `at` (index into `points`) and `stairs`. A drive that ends away from the door gets a second leg on foot. `warning` is `blocked_crossing_on_route` when a blocked crossing couldn't be avoided.

| Error | Status | Meaning |
| --- | --- | --- |
| `bad_request` | 400 | Malformed request |
| `no_route`, `no_step_free_route` | 404 | Nothing connects the two points |
| `outside_area` | 422 | A point is outside Dallas-Fort Worth (-97.60, 32.45 to -96.45, 33.10) |
| `route_failed` | 422 or 503 | Valhalla refused for another reason |
| `slow_down` | 429 | Over 600 requests a minute from one address |
| `too_large` | 413 | Body over 4 KB |
| `routing_unavailable` | 503 | Valhalla isn't answering |

## How each way of travel behaves

| Mode | Behavior |
| --- | --- |
| Walk | Pedestrian, 5.1 km/h, stairs allowed |
| Step-free | Valhalla's wheelchair setting. Refuses all stairs and says so when no route exists |
| Ride | The walking paths at 16 km/h, with a stairs penalty: goes around stairs if the detour is within about 10 minutes, otherwise marks the stairs step with `"stairs": true`. Step text says "Ride" instead of "Walk" |
| Drive | Auto costing, one-way streets respected. Stops at the nearest street, then walks the rest (up to 800 m) |
| Blocked crossing | Avoided with `exclude_locations`. If no route avoids it, the route uses it and sets the warning |

The riding speed and stairs handling are suggested values, not yet approved by the developer.

## Deploying (Step 1, Dec 18)

Follow `DEPLOY_VALHALLA.md` exactly. In short:

1. **Ask the developer, in one message:** the server address and SSH user (SSH key only; never ask for a password or private key in chat), the web address to use and who controls its DNS, what else runs on the server and whether something already uses ports 80 and 443, and whether Cloudflare or another proxy is in front.
2. Check the server: about 10 GB free disk, an estimated 4 GB of memory and 2 cores, Docker with Compose v2.
3. Copy the folder to `/opt/mavnavigate-routing` without `data/`.
4. `docker compose build`, then run `build-map` under `nohup` and wait for `Done.`. If memory runs out, build on another computer and copy `data/tiles` and `data/valhalla.json` over.
5. `docker compose up -d`, check `/health`, run `test/live.mjs` against `localhost:8080`.
6. Add HTTPS through Caddy or the existing nginx. Show the developer any change to an existing web server and wait for a yes.
7. From outside the server: `live.mjs` passes over HTTPS, ports 8080 and 8002 don't answer, and the logs contain no coordinates. Ask before rebooting; after a reboot it must come back by itself.

**Never:** open ports 8080 or 8002 to the internet, turn on request-body logging, raise Valhalla's log level, stop or reconfigure anything else on the server, change the firewall before confirming SSH stays allowed, rewrite the service, or swap Valhalla for another engine. If something fails, report the exact error. Don't edit a failing check to make it pass.

Two `live.mjs` checks depend on the real map. The step-free walk may report that no step-free route exists, which may mean a path is missing on OpenStreetMap. The blocked Cooper crossing check prints how far the detour stays from the crossing. Report both results to the developer.

**Done when** the route server runs on the real map behind HTTPS, and five real campus trips return sensible routes. Give the developer: the HTTPS address, the size of `data/`, memory in use, build time, the `live.mjs` output, and a list of everything changed on the server.

## The change it needs: a `park` point (FR-24, FR-30)

**Off the to-do list since Dec 30, 2026 (the developer's choice). Don't build it.**

Driving must end at a parking lot the driver's permit allows, then walk. Riding ends at the nearest bike rack. The service can't pick a lot, because the permit never leaves the phone (FR-32). So:

- The **app** ships the list of lots and racks, picks the right one on the phone, and sends it as an optional `park` point.
- The **service** adds `park`: when present, route `from` → `park` in the chosen mode, then `park` → `to` on foot (step-free if asked). Return both legs as today.
- Validate `park` like `from` and `to` (numeric, inside the area).
- Add tests for it to `test/api.test.mjs` on the made-up campus, and a check to `live.mjs`.
- Keep today's behavior when `park` is absent.

Don't add server-side lot lists or permits. See `04-directions.md` for the app side.

## Looking after it

| Job | Command |
| --- | --- |
| Newer map, about monthly | `REFRESH_MAP=yes docker compose run --rm -T build-map && docker compose restart valhalla` |
| Campus rule changed | `docker compose run --rm -T build-map && docker compose restart valhalla` |
| Code changed | `docker compose up -d --build` |

Run `live.mjs` after each. Copy `data/tiles` before refreshing the map so you can go back.

To change one path on campus, edit `config/campus-rules.json`, for example `{ "ways": { "123456": { "foot": "no" } } }`, then rebuild. Missing paths, stairs or doors are better added on openstreetmap.org, followed by a rebuild with `REFRESH_MAP=yes`.

## Open

- How complete are UTA's walkways, stairs and doors on OpenStreetMap?
- Does UTA restrict riding on any walkways?
- Should scooters and bikes use streets and bike lanes off campus? For now they use walking paths everywhere.
