# MavNavigate phone app: brief for the coding agent

You're helping one developer build the **phone app** of **MavNavigate**, a campus app for UT Arlington (UTA): a 3D campus map, directions, live campus conditions (MavPulse), events, a student social board and a student marketplace. iPhone and Android, from this one Expo project.

**Status (Dec 30, 2026):** the backend is finished and live. Every feature of the revamp has been written, apart from what "Left" lists in the build order. Marketplace hasn't run on a phone or with the live service yet. Target for the whole app: **December 29, 2026**. Store approval comes later.

**If anything is unclear or looks wrong, ask the developer instead of guessing.** This repo is **public**: no secrets, server addresses or personal data in it, these files included.

## Where to look

| What | Where |
| --- | --- |
| How each feature should work | `revamp/`: `00-rules.md` first, then the feature's file (table below) |
| What the services really accept and return | The README of each service in `~/Documents/mavnav-services/` |
| Screens, flows, colors, icons, pointer | `~/Documents/mavnavigate/coding-agent/design/`: start with `flows/`, then `INDEX.md` |
| New campus model | `~/Documents/mavnavigate/coding-agent/map/` |
| Undecided and decided questions | `revamp/15-open-questions.md` |

**When they disagree:** what the developer says now, then this file, then the service READMEs (for anything about the API), then `revamp/`, then the handoff's `AGENT_BRIEF.md`.

`revamp/` was written on Dec 18, before the services were built. These parts of it are out of date:

| `revamp/` says | Now |
| --- | --- |
| Only `@mavs.uta.edu` addresses can sign in; a gmail.com address is refused | Any address works **except** `uta.edu` and its subdomains (`email_domain_unsupported`), because UTA hides our emails. The app asks "Are you a UTA student?" instead. Don't use the "must end in @mavs.uta.edu" error text |
| Routes on the Funnel address, `POST /v1/route` | `POST /mavnav/route` on the one public host |
| TomTom live traffic | Dropped. `conditions` has TxDOT `highwayTraffic` and city `roadWork` |
| Comments and likes are for January (in some files) | In this release, and live in Social |
| An image removal list and form (SM-7) | Postponed until after v1; no service address exists |
| Supabase | Not used. Never add it back |

## Rules that must never break

