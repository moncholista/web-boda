// Proyecto privado de Google Apps Script. Configuración en Propiedades del script.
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

function enviar_(destino, aviso) {
  const personas = aviso.personas
  const estado = asiste => asiste ? 'Asiste' : 'No asiste'
  const asunto = personas[0].anterior === null ? 'Nueva respuesta' : 'Cambio de asistencia'
  const lineas = personas.map(p => {
    const previo = p.anterior === null ? '' : estado(p.anterior) + ' → '
    return p.nombre + ' — ' + previo + estado(p.asiste)
  })
  const bus = personas.filter(p => p.autobus && p.autobus !== 'no').length
  const fecha = Utilities.formatDate(new Date(aviso.fecha), 'Europe/Madrid', 'dd/MM/yyyy HH:mm')
  MailApp.sendEmail(destino, 'Boda · ' + asunto + ' · ' + personas[0].nombre,
    lineas.join('\n') + '\n\nAutobús en esta respuesta: ' + bus + '\n' + fecha + ' (Madrid)')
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
    'La conexión con Supabase funciona. Los avisos se consultarán cada cinco minutos.')
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'enviarAvisos')) {
    ScriptApp.newTrigger('enviarAvisos').timeBased().everyMinutes(5).create()
  }
}
