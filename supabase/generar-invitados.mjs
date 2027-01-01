import { readFileSync, writeFileSync } from 'node:fs'

const origen = new URL('../privado/invitados.json', import.meta.url)
const destino = new URL('importar-invitados.sql', origen)
const lista = JSON.parse(readFileSync(origen, 'utf8').replace(/^\uFEFF/, ''))
if (!Array.isArray(lista) || !lista.length) throw Error('Se esperaba una lista de invitados no vacía.')

const entero = n => Number.isInteger(n) && n > 0 && n <= 2147483647
const ids = new Set()
const familias = new Set()
const filas = lista.map((persona, indice) => {
  const { id, familiaId, nombre } = persona ?? {}
  if (!entero(id) || ids.has(id) || !entero(familiaId) ||
      typeof nombre !== 'string' || !nombre.trim() || nombre.includes('\0')) {
    throw Error(`Revisa el registro ${indice + 1}: id único, familiaId y nombre obligatorios.`)
  }
  ids.add(id)
  familias.add(familiaId)
  return `  (${id}, ${familiaId}, '${nombre.replaceAll("'", "''")}')`
})

const sql = `-- Datos privados. Ejecutar el archivo completo en el SQL Editor de Supabase.
begin;
set local standard_conforming_strings = on;
create temporary table lista_boda (id integer primary key, familia_id integer, nombre text) on commit drop;
insert into lista_boda (id, familia_id, nombre) values
${filas.join(',\n')};

lock table boda.invitados in share row exclusive mode;
do $$
begin
  if exists (
    select from boda.invitados i left join lista_boda l using (id)
    where l.id is null or i.nombre <> l.nombre or i.familia_id <> l.familia_id
  ) then
    raise exception 'La tabla contiene invitados diferentes. Revisa los datos de prueba, los IDs y las familias antes de importar.';
  end if;
end $$;

insert into boda.invitados (id, familia_id, nombre)
select id, familia_id, nombre from lista_boda
on conflict (id) do nothing;

-- Mantener la secuencia de IDs automáticos por delante de los IDs importados.
select setval('boda.invitados_id_seq', greatest(
  (select max(id) from boda.invitados),
  (select last_value from boda.invitados_id_seq)
));
commit;

select count(*) as invitados, count(distinct familia_id) as familias from boda.invitados;
`
writeFileSync(destino, sql, 'utf8')
console.log(`privado/importar-invitados.sql generado con ${ids.size} invitados y ${familias.size} grupos.`)
