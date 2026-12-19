# Rules that must not break

These apply to every part of the revamp. If a task seems to need breaking one, stop and ask the developer.

## The 12 rules

1. **The phone does little work.** The campus model ships inside the app. Opening the map, searching and reading building details make no network calls. A route takes one call. Redraw the map only when something changes.
2. **No login for the map, directions, events or MavPulse.** Login is only for the social board and the marketplace.
3. **Location stays on the phone**, except the start and end of a route the user asked for, and the place in a MavPulse report. Never log coordinates anywhere: app, services, web server, analytics. Weather uses a fixed campus point, never the phone's position.
4. **MavPulse reports are anonymous.** The service never returns `reported_by`.
5. **Never return a student's email address** to another student, in any response.
6. **Each service has its own folder, its own database login and its own schema.** No service reads another service's schema. Student IDs outside Accounts are plain IDs with no foreign key.
7. **The app never talks to the database.** It calls the services. Postgres runs on the developer's server with no public port (decided Dec 18, 2026: no Supabase). Never put a database password or service key in the app. Remove `constants/supabaseClient.ts`.
8. **The signed-in student's ID comes from the session**, never from the request body or URL.
9. **Show "© OpenStreetMap contributors"** wherever a route or street map is shown.
10. **If a service is down, everything else keeps working.**
11. **Follow the approved screens.** Don't invent screens, colors or wording. See `02-app-foundation.md`.
12. **Use the M logo from the designs as the app's mark** (decided Dec 18, 2026), never the UTA logo. UTA has given permission for the Blaze mascot.

## Working rules

- **Ask instead of guessing.** If something in these docs is unclear or looks wrong, ask the developer. `15-open-questions.md` lists what is already known to be undecided. Don't build any item listed there until it's answered, unless the doc says what to do in the meantime.
- **Numbers not yet approved go in one settings file** per side (one in the app, one per service), never scattered as constants. The list is in `15-open-questions.md`.
- **Chat text and locations never go into logs, analytics or error reports.** Log error names and codes, not request bodies.
- **Each phone uses its own native controls.** The design pages in `handoff/coding-agent/design/html/` give sizes, spacing, colors and wording. Copy the design, not the HTML.
- **Don't cut tests, privacy rules or step-free routes** to save time.
- **Tell the developer** whenever you fall back to a backup (such as the plain model), cut a feature, or change a number.
