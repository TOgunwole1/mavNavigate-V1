# App foundation: setup, design system, shared screens

Everything the feature screens sit on. Do the setup part on Dec 18, before building any screen.

## 1. Expo version: upgrade

**Decided Dec 18, 2026: upgrade Expo from 54 to 55 or later.**

- From Expo 55, `expo-symbols` takes SF Symbol and Material Symbol names together, so one icon component covers both phones.
- The floating bar above the iPhone tabs (shown in the designs) needs it.
- `expo-glass-effect` (Liquid Glass) needs iOS 26 and shows a plain view on older iOS.

Do the upgrade before building any screen. Check that every native package (expo-gl, three.js stack, reanimated, MapLibre in `04-directions.md`) has a version that matches.

## 2. Test builds (Step 1)

- `eas.json` is empty. Fill it in with a development profile and a preview profile, and install a test build on **one iPhone and one Android phone**. MapLibre (`04-directions.md`) needs a development build, not Expo Go.
- `app.json` needs before the first build:
  - `ios.bundleIdentifier` and `android.package`: ask the developer for them. They can't change after store release.
  - The display name: "MavNavigate", not "mavNavigate-V1". Confirm with the developer.
  - The location permission text. Today it says the location is for weather, which becomes untrue. Use the meaning of the `Loc` screen: the location shows you on the map and starts routes from where you are; it stays on the phone and is sent only for a route you ask for or a condition you report.
  - Location permission "while using the app" unless a feature needs it in the background. The requirements assume "Always allow" but ask whether any feature needs it; none in this release does. Confirm with the developer.
  - Android: turn off dynamic color, or the wallpaper replaces the UTA colors (UI-3).
  - The web output and Netlify demo settings can go if the developer agrees.
- One setting for the services: `EXPO_PUBLIC_API_URL=https://...`. It's not a secret. Never put a service key, database password or signing key in the app.

## 3. Native look (UI-1)

- **iPhone:** Liquid Glass through `expo-glass-effect`. It needs iOS 26; set a solid background as a fallback for older iOS.
- **Android:** Material 3 Expressive.
- Use each phone's own controls: tab bar, sheets, switches, segmented controls, text fields, alerts. The design pages give sizes, spacing, colors and wording; copy the design, not the HTML.

## 4. Tabs (UI-4)

Five tabs, in this order: **Map, On Campus, Grubs, Market, Social.** Android allows at most five, and tabs can't be added or removed while the app runs, so Market and Social are always there; signed out, they show the `SignIn` screen.

There's no MavPulse tab. MavPulse lives on the map (see `05-mavpulse.md`).

## 5. Colors (UI-3)

All published by UTA. `handoff/coding-agent/design/colors.jpg` shows them. Replace `constants/theme.ts` with these and use the names everywhere; no hard-coded colors in screens.

| Use | Color |
| --- | --- |
| Buttons, selected tab, routes, building pointer | UTA Blue `#0064B1` |
| Report button, closed paths | UTA Orange `#F58025`, with `#061F33` on top, **never white** |
| Orange that must carry white (such as a close button) | `#C45517` |
| Headings and icons | `#003865` |
| Main text, night screens | `#061F33` in place of black |
| Secondary text / disabled and handles / lines and borders | `#5B6770` / `#A2AAAD` / `#D0D3D4` |
| Screen backgrounds and cards / Android buttons and highlights / soft backgrounds | `#E7F0F6` / `#CDE0EE` / `#BDD6E6` |
| Blue on dark screens | `#7BAFD4` |
| **Only where the color means something:** blocked crossing and End | red `#D50032` |
| Study spot | green `#228848` |
| Events | purple `#6B3077` |
| Text on pale red | maroon `#672146` |

**Never use orange for text.**

## 6. Icons (UI-2)

SF Symbols on iPhone, Material Symbols **Rounded** on Android. Never mix them. Replace every Ionicon. `handoff/coding-agent/design/symbols.jpg` shows them.

