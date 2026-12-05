alter table public.campuses enable row level security;
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.handshakes enable row level security;
alter table public.comments enable row level security;
alter table public.votes enable row level security;

create policy "Anyone can view active campuses"
  on public.campuses for select using (is_active = true);

create policy "Members view profiles in their campus"
  on public.profiles for select
  using (campus_id = (select campus_id from public.profiles where id = auth.uid()));

create policy "Users update own profile"
  on public.profiles for update using (id = auth.uid());

create policy "Members view posts in their campus"
  on public.posts for select
  using (campus_id = (select campus_id from public.profiles where id = auth.uid()));

create policy "Members create posts in their campus"
  on public.posts for insert
  with check (
    auth.uid() = author_id
    and campus_id = (select campus_id from public.profiles where id = auth.uid())
  );

create or replace function public.handle_new_campus_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  email_domain text;
  matched_campus_id uuid;
begin
  email_domain := split_part(new.email, '@', 2);

  select id into matched_campus_id
  from public.campuses
  where email_domain = any(allowed_domains) and is_active = true
  limit 1;

  if matched_campus_id is null then
    raise exception 'Registration restricted to verified university email domains.';
  end if;

  insert into public.profiles (id, campus_id, full_name, handle)
  values (
    new.id,
    matched_campus_id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    split_part(new.email, '@', 1) || '_' || substr(new.id::text, 1, 4)
  );

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_campus_user();
