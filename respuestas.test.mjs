import { test } from 'node:test'
import assert from 'node:assert/strict'
import { abrirRespuestas } from './respuestas.mjs'

test('altas, edición y aislamiento de familias', t => {
  const db = abrirRespuestas(':memory:')
  t.after(() => db.cerrar())
  const lista = [1, 2, 3].map(id => ({ id, familiaId: id === 3 ? 2 : 1 }))
  const enviar = datos => db.guardar(lista, { id: 1, ...datos })
  const respuestas = [{ id: 1, asiste: false }, { id: 2, asiste: true, autobus: 'no' }]
  assert.throws(() => enviar({ accion: 'crear', respuestas: [...respuestas, { id: 3, asiste: true, autobus: 'no' }] }))
  assert.equal(db.respondido(1), false)
  enviar({ accion: 'crear', respuestas })
  assert.throws(() => enviar({ accion: 'crear', respuestas }))
  const leer = id => enviar({ accion: 'consultar', id }).personas
  assert.throws(() => leer(3))
  assert.deepEqual(leer(1).map(p => p.asiste), [false])
  assert.deepEqual(leer(2).map(p => p.asiste), [true])
  assert.throws(() => enviar({ accion: 'editar', respuestas: [...leer(1), ...leer(2)] }))
  const cambio = { accion: 'editar', respuestas: [{ ...leer(1)[0], asiste: true, autobus: 'no' }] }
  enviar(cambio)
  assert.throws(() => enviar(cambio))
  assert.equal(leer(1)[0].asiste, true)
  enviar({ accion: 'editar', id: 2, respuestas: [{ ...leer(2)[0], asiste: false }] })
  assert.equal(leer(2)[0].asiste, false)
  assert.equal(leer(1)[0].asiste, true)
})

test('alimentación individual, privacidad, edición y cambio a ausencia', async t => {
  const { DatabaseSync } = await import('node:sqlite')
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'boda-test-'))
  const ruta = join(dir, 'prueba.sqlite')
  const db = abrirRespuestas(ruta)
  const sql = new DatabaseSync(ruta)
  t.after(() => { db.cerrar(); sql.close(); rmSync(dir, { recursive: true }) })
  const lista = [1, 2].map(id => ({ id, familiaId: 1 }))
  const dieta = id => sql.prepare('SELECT alimentacion FROM respuestas WHERE invitado=?').get(id).alimentacion
  const enviar = (accion, respuestas) => db.guardar(lista, { id: 1, accion, respuestas })
  const alimentacion = { celiaco: true, alergia: 'Nueces', otros: 'Sin sal' }
  enviar('crear', [{ id: 1, asiste: true, autobus: 'no', alimentacion }, { id: 2, asiste: false, alimentacion }])
  assert.deepEqual(JSON.parse(dieta(1)), alimentacion)
  assert.equal(dieta(2), null)
  const leer = () => enviar('consultar').personas[0]
  assert.equal(leer().alimentacion, undefined)
  enviar('editar', [leer()])
  assert.deepEqual(JSON.parse(dieta(1)), alimentacion)
  assert.throws(() => enviar('editar', [{ ...leer(), alimentacion: { otros: ' ' } }]))
  enviar('editar', [{ ...leer(), alimentacion: { lactosa: true, vegetariano: true } }])
  assert.deepEqual(JSON.parse(dieta(1)), { lactosa: true, vegetariano: true })
  enviar('editar', [{ ...leer(), asiste: false }])
  assert.equal(dieta(1), null)
})

test('autobús individual, trayectos obligatorios y cambio a ausencia', t => {
  const db = abrirRespuestas(':memory:')
  t.after(() => db.cerrar())
  const lista = [1, 2].map(id => ({ id, familiaId: 1 }))
  const enviar = (accion, respuestas, id = 1) => db.guardar(lista, { id, accion, respuestas })
  const leer = id => enviar('consultar', undefined, id).personas[0]
  for (const autobus of [undefined, 'si', 'otro']) {
    assert.throws(() => enviar('crear', [{ id: 1, asiste: true, autobus }]))
  }
  enviar('crear', [{ id: 1, asiste: true, autobus: 'ida' }, { id: 2, asiste: true, autobus: 'vuelta' }])
  assert.equal(leer(1).autobus, 'ida')
  enviar('editar', [{ ...leer(1), autobus: 'ambos' }])
  assert.equal(leer(1).autobus, 'ambos')
  assert.equal(leer(2).autobus, 'vuelta')
  enviar('editar', [{ ...leer(1), asiste: false }])
  assert.equal(leer(1).autobus, null)
})
