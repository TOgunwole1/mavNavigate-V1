-- Proposed, not yet approved. Ask the developer before adding.

-- Closures need a kind (MavPulse's kinds), which condition_report has no column for.
alter table mavpulse.condition_report
  add column kind text check (kind in ('road-closed','lane-closed','flooding','accident','construction','event'));

-- One set of status values per place type, from MavPulse:
-- crossing blocked|clear, closure closed|open, parking_lot full|space, study_spot busy|open.
alter table mavpulse.condition_report
  add constraint condition_report_status check (status in ('blocked','clear','closed','open','full','space','busy'));

-- Comments have no length limit; posts and chat messages stop at 1,000 characters.
alter table social.comment
  add constraint comment_body_length check (length(body) between 1 and 1000);
