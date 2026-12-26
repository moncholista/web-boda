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

// Solo para probar la interfaz. La lista real deberá proceder del servidor.
const invitados = import.meta.env.DEV ? [
  { id: 'demo-1', nombre: 'Ana García' },
  { id: 'demo-2', nombre: 'Pablo López' },
] : []

function App() {
  const formulario = React.useRef(null)
  const abrirFormulario = () => formulario.current.showModal()

  return <main>
    <header>
      <span>{a[0]} &amp; {b[0]}</span>
      <a href="#asistencia">Confirma tu asistencia</a>
    </header>
    <section className="portada">
      <div className="invitacion">
        <small>¡Nos casamos!</small>
        <h1>{a}<em>&amp;</em>{b}</h1>
        <time dateTime={boda.fecha}>{fecha}</time>
        <small>{boda.ciudad}</small>
        <button className="boton" onClick={abrirFormulario} aria-haspopup="dialog">Confirma tu asistencia</button>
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
        {invitados.length ? <>
          <label htmlFor="invitado">Selecciona tu nombre</label>
          <select id="invitado" name="invitadoId" defaultValue="" required autoFocus
            aria-describedby="aviso-invitados">
            <option value="" disabled>Elige tu nombre</option>
            {invitados.map(({ id, nombre }) =>
              <option key={id} value={id}>{nombre}</option>
            )}
          </select>
          <small id="aviso-invitados">Prueba con nombres ficticios. La selección no se guarda.</small>
          <button className="boton">Listo</button>
        </> : <p>Pronto podrás confirmar tu asistencia.</p>}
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
