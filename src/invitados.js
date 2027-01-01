const url = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const remoto = Boolean(url && clave)

export async function invitados(datos, signal) {
  const headers = { 'Content-Type': 'application/json' }
  if (remoto) {
    return fetch(url + '/rest/v1/rpc/invitacion_boda', {
      method: 'POST', headers: { ...headers, apikey: clave },
      body: JSON.stringify({ solicitud: datos }), signal,
    })
  }
  if (!import.meta.env.DEV || url || clave) throw Error('Configuración incompleta de Supabase')
  if (!datos.accion) return fetch('/api/invitados?' + new URLSearchParams(datos), { signal })
  return fetch('/api/invitados', { method: 'POST', headers, body: JSON.stringify(datos), signal })
}
