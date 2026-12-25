-- Notify the other project party when a new chat message is posted.
-- Message content is reduced to a short plain-text preview; attachments stay private.
create or replace function private.notify_project_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id uuid;
  v_project_title text;
  v_recipient record;
  v_preview text;
begin
  select p.client_id,p.title
    into v_client_id,v_project_title
  from public.projects p
  where p.id=new.project_id;

  if not found then
    return new;
  end if;

  v_preview := nullif(left(regexp_replace(coalesce(new.body,''), '[[:space:]]+', ' ', 'g'), 140), '');
  if v_preview is null then
    v_preview := 'Poslan je privitak uz projekt.';
  end if;

  if new.sender_id = v_client_id then
    for v_recipient in
      select distinct pm.user_id
      from public.project_members pm
      where pm.project_id=new.project_id
        and pm.user_id<>new.sender_id
    loop
      perform private.create_renova_notification(
        v_recipient.user_id,
        new.project_id,
        'new_project_message',
        'Nova poruka klijenta',
        'Klijent je poslao poruku u projektu "'||coalesce(v_project_title,'Renovacija')||'": '||v_preview
      );
    end loop;
  else
    perform private.create_renova_notification(
      v_client_id,
      new.project_id,
      'new_project_message',
      'Nova poruka izvođača',
      'Izvođač je poslao poruku u projektu "'||coalesce(v_project_title,'Renovacija')||'": '||v_preview
    );
  end if;

  return new;
end;
$$;

drop trigger if exists notify_project_message on public.project_messages;
create trigger notify_project_message
after insert on public.project_messages
for each row execute function private.notify_project_message();

revoke all on function private.notify_project_message() from public,anon,authenticated;
