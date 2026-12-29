# MavNavigate revamp: start here

> **Progress and where to pick up:** `~/Documents/mavnav-services/PROGRESS.md` (services repo).

These files describe everything an agent needs to build the MavNavigate revamp in this repo. Each file covers one part of the app that the revamp adds or changes. Read this one first, then the file for the part you are working on.

Written December 18, 2026 from the handoff package and the code on `master` at commit `b975747`.

## What the revamp is

MavNavigate V1 is a UTA campus app with a 3D map, an events tab and a food deals tab. The revamp:

- replaces the map with a much smaller model and makes it work: tapping, search, filters, position, a 2D view
- adds directions (walking, step-free, scooter or bike, driving), from on and off campus
- adds **MavPulse**: live campus conditions such as blocked rail crossings, closures, study spots and shuttles
- adds a **student login**, a **social board** and a **student marketplace**
- moves everything server-side into **microservices** behind one API gateway
- restyles the whole app to each phone's native look in UTA colors

All of it is in this release. The finished build is due **December 29, 2026**. Store approval comes later and isn't part of that deadline.

## Files

| File | Covers |
| --- | --- |
| [`00-rules.md`](00-rules.md) | Rules that must never break. Read before writing any code |
| [`01-current-state.md`](01-current-state.md) | What V1 has today, file by file, and what has to change or go |
| [`02-app-foundation.md`](02-app-foundation.md) | Expo version, test builds, app config, tabs, design system, shared screens |
| [`03-map.md`](03-map.md) | The campus map: new model, 3D and 2D, tapping, pointer, search, filters, position |
| [`04-directions.md`](04-directions.md) | Directions on and off campus, parking, step-free, rerouting |
| [`05-mavpulse.md`](05-mavpulse.md) | Live conditions: the Right now line and sheet, reports, study spots, shuttles |
| [`06-events-and-grubs.md`](06-events-and-grubs.md) | Revamp of the On Campus and Grubs tabs |
| [`07-microservices.md`](07-microservices.md) | Architecture: gateway, services, sessions, calls between services, Docker, failures |
| [`08-routes-service.md`](08-routes-service.md) | The route service that already exists (Valhalla), deploying it, and the change it needs |
| [`09-database.md`](09-database.md) | The Postgres schema (26 tables after the approved changes), setup on the server, per-service logins |
| [`10-accounts-and-safety.md`](10-accounts-and-safety.md) | Student login, sessions, account deletion, blocks, and the safety rules |
| [`11-social-board.md`](11-social-board.md) | Social board: profiles, posts, feed, connections, private chat |
| [`12-marketplace.md`](12-marketplace.md) | Marketplace: listings, search, filters, buyer and seller messages |
| [`13-photos.md`](13-photos.md) | The shared photo pipeline for posts and listings |
| [`14-testing-and-release.md`](14-testing-and-release.md) | Every "done when" check, the final test day, and store release |
| [`15-open-questions.md`](15-open-questions.md) | Decisions only the developer can make, and numbers not yet approved |
| [`16-schedule-import.md`](16-schedule-import.md) | Class schedule import, shown on the map as My schedule: started, screens designed, waiting for the developer to say build |
| [`data/`](data/) | `building-departments.json` (departments per building, for the filter and search), `schema-changes-2026-12-18.sql` (approved, 22 → 26 tables), `schema-proposed.sql` (not yet approved) |
| [`SERVICES_AGENT.md`](SERVICES_AGENT.md) | **Self-contained brief for the agent building the services** (Accounts, Social, Marketplace in Spring Boot; MavPulse in Node). Give it this file alone |

## The handoff package

The source material lives outside this repo, at `~/Downloads/mavnavigate`. These docs call it `handoff/`.

| Path | What it is |
| --- | --- |
| `handoff/coding-agent/AGENT_BRIEF.md` | The original brief. These docs carry everything in it |
| `handoff/coding-agent/mavnavigate-schema.sql` | The database script |
| `handoff/coding-agent/mavnavigate-routing/` | The route service (Valhalla plus a small API) |
| `handoff/coding-agent/map/uta_campus_mobile.glb` | The new campus model (2.6 MB) |
| `handoff/coding-agent/map/uta_campus_mobile_plain.glb` | A backup without compression (6.4 MB) |
| `handoff/coding-agent/design/` | Every screen as a picture and as a web page, the flows, colors, icons, the pointer |
| `handoff/documents/` | The full requirements document (PDF and Word, 80 pages) |
| `handoff/notes/` | Planning notes and decisions |

Downloads is not a safe home for these. **Copy the parts you use into the repo** before relying on them: the model into `assets/models/`, the pointer into `assets/`, the routing folder and schema wherever the services live (see `07-microservices.md`). Keep `design/` as a reference; it doesn't ship in the app.

Live versions that may be newer than the package:

- Document: https://claude.ai/artifact/41wo79y8VgTA2Uk37EAcsP
- Screens: https://claude.ai/artifact/JsEqJuVnn3Ked9K6kRjz2e

## Requirement IDs

IDs such as FR-6 or SO-19 come from the requirements document. Prefixes: FR map and navigation, MP MavPulse, EV events and food deals, LR login, SO social board, MK marketplace, SM safety rules, UI interface, NFR non-functional. A requirement marked **Must** can't be cut from this release.

## Build order

Finish each step and its checks before starting the next. Dates are from the build plan; there is no spare day.

| Dates | Step | File |
| --- | --- | --- |
| Dec 18 | Setup and risk checks: Expo decision, test builds, new model on real phones, route server on the real map, database | `02`, `03`, `08`, `09` |
| Dec 19-20 | Map | `03` |
| Dec 21-22 | Directions | `04` |
| Dec 23-24 | MavPulse and events | `05`, `06` |
| Dec 25 | Login and safety | `10` |
| Dec 26 | Social board, with the shared photo pipeline | `11`, `13` |
| Dec 27-28 | Marketplace | `12` |
| Dec 29 | Test and freeze: bug fixes only | `14` |

The developer is building the microservices now, **Accounts, Social and Marketplace in Spring Boot** and **MavPulse in Node**, in a separate IntelliJ project, ahead of the app steps. That agent works from `SERVICES_AGENT.md`.

**If time runs short**, cut in this order and tell the developer each time: marketplace filters, social search, MavPulse study spots and parking on the map, then driving directions. The map, MavPulse, social board and marketplace all stay. Never cut tests, privacy rules or step-free routes.

## Not in this release

- A close-up walking camera for 3D directions (tried and set aside)
- Spoken directions (FR-33). Planned after this build; keep each step's text available so a voice can read it later
- Comments and likes on posts (SO-12, SO-13), unless the developer says otherwise. See `11-social-board.md`
- FR-3, FR-20, FR-25 to FR-27, MP-8 to MP-11, MK-10 to MK-14, and notifications, unless everything else is finished
- Posting pauses (SM-12) and food deal filters (EV-7): decided against
- **Version 2:** a RAG feature and a NoSQL database for the social board
