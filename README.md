# Nuestra boda

Con Node.js 24 o 26, ejecuta `npm.cmd ci` y luego `npm.cmd run dev` en PowerShell.
Edita los datos de ejemplo en src/boda.js. Comprueba el resultado con
`npm.cmd run build` y `npm.cmd run preview`.

## Publicación manual

Sube main a GitHub. En Settings → Pages selecciona GitHub Actions.
En Actions → Publicar en GitHub Pages pulsa Run workflow sobre main.
Repite ese último paso para publicar cambios. Evita incluir datos privados de invitados.
