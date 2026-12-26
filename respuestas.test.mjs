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
  const { codigo } = enviar({ accion: 'crear', respuestas })
  assert.equal(db.respondido(1), true)
  assert.throws(() => enviar({ accion: 'crear', respuestas }))
  assert.throws(() => enviar({ accion: 'consultar', codigo: 'incorrecto' }))
  const leer = () => enviar({ accion: 'consultar', codigo, id: 2 }).personas
  const personas = leer()
  assert.deepEqual(personas.map(p => p.asiste), [false, true])
  personas[0].asiste = true
  const cambio = { accion: 'editar', respuestas: personas, codigo }
  assert.throws(() => enviar({ ...cambio, codigo: 'incorrecto' }))
  enviar(cambio)
  assert.throws(() => enviar(cambio))
  assert.deepEqual(leer().map(p => p.asiste), [true, true])
})
