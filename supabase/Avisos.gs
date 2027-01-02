// Proyecto privado de Google Apps Script. Configuración en Propiedades del script.
const PIE_PANEL = '\n\nPanel de administración\nhttps://moncholista.github.io/web-boda/#/admin'

function consultar_(props, entregado) {
  const { URL_SUPABASE, CLAVE_PUBLICA, CLAVE_AVISOS } = props
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(URL_SUPABASE) ||
      !CLAVE_PUBLICA || !CLAVE_AVISOS) throw new Error('Revisa las propiedades del script')
  const respuesta = UrlFetchApp.fetch(URL_SUPABASE + '/rest/v1/rpc/avisos_boda', {
    method: 'post',
    headers: { apikey: CLAVE_PUBLICA, 'x-boda-clave': CLAVE_AVISOS },
    contentType: 'application/json',
    payload: JSON.stringify({ entregado: entregado || null }),
    followRedirects: false,
    muteHttpExceptions: true
  })
  const estado = respuesta.getResponseCode()
  if (estado !== 200) throw new Error('Error de Supabase ' + estado)
  return JSON.parse(respuesta.getContentText())
}

function dieta_(datos) {
  if (datos === undefined) return 'Sin datos en este aviso'
  if (!datos) return 'Sin restricciones indicadas'
  const opciones = []
  if (datos.celiaco) opciones.push('Celiaquía')
  if (datos.lactosa) opciones.push('Intolerancia a la lactosa')
  if (datos.vegetariano) opciones.push('Menú vegetariano')
  if (datos.alergia) opciones.push('Alergias: ' + datos.alergia)
  if (datos.otros) opciones.push('Otros: ' + datos.otros)
  return opciones.join(' · ') || 'Sin restricciones indicadas'
}

function enviar_(destino, aviso) {
  const personas = aviso.personas
  const estado = asiste => asiste ? 'Asiste' : 'No asiste'
  const asunto = personas[0].anterior === null ? 'Nueva respuesta' : 'Respuesta actualizada'
  const trayectos = { ambos: 'Ida y vuelta', ida: 'Solo ida', vuelta: 'Solo vuelta', no: 'Sin autobús' }
  const lineas = personas.map(p => {
    const previo = p.anterior !== null && p.anterior !== p.asiste ? estado(p.anterior) + ' → ' : ''
    const nombre = p.nombre + ' — ' + previo + estado(p.asiste)
    if (!p.asiste) return nombre
    const busPrevio = p.autobusAnterior && p.autobusAnterior !== p.autobus
      ? trayectos[p.autobusAnterior] + ' → ' : ''
    const dieta = p.anterior && p.cambioAlimentacion ? 'Alimentación actualizada' : 'Alimentación'
    return [nombre, 'Autobús: ' + busPrevio + trayectos[p.autobus],
      dieta + ': ' + dieta_(p.alimentacion)].join('\n')
  })
  if (personas.length > 1) {
    const asistentes = personas.filter(p => p.asiste)
    const plazas = sentido => asistentes.filter(p => p.autobus === sentido || p.autobus === 'ambos').length
    const resumen = ['Resumen de esta respuesta',
      'Asisten: ' + asistentes.length + ' · No asisten: ' + (personas.length - asistentes.length),
      'Plazas de autobús · Ida: ' + plazas('ida') + ' · Vuelta: ' + plazas('vuelta')]
    if (asistentes.every(p => p.alimentacion !== undefined)) {
      resumen.push('Con necesidades alimentarias: ' +
        asistentes.filter(p => Object.keys(p.alimentacion || {}).length > 0).length)
    }
    lineas.push(resumen.join('\n'))
  }
  const fecha = Utilities.formatDate(new Date(aviso.fecha), 'Europe/Madrid', 'dd/MM/yyyy HH:mm')
  MailApp.sendEmail(destino, 'Boda · ' + asunto + ' · ' + personas[0].nombre,
    lineas.join('\n\n') + '\n\n' + fecha + ' (Madrid)' + PIE_PANEL)
}

function enviarAvisos() {
  const bloqueo = LockService.getScriptLock()
  if (!bloqueo.tryLock(1000)) return
  try {
    const almacen = PropertiesService.getScriptProperties()
    const props = almacen.getProperties()
    const destino = props.DESTINOS || Session.getEffectiveUser().getEmail()
    // Si falló la confirmación después de enviar, repetir solo la confirmación.
    if (props.ENVIADO) {
      consultar_(props, props.ENVIADO)
      almacen.deleteProperty('ENVIADO')
    }
    for (const aviso of consultar_(props)) {
      if (MailApp.getRemainingDailyQuota() < destino.split(',').length) break
      enviar_(destino, aviso)
      almacen.setProperty('ENVIADO', aviso.id)
      consultar_(props, aviso.id)
      almacen.deleteProperty('ENVIADO')
    }
  } finally {
    bloqueo.releaseLock()
  }
}

function activar() {
  const props = PropertiesService.getScriptProperties().getProperties()
  consultar_(props)
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Boda · Prueba de conexión',
    'La conexión con Supabase funciona. Los avisos se consultarán cada cinco minutos.' + PIE_PANEL)
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'enviarAvisos')) {
    ScriptApp.newTrigger('enviarAvisos').timeBased().everyMinutes(5).create()
  }
}
