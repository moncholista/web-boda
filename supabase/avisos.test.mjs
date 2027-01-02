import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

test('aviso familiar, reintento de confirmación y cuota agotada', () => {
  const props = { URL_SUPABASE: 'https://test.supabase.co', CLAVE_PUBLICA: 'publica',
    CLAVE_AVISOS: 'privada', DESTINOS: 'a@example.com,b@example.com' }
  const cola = [
    { id: 'a', personas: [
      { nombre: 'Ana', anterior: null, asiste: true, autobus: 'ida',
        alimentacion: { celiaco: true, lactosa: true, alergia: 'Nueces' } },
      { nombre: 'Luis', anterior: null, asiste: false },
      { nombre: 'Eva', anterior: null, asiste: true, autobus: 'ambos',
        alimentacion: { vegetariano: true, otros: 'Sin picante' } },
      { nombre: 'Paz', anterior: null, asiste: true, autobus: 'vuelta', alimentacion: {} }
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
  assert.match(enviados[0][2], /Ana — Asiste\nAutobús: Solo ida\nAlimentación: Celiaquía · Intolerancia a la lactosa · Alergias: Nueces/)
  assert.match(enviados[0][2], /Luis — No asiste\n\nEva — Asiste\nAutobús: Ida y vuelta\nAlimentación: Menú vegetariano · Otros: Sin picante/)
  assert.match(enviados[0][2], /Paz — Asiste\nAutobús: Solo vuelta\nAlimentación: Sin restricciones indicadas/)
  assert.match(enviados[0][2], /Asisten: 3 · No asisten: 1/)
  assert.match(enviados[0][2], /Con necesidades alimentarias: 2/)
  assert.match(enviados[0][2], /Ida: 2 · Vuelta: 2/)
  fallo = false
  cuota = 1
  contexto.enviarAvisos()
  assert.equal(cola.length, 1)
  assert.equal(enviados.length, 1)
  cuota = 2
  contexto.enviarAvisos()
  assert.equal(enviados.length, 2)
  assert.match(enviados[1][2], /Luis — No asiste → Asiste\nAutobús: Sin autobús\nAlimentación: Sin datos en este aviso/)
  assert.doesNotMatch(enviados[1][2], /Plazas/)
  assert.equal(cola.length, 0)
  for (const [, , cuerpo] of enviados) {
    assert.ok(cuerpo.endsWith('https://moncholista.github.io/web-boda/#/admin'))
  }
})

test('el correo de prueba incluye el enlace al panel', () => {
  let cuerpo
  const contexto = {
    PropertiesService: { getScriptProperties: () => ({ getProperties: () => ({}) }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'a@example.com' }) },
    MailApp: { sendEmail: (_, asunto, texto) => { cuerpo = texto } },
    ScriptApp: { getProjectTriggers: () => [{ getHandlerFunction: () => 'enviarAvisos' }] }
  }
  runInNewContext(readFileSync(new URL('./Avisos.gs', import.meta.url), 'utf8'), contexto)
  contexto.consultar_ = () => []
  contexto.activar()
  assert.ok(cuerpo.endsWith('https://moncholista.github.io/web-boda/#/admin'))
})
