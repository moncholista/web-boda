begin;

-- Una instantánea por envío. Las ediciones del formulario son individuales.
create or replace function public.invitacion_boda(solicitud jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  previa boda.respuestas%rowtype;
  resultado jsonb;
  personas jsonb;
begin
  if solicitud->>'accion' = 'editar' then
    select * into previa from boda.respuestas
    where invitado = (solicitud->>'id')::integer for update;
  end if;
  resultado := boda.invitacion_boda(solicitud);
  if resultado = '{"ok":true}'::jsonb then
    select jsonb_agg(jsonb_build_object(
      'nombre', i.nombre, 'anterior', previa.asiste, 'asiste', r.asiste,
      'autobus', r.autobus, 'autobusAnterior', previa.autobus,
      'alimentacion', r.alimentacion,
      'cambioAlimentacion', coalesce(r.alimentacion, '{}') <> coalesce(previa.alimentacion, '{}')
    ) order by p.orden) into personas
    from jsonb_array_elements(solicitud->'respuestas') with ordinality p(persona, orden)
    join boda.invitados i on i.id = (p.persona->>'id')::integer
    join boda.respuestas r on r.invitado = i.id
    where previa.invitado is null or r.asiste <> previa.asiste
       or r.autobus is distinct from previa.autobus
       or coalesce(r.alimentacion, '{}') <> coalesce(previa.alimentacion, '{}');
    if personas is not null then
      insert into boda.avisos(personas) values (personas);
    end if;
  end if;
  return resultado;
end $$;
commit;
