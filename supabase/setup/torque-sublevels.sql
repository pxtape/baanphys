begin;
alter table public.classroom_items add column sublevel integer not null default 1;
alter table public.classroom_items add constraint classroom_item_sublevel check (
 sublevel between 1 and 3 and (sublevel=1 or (course_id='camp-2' and level_number=2))
);
alter table public.classroom_enrollments add column torque_unlocked_steps integer not null default 1
 check (torque_unlocked_steps between 1 and 3);
update public.classroom_enrollments set torque_unlocked_steps=3 where course_id='camp-2' and unlocked_level>2;

create policy "Torque sublevel access" on public.classroom_items as restrictive for select to authenticated
 using ((select classroom_private.is_admin()) or sublevel=1 or exists (
 select 1 from public.classroom_enrollments e where e.user_id=(select auth.uid())
 and e.course_id=classroom_items.course_id and e.unlocked_level>=classroom_items.level_number
 and e.torque_unlocked_steps>=classroom_items.sublevel
));

create function classroom_private.advance_torque(p_user_id uuid,p_expected_step integer) returns void
 language plpgsql security definer set search_path='' as $fn$
declare e public.classroom_enrollments;
begin
 if not classroom_private.is_admin() then raise exception 'CLASSROOM_FORBIDDEN'; end if;
 select * into e from public.classroom_enrollments where user_id=p_user_id and course_id='camp-2' for update;
 if not found or e.unlocked_level<2 then raise exception 'CLASSROOM_NOT_ENROLLED'; end if;
 if e.torque_unlocked_steps is distinct from p_expected_step then raise exception 'CLASSROOM_LEVEL_CHANGED'; end if;
 if e.torque_unlocked_steps>=3 then raise exception 'CLASSROOM_FINAL_LEVEL'; end if;
 update public.classroom_enrollments set torque_unlocked_steps=torque_unlocked_steps+1,updated_at=now()
 where user_id=p_user_id and course_id='camp-2';
end $fn$;
revoke all on function classroom_private.advance_torque(uuid,integer) from public,anon;
grant execute on function classroom_private.advance_torque(uuid,integer) to authenticated;
create function public.classroom_advance_torque(p_user_id uuid,p_expected_step integer) returns void
 language sql security invoker set search_path='' as $fn$
 select classroom_private.advance_torque(p_user_id,p_expected_step);
$fn$;
revoke all on function public.classroom_advance_torque(uuid,integer) from public,anon;
grant execute on function public.classroom_advance_torque(uuid,integer) to authenticated;

create function classroom_private.guard_torque_advance() returns trigger
 language plpgsql set search_path='' as $fn$
begin
 if old.course_id='camp-2' and old.unlocked_level=2 and new.unlocked_level>2 and old.torque_unlocked_steps<3 then
  raise exception 'CLASSROOM_SUBLEVELS_LOCKED';
 end if;
 return new;
end $fn$;
revoke all on function classroom_private.guard_torque_advance() from public,anon,authenticated;
create trigger guard_torque_advance before update on public.classroom_enrollments
 for each row execute function classroom_private.guard_torque_advance();
commit;

