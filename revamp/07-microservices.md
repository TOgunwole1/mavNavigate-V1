# Microservices

Everything the app needs from a server goes through one API gateway to five small services. The developer chose microservices. The split into these five services, and every address except `POST /v1/route`, is **proposed** in the requirements and still open to change.

Related: `08-routes-service.md` (the one service already built), `09-database.md` (schemas and logins), `10-accounts-and-safety.md` (sessions and deletion).

## The picture

```mermaid
flowchart TD
  app[MavNavigate app] -->|HTTPS| gw[API gateway: Caddy or nginx]
  app --> ev[UTA events calendar]
  gw --> routes[Routes]
  gw --> pulse[MavPulse]
  gw --> accounts[Accounts]
  gw --> social[Social board]
  gw --> market[Marketplace]
  routes --> valhalla[Valhalla]
  pulse --> feeds[Public data feeds]
  pulse --> dbp[(mavpulse schema)]
  accounts --> mail[Email service]
  accounts --> dba[(accounts schema)]
  social --> dbs[(social schema)]
  accounts <-->|blocks, account deletion, removed images| social
  accounts <-->|blocks, account deletion, removed images| market
  market --> dbm[(marketplace schema)]
  market --> photos[Photo storage]
  social --> photos
```

- The **map has no service.** Its model and building table ship inside the app.
- The **events calendar** (events.uta.edu) is called straight from the app, as V1 does today. It isn't behind the gateway.
- **Routes** stores nothing. The other four each own one schema in one shared Postgres database on the developer's server.

## What each service does

| Service | Owns | Calls | Main job |
| --- | --- | --- | --- |
| Routes | nothing | Valhalla | Turns a start, an end and a way of travel into a route. **Already built.** |
| MavPulse | `mavpulse` schema | public data feeds | Stores and expires anonymous condition reports; collects weather, closures, library and shuttle feeds so the phone makes one request |
| Accounts | `accounts` schema | email service; Social and Marketplace over the private network | mavs.uta.edu login, sessions, terms acceptance, blocks, account deletion, the image removal list |
| Social board | `social` schema | Accounts; photo storage | Profiles, posts, feed, search, connections, private chats, reports |
| Marketplace | `marketplace` schema | Accounts; photo storage | Listings, search, filters, buyer and seller conversations, reports |

## Addresses

The requirements list these. Only `POST /v1/route` exists. Every service also has `GET /health`.

| Service | Addresses from the requirements |
| --- | --- |
| Routes | `POST /mavnav/route` (the built service answers `/v1/route`; the gateway rewrites) |
| MavPulse | `GET /mavnav/pulse/conditions`, `GET /mavnav/pulse/shuttles`, `POST /mavnav/pulse/reports` |
| Accounts | `POST /mavnav/account/login/code`, `POST /mavnav/account/login/verify`, `DELETE /mavnav/account`, `POST /mavnav/account/blocks` |
| Social board | `GET /mavnav/social/feed`, `POST /mavnav/social/posts`, `GET /mavnav/social/search`, `POST /mavnav/social/connections`, `POST /mavnav/social/chats` |
| Marketplace | `GET /mavnav/market/listings`, `POST /mavnav/market/listings`, `POST /mavnav/market/conversations` |

That list isn't enough to build the screens. The feature docs (`05`, `10`, `11`, `12`) list what each screen needs. **Decided Dec 18, 2026: every public address moves under `/mavnav/<service>/`**, the requirements' addresses included (as listed above; the requirements document itself still says `/v1/…`). Routes keeps `/v1/route` inside its service; the gateway maps `/mavnav/route` to it. Every new address gets the same prefix that names its service, so the gateway can route on a prefix and two services never claim the same path. For example `/mavnav/social/posts/{id}`, `/mavnav/market/listings/{id}/report`, `/mavnav/account/terms`. `GET /mavnav/social/search` would then be the social search, and marketplace search would be `GET /mavnav/market/listings?q=`.

