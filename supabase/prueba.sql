-- Ejecutar como postgres. Todos los cambios de prueba se deshacen.
begin;
-- Aislar la cola dentro de esta transacción, que termina en rollback.
delete from boda.avisos;
insert into boda.invitados(id, familia_id, nombre)
values (-1,-1,'Prueba A'),(-2,-1,'Prueba B'),(-3,-2,'Prueba C');
insert into boda.respuestas(invitado, asiste, autobus, alimentacion)
values (-1,true,'ida','{"alergia":"Prueba"}'),(-2,false,null,null);
do $$
begin
  assert (select estado = 'Pendiente' from boda.resumen where id = -3);
  assert (select estado = 'Asiste' and alergia = 'Prueba' and autobus = 'ida' from boda.resumen where id = -1);
  assert (select estado = 'No asiste' from boda.resumen where id = -2);
  assert not has_schema_privilege('anon','boda','usage');
  assert not has_schema_privilege('authenticated','boda','usage');
end $$;
insert into boda.invitados(id,familia_id,nombre) values (-4,-1,'Óscar Ejemplo'),(-5,-1,'Prueba D');
set local role anon;
do $$
declare
  alta jsonb := '{"accion":"crear","id":-4,"respuestas":[{"id":-4,"asiste":true,"autobus":"ambos","alimentacion":{"alergia":"Prueba"}},{"id":-5,"asiste":false}]}';
  cambio jsonb := '{"accion":"editar","id":-4,"respuestas":[{"id":-4,"version":1,"asiste":true,"autobus":"ida"}]}';
begin
  assert public.invitacion_boda('{"q":"oscar ejemplo"}') @> '[{"id":-4}]';
  assert public.invitacion_boda('{"familiaDe":-4}') @> '[{"id":-5}]';
  assert public.invitacion_boda(jsonb_set(alta,'{respuestas,1,id}','-3')) ? 'error';
  assert public.invitacion_boda(alta) = '{"ok":true}'::jsonb;
  assert public.invitacion_boda(alta) ? 'error';
  assert public.invitacion_boda('{"accion":"consultar","id":-4}')::text not like '%alergia%';
  assert public.invitacion_boda(cambio) = '{"ok":true}'::jsonb;
  assert public.invitacion_boda(cambio) ? 'error';
end $$;
reset role;
do $$ begin
  assert (select autobus='ida' and alergia='Prueba' from boda.resumen where id=-4);
  assert (select count(*)=2 from boda.avisos);
  assert exists (select from boda.avisos where jsonb_array_length(personas)=2
    and personas @> '[{"asiste":true,"anterior":null,"autobus":"ambos","alimentacion":{"alergia":"Prueba"}},{"asiste":false}]');
  assert exists (select from boda.avisos where personas @>
    '[{"autobusAnterior":"ambos","autobus":"ida","alimentacion":{"alergia":"Prueba"},"cambioAlimentacion":false}]');
  assert public.invitacion_boda('{"accion":"editar","id":-4,"respuestas":[{"id":-4,"version":2,"asiste":true,"autobus":"ida","alimentacion":{}}]}') = '{"ok":true}'::jsonb;
  assert exists (select from boda.avisos where personas->0->'alimentacion' = '{}' and personas @> '[{"cambioAlimentacion":true}]');
  assert public.invitacion_boda('{"accion":"editar","id":-4,"respuestas":[{"id":-4,"version":3,"asiste":true,"autobus":"ida"}]}') = '{"ok":true}'::jsonb;
  assert (select count(*)=3 from boda.avisos);
  assert public.invitacion_boda('{"accion":"editar","id":-4,"respuestas":[{"id":-4,"version":4,"asiste":false}]}') = '{"ok":true}'::jsonb;
  assert public.invitacion_boda('{"accion":"editar","id":-5,"respuestas":[{"id":-5,"version":1,"asiste":true,"autobus":"no"}]}') = '{"ok":true}'::jsonb;
  assert exists (select from boda.avisos where personas @> '[{"anterior":true,"asiste":false}]');
  assert exists (select from boda.avisos where personas @> '[{"anterior":false,"asiste":true}]');
  perform set_config('request.headers','{"x-boda-clave":"incorrecta"}',true);
  begin
    perform public.avisos_boda();
    raise exception 'Se aceptó una clave incorrecta';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.headers',(select jsonb_build_object('x-boda-clave',clave)::text from boda.acceso_avisos),true);
end $$;
set local role anon;
do $$ declare aviso uuid;
begin
  assert jsonb_array_length(public.avisos_boda())=5;
  aviso := (public.avisos_boda()->0->>'id')::uuid;
  perform public.avisos_boda(aviso);
  perform public.avisos_boda(aviso);
  assert jsonb_array_length(public.avisos_boda())=4;
end $$;
rollback;
