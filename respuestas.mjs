import { DatabaseSync } from 'node:sqlite'

function alimentacion(valor) {
  const datos = {}
  for (const campo of ['celiaco', 'lactosa', 'vegetariano']) {
    if (valor[campo] === true) datos[campo] = true
  }
  for (const campo of ['alergia', 'otros']) {
    const texto = valor[campo]
    if (texto === undefined) continue
    if (typeof texto !== 'string' || !texto.trim() || texto.length > 300) throw new Error('Completa los detalles de alimentación.')
    datos[campo] = texto.trim()
  }
  return JSON.stringify(datos)
}

export function abrirRespuestas(ruta) {
  const db = new DatabaseSync(ruta)
  db.exec(`
    CREATE TABLE IF NOT EXISTS respuestas (
      invitado INTEGER PRIMARY KEY, familia INTEGER NOT NULL,
      asiste INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1
    );
  `)
  if (!db.prepare('PRAGMA table_info(respuestas)').all().some(c => c.name === 'alimentacion')) {
    db.exec('ALTER TABLE respuestas ADD COLUMN alimentacion TEXT')
  }
  if (!db.prepare('PRAGMA table_info(respuestas)').all().some(c => c.name === 'autobus')) {
    db.exec('ALTER TABLE respuestas ADD COLUMN autobus TEXT')
  }
  const buscar = db.prepare('SELECT * FROM respuestas WHERE invitado = ?')
  const error = mensaje => { throw new Error(mensaje) }

  function procesar(lista, { id, accion, respuestas }) {
    const principal = lista.find(p => p.id === id)
    if (!principal?.familiaId) error('Selecciona un invitado de la lista.')
    const grupo = principal.familiaId
    const miembros = lista.filter(p => p.familiaId === grupo)
    const existe = buscar.get(id)
    if (accion === 'editar' || accion === 'consultar') {
      if (existe?.familia !== grupo) error('No hay respuesta para esta persona.')
      if (accion === 'consultar') {
        return { personas: [{ id, nombre: principal.nombre, asiste: !!existe.asiste, version: existe.version, autobus: existe.autobus }] }
      }
      if (respuestas?.length !== 1) error('Edita solo la respuesta del invitado seleccionado.')
    } else if (accion !== 'crear' || existe) {
      error('Ya hay una respuesta. Vuelve a seleccionar tu nombre para editarla.')
    }

    if (!Array.isArray(respuestas) || !respuestas.some(r => r.id === id) ||
        new Set(respuestas.map(r => r.id)).size !== respuestas.length) error('Revisa la selección.')
    for (const r of respuestas) {
      if (!miembros.some(p => p.id === r.id) || typeof r.asiste !== 'boolean') error('Respuesta no válida.')
      const dieta = !r.asiste ? null : r.alimentacion === undefined
        ? (accion === 'editar' ? existe.alimentacion : null)
        : alimentacion(r.alimentacion)
      const autobus = r.asiste ? r.autobus : null
      if (r.asiste && !['no', 'ida', 'vuelta', 'ambos'].includes(autobus)) error('Selecciona el trayecto de autobús o indica que no lo necesitas.')
      if (accion === 'crear') {
        if (buscar.get(r.id)) error('Alguien ya ha respondido. Vuelve a seleccionar tu nombre.')
        db.prepare('INSERT INTO respuestas (invitado, familia, asiste, alimentacion, autobus) VALUES (?, ?, ?, ?, ?)').run(r.id, grupo, Number(r.asiste), dieta, autobus)
      } else {
        const cambio = db.prepare('UPDATE respuestas SET asiste = ?, alimentacion = ?, autobus = ?, version = version + 1 WHERE invitado = ? AND familia = ? AND version = ?')
          .run(Number(r.asiste), dieta, autobus, r.id, grupo, r.version)
        if (!cambio.changes) error('Las respuestas han cambiado. Vuelve a abrir el formulario.')
      }
    }
    return { ok: true }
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
