# What V1 has today

From reading the code on `master` at `b975747`, not from running it on a phone.

## Stack

Expo 54 (`~54.0.33`), React Native 0.81.5, React 19.1, expo-router 6 with typed routes, TypeScript, three.js 0.182 through `@react-three/fiber` and `@react-three/drei` on `expo-gl`, Tamagui 1.141, Montserrat fonts. New architecture and the React Compiler are on. `node_modules` is installed; there are no tests.

## File by file

| File | State | What the revamp does with it |
| --- | --- | --- |
| `app/index.tsx` | Opening screen: the UTA logo for 2.5 seconds, then the map | Replace the logo with MavNavigate's own mark (rule 12). Drop the fixed wait; open the map as soon as it's ready |
| `app/_layout.tsx` | Fonts, Tamagui, theme, stack | Keep the structure. Fonts change (see `02-app-foundation.md`) |
| `app/(tabs)/_layout.tsx` | 3 tabs (Map, On Campus, Grubs) on an `expo-blur` floating bar with iOS default colors | 5 tabs, native Liquid Glass on iPhone and Material 3 on Android, UTA colors |
| `app/(tabs)/map.tsx` | Draws `university.glb`. Search box not connected. The building window exists but nothing opens it. Asks for location as soon as the map opens and sends the exact position to Open-Meteo for weather. Downloads its lighting (`Environment preset="city"`). Redraws continuously | Rebuilt. See `03-map.md` |
| `app/(tabs)/on-campus.tsx` | Events load and search works. Most Viewed, Nearby and Latest only change color. Loading failure shows an empty page | Restyle, make the filters sort, add error and retry. See `06-events-and-grubs.md` |
| `app/event/[id].tsx` | Event page. Directions button does nothing. Save works (`useFavorites`) | Directions to the event's building, restyle |
| `app/(tabs)/grubs.tsx` | Four made-up deals with made-up codes, pictures loaded from outside sites (Chick-fil-A, Starbucks, UTA dining), filter chips that do nothing | Remove the sample deals; show "No deals right now" until real, approved deals exist |
| `hooks/useEvents.ts` | Fetches events.uta.edu for 30 days. Sets an error nothing shows. Falls back to a UTA logo URL for events without a photo | Show the error; use MavNavigate's mark as the fallback |
| `hooks/useFavorites.ts` | Saves event IDs in AsyncStorage | Keep |
| `components/ui/icon-symbol*.tsx` | SF Symbols on iOS, MaterialIcons on Android | Material Symbols Rounded on Android, with the full icon table |
| `components/haptic-tab.tsx` | Light haptic on tab press (iOS) | Keep if it fits the native tab bar |
| `constants/theme.ts` | Expo template colors | Replace with the UTA palette |
| `constants/buildings.ts`, `constants/buildingMeshes.ts` | Five sample buildings. At least three are 200 to 340 m off. Not imported anywhere | Delete. Building data comes from the model |
| `constants/supabaseClient.ts` | Hard-coded Supabase URL and public key. Not imported anywhere | Remove it: the revamp doesn't use Supabase (rule 7) |
| `assets/models/university.glb` | 47.7 MB, about 758,000 triangles, 1,501 drawn parts | Must not ship. Replace with `uta_campus_mobile.glb` |
| `assets/images/uta-logo.png` | UTA logo | Ship without UTA's permission. Its fine |
| `calender/calendar.ics` | A sample export of the UTA events calendar. Not used | Delete, unless the developer wants it as test data |
| `eas.json` | Empty | Fill in for test builds (Step 1) |
| `app.json` | No `ios.bundleIdentifier` or `android.package`; name "mavNavigate-V1"; location text says it's for weather; web output for a Netlify demo | See `02-app-foundation.md` |
| `metro.config.js` | Accepts `.glb` and `.gltf` assets | Keep |
| `README.md` | Short description | Update once the revamp lands |

## Dependencies not used by the code

- `@callstack/liquid-glass`: installed in the "Liquid glass !!!" commit, never imported. The tab bar uses `expo-blur`.
- `react-native-filament`: never imported.
- `react-native-web` and the static web output: only for the old Netlify demo.

Ask the developer before removing them; they may be planned.

## Gaps against the requirements

| Requirement | V1 today | Change needed |
| --- | --- | --- |
| NFR-1, NFR-2 | 47.7 MB model | Use the 2.6 MB mobile model: about 122,000 triangles, 21 draw calls |
| NFR-11 | Map redraws all the time | Redraw only on change |
| NFR-9, NFR-13 | Lighting file downloads from an outside site | Ship it in the app, or use simple lights |
| FR-6, FR-7 | Tapping a building does nothing | Connect taps to the model's building table |
| FR-9 | Search box not connected | Search the building table |
| FR-13 | Location requested as the map opens | Ask only when a location feature is used |
| NFR-7 | Exact position sent to a weather service | Fixed campus point for weather |
| FR-14 | Position not shown | Build the latitude/longitude conversion |
| FR-15 | Directions would open an outside map app, but the button is never reached | Route server and in-app routes |
| FR-28 | 3D only | Add a 2D view of the same model |
| EV-5 | Event Directions button does nothing | Directions to the event's building |
| EV-6 | Four sample deals | Approved deals only, or the empty state |
| EV-8 | Filters only change color | Make them sort |
| UI-1 to UI-5 | Blur tab bar, Ionicons, Expo template colors, 3 tabs, UTA logo | Native design, SF Symbols / Material Symbols, UTA colors, 5 tabs, own mark |

## Not in this repo

- **MavPulse** (`ecremellap/MavPulse` on GitHub): a working web app in plain JavaScript on Firebase. `logic.js` holds its rules as pure functions; `tests.js` tests them. `relay/worker.js` relays the shuttle feed. The revamp reuses `logic.js`, its tests and the relay. Its screens, Firebase, accounts, points and leaderboard are dropped.
- The route service, the schema, the new model and the designs are in the handoff package (see `README.md`).
