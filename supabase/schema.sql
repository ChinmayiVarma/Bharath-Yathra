-- Bharath Yathra Supabase schema
-- Run in Supabase SQL Editor for a new project

create table if not exists public.profiles (
  id uuid primary key,
  full_name text,
  email text,
  total_xp integer default 0,
  is_identity_verified boolean default false,
  jurisdiction_state text,
  created_at timestamptz default now()
);

create table if not exists public.roles (
  id integer generated always as identity primary key,
  role_name text unique not null
);

create table if not exists public.user_roles (
  user_id uuid references public.profiles(id) on delete cascade,
  role_id integer references public.roles(id) on delete cascade,
  primary key (user_id, role_id)
);

create table if not exists public.destinations (
  id integer generated always as identity primary key,
  name text not null,
  state text,
  district text,
  category text,
  terrain text,
  description text,
  history text,
  latitude numeric,
  longitude numeric,
  nearest_transit text,
  image_url text,
  status text default 'approved',
  created_at timestamptz default now()
);

create table if not exists public.destination_submissions (
  id integer generated always as identity primary key,
  submitted_by uuid references public.profiles(id),
  title text,
  name text,
  state text,
  district text,
  category text,
  terrain text,
  description text,
  history text,
  latitude numeric,
  longitude numeric,
  image_url text,
  status text default 'pending',
  created_at timestamptz default now()
);

create table if not exists public.reviews (
  id integer generated always as identity primary key,
  user_id uuid references public.profiles(id),
  destination_id integer references public.destinations(id),
  rating integer check (rating between 1 and 5),
  review_text text,
  visited_date date,
  status text default 'pending',
  created_at timestamptz default now()
);

create table if not exists public.safety_alerts (
  id integer generated always as identity primary key,
  destination_id integer references public.destinations(id),
  severity text,
  title text,
  description text,
  source text,
  status text default 'active',
  created_at timestamptz default now()
);

create table if not exists public.moderation_events (
  id integer generated always as identity primary key,
  submission_id integer references public.destination_submissions(id),
  moderator_id uuid references public.profiles(id),
  action text,
  reason text,
  created_at timestamptz default now()
);

create table if not exists public.bookmarks (
  user_id uuid references public.profiles(id) on delete cascade,
  destination_id integer references public.destinations(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, destination_id)
);

alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.user_roles enable row level security;
alter table public.destinations enable row level security;
alter table public.destination_submissions enable row level security;
alter table public.reviews enable row level security;
alter table public.safety_alerts enable row level security;
alter table public.moderation_events enable row level security;
alter table public.bookmarks enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = auth.uid()
    and r.role_name in ('super_admin','govt_admin','verifier')
  );
$$;
