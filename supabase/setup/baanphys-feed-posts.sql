begin;

create table public.baanphys_feed_posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('news', 'quiz', 'discussion')),
  title text not null check (char_length(btrim(title)) between 1 and 180),
  body text not null check (char_length(btrim(body)) between 1 and 8000),
  source_url text check (source_url = '/visual-lab' or
    (char_length(source_url) <= 2000 and source_url ~ '^https://[^[:space:]]+$')),
  youtube_id text check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  quiz_choices text[] not null default '{}',
  explanation text check (char_length(btrim(explanation)) between 1 and 4000),
  pinned boolean not null default false,
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  check (
    (kind = 'quiz' and cardinality(quiz_choices) between 2 and 5
      and array_ndims(quiz_choices) = 1 and array_lower(quiz_choices, 1) = 1
      and array_position(quiz_choices, null) is null and explanation is not null)
    or (kind <> 'quiz' and cardinality(quiz_choices) = 0 and explanation is null)
  )
);

alter table public.baanphys_feed_posts enable row level security;
revoke all on public.baanphys_feed_posts from public, anon, authenticated;
grant select on public.baanphys_feed_posts to anon, authenticated;
grant insert (kind, title, body, source_url, youtube_id, quiz_choices, explanation, pinned, published_at)
  on public.baanphys_feed_posts to authenticated;
grant update (kind, title, body, source_url, youtube_id, quiz_choices, explanation, pinned, published_at)
  on public.baanphys_feed_posts to authenticated;

create policy "Read published feed posts" on public.baanphys_feed_posts
  for select to anon, authenticated using (published_at <= now());
create policy "Admins read feed drafts" on public.baanphys_feed_posts
  for select to authenticated using ((select classroom_private.is_admin()));
create policy "Admins create feed posts" on public.baanphys_feed_posts
  for insert to authenticated with check ((select classroom_private.is_admin()));
create policy "Admins edit feed posts" on public.baanphys_feed_posts
  for update to authenticated
  using ((select classroom_private.is_admin()))
  with check ((select classroom_private.is_admin()));

create index baanphys_feed_public_order on public.baanphys_feed_posts (pinned desc, published_at desc, id desc)
  where published_at is not null;

create function classroom_private.touch_baanphys_feed_post()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

revoke execute on function classroom_private.touch_baanphys_feed_post() from public, anon, authenticated;
create trigger touch_baanphys_feed_post before update on public.baanphys_feed_posts
  for each row execute function classroom_private.touch_baanphys_feed_post();

insert into public.baanphys_feed_posts (kind, title, body, source_url, pinned, published_at)
values ('news', 'ลองเล่น Visual Lab',
  'ทดลองปรับตัวแปรในแบบจำลองฟิสิกส์ แล้วสังเกตว่าการเคลื่อนที่เปลี่ยนไปอย่างไร',
  '/visual-lab', true, now());

insert into public.baanphys_feed_posts (kind, title, body, quiz_choices, explanation, published_at)
values ('quiz', 'ลูกบอลสองลูก ลูกไหนถึงพื้นก่อน?',
  'ปล่อยลูกแรกให้ตกจากหยุดนิ่ง และยิงลูกที่สองในแนวนอนพร้อมกันจากความสูงเท่ากัน ถ้าไม่มีแรงต้านอากาศ ลูกไหนจะถึงพื้นก่อน?',
  array['ลูกที่ปล่อยตก', 'ลูกที่ยิงออกไป', 'ถึงพร้อมกัน'],
  'ถึงพร้อมกัน ทั้งสองลูกเริ่มด้วยความเร็วในแนวดิ่งเป็นศูนย์ และมีความเร่งในแนวดิ่งเท่ากัน ความเร็วในแนวนอนไม่มีผลต่อเวลาตก',
  now() - interval '1 second');

insert into public.baanphys_feed_posts (kind, title, body, published_at)
values ('discussion', 'บทไหนที่ทำให้คุณเริ่มชอบฟิสิกส์?',
  'ลองนึกถึงโจทย์หรือการทดลองที่ทำให้เรื่องที่เคยท่องจำเริ่มมีเหตุผลขึ้นมา คุณเห็นอะไรเปลี่ยนไปบ้าง?',
  now() - interval '2 seconds');

commit;
