import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-500-italic.css'
import '@fontsource/cormorant-garamond/latin-600.css'
import './style.css'
import { boda } from './boda'

const [a, b] = boda.nombres
const fecha = new Date(boda.fecha + 'T12:00:00').toLocaleDateString('es-ES', { dateStyle: 'long' })
document.title = a + ' y ' + b + ' · Nuestra boda'

const objetivo = Date.parse(boda.fecha + 'T12:30:00+02:00')

function segundosRestantes() {
  return Math.max(0, Math.ceil((objetivo - Date.now()) / 1000))
}

function CuentaAtras() {
  const [total, actualizar] = React.useState(segundosRestantes)
  React.useEffect(() => {
    const intervalo = setInterval(() => {
      const segundos = segundosRestantes()
      actualizar(segundos)
      if (!segundos) clearInterval(intervalo)
    }, 1000)
    return () => clearInterval(intervalo)
  }, [])

  const unidades = [
    ['Días', Math.floor(total / 86400)],
    ['Horas', Math.floor(total / 3600) % 24],
    ['Minutos', Math.floor(total / 60) % 60],
    ['Segundos', total % 60],
  ]
  return <div className="cuenta-atras" role="timer" aria-label="Tiempo hasta la boda">
    {unidades.map(([unidad, valor]) =>
      <div key={unidad}><strong>{String(valor).padStart(2, '0')}</strong> {unidad}</div>
    )}
  </div>
}

function Buscador() {
  const [texto, escribir] = React.useState('')
  const [elegido, elegir] = React.useState(null)
  const [opciones, mostrar] = React.useState([])
  const [mensaje, avisar] = React.useState('')
  const [familia, mostrarFamilia] = React.useState(null)

  React.useEffect(() => {
    if (!texto.trim()) return
    const control = new AbortController()
    const espera = setTimeout(async () => {
      try {
        const consulta = elegido ? 'familiaDe=' + elegido.id : 'q=' + encodeURIComponent(texto)
        const respuesta = await fetch('/api/invitados?' + consulta, { signal: control.signal })
        if (!respuesta.ok) throw new Error()
        const datos = await respuesta.json()
        if (control.signal.aborted) return
        if (elegido) return mostrarFamilia(datos)
        mostrar(datos)
        avisar(datos.length ? 'Selecciona tu nombre' : 'No hay coincidencias')
      } catch {
        if (!control.signal.aborted) avisar('No se pudo consultar la lista.')
      }
    }, elegido ? 0 : 150)
    return () => {
      clearTimeout(espera)
      control.abort()
    }
  }, [texto, elegido])

  function cambiar(valor, persona = null) {
    escribir(valor)
    elegir(persona)
    mostrarFamilia(null)
    mostrar([])
    avisar('')
  }

  return <>
    <label htmlFor="invitado">Tu nombre o apellido</label>
    <input id="invitado" type="search" autoComplete="off" autoFocus required
      placeholder="Empieza a escribir…" value={texto}
      onChange={evento => cambiar(evento.target.value)} />
    <input type="hidden" name="invitadoId" value={elegido?.id ?? ''} />
    <small role="status">{mensaje}</small>
    {opciones.length > 0 && <div className="sugerencias">
      {opciones.map(persona =>
        <button type="button" key={persona.id} onClick={() => cambiar(persona.nombre, persona)}>
          {persona.nombre}
        </button>
      )}
    </div>}
    {familia?.length > 0 && <fieldset className="familia">
      <legend>Confirmar asistencia también de:</legend>
      {familia.map(persona =>
        <label key={persona.id}>
          <input type="checkbox" name="familiares" value={persona.id} />
          {persona.nombre}
        </label>
      )}
    </fieldset>}
    <button className="boton" disabled={!elegido || familia === null}>Siguiente</button>
  </>
}

function App() {
  const formulario = React.useRef(null)
  const abrirFormulario = () => formulario.current.showModal()

  return <main>
    <header>
      <span>{a[0]} &amp; {b[0]}</span>
    </header>
    <section className="portada">
      <div className="invitacion">
        <small>¡Nos casamos!</small>
        <h1>{a}<em>&amp;</em>{b}</h1>
        <time dateTime={boda.fecha}>{fecha}</time>
        <small>{boda.ciudad}</small>
        <a className="boton" href="#asistencia">Confirma tu asistencia</a>
      </div>
      <CuentaAtras />
    </section>
    <section id="asistencia">
      <div className="texto-asistencia">
        <h2><button onClick={abrirFormulario} aria-haspopup="dialog">Confirma tu asistencia</button></h2>
      </div>
    </section>
    <dialog ref={formulario} aria-labelledby="titulo-asistencia">
      <form method="dialog">
        <h2 id="titulo-asistencia">Confirma tu asistencia</h2>
        {import.meta.env.DEV ? <Buscador /> : <p>Pronto podrás confirmar tu asistencia.</p>}
        <button type="button" className="cerrar" aria-label="Cerrar" onClick={() => formulario.current.close()}>×</button>
      </form>
    </dialog>
    <section id="programa">
      <small>{fecha}</small>
      {boda.programa.map(([hora, evento, lugar]) =>
        <article key={hora}>
          <time>{hora}</time>
          <div><h3>{evento}</h3>{lugar}</div>
        </article>)}
      <a href="#">Volver arriba ↑</a>
    </section>
  </main>
}

createRoot(document.getElementById('root')).render(<App />)
