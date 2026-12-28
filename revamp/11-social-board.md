# Social board

A new feature and a new service. Step 6 of the build order (Dec 26). Requirements SO-1 to SO-21. Only verified students (SO-1); signed out, the tab shows `SignIn` ("Meet other UTA students").

## Look

A mix of Instagram and Reddit: edge-to-edge posts and photos, a bold headline on each post, a heart to like it, and two tabs, **Everyone** and **Connections**. iPhone uses a plus button to post; see the flows for Android.

## Screens

| File | Screen |
| --- | --- |
| `Social` | The feed, Everyone / Connections |
| `Post` | Full post: photos, location with map picture and Directions, comments |
| `New` | Create a post: text, photos, location, who can see it |
| `Pick` | Add a location: search campus buildings, nearest first |
| `Posted` | Your post is up |
| `Failed` | Post not sent: Try again / Keep the draft |
| `Find` | Search students and posts |
| `Student` | A student's profile: Connect, or Chat once connected |
| `Chats` | All your chats |
| `Chat` | Private chat |
| `Me` | My profile |
| `Edit` | Edit profile |
| `People` | Connections and requests |
| `Empty`, `Refused`, `Block`, `Closed` | Shared screens |

Flows: `social-create-a-post-from-the-tab-bar-*`, `social-find-a-student-and-chat-*`, `social-your-profile-*`, `social-if-it-fails-*`, plus the `shared-` flows.

## Requirements

### Profiles (SO-2, SO-3)

- An alias and an optional description ("About you"). See `10-accounts-and-safety.md` for alias rules, and the open question about where the alias lives.
- **Never ask for a real name.** A profile photo is optional (decided Dec 28, 2026) and every student sees it; without one, the avatar is initials on a colored circle.
- The student chooses whether **all students** or **only connections** see their profile details and posts (`visible_to`; default `connections`).
- Department and campus area on a profile (SO-15) are Could; leave them out.

### Posts (SO-4 to SO-7, SO-19, SO-20)

- Up to **1,000 characters**. "113 of 1,000 characters" shows while typing.
- **The headline is the post's first line.** There's no title field.
- If sending fails, keep the draft (`Failed`: Try again, or keep the draft and close).
- Students can delete their own posts. Delete the photo files too.
- Feed: newest first, **20 at a time**, paged by the last post's time and ID, not page number.
- Feed shows the headline and **up to two lines** of each post. Tapping opens the full post.
- **Load each photo only as it comes into view.**
- Who can see it: All students or Connections, chosen per post.
- Text goes through the blocked-word check (SM-2) before saving.

### Photos (SO-19)

Up to **4 photos** per post, stored in `social.post_photo`. Build the upload as **shared code**, because the marketplace uses the same rules. Details in `13-photos.md`.

**Photos publish unchecked for now** (decided Dec 18, 2026; option B in `13-photos.md`). Ship Add photo. Reports, blocking and the removal form are the safeguards.

### Location on a post (SO-16, SO-21)

- One optional location: a **named building** from the map file, saved in `social.post.building_name`.
- The author picks it from a searchable list (`Pick`), **nearest first only when the app already has location permission.** Don't ask for location permission just to write a post. "Readers see the building you pick, never where you are."
- **Never attach the phone's own position.**
- The 40 unnamed buildings can't be picked. **The service refuses a name that isn't in the map file**, so the service needs the list of the 91 building names. Ship it with the service and keep it in step with the app's model.
- In the feed, the location is a button that opens that building on the map.
- The full post shows a small map picture with the pointer, the building's name and a **Directions** button. Directions opens the **same route screen** as `04-directions.md`; don't build a second one.
- Show the walking time only when the reader's position is known, and work it out for the **open post only**, never for every post in the feed.
- If a building is no longer in the map file, show its name without the buttons.

### Connections (SO-8, SO-9)

- A connection needs the other student to **accept**. If they decline, the sender isn't told.
- Either student can end it.
- SO-8 is what makes SO-3 work: without accepting, anyone could connect just to see what only connections may see.

### Search (SO-10, SO-11)

- Search posts by words and students by alias.
- Leave out anything the student may not see: connections-only posts from non-connections, hidden items, items they reported, blocked students in either direction.
- Find matches first, then sort by date (query in `09-database.md`). Results within 1 second with 500,000 posts stored (SO-N2).
- No match keeps the words for editing.

### Private chat (SO-17, SO-18)

- A private **text** chat between two students with an **accepted connection**. No photos. No other student can open it.
- Ending the connection or blocking stops new messages (`Closed`).
- One report hides a message (SM-5).
- "Only the two of you can open this chat in the app. Share personal details only if you want to."
- Chats are closed to other students but **not end-to-end encrypted**; the terms say so.
- **Never write chat text to logs, analytics or error reports.**
- Chats on the Social tab are for connections. Marketplace messages are in the Market tab.

### Reporting (SM-4, SM-5, SM-11, SM-13)

Reporting a post, comment or profile hides it **for the reporter at once**, and for everyone after **3 different students** report it. Delete it 30 days later. Tell the author automatically. At most 10 reports a day per student. Post reasons: harassment or hate, sexual or violent, spam, something else. Details in `10-accounts-and-safety.md`.

### Comments and likes (SO-12, SO-13)

**In this build** (decided Dec 18, 2026), as drawn: hearts on posts and comments, comment counts, the comment list and Reply on `Post`, the comment box.

- Replies use `social.comment.parent_comment_id`; post likes use `social.reaction`; comment likes use `social.comment_like` (both added in the approved schema changes).
- The comment count shows in the feed, not on the full post.
- Comments follow the post's visibility and block rules, the blocked-word check and the report rules.

## The service

Owns the `social` schema (11 tables; see `09-database.md`).

| Address | Does |
| --- | --- |
| `GET /mavnav/social/feed` | 20 posts the student may see, Everyone or Connections, paged by time and ID |
| `POST /mavnav/social/posts` | Publish (text checks, photo checks, building name check) |
| `GET /mavnav/social/search` | Posts and students |
| `POST /mavnav/social/connections` | Request a connection |
| `POST /mavnav/social/chats` | Start a chat with a connection |
| proposed: get and delete a post, accept / decline / end a connection, list connections and requests, profile get and update, chat list, chat messages and send, report post / comment / profile / message | Needed by the screens; agree the paths |
| internal: delete everything of a student; remove photos by hash | For Accounts only |

The text of 20 posts must be at most 50 KB (SO-N3). A page of the feed appears within 2 seconds (SO-N1).

## Version 2

A NoSQL database for the social board, and a RAG feature (what it's for is undecided). Keep the social schema private to this service so the move stays possible.

## Done when

- Tests with three accounts (connected, waiting, stranger) each see only what they should in the feed, in search and by direct link.
- Only the two students in a chat can open it.
- A photo whose hash is on the removal list is never visible.
- Directions on a post starts a route to the right building on both phones.
- No response contains an email address, and no log contains chat text.
