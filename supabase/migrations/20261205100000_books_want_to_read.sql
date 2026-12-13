alter table app.books drop constraint books_status_check;
alter table app.books add constraint books_status_check
  check (status in ('want_to_read', 'reading', 'finished', 'abandoned'));

alter table app.books add column heard_from text
  check (length(heard_from) <= 200);

alter table app.books add constraint books_want_to_read_no_dates
  check (status <> 'want_to_read' or (started_on is null and finished_on is null));

grant update (heard_from) on app.books to authenticated;
