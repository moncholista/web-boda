import React, { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { remoto } from './invitados'
import './admin.css'

const trayectos = { ambos: 'Ida y vuelta', ida: 'Solo ida', vuelta: 'Solo vuelta', no: 'Sin autobús' }
const dietas = { celiaco: 'Celíaco', lactosa: 'Intolerancia a la lactosa', vegetariano: 'Vegetariano', alergia: 'Alergias', otros: 'Otros' }
const estados = ['Asiste', 'No asiste', 'Pendiente']
const normalizar = s => s.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const fecha = valor => valor ? new Date(valor).toLocaleString('es-ES', {
  timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short',
}) : ''

async function exportar(filas) {
  const { default: escribir } = await import('write-excel-file')
  const titulos = ['Familia', 'Nombre', 'Estado', 'Autobús', ...Object.values(dietas), 'Actualizado']
  const datos = filas.map(p => [
    p.familia_id, p.nombre, p.estado, trayectos[p.autobus],
    ...Object.keys(dietas).map(k => p[k] === 'true' ? 'Sí' : p[k]), fecha(p.actualizado),
  ].map(valor => ({ type: String, value: String(valor ?? '') })))
  await escribir([titulos.map(value => ({ value, fontWeight: 'bold' })), ...datos], {
    fileName: 'respuestas-boda.xlsx', stickyRowsCount: 1,
    columns: [10, 30, 16, 18, 12, 30, 16, 40, 40, 22].map(width => ({ width })),
  })
}

function Panel({ lista, salir, actualizar, cargando, hora }) {
  const [buscar, cambiar] = useState('')
  const [filtros, filtrar] = useState({})
  const [error, avisar] = useState('')
  const [descargando, descargar] = useState(false)
  const opciones = {
    estado: ['Todos los estados', Object.fromEntries(estados.map(e => [e, e]))],
    autobus: ['Todo el transporte', trayectos],
    dieta: ['Toda la alimentación', dietas],
  }
  const visibles = lista.filter(p =>
    normalizar(p.nombre).includes(normalizar(buscar)) &&
    (!filtros.estado || p.estado === filtros.estado) &&
    (!filtros.autobus || p.autobus === filtros.autobus) &&
    (!filtros.dieta || p[filtros.dieta]))
  const contar = fn => lista.filter(fn).length
  const totales = [
    ['Invitados', lista.length], ['Asisten', contar(p => p.estado === 'Asiste')],
    ['No asisten', contar(p => p.estado === 'No asiste')], ['Pendientes', contar(p => p.estado === 'Pendiente')],
  ]

  async function guardar() {
    descargar(true)
    avisar('')
    try { await exportar(visibles) }
    catch { avisar('No se pudo descargar el Excel. Vuelve a intentarlo.') }
    finally { descargar(false) }
  }

  return <>
    <div className="acciones">
      <small>Actualizado a las {hora}</small>
      <button disabled={cargando} onClick={actualizar}>{cargando ? 'Actualizando…' : 'Actualizar'}</button>
      <button onClick={salir}>Cerrar sesión</button>
    </div>
    <h1>Confirmaciones</h1>
    <div className="totales">{totales.map(([titulo, n]) =>
      <div key={titulo}><strong>{n}</strong>{titulo}</div>)}</div>
    <div className="desglose">
      <div><h2>Autobús</h2>{Object.entries(trayectos).map(([k, texto]) =>
        <div key={k}>{texto}<b>{contar(p => p.autobus === k)}</b></div>)}</div>
      <div><h2>Alimentación</h2>{Object.entries(dietas).map(([k, texto]) =>
        <div key={k}>{texto}<b>{contar(p => p[k])}</b></div>)}</div>
    </div>
    <div className="filtros">
      <input type="search" aria-label="Buscar por nombre" placeholder="Buscar por nombre" value={buscar}
        onChange={e => cambiar(e.target.value)} />
      {Object.entries(opciones).map(([k, [titulo, valores]]) =>
        <select aria-label={titulo} key={k} value={filtros[k] ?? ''}
          onChange={e => filtrar({ ...filtros, [k]: e.target.value })}>
          <option value="">{titulo}</option>
          {Object.entries(valores).map(([v, texto]) => <option key={v} value={v}>{texto}</option>)}
        </select>)}
    </div>
    <div className="acciones">
      <span>{visibles.length} de {lista.length} invitados</span>
      <button className="boton" disabled={!visibles.length || descargando} onClick={guardar}>Exportar selección a Excel</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {!visibles.length && <p>No hay invitados con estos filtros.</p>}
    {visibles.map((p, i) => <React.Fragment key={p.id}>
      {visibles[i-1]?.familia_id !== p.familia_id && <h3>Familia {p.familia_id}</h3>}
      <div className="registro">
        <strong>{p.nombre}</strong>
        <span>{p.estado}</span>
        <span>{trayectos[p.autobus]}</span>
        <span>{Object.entries(dietas).filter(([k]) => p[k])
          .map(([k, titulo]) => ['alergia','otros'].includes(k) ? titulo + ': ' + p[k] : titulo).join(' · ')}</span>
        <small>{fecha(p.actualizado)}</small>
      </div>
    </React.Fragment>)}
  </>
}

export default function Admin() {
  const [lista, mostrar] = useState(null)
  const [aviso, avisar] = useState('')
  const [cargando, esperar] = useState(false)
  const [hora, marcar] = useState('')
  const [cliente] = useState(() => remoto && createClient(
    import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, detectSessionInUrl: false } },
  ))
  const peticion = React.useRef(null)

  function salir() {
    peticion.current?.abort()
    mostrar(null)
    esperar(false)
    avisar('')
    cliente.auth.signOut({ scope: 'local' }).catch(() => {})
  }

  async function cargar(evento) {
    evento?.preventDefault()
    if (peticion.current) return
    const control = new AbortController()
    peticion.current = control
    esperar(true)
    avisar('')
    try {
      if (evento) {
        const { email, password } = Object.fromEntries(new FormData(evento.currentTarget))
        const { error } = await cliente.auth.signInWithPassword({ email: email.trim(), password })
        if (error) return avisar('No se pudo iniciar sesión. Revisa el correo y la contraseña.')
      }
      const { data, error } = await cliente.rpc('resumen_boda').abortSignal(control.signal)
      if (control.signal.aborted) return
      if (error || !Array.isArray(data)) {
        salir()
        avisar(error?.code === '42501' ? 'Esta cuenta no tiene acceso al panel.' :
          'No se pudo consultar el panel. Comprueba la conexión y la configuración de Supabase.')
        return
      }
      mostrar(data)
      marcar(new Date().toLocaleTimeString('es-ES'))
    } catch {
      if (!control.signal.aborted) avisar('No se pudo conectar. Inténtalo de nuevo.')
    } finally {
      peticion.current = null
      esperar(false)
    }
  }

  useEffect(() => {
    document.title = 'Confirmaciones · Administración'
    document.documentElement.lang = 'es'
    return () => {
      peticion.current?.abort()
      if (cliente) cliente.auth.stopAutoRefresh()
    }
  }, [cliente])

  const conectado = lista !== null
  useEffect(() => {
    if (!conectado) return
    const refrescar = () => { if (!document.hidden) cargar() }
    const intervalo = setInterval(refrescar, 60000)
    document.addEventListener('visibilitychange', refrescar)
    return () => {
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', refrescar)
    }
  }, [conectado])

  return <main className="admin">
    {aviso && <p role="alert">{aviso}</p>}
    {!cliente ? <p>Falta configurar Supabase.</p> : conectado
      ? <Panel lista={lista} salir={salir} actualizar={() => cargar()} cargando={cargando} hora={hora} />
      : <form onSubmit={cargar}>
          <small>Acceso privado</small>
          <h1>Confirmaciones</h1>
          <label>Correo electrónico<input name="email" type="email" required autoComplete="username" /></label>
          <label>Contraseña<input name="password" type="password" required autoComplete="current-password" /></label>
          <button className="boton" disabled={cargando}>{cargando ? 'Entrando…' : 'Entrar'}</button>
        </form>}
  </main>
}
