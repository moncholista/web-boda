import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'

export function abrirRespuestas(ruta) {
  const db = new DatabaseSync(ruta)
  db.exec(`
    CREATE TABLE IF NOT EXISTS familias (id INTEGER PRIMARY KEY, codigo TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS respuestas (
      invitado INTEGER PRIMARY KEY, familia INTEGER NOT NULL,
      asiste INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1
    );
  `)
  const buscar = db.prepare('SELECT * FROM respuestas WHERE invitado = ?')
  const error = mensaje => { throw new Error(mensaje) }

  function procesar(lista, { id, accion, codigo, respuestas }) {
    const principal = lista.find(p => p.id === id)
    if (!principal?.familiaId) error('Selecciona un invitado de la lista.')
    const grupo = principal.familiaId
    const miembros = lista.filter(p => p.familiaId === grupo)
    const clave = db.prepare('SELECT codigo FROM familias WHERE id = ?').get(grupo)?.codigo
    const existe = buscar.get(id)
    if (accion === 'editar' || accion === 'consultar') {
      if (!existe || !clave || clave !== codigo) error('Comprueba el código de edición de tu familia.')
      if (accion === 'consultar') {
        return { personas: miembros.flatMap(({ id, nombre }) => {
          const dato = buscar.get(id)
          return dato?.familia === grupo ? [{ id, nombre, asiste: !!dato.asiste, version: dato.version }] : []
        }) }
      }
    } else if (accion !== 'crear' || existe) {
      error('Ya hay una respuesta. Vuelve a seleccionar tu nombre para editarla.')
    }

    if (!Array.isArray(respuestas) || !respuestas.some(r => r.id === id) ||
        new Set(respuestas.map(r => r.id)).size !== respuestas.length) error('Revisa la selección.')
    const nueva = clave ?? randomBytes(6).toString('hex')
    if (!clave) db.prepare('INSERT INTO familias VALUES (?, ?)').run(grupo, nueva)
    for (const r of respuestas) {
      if (!miembros.some(p => p.id === r.id) || typeof r.asiste !== 'boolean') error('Respuesta no válida.')
      if (accion === 'crear') {
        if (buscar.get(r.id)) error('Alguien ya ha respondido. Vuelve a seleccionar tu nombre.')
        db.prepare('INSERT INTO respuestas (invitado, familia, asiste) VALUES (?, ?, ?)').run(r.id, grupo, Number(r.asiste))
      } else {
        const cambio = db.prepare('UPDATE respuestas SET asiste = ?, version = version + 1 WHERE invitado = ? AND familia = ? AND version = ?')
          .run(Number(r.asiste), r.id, grupo, r.version)
        if (!cambio.changes) error('Las respuestas han cambiado. Vuelve a abrir el formulario.')
      }
    }
    return { codigo: clave ? null : nueva }
  }

  return {
    respondido: id => !!buscar.get(id),
    cerrar: () => db.close(),
    guardar(lista, datos) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const resultado = procesar(lista, datos)
        db.exec('COMMIT')
        return resultado
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  }
}
