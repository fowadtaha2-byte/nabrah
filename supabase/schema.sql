-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'مستخدم نبرة',
  username text unique,
  avatar_url text,
  cover_url text,
  bio text default '',
  city text default '',
  theme text not null default 'dark' check (theme in ('dark', 'light')),
  is_online boolean not null default false,
  last_seen timestamptz default now(),
  created_at timestamptz not null default now()
);

-- 2. Stories
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_url text not null,
  caption text default '',
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now()
);

-- 3. Posts, Likes, Comments
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- 4. Friendships
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  unique (requester_id, addressee_id)
);

-- 5. Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table public.profiles enable row level security;
alter table public.stories enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.friendships enable row level security;
alter table public.messages enable row level security;

-- Basic authenticated policies
create policy "profiles_read" on public.profiles for select to authenticated using (true);
create policy "profiles_upsert_own" on public.profiles for all to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "stories_read" on public.stories for select to authenticated using (expires_at > now());
create policy "stories_insert_own" on public.stories for insert to authenticated with check (auth.uid() = user_id);
create policy "stories_delete_own" on public.stories for delete to authenticated using (auth.uid() = user_id);

create policy "posts_read" on public.posts for select to authenticated using (true);
create policy "posts_insert_own" on public.posts for insert to authenticated with check (auth.uid() = user_id);
create policy "posts_delete_own" on public.posts for delete to authenticated using (auth.uid() = user_id);

create policy "likes_read" on public.post_likes for select to authenticated using (true);
create policy "likes_manage_own" on public.post_likes for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "comments_read" on public.post_comments for select to authenticated using (true);
create policy "comments_insert_own" on public.post_comments for insert to authenticated with check (auth.uid() = user_id);

create policy "friendships_access" on public.friendships for all to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id)
  with check (auth.uid() = requester_id or auth.uid() = addressee_id);

create policy "messages_access" on public.messages for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);
create policy "messages_send" on public.messages for insert to authenticated
  with check (auth.uid() = sender_id);
create policy "messages_mark_read" on public.messages for update to authenticated
  using (auth.uid() = receiver_id);

-- Realtime
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.posts;
