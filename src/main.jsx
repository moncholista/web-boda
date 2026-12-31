import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-500-italic.css'
import '@fontsource/cormorant-garamond/latin-600.css'
import '@fontsource/cormorant-garamond/latin-700.css'
import './style.css'
import { boda } from './boda'
import imagenTimeline from './assets/images/decor/TIMELINE.png'
import trayectoBus from './assets/images/decor/trayecto-bus.png'
import logo from './assets/images/decor/logo.png'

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

const opcionesMenu = [
  ['celiaco', 'Soy celíaco'],
  ['lactosa', 'Soy intolerante a la lactosa'],
  ['alergia', 'Soy alérgico a:', 'Indica los alimentos'],
  ['vegetariano', 'Soy vegetariano'],
  ['otros', 'Otros', 'Indica qué necesitas'],
]

function Alimentacion({ persona, actualizar }) {
  const { nombre, asiste, alimentacion } = persona
  function cambiar(campo, valor) {
    actualizar({ ...alimentacion, [campo]: valor })
  }

  return <fieldset className="familia respuesta menu">
    <legend>{nombre}</legend>
    {!asiste ? <small>No asistirá</small> : !alimentacion ? <>
      <small>Se mantendrá la información anterior.</small>
      <button type="button" onClick={() => actualizar({})}>Cambiar datos de alimentación</button>
    </> : <>
      <small>Marca todas las opciones que correspondan. Si ninguna se aplica, deja las casillas en blanco.</small>
      {opcionesMenu.map(([campo, titulo, detalle]) => {
        const marcado = alimentacion[campo] !== undefined
        return <div key={campo}>
          <label>
            <input type="checkbox" checked={marcado} onChange={e =>
              cambiar(campo, e.target.checked ? (detalle ? '' : true) : undefined)} />
            {titulo}
          </label>
          {detalle && marcado && <input type="text" required maxLength={300} pattern=".*\S.*"
            aria-label={detalle + ' para ' + nombre} placeholder={detalle}
            value={alimentacion[campo]} onChange={e => cambiar(campo, e.target.value)} />}
        </div>
      })}
      {persona.anterior && <small>Al guardar, estas opciones sustituirán a las anteriores.</small>}
    </>}
  </fieldset>
}

function Autobus({ persona, actualizar }) {
  const { id, nombre, autobus } = persona
  const necesita = Boolean(autobus && autobus !== 'no')
  return <fieldset className="familia respuesta transporte">
    <legend>{nombre}</legend>
    <div className="necesita-bus">
      <label><input type="radio" name={'bus-' + id} required checked={necesita}
        onChange={() => actualizar('si')} />Sí</label>
      <label><input type="radio" name={'bus-' + id} required checked={autobus === 'no'}
        onChange={() => actualizar('no')} />No</label>
    </div>
    {necesita && <>
      <fieldset className="familia">
        <legend>¿Qué trayecto necesitas?</legend>
        {[['ambos', 'Ida y vuelta (Ourense - Tomiño)'], ['ida', 'Sólo ida'], ['vuelta', 'Sólo vuelta']].map(([valor, texto]) =>
          <label key={valor}><input type="radio" name={'trayecto-' + id} required
            checked={autobus === valor} onChange={() => actualizar(valor)} />{texto}</label>
        )}
      </fieldset>
      {Object.entries(boda.autobus).map(([sentido, paradas]) =>
        (autobus === 'si' || autobus === 'ambos' || autobus === sentido) &&
        <div className="horarios" key={sentido}>
          <strong>{sentido === 'ida' ? 'Ida' : 'Vuelta'}</strong>
          {paradas.length ? paradas.map(({ hora, parada }) =>
            <div key={hora + parada}><time>{hora}</time> · {parada}</div>
          ) : <div>Horarios y paradas pendientes de confirmar.</div>}
        </div>
      )}
    </>}
  </fieldset>
}

