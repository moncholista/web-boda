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

## Panel privado de confirmaciones

1. Ejecuta una sola vez `supabase/migrations/20270102000100_admin.sql` en SQL Editor si
   todavía no has aplicado esta migración. El panel empieza sin usuarios autorizados.
2. En Supabase → Authentication → Users → Add user → Create new user, crea tu
   cuenta con correo y contraseña. Confirma tu correo o marca Auto Confirm User
   si es tu dirección. Si ya tienes una cuenta confirmada en este proyecto, úsala.
   Copia su User UID. Es el identificador de la cuenta del proyecto.
3. En SQL Editor, sustituye el texto entre comillas por ese UID y ejecuta

```sql
insert into boda.administrador (usuario)
values ('PEGA_AQUI_EL_UID')
on conflict (unico) do update set usuario = excluded.usuario;
```

Solo puede haber una cuenta autorizada. Repetir la consulta con otro UID sustituye
el acceso anterior. No guardes el correo, la contraseña ni el UID en Git.

Abre http://localhost:5173/#/admin para probar con Vite y .env.local.
Tras publicar, usa https://moncholista.github.io/web-boda/#/admin y guarda la URL
en favoritos. No hay enlace desde la invitación. La sesión se mantiene en memoria,
por lo que al recargar la página tendrás que entrar de nuevo.

Los totales corresponden a toda la lista. Los filtros afectan al listado y al Excel.
Usa Actualizar para consultar los últimos cambios o espera un minuto con el panel
visible. Los archivos descargados pueden incluir alergias y otros datos personales.
El panel solo permite consultar y exportar. El formulario público conserva los
permisos descritos en el apartado anterior.

## Avisos de asistencia por Gmail

Si ya recibes avisos de asistencia, actualiza el código del mismo proyecto de
Apps Script y ejecuta solo [20270102000300_avisos_completos.sql](supabase/migrations/20270102000300_avisos_completos.sql)
en SQL Editor. Conserva el activador y las propiedades. Los avisos ya pendientes
no incluyen datos alimentarios. Limita los destinatarios a quienes necesiten
conocer las alergias y demás necesidades de los invitados.

Para una instalación nueva sigue estos pasos.

1. Si solo aplicaste las tres primeras migraciones, ejecuta
   [20270102000200_avisos.sql](supabase/migrations/20270102000200_avisos.sql)
   y después la migración de avisos completos indicada arriba en SQL Editor de Supabase.
   Si ya aplicaste todas las migraciones, continúa con el paso 2.
   No se envían respuestas anteriores. No hace falta volver a publicar la web.
2. Ejecuta en SQL Editor `select clave from boda.acceso_avisos;` y copia el resultado.
   Esta clave permite leer y eliminar avisos. Nunca la pongas en Vite, Git ni en el chat.
3. Entra en [Apps Script](https://script.google.com/home) con tu Gmail y crea un proyecto
   privado. Sustituye el código inicial por [Avisos.gs](supabase/Avisos.gs) y guarda.
4. En Configuración del proyecto → Propiedades del script añade y guarda

   | Propiedad | Valor |
   | --- | --- |
   | `CLAVE_AVISOS` | Resultado privado del paso 2 |
   | `URL_SUPABASE` | Valor de `VITE_SUPABASE_URL` sin barra final |
   | `CLAVE_PUBLICA` | Valor de `VITE_SUPABASE_PUBLISHABLE_KEY` |
   | `DESTINOS` | Opcional. Una o dos direcciones separadas por coma. Si se omite, se usa tu cuenta |

   Si usas la copia local preconfigurada `privado/Avisos.gs`, solo necesitas
   `CLAVE_AVISOS`. Los editores del proyecto pueden leer las propiedades.
5. En Editor selecciona `activar`, pulsa Ejecutar y autoriza con tu cuenta.
   Comprueba que recibes la prueba de conexión y que aparece un activador para
   `enviarAvisos`. Usa un único proyecto de Apps Script por base de datos.
   Puedes ejecutar `enviarAvisos` a mano para procesar los pendientes al momento.

Cada cinco minutos se procesan hasta 20 formularios. El correo agrupa nombres,
asistencia, trayecto y alimentación por persona, con la hora de Madrid. En respuestas
de grupo se incluyen todos los invitados del envío y se resumen asistencia, plazas
por trayecto y personas con necesidades alimentarias. Una edición individual avisa
solo de esa persona si cambia la asistencia, el autobús o la alimentación. Si se agota la
[cuota de Google](https://developers.google.com/apps-script/guides/services/quotas),
los pendientes esperan. Revisa Ejecuciones en Apps Script si hay errores y consulta
`select count(*) from boda.avisos;` para ver la cola. Tras el envío se elimina el aviso.
Una interrupción justo entre el envío y el registro local podría repetir un correo.

Para pausar los envíos elimina el activador en Apps Script. La cola seguirá acumulando
avisos. Para renovar la clave ejecuta `update boda.acceso_avisos set clave = default returning clave;`
y actualiza `CLAVE_AVISOS`. Las pruebas locales se ejecutan con
`node --test supabase/avisos.test.mjs` y la prueba SQL del apartado de Supabase.
