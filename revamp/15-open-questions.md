# Open questions and decisions

Things only the developer can decide or supply. Don't build any of these on a guess. Where a doc says what to do in the meantime, do that. When one is answered, record the answer and the date here and update the doc it affects.

## Due dates from the build plan

| Due | What | Affects |
| --- | --- | --- |
| Now | One public host for every service, or routes on its own host (`mavnavigate-routes.tailcfc509.ts.net`)? Does Funnel pass `X-Forwarded-For`? | `07`, `08` |
| Dec 18 | Apple and Google developer accounts | `14` |
| Dec 19 | University Center construction: fenced areas, shut entrances and walkways, what's still open inside | `03`, `05` |
| Dec 20 | Recruit 12 Android testers | `14` |
| Dec 22 | TomTom: how to label its data (MP-6 has official, posted, students) and where traffic sits in the Right now line's order | `05` |
| Dec 22 | The proposed schema additions in `data/schema-proposed.sql` | `09` |

**Decision point, Dec 22 evening:** if directions aren't working, set a later finish date for the whole release.

## Scope

- Listing expiry and Renew (MK-11) are drawn but not in this build. Build or remove? (`12`)
- Campus area filters (FR-25) are drawn on the Filter screen. Leave out? (`03`) Class schedule import (FR-26, FR-27) is wanted, later: `16`
- Routes now go around confirmed blocked crossings. Should the approved "Driving directions go around it" row come back, and with what words, now that walking and riding do too? (`05`)
- Where do people see the events they saved (EV-4)? (`06`)
- Where will real food deals come from, and who approves them? (`06`)
- Does V1's weather widget stay, given MavPulse shows weather alerts? (`03`)

## Architecture and data

- Where backups are copied to, off the server (`09`)
- Do Google's terms allow its map next to our 3D campus in one Android app? If not, which map does Android use off campus? (`04`)

## Product and policy

- Before store submission: a contact address (SM-8) and a blocked word list (SM-2); none for now (`10`)
- Should graduates keep access until their email stops working? (`10`, `12`)
- Is showing "Hidden" on the author's own item enough to "tell the author" (SM-11), with notifications out of this release? (`10`)
- Does SM-13's 10 reports a day count per feature or across both? (`10`)
- Is 3 reports the right number for a small group of students? (`10`)
- Final list of prohibited items, categories and conditions. (`12`)
- Should scooters and bikes use streets and bike lanes off campus? (`04`, `08`)
- Does UTA restrict riding on any walkways? (`08`)
- The approved location screen says location is also sent with a live condition report. Reports send a place, never a position, so the app leaves that part out. OK? (`03`)
- Search results show walking times: estimate on the phone, or leave out? (`03`)
- The app's display name, bundle identifier and Android package. (`02`)
- What is the oldest phone the app must support? (`14`)
- Which of the 40 unnamed buildings need names before launch? Who maintains building data after launch? (`03`)
- What is the version 2 RAG for: checking reported items, or a campus assistant?

## Numbers not yet approved

Suggested starting values. Keep each in one settings file (app or service), never scattered.

| Number | Value | Where |
| --- | --- | --- |
| Riding speed | 16 km/h | Routes `settings.json` |
| Riding detour before taking stairs | about 10 minutes | Routes `settings.json` |
| Reroute when off the line by | 30 m for 10 seconds | App |
| Reroute at most | once every 15 seconds | App |
| Login code life and tries | 10 minutes, 5 tries | Accounts |
| Converter accuracy limit | 15 m | App tests |
| Reports to hide an item | 3 (1 for messages) | Social, Marketplace |
| Reports per student per day | 10 | Social, Marketplace |
| Route rate limit | 600 a minute per address | Routes `settings.json` |

## Already decided

