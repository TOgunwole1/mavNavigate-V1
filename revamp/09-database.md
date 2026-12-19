# Database

One Postgres database on the developer's server, with one schema per service. The script is `handoff/coding-agent/mavnavigate-schema.sql`: **22 tables in 4 schemas**. It was built and tested in Postgres with made-up data. Copy it into the repo next to the services (see `07-microservices.md`).

All services share one database. The cost: a database outage affects all four services that use it, though not the map or routes.

## Tables

| Schema (service) | Tables |
| --- | --- |
| `mavpulse` (2) | `place`, `condition_report` |
| `accounts` (4) | `student`, `login_code`, `block`, `image_removal` |
| `marketplace` (5) | `listing`, `listing_photo`, `listing_report`, `conversation`, `message` |
| `social` (11) | `profile`, `profile_report`, `post`, `post_photo`, `reaction`, `post_report`, `comment`, `comment_report`, `connection`, `chat`, `chat_message` |

Rules built into the script that the services rely on:

- **Student IDs outside `accounts` are plain integers with no foreign key.** Each service takes the ID from the session (rule 8), because Postgres can't check it.
- `accounts.student.email` must end in `@mavs.uta.edu` and be lowercase. It is unique, but the key is `student_id`.
- `accounts.login_code.student_id` may be empty, because the first code is sent before the account exists. Only a **hash** of the code is stored.
- `mavpulse.condition_report.reported_by` is a hidden code from the phone. The service never returns it. "Confirmed" (MP-3) is worked out from the reports, not stored.
- Report tables (`listing_report`, `post_report`, `comment_report`, `profile_report`) use the item and reporter together as the key, so several reports from one student count once (SM-N2).
- `marketplace.message.reported_at` and `social.chat_message.reported_at` replace a report table: one report hides a message, because only one other student can read it.
- `status_at` records when a status last changed, for the 30-day deletion after hiding and the 30-day photo cleanup after a sale.
- `social.profile.display_name` is an alias: 3 to 30 letters, numbers and single hyphens (`^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$`), unique whatever the capitals (`unique index on lower(display_name)`).
- `social.connection` has one row per pair whoever asked first (`unique index on least(...), greatest(...)`); `student_id` is the one who asked. Status is `waiting` or `accepted`.
- `social.chat` has one row per pair, the same way. The service checks the two are connected.
- `social.post.building_name` is a building name from the map file in the app, so it has no foreign key. The service refuses names that aren't in that file (see `11-social-board.md`).
- `search_text` columns are generated `tsvector`s with GIN indexes. `file_hash` columns are indexed so every copy of a removed image can be found.

## Search: match first, then sort

In a test with 500,000 posts, scanning by date first took up to 225 ms for an uncommon word. Finding matches first took under 1 ms:

```sql
with hit as materialized (
  select post_id, posted_at from social.post
  where search_text @@ plainto_tsquery('english', $1) and status = 'visible'
)
select post_id from hit order by posted_at desc limit 20;
```

Put the visibility and block rules **inside** `hit`. The marketplace uses the same pattern on `marketplace.listing`.

## Setting it up on the server (Step 1)

Postgres runs on the developer's server, next to Valhalla, in Docker (decided Dec 18, 2026; **not Supabase**). The full setup (container, no public port, roles, backups) is in `SERVICES_AGENT.md`, section 7. In short:

1. A `postgres:17` container on the private Docker network, data on a named volume, **no published port** (or `127.0.0.1` only, reached over SSH).
2. Run the schema script, then `data/schema-changes-2026-12-18.sql`.
3. One login per service, each reaching only its own schema (rule 6):

```sql
-- One role per service. Passwords live only in each service's environment.
create role mavpulse_svc login password '...';
create role accounts_svc login password '...';
create role marketplace_svc login password '...';
create role social_svc login password '...';
revoke all on schema mavpulse, accounts, marketplace, social from public;
grant usage on schema mavpulse to mavpulse_svc;
grant select, insert, update, delete on all tables in schema mavpulse to mavpulse_svc;
grant usage, select on all sequences in schema mavpulse to mavpulse_svc;
-- repeat for accounts, marketplace and social with their own role
```

4. Check that each role really can't read another schema: connect as `social_svc` and select from `accounts.student`; it must fail.
5. Nightly `pg_dump -Fc`, kept 7 days, copied off the server. Test a restore once.

## Approved changes (Dec 18, 2026)

`revamp/data/schema-changes-2026-12-18.sql`, tested on Postgres 17 on top of the original script. It brings the schema to **26 tables**:

- `accounts.login_code.attempts` (5 tries)
- `accounts.student.alias`, unique ignoring case: **Accounts now owns the alias.** `social.profile.display_name` stays as a copy Accounts keeps in step for alias search; its unique index is dropped
- `accounts.refresh_token` (revocable sessions)
- `accounts.pending_deletion` (retry deletion until every service confirms)
- `social.comment.parent_comment_id` and `social.comment_like` (comments and likes are in this build)
- `mavpulse.event_view` (Most Viewed)

`revamp/data/schema-proposed.sql`, also tested, is **not approved yet**: a closure `kind` column, allowed status values per place type, and a 1,000-character limit on comments.

The requirements document's diagrams still show 22 tables.

## Known gaps in the schema (before the changes)

Kept for the record; the approved changes above close most of them.

| Need | Requirement | Gap |
| --- | --- | --- |
| Count wrong code tries (5 allowed) | Step 5 of the brief | `accounts.login_code` has no attempts column |
| Revocable sessions | LR-6, LR-8, LR-9 | No table for refresh tokens, if sessions use them |
| Retry account deletion until each service confirms | LR-7, SM-9 | Nothing records a deletion in progress. If `accounts.student` is deleted first, retries have nothing to work from. A small "pending deletion" table, or deleting the student row last, fixes it |
| Recheck each address at set intervals | LR-9 | `verified_at` exists; nothing says how a recheck is done |
| Show the same alias in the marketplace | MK-7 | The alias is in `social.profile`, which the marketplace can't read. Open question |
| Threaded comment replies, likes on comments | SO-12, SO-13 | Only if comments are in this build: a parent comment column in `social.comment`, and a small table for comment likes |
| Study spot hours, marked official or posted | MP-19 | No column or table for hours |
| Allowed values for a report's status | MP-1, MP-2 | `condition_report.status` is free text. Agree the values per place type (for example `blocked`/`clear`, `closed`/`open`) and check them in the service, or add a check |
| Food deals | EV-6 | No table. Grubs has no source yet |
| Departments and campus area per building | FR-12, FR-25 | Not a database gap: these go in the app's building data. See `03-map.md` |

## Space and cleanup

- **Database:** limited only by the server's disk. The 500,000 test posts took 388 MB. Run the daily cleanup jobs: delete hidden items 30 days after hiding (SM-5), expired MavPulse reports, used and expired login codes.
- **Photos:** files on the server's disk, shared by posts and listings. At 200 KB per photo plus a small thumbnail, **Capped at 10 GB** (decided Dec 18, 2026), about 45,000 photos. Delete listing photos 30 days after a sale, and a post's photos when it's deleted. See `13-photos.md`.
- **Backups:** nightly database dump plus the photo folder, copied off the server.

## Version 2

The social board is planned to move to a NoSQL database. It can do that alone, because no other service reads its schema. Don't let any other service depend on `social` tables.