## Shared conventions (proposed)

Keep every service consistent with the Routes service that already exists:

- **JSON in and out.** Errors look like `{"error": "snake_case_code", "message": "Plain sentence"}` with a fitting HTTP status. The app shows its own wording for each code; it never shows `message` to students.
- **`cache-control: no-store`** on anything personal.
- **Request size limits.** Routes refuses bodies over 4 KB. Photo uploads need a much larger limit, on the upload addresses only (see `13-photos.md`).
- **Paging** by the last item's time and ID, never by page number: `?before=<posted_at>,<id>`, 20 at a time.
- **Rate limits** per visitor address and, once signed in, per student. Campus Wi-Fi puts many students behind one address, so keep per-address limits generous (Routes uses 600 a minute).
- **Settings** in one file per service, including every number the developer hasn't approved.
- **Logging:** the error's name and code only. Never request bodies, coordinates, chat text, email addresses or login codes.
- **`GET /health`** answers `{"ok": true}` with 200, or `{"ok": false}` with 503 when its database or engine can't be reached.
- **Language (decided Dec 18, 2026): Spring Boot** for Accounts, Social and Marketplace, built in a separate IntelliJ project. **MavPulse in Node (TypeScript)**, so it runs `logic.js` and its tests unchanged. Routes stays in Node as built. Conventions for both are in `SERVICES_AGENT.md`, section 4.

## Sessions

From the requirements: Accounts issues a **signed, short-lived session**, and the other services **check the signature themselves**, so they don't call Accounts on every request.

**Proposal, to confirm:**

