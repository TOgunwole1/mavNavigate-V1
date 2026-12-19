# Marketplace

A new feature and a new service. Step 7 of the build order (Dec 27-28). Requirements MK-1 to MK-9 (MK-10 to MK-14 are not in this build). Only verified students (MK-1); signed out, the Market tab shows `SignIn` ("Buy and sell with UTA students").

Students buy and sell used items with each other. **Buyer and seller arrange payment and handover themselves.** No payments, shipping, refunds, auctions, business stores or ratings.

**UTA has given permission for the marketplace** (Dec 18, 2026). UTA otherwise restricts solicitation and sales on campus, so keep that permission on record.

## Screens

| File | Screen |
| --- | --- |
| `Market` | Marketplace: categories, item grid, Sell |
| `Rules` | Before you sell: the prohibited items, shown once |
| `SellA` | New listing, empty |
| `SellB` | New listing, filled in |
| `Mine` | Your listing is up / My listings with statuses |
| `Manage` | Manage a listing: Mark as sold, Edit, Renew, Remove |
| `Items` | Find an item: search and filters |
| `Listing` | A listing: photos, price, details, seller alias, Message seller |
| `Seller` | Message the seller |
| `NoMatch`, `Refused`, `Block`, `Closed`, `Empty` | Shared screens |

Flows: `marketplace-sell-something-from-the-tab-bar-to-your-listing-*`, `marketplace-buy-something-*`.

## Requirements

| ID | What to build |
| --- | --- |
| MK-2 | A listing with a title, description, price, category, condition and **1 to 4 photos**. If a photo or the text is refused, say which and keep the draft |
| MK-3 | Show the prohibited items before a student's **first** listing (`Rules`, "I understand") |
| MK-4 | Newest first, **20 at a time**, paged by the last listing's time and ID |
| MK-5 | Search titles and descriptions, with the same match-first search as the social board (`09-database.md`) |
| MK-6 | Filter by category, price range and condition. "No items match …" with Clear filters |
| MK-7 | Buyer and seller message each other in the app. Show **aliases**, never an email address or real name |
| MK-8 | Only the seller can edit or remove a listing |
| MK-9 | Marking sold takes it out of search and stops new messages ("This item is sold, so you can't send new messages.") |

Categories and conditions in the designs: Textbooks, Furniture, Electronics, Clothing, Bikes; New, Like new, Good, Fair. The schema stores both as free text. Confirm the final lists with the developer and check them in the service.

**Marketplace filters are the first thing to cut** if time runs short.

## Prohibited items (MK-3)

A first list, to check against UTA policy. The developer supplies the final wording.

- Weapons, ammunition and fireworks
- Alcohol, tobacco, vapes, illegal drugs and prescription medicine
- MavID cards and any other ID, parking permits, and accounts or passwords
- Finished assignments, exams and answer keys
- Stolen or counterfeit goods, and live animals

## Photos

Reuse the photo upload and check from step 6 (`13-photos.md`). **Delete listing photos 30 days after a sale.**

**Photos publish unchecked for now** (decided Dec 18, 2026; option B in `13-photos.md`), so listings publish normally.

## Messages

- One conversation per buyer and listing (`marketplace.conversation`).
- Messages stay inside the app. The message list is the shared one, with the item's name and photo added.
- **One report hides a message**, since only one other student can read it.
- A block hides each student's listings from the other and stops messages between them (SM-6).
- Never log message text.

## Statuses

`available`, `sold`, `hidden`, `expired`. A listing is hidden from everyone after **3 different students** report it, and deleted 30 days later, with no manual review. Listing report reasons: prohibited item, scam or fake, offensive, something else.

The designs show **"60 days left"** and **Renew** on `Manage` and `Mine`. Expiry after 60 days unless renewed is MK-11, a Should that's **not in this build**. Ask the developer whether to build it or remove those parts of the screens.

## Aliases

The seller and buyer show by alias. **Accounts owns the alias** (decided Dec 18, 2026); this service gets aliases from Accounts through an internal call and never reads the accounts schema.

## The service

Owns the `marketplace` schema (`listing`, `listing_photo`, `listing_report`, `conversation`, `message`).

| Address | Does |
| --- | --- |
| `GET /mavnav/market/listings` | Newest first, 20 at a time; `q` for search; category, price range and condition filters |
| `POST /mavnav/market/listings` | Publish (text check, photo checks) |
| `POST /mavnav/market/conversations` | Start a conversation about a listing |
| proposed: get, edit, remove, mark sold; my listings; conversation list, messages and send; report listing and message | Needed by the screens; agree the paths |
| internal: delete everything of a student; remove photos by hash | For Accounts only |

- **Daily cleanup:** delete photos 30 days after a sale, delete hidden listings 30 days after hiding.
- Storage is the tightest limit: 1 GB holds about 1,100 listings with 4 photos each, shared with posts.
- A page of listings or results appears within 2 seconds (MK-N1). No response contains an email address (MK-N3). Only the seller can change a listing (MK-N4).

## Open

- Should graduates keep access until their address stops working?
- Should sellers share their campus area so buyers can filter by it (MK-14, not in this build)?

## Done when

- Two accounts can list, find and message about an item.
- Another account can't change the listing.
- A photo whose hash is on the removal list is never visible.
- A sold item accepts no messages.
- No response contains an email address.
