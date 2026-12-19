# Testing and release

Step 8 of the build order (Dec 29), and every check from the earlier steps in one place.

## Every "done when"

| Step | Check |
| --- | --- |
| 1. Setup | The new model draws on one iPhone and one Android phone. Five real campus trips return sensible routes from the deployed route server |
| 2. Map | An automated test taps all 131 buildings in both views and gets the right one. Search works in airplane mode. The converter is within 15 m on the test buildings. No frames are drawn while the map is idle |
| 3. Directions | 20 building pairs return in under 2 seconds each. All three modes and step-free work on a phone outdoors. Turning the route service off offers the outside map app |
| 4. MavPulse and events | MavPulse's tests pass. Two phones confirm a blocked crossing, the line on the map names it, and a driving route then avoids it. No response contains the hidden code. Event filters sort. Event loading failure shows Try again |
| 5. Login and safety | A gmail.com address is refused. An expired or reused code is refused. Deleting an account leaves no rows behind |
| 6. Social board | Connected, waiting and stranger accounts each see only what they should in the feed, in search and by direct link. Only the two students in a chat can open it. A photo whose hash is on the removal list is never visible. Directions on a post starts a route to the right building on both phones |
| 7. Marketplace | Two accounts can list, find and message about an item. Another account can't change the listing. A photo whose hash is on the removal list is never visible. A sold item accepts no messages. No response contains an email address |
| Services | Every service answers `/health` over HTTPS. `/internal/` is unreachable from the internet. Service ports are closed from outside. No logs contain locations, emails, codes or chat text. The server recovers after a reboot |

## Non-functional targets

None of these has been measured on a phone yet. Decide the oldest phone to support first, and test on it.

| ID | Target | How |
| --- | --- | --- |
| NFR-1 | Map usable within 5 s of opening | Timed load on a mid-range phone |
| NFR-2 | At least 30 frames a second while moving | Frame rate recording |
| NFR-3 | Search results within 300 ms of typing | Automated timing |
| NFR-4 | A route within 2 s | 20 building pairs |
| NFR-5 | Tapping any of 131 buildings returns the right one | Automated test |
| NFR-6 | WCAG 2.1 AA; search and details work without the 3D map | Automated scan plus a screen reader pass |
| NFR-7 | Location stays on the phone except routes and reports; the route server never logs or stores it | Code review and network inspection |
| NFR-8 | Works on current iOS and Android | Manual test on each |
| NFR-9 | Map and search work offline | Airplane mode |
| NFR-10 | Building data changes without code changes | Change one building, rebuild, verify |
| NFR-11 | No redraws while idle | Count frames |
| NFR-12 | Search and details make no API calls; a route makes one | Network inspection |
| NFR-13 | Opening the map downloads nothing | Network inspection |
| NFR-14 | Everything else works when one service is down | Stop each in turn |
| NFR-15 | Social and Marketplace refuse requests without a valid session | Send unsigned requests |
| SO-N1, MK-N1 | A page of the feed or listings in under 2 s | Timed on a mid-range phone |
| SO-N2 | Social search under 1 s with 500,000 posts | Test data |
| SO-N3, MK-N2 | 20 posts' text at most 50 KB; photos at most 200 KB, thumbnails 20 KB | Measure |

## Test and freeze day (Dec 29)

**Fix bugs only.** No new features.

- Test on both phones, **outdoors** and in **airplane mode**.
- Stop **each service in turn** and check everything else keeps working.
- Check every screen with **VoiceOver** and **TalkBack**.
- Inspect responses from several accounts for email addresses, hidden codes and items the account shouldn't see.
- Search service and web server logs for coordinates, for example `grep -E '97\.1[0-9]|32\.7[0-9]'`.

## Store release (after Dec 29)

"Finished" means the app is built by Dec 29; store approval comes after, planned for January.

- **Android:** a personal Google Play developer account created after November 13, 2023 needs **12 testers for 14 days in a row** before it can apply to publish. Starting on Dec 18, that ends on Jan 1 at the earliest. Recruiting testers is due Dec 20.
- **iPhone:** Apple has warned of slower reviews around Christmas in past years. Testers can use TestFlight in the meantime.
- Both stores require reporting and blocking; Apple also a content filter and contact details; Google accepted terms and a **web page for deleting accounts**. The Safety rules must be in place before submitting.
- Apple and Google developer accounts are due Dec 18 if the developer doesn't have them.
- UTA's answers on the marketplace and on the logo or Blaze are needed before launch.

## After V1

| Release | What's in it |
| --- | --- |
| January | Comments and likes; schedule import and campus area filters; store release |
| After the first build, date not set | Spoken directions for walking, riding and driving (FR-33) |
| Version 2 | RAG feature; NoSQL database for the social board |
