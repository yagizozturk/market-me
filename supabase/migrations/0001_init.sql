-- Growth Cockpit initial schema.
-- Every table has RLS enabled. Users can only read and modify their own data,
-- either directly (user_id = auth.uid()) or through the project they own.

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  is_premium boolean not null default false,
  ai_reports_used int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Users can read their own profile. There is intentionally NO update/insert/delete
-- policy: is_premium is changed manually by the owner (SQL editor / service role),
-- and ai_reports_used only through the security definer function below.
create policy "profiles: read own" on public.profiles
  for select using (id = auth.uid());

-- Create a profile row for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Increments the caller's AI report counter. Users can only ever increase it,
-- so a free trial cannot be "reset" from the client.
create or replace function public.increment_ai_reports_used()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set ai_reports_used = ai_reports_used + 1 where id = auth.uid();
$$;

revoke all on function public.increment_ai_reports_used() from public, anon;
grant execute on function public.increment_ai_reports_used() to authenticated;

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  url text,
  description text,
  target_audience text,
  business_model text not null default 'freemium'
    check (business_model in ('free', 'freemium', 'subscription', 'one-time', 'ads', 'ecommerce')),
  stage text not null default 'launched'
    check (stage in ('pre-launch', 'launched', 'early', 'growing', 'scaling')),
  primary_goal text not null default 'signups'
    check (primary_goal in ('signups', 'activation', 'retention', 'first-revenue', 'revenue')),
  monthly_budget text,
  weekly_hours int,
  focus_metric text not null default 'activeUsers',
  activation_label text not null default 'activation',
  core_action_label text not null default 'core action',
  activation_event text,
  core_action_event text,
  has_search_console boolean not null default false,
  uses_semrush boolean not null default false,
  competitors text[] not null default '{}'
    check (coalesce(array_length(competitors, 1), 0) <= 3),
  created_at timestamptz not null default now()
);

create index projects_user_id_idx on public.projects (user_id);

alter table public.projects enable row level security;

create policy "projects: select own" on public.projects
  for select using (user_id = auth.uid());
create policy "projects: insert own" on public.projects
  for insert with check (user_id = auth.uid());
create policy "projects: update own" on public.projects
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "projects: delete own" on public.projects
  for delete using (user_id = auth.uid());

-- Helper used by child-table policies.
create or replace function public.owns_project(p_project_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p where p.id = p_project_id and p.user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- metric_values
-- ---------------------------------------------------------------------------
create table public.metric_values (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  period text not null check (period in ('day', 'week', 'month')),
  -- day: the day itself; week: Monday of the week; month: 1st of the month
  date date not null,
  key text not null,
  competitor text,
  value numeric,
  list_value jsonb,
  updated_at timestamptz not null default now()
);

create unique index metric_values_unique_idx
  on public.metric_values (project_id, period, date, key, (coalesce(competitor, '')));
create index metric_values_project_period_date_idx
  on public.metric_values (project_id, period, date);

alter table public.metric_values enable row level security;

create policy "metric_values: all via project" on public.metric_values
  for all using (public.owns_project(project_id)) with check (public.owns_project(project_id));

-- Upserts (or deletes, when both value and list_value are null) a batch of metric values.
-- p_values: [{ "key": "...", "competitor": null | "...", "value": 1.2 | null, "list_value": [...] | null }]
-- Runs as the caller, so RLS still applies.
create or replace function public.upsert_metric_values(
  p_project_id uuid,
  p_period text,
  p_date date,
  p_values jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v jsonb;
  v_competitor text;
  v_value numeric;
  v_list jsonb;
begin
  for v in select * from jsonb_array_elements(p_values) loop
    v_competitor := nullif(v ->> 'competitor', '');
    v_value := (v ->> 'value')::numeric;
    v_list := case when jsonb_typeof(v -> 'list_value') = 'array' then v -> 'list_value' else null end;

    if v_value is null and v_list is null then
      delete from public.metric_values m
      where m.project_id = p_project_id
        and m.period = p_period
        and m.date = p_date
        and m.key = v ->> 'key'
        and coalesce(m.competitor, '') = coalesce(v_competitor, '');
    else
      insert into public.metric_values (project_id, period, date, key, competitor, value, list_value, updated_at)
      values (p_project_id, p_period, p_date, v ->> 'key', v_competitor, v_value, v_list, now())
      on conflict (project_id, period, date, key, (coalesce(competitor, '')))
      do update set value = excluded.value, list_value = excluded.list_value, updated_at = now();
    end if;
  end loop;
end;
$$;

grant execute on function public.upsert_metric_values(uuid, text, date, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- notes
-- ---------------------------------------------------------------------------
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  date date not null,
  text text not null default '',
  actions jsonb not null default '[]', -- [{ "channel": "...", "description": "..." }]
  unique (project_id, date)
);

alter table public.notes enable row level security;

create policy "notes: all via project" on public.notes
  for all using (public.owns_project(project_id)) with check (public.owns_project(project_id));

-- ---------------------------------------------------------------------------
-- ai_reports
-- ---------------------------------------------------------------------------
create table public.ai_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  status text not null default 'running' check (status in ('running', 'done', 'failed')),
  period_end date not null,
  output jsonb,
  action_status jsonb not null default '{}',
  model text,
  input_tokens int,
  output_tokens int,
  error text,
  created_at timestamptz not null default now()
);

create index ai_reports_project_idx on public.ai_reports (project_id, created_at desc);

alter table public.ai_reports enable row level security;

create policy "ai_reports: all via project" on public.ai_reports
  for all using (public.owns_project(project_id)) with check (public.owns_project(project_id));
