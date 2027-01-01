import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-500-italic.css'
import '@fontsource/cormorant-garamond/latin-600.css'
import '@fontsource/cormorant-garamond/latin-700.css'
import './style.css'
import { traducir, castellano } from './idiomas'
import { boda } from './boda'
import { invitados, remoto } from './invitados'
import imagenTimeline from './assets/images/decor/TIMELINE.png'
import imagenTimelineGal from './assets/images/decor/TIMELINE GAL.png'
import trayectoBus from './assets/images/decor/trayecto-bus.png'
import logo from './assets/images/decor/logo.png'

const [a, b] = boda.nombres
const Idioma = React.createContext(null)

function idiomaInicial() {
  const solicitado = new URLSearchParams(location.search).get('idioma')
  if (solicitado === 'gl' || solicitado === 'es') return solicitado
  try {
    return localStorage.getItem('idioma') === 'gl' ? 'gl' : 'es'
  } catch {
    return 'es'
  }
}

const objetivo = Date.parse(boda.fecha + 'T12:30:00+02:00')

function segundosRestantes() {
  return Math.max(0, Math.ceil((objetivo - Date.now()) / 1000))
}

function CuentaAtras() {
  const t = React.useContext(Idioma)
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
  return <div className="cuenta-atras" role="timer" aria-label={t('Tiempo hasta la boda')}>
    {unidades.map(([unidad, valor]) =>
      <div key={unidad}><strong>{String(valor).padStart(2, '0')}</strong> {unidad}</div>
    )}
  </div>
}

const opcionesMenu = t => [
  ['celiaco', t('Soy celíaco')],
  ['lactosa', t('Soy intolerante a la lactosa')],
  ['alergia', t('Soy alérgico a:'), t('Indica los alimentos')],
  ['vegetariano', t('Soy vegetariano')],
  ['otros', t('Otros'), t('Indica qué necesitas')],
]

