# Student login, accounts and safety rules

A new feature and a new service (Accounts). Step 5 of the build order (Dec 25). Requirements LR-1 to LR-9 and the Safety rules SM-1 to SM-13.

Login is **only** for the social board and the marketplace (rule 2, LR-1). The map, directions, events and MavPulse never ask for it.

## Screens

| File | Screen |
| --- | --- |
| `SignIn` | Signed out (shared by Social and Market) |
| `Email` | Sign in with your UTA student email |
| `Code` | Enter the 6-digit code |
| `Terms` | Before you join |
| `Alias` | Choose an alias |
| `Account` | Account: alias, email (shown to the student themself only), blocked students, report a private image, contact, terms, sign out, delete |
| `Blocked` | Blocked students, with Unblock |
| `Private` | Remove a private image |
| `Delete` | Delete account |
| `Block` | Report or block (shared) |

Flows: `login-sign-in-from-the-tab-bar-*`, `login-your-account-from-my-profile-*`, `shared-report-or-block-*`.

## Login (LR-2 to LR-9)

| ID | Rule |
| --- | --- |
| LR-2 | Opening the social board or marketplace asks to sign in |
| LR-3 | Only `@mavs.uta.edu` addresses. Error under the field: "This needs an address that ends in @mavs.uta.edu." |
| LR-4 | A 6-digit code sent by email proves the address before the account is active |
| LR-5 | If sign-in fails or is canceled, return to the map with a clear message |
| LR-6 | Sign out cleanly, removing account data from the phone |
| LR-7 | Delete the account, listings and posts (see below) |
| LR-8 | Stay signed in between visits until signing out or the session expires |
| LR-9 | Recheck each account's mavs.uta.edu address at set intervals |

**Codes:**

- Store **only a hash** of the code (`accounts.login_code.code_hash`). It expires after **10 minutes**, works **once**, and allows **5 tries**. Error: "That code isn't right. You have 4 tries left." These numbers aren't approved yet; keep them in the settings file.
- The schema has no column for counting tries. See `09-database.md`.
- Limit how many codes one address can request, and how many one visitor address can request.
- Lowercase the email before storing or comparing.
- Never log codes or email addresses.

**Email:** the developer chooses the provider while building the Accounts service (decided Dec 18, 2026); put sending behind an interface.

**Sessions:** see `07-microservices.md`. Accounts signs short-lived sessions; Social and Marketplace check them themselves. The app keeps them in secure storage.

**LR-9, rechecking the address (decided Dec 18, 2026): once a semester, about every 3 months.** When `verified_at` is older than 90 days (a setting), Accounts refuses the refresh with `recheck_needed`; the app shows the email code screen for the same address, and a correct code updates `verified_at`. Nothing is deleted on a failed recheck.

**Graduates:** should they keep access until their address stops working? Open question.

## Alias

The `Alias` screen is part of the login flow, so the alias is chosen right after the first sign-in.

- Works like a GitHub username: **3 to 30 letters, numbers and single hyphens**, unique whatever the capitals. "Available" shows as the student types. Taken: "Someone already uses that alias. Try another."
- **Never ask for a real name, and never suggest one from the email address.**
- **Accounts owns the alias** (decided Dec 18, 2026): `accounts.student.alias`. The social board and marketplace show the same one. They don't read the accounts schema; they ask Accounts for aliases through an internal call, and Social keeps a copy for alias search. See `SERVICES_AGENT.md`, section 6.2.

## Terms (SM-1)

Students accept the terms before their first post, listing or message (`accounts.student.terms_accepted_at`). The `Terms` screen summarizes: be decent, sell only what's allowed, students keep it clean (items hide automatically after reports), chats are private but not end-to-end encrypted.

**Decided Dec 18, 2026:** the full terms of use are written after this build is fully developed, before testers review it. **Build the acceptance step and the check now**, with the summary screen and a placeholder link for the full terms. Google requires accepted terms before publishing, so the mechanism can't wait. **No contact address for now** (decided Dec 18, 2026); SM-8 is a Must, so it's needed before store submission.

## Safety rules

There's **no manual review** (decided Dec 17, 2026): a solo project can't moderate by hand, so every rule runs automatically. Apple requires a content filter, reporting, blocking and published contact details; Google requires accepted terms, reporting, blocking and account deletion in the app and on a web page. **These rules must be in place before submitting to either store.**

