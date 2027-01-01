begin;
create function boda.normalizar(text) returns text language sql immutable
set search_path = '' as $$
  select translate(lower(btrim($1)), 'áéíóúüñ', 'aeiouun')
$$;

-- Solo esta función está expuesta a la web. No devuelve datos alimentarios.
create function public.invitacion_boda(solicitud jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  accion text := solicitud->>'accion';
  principal integer := (solicitud->>'id')::integer;
  grupo integer;
  resultado jsonb;
  persona jsonb;
  miembro integer;
  viene boolean;
  dieta jsonb;
  bus text;
  campo text;
  vistos integer[] := '{}';
begin
  if length(solicitud::text) > 32768 then raise exception 'Solicitud demasiado grande'; end if;
  if accion is null then
    select coalesce(jsonb_agg(x),'[]') into resultado from (
      select i.id, i.nombre, r.invitado is not null as respondido
      from boda.invitados i left join boda.respuestas r on i.id = r.invitado
      where case when solicitud ? 'familiaDe' then
        i.id <> (solicitud->>'familiaDe')::integer and i.familia_id = (
          select familia_id from boda.invitados where id = (solicitud->>'familiaDe')::integer
        )
      else
        length(boda.normalizar(solicitud->>'q')) between 1 and 150 and
        strpos(' ' || boda.normalizar(i.nombre), ' ' || boda.normalizar(solicitud->>'q')) > 0
      end
      order by i.nombre, i.id
      limit case when solicitud ? 'familiaDe' then null else 8 end
    ) x;
    return resultado;
  end if;

  select familia_id into strict grupo from boda.invitados where id = principal;
  if accion = 'consultar' then
    select jsonb_build_object('personas',jsonb_build_array(jsonb_build_object(
      'id',i.id,'nombre',i.nombre,'asiste',r.asiste,'version',r.version,'autobus',r.autobus
    ))) into strict resultado
    from boda.invitados i join boda.respuestas r on r.invitado=i.id where i.id=principal;
    return resultado;
  end if;
  if accion not in ('crear','editar') or jsonb_typeof(solicitud->'respuestas') is distinct from 'array'
    then raise exception 'Solicitud no válida'; end if;

  for persona in select value from jsonb_array_elements(solicitud->'respuestas') loop
    miembro := (persona->>'id')::integer;
    if miembro = any(vistos) or (accion='editar' and miembro <> principal)
      or not exists (select from boda.invitados where id=miembro and familia_id=grupo)
      or jsonb_typeof(persona->'asiste') is distinct from 'boolean'
      then raise exception 'Selección no válida'; end if;
    vistos := array_append(vistos, miembro);
    viene := (persona->>'asiste')::boolean;
    bus := case when viene then persona->>'autobus' end;
    dieta := case when viene then persona->'alimentacion' end;
    if dieta is not null then
      if jsonb_typeof(dieta) <> 'object' or
        dieta - array['celiaco','lactosa','vegetariano','alergia','otros'] <> '{}'
        then raise exception 'Menú no válido'; end if;
      foreach campo in array array['celiaco','lactosa','vegetariano'] loop
        if dieta ? campo and dieta->campo <> 'true'::jsonb then raise exception 'Opción no válida'; end if;
      end loop;
      foreach campo in array array['alergia','otros'] loop
        if dieta ? campo and (jsonb_typeof(dieta->campo) <> 'string' or
          btrim(dieta->>campo) = '' or length(dieta->>campo) > 300)
          then raise exception 'Detalle no válido'; end if;
      end loop;
    end if;
    if accion='crear' then
      insert into boda.respuestas(invitado,asiste,autobus,alimentacion) values(miembro,viene,bus,dieta);
    else
      update boda.respuestas set asiste=viene, autobus=bus, version=version+1, actualizado=now(),
        alimentacion=case when viene then coalesce(dieta,alimentacion) end
      where invitado=principal and version=(persona->>'version')::integer;
      if not found then raise exception using errcode='P0002'; end if;
    end if;
  end loop;
  if not (principal = any(vistos)) then raise exception 'Falta el invitado principal'; end if;
  return jsonb_build_object('ok',true);
exception
  when unique_violation then return jsonb_build_object('error','Alguien ya ha respondido. Vuelve a seleccionar tu nombre.');
  when no_data_found then return jsonb_build_object('error','Las respuestas han cambiado. Vuelve a abrir el formulario.');
  when raise_exception or data_exception or check_violation then return jsonb_build_object('error','Respuesta no válida.');
end $$;

revoke all on function public.invitacion_boda(jsonb) from public, anon, authenticated;
grant execute on function public.invitacion_boda(jsonb) to anon;
commit;
