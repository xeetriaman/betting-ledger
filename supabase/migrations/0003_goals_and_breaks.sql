-- Goals and breaks. Null means "not set". A break lasts until the start of break_until (Sydney date).
alter table public.settings
  add column if not exists monthly_loss_cap numeric(10,2) check (monthly_loss_cap > 0),
  add column if not exists streak_goal integer check (streak_goal between 1 and 365),
  add column if not exists break_until date;