| Meaning | SF Symbol | Material Symbol |
| --- | --- | --- |
| Map tab | `map.fill` | `map` |
| On Campus tab | `building.2.fill` | `domain` |
| Event | `calendar` | `calendar_month` |
| Grubs tab | `fork.knife` | `restaurant` |
| Market tab | `tag.fill` | `sell` |
| Social tab, connections only | `person.2.fill` | `group` |
| Search | `magnifyingglass` | `search` |
| Map layers | `square.3.layers.3d` | `layers` |
| My position | `location.fill` | `near_me` |
| Report | `megaphone.fill` | `campaign` |
| Shuttle | `bus.fill` | `directions_bus` |
| Clear, open | `checkmark.circle.fill` | `check_circle` |
| Rail crossing | `tram.fill` | `train` |
| Closed path | `exclamationmark.triangle.fill` | `warning` |
| Parking lot, drive | `car.fill` | `directions_car` |
| Study spot | `book.fill` | `menu_book` |
| Walk | `figure.walk` | `directions_walk` |
| Scooter or bike | `bicycle` | `directions_bike` |
| Go straight | `arrow.up` | `arrow_upward` |
| Back | `chevron.left` | `arrow_back` |
| Turn left | `arrow.turn.up.left` | `turn_left` |
| Place, location on a post | `mappin` | `location_on` |
| Like, save | `heart` | `favorite` |
| Add photo | `photo` | `image` |
| Send a message | `arrow.up` | `send` |
| Time | `clock` | `schedule` |
| Price | `dollarsign.circle` | `payments` |
| Save, on an event | `bookmark` | `bookmark` |
| Close | `xmark` | `close` |
| More options | `ellipsis` | `more_vert` |
| Chat, messages | `bubble.left` | `chat_bubble` |
| Connect with a student | `person.badge.plus` | `person_add` |
| Visible to all students | `globe` | `public` |
| Post, sell | `plus` | `add` |
| Open | `chevron.right` | `chevron_right` |
| Filter | `line.3.horizontal.decrease` | `filter_list` |
| Step-free route | `figure.roll` | `accessible` |
| Weather alert | `cloud.bolt.fill` | `thunderstorm` |
| My profile | `person.crop.circle` | `account_circle` |
| Account settings | `gearshape` | `settings` |

## 7. Type

The designs use the system font: SF Pro on iPhone, with Inter standing in for it on the design pages, and the system font on Android. V1 loads Montserrat. Ask the developer whether Montserrat stays; the designs suggest it goes.

## 8. Brand

- **Pointer:** `handoff/coding-agent/design/mavnavigate-pointer.svg`, an M on UTA Blue with an orange dot. Load it from one file so it can be swapped. Behavior is in `03-map.md`.
- **Mark:** the M logo from the designs (the M on UTA Blue, as drawn in the pointer) is the app's mark: the opening screen, the event photo fallback and the app icon. **Never the UTA logo** (decided Dec 18, 2026). Blaze is allowed (UTA's permission), but no design uses it.

## 9. Design files

All in `handoff/coding-agent/design/`.

- `flows/`: **start here.** Each picture shows one task as numbered steps for one phone, for example "create a post". An orange ring shows what to tap; it isn't part of the app.
- `screens-iphone/NAME.jpg` and `screens-android/NAME.jpg`: one picture of every screen.
- `html/iNAME.html` and `html/aNAME.html`: the same screens as web pages, for exact sizes, spacing, colors and wording. Files named `iStep…`, `aStep…`, `iTap` and `aTap` only repeat a screen to show a tap in a flow; don't build them as separate screens.
- `all-screens.jpg`, `colors.jpg`, `symbols.jpg`: everything on one page, the colors, the icons.
- `INDEX.md`: the list of screens.
- In the notes under the screens, "I" is the designer and "you" is the developer. "Waiting on you" means ask the developer.
- Names, posts, prices, deals, times and reports on the screens are made up.

Which screens belong to which feature is listed in each feature doc.

## 10. Shared screens

Build each once and reuse it; only the words change. Pictures: the `shared-` files in `design/flows/`.

| Screen (file) | Words by feature |
| --- | --- |
| Signed out (`SignIn`) | Social: "Meet other UTA students". Marketplace: "Buy and sell with UTA students" |
| No match (`NoMatch`) | Map: "No building matches …", check the spelling or try the short name. Events: "No events found". Marketplace: "No items match …", with Clear filters |
| Didn't load (`Offline`) | Map: "The map didn't load", search still works. Events: "Events didn't load", with Try again |
| Nothing yet (`Empty`) | Social: "Nothing here yet". Chats: "No chats yet", connect first. Grubs: "No deals right now" |
| Photo refused (`Refused`) | Posts and listings: "Photo 2 can't be posted. Remove it or choose another." The draft is saved |
| Report or block (`Block`) | Posts: harassment or hate, sexual or violent, spam, something else. Listings: prohibited item, scam or fake, offensive, something else. Chats show the message instead of reasons |
| Chat closed (`Closed`) | Connections: "You're no longer connected, so you can't send new messages." Marketplace: "This item is sold, so you can't send new messages." |

Also shared: the student profile (Connect becomes Chat once connected), the message list (the marketplace adds the item's name and photo), and the live condition sheet (closures, parking lots, study spots).

Login errors show under the field: "This needs an address that ends in @mavs.uta.edu.", "That code isn't right. You have 4 tries left.", "Someone already uses that alias. Try another."

## 11. Accessibility (NFR-6)

Screens meet WCAG 2.1 AA. Search and building details work without the 3D map. Respect the phone's reduced-motion setting (the pointer bounce, for one). Check every screen with VoiceOver and TalkBack on test day.

## Done when

- A test build runs on one iPhone and one Android phone.
- Five tabs show with the right icons on each phone, in UTA colors, with dynamic color off on Android.
- No Ionicons, Expo template colors or UTA logo remain.