| Date | Decision |
| --- | --- |
| Dec 16, 2026 | Scooters and bikes use the walking paths |
| Dec 17, 2026 | No manual review or moderation; automatic rules instead |
| Dec 17, 2026 | The marketplace stays in version 1; everything is built together |
| Dec 17, 2026 | Posts can include up to 4 photos; profiles and chats have none |
| Dec 17, 2026 | "Finish" means built by Dec 29 (the plan says before Dec 30); store approval comes after |
| Dec 17, 2026 | The mobile model `uta_campus_mobile.glb` replaces `university.glb` |
| Dec 17, 2026 | No posting pause for students whose items get hidden (SM-12 is Should Not) |
| Dec 18, 2026 | MavPulse on Dec 23-24 includes the Right now sheet and the study spot list |
| Dec 18, 2026 | Spoken directions for driving, riding and walking (FR-33) come after the first build |
| Dec 18, 2026 | Upgrade Expo from 54 to 55 or later, before building screens |
| Dec 24, 2026 | Expo version: 58 |
| Dec 24, 2026 | The app ships `uta_campus_mobile_plain.glb`: `expo-gl` can't read the smaller model's WebP textures |
| Dec 24, 2026 | Fonts: each phone's system font, as in the designs. Montserrat is removed |
| Dec 18, 2026 | UTA has given permission for the marketplace and for Blaze |
| Dec 18, 2026 | Shuttles (MP-18) are in this build |
| Dec 18, 2026 | Right now shows traffic from MavPulse's sources. MavPulse has no live traffic feed: its sources are City of Arlington road work and student closure reports |
| Dec 18, 2026 | No photo checking service for now (solo project, no budget). How photos ship is still open |
| Dec 18, 2026 | Most Viewed counts the total opens of each event's description page, kept by a server-side counter |
| Dec 18, 2026 | The email provider is chosen while building the Accounts service |
| Dec 18, 2026 | The full terms of use are written after this build, before testers review it. The acceptance step is built now |
| Dec 18, 2026 | The services are built in a separate IntelliJ project: Accounts, Social and Marketplace in Spring Boot; MavPulse in Node (TypeScript), running `logic.js` unchanged; Routes stays in Node. Their brief is `SERVICES_AGENT.md` |
| Dec 18, 2026 | Study spot hours come from UTA Libraries' LibCal feed (official) and MavPulse's reference data (posted) |
| Dec 18, 2026 | The route server is deployed and public at `https://mavnavigate-routes.tailcfc509.ts.net` (Tailscale Funnel). `live.mjs`: 8 of 9 pass; blocked-crossing avoidance fails |
| Dec 18, 2026 | Photos publish unchecked (option B), behind a `PhotoCheck` interface so a checker can be added later |
| Dec 18, 2026 | Traffic in Right now: TomTom live incidents, City of Arlington road work and student reports |
| Dec 18, 2026 | The event view counter lives in the MavPulse service |
| Dec 18, 2026 | Accounts owns the alias; the social board and marketplace show the same one |
| Dec 18, 2026 | Comments and likes are in this build |
| Dec 18, 2026 | The session design and the schema additions are approved (`data/schema-changes-2026-12-18.sql`, 26 tables) |
| Dec 18, 2026 | The app's mark is the M logo from the designs, never the UTA logo |
| Dec 18, 2026 | UTA allows the app to use the live shuttle feed |
| Dec 18, 2026 | Trips from off campus (FR-29 to FR-32) are in this build |
| Dec 18, 2026 | Departments for 24 buildings supplied (`data/building-departments.json`) |
| Dec 18, 2026 | No Supabase: Postgres and photo files run on the developer's server with Valhalla |
| Dec 18, 2026 | Addresses rechecked once a semester, about every 3 months (LR-9) |
| Dec 18, 2026 | No blocked word list or contact address for now |
| Dec 18, 2026 | Build order: database, Spring Boot services, MavPulse (Node), then the app |
| Dec 18, 2026 | Every public address is under `/mavnav/<service>/` (route, pulse, account, social, market), the requirements' addresses included; no version number |
| Dec 18, 2026 | Photos on the server's disk, capped at 10 GB |
| Dec 18, 2026 | Blocked-crossing fix deployed on the route server; `live.mjs` all pass |
| Dec 24, 2026 | Off campus, try `react-native-maps` (Apple's map on iPhone, Google's on Android) instead of MapLibre, tested in Expo Go. Routes still come from our own service |
| Dec 24, 2026 | Routes on campus use the same street map as off campus, instead of the 3D campus. The 3D campus stays for browsing |
| Dec 24, 2026 | The 3D map's new look: the real city around campus, softer colors, window lines, long shadows, buildings 1.3 times as tall, and an opening where they rise. Original building colors; no coloring by type. The approved screens and controls stay |
| Dec 24, 2026 | Built, for the developer to confirm: the map's night look comes on about 20 minutes after sunset on campus, whatever the phone's theme. The 2D map follows it. Sheets, the street map and other tabs stay light, since no dark design exists for them |
| Dec 24, 2026 | Built, for the developer to confirm: official closures (University Center) show in the Right now sheet but not in the line on the map, where they would hide weather alerts and "all quiet" for months. "All quiet" shows only when every official feed was reached. One report reads "reported blocked", not "blocked" |
| Dec 25, 2026 | The map follows version 2 of the browser preview: with the layers button, markers and Report button on it |
| Dec 25, 2026 | Sheets are solid, not Liquid Glass: light by day, navy when the map shows its night look. Text on glass couldn't be read on the developer's iPhone. This replaces "sheets stay light" above |
| Dec 25, 2026 | Building sheet: no floor count. Walk, ride or drive is picked first (the picked one shows only its icon, animated), then a Directions button appears. The directions sheet no longer offers the three; Back changes the choice. This replaces the mode buttons on the approved `Place` and `Route` screens |
| Dec 25, 2026 | "Loading map" covers the first load of the map. Search, Right now, Report, the map's buttons, markers and the tab bar appear only after the map has loaded, or when it fails |
| Dec 24, 2026 | Class schedule import is a requirement, built later, on the phone only (`16`) |
| Dec 28, 2026 | Class schedule import is started now. On Android, Google's text reader may send Google usage data (never the classes), and the terms must say so |
| Dec 28, 2026 | Class schedule import starts from the map's layers button. Its screens ("Class schedule import wireframes", the developer's artifact) are on the build list, not to be built yet (`16`) |
| Dec 28, 2026 | First open: three onboarding pages, then the terms with "I agree", then Loading map. Designed ("First open wireframes", the developer's artifact) and set aside for later: don't build it yet. The full terms aren't written |
| Dec 25, 2026 | No Weather alerts switch on the layers sheet. Right now already shows the alerts |
| Dec 26, 2026 | On Campus: "Happening this week" is a carousel of up to 5 large cards at the top, soonest first. It replaces Up next, and moves only when swiped |
| Dec 26, 2026 | Every tab and page follows the map's night look, not only the map and its sheets. It still goes by sunset on campus, not the phone's theme. The street map stays light |
| Dec 26, 2026 | Grubs is a guide to food on campus only: places, hours, and Directions. Deals come later, once there are approved ones. This replaces "shows the shared `Empty` screen" in `06`. No approved screen exists for the guide, so its layout is for the developer to confirm |
| Dec 27, 2026 | Account: "Your account" (alias, which can be changed there, and graduation) and "Safety and help" (blocked students, terms of use), then Sign out, which asks first, and Delete account. No "Report a private image" row (postponed). "Contact the developer" is left out until there's an address |
| Dec 27, 2026 | The alias can be changed in both Edit profile and Account. My profile also shows the student's description, and "Reported by students · Hidden" when others can't see it |
| Dec 27, 2026 | Unread chats are worked out on the phone, with no change to the service: a dot and a preview in Chats, and a plain dot on Social's chat button. So they don't match across devices, and there is no "Seen" |
| Dec 27, 2026 | `expo-image-picker` and `expo-image-manipulator` added, for photos on posts and listings |
| Dec 28, 2026 | Walking times on a post and in Add a location are estimated on the phone: the straight line times 1.35, at 5.1 km/h. Against 24 real routes they were within 1 minute on average, and 2 at most. Whether search results get them too is still open |
| Dec 28, 2026 | Students can add a profile photo, seen by every student whatever "Who can see your details?" says. This replaces "profiles have none" (Dec 17). It needed a change in Social, which the developer approved. The approved screens are in the developer's mockup |
| Dec 28, 2026 | Message requests: a student can send one message to someone they aren't connected to. Accepting only opens the chat; it doesn't connect them. The sender isn't told of a decline and can't try again; at most 10 new requests a day. Connect stays. Wireframes approved: "Message requests wireframes", the developer's artifact |
| Dec 28, 2026 | The three dots on a chat open a menu: Delete chat, Block user, Report chat. Deleting only hides the chat, and only from the student who asked: the other one and the service keep it, and a new message brings it back without the old ones. Reporting a chat hides it from the reporter only. Screens: the "Chat menu" row of the same wireframes |
| Dec 28, 2026 | Every profile is public, so "Who can see your details?" goes from Edit profile. Posts keep their own choice. About you text written for connections only is cleared, since all accounts are test accounts. The alias is changed only in Edit profile, no longer in Account |
| Dec 30, 2026 | The signed out, nothing yet, no match and didn't load screens show an emoji in place of the icon in a blue circle: ❓ no match, 📅 events, 💬 messages and posts, 🏷️ Marketplace, 🧑‍🤝‍🧑 students. Approved in "No match screens with emojis", the developer's artifact |
| Dec 30, 2026 | Campus buildings take their outlines from OpenStreetMap, except where it has none, where two named buildings share one, and Carlisle Hall and Life Sciences, until someone checks them on campus. The "Building NN" ones are joined to the place they belong to (Facilities Management Complex, University Police (west campus), Brazos Park, Studio Arts Center, Centennial Court, Timber Brook) or, if nobody can name them, are plain gray buildings that can't be tapped. Park North, Park Central and Starbucks are new. Construction sites aren't drawn. This replaces "131 buildings, 40 generic" in `03`, `11` and `14` |
| Dec 30, 2026 | Class schedule import: the developer said to build everything that was left, screens and map included (`16`) |
| Dec 30, 2026 | Off the to-do list: ending a drive at a parking lot or a ride at a bike rack, and asking for the permit (FR-24, FR-30, FR-32), so Routes needs no `park` point; and the map's department filter (FR-12), with its Filter screen. Search finds buildings by name, code and other names, not by department |
| Dec 26, 2026 | Account: the rows' icons have no circle behind them. Edit profile, My profile and Add a location keep their circles |
| Dec 25, 2026 | Shuttles: buses with an old position stay hidden, and only routes with a fresh position are listed as running |
| Jan 2, 2027 | Routes go around confirmed blocked crossings only, not reported or likely ones, for walking, riding and driving. If MavPulse can't be reached, the directions sheet says "Blocked crossings couldn't be checked." |
| Jan 2, 2027 | The written step list opens from a "Steps" row on the directions sheet and from the turn banner on the way, with the current step marked. Its layout is for the developer to confirm |
| — | Login only for the social board and marketplace, only mavs.uta.edu addresses |
| — | Aliases, not real names; personal details only in private chats |
| — | Postgres for the social board in version 1 |
| — | Payments, shipping and refunds are out of scope; marketplace messages stay in the app |
| — | Microservices; keep work on the phone light |
