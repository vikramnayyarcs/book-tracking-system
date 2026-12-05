begin;
select plan(3);

insert into app.deleted_users (user_id) values ('bob');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"alice","role":"authenticated"}', true);

select throws_ok('select * from app.deleted_users', '42501', null, 'alice cannot read the deletion list');
select throws_ok($$insert into app.deleted_users (user_id) values ('alice')$$, '42501', null, 'alice cannot write the deletion list');
select throws_ok($$delete from app.deleted_users$$, '42501', null, 'alice cannot erase bob from the deletion list');

select * from finish();
rollback;
