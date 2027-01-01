# Nuestra boda

Con Node.js 24 o 26, ejecuta `npm.cmd ci` y luego `npm.cmd run dev` en PowerShell.
Edita los datos de ejemplo en src/boda.js. Comprueba el resultado con
`npm.cmd run build` y `npm.cmd run preview`.

## Publicación manual

Sube main a GitHub. En Settings → Pages selecciona GitHub Actions.
En Actions → Publicar en GitHub Pages pulsa Run workflow sobre main.
Repite ese último paso para publicar cambios. Evita incluir datos privados de invitados.

## Confirmaciones con Supabase

1. Crea un proyecto dedicado en https://supabase.com/dashboard. Deja activa la Data API para
   el esquema public. Mantén el esquema boda fuera de los esquemas expuestos.
2. Ejecuta una vez en SQL Editor cada archivo de supabase/migrations en orden numérico.
   Ejecuta supabase/prueba.sql en una sola operación para comprobar permisos, altas y edición.
   La prueba usa identificadores negativos y deshace los cambios.
3. Ejecuta `npm.cmd run invitados` para generar `privado/importar-invitados.sql`
   desde `privado/invitados.json`. Ejecuta el SQL completo en SQL Editor y comprueba
   los totales. Conserva los identificadores y convierte `familiaId` en `familia_id`.
   Ambos archivos contienen datos personales y deben quedarse fuera de Git.
   Repite el proceso para añadir personas sin cambiar los IDs existentes.
   Si hay filas ajenas a la lista, nombres distintos o familias cambiadas, la importación
   se cancela. Revisa `boda.resumen` antes de corregir las diferencias.
   Las respuestas locales de SQLite no se importan.
4. En GitHub → Settings → Secrets and variables → Actions → Variables, crea
   `VITE_SUPABASE_URL` con la URL del proyecto y `VITE_SUPABASE_PUBLISHABLE_KEY`
   con su clave pública sb_publishable_… (Connect en Supabase). Ambos valores serán
   públicos. Nunca uses la contraseña, service_role ni una clave sb_secret_…
5. Publica de nuevo desde Actions. Para probar en local, define esas dos variables en
   .env.local y reinicia Vite. Con ambas variables las escrituras van al proyecto real.
   Sin ellas, el desarrollo usa SQLite y la web publicada muestra el aviso de espera.

Para consultar las respuestas desde SQL Editor con la cuenta propietaria, ejecuta

```sql
select * from boda.resumen order by familia_id, nombre;
```

La función pública permite buscar nombres, ver familiares, consultar asistencia y autobús
y cambiar respuestas sin comprobar la identidad. No devuelve la alimentación guardada,
pero permite sustituirla o borrarla. Compartir la URL no limita el acceso a invitados.
Para desactivar el acceso público de inmediato, ejecuta en SQL Editor

```sql
revoke execute on function public.invitacion_boda(jsonb) from anon;
```
