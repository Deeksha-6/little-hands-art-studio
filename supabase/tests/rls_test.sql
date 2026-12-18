-- Access-rule tests. Each block fails loudly if a rule lets too much (or too little) through.
-- Run with: scripts/test-rls.sh  (needs a local Postgres 15+)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

insert into teachers values ('teacher@example.com');
insert into students (id, name) values ('00000000-0000-0000-0000-00000000000a','Child A'),('00000000-0000-0000-0000-00000000000b','Child B');
insert into families (id, name) values ('00000000-0000-0000-0000-0000000000f1','Parent A'),('00000000-0000-0000-0000-0000000000f2','Parent B');
insert into family_guardians values ('00000000-0000-0000-0000-0000000000f1','a@example.com'),('00000000-0000-0000-0000-0000000000f2','b@example.com');
insert into family_students values ('00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-0000000000f2','00000000-0000-0000-0000-00000000000b');
insert into payments (student_id, paid_on, amount, classes) values ('00000000-0000-0000-0000-00000000000a','2026-12-10',25,1),('00000000-0000-0000-0000-00000000000b','2026-12-10',25,1);
insert into attendance values ('00000000-0000-0000-0000-00000000000b','2026-12-08','present');

set role authenticated;

-- A parent sees only their own child, their own payments and their own email.
set request.jwt.claims = '{"email":"a@example.com"}';
do $$ begin
  assert my_role() = 'parent', 'parent role';
  assert (select count(*) from students) = 1, 'parent sees one child';
  assert (select name from students) = 'Child A', 'parent sees their own child';
  assert (select count(*) from payments) = 1, 'parent sees only their payments';
  assert (select count(*) from attendance) = 0, 'parent sees no other attendance';
  assert (select count(*) from family_guardians where email <> 'a@example.com') = 0, 'parent sees no other emails';
  assert (select count(*) from teachers) = 0, 'parent cannot list teachers';
end $$;

-- A parent cannot change anything.
update students set name = 'Changed';
do $$ begin assert (select name from students) = 'Child A', 'parent update had no effect'; end $$;
do $$ begin
  begin
    insert into payments (student_id, amount, classes) values ('00000000-0000-0000-0000-00000000000a', 1, 1);
    raise exception 'parent insert should have been refused';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Someone signed in but not on any family sees nothing.
set request.jwt.claims = '{"email":"stranger@example.com"}';
do $$ begin
  assert my_role() is null, 'stranger has no role';
  assert (select count(*) from students) = 0, 'stranger sees no children';
  assert (select count(*) from payments) = 0, 'stranger sees no payments';
end $$;

-- The teacher sees and changes everything; email case does not matter.
set request.jwt.claims = '{"email":"Teacher@Example.com"}';
do $$ begin
  assert my_role() = 'teacher', 'teacher role';
  assert (select count(*) from students) = 2, 'teacher sees all children';
end $$;
insert into attendance values ('00000000-0000-0000-0000-00000000000a','2026-12-15','present');
do $$ begin assert (select count(*) from attendance) = 2, 'teacher can write'; end $$;

-- Without signing in, nothing at all.
reset role;
set role anon;
do $$ begin
  begin
    perform count(*) from students;
    raise exception 'anon read should have been refused';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select 'All access-rule tests passed' as result;
