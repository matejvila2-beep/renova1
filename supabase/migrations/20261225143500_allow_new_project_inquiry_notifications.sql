alter table public.notifications
  drop constraint if exists notifications_notification_type_check;

alter table public.notifications
  add constraint notifications_notification_type_check
  check (notification_type = any (array[
    'new_quote'::text,
    'quote_accepted'::text,
    'quote_rejected'::text,
    'project_status'::text,
    'new_project_inquiry'::text
  ]));
