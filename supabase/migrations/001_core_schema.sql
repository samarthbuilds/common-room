-- 1. Campuses Table
create table public.campuses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  allowed_domains text[] not null,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- Seed KL University (add more colleges later)
insert into public.campuses (name, slug, allowed_domains)
values ('KL University', 'klu', array['kluniversity.in']);

-- 2. Student Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  campus_id uuid references public.campuses(id) not null,
  full_name text not null,
  handle text unique not null,
  branch text,
  grad_year int,
  helper_karma int default 0,
  builder_karma int default 0,
  skills text[] default '{}',
  github_url text,
  contact_handle text,
  created_at timestamptz default now()
);

-- 3. Posts (Favors, Hackathon Squads, Discussions)
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid references public.campuses(id) not null,
  author_id uuid references public.profiles(id) on delete cascade not null,
  category text check (category in ('favor', 'squad', 'discussion', 'notes')) not null,
  title text not null,
  body text,
  upvotes int default 0,
  status text check (status in ('open', 'matched', 'resolved')) default 'open',
  details jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

-- 4. Handshakes (Favor Claims & Squad Applications)
create table public.handshakes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.posts(id) on delete cascade not null,
  applicant_id uuid references public.profiles(id) on delete cascade not null,
  note text,
  state text check (state in ('pending', 'accepted', 'completed', 'declined')) default 'pending',
  created_at timestamptz default now(),
  unique(post_id, applicant_id)
);

-- 5. Nested Comments & Votes
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.posts(id) on delete cascade not null,
  author_id uuid references public.profiles(id) on delete cascade not null,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null,
  upvotes int default 0,
  created_at timestamptz default now()
);

create table public.votes (
  user_id uuid references public.profiles(id) on delete cascade not null,
  target_id uuid not null,
  value int check (value in (1, -1)) not null,
  primary key (user_id, target_id)
);
