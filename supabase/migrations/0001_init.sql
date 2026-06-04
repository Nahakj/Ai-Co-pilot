-- AI Co-pilot — initial schema
-- Lists (folders + subsections) and tasks, scoped per user with RLS.

-- ---------------------------------------------------------------------------
-- lists: a folder, or a subsection of one (parent_id set).
-- ---------------------------------------------------------------------------
create table if not exists public.lists (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  parent_id   uuid references public.lists (id) on delete cascade,
  color       text not null default '#6C8CFF',
  position    int  not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists lists_user_idx   on public.lists (user_id);
create index if not exists lists_parent_idx on public.lists (parent_id);

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------
create table if not exists public.tasks (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  list_id            uuid references public.lists (id) on delete set null,
  title              text not null,
  notes              text,
  due_date           date,
  priority           text not null default 'medium'
                       check (priority in ('low', 'medium', 'high')),
  completed          boolean not null default false,
  calendar_event_id  text,
  created_at         timestamptz not null default now()
);

create index if not exists tasks_user_idx on public.tasks (user_id);
create index if not exists tasks_list_idx on public.tasks (list_id);
create index if not exists tasks_due_idx  on public.tasks (due_date);

-- ---------------------------------------------------------------------------
-- Row Level Security: a user can only ever see/touch their own rows.
-- ---------------------------------------------------------------------------
alter table public.lists enable row level security;
alter table public.tasks enable row level security;

create policy "own lists" on public.lists
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own tasks" on public.tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Seed default lists for every new user (Family / Personal / Work + Work subs)
-- ---------------------------------------------------------------------------
create or replace function public.seed_default_lists()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  work_id uuid;
begin
  insert into public.lists (user_id, name, color, position)
    values (new.id, 'Family',   '#46D39A', 0);
  insert into public.lists (user_id, name, color, position)
    values (new.id, 'Personal', '#6C8CFF', 1);

  insert into public.lists (user_id, name, color, position)
    values (new.id, 'Work', '#FF5C7C', 2)
    returning id into work_id;

  -- Three Work subsections to start.
  insert into public.lists (user_id, name, parent_id, color, position)
    values
      (new.id, 'Deliverables', work_id, '#FF5C7C', 0),
      (new.id, 'Meetings',     work_id, '#FF5C7C', 1),
      (new.id, 'Admin',        work_id, '#FF5C7C', 2);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.seed_default_lists();