function Alimentacion({ persona, actualizar }) {
  const t = React.useContext(Idioma)
  const { nombre, asiste, alimentacion } = persona
  function cambiar(campo, valor) {
    actualizar({ ...alimentacion, [campo]: valor })
  }

  return <fieldset className="familia respuesta menu">
    <legend>{nombre}</legend>
    {!asiste ? <small>{t('No asistirá')}</small> : !alimentacion ? <>
      <small>{t('Se mantendrá la información anterior.')}</small>
      <button type="button" onClick={() => actualizar({})}>{t('Cambiar datos de alimentación')}</button>
    </> : <>
      <small>{t('Marca todas las opciones que correspondan. Si ninguna se aplica, deja las casillas en blanco.')}</small>
      {opcionesMenu(t).map(([campo, titulo, detalle]) => {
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
      {persona.anterior && <small>{t('Al guardar, estas opciones sustituirán a las anteriores.')}</small>}
    </>}
  </fieldset>
}

function Autobus({ persona, actualizar }) {
  const t = React.useContext(Idioma)
  const { id, nombre, autobus } = persona
  const necesita = Boolean(autobus && autobus !== 'no')
  return <fieldset className="familia respuesta transporte">
    <legend>{nombre}</legend>
    <div className="necesita-bus">
      <label><input type="radio" name={'bus-' + id} required checked={necesita}
        onChange={() => actualizar('si')} />Sí</label>
      <label><input type="radio" name={'bus-' + id} required checked={autobus === 'no'}
        onChange={() => actualizar('no')} />{t('No')}</label>
    </div>
    {necesita && <>
      <fieldset className="familia">
        <legend>{t('¿Qué trayecto necesitas?')}</legend>
        {[['ambos', t('Ida y vuelta (Ourense - Tomiño)')], ['ida', t('Sólo ida')], ['vuelta', t('Sólo vuelta')]].map(([valor, texto]) =>
          <label key={valor}><input type="radio" name={'trayecto-' + id} required
            checked={autobus === valor} onChange={() => actualizar(valor)} />{texto}</label>
        )}
      </fieldset>
      {Object.entries(boda.autobus).map(([sentido, paradas]) =>
        (autobus === 'si' || autobus === 'ambos' || autobus === sentido) &&
        <div className="horarios" key={sentido}>
          <strong>{sentido === 'ida' ? 'Ida' : t('Vuelta')}</strong>
          {paradas.length ? paradas.map(({ hora, parada }) =>
            <div key={hora + parada}><time>{hora}</time> · {t(parada)}</div>
          ) : <div>{t('Horarios y paradas pendientes de confirmar.')}</div>}
        </div>
      )}
    </>}
  </fieldset>
}

function Buscador({ cerrar }) {
  const t = React.useContext(Idioma)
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
        const consulta = elegido ? { familiaDe: elegido.id } : { q: texto }
        const respuesta = await invitados(consulta, control.signal)
        if (!respuesta.ok) throw new Error()
        const datos = await respuesta.json()
        if (control.signal.aborted) return
        if (elegido) return mostrarFamilia(datos.filter(p => !p.respondido))
        mostrar(datos)
        avisar(datos.length ? t('Selecciona tu nombre') : t('No hay coincidencias'))
      } catch {
        if (!control.signal.aborted) avisar(t('No se pudo consultar la lista.'))
      }
    }, elegido ? 0 : 150)
    return () => {
      clearTimeout(espera)
      control.abort()
    }
  }, [texto, elegido, t])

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
      const resultado = await invitados({ accion, id: elegido.id, respuestas })
      const datos = await resultado.json()
      if (!resultado.ok || datos.error) return avisar(datos.error ? t(datos.error) : t('No se pudo completar la operación.'))
      if (accion === 'consultar') preparar(datos.personas.map(p => ({ ...p, anterior: p.asiste })))
      else terminar(datos)
    } catch {
      avisar(t('No se pudo completar la operación.'))
    } finally {
      esperar(false)
    }
  }

  if (guardado) return <>
    <p role="status">{t('¡Gracias! Tus respuestas se han guardado.')}</p>
    <button className="boton" onClick={cerrar}>{t('Cerrar')}</button>
  </>

  const guardar = elegido?.respondido ? t('Guardar cambios') : t('Guardar respuestas')
  if (paso === 'autobus') return <form className="paso-autobus" key="autobus" onSubmit={avanzar}>
    <h3>{t('¿Necesitas autobús?')}</h3>
    {personas.filter(p => p.asiste).map(p => <Autobus key={p.id} persona={p}
      actualizar={autobus => preparar(lista => lista.map(item =>
        item.id === p.id ? { ...item, autobus } : item))} />)}
    <small role="alert">{mensaje}</small>
    <button className="boton" disabled={ocupado}>{guardar}</button>
    <button type="button" disabled={ocupado} onClick={() => { irA('alimentacion'); avisar('') }}>Volver</button>
  </form>

  if (paso === 'alimentacion') return <form className="paso-alimentacion" key="alimentacion" onSubmit={avanzar}>
    {personas.some(p => p.asiste) && <h3>{t('¿Alguna alergia, intolerancia o preferencia alimentaria?')}</h3>}
    {[...personas].sort((a, b) => Number(b.asiste) - Number(a.asiste)).map(p => <Alimentacion key={p.id} persona={p}
      actualizar={alimentacion => preparar(lista => lista.map(item =>
        item.id === p.id ? { ...item, alimentacion } : item))} />)}
    <small role="alert">{mensaje}</small>
    <button className="boton" disabled={ocupado}>{personas.some(p => p.asiste) ? t('Siguiente') : guardar}</button>
    <button type="button" disabled={ocupado} onClick={() => { irA('asistencia'); avisar('') }}>Volver</button>
  </form>

  if (personas) return <form key="asistencia" onSubmit={avanzar}>
    {personas.map(persona => <fieldset className="familia respuesta" key={persona.id}>
      <legend>{persona.nombre}</legend>
      <label><input required type="radio" name={'asiste-' + persona.id} value="si"
        defaultChecked={persona.asiste === true} />{t('¡Cuenta conmigo!')}</label>
      <label><input required type="radio" name={'asiste-' + persona.id} value="no"
        defaultChecked={persona.asiste === false} />{t('Lamentablemente no podré asistir')}</label>
    </fieldset>)}
    <small role="alert">{mensaje}</small>
    <button className="boton">{t('Siguiente')}</button>
    <button type="button" disabled={ocupado} onClick={() => { preparar(null); avisar('') }}>Volver</button>
  </form>

  return <form onSubmit={avanzar}>
    <label htmlFor="invitado">{t('Tu nombre o apellido')}</label>
    <input id="invitado" type="search" autoComplete="off" autoFocus required
      placeholder={t('Empieza a escribir…')} value={texto}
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
      <legend>{t('Confirmar asistencia o ausencia también de:')}</legend>
      {familia.map(persona =>
        <label key={persona.id}>
          <input type="checkbox" name="familiares" value={persona.id} />
          {persona.nombre}
        </label>
      )}
    </fieldset>}
    {elegido?.respondido && <small>{t('Ya has respondido. Puedes revisar o cambiar tu respuesta.')}</small>}
    <button className="boton" disabled={ocupado || !elegido || (!elegido.respondido && !familia)}>
      {elegido?.respondido ? t('Editar respuestas') : t('Siguiente')}
    </button>
  </form>
}

