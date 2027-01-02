# MavNavigate services: brief for the coding agent (Spring Boot and Node)

You are helping build the server side of **MavNavigate**, a campus app for UT Arlington (UTA). The phone app is React Native and lives in a separate repo. Your job is the **microservices**: **Accounts, Social and Marketplace in Spring Boot**, and **MavPulse in Node (TypeScript)** so it can run MavPulse's existing rules file unchanged (decided Dec 18, 2026). The developer is starting with the Spring Boot services. This file is self-contained: everything you need is here. Requirement IDs (FR-6, SO-19, …) refer to the developer's requirements document.

One developer, solo project. The whole app (services and phone app) must be built by **December 29, 2026**. Store approval comes after.

**If anything here is unclear or looks wrong, ask the developer instead of guessing.** Section 12 lists what is still undecided; don't build those parts on a guess.

---

## 1. What the app does

A UTA campus map in 3D and 2D with directions, plus:

- **MavPulse:** live campus conditions: blocked rail crossings, closures, road work, weather alerts, parking, study spots, shuttles. Anonymous, no login.
- **Events:** UTA's events calendar (the app calls events.uta.edu directly), with a "Most Viewed" sort that needs a server-side view counter.
- **Student login:** mavs.uta.edu addresses only, with a code sent by email.
- **Social board:** profiles with aliases, posts with photos and a campus building, connections, private chats.
- **Marketplace:** students buy and sell used items and message each other. UTA has given permission for it.

The app's brand mark is the **M logo** from the designs (the M on UTA Blue, as in the map pointer). Don't use the UTA logo anywhere, including web pages the services serve (account deletion, image removal).

The **map needs no server**: the campus model and building table ship inside the app.

## 2. Rules that must never break

1. **The phone does little work.** Collect public feeds on the server so the phone makes one request per screen. Keep responses small.
2. **No login for routes, events or MavPulse.** Login is only for the social board and marketplace.
3. **Locations are never logged or stored**, except the place in a MavPulse report. A route's start and end are used to answer the request and then forgotten.
4. **MavPulse reports are anonymous.** The service never returns `reported_by`.
5. **Never return a student's email address to another student**, in any response. Use response DTOs, never serialize entities directly.
6. **Each service has its own project folder, its own database login and its own schema.** No service reads another service's schema. Student IDs outside Accounts are plain integers with no foreign key.
7. **The app never talks to the database.** Postgres has no public port. Never put a database password or service key anywhere the app can see.
8. **The signed-in student's ID comes from the session token**, never from the request body, URL or a header the app sets.
9. **Route replies carry "© OpenStreetMap contributors".**
10. **If one service is down, everything else keeps working.** No service may need another service just to start.
11. **Never log** request bodies, coordinates, email addresses, login codes, chat or message text. Log error names and codes only.
12. Numbers the developer hasn't approved go in each service's settings (`application.yml`), never as scattered constants. List in section 11.

## 3. Architecture

```mermaid
flowchart TD
  app[MavNavigate app] -->|HTTPS| gw[API gateway: Caddy or nginx]
  gw --> routes[Routes: existing, Node]
  gw --> pulse[MavPulse: Node]
  gw --> accounts[Accounts]
  gw --> social[Social board]
  gw --> market[Marketplace]
  routes --> valhalla[Valhalla]
  pulse --> feeds[Public data feeds]
  pulse --> dbp[(mavpulse schema)]
  accounts --> mail[Email provider]
  accounts --> dba[(accounts schema)]
  social --> dbs[(social schema)]
  market --> dbm[(marketplace schema)]
  accounts <-->|internal: blocks, deletion, removed images| social
  accounts <-->|internal: blocks, deletion, removed images| market
  social --> photos[Photo storage]
  market --> photos
```

| Service | Language | Owns | Job |
| --- | --- | --- | --- |
| **Routes** | Node (already built) | nothing | Valhalla routing. **Don't rewrite it in Spring Boot.** See section 5 |
| **MavPulse** | Node 22, TypeScript | `mavpulse` schema | Anonymous condition reports, public feeds, shuttles, event view counts (section 6.4) |
| **Accounts** | Spring Boot | `accounts` schema | Login by email code, sessions, terms, blocks, account deletion, image removal list |
| **Social** | Spring Boot | `social` schema | Profiles, posts, feed, search, connections, private chats, reports |
| **Marketplace** | Spring Boot | `marketplace` schema | Listings, search, filters, conversations, reports |

**Where it runs:** everything on the developer's own server, each in its own Docker container: the gateway, every service, Valhalla, **Postgres** and the **photo files** (decided Dec 18, 2026: no Supabase). One database with four schemas, one per service.

**Limits** are the server's disk and memory; ask the developer for both before sizing photo storage.

### When something is down

| Down | What still works |
| --- | --- |
| Routes or Valhalla | Everything else; the app offers Apple or Google Maps |
| MavPulse | Everything else, and routes without live crossing data |
| Accounts | Map, routes, events, MavPulse; existing sessions keep working until they expire |
| Social or Marketplace | Everything else |
| Postgres | Map, routes, events |

## 4. Conventions

These are proposals unless marked. Agree any change with the developer.

**Shared by every service, whatever the language** (the app relies on them): the error format, `GET /health`, keyset paging, the logging rules, rate limits from the last `X-Forwarded-For` entry, Docker binding, secrets from the environment, and each service migrating only its own schema. They're spelled out in the Spring Boot list below; the Node list says how MavPulse meets them.

### Spring Boot (Accounts, Social, Marketplace)