1. **The phone does little work.** The model ships inside the app. Opening the map, searching and building details make no network calls. A route takes one call. Redraw the map only when something changes.
2. **No login for the map, directions, events or MavPulse.** Only Market and Social ask for it.
3. **Location stays on the phone**, except the start and end of a route the user asked for. A MavPulse report sends a place, never a position. Ask for permission only when it's first needed. The UTA parking permit is never sent.
4. **Never log** coordinates, emails, codes, tokens, the MavPulse hidden code, or post, chat and listing text. Log error names and codes only. V1's `console.error(..., err)` calls must not spread to new code.
5. **Tokens go in secure storage** (`expo-secure-store`, to be added), never AsyncStorage.
6. **The app talks only to the gateway** and to the public events calendar. The one exception is the street map under a route, which the phone loads from Apple or Google (developer's choice, Dec 24, 2026): it tells them which area is on screen, so show it only for a route. Browsing campus stays on the 3D model. Never to a database or an `/internal/` address, and it holds no secret: everything in `EXPO_PUBLIC_*` is readable by anyone.
7. **If one service is down, everything else keeps working.** Every remote screen needs loading, empty, error-with-retry and offline states.
8. **Missing is not "nothing".** A null feed means it couldn't be reached. Never show "all quiet" without a fresh answer.
9. **Never quietly route someone up stairs** when they asked for step-free.
10. **Show "© OpenStreetMap contributors"** wherever a route, a street map or the 3D campus is shown: the city around campus is their data.
11. **Follow the approved screens.** Don't invent screens, colors or wording. The names, posts, prices and times drawn on them are made up.
12. **The M logo is the app's mark, never the UTA logo.** Blaze is allowed.

## Working with the developer

- **Ask before** committing, pushing, adding or removing a dependency, starting an EAS build (it uses their account and quota), changing `mavnav-services`, or deploying anything. The developer considers the services finished: if the app needs a change there, say so and wait.
- Work on a branch, not `master`.
- One step at a time, in the build order. Show what works before starting the next.
- **Never test against live data carelessly.** There's one live server and no staging. GETs on MavPulse and Routes are fine. Live reports, event views, sign-in emails (limited per day), posts and listings affect the real service: ask first, or run the services locally (`mavnav-services/README.md`).
- Say plainly what was only type-checked and what was seen running on a phone.
- When a step is done, update Status and "Progress" here. Record a developer's decision, with its date, in `revamp/15-open-questions.md`, and here if it changes a rule.

## Run and check

Node 22. This computer runs Linux with **no Android emulator (the SDK was gone on Dec 26) and can't run the iOS simulator**. The developer tests in Android Studio, Xcode and Expo Go on their iPhone (Expo Go 58 is on the App Store). `react-native-maps` is in Expo Go.

```sh
npm install
npm start            # Expo dev server, then scan the code
npx tsc --noEmit
npm run lint
npm test
```

- `tsc` and lint don't depend on each other: run them side by side.
- **Baseline, Dec 24, 2026 (Expo 58):** `tsc` is clean. Lint has 1 warning and no errors. Add none. `npx expo-doctor` passes; run it after changing dependencies.
- **Tests** are in `tests/` and run on Node's own test runner, for code that doesn't import React Native (such code uses relative imports ending in `.ts`). The session refresh and API client have them. So do the map's camera, gestures, 2D style, search, tapping all 97 buildings in 2D and 3D, and the coordinate converter. So do event sorting and routes.
- After changing `.env` or `babel.config.js`, restart with `npx expo start -c`.

## The code today

Expo 58, React Native 0.88, React 19.3, expo-router 58 (typed routes), TypeScript 6 strict, three.js through `@react-three/fiber` on `expo-gl`, Tamagui. New architecture and React Compiler are on. Import from the root with `@/`. Navigation imports come from `expo-router`, never `@react-navigation/*` (Expo 56 separated them).

| Path | State |
| --- | --- |
| `app/(tabs)/map.tsx`, `components/map/`, `lib/campus-model.ts`, `lib/map-camera.ts`, `lib/map-gestures.ts` | The new model, drawn only when something changes. Touch works like Apple Maps (the developer's choice, Dec 24): one finger only moves, pinch zooms, twist turns, two fingers up or down tilt. V1's weather and location request are gone. `lib/map-cameras.ts` has the 3D and 2D cameras; `drawFlat` restyles the same model for 2D. |
| `components/map/map-loading.tsx`, `lib/map-phase.ts` | "Loading map", once per app start: nothing else shows, tab bar included, until the campus is drawn. After a failure or 15 seconds, search, Right now, Report and the tabs come anyway. JavaScript is busy meanwhile, so animate it only with Reanimated |
| `app/location.tsx`, `lib/my-position.ts`, `components/map/map-controls.tsx` | The position button, the screen that explains it before the phone asks, and the dot or the off campus notice. Followed only while the map shows. "Choose a start building instead" shows when a route needs a start. Android is asked for GPS only, so refusing Google's Location Accuracy prompt doesn't stop it |
| `app/search.tsx`, `app/building.tsx`, `lib/map-selection.ts` | Search and the building sheet. Both the map and the sheet follow one selected building. Ask `useSegments` whether the sheet is open, never the selection: a sheet that failed to open once left every later tap dead. On the building sheet, walk, ride or drive is only picked, then Directions opens the route (the developer's choice, Dec 25, 2026). The sheet has no floor count, travel times, study spots, events or saving yet; search has no walking times yet, and no Filter button (off the to-do list, Dec 30, 2026) |
| `data/buildings.json`, `data/building-departments.json` | The building list, so search works without the model (`node scripts/building-table.mjs` rebuilds it), and the app's copy of the departments and other names |
| `app/(tabs)/on-campus.tsx`, `app/event/[id].tsx`, `hooks/useEvents.ts` | Events, search, filters and saving work, and pulling down reloads. "Happening this week" is a carousel at the top (`components/events/week-carousel.tsx`, the developer's choice, Dec 26, 2026); there is no Up next card |
| `app/(tabs)/grubs.tsx`, `app/food/[id].tsx`, `components/food/`, `lib/food.ts`, `data/food.json` | Grubs, a guide to food on campus (the developer's choice, Dec 26, 2026; deals come later). It ships in the app and makes no network call. **The hours are only for the dates in `term`: update `data/food.json` each semester.** Outside them the app says today's hours aren't known, never "open" or "closed" |
| `app/(tabs)/market.tsx`, `app/find-item.tsx`, `lib/market.ts`, `lib/listings.ts` | Marketplace: the grid, categories, search and filters. `lib/market.ts` has the logic and is tested; `lib/listings.ts` holds the lists and talks to the service. The service takes one condition at a time, though the design shows two picked. **The grid doesn't say who sells an item**, so after a block, items never opened stay until the service applies it |
| `app/listing/[id].tsx`, `app/new-listing.tsx`, `app/edit-listing/[id].tsx`, `app/my-listings.tsx`, `lib/new-listing.ts`, `lib/sell-rules.ts` | A listing, which is Manage for its own seller; selling, with the draft kept in memory; My listings. Photos can't be edited and sold can't be undone. Nothing expires, so there is no Renew or "60 days left" |
| `app/market-chats.tsx`, `app/market-chat/[id].tsx`, `app/market-message/[id].tsx`, `lib/talks.ts`, `hooks/useTalk.ts` | Messages about items. `market-message/[id]` is a buyer's first message, and `id` is the listing's. An open one asks for new messages every 5 seconds. No unread dots |
| `components/photo-picker.tsx`, `components/not-sent.tsx`, `components/social/thread.tsx` | Shared by Social and Market: choosing photos, the "can't be posted" notice, and the messages of a chat |
| `app/(tabs)/social.tsx`, `app/post/[id].tsx`, `components/social/`, `hooks/usePost.ts`, `lib/board.ts`, `lib/social.ts` | The feed, a post, its comments and likes. `lib/board.ts` holds both feeds, so a like shows in the feed and on the post; `lib/social.ts` has the logic and is tested. `PrivatePhoto` sends the token and keeps photos in memory only |
| `app/directions.tsx`, `app/start.tsx`, `components/route/`, `lib/trip.ts`, `lib/routes.ts`, `hooks/useGuidance.ts` | Directions. `lib/trip.ts` holds the one trip that the map and the sheets share; closing the sheet drops it unless Start was pressed. The way of travel can't be changed there: Back returns to the building with it still picked. An event's Directions button starts with walking. `lib/routes.ts` reads the reply and works out progress, and is tested with a real reply |
| `noteBlocked` and `isNewlyBlocked` in `lib/trip.ts`, `blockedCrossings` in `lib/pulse.ts` | Routes go around confirmed blocked crossings, whatever the way of travel. The map tells the trip what MavPulse says, with no extra request to MavPulse. A change before Start asks for the route again; on the way, only a newly blocked crossing does. **A seventh crossing must be added to `ORDER` and to Routes**: Routes refuses a name it doesn't know |
| `app/steps.tsx` | Every step in words, opened from the directions sheet or by tapping the turn banner, with the current step marked. No approved screen existed for it |
| `components/map/street-map.tsx` | The street map for routes: Apple's on iPhone, Google's on Android. The line on it is ours, from Routes. **Before an Android build:** it needs a Google Maps key, and Google's terms forbid its map "with or near a non-Google map" in one app, which may cover our 3D campus. Settle that first, or use MapLibre on Android |
| `components/map/route-line.tsx`, `lib/route-ribbon.ts` | The line on the 3D campus, used only when `Settings.route.streetsOnCampus` is false |
| `scripts/campus-scene.mjs`, `scripts/campus-shapes.mjs`, `lib/campus-model.ts` | The script makes `assets/models/uta_campus.glb` from the handoff's plain model and OpenStreetMap data: the outlines of most campus buildings, the city around campus, roof edges and darker wall feet, with no photos. `campus-shapes.mjs` decides which outline each building gets, which keep the plain model's shape, and what the numbered buildings are called (the developer's choice, Dec 30, 2026). **Building ids change when it does:** then run `building-table.mjs` and `place-pictures.mjs`, and delete the old files in `assets/places/` first. **Never load or suspend inside the canvas** (`LoadCampus` sits beside it): on phones it crashes the app with "nested a 'NavigationContainer'", and never in a browser. `prepareCampus` gives every part its material, `setRise` plays the opening, and `SolidMapColors` has the colors |
| `lib/pulse.ts`, `hooks/usePulse.ts`, `app/right-now.tsx`, `components/pulse/`, `components/map/right-now-line.tsx` | MavPulse. `lib/pulse.ts` decides every word and is tested. `usePulse` asks only while a screen that shows the answer is in sight, and drops an answer once it's too old. The lists are inside the one sheet, not screens of their own |
| `app/shuttle.tsx`, `lib/shuttles.ts`, `lib/shuttle-on-map.ts`, `components/map/shuttle-spots.tsx` | One shuttle: its stops in the sheet, its line and buses on the map. The service calls a route `running` even when its only bus is parked with an old position, so the app lists only routes with a fresh one and hides old buses (the developer's choice, Dec 25, 2026). Most routes are longer than the map can show, so it opens on the next bus |
| `lib/reports.ts`, `lib/send-report.ts`, `app/report.tsx`, `app/condition.tsx`, `components/pulse/question.tsx` | Reporting. `lib/reports.ts` has the wording, limits and map markers, and is tested. `condition` is one place and its question, opened from a marker, a crossing or the Report menu. `lib/send-report.ts` makes and keeps the hidden code |
| `app/layers.tsx`, `hooks/useLayers.ts`, `components/map/map-marker.tsx` | The layers sheet, and the markers for closures, study spots and parking lots. A marker that would cover a more important one waits until the map is closer |
| `lib/schedule.ts` | Finds the classes in the words read off a schedule: a list, cards or a week. Tested with made-up layouts only. It asks (`missingFrom`) instead of guessing a building, and never returns a teacher's or student's name |
| `app/add-classes.tsx`, `app/classes.tsx`, `app/class.tsx`, `app/class-building.tsx`, `components/schedule/`, `lib/my-schedule.ts`, `lib/class-draft.ts`, `hooks/useSchedule.ts` | My schedule: import or type classes, check them, change or remove them. `lib/my-schedule.ts` has the wording, colors, order and saving, and is tested. Every change is saved at once, on this phone only. Buildings are saved by name, since ids change with the model. Without the reader (Expo Go, browser) only "Type them in" shows |
| `paintBuildings` and `fadeSolid` in `lib/campus-model.ts`, `components/map/class-marker.tsx`, `components/map/day-buttons.tsx` | My schedule on the map: class buildings are copies drawn over the model's own, the rest fades, and the map moves to fit the day. A class marker never hides: without space it shows only its number |
| `modules/text-reader/`, `lib/read-schedule.ts` | Our own native module: it reads the words of a screenshot or PDF and where they are, with Apple Vision and PDFKit on iPhone and the bundled ML Kit and `PdfRenderer` on Android, then deletes the picker's copy. `readSchedule` passes the words to the class finder. **It isn't in Expo Go or a browser** (`canReadSchedule` is false there), so it needs a native build. It's written with the Modules API 1.0, since 2.0 needs Expo 59. The real import screens try it: layers sheet, then "Import my class schedule" |
| `components/search-field.tsx` | The building search box. It never writes its text back while someone types: that doubled letters on Android |
| `constants/theme.ts`, `constants/settings.ts` | The UTA palette by name; numbers that may change |
| `hooks/useColors.tsx`, `isSheet` in `hooks/useNight.ts` | Day and night colors for the whole app (the developer's choice, Dec 26, 2026): night follows the sun over campus, not the phone's theme. Everything outside the map uses `useColors` or `makeStyles`, never `Colors`. A new sheet's route goes in `SHEETS`, a new tab wraps itself in `PageColors`, and other pages get it from `app/_layout.tsx`. The street map, and sheets over it, stay light. **On iPhone, a `formSheet` with a list needs `collapsable={false}` on its outer view**, or the list is stretched over the title. A full-height sheet with a list is a `modal` instead |
| `components/ui/icon-names.ts` | Every icon by meaning. Android draws them from `assets/fonts` (Rounded, cut down to these icons; how to add one is in its README) |
| `components/message-screen.tsx`, `components/sign-in-prompt.tsx` | The shared signed out, empty, no match and didn't load layout. It shows an emoji with no circle (the developer's choice, Dec 30, 2026), written as text so each phone draws its own. `EMOJIS` has the five in use; "not found" and "isn't available" take `noMatch` |
| `app/sign-in.tsx`, `components/sign-in/`, `components/members-only.tsx`, `lib/account.ts`, `lib/sign-up.ts` | Sign-in. `lib/account.ts` holds who is signed in, and the account itself says which question comes next, so a half-finished sign-up carries on. `MembersOnly` wraps Social and Market. `components/form-page.tsx` is the layout: it handles the keyboard and Android's Back |
| `lib/api/`, `lib/coordinates.ts`, `lib/campus-coordinates.ts` | The API client, the session, the coordinate type, and the converter between it and the model. The address comes from `.env.local` (see `.env.example`) |
| `app/new-post.tsx`, `app/post-place.tsx`, `lib/new-post.ts` | New post. The draft stays in memory when the screen closes or sending fails, until it's posted or the student signs out |
| `components/social/place-card.tsx`, `scripts/place-pictures.mjs`, `assets/places/`, `data/place-pictures.ts` | A post's building: a picture of the campus, the walking time and Directions. The script draws the pictures ahead of time from the model, one by day and one by night for each named building (2.3 MB), so a post never loads the 3D model. **Run it again after changing the model, `SolidMapColors` or `Settings.placePicture`.** It needs playwright-core, which isn't a dependency |
| `walkText` in `lib/buildings.ts` | Walking times on a post and in Add a location. The phone estimates them from the straight line (`Settings.walk`), so the position is never sent. They show only when the app already has permission and the student is on campus |
| `lib/photos.ts`, `lib/shrink.ts` | Choosing and shrinking photos, for Market too. **On a phone, Expo's `fetch` refuses the usual `{ uri }` file part**, so `addToForm` sends parts with a `bytes()` method |
| `app/chats.tsx`, `app/chat/[id].tsx`, `app/chat-requests.tsx`, `app/message/[id].tsx`, `app/connections.tsx`, `app/student/[id].tsx`, `lib/chats.ts`, `hooks/useChat.ts`, `hooks/usePages.ts` | Private chats, message requests, connections and another student's profile. `message/[id]` is the first message to a student who isn't a connection, and `id` is the student's; it becomes a chat that waits for Accept. Declining is never told to the sender, so never show a guess. An open chat asks for new messages every 5 seconds, and only then. **The feed doesn't say who is connected**, so Connect isn't on each post: it's on the profile, opened from a post's author |
| `lib/unread.ts`, `hooks/useRegularly.ts` | Unread chats, worked out on the phone (the developer's choice, Dec 27, 2026), since the service doesn't know. It reads the last message of each chat that changed, and saves only chat and message numbers and times. The first time on a phone, everything already there counts as read. Signing out forgets it. It can't show the other student that a message was read |
| `app/report-or-block.tsx`, `components/social/more-button.tsx`, `components/social/chat-menu.tsx`, `lib/hidden.ts` | The three dots: delete your own post or comment, or report or block someone else's. On a chat they open a menu: Delete chat, Block user, Report chat. Deleting or reporting a chat hides it from this student only, and a newer message brings it back without the old ones, so lists ask `isChatRemoved` with the last message's time. In a chat, touching and holding a message reports it. `lib/hidden.ts` takes the thing off every screen at once: **a new list of posts, comments or students must leave out what it hides** |
| `app/find.tsx` | Search in Social: students by the start of their alias, posts by their words. Never log the words |
| `app/my-profile.tsx`, `app/edit-profile.tsx`, `lib/my-profile.ts` | My profile, from Social's person button, with Account behind its gear. The alias shown is the account's, since Social hears of a new one later. Saving sends the alias first: if it's taken, nothing is saved. `components/sign-in/alias-field.tsx` is the one alias box, for sign-up and here |
| `components/avatar.tsx`, `components/social/fit-photo.tsx`, `components/social/photo-menu.tsx`, `lib/photo-fit.ts` | Profile photos, chosen and cropped in Edit profile and sent by Save. `Avatar` shows initials without a photo or if it fails; use `MyAvatar` for the student's own, so a new photo shows everywhere at once. **Both files together stay under 60 KB:** the gateway refuses more than 64 KB there. Edit profile offers a photo only if Social’s reply has `photo`, which the live service sends since Dec 28, 2026 |
| `app/account/`, `lib/blocks.ts` | Account and the screens it opens: graduation, blocked students, terms, delete. They are one group, so signing out or deleting closes them together. "Contact the developer" waits for an address, which both stores require |
| `eas.json` | Empty |

File by file: `revamp/01-current-state.md`.

### Conventions for new code

- `app/` holds routes only, kept thin. Shared parts go in `components/`, hooks in `hooks/`.
- **One API client** for every service: base address, JSON, timeouts, the error format, the token and its refresh. Screens never call `fetch` themselves.
- **One settings file** for numbers that aren't approved (reroute 30 m, 10 s, 15 s; converter 15 m; and so on).
- **One converter** between latitude/longitude and the model, and one internal coordinate type.
- Colors and icons only by name, from the theme and the icon component. No hex codes in screens.
- Build the shared screens (`SignIn`, `NoMatch`, `Offline`, `Empty`, `Refused`, `Block`, `Closed`) and the route screen once, and reuse them.
- Few dependencies. Check that a native package supports the project's Expo version, and install it with `npx expo install`. Read the docs for **that** version, not from memory.

## Build order

| Step | Read | Progress |
| --- | --- | --- |
| 1. Foundation: Expo upgrade, test builds, theme, icons, five tabs, API client | `02` | Expo 58 upgrade and system fonts done Dec 24, 2026, not yet seen on a phone. Theme, icons, five tabs, shared message screen and API client written Dec 24, on `foundation`: checked and bundled, not seen on a phone. Left: test builds, app IDs and name, opening screen and app icon |
| 2. Map | `03` | Model loading, camera and touch controls written Dec 24, on `campus-map`, with a development-only line showing load time, textures and frames. The model is seen on an iPhone. Touch controls, building taps, labels, pointer, search and the building sheet written Dec 24: tested and seen in a browser, not on a phone. 2D view, position and converter written Dec 24: the same. Building taps fixed Dec 24 (the tap limits were too strict for a real finger) and seen working in the Android emulator, not yet on an iPhone. New look written Dec 24, on `campus-look`: the city around campus, new colors, shadows and an opening. Seen working in a browser and the Android emulator, not on an iPhone; its speed on a real phone is unknown. Night look written Dec 24 and seen in the Android emulator: it follows the sun over campus (`lib/daylight.ts`, `hooks/useNight.ts`), and in development a tap on the white line switches it. My schedule (`16`): the class finder written Dec 28, on `schedule-import`, tested. The reader written Dec 29: its Android code was compiled against the real ML Kit, its iPhone code only checked against stand-ins for Apple's types, and neither has run on a phone. Its screens and My schedule on the map were written Dec 30, on `schedule-screens`: tested, and seen in a desktop browser by day and night with a stand-in reader, not on a phone. Left: a real UTA schedule, and a try of the reader in a native build (`16`). Loading screen written Dec 25, on `pick-then-directions`: seen in the Android emulator by day and night, with a failed load and with reduced motion, not on an iPhone. More accurate building shapes written Dec 30, on `campus-shapes`: tested, and drawn in a desktop browser, not on a phone. The 6 new names were added to Add a location Jan 2, 2027, on `building-names`: tested, not seen on a screen. **Deploy Social's `building-names` branch before merging it** |
| 3. Directions | `04` | Written Dec 24, on `directions`: choosing a start, walk, ride or drive, step-free, the line, the turn banner, rerouting, and Directions from an event. Seen working in the Android emulator with the live service, not on a real phone or an iPhone. Routes show on a street map (`react-native-maps`), on campus too since Dec 24 (the developer's choice; `Settings.route.streetsOnCampus`). The off-campus map was seen in the Android emulator Dec 24, not on an iPhone. Left: a try on a phone of the step list and blocked crossings, written Jan 2, 2027, on `blocked-crossings`: tested, and seen in a desktop browser by day with made-up answers from MavPulse and Routes, never with the live service |
| 4. MavPulse, events and Grubs | `05`, `06` | Right now line and sheet written Dec 24, on `mavpulse`: crossings, closures, study spots, shuttles, road work, weather and highway traffic, read only. Seen in the Android emulator, not on an iPhone. Blocked, warning and unreachable states were seen with a local stand-in server. Reporting, the layers sheet and the markers written Dec 25: the same, with test reports sent only to the stand-in server, never the live one. A shuttle's line, stops and buses on the map written Dec 25, on `shuttle-line`: seen in the Android emulator with the stand-in server, not on an iPhone. Grubs food guide written Dec 26, on `on-campus-redesign`: tested, not seen running. Left: event views and filters, spring hours for Grubs, food deals |
| 5. Login and safety | `10` | Sign-in, the sign-up questions, Account (alias, email, graduation, sign out) and secure token storage written Dec 25, on `login`. Seen Dec 26 in the Android emulator with a stand-in accounts server, wrong codes, a failed load, an email recheck and an ended session included. Changing the alias, blocked students, the short terms and deleting the account written Dec 27, on `social-board`: seen in a desktop browser with the stand-in server only. Not on an iPhone, and never with the live service. Report or block written the same day (step 6). Left: the contact address, the full terms |
| 6. Social board and photos | `11`, `13` | Feed, post page, comments, replies and likes written Dec 26, on `social-board`: tested, and seen Dec 27 in a desktop browser with a stand-in server, day and night, failed loads included. New post, chats, connections and other students' profiles written Dec 27, on the same branch: tested, and seen in a browser with the stand-in server. Not on a phone, and never with the live service. Photos on a post written the same day: seen in a browser, so the phone's picker, its resizing and the upload still need a try on a phone. Deleting a post or comment, and report or block, written the same day: seen in a browser with the stand-in server only. My profile and editing it, the same day and the same way. Search, the nearest building first when adding a location, and unread dots and previews for chats, too. The picture of the campus and the walking time on a post, and walking times in Add a location, written Dec 28: tested, and seen in a browser by day and night. Profile photos written the same day, in the app and in Social (branch `profile-photos` of `mavnav-services`, deployed Dec 28): the developer tried them in Expo Go with the live service the same day and they looked good. Left: a try of the rest on a phone and with the live service, message requests and public profiles: the screens were written Dec 28 and seen in a browser with the stand-in server, by day and night. Social's part was deployed the same day (decisions in `15`), and the developer tried requests, accepting, declining and writing back on a phone with it the same day. The menu on a chat (delete, block, report) written Dec 28: tested, and seen in a browser by day and night. Social's part (`V7`) was deployed the same day, and the menu still needs a try on a phone with it |
| 7. Marketplace | `12` | Written Dec 30, on `marketplace`: browsing, search and filters, a listing, selling, My listings, editing, marking sold, removing, messages, report and block. Tested, and seen in a desktop browser with a stand-in server, failed loads included, and the main screens by night. Not on a phone, and never with the live service. Left: a try on a phone, photos above all |
| 8. Test and freeze | `14` | Not started |

Each file ends with "Done when" checks. The dates in `revamp/README.md` have slipped, so agree on what comes next with the developer. If time runs short, cut in this order and say so: marketplace filters, social search, study spots and parking on the map, driving directions. Never tests, privacy rules or step-free routes.

**Ask the developer before step 1:**
- `ios.bundleIdentifier` and `android.package` (they can't change after release), and the display name.
- Which Android phone they test on, and whether they have an Apple developer account. They have a Google one.

**Decided Dec 24, 2026:** Expo 58. System fonts as in the designs: San Francisco on iPhone, Roboto on Android. No Montserrat, and no bundled font on iPhone (Inter in the design pages only stands in for San Francisco).

**Model decided Dec 24, 2026: `uta_campus_mobile_plain.glb`**, the source of `assets/models/uta_campus.glb` (5.7 MB). `uta_campus_mobile.glb` can't work: `expo-gl` reads textures with `stb_image`, which has no WebP, and its meshopt decoder needs WebAssembly. The plain model draws in a desktop browser; and on the developer's iPhone (Dec 24); not yet on Android.

## Design in short

- **Native on each phone:** Liquid Glass through `expo-glass-effect` on iOS 26, with a solid fallback, but **sheets are solid** (the developer's choice, Dec 25, 2026): light by day, navy with the night map; Material 3 on Android, dynamic color off. Copy the design pages' sizes and wording, not their HTML.
- **Tabs, always all five:** Map, On Campus, Grubs, Market, Social. MavPulse has no tab: it's the "Right now" line and sheet on the map.
- **Main colors:** UTA Blue `#0064B1` (buttons, selected tab, routes); orange `#F58025` (Report, closed paths) with `#061F33` on top, never white and **never for text**; headings `#003865`; text `#061F33`. The full palette and icon table are in `revamp/02-app-foundation.md`.
- **Icons:** SF Symbols on iPhone, Material Symbols Rounded on Android. No Ionicons.
- **Accessibility:** WCAG 2.1 AA, VoiceOver and TalkBack, reduced motion. Search and building details work without the 3D map.

## The model

- Y is up, north is **+Z**, east is **-X**, 1 unit is 230.3 m on the ground (heights use 225, then the scene script makes buildings 1.3 times as tall), turned 0.8° from true north. Always convert with `lib/campus-coordinates.ts`: 25 buildings that weren't used to fit it land within 15 m.
- `userData.buildings` on the `Buildings` node lists 97 buildings (`name`, `abbr`, `type`, `floors`, `height_m`, `center`, `label_point`, `generic`), all with a name since Dec 30, 2026. A building nobody can name is a plain gray city building: no label, and tapping it does nothing. The handoff's model has 131, 40 of them numbered.
- Buildings are merged meshes: find the tapped one from the vertex attribute `_building_id`. It counts from 0 and matches the table's order (tested).
- The scene script leaves out the model's `Labels` node; the app draws upright labels.
- All 97 names match Social's `buildingName` list exactly, so send the model's name unchanged. **Social refuses any other name.** When a building is named or renamed, rebuild Social's list (`social-service/scripts/extract-buildings.py`) and deploy it before the app offers the name.

## The API

Base address: `https://api.mavnav.online`, to be read from `EXPO_PUBLIC_API_URL`. All five services answered there on Dec 24, 2026.

| Service | Path | Login | Full reference, in `mavnav-services/` |
| --- | --- | --- | --- |
| Accounts | `/mavnav/account` | Yes, except sign-in, refresh, sign-out and web deletion | `README.md`, `accounts-service/AGENTS.md` |
| Social | `/mavnav/social` | Yes | `social-service/README.md` |
| Marketplace | `/mavnav/market` | Yes | `market-service/README.md` |
| MavPulse | `/mavnav/pulse` | No | `mav-pulse/README.md` |
| Routes | `POST /mavnav/route` | No | `routing/README.md` |

Events come straight from `https://events.uta.edu/api/2/events`, not through the gateway.

### Everywhere

- Errors are `{"error": "snake_case_code", "message": "A plain sentence."}`. Decide by `error`; `message` can be shown. Some carry more: `code_wrong` has `triesLeft`, `photo_refused` has `position`.
- Social and Marketplace lists are `{"items", "nextCursor"}`, 20 at a time. Pass `nextCursor` back as `before`; never build one.
- **Coordinates are named differently:** Routes uses `{lat, lon}`, MavPulse uses `latitude` and `longitude`, and its road work `lines` are `[latitude, longitude]` pairs. Convert at the API client.

### Sign-in and sessions

1. `POST /login/code` with `{email}`, then `POST /login/verify` with `{email, code}`: a 6-digit code, 10 minutes, 5 tries, 5 codes an hour per address.
2. Verify returns `accessToken`, `expiresInSeconds`, `refreshToken`, and `aliasNeeded`, `graduationNeeded`, `utaAffirmationNeeded`: show those steps when true. Terms are accepted before the first post, comment, listing or message.
3. The access token lasts 15 minutes. **Each refresh token works once:** run one refresh at a time, let other requests wait for it, and save the new pair before using it. Two refreshes at once sign the student out.
4. On refresh, `recheck_needed` means confirm the email again with a new code; `session_ended` means sign in again. If the network failed, keep the tokens and try later: that isn't a sign-out.
5. A new alias reaches Social after a short delay (it's sent every 15 seconds), so `profile_missing` right after sign-up means wait and retry.

### Social and Marketplace

- Posts and listings are published as `multipart/form-data`, with `photos` and `thumbnails` in the same order: at most 4, 200 KB each, 20 KB per thumbnail. **Rotate and shrink on the phone first:** the services remove the orientation data. Keep the draft when sending fails.
- Photo addresses are paths on the gateway and need the `Authorization` header, so the image component must send it.
- A new block takes up to a minute to apply on the server; hide the student in the app at once.

### MavPulse

- `GET /conditions` is one request for everything. `placeId` in a report comes from it (`closurePlaces` for closures).
- The hidden `code` is random, 16 to 64 characters, made once per install. Never make it from anything about the phone or the student, never show it, and never send it with a login.
- **Crossings go in the Right now sheet, never on the map.** A crossing's `slug` is what Routes takes in `blocked`. Only `confirmed` ones count as blocked for a route (the developer's choice, Jan 2, 2027).
- Shuttles: ask only while a shuttle screen is open, at most every 10 seconds. A bus can be `stale`.

### Routes

- `{mode: walk|ride|drive, stepFree, blocked, from, to}`, only within Dallas-Fort Worth. Returns `meters`, `minutes`, `warning`, `credit` and `legs` with `points` and `steps`.
- Show `warning: blocked_crossing_on_route`, and any step with `stairs: true`.
- **The `park` point isn't built.** Driving ends at the nearest street and finishes on foot. Ending at a lot or bike rack (FR-24, FR-30) and permits (FR-32) are off the to-do list (the developer's choice, Dec 30, 2026).
- On `routing_unavailable`, `outside_area` or no answer, offer Apple or Google Maps.
