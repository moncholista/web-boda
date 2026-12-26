import { test } from 'node:test'
import assert from 'node:assert/strict'
import { abrirRespuestas } from './respuestas.mjs'

test('altas, edición y aislamiento de familias', t => {
  const db = abrirRespuestas(':memory:')
  t.after(() => db.cerrar())
  const lista = [1, 2, 3].map(id => ({ id, familiaId: id === 3 ? 2 : 1 }))
  const enviar = datos => db.guardar(lista, { id: 1, ...datos })
  const respuestas = [{ id: 1, asiste: false }, { id: 2, asiste: true }]
  assert.throws(() => enviar({ accion: 'crear', respuestas: [...respuestas, { id: 3, asiste: true }] }))
  assert.equal(db.respondido(1), false)
  enviar({ accion: 'crear', respuestas })
  assert.throws(() => enviar({ accion: 'crear', respuestas }))
  const leer = id => enviar({ accion: 'consultar', id }).personas
  assert.throws(() => leer(3))
  assert.deepEqual(leer(1).map(p => p.asiste), [false])
  assert.deepEqual(leer(2).map(p => p.asiste), [true])
  assert.throws(() => enviar({ accion: 'editar', respuestas: [...leer(1), ...leer(2)] }))
  const cambio = { accion: 'editar', respuestas: [{ ...leer(1)[0], asiste: true }] }
  enviar(cambio)
  assert.throws(() => enviar(cambio))
  assert.equal(leer(1)[0].asiste, true)
  enviar({ accion: 'editar', id: 2, respuestas: [{ ...leer(2)[0], asiste: false }] })
  assert.equal(leer(2)[0].asiste, false)
  assert.equal(leer(1)[0].asiste, true)
})
