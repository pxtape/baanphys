begin;

-- These tables share the existing classroom identity and do not change course access.
create table public.baanphys_feed_votes (
  post_id uuid not null references public.baanphys_feed_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  choice smallint not null check (choice between 0 and 4),
  primary key (post_id, user_id)
);

create table public.baanphys_feed_likes (
  post_id uuid not null references public.baanphys_feed_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (post_id, user_id)
);

create table public.baanphys_feed_saves (
  post_id uuid not null references public.baanphys_feed_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, post_id)
);

create table public.baanphys_feed_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.baanphys_feed_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  hidden boolean not null default false
);

create index baanphys_feed_comments_by_post on public.baanphys_feed_comments (post_id, created_at, id);
create index baanphys_feed_comments_by_user on public.baanphys_feed_comments (user_id);
create index baanphys_feed_votes_by_user on public.baanphys_feed_votes (user_id);
create index baanphys_feed_likes_by_user on public.baanphys_feed_likes (user_id);
create index baanphys_feed_saves_by_post on public.baanphys_feed_saves (post_id);

alter table public.baanphys_feed_votes enable row level security;
alter table public.baanphys_feed_likes enable row level security;
alter table public.baanphys_feed_saves enable row level security;
alter table public.baanphys_feed_comments enable row level security;

revoke all on public.baanphys_feed_votes, public.baanphys_feed_likes, public.baanphys_feed_saves,
  public.baanphys_feed_comments from public, anon, authenticated;
grant select on public.baanphys_feed_votes, public.baanphys_feed_likes, public.baanphys_feed_saves to authenticated;
grant insert (post_id, choice) on public.baanphys_feed_votes to authenticated;
grant insert (post_id) on public.baanphys_feed_likes, public.baanphys_feed_saves to authenticated;
grant delete on public.baanphys_feed_likes, public.baanphys_feed_saves, public.baanphys_feed_comments to authenticated;
grant select (id, post_id, body, created_at, hidden) on public.baanphys_feed_comments to anon, authenticated;
grant insert (id, post_id, body) on public.baanphys_feed_comments to authenticated;
grant update (hidden) on public.baanphys_feed_comments to authenticated;

create function classroom_private.baanphys_feed_member() returns boolean
language sql stable security invoker set search_path = '' as $$
  select auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean, false);
$$;
revoke execute on function classroom_private.baanphys_feed_member() from public, anon;
grant execute on function classroom_private.baanphys_feed_member() to authenticated;

create policy "Read own votes" on public.baanphys_feed_votes for select to authenticated
  using ((select classroom_private.baanphys_feed_member()) and user_id = (select auth.uid()));
create policy "Vote on published quizzes" on public.baanphys_feed_votes for insert to authenticated
  with check ((select classroom_private.baanphys_feed_member()) and user_id = (select auth.uid()) and exists (
    select 1 from public.baanphys_feed_posts p
    where p.id = post_id and p.published_at <= now() and p.kind = 'quiz' and choice < cardinality(p.quiz_choices)
  ));

create policy "Read own likes" on public.baanphys_feed_likes for select to authenticated
  using ((select classroom_private.baanphys_feed_member()) and user_id = (select auth.uid()));
create policy "Like published posts" on public.baanphys_feed_likes for insert to authenticated
  with check ((select classroom_private.baanphys_feed_member()) and user_id = (select auth.uid()) and exists (
    select 1 from public.baanphys_feed_posts p where p.id = post_id and p.published_at <= now()
  ));
create policy "Remove own likes" on public.baanphys_feed_likes for delete to authenticated
  using ((select classroom_private.baanphys_feed_member()) and user_id = (select auth.uid()));

create policy "Read own saves" on public.baanphys_feed_saves for select to authenticated
  using ((select classroom_private.baanphys_feed_member()) and user_id = (select auth.uid()));
create policy "Save published posts" on public.baanphys_feed_saves for insert to authenticated
  with check ((select classroom_private.baanphys_feed_member()) and user_id = (select auth.uid()) and exists (
    select 1 from public.baanphys_feed_posts p where p.id = post_id and p.published_at <= now()
  ));
create policy "Remove own saves" on public.baanphys_feed_saves for delete to authenticated
  using ((select classroom_private.baanphys_feed_member()) and user_id = (select auth.uid()));

create policy "Read visible comments on published posts" on public.baanphys_feed_comments
  for select to anon, authenticated using (not hidden and exists (
    select 1 from public.baanphys_feed_posts p where p.id = post_id and p.published_at <= now()
  ));
