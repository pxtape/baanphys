-- Integration test for a database with the classroom beta and both feed migrations.
-- Use existing account IDs only to simulate JWT claims. All test data rolls back.
begin;
do $$
declare
  fixture uuid;
  member_ids uuid[];
  admin_id uuid;
begin
  select array(select id from public.profiles where role = 'student' order by id limit 2) into member_ids;
  select id into admin_id from public.profiles where role = 'admin' limit 1;
  if cardinality(member_ids) <> 2 or admin_id is null then
    raise exception 'Fixture needs two classroom students and one administrator';
  end if;
  insert into public.baanphys_feed_posts(kind,title,body,quiz_choices,explanation,published_at)
    values ('quiz','Feed permissions fixture','Pick a choice',array['A','B'],'B',now() - interval '1 second')
    returning id into fixture;
  perform set_config('feed_test.post', fixture::text, true);
  perform set_config('feed_test.member_one', member_ids[1]::text, true);
  perform set_config('feed_test.member_two', member_ids[2]::text, true);
  perform set_config('feed_test.admin', admin_id::text, true);
end $$;

set local role authenticated;
do $$
declare
  fixture uuid := current_setting('feed_test.post')::uuid;
  stats record;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('feed_test.member_one'), 'role','authenticated')::text, true);
  insert into public.baanphys_feed_votes(post_id,choice) values(fixture,1);
  insert into public.baanphys_feed_likes(post_id) values(fixture);
  insert into public.baanphys_feed_saves(post_id) values(fixture);
  insert into public.baanphys_feed_comments(post_id,body) values(fixture,'Feed member test comment');
  select * into strict stats from public.baanphys_feed_activity(array[fixture]);
  if not stats.liked or not stats.saved or stats.vote <> 1 or stats.vote_counts <> array[0,1] or stats.like_count <> 1 then
    raise exception 'Badge state or poll count is incorrect for the person who voted';
  end if;
  begin
    insert into public.baanphys_feed_votes(post_id,choice) values(fixture,0);
    raise exception 'A member voted twice';
  exception when unique_violation then null;
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('feed_test.member_two'), 'role','authenticated')::text, true);
  if exists(select 1 from public.baanphys_feed_votes where post_id=fixture)
    or exists(select 1 from public.baanphys_feed_likes where post_id=fixture)
    or exists(select 1 from public.baanphys_feed_saves where post_id=fixture) then
    raise exception 'A member can inspect another member’s rows';
  end if;
  select * into strict stats from public.baanphys_feed_activity(array[fixture]);
  if stats.liked or stats.saved or stats.vote is not null or stats.vote_counts is not null or stats.like_count <> 1 then
    raise exception 'The public aggregate or vote privacy is incorrect';
  end if;
  delete from public.baanphys_feed_likes where post_id=fixture;
  if found then raise exception 'A member removed another member’s like'; end if;
  update public.baanphys_feed_comments set hidden=true where post_id=fixture;
  if found then raise exception 'A member moderated another member’s comment'; end if;
  begin
    insert into public.baanphys_feed_votes(post_id,choice) values(fixture,2);
    raise exception 'A member voted for an unavailable choice';
  exception when raise_exception then
    if sqlerrm <> 'FEED_QUIZ_NOT_AVAILABLE' then raise; end if;
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('feed_test.admin'), 'role','authenticated')::text, true);
  update public.baanphys_feed_comments set hidden=true where post_id=fixture;
  if not found or not exists(select id from public.baanphys_feed_comments where post_id=fixture and hidden) then
    raise exception 'The administrator could not hide or read a moderated comment';
  end if;
  begin
    update public.baanphys_feed_posts set quiz_choices=array['B','A'] where id=fixture;
    raise exception 'An editor could invalidate existing answers';
  exception when raise_exception then
    if sqlerrm <> 'FEED_QUIZ_OPTIONS_LOCKED' then raise; end if;
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('feed_test.member_one'), 'role','authenticated')::text, true);
  delete from public.baanphys_feed_likes where post_id=fixture;
  if not found then raise exception 'A member could not unlike their own post'; end if;
  delete from public.baanphys_feed_saves where post_id=fixture;
  if not found then raise exception 'A member could not unsave their own post'; end if;
end $$;

reset role;
set local role anon;
do $$
declare fixture uuid := current_setting('feed_test.post')::uuid;
begin
  if exists(select id from public.baanphys_feed_comments where post_id=fixture) then
    raise exception 'A guest saw a moderated comment';
  end if;
  if has_column_privilege('public.baanphys_feed_comments', 'user_id', 'select')
    or has_function_privilege('public.baanphys_feed_activity(uuid[])', 'execute') then
    raise exception 'A guest can access a private interaction endpoint or author ID';
  end if;
end $$;
reset role;
rollback;

select 'Feed interaction and moderation policies passed' as verification;
