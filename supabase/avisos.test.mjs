import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

test('aviso familiar, reintento de confirmación y cuota agotada', () => {
  const props = { URL_SUPABASE: 'https://test.supabase.co', CLAVE_PUBLICA: 'publica',
    CLAVE_AVISOS: 'privada', DESTINOS: 'a@example.com,b@example.com' }
  const cola = [
    { id: 'a', personas: [
      { nombre: 'Ana', anterior: null, asiste: true, autobus: 'ida' },
      { nombre: 'Luis', anterior: null, asiste: false }
    ] },
    { id: 'b', personas: [{ nombre: 'Luis', anterior: false, asiste: true, autobus: 'no' }] }
  ]
  const enviados = []
  let cuota = 2
  let fallo = true
  const contexto = {
    PropertiesService: { getScriptProperties: () => ({
      getProperties: () => ({ ...props }),
      setProperty: (k, v) => { props[k] = v },
      deleteProperty: k => delete props[k]
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { formatDate: () => '01/01/2027 12:00' },
    MailApp: { getRemainingDailyQuota: () => cuota, sendEmail: (...args) => enviados.push(args) },
    UrlFetchApp: { fetch(url, opciones) {
      assert.equal(opciones.headers['x-boda-clave'], 'privada')
      const { entregado } = JSON.parse(opciones.payload)
      if (entregado && fallo) return { getResponseCode: () => 503 }
      if (entregado) assert.equal(cola.shift().id, entregado)
      return { getResponseCode: () => 200, getContentText: () => JSON.stringify(cola) }
    } }
  }
  runInNewContext(readFileSync(new URL('./Avisos.gs', import.meta.url), 'utf8'), contexto)
  assert.throws(() => contexto.enviarAvisos(), /503/)
  assert.match(enviados[0][2], /Ana — Asiste\nLuis — No asiste\n\nAutobús en esta respuesta: 1/)
  fallo = false
  cuota = 1
  contexto.enviarAvisos()
  assert.equal(cola.length, 1)
  assert.equal(enviados.length, 1)
  cuota = 2
  contexto.enviarAvisos()
  assert.equal(enviados.length, 2)
  assert.match(enviados[1][2], /Luis — No asiste → Asiste/)
  assert.equal(cola.length, 0)
})
