-- Vibe — schema giai đoạn 2 (Supabase / Postgres). Xem docs/design/05-database.md
-- Chạy 1 lần: Supabase Dashboard → SQL Editor → dán toàn bộ file → Run.
-- Chạy lại nhiều lần vẫn an toàn (if not exists / drop policy if exists).
--
-- Quy ước: id video / người dùng mẫu / bình luận là TEXT (vd 'v1', 'u3', 'c_171...')
-- vì app đang trộn dữ liệu mẫu đóng gói với dữ liệu thật. user_id của người thao tác = auth.uid().

-- ---------------------------------------------------------------- hồ sơ
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text unique,
  display_name text,
  avatar_url   text,
  bio          text default '',
  created_at   timestamptz not null default now()
);

-- tự tạo hồ sơ khi có người dùng mới (kể cả đăng nhập ẩn danh)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, display_name)
  values (new.id, 'user_' || substr(new.id::text, 1, 8), 'Bạn')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- video người dùng đăng
create table if not exists public.videos (
  id           text primary key,
  user_id      uuid not null references auth.users (id) on delete cascade default auth.uid(),
  storage_path text not null,
  caption      text not null default '',
  hashtags     text[] not null default '{}',
  sound        text not null default '',
  width        int,
  height       int,
  created_at   timestamptz not null default now()
);
create index if not exists videos_created_idx on public.videos (created_at desc);

-- ---------------------------------------------------------------- tương tác (1 dòng = 1 trạng thái bật)
create table if not exists public.likes (
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  video_id   text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table if not exists public.saves (
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  video_id   text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table if not exists public.follows (
  user_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  followee_id text not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, followee_id)
);

create table if not exists public.comments (
  id               text primary key,
  video_id         text not null,
  user_id          uuid not null references auth.users (id) on delete cascade default auth.uid(),
  parent_id        text,
  reply_to_user_id text,
  text             text not null check (char_length(text) between 1 and 2000),
  created_at       timestamptz not null default now()
);
create index if not exists comments_video_idx on public.comments (video_id, created_at);

create table if not exists public.comment_likes (
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  comment_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, comment_id)
);

create table if not exists public.search_history (
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  query      text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, query)
);

create table if not exists public.user_settings (
  user_id     uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  auto_scroll boolean not null default true,
  updated_at  timestamptz not null default now()
);

-- nhật ký mọi thao tác khác (xem video, chia sẻ, đổi tốc độ...) — phục vụ thống kê / đề xuất
create table if not exists public.events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind       text not null,
  video_id   text,
  data       jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists events_user_idx on public.events (user_id, created_at desc);

-- ---------------------------------------------------------------- RLS: ai cũng đọc được nội dung công khai,
-- mỗi người chỉ ghi/xoá dữ liệu của chính mình; dữ liệu riêng tư chỉ chủ đọc được.
alter table public.profiles       enable row level security;
alter table public.videos         enable row level security;
alter table public.likes          enable row level security;
alter table public.saves          enable row level security;
alter table public.follows        enable row level security;
alter table public.comments       enable row level security;
alter table public.comment_likes  enable row level security;
alter table public.search_history enable row level security;
alter table public.user_settings  enable row level security;
alter table public.events         enable row level security;

do $$
declare t text;
begin
  -- bảng công khai: đọc tự do, ghi của mình
  foreach t in array array['videos','likes','follows','comments','comment_likes'] loop
    execute format('drop policy if exists "%1$s read" on public.%1$s', t);
    execute format('create policy "%1$s read" on public.%1$s for select using (true)', t);
  end loop;
  -- bảng riêng tư: chỉ chủ đọc
  foreach t in array array['saves','search_history','user_settings','events'] loop
    execute format('drop policy if exists "%1$s read" on public.%1$s', t);
    execute format('create policy "%1$s read" on public.%1$s for select using (auth.uid() = user_id)', t);
  end loop;
  -- ghi / sửa / xoá: chỉ dòng của mình
  foreach t in array array['videos','likes','saves','follows','comments','comment_likes','search_history','user_settings','events'] loop
    execute format('drop policy if exists "%1$s write" on public.%1$s', t);
    execute format('create policy "%1$s write" on public.%1$s for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select using (true);
drop policy if exists "profiles write" on public.profiles;
create policy "profiles write" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- ---------------------------------------------------------------- kho video (Storage)
-- bucket công khai để phát video bằng URL; giới hạn 50 MB/file (giới hạn gói Free)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 52428800, array['video/mp4','video/quicktime','video/x-m4v','image/jpeg'])
on conflict (id) do nothing;

-- chỉ được tải lên / xoá trong thư mục mang uid của mình: videos/<uid>/...
drop policy if exists "videos upload own" on storage.objects;
create policy "videos upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
-- xoá file cần quyền select trên chính file đó
drop policy if exists "videos select own" on storage.objects;
create policy "videos select own" on storage.objects for select to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "videos delete own" on storage.objects;
create policy "videos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
