# On Campus (events) and Grubs (food deals)

Two existing V1 tabs, revamped. Part of step 4 (Dec 23-24). Requirements EV-1 to EV-8.

## On Campus

### Screens

| File | Screen |
| --- | --- |
| `Campus` | On Campus: Weekly Events, search, Trending, filters, large photo cards |
| `Events` | Search results |
| `Event` | Event page with Directions |
| `NoMatch`, `Offline` | Shared screens: "No events found", "Events didn't load" with Try again |

Flows: `on-campus-and-grubs-go-to-an-event-from-the-tab-bar-*`, `on-campus-and-grubs-search-events-*`.

### Keep V1's layout (EV-8)

Weekly Events, search, Trending, the **Most Viewed, Nearby and Latest** filters, large photo cards that snap sideways, and the event page. **Change only the colors and icons** (UTA palette, SF Symbols / Material Symbols, no Ionicons). Events use purple `#6B3077` where a color marks an event.

### What changes

| ID | Today | Change |
| --- | --- | --- |
| EV-1 | Events for the next 30 days from events.uta.edu | Keep |
| EV-2 | Time, place, cost, description | Keep |
| EV-3 | Search by title or place | Keep; no-match uses the shared `NoMatch` ("No events found") |
| EV-4 | Save on the device (`useFavorites`) | Keep. V1 has no page listing saved events. Ask the developer where people see them |
| EV-5 | Directions button does nothing | Open the shared route screen to the event's building (`04-directions.md`). Match the event's `location_name` to a building in the model by name or abbreviation. If none matches, offer Apple Maps / Google Maps |
| EV-8 | Filters only change color | Make them sort. **Nearby:** by distance from the user, which needs location (ask only when tapped) and the event's building. **Latest:** newest added first. **Most Viewed:** the total number of times the event's description page is opened (decided Dec 18, 2026). Needs a server-side counter, with no login: the app calls a view address each time the page opens and reads counts for the cards on screen. It lives in the MavPulse service (decided; see `SERVICES_AGENT.md`, section 6.4) |
| — | A loading failure shows an empty page (`useEvents` sets an error nobody reads) | Show `Offline` with Try again |
| — | Events without a photo fall back to the UTA logo URL | Use the M logo (rule 12) |

The events calendar is called straight from the app, not through the gateway. That stays.

## Grubs

**Changed Dec 26, 2026:** Grubs is now a guide to food on campus (places, hours, Directions), and deals come later. The deal rules below still hold for when they do.

### Screens

| File | Screen |
| --- | --- |
| `Grubs` | Food deals on campus |
| `Deal` | A deal: what it covers, until when, code to show, Directions |
| `Empty` | Shared: "No deals right now" |

Flow: `on-campus-and-grubs-use-a-food-deal-from-the-tab-bar-*`.

### What changes

- **EV-6: show only deals the vendor has approved, and remove them when they end.** V1's four deals are made up, with made-up codes and pictures from outside sites under real brand names. **Remove them.**
- There's no source for real deals yet, and no table for them. Until there is, the Grubs tab stays (tabs can't change while the app runs) and shows the shared `Empty` screen: "No deals right now".
- Remove V1's filter chips. Filtering deals by type (EV-7) was decided against.
- When real deals exist, `Deal` has Directions to the vendor's building through the shared route screen.

Ask the developer where real deals will come from and who approves them.

## Done when

- The three filters sort the cards as described.
- Turning the network off shows "Events didn't load" with Try again, and the map still works.
- An event's Directions opens a route to the right building.
- Grubs shows no sample data.
