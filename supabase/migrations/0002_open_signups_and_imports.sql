-- Anyone can sign up (email confirmed on signup, settings row created) and statement
-- imports are tagged with an import_id so a whole upload can be undone.
create or replace function public.ledger_before_signup() returns trigger language plpgsql security definer set search_path = '' as $$
begin new.email_confirmed_at := coalesce(new.email_confirmed_at, now()); return new; end $$;

create or replace function public.ledger_after_signup() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.settings (user_id) values (new.id) on conflict do nothing; return new; end $$;

alter table public.transactions add column if not exists import_id uuid;
alter table public.transactions drop constraint if exists transactions_note_check;
alter table public.transactions add constraint transactions_note_check check (note is null or char_length(note) <= 200);
create index if not exists transactions_import_idx on public.transactions (user_id, import_id) where import_id is not null;
