-- Approved by the developer on Dec 18, 2026. Takes the schema from 22 to 26 tables.

-- Accounts --------------------------------------------------------------
alter table accounts.login_code
  add column attempts int not null default 0 check (attempts between 0 and 5);

-- The alias moves here from social.profile, so both features share one alias.
alter table accounts.student
  add column alias text
  check (length(alias) between 3 and 30 and alias ~ '^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$');
create unique index on accounts.student (lower(alias));        -- empty until the student picks one

create table accounts.refresh_token (                         -- only a hash of each token is stored
  token_hash text primary key,
  student_id int not null references accounts.student on delete cascade,
  issued_at  timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index on accounts.refresh_token (student_id);

create table accounts.pending_deletion (                      -- no foreign key: it outlives the student row
  student_id          int primary key,
  requested_at        timestamptz not null default now(),
  social_done_at      timestamptz,
  marketplace_done_at timestamptz
);

-- Social ----------------------------------------------------------------
-- display_name stays as a copy that Accounts keeps in step, so alias search (SO-10) works.
-- Accounts enforces uniqueness now; drop the copy's unique index so a rename can't collide mid-sync.
drop index social.profile_lower_idx;                           -- check the generated name with \d social.profile

-- Comments and likes are in this build (SO-12, SO-13).
alter table social.comment
  add column parent_comment_id bigint references social.comment on delete cascade;   -- a reply to a comment
create index on social.comment (parent_comment_id);
create table social.comment_like (
  comment_id bigint not null references social.comment on delete cascade,
  student_id int not null,
  primary key (comment_id, student_id)
);

-- MavPulse --------------------------------------------------------------
create table mavpulse.event_view (                            -- Most Viewed (EV-8)
  event_id bigint primary key,                                -- the events.uta.edu event ID
  views    bigint not null default 0
);
