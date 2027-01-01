begin;

create table boda.acceso_avisos (
  unico boolean primary key default true check (unico),
  clave text not null default (gen_random_uuid()::text || gen_random_uuid()::text)
);
insert into boda.acceso_avisos default values;
create table boda.avisos (
  id uuid primary key default gen_random_uuid(),
  fecha timestamptz not null default clock_timestamp(),
  personas jsonb not null
);
alter table boda.acceso_avisos enable row level security;
alter table boda.avisos enable row level security;
revoke all on boda.acceso_avisos, boda.avisos from public, anon, authenticated;

-- Conserva las validaciones del formulario en una función privada.
alter function public.invitacion_boda(jsonb) set schema boda;
revoke all on function boda.invitacion_boda(jsonb) from public, anon, authenticated;

create function public.invitacion_boda(solicitud jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  accion text := solicitud->>'accion';
  anterior boolean;
  resultado jsonb;
  cambios jsonb;
begin
  if accion = 'editar' then
    select asiste into anterior from boda.respuestas
    where invitado = (solicitud->>'id')::integer for update;
  end if;
  resultado := boda.invitacion_boda(solicitud);
  if resultado = '{"ok":true}'::jsonb then
    select jsonb_agg(jsonb_build_object(
      'nombre', i.nombre, 'anterior', anterior, 'asiste', r.asiste, 'autobus', r.autobus
    ) order by p.orden) into cambios
    from jsonb_array_elements(solicitud->'respuestas') with ordinality p(persona, orden)
    join boda.invitados i on i.id = (p.persona->>'id')::integer
    join boda.respuestas r on r.invitado = i.id
    where r.asiste is distinct from anterior;
    if cambios is not null then
      insert into boda.avisos(personas) values (cambios);
    end if;
  end if;
  return resultado;
end $$;

-- La clave viaja en una cabecera HTTPS, nunca en la URL.
create function public.avisos_boda(entregado uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select from boda.acceso_avisos
    where clave = (current_setting('request.headers', true)::jsonb ->> 'x-boda-clave')
  ) then
    raise exception 'Acceso denegado' using errcode = '42501';
  end if;
  if entregado is not null then
    delete from boda.avisos where id = entregado;
    return '[]'::jsonb;
  end if;
  return (select coalesce(jsonb_agg(a order by fecha, id), '[]'::jsonb)
          from (select * from boda.avisos order by fecha, id limit 20) a);
end $$;

revoke all on function public.invitacion_boda(jsonb), public.avisos_boda(uuid)
  from public, anon, authenticated;
grant execute on function public.invitacion_boda(jsonb), public.avisos_boda(uuid) to anon;
commit;
