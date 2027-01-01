begin;

-- Única cuenta autorizada, elegida desde SQL Editor por su UID de Supabase Auth.
create table boda.administrador (
  unico boolean primary key default true check (unico),
  usuario uuid not null references auth.users(id) on delete cascade
);
alter table boda.administrador enable row level security;
revoke all on boda.administrador from public, anon, authenticated;

create function public.resumen_boda() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from boda.administrador a join auth.users u on u.id = a.usuario
    where a.usuario = auth.uid() and u.email_confirmed_at is not null
  ) then
    raise exception 'Acceso denegado' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(r order by r.familia_id, r.nombre, r.id), '[]'::jsonb)
          from boda.resumen r);
end $$;

revoke all on function public.resumen_boda() from public, anon, authenticated;
grant execute on function public.resumen_boda() to authenticated;
commit;
