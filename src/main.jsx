import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-500-italic.css'
import '@fontsource/dm-sans/latin-500.css'
import './style.css'
import { boda } from './boda'

const [a, b] = boda.nombres
const fecha = new Date(boda.fecha + 'T12:00:00').toLocaleDateString('es-ES', { dateStyle: 'long' })
document.title = a + ' y ' + b + ' · Nuestra boda'

function Flores() {
  return <svg viewBox="0 0 360 460" aria-hidden="true">
    <defs>
      <g id="flor">
        {Array.from({ length: 8 }, (_, i) =>
          <path key={i} transform={`rotate(${45*i})`} d="M0 0 C-16 -21 -3 -28 0 -23 C5 -29 15 -18 0 0" />)}
        <circle r="5" fill="#fffbef" />
      </g>
      <g id="rama">
        <path d="M66 438 Q24 347 35 202 Q42 59 174 23 M39 365 Q6 317 12 274 M32 259 Q67 229 58 180 M47 138 Q26 108 59 70 M86 65 Q120 67 143 37" stroke="currentColor" strokeWidth="1.5" fill="none"/>
        {[[58,420,-60],[53,400,24],[42,372,-5],[27,345,-41],[34,320,36],[32,300,14],[14,306,-21],[34,254,-35],[50,232,42],[58,210,-21],[35,206,-29],[39,176,40],[43,132,-47],[44,102,11],[61,108,58],[71,82,-4],[101,55,64],[122,42,12],[143,33,65]].map(([x,y,r],i) =>
          <path key={i} transform={`translate(${x} ${y}) rotate(${r})`} d="M0 0 Q-16 -15 0 -33 Q10 -17 0 0" opacity={i%3 ? .85 : .55}/>)}
        {[[12,274,.46],[35,267,.9],[58,175,.64],[60,68,.76],[141,54,.43],[64,440,.5]].map(([x,y,s],i) =>
          <use key={i} href="#flor" transform={`translate(${x} ${y}) scale(${s})`}/>)}
      </g>
    </defs>
    <use href="#rama"/>
    <use href="#rama" transform="translate(360) scale(-1 1)"/>
    <use href="#flor" transform="translate(180 23) scale(.8)"/>
  </svg>
}

function App() {
  return <main>
    <header>
      <span>{a[0]} &amp; {b[0]}</span>
      <a href="#asistencia">Confirma tu asistencia</a>
    </header>
    <section className="portada">
      <div className="invitacion">
        <Flores />
        <small>Nos casamos</small>
        <h1>{a}<em>&amp;</em>{b}</h1>
        <time dateTime={boda.fecha}>{fecha}</time>
        <small>{boda.ciudad}</small>
      </div>
      <a className="boton" href="#asistencia">Confirma tu asistencia</a>
    </section>
    <section id="asistencia">
      <h2>Confirma tu asistencia</h2>
      <p>Pronto podrás confirmar aquí si nos acompañas.</p>
    </section>
    <section id="programa">
      <small>{fecha}</small>
      <h2>El gran día</h2>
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