create policy "Admins read moderated comments" on public.baanphys_feed_comments
  for select to authenticated using ((select classroom_private.is_admin()));
create policy "Comment on published posts" on public.baanphys_feed_comments for insert to authenticated
  with check ((select classroom_private.baanphys_feed_member()) and user_id = (select auth.uid()) and exists (
    select 1 from public.baanphys_feed_posts p where p.id = post_id and p.published_at <= now()
  ));
create policy "Remove own comments" on public.baanphys_feed_comments for delete to authenticated
  using ((select classroom_private.baanphys_feed_member()) and user_id = (select auth.uid()));
create policy "Admins moderate comments" on public.baanphys_feed_comments for update to authenticated
  using ((select classroom_private.is_admin())) with check ((select classroom_private.is_admin()));

-- Only summaries and the caller's own state leave this function. Raw vote and like rows stay private.
create function classroom_private.baanphys_feed_activity(post_ids uuid[])
returns table (post_id uuid, liked boolean, saved boolean, vote integer, like_count integer, vote_counts integer[])
language sql stable security definer set search_path = '' as $$
  with member as (
    select auth.uid() as id where classroom_private.baanphys_feed_member()
  )
  select p.id, mine_like.user_id is not null, mine_save.user_id is not null, mine_vote.choice::integer,
    (select count(*)::integer from public.baanphys_feed_likes l where l.post_id = p.id),
    case when mine_vote.choice is not null then
      array(select (select count(*)::integer from public.baanphys_feed_votes v
                   where v.post_id = p.id and v.choice = n)
            from generate_series(0, cardinality(p.quiz_choices) - 1) n)
    end
  from member
  cross join public.baanphys_feed_posts p
  left join public.baanphys_feed_likes mine_like on mine_like.post_id = p.id and mine_like.user_id = member.id
  left join public.baanphys_feed_saves mine_save on mine_save.post_id = p.id and mine_save.user_id = member.id
  left join public.baanphys_feed_votes mine_vote on mine_vote.post_id = p.id and mine_vote.user_id = member.id
  where p.published_at <= now() and cardinality(post_ids) <= 20 and p.id = any(post_ids);
$$;
revoke execute on function classroom_private.baanphys_feed_activity(uuid[]) from public, anon;
grant execute on function classroom_private.baanphys_feed_activity(uuid[]) to authenticated;

create function public.baanphys_feed_activity(post_ids uuid[])
returns table (post_id uuid, liked boolean, saved boolean, vote integer, like_count integer, vote_counts integer[])
language sql stable security invoker set search_path = '' as $$
  select * from classroom_private.baanphys_feed_activity(post_ids);
$$;
revoke execute on function public.baanphys_feed_activity(uuid[]) from public, anon;
grant execute on function public.baanphys_feed_activity(uuid[]) to authenticated;

-- Keep already-recorded answers meaningful, including if an editor saves while a vote is arriving.
create function classroom_private.keep_baanphys_feed_quiz_options()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (old.kind, old.quiz_choices) is distinct from (new.kind, new.quiz_choices)
    and old.kind = 'quiz' and old.published_at is not null then
    raise exception 'FEED_QUIZ_OPTIONS_LOCKED';
  end if;
  if (old.kind, old.quiz_choices) is distinct from (new.kind, new.quiz_choices)
    and exists (select 1 from public.baanphys_feed_votes v where v.post_id = old.id) then
    raise exception 'FEED_QUIZ_OPTIONS_LOCKED';
  end if;
  return new;
end;
$$;
revoke execute on function classroom_private.keep_baanphys_feed_quiz_options() from public, anon, authenticated;
create trigger keep_baanphys_feed_quiz_options before update on public.baanphys_feed_posts
  for each row execute function classroom_private.keep_baanphys_feed_quiz_options();

create function classroom_private.lock_baanphys_feed_quiz_for_vote()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.baanphys_feed_posts p
    where p.id = new.post_id and p.kind = 'quiz' and p.published_at <= now()
      and new.choice < cardinality(p.quiz_choices) for share;
  if not found then raise exception 'FEED_QUIZ_NOT_AVAILABLE'; end if;
  return new;
end;
$$;
revoke execute on function classroom_private.lock_baanphys_feed_quiz_for_vote() from public, anon, authenticated;
create trigger lock_baanphys_feed_quiz_for_vote before insert on public.baanphys_feed_votes
  for each row execute function classroom_private.lock_baanphys_feed_quiz_for_vote();

commit;