- **Already set up (Dec 18, 2026)** at `~/Documents/mavnav-services/`: `accounts-service`, `social-service` and `market-service` generated by Spring Initializr (**Spring Boot 4.2.1**, Java 21, Maven), each building with `JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 ./mvnw -DskipTests package` (the machine's default Java is 25). Each has its `V1__init.sql` in `src/main/resources/db/migration/` and an `application.yaml` (database from `DB_URL`, `DB_USER`, `DB_PASSWORD`; ports 8082, 8083, 8084; only health exposed). The database setup is in `db/` (see its README); MavPulse's migration waits in `db/migrations/mavpulse/`. No Java beyond Initializr's has been written.
- **First fix before any test passes:** the generated `TestcontainersConfiguration` uses `postgres:latest` and an empty database. Use `postgres:17`, and run `db/init/01-roles.sh` in the container (or a test-only script creating the service's role and schema) so Flyway, with `create-schemas: false`, finds its schema and runs as the service role, as in production.
- Spring Boot 4 starter names: `spring-boot-starter-webmvc` (not `-web`), `spring-boot-starter-security-oauth2-resource-server`, `spring-boot-starter-flyway`; each has a matching `-test` starter.
- **Java 21, the newest stable Spring Boot** (no SNAPSHOT or milestone), **Maven**, one Spring Boot application per service (decided Dec 18, 2026). Layout: one folder and Git repo, `mavnav-services/`, with `accounts-service/`, `social-service/` and `market-service/` inside, each its own Maven project. Group `com.mavnavigate`, packages `com.mavnavigate.accounts`, `.social`, `.market`. No shared `common` module to start: the few shared pieces (session checking, error format, internal secret check) are small enough to copy, and can become a module later.
- **Starters per service:** Spring Web, Validation, JDBC API (or Spring Data JDBC), PostgreSQL Driver, Flyway Migration, OAuth2 Resource Server, Actuator (health only), Testcontainers. Accounts signs tokens with the JOSE support that comes with the resource server; no extra JWT library.
- **Web:** Spring MVC with virtual threads on (`spring.threads.virtual.enabled=true`).
- **Data:** Spring Data JDBC or `JdbcClient` is simplest for this schema. JPA is fine too. Map results to **DTO records**; never return entities.
- **Schema migrations:** split the provided schema (section 7) so each service owns its part as Flyway migrations in its own schema (`spring.flyway.schemas=social`, and so on). Don't let one service migrate another's schema.
- **Connection pool:** HikariCP, about 5 connections per service. Connect to the Postgres container by name on the private Docker network (for example `jdbc:postgresql://postgres:5432/mavnavigate`) as the service's own role; test each role's connection first.
- **Errors:** `{"error": "snake_case_code", "message": "Plain sentence"}` with a fitting HTTP status, through one `@RestControllerAdvice`. The app shows its own wording per code. Never leak stack traces.
- **Headers:** `Cache-Control: no-store` on anything personal.
- **Paging:** by the last item's time and ID (keyset), never page numbers. 20 per page.
- **Validation:** Bean Validation on every request DTO. Limit body size (small for JSON; larger on photo upload addresses only).
- **Health:** `GET /health` returns `{"ok": true}` (200) or `{"ok": false}` (503) when the database or a required dependency can't be reached. Actuator may back it, but expose **only** health. Never expose `env`, `heapdump`, `httpexchanges`, `loggers` or `mappings`.
- **Logging:** no request-logging filter with payloads (`CommonsRequestLoggingFilter` off). Don't log exception messages that may contain input. Log error class names and codes.
- **Rate limits:** per visitor address (from the **last** `X-Forwarded-For` entry, which the gateway sets) and, once signed in, per student. Campus Wi-Fi puts many students behind one address, so keep per-address limits generous. Bucket4j or a simple in-memory counter is fine.
- **Memory:** every JVM costs a few hundred MB, and Valhalla needs an estimated 4 GB. Set `-Xmx` per container and check the server's memory with the developer before deploying all three.
- **Docker:** multi-stage build, JRE-only runtime image, non-root user, one container per service. Bind each service to the private Docker network or `127.0.0.1` only. **Never publish `PORT:PORT`**; Docker can bypass the server's firewall.
- **Secrets** (database passwords, signing key, internal secret, email provider key) come from environment variables on the server. Never in Git.
- **Tests:** JUnit 5 and Testcontainers Postgres running the service's own migrations. Every "done when" in section 10 should be an automated test where possible.

### Node (MavPulse)

- **Node 22 LTS, TypeScript.** Keep dependencies few, like the Routes service: a small HTTP framework (Fastify) or `node:http`, `pg` for Postgres, and nothing else without a reason.
- **`logic.js` is used as is.** Copy `logic.js` and `tests.js` from `ecremellap/MavPulse` into the service unchanged, note the source commit, and load `logic.js` as a CommonJS module (it ends with `module.exports = LOGIC`). Don't rewrite its rules in TypeScript; add a small typed wrapper if you want types. `node tests.js` (all 114) runs in the service's tests. The reference data (`data.js`, `parking-areas.js`, `libraries.js`) is copied the same way. If a rule must change, change it in `logic.js` with a test, and tell the developer so the app's copy matches.
- **Data:** a `pg` pool with `max` 5, to the Postgres container on the private network as the `mavpulse` role. Parameterized queries only.
- **Migrations:** plain SQL files for the `mavpulse` schema only, applied in order by a small script or `node-pg-migrate`, recorded in a table inside `mavpulse`.
- **Validation:** check every request body against a schema (Fastify's JSON schemas, or zod); limit body size to a few KB.
- **Errors, health, paging, logging:** same contract as above. Fastify's request logging stays off for bodies and query strings, since a report names a place.
- **Rate limits:** in memory, per hidden device code and per visitor address (last `X-Forwarded-For` entry).
- **Docker:** `node:22-slim` runtime, non-root user, bound to the private network only.
- **Tests:** `node:test`, as in the Routes service, plus `tests.js`; database tests against a throwaway Postgres container running the migrations.

MavPulse needs no session checking and makes no internal calls: it's anonymous, and account deletion doesn't touch it, because reports carry only a hidden device code.

### Sessions (decided Dec 18, 2026)

- `POST /mavnav/account/login/verify` returns a short-lived **access token** (JWT, for example 15 minutes) and a longer-lived **refresh token**. The app keeps both in secure storage.
- The JWT is signed by Accounts with an asymmetric key (**RS256 or ES256**, both supported by Spring Security's resource server). It carries only the student ID (`sub`), issue time and expiry. **No email, no alias.**
- Social and Marketplace use `spring-boot-starter-oauth2-resource-server` with Accounts' **public key** only, so they can check sessions but never mint them. A missing or bad token gets **401** (NFR-15).
- Take the student ID only from the token (rule 8).
- Refresh goes through Accounts, which refuses it for deleted accounts or addresses that fail the recheck (LR-9). Sign-out revokes the refresh token.

### Calls between services

- Over the **private Docker network**, under `/internal/**`, with a shared secret in a header (for example `X-Internal-Secret`). Each service rejects `/internal/**` without it. The gateway never routes `/internal/`.
- Use timeouts and retries. A slow Accounts must not hang a Social request forever; decide per call whether to fail closed (blocks, removed images: refuse the action) or degrade.
- **MavPulse and Routes never call each other.** The app passes blocked crossings from MavPulse into its route request.

### The gateway

Caddy or nginx provides HTTPS and sends each address to its service. Only ports 80 and 443 are open. It sets `X-Forwarded-For`, logs no bodies, and answers 404 for anything it doesn't route. It is **not** the folder named `gateway` inside the routing project; that folder is the Routes service. The app reads the base address from one setting, `EXPO_PUBLIC_API_URL`.

## 5. Routes service (exists, Node)

Valhalla (open-source routing engine) behind a small Node API, in Docker. It lives in the developer's handoff package as `mavnavigate-routing/`, with its own `README.md` and `DEPLOY_VALHALLA.md`.

**Status (Dec 18, 2026): deployed and public** at `https://mavnavigate-routes.tailcfc509.ts.net` through Tailscale Funnel (`POST /v1/route` and `GET /health/routes` only). The service keeps its own path `/v1/route`; **don't change the Node code for the prefix.** The public address becomes `/mavnav/route` once the gateway sits in front and rewrites it. Until then the app calls `/v1/route` on the Funnel host.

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

**The fix** (20 of 20 tests on the made-up campus):
- Exclude a small area instead of a point: Valhalla's `exclude_polygons` with a box of roughly 15 to 20 m around each blocked crossing, which removes every segment crossing it. Check that Valhalla 3.9.3 accepts it, and keep the box small enough not to close parallel streets.
- After routing, measure the route's distance to each blocked crossing. If it's within about 25 m, set `warning: "blocked_crossing_on_route"`.
- Add a made-up-campus test with a two-roadway street, and rerun `live.mjs` plus the six-crossing check above.
- Also confirm the six crossing positions in `gateway/settings.json` sit on the road where it meets the track.

The app reads one base address, `EXPO_PUBLIC_API_URL`. If the other services sit behind a different host, either put them behind the same Funnel host by path or give the app a second setting for routes; agree which with the developer. Confirm that Funnel passes the visitor's real address in `X-Forwarded-For`; the rate limit depends on it.

```http
POST /v1/route
{ "mode": "walk" | "ride" | "drive", "stepFree": false, "blocked": ["cooper"],
  "from": {"lat": 32.7297, "lon": -97.1129}, "to": {"lat": 32.7318, "lon": -97.1106} }
```

Reply: `meters`, `minutes`, `legs` (each with `mode`, `points`, `steps`), `metersLeftAtEnd`, `warning` (`blocked_crossing_on_route` or null), `credit`. Errors: `no_route`, `no_step_free_route`, `outside_area` (outside Dallas-Fort Worth), `slow_down`, `routing_unavailable`, `bad_request`, `too_large`.

**Off the to-do list since Dec 30, 2026 (the developer's choice), don't build it:** an optional `park` point (FR-24, FR-30). When present, route `from` → `park` in the chosen mode, then `park` → `to` on foot (step-free if asked). The app picks the lot from the driver's permit, which never leaves the phone. Add tests for it in the existing Node test suite. **Don't port this service to Java and don't swap Valhalla for another engine.**

On the server: never open ports 8080 or 8002 to the internet, never turn on body logging, never touch other things on the server without the developer's yes. After any change, run `node test/live.mjs <address>`.

## 6. The services

**Every public address lives under `/mavnav/`, with its service's name next** (decided Dec 18, 2026; no version number). That includes the addresses from the requirements: the requirements document's `/v1/feed` is `/mavnav/social/feed` here, and so on. Addresses marked **(req)** come from the requirements; the rest are proposed so the screens can work. Each service serves its own full paths (the gateway doesn't strip the prefix). `GET /mavnav/social/search` is the social search; marketplace search is `GET /mavnav/market/listings?q=`.

The gateway routes by path; nothing else ever reaches a service:

| Paths | Service |
| --- | --- |
| `/mavnav/route` (the gateway rewrites it to the Routes service's own `/v1/route`) | Routes |
| `/mavnav/pulse/…` | MavPulse |
| `/mavnav/account`, `/mavnav/account/…` | Accounts |
| `/mavnav/social/…` | Social |
| `/mavnav/market/…` | Marketplace |
| `/internal/…` and anything else | 404 |

### 6.1 MavPulse (Node)

Rebuilds the existing MavPulse web app (`github.com/ecremellap/MavPulse`, plain JavaScript on Firebase) as a service. **Drop** its accounts, email verification, points, leaderboard, moderators and Firebase. Reports move to the `mavpulse` schema.

**Use the rules in `logic.js` unchanged; don't invent new ones** (section 4, Node). It holds every rule as a pure function with 114 tests in `tests.js`. The service needs these: `crossingState`, `shouldConfirmCrossingAlert`, `spreadTrain`, `activeReports`, `activeClosures`, `latestStatus`, `canReport`, `underRateLimit`, `studyStatus`, `activeRoadWork`, `parseTripShotRoute`, `decodePolyline`, `libraryToday`, `libraryCrowd`, `filterCampusAlerts`, `routeStatus`. Its reference data (crossings, lots, study spots, MavMover routes, all checked against OpenStreetMap) is in `data.js`, `parking-areas.js` and `libraries.js`.

| Address | Does |
| --- | --- |
| `GET /mavnav/pulse/conditions` (req) | Everything the Right now line, sheet and map layers need in **one** response: the six crossings, closures, road work, parking, study spots, weather alerts, and a traffic summary. Each item labeled `official`, `posted` or `students`. **Never `reported_by`** |
| `POST /mavnav/pulse/reports` (req) | `{placeId, status, code}`. Enforces the limits, saves, returns the report **without** the code |
| `GET /mavnav/pulse/shuttles` (req) | MavMover routes running now: next stop and minutes, the route line and bus positions. Cached 10 s. **Shuttles are in this build** |
| `POST /mavnav/pulse/events/{id}/view`, `GET /mavnav/pulse/events/views` | Event view counter (section 6.4) |
| `GET /health` | |

**Rules (MP-1 to MP-6, MP-14, MP-15):**

| Rule | Value |
| --- | --- |
| Crossings, in display order | Cooper, Center, Mesquite, Davis, Collins, Bowen. Each Blocked, Clear or **No reports** (the website said "Clear" with no reports; the app says "No reports") |
| Confirmed blocked | 2 different reporters within 5 minutes |
| Report expiry | crossings 20 min (from the latest blocked report), study spots 60 min, parking lots 90 min, closures 12 h |
| Per reporter | one report per place every 2 minutes; at most 6 in 10 minutes; "clear" reports don't count toward the 6 |
| "Likely blocked" | only from a **confirmed** crossing nearby (within 2 km, `spreadTrain`), never from a single report |
| Report ID | made by the database |
| Sender | a random hidden code the app creates on its first report and reuses. Stored in `reported_by`, **never returned** |

Also limit by visitor address, generously, since a code resets on reinstall. A report carries only the chosen place, never the phone's position.

**Feeds** (MP-13): the service collects them so the phone makes one request. Each can fail or change; the service must answer without any one of them and say which parts are stale.

| Feed | Gives | Refresh |
| --- | --- | --- |
| National Weather Service API | Weather alerts for campus | minutes |
| Open-Meteo | Current weather, **for a fixed campus point only** | minutes |
| City of Arlington GIS (`gis2.arlingtontx.gov/agsext2/rest/services/`), `OpenData/OD_Transportation/MapServer/9` | **Official road work**: right-of-way permits with barricade dates (`activeRoadWork`) | 30 min |
| UTA Libraries LibCal (`uta.libcal.com/widget/hours/grid?format=json&weeks=1`) | **Official** library hours for study spots (Central, Science & Engineering, West Campus, plus spaces inside Central) | hours |
| UTA Libraries occupancy (`libraries.uta.edu/occupancy/`) | Live Central Library headcount | 60 s cache |
| TripShot rider feed (`uta.tripshot.com`, the two public paths in MavPulse's `relay/worker.js`) | Live MavMover buses. **UTA has allowed the app to use it** (Dec 18, 2026) | 10 s cache, and **only while a shuttle screen is open** |
| TomTom Traffic API (incidents) | Live traffic incidents around campus: accidents, jams, closures | Cache, so the free tier lasts (below) |

Bring `relay/worker.js`'s behavior into the service (same two TripShot paths only, same caches). Send a plain, generic User-Agent. **Show no rider counts**, even though the feed has them. Without live shuttle data, return the posted schedule from `data.js`, labeled `posted`.

**Traffic in Right now (decided Dec 18, 2026):** three sources.

1. **TomTom** traffic incidents for a box around campus and the streets commuters use (MavPulse's city queries use -97.140, 32.715 to -97.090, 32.745).
2. **City of Arlington road work** (above).
3. **Student closure reports**, whose kinds are road closed, lane closed, flooding, accident, construction and event traffic.

MavPulse itself had no live traffic feed; TomTom is new. Rules for it:
- The TomTom API key lives **only** in the MavPulse service's environment. Never in the app, never in Git.
- Cache the incidents (a few minutes) and refresh only while someone has asked recently, so one request serves every phone and the free tier lasts. Check TomTom's current free-tier limits and terms, including whether its data may be cached and shown in another app, and what credit it requires; show that credit with the data.
- Send TomTom only the fixed box, never a phone's position.
- MP-6 labels are official, posted and students. TomTom is none of these; ask the developer how to label it (for example "TomTom").
- If TomTom fails, Right now still shows road work and student reports.

**Right now line priority** (the app builds the line, but the service should order and flag): a blocked crossing first, then a closure, then a weather alert. Where traffic sits in that order isn't decided; ask. With nothing to report the app says "all quiet", so the response must say clearly when data is fresh. Crossings are listed, never mapped.

**Standing closure to seed: the University Center.** UTA began a roughly $160M demolition and reconstruction of the University Center in 2026 (a Shorthorn headline put the start in June; UTA's Aug 24, 2026 interview says "the transformation has begun", with construction fences, changed walking routes and temporary dining). No end date or fence plan is published; a 2024 estimate said about three years. Seed the UC as an official closure in `mavpulse.place`, and ask the developer for the fenced areas and which entrances and walkways are shut. MavPulse's posted UC hours and the designs' "University Center, open until midnight" study spot are out of date; don't list the UC as a study spot until the developer confirms what's open.

### 6.2 Accounts

| Address | Does |
| --- | --- |
| `POST /mavnav/account/login/code` (req) | Lowercase the email; refuse anything not ending in `@mavs.uta.edu`; rate-limit per address and per visitor; send a 6-digit code |
| `POST /mavnav/account/login/verify` (req) | Check the code; create or activate the student; return tokens and whether an alias is still needed |
| proposed: `GET /mavnav/account/alias/{alias}` and `PUT /mavnav/account/alias` | Check availability as the student types; set or change the alias |
| `DELETE /mavnav/account` (req) | Delete the signed-in student everywhere (below) |
| `POST /mavnav/account/blocks` (req) | Block a student |
| proposed | list and remove blocks; refresh and sign out; accept terms; image removal form; deletion from a web page (proves the address with a code first) |
| internal | blocks lookup; removed-image hash check; **aliases by student ID (batch)** |

- **Alias (decided Dec 18, 2026): Accounts owns it** (`accounts.student.alias`), so the social board and marketplace show the same one. It's chosen right after the first sign-in (`Alias` screen): 3 to 30 letters, numbers and single hyphens, unique ignoring case. **Never ask for a real name; never suggest one from the email.** Other services never read the accounts schema (rule 6): Marketplace and Social get aliases through the internal batch lookup, cached briefly. Social also keeps a copy in `social.profile.display_name` for alias search; when an alias is set or changed, Accounts sends it to Social's internal address and retries until it's taken.
- **Codes:** store **only a hash**. Expire after **10 minutes**, work **once**, allow **5 tries** ("That code isn't right. You have 4 tries left."). Never log codes or addresses.
- **Email provider:** the developer will choose it while you build this service. Put sending behind an interface.
- **LR-9, rechecking the address (decided Dec 18, 2026): once a semester, about every 3 months.** `accounts.student.verified_at` records the last successful code. When it's older than the recheck period (a setting, default 90 days), Accounts refuses the refresh with `error: "recheck_needed"`; the app asks for a fresh code to the same address, and a correct code updates `verified_at` and issues new tokens. An address that no longer receives mail can't pass, which is how graduates drop off. Don't delete anything on a failed recheck.
- **Terms (SM-1):** students accept terms before their first post, listing or message (`terms_accepted_at`). **Build the acceptance check now.** The terms text is written after this build, before testers review it.
- **Blocks (SM-6):** hide each student from the other and stop messages. Takes effect on the next screen the student opens.
- **Image removal (SM-7):** a form (in the app, and on a web page with no account) for intimate images shared without consent. Store the file hash and contact; tell Social and Marketplace at once to remove every photo with that hash. Only exact copies (same hash) match. Never return the contact.
- **Account deletion (LR-7, SM-9):** Accounts has no foreign keys into the other services, so it calls each one's internal delete and **retries until each confirms**, then deletes its own rows. Internal deletes must be safe to repeat. Record the deletion in `accounts.pending_deletion` first, mark each service done as it confirms, and delete the student's own rows last.

### 6.3 Social board

Only verified students (token required on every request).

| Address | Does |
| --- | --- |
| `GET /mavnav/social/feed` (req) | Next 20 posts the student may see, Everyone or Connections tab, keyset paging |
| `POST /mavnav/social/posts` (req) | Publish |
| `GET /mavnav/social/search` (req) | Posts by words, students by alias |
| `POST /mavnav/social/connections` (req) | Request a connection |
| `POST /mavnav/social/chats` (req) | Start a chat with a connection |
| proposed | get and delete a post; like and unlike a post; list, add and delete comments and replies; like and unlike a comment; accept, decline, end a connection; list connections and requests; get and update a profile; chat list, messages, send; report a post, comment, profile or message |
| internal | delete everything of a student; remove photos by hash; **receive an alias change from Accounts** |

- **Profile (SO-2, SO-3):** the alias (owned by Accounts, copied here for search; section 6.2) and an optional description. No profile photos. `visible_to`: all students or connections only (default connections).
- **Post (SO-4 to SO-7, SO-20):** up to 1,000 characters; the first line is the headline (no title field). Blocked-word check before saving (SM-2). **No list for now** (decided Dec 18, 2026): build the check reading a list from settings, empty by default, so it passes everything until a list is added. Up to 4 photos (section 6.6). Who can see it: all students or connections. Students delete their own posts, photos included.
- **Location (SO-16, SO-21):** optional, one **named campus building** saved in `building_name`. The service **refuses names that aren't in the app's map file**: ship the list of the 91 named buildings with the service and keep it in step with the app. Never store the phone's position.
- **Connections (SO-8, SO-9):** the other student must accept; declining isn't told to the sender; either can end it.
- **Visibility (SO-11):** feed, search and direct links leave out connections-only posts from non-connections, hidden items, items the student reported, and blocked students in either direction.
- **Search:** match first, then sort by date. In a test with 500,000 posts, date-first took up to 225 ms; match-first under 1 ms. Put visibility and block rules **inside** `hit`:

```sql
with hit as materialized (
  select post_id, posted_at from social.post
  where search_text @@ plainto_tsquery('english', :q) and status = 'visible'
)
select post_id from hit order by posted_at desc limit 20;
```

- **Private chat (SO-17, SO-18):** text only, between two students with an **accepted** connection; nobody else can open it. Ending the connection or a block stops new messages. **Never write chat text to logs, analytics or error reports.** Not end-to-end encrypted; the terms will say so.
- **Reports (SM-4, SM-5, SM-10, SM-11, SM-13):** reporting hides an item for the reporter at once; hidden for everyone after **3 different students** report it; deleted 30 days later. One report hides a chat message. Never tell anyone who reported. The author sees their item marked hidden. At most **10 reports a day** per student. Post reasons: harassment or hate, sexual or violent, spam, something else.
- **Comments and likes (SO-12, SO-13): in this build** (decided Dec 18, 2026). Likes on posts use `social.reaction` (`kind = 'like'`); likes on comments use `social.comment_like`. Replies use `social.comment.parent_comment_id`; the designs show replies under a comment with a Reply button, so allow replies to top-level comments only unless the developer says otherwise. Comments follow the post's visibility and block rules, go through the blocked-word check, and can be reported (3 reports hide one for everyone). The **comment count shows in the feed, not on the full post.** Deleting a post deletes its comments and likes.
- **Limits:** a feed page under 2 s; 20 posts' text at most 50 KB; search under 1 s with 500,000 posts.

### 6.4 Event view counter (Most Viewed, in MavPulse)

Decided Dec 18, 2026: **Most Viewed counts the total number of times an event's description page is opened**, and the counter **lives in MavPulse** (`mavpulse.event_view`). The events themselves come from events.uta.edu, called by the app; only the count needs a server.

- `POST /mavnav/pulse/events/{id}/view` adds one. `GET /mavnav/pulse/events/views?ids=…` returns counts for the events on screen.
- To stop one phone inflating a count, count at most one view per hidden device code (the MavPulse code) per event per day, plus the per-address limit. Do the dedupe **in memory**, not in a table, so the database never holds a record of which device viewed which event. A restart resetting the dedupe is acceptable.
- No login, no personal data, no event content stored.

### 6.5 Marketplace

Only verified students. Buyer and seller arrange payment and handover themselves; **no payments, shipping, refunds, auctions or ratings.**

| Address | Does |
| --- | --- |
| `GET /mavnav/market/listings` (req) | Newest first, 20 at a time; `q` search over title and description (match-first, as above); filters by category, price range and condition |
| `POST /mavnav/market/listings` (req) | Publish |
| `POST /mavnav/market/conversations` (req) | Start a conversation about a listing (one per buyer and listing) |
| proposed | get, edit, remove, mark sold; my listings; conversation list, messages, send; report a listing or message |
| internal | delete everything of a student; remove photos by hash |

- **Listing (MK-2):** title, description, price, category, condition, 1 to 4 photos. Text and photos checked; if one is refused, say which.
- **Prohibited items (MK-3):** the app shows them before a student's first listing. First list: weapons, ammunition, fireworks; alcohol, tobacco, vapes, illegal drugs, prescription medicine; IDs, parking permits, accounts, passwords; finished assignments, exams, answer keys; stolen or counterfeit goods, live animals.
- **Categories and conditions in the designs:** Textbooks, Furniture, Electronics, Clothing, Bikes; New, Like new, Good, Fair. Confirm, then validate in the service.
- **Only the seller** can edit, remove or mark sold (MK-8, MK-N4).
- **Sold (MK-9):** out of search; no new messages ("This item is sold").
- **Messages (MK-7):** show aliases only. **One report hides a message.** A block hides each student's listings from the other and stops messages.
- **Reports:** hidden after 3 different students; deleted 30 days later; 10 a day per student. Reasons: prohibited item, scam or fake, offensive, something else.
- **Cleanup (daily):** delete photos 30 days after a sale; delete hidden listings 30 days after hiding.
- **No response ever contains an email address** (MK-N3). A page appears within 2 s (MK-N1).

### 6.6 Photos (shared by Social and Marketplace)

1. The app shrinks each photo to at most **200 KB** plus a thumbnail of at most **20 KB**, and sends it **to the service**, never straight to storage.
2. The service checks size and type, strips metadata if any remains, computes the file hash, asks Accounts whether the hash is on the removal list (refuse if so), and runs the **photo check** (SM-3).
3. Only when every photo passes: store them, save the post or listing, record path and hash (`post_photo` / `listing_photo`, position 1 to 4).
4. A refused photo is reported by position ("Photo 2 can't be posted") so the app keeps the draft.

- Storage: **files on the server's disk** (decided Dec 18, 2026: no Supabase), on a Docker volume shared by Social and Marketplace, each under its own folder (`social/`, `marketplace/`). Name files by a random ID, never by the student or the original name. **Serve them only through the service**, after checking the session and that the viewer may see the post or listing (visibility, blocks, hidden). Never serve the folder directly from the gateway. Include the folder in the nightly backup. Put storage behind an interface (for example `PhotoStore`: save, read, delete by ID) with a disk implementation, so the files can move to S3-compatible storage such as Cloudflare R2 later without touching the pipeline. **Cap: 10 GB in total** (decided Dec 18, 2026), about 45,000 photos at 200 KB plus a thumbnail. Keep a running total (sum the stored sizes, or check the folder); when a new upload would pass the cap, refuse it with `error: "photo_storage_full"` so the app can say photos can't be added right now, and log a warning for the developer. Text posts keep working.
- Delete files when a post is deleted, 30 days after a sale, when hidden items are deleted, on account deletion, and at once on an image removal request.

**Photo check (decided Dec 18, 2026): photos publish unchecked for now.** There's no checking service (solo project, no budget). Build the check behind an interface (for example `PhotoCheck`) with a pass-through implementation selected in settings, so a real checker can be plugged in later without touching the pipeline. Everything else stays: the size and type checks, the removal-list hash check, reports (3 hide a post, listing or comment for everyone), blocking and the removal form.

This knowingly departs from SM-3, a Must. Apple asks apps with user content for a way to filter objectionable material, so it is a store-review risk the developer has accepted; keep the interface ready so a checker can be added if review asks for one.

## 7. Database

The developer has the script (`mavnavigate-schema.sql`): **22 tables in 4 schemas**, tested in Postgres with made-up data. The approved changes below bring it to **26 tables**.

**Postgres runs on the developer's server** (decided Dec 18, 2026), the same machine as Valhalla, in its own Docker container. **Not Supabase.**

- Image `postgres:17` (the schema was tested on 17), data on a named Docker volume, `restart: unless-stopped`.
- **No public port.** Services reach it by name on the private Docker network. If the developer needs `psql` from outside, publish it on `127.0.0.1` only and use an SSH tunnel. Never `5432:5432`.
- Password authentication (`scram-sha-256`) for every role; the `postgres` superuser is used only for setup and migrations' first run, never by a service.
- `max_connections` default (100) is plenty; give each service a pool of about 5.
- Memory: Valhalla needs an estimated 4 GB, three JVMs a few hundred MB each. Give Postgres a modest `shared_buffers` (for example 256 MB) and check the server's total with the developer.
- **Backups are the developer's job**, since nothing manages them: a nightly `pg_dump -Fc` of the database, kept for at least 7 days and **copied off the server**. Test a restore once before testers arrive. Dumps hold emails and chats; keep them private.

| Schema | Tables |
| --- | --- |
| `mavpulse` | `place (place_id, name, latitude, longitude, type in crossing/closure/parking_lot/study_spot)`, `condition_report (report_id, status, reported_at, reported_by, place_id)` |
| `accounts` | `student (student_id, email unique lowercase @mavs.uta.edu, verified_at, terms_accepted_at)`, `login_code (code_id, email, code_hash, expires_at, used_at, student_id null before the account exists)`, `block (student_id, blocked_student_id)`, `image_removal (removal_id, file_hash, contact, requested_at)` |
| `marketplace` | `listing (listing_id, student_id, title, description, price, category, condition, status available/sold/hidden/expired, status_at, posted_at, search_text tsvector)`, `listing_photo`, `listing_report (listing_id, reporter_id) key`, `conversation (unique listing_id, buyer_id)`, `message (…, reported_at)` |
| `social` | `profile (student_id key, display_name alias, about, visible_to, department, campus_area, status)`, `profile_report`, `post (…, body ≤1000, search_text, visible_to, building_name, status, status_at, posted_at)`, `post_photo`, `reaction`, `post_report`, `comment`, `comment_report`, `connection (one row per pair, waiting/accepted)`, `chat (one row per pair)`, `chat_message (…, reported_at)` |

Report tables use item plus reporter as the key, so several reports from one student count once. `status_at` drives the 30-day cleanups. Student IDs outside `accounts` have no foreign key.

**Per-service logins:** one Postgres role per service, granted only its own schema; `revoke all on schema … from public` on all four. Simplest with migrations: each service role **owns** its schema, so its Flyway (or MavPulse's SQL) migrations create and change its tables and nobody else's. Then prove it: connect as the social role and fail to read `accounts.student`.

**Approved changes** (Dec 18, 2026). Tested on Postgres 17 on top of the original script. Give each schema's part to its own service's migrations (Flyway for the Spring Boot services, plain SQL for MavPulse):

```sql
-- Approved by the developer on Dec 18, 2026. Takes the schema from 22 to 26 tables.

-- Accounts --------------------------------------------------------------
alter table accounts.login_code
  add column attempts int not null default 0 check (attempts between 0 and 5);

-- The alias moves here from social.profile, so both features share one alias.
alter table accounts.student
  add column alias text
  check (length(alias) between 3 and 30 and alias ~ '^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$');
create unique index on accounts.student (lower(alias));        -- empty until the student picks one

create table accounts.refresh_token (                         -- only a hash of each token is stored
  token_hash text primary key,
  student_id int not null references accounts.student on delete cascade,
  issued_at  timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index on accounts.refresh_token (student_id);

create table accounts.pending_deletion (                      -- no foreign key: it outlives the student row
  student_id          int primary key,
  requested_at        timestamptz not null default now(),
  social_done_at      timestamptz,
  marketplace_done_at timestamptz
);

-- Social ----------------------------------------------------------------
-- display_name stays as a copy that Accounts keeps in step, so alias search (SO-10) works.
-- Accounts enforces uniqueness now; drop the copy's unique index so a rename can't collide mid-sync.
drop index social.profile_lower_idx;                           -- check the generated name with \d social.profile

-- Comments and likes are in this build (SO-12, SO-13).
alter table social.comment
  add column parent_comment_id bigint references social.comment on delete cascade;   -- a reply to a comment
create index on social.comment (parent_comment_id);
create table social.comment_like (
  comment_id bigint not null references social.comment on delete cascade,
  student_id int not null,
  primary key (comment_id, student_id)
);

-- MavPulse --------------------------------------------------------------
create table mavpulse.event_view (                            -- Most Viewed (EV-8)
  event_id bigint primary key,                                -- the events.uta.edu event ID
  views    bigint not null default 0
);
```

**Proposed, not yet approved** (ask before adding). Also tested:

```sql
-- Proposed, not yet approved. Ask the developer before adding.

-- Closures need a kind (MavPulse's kinds), which condition_report has no column for.
alter table mavpulse.condition_report
  add column kind text check (kind in ('road-closed','lane-closed','flooding','accident','construction','event'));

-- One set of status values per place type, from MavPulse:
-- crossing blocked|clear, closure closed|open, parking_lot full|space, study_spot busy|open.
alter table mavpulse.condition_report
  add constraint condition_report_status check (status in ('blocked','clear','closed','open','full','space','busy'));

-- Comments have no length limit; posts and chat messages stop at 1,000 characters.
alter table social.comment
  add constraint comment_body_length check (length(body) between 1 and 1000);
```

Study spot hours need no table: official hours come from the LibCal feed; University Center's posted hours come from MavPulse's reference data.

## 8. Build order for the services

The app is built in parallel. Suggested order so each app step has its service ready:

Decided Dec 18, 2026: **database → Spring Boot services → Node service → app (UI) and the rest.**

1. **Database:** the Postgres container on the server, the four schemas and roles, the approved changes, nightly backups. Docker Compose skeleton with health checks.
2. **Spring Boot**:
   1. **Accounts**: codes, tokens, the 3-month recheck, blocks, deletion, terms check, alias.
   2. **Social**, with the shared photo pipeline.
   3. **Marketplace**, reusing the photo pipeline.
3. **MavPulse** (Node): `logic.js` in place with its tests, reports, feeds, shuttles, TomTom, event view counter.
4. Then the app. **Routes** is deployed with the crossing fix; the `park` point is off the to-do list (Dec 30, 2026).

## 9. Not in this build

Notifications (MK-10, SO-14, MP-10), listing expiry and renew (MK-11, unless the developer says so), meeting places and favorites (MK-12, MK-13), filters by campus area or department (MK-14, SO-15), offline report queue (MP-11), MavPulse's safety/crime layer, accounts and leaderboard, **version 2** RAG and NoSQL social board.

## 10. Done when

- Every service answers `GET /health` through the gateway over HTTPS; `/internal/**` gets 404 from the internet; service ports can't be reached from outside; the server recovers after a reboot.
- No log contains a coordinate, email address, login code or chat text.
- Stopping each service in turn leaves the others working.
- Social and Marketplace refuse requests without a valid token.
- **MavPulse:** `logic.js`'s 114 tests pass inside the service; two different codes confirm a blocked crossing; no response contains `reported_by`; the six limits hold on the server.
- **Accounts:** a gmail.com address is refused; an expired, reused or sixth-try code is refused; deleting an account leaves no rows in any schema and no photos in storage.
- **Social:** three accounts (connected, waiting, stranger) each see only what they should in the feed, search and by direct link; only the two students in a chat can open it; a building name not in the map file is refused.
- **Marketplace:** two accounts can list, find and message about an item; a third can't change it; a sold item accepts no messages; no response contains an email address.
- **Photos:** a photo whose hash is on the removal list is refused; deleting a post removes its files; swapping the pass-through `PhotoCheck` for a refusing one blocks publishing.
- **Comments:** a reply attaches to the right comment; a reported comment hides for the reporter at once; deleting a post removes its comments and likes.
- **Alias:** two students can't hold aliases that differ only in capitals; a changed alias shows in the marketplace and in social search.

## 11. Numbers not yet approved

Put them in settings: login code life 10 minutes and 5 tries; reports to hide an item 3 (1 for messages); reports per student per day 10; hidden items deleted after 30 days; sold-listing photos deleted after 30 days; feed and listing page size 20; post length 1,000; photo 200 KB and thumbnail 20 KB; shuttle cache 10 s; library headcount cache 60 s; road work refresh 30 min. Routes (Node): riding speed 16 km/h, 600 requests a minute per address.

## 12. Still to decide (ask the developer)

| Question | Affects |
| --- | --- |
| Is the `park` point already deployed? One host for all services, or a separate one for routes? Does Funnel set `X-Forwarded-For`? | Routes, gateway |
| TomTom: the label for its data (MP-6), and where traffic sits in the Right now order | MavPulse |
| University Center: which areas are fenced, which entrances and walkways are shut, and what's still open inside | MavPulse |
| The proposed schema additions (closure kind, status values, comment length) | MavPulse, Social |
| Where backups are copied to, off the server | server |
| Email provider (decided while building Accounts) | Accounts |
| Final categories, conditions and prohibited-item wording | Marketplace |
| Off campus, should scooters and bikes use streets and bike lanes? | Routes |

## 13. Decided (Dec 18, 2026)

Spring Boot for Accounts, Social and Marketplace; MavPulse in Node (TypeScript) running `logic.js` unchanged; Routes stays Node. Postgres and photos on the developer's server, not Supabase; photos capped at 10 GB. Addresses rechecked once a semester (90 days). No blocked word list or contact address for now (the check exists with an empty list). Build order: database, Spring Boot, Node, app. Every public address is under `/mavnav/<service>/` (route, pulse, account, social, market), including the requirements' addresses. Sessions as in section 4. The schema changes in section 7. Photos publish unchecked behind a `PhotoCheck` interface. Traffic from TomTom, city road work and student reports. The event view counter lives in MavPulse. Accounts owns the alias. Comments and likes are in. Shuttles are in, with UTA's permission for the live feed. UTA allows the marketplace. The brand mark is the M logo, never the UTA logo. Trips from off campus are in the app (no service change beyond the `park` point). The terms of use are written after this build, but the acceptance check is built now. The email provider is chosen while building Accounts.