function App() {
  const [idioma, cambiarIdioma] = React.useState(idiomaInicial)
  const gallego = idioma === 'gl'
  const t = gallego ? traducir : castellano
  const fecha = new Date(boda.fecha + 'T12:00:00').toLocaleDateString(idioma + '-ES', { dateStyle: 'long' })

  React.useEffect(() => {
    document.documentElement.lang = idioma
    const url = new URL(location.href)
    if (url.searchParams.has('idioma') && url.searchParams.get('idioma') !== idioma) {
      url.searchParams.set('idioma', idioma)
      history.replaceState(history.state, '', url)
    }
    document.title = gallego ? a + ' e ' + b + ' · A nosa voda' : a + ' y ' + b + ' · Nuestra boda'
    try {
      localStorage.setItem('idioma', idioma)
    } catch {
      // La selección también funciona sin almacenamiento local.
    }
  }, [idioma, gallego])

  const formulario = React.useRef(null)
  const [sesion, reiniciar] = React.useState(0)
  const abrirFormulario = () => formulario.current.showModal()

  return <Idioma.Provider value={t}><main>
    <header>
      <span>{a[0]} &amp; {b[0]}</span>
      <a href="#asistencia">{t('Confirma tu asistencia')}</a>
      <button className="selector-idioma" popoverTarget="idiomas" aria-label="Cambiar idioma">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <ellipse cx="12" cy="12" rx="4.5" ry="10" />
          <path d="M2 12h20" />
        </svg>
      </button>
      <div id="idiomas" popover="auto" role="group" aria-label="Idioma">
        <button lang="es" aria-pressed={!gallego} popoverTarget="idiomas" popoverTargetAction="hide"
          onClick={() => cambiarIdioma('es')}>Castellano</button>
        <button lang="gl" aria-pressed={gallego} popoverTarget="idiomas" popoverTargetAction="hide"
          onClick={() => cambiarIdioma('gl')}>Galego</button>
      </div>
    </header>
    <section className="portada">
      <div className="invitacion">
        <small>{t('¡Nos casamos!')}</small>
        <h1>{a}<em>&amp;</em>{b}</h1>
        <time dateTime={boda.fecha}>{fecha}</time>
        <small>{boda.ciudad}</small>
      </div>
      <CuentaAtras />
    </section>
    <section id="bienvenida" aria-labelledby="titulo-bienvenida">
      <h2 id="titulo-bienvenida">{t('¡Bienvenidos a nuestra boda!')}</h2>
      <p>{t('Hemos decidido dar un paso más en nuestra relación y nos hace mucha ilusión que nos acompañéis en uno de los días más importantes de nuestras vidas. Por eso, estamos preparando una fiesta que esperamos que disfrutéis tanto como nosotros.')}</p>
      <p>{t('Mientras tanto, hemos creado esta web para que estéis al día de todo y podamos resolver todas vuestras dudas.')}</p>
      <p>{t('Es importante que nos confirméis vuestra asistencia lo antes posible para que organizarlo todo nos sea mucho más fácil.')}</p>
      <p>{t('¡Nos vemos muy pronto!')}</p>
    </section>
    <section id="ubicacion" aria-label={t('Lugar de celebración')}>
      <p>{t('Como ya sabéis, nos casamos el')}</p>
      <p><small><time dateTime={boda.fecha}>{fecha}</time></small></p>
      <p>{t('en el')}</p>
      <p> <small>Pazo do Mosteiro</small></p>
      <div className="indicaciones">
        <p>{t('El pazo está en el pueblo O Mosteiro, a solo tres minutos de Tomiño.')}</p>
        <p>{t('Para que os resulte más fácil llegar, aquí podéis consultar la ruta desde vuestro punto de partida.')}</p>
      </div>
      <a className="boton" target="_blank" rel="noopener noreferrer"
        href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(boda.ubicacion.destino)}>
        {t('Cómo llegar en Google Maps')}
      </a>
    </section>
    <section id="autobus" aria-labelledby="titulo-autobus">
      <h2 id="titulo-autobus">Autobús</h2>
      <p>{t('Hemos contratado un autobús para que ese día solo tengáis que preocuparos de disfrutar con nosotros.')}</p>
      <p>{t('Aquí os mostramos el itinerario para que veáis si os encaja:')}</p>
      {Object.entries(boda.autobus).map(([sentido, paradas]) =>
        <div className="trayecto" key={sentido}>
          <h3>{sentido === 'ida' ? 'Ida' : t('Vuelta')}</h3>
          {paradas.map(({ hora, parada }) =>
            <p key={hora + parada}>
              <time dateTime={hora}>{hora}</time>
              <span>{t(parada)}</span>
            </p>)}
        </div>)}
      <img className="imagen-trayecto" src={trayectoBus} width="2872" height="1344" loading="lazy" alt="" />
    </section>
    <section id="timeline" aria-labelledby="titulo-timeline">
      <h2 id="titulo-timeline">{t('Timeline')}</h2>
      <small>{fecha}</small>
      <div className="imagen-timeline">
        <img src={gallego ? imagenTimelineGal : imagenTimeline}
          width={gallego ? 2358 : 2000} height={gallego ? 1664 : 1414} loading="lazy"
          alt={t('Horario de la boda. Ceremonia 13:00, aperitivo 14:00, banquete 16:00, baile nupcial 18:00, fiesta 18:30 y cierre 23:00.')} />
      </div>
      {boda.timeline.map(([hora, evento, lugar]) =>
        <article key={hora}>
          <time>{hora}</time>
          <div><h3>{evento}</h3>{lugar}</div>
        </article>)}
        
    </section>
    <section id="asistencia">
      <div className="texto-asistencia">
        <h2><button className="boton" onClick={abrirFormulario} aria-haspopup="dialog">{t('Confirma tu asistencia')}</button></h2>
      </div>
    </section>
    <section id="despedida" aria-labelledby="titulo-despedida">
      <h2 id="titulo-despedida">{gallego ? 'Graciñas!' : '¡Graciñas!'}</h2>
      <p>{t('Nos vemos en Tomiño')} <span>{gallego ? 'o' : 'el'} {fecha}</span></p>
      <img src={logo} width="2176" height="1850" loading="lazy" alt="" />
    </section>
    <dialog onClose={() => reiniciar(n => n + 1)} ref={formulario} aria-labelledby="titulo-asistencia">
      <div className="contenido-dialogo">
        <h2 id="titulo-asistencia">{t('Confirma tu asistencia')}</h2>
        {import.meta.env.DEV || remoto ? <Buscador key={sesion} cerrar={() => formulario.current.close()} /> : <p>{t('Pronto podrás confirmar tu asistencia.')}</p>}
        <button type="button" className="cerrar" aria-label={t('Cerrar')} onClick={() => formulario.current.close()}>×</button>
      </div>
    </dialog>
    <footer><a href="#">Volver arriba ↑</a></footer>
  </main></Idioma.Provider>
}

const Admin = React.lazy(() => import('./Admin'))
const root = createRoot(document.getElementById('root'))
function renderizar() {
  root.render(location.hash === '#/admin'
    ? <React.Suspense fallback={<p>Cargando…</p>}><Admin /></React.Suspense>
    : <App />)
}
window.addEventListener('hashchange', renderizar)
renderizar()