| ID | Rule | Priority |
| --- | --- | --- |
| SM-1 | Accept the terms before the first listing, post or message | Must |
| SM-2 | Refuse text with blocked words before publishing. **No list for now** (decided Dec 18, 2026): the check is built with an empty list from settings | Must |
| SM-3 | Refuse photos an automatic check marks as sexual or violent, before publishing. See `13-photos.md` | Must |
| SM-4 | Report a listing, post, comment, profile or message, and hide it from the reporter at once | Must |
| SM-5 | Hide an item from everyone after **3 different students** report it; delete it 30 days later. A marketplace or chat message needs only **1** report, since only one other student can read it | Must |
| SM-6 | Block another student: hides each from the other and stops messages | Must |
| SM-7 | A removal form, in the app and on a web page, for intimate images shared without consent. Sending it takes the image and exact copies down **at once** | Must |
| SM-8 | Show a way to contact the developer | Must |
| SM-9 | Delete the account in the app or from a web page, deleting everything published | Must |
| SM-10 | Never tell a student who reported them | Must |
| SM-11 | Tell a student automatically when their item is hidden | Must |
| SM-12 | Pause posting after 3 hidden items | **Should Not**: decided against |
| SM-13 | At most **10 reports a day** per student | Must |

Non-functional: a reported item disappears for the reporter on the next screen they open (SM-N1); several reports from one student count as one (SM-N2); a block takes effect on the next screen opened (SM-N3).

Where the data lives:

| Data | Service |
| --- | --- |
| Accepted terms, blocks, removed images | Accounts, because they apply to both features |
| Reports about listings and marketplace messages | Marketplace |
| Reports about posts, comments, profiles and chat messages | Social board |

Notes:

- **SM-11** has no notification system in this release (notifications are out). The designs show it in place: a hidden listing reads "Reported by students · Hidden" in My listings. Do the same for posts, and ask the developer whether that's enough.
- **SM-13** counts per service unless the developer wants one count across both.
- **What automatic rules can't do:** three students can hide something harmless and nobody restores it; harmful items stay up until three students report them. The contact address still reaches a person, who can remove anything directly in the database. The requirements accept this.
- **The Take It Down Act** may apply: covered platforms must remove intimate images shared without consent within 48 hours of a valid request. SM-7 removes them at once.

## Blocks (SM-6)

- `POST /mavnav/account/blocks` on Accounts. The `Blocked` screen lists them with Unblock.
- Social and Marketplace ask Accounts who has blocked whom (internal call, see `07-microservices.md`). A block hides each student's posts, listings, profile and messages from the other, and stops new messages.

## Image removal (SM-7)

- The form (`Private`) asks where the image is, how to reach the requester, and a confirmation. The same form is on a web page with no account needed.
- On sending: Accounts stores the file hash and contact in `accounts.image_removal`, and tells Social and Marketplace to remove every photo with that hash at once.
- Social and Marketplace check each new upload's hash against the list (internal call) and refuse matches.
- The contact detail is personal data; keep it only as long as needed and never return it.
- "Exact copies" means the same file hash. A resized or re-encoded copy has a different hash and won't match. Tell the developer this limit.

## Account deletion (LR-7, SM-9)

- In the app (`Delete`) and from a web page. The web page needs a way to prove who's asking: send a code to the address, as at sign-in.
- Accounts has no foreign keys into the other services, so it asks Social and Marketplace to delete that student's rows and photos, and **retries until each confirms**. Then it deletes its own rows.
- Make the deletion calls safe to repeat.
- The schema has nothing that records a deletion in progress. See `09-database.md`.
- What gets deleted: profile and alias, posts and listings, connections and chats. "The map and live conditions keep working without an account."

## The service

Owns the `accounts` schema (`student`, `login_code`, `block`, `image_removal`).

| Address | Does |
| --- | --- |
| `POST /mavnav/account/login/code` | Validates the domain, rate-limits, sends a code |
| `POST /mavnav/account/login/verify` | Checks the code, creates or activates the student, returns a session |
| `DELETE /mavnav/account` | Starts deletion for the signed-in student |
| `POST /mavnav/account/blocks` | Block a student |
| proposed: list and remove blocks, accept terms, refresh and sign out, send the image removal form, web deletion | Needed by the screens; agree the paths with the developer |
| internal: blocks lookup, image hash check | For Social and Marketplace only |

## Done when

- A gmail.com address is refused.
- An expired or reused code is refused, and a sixth wrong try is refused.
- Deleting an account leaves no rows behind in any schema, and no photos in storage.
- A blocked student's posts, listings and messages disappear on the next screen.
- No response contains another student's email address.