function Buscador({ cerrar }) {
  const [paso, irA] = React.useState('asistencia')
  const [personas, preparar] = React.useState(null)
  const [guardado, terminar] = React.useState(null)
  const [ocupado, esperar] = React.useState(false)
  const [texto, escribir] = React.useState('')
  const [elegido, elegir] = React.useState(null)
  const [opciones, mostrar] = React.useState([])
  const [mensaje, avisar] = React.useState('')
  const [familia, mostrarFamilia] = React.useState(null)

  React.useEffect(() => {
    if (!texto.trim() || elegido?.respondido) return
    const control = new AbortController()
    const espera = setTimeout(async () => {
      try {
        const consulta = elegido ? 'familiaDe=' + elegido.id : 'q=' + encodeURIComponent(texto)
        const respuesta = await fetch('/api/invitados?' + consulta, { signal: control.signal })
        if (!respuesta.ok) throw new Error()
        const datos = await respuesta.json()
        if (control.signal.aborted) return
        if (elegido) return mostrarFamilia(datos.filter(p => !p.respondido))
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

  async function avanzar(evento) {
    evento.preventDefault()
    if (!elegido || ocupado) return
    const campos = new FormData(evento.currentTarget)
    if (!personas && !elegido.respondido) {
      if (!familia) return
      const ids = campos.getAll('familiares')
      preparar([elegido, ...familia.filter(p => ids.includes(String(p.id)))])
      return
    }
    if (personas && paso === 'asistencia') {
      preparar(personas.map(p => ({
        ...p, asiste: campos.get('asiste-' + p.id) === 'si',
        alimentacion: p.anterior ? p.alimentacion : p.alimentacion ?? {},
      })))
      irA('alimentacion')
      avisar('')
      return
    }
    if (paso === 'alimentacion' && personas.some(p => p.asiste)) {
      irA('autobus')
      return
    }
    esperar(true)
    avisar('')
    try {
      const accion = !personas ? 'consultar' : elegido.respondido ? 'editar' : 'crear'
      const respuestas = personas?.map(({ id, version, asiste, alimentacion, autobus }) => ({
        autobus: asiste ? autobus : null,
        id, version, asiste, alimentacion: asiste ? alimentacion : undefined,
      }))
      const resultado = await fetch('/api/invitados', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion, id: elegido.id, respuestas }),
      })
      const datos = await resultado.json()
      if (!resultado.ok) throw new Error(datos.error || 'No se pudo completar la operación.')
      if (accion === 'consultar') preparar(datos.personas.map(p => ({ ...p, anterior: p.asiste })))
      else terminar(datos)
    } catch (error) {
      avisar(error.message)
    } finally {
      esperar(false)
    }
  }

  if (guardado) return <>
    <p role="status">¡Gracias! Tus respuestas se han guardado.</p>
    <button className="boton" onClick={cerrar}>Cerrar</button>
  </>

  const guardar = elegido?.respondido ? 'Guardar cambios' : 'Guardar respuestas'
  if (paso === 'autobus') return <form className="paso-autobus" key="autobus" onSubmit={avanzar}>
    <h3>¿Necesitas autobús?</h3>
    {personas.filter(p => p.asiste).map(p => <Autobus key={p.id} persona={p}
      actualizar={autobus => preparar(lista => lista.map(item =>
        item.id === p.id ? { ...item, autobus } : item))} />)}
    <small role="alert">{mensaje}</small>
    <button className="boton" disabled={ocupado}>{guardar}</button>
    <button type="button" disabled={ocupado} onClick={() => { irA('alimentacion'); avisar('') }}>Volver</button>
  </form>

  if (paso === 'alimentacion') return <form className="paso-alimentacion" key="alimentacion" onSubmit={avanzar}>
    {personas.some(p => p.asiste) && <h3>¿Alguna alergia, intolerancia o preferencia alimentaria?</h3>}
    {[...personas].sort((a, b) => Number(b.asiste) - Number(a.asiste)).map(p => <Alimentacion key={p.id} persona={p}
      actualizar={alimentacion => preparar(lista => lista.map(item =>
        item.id === p.id ? { ...item, alimentacion } : item))} />)}
    <small role="alert">{mensaje}</small>
    <button className="boton" disabled={ocupado}>{personas.some(p => p.asiste) ? 'Siguiente' : guardar}</button>
    <button type="button" disabled={ocupado} onClick={() => { irA('asistencia'); avisar('') }}>Volver</button>
  </form>

  if (personas) return <form key="asistencia" onSubmit={avanzar}>
    {personas.map(persona => <fieldset className="familia respuesta" key={persona.id}>
      <legend>{persona.nombre}</legend>
      <label><input required type="radio" name={'asiste-' + persona.id} value="si"
        defaultChecked={persona.asiste === true} />¡Cuenta conmigo!</label>
      <label><input required type="radio" name={'asiste-' + persona.id} value="no"
        defaultChecked={persona.asiste === false} />Lamentablemente no podré asistir</label>
    </fieldset>)}
    <small role="alert">{mensaje}</small>
    <button className="boton">Siguiente</button>
    <button type="button" disabled={ocupado} onClick={() => { preparar(null); avisar('') }}>Volver</button>
  </form>

  return <form onSubmit={avanzar}>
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
      <legend>Confirmar asistencia o ausencia también de:</legend>
      {familia.map(persona =>
        <label key={persona.id}>
          <input type="checkbox" name="familiares" value={persona.id} />
          {persona.nombre}
        </label>
      )}
    </fieldset>}
    {elegido?.respondido && <small>Ya has respondido. Puedes revisar o cambiar tu respuesta.</small>}
    <button className="boton" disabled={ocupado || !elegido || (!elegido.respondido && !familia)}>
      {elegido?.respondido ? 'Editar respuestas' : 'Siguiente'}
    </button>
  </form>
}

function App() {
  const formulario = React.useRef(null)
  const [sesion, reiniciar] = React.useState(0)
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
      </div>
      <CuentaAtras />
    </section>
    <section id="bienvenida" aria-labelledby="titulo-bienvenida">
      <h2 id="titulo-bienvenida">¡Bienvenidos a nuestra boda!</h2>
      <p>Hemos decidido dar un paso más en nuestra relación y nos hace mucha ilusión que nos acompañéis en uno de los días más importantes de nuestras vidas. Por eso, estamos preparando una fiesta que esperamos que disfrutéis tanto como nosotros.</p>
      <p>Mientras tanto, hemos creado esta web para que estéis al día de todo y podamos resolver todas vuestras dudas.</p>
      <p>Es importante que nos confirméis vuestra asistencia lo antes posible para que organizarlo todo nos sea mucho más fácil.</p>
      <p>¡Nos vemos muy pronto!</p>
    </section>
    <section id="ubicacion" aria-label="Lugar de celebración">
      <p>Como ya sabéis, nos casamos el</p>
      <p><small><time dateTime={boda.fecha}>{fecha}</time></small></p>
      <p>en el</p>
      <p> <small>Pazo do Mosteiro</small></p>
      <div className="indicaciones">
        <p>El pazo está en el pueblo O Mosteiro, a solo tres minutos de Tomiño.</p>
        <p>Para que os resulte más fácil llegar, aquí podéis consultar la ruta desde vuestro punto de partida.</p>
      </div>
      <a className="boton" target="_blank" rel="noopener noreferrer"
        href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(boda.ubicacion.destino)}>
        Cómo llegar en Google Maps
      </a>
    </section>
    <section id="autobus" aria-labelledby="titulo-autobus">
      <h2 id="titulo-autobus">Autobús</h2>
      <p>Hemos contratado un autobús para que ese día solo tengáis que preocuparos de disfrutar con nosotros.</p>
      <p>Aquí os mostramos el itinerario para que veais si os encaja:</p>
      {Object.entries(boda.autobus).map(([sentido, paradas]) =>
        <div className="trayecto" key={sentido}>
          <h3>{sentido === 'ida' ? 'Ida' : 'Vuelta'}</h3>
          {paradas.map(({ hora, parada }) =>
            <p key={hora + parada}>
              <time dateTime={hora}>{hora}</time>
              <span>{parada}</span>
            </p>)}
        </div>)}
      <img className="imagen-trayecto" src={trayectoBus} width="2872" height="1344" loading="lazy" alt="" />
    </section>
    <section id="timeline" aria-labelledby="titulo-timeline">
      <h2 id="titulo-timeline">Timeline</h2>
      <small>{fecha}</small>
      <div className="imagen-timeline">
        <img src={imagenTimeline} width="2000" height="1414" loading="lazy"
          alt="Horario de la boda. Ceremonia 13:00, aperitivo 14:00, banquete 16:00, baile nupcial 18:00, fiesta 18:30 y cierre 23:00." />
      </div>
      {boda.timeline.map(([hora, evento, lugar]) =>
        <article key={hora}>
          <time>{hora}</time>
          <div><h3>{evento}</h3>{lugar}</div>
        </article>)}
        
    </section>
    <section id="asistencia">
      <div className="texto-asistencia">
        <h2><button className="boton" onClick={abrirFormulario} aria-haspopup="dialog">Confirma tu asistencia</button></h2>
      </div>
    </section>
    <section id="despedida" aria-labelledby="titulo-despedida">
      <h2 id="titulo-despedida">¡Graciñas!</h2>
      <p>Nos vemos en Tomiño <span>el 9 de octubre de 2027</span></p>
      <img src={logo} width="2176" height="1850" loading="lazy" alt="" />
    </section>
    <dialog onClose={() => reiniciar(n => n + 1)} ref={formulario} aria-labelledby="titulo-asistencia">
      <div className="contenido-dialogo">
        <h2 id="titulo-asistencia">Confirma tu asistencia</h2>
        {import.meta.env.DEV ? <Buscador key={sesion} cerrar={() => formulario.current.close()} /> : <p>Pronto podrás confirmar tu asistencia.</p>}
        <button type="button" className="cerrar" aria-label="Cerrar" onClick={() => formulario.current.close()}>×</button>
      </div>
    </dialog>
    <footer><a href="#">Volver arriba ↑</a></footer>
  </main>
}

createRoot(document.getElementById('root')).render(<App />)