- After `POST /mavnav/account/login/verify` succeeds, Accounts returns a short-lived access token and a longer-lived refresh token. The app keeps both in the phone's secure storage (`expo-secure-store`), not AsyncStorage.
- The access token is a JWT signed with an asymmetric key (RS256 or ES256, which Spring Security's resource server supports). It carries the student ID, an expiry, and nothing personal: no email, no alias.
- Accounts holds the private key. Social and Marketplace hold only the public key, so neither can mint sessions.
- Every Social and Marketplace request checks the signature and expiry, and takes the student ID **only** from the token (rule 8). A missing or bad token gets 401.
- Refreshing goes through Accounts, which can refuse it if the account was deleted or the address no longer checks out (LR-9). That keeps sign-out and deletion effective within one access-token lifetime.
- Sign-out (LR-6) deletes both tokens from the phone and revokes the refresh token on Accounts.

The schema has no table for refresh tokens or sessions. If refresh tokens are revocable, Accounts needs one. See `09-database.md`.

## Calls between services

- They travel on a **private Docker network** and carry their own shared secret in a header.
- The gateway **never** passes these addresses on from the internet. Put them under a prefix such as `/internal/` that the gateway doesn't route at all, and have each service refuse `/internal/` requests without the secret.
- **Blocks:** Social and Marketplace ask Accounts who has blocked whom. Blocks change rarely, so a short cache (a minute or two) is fine. A block must take effect on the next screen the student opens (SM-N3).
- **Account deletion (LR-7, SM-9):** Accounts asks Social and Marketplace to delete every row and photo of that student, and **retries until each confirms**. Deletion must be safe to repeat. See `10-accounts-and-safety.md` for the gap this exposes.
- **Removed images (SM-7):** Social and Marketplace can't read `accounts.image_removal`, so before saving a photo they ask Accounts whether its hash is on the list. When someone sends the removal form, Accounts tells both services to take down every photo with that hash.
- **Aliases:** if the marketplace shows the same alias as the social board, it can't read `social.profile`. That's an open question. See `15-open-questions.md`.
- **MavPulse and Routes never call each other.** The app takes blocked crossings from MavPulse and puts them in its route request.

## The gateway

A web server, Caddy or nginx, that provides HTTPS and sends each address to its service. It is not the folder named `gateway` inside `mavnavigate-routing`; that folder is the Routes service.

- Only ports 80 and 443 are open to the internet. Each service listens on `127.0.0.1` or on the private Docker network only. Never publish a service port as `PORT:PORT`, because Docker can bypass the server's firewall.
- It must set `X-Forwarded-For`, which the services use for rate limits. Behind Cloudflare or another proxy, set the trusted proxy list so the real visitor's address comes through.
- It must not log request bodies. Default access logs record URLs only; keep any location or identifying data out of URLs (`GET` queries included).
- It answers 404 for anything it doesn't route.

A Caddy layout, extending the one in `handoff/coding-agent/mavnavigate-routing/DEPLOY_VALHALLA.md`:

```caddyfile
api.example.com {
    handle /mavnav/route      { rewrite * /v1/route
                                reverse_proxy 127.0.0.1:8090 }
    handle /mavnav/pulse/*    { reverse_proxy 127.0.0.1:8081 }
    @account path /mavnav/account /mavnav/account/*
    handle @account           { reverse_proxy 127.0.0.1:8082 }
    handle /mavnav/social/*   { reverse_proxy 127.0.0.1:8083 }
    handle /mavnav/market/*   { reverse_proxy 127.0.0.1:8084 }
    handle /health/routes     { rewrite * /health
                                reverse_proxy 127.0.0.1:8090 }
    handle                    { respond 404 }
}
```

The ports are examples. The app reads the address from one setting, `EXPO_PUBLIC_API_URL`, which isn't a secret.

## Where it runs

- **The developer's server:** the gateway, the five services and Valhalla, each in its own Docker container, restarted automatically and surviving a reboot.
- **Postgres and photo files** run on the same server (decided Dec 18, 2026: no Supabase): Postgres in its own container with no public port, photos on a Docker volume served only through Social and Marketplace. Each service signs in with its own database login that reaches only its own schema. Nightly backups, copied off the server, are the developer's job.
- Secrets (database passwords, the session signing key, the shared internal secret, the email provider key) live in each service's environment on the server, never in Git and never in the app.

**Limits** are the server's own memory and disk. Valhalla needs an estimated 4 GB of memory; check the total before deploying everything.

## When something is down

Every screen must handle its service being unreachable (rule 10, NFR-14).

| Down | What still works | What the app shows |
| --- | --- | --- |
| Routes or Valhalla | Everything else | "We can't draw this route right now" with Apple Maps / Google Maps (screen `NoRoute`) |
| MavPulse | Everything else; routes without live crossing data | The Right now line says it can't reach live conditions. Never "all quiet" without fresh data |
| Accounts | Map, routes, events, MavPulse. Existing sessions keep working until they expire | New sign-ins fail with a retry |
| Social or Marketplace | Everything else | `Offline` shared screen with Try again |
| Postgres | Map, routes, events | As above for each service |
| Gateway | Map, building search, events | Each service screen shows its offline state |

## Suggested repo layout (superseded)

The services now live in a separate project in IntelliJ (decided Dec 18, 2026). The layout below was the earlier proposal for this repo:

```
services/
  routes/        copy of handoff/coding-agent/mavnavigate-routing, unchanged
  mavpulse/
  accounts/
  social/
  marketplace/
  shared/        session checking, error format, rate limiting, internal-call client
  docker-compose.yml
  database/
    schema.sql   copy of handoff/coding-agent/mavnavigate-schema.sql
    roles.sql    per-service logins (see 09-database.md)
```

Keep `shared/` small. If it grows into business logic, the services are no longer independent.

## Done when

- Each service answers `GET /health` through the gateway over HTTPS.
- Requests to `/internal/` from the internet get 404.
- Service ports can't be reached from outside the server.
- No service log contains a location, an email address, a login code or chat text.
- Stopping each service in turn leaves every other feature working.
- A Social or Marketplace request without a valid session gets 401 (NFR-15).
- The server comes back by itself after a reboot.
