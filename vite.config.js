export default {
  base: './',
  plugins: [{
    name: 'buscar-invitados-local',
    async configureServer(server) {
      const { readFile } = await import('node:fs/promises')
      const { abrirRespuestas } = await import('./respuestas.mjs')
      let registro
      server.httpServer?.once('close', () => registro?.cerrar())
      const normalizar = texto => texto.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
      server.middlewares.use('/api/invitados', async (req, res) => {
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Type', 'application/json')
        const params = new URL(req.url, 'http://localhost').searchParams
        const consulta = normalizar(params.get('q') || '')
        const seleccionado = Number(params.get('familiaDe'))
        if (req.method !== 'POST' && !consulta && !seleccionado) return res.end('[]')
        try {
          const lista = JSON.parse(await readFile('privado/invitados.json', 'utf8'))
          registro ??= abrirRespuestas('privado/respuestas.sqlite')
          if (req.method === 'POST') {
            if (req.headers['content-type'] !== 'application/json' ||
                (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)) {
              res.statusCode = 403
              return res.end('{}')
            }
            let cuerpo = ''
            for await (const parte of req) {
              cuerpo += parte
              if (cuerpo.length > 4096) throw new Error()
            }
            const datos = JSON.parse(cuerpo)
            try {
              return res.end(JSON.stringify(registro.guardar(lista, datos)))
            } catch (error) {
              res.statusCode = 400
              return res.end(JSON.stringify({ error: error.code ? 'No se pudo guardar.' : error.message }))
            }
          }
          const publico = ({ id, nombre }) => ({ id, nombre, respondido: registro.respondido(id) })
          if (seleccionado) {
            const persona = lista.find(p => p.id === seleccionado)
            const familia = persona?.familiaId
              ? lista.filter(p => p.familiaId === persona.familiaId && p.id !== seleccionado)
              : []
            return res.end(JSON.stringify(familia.map(publico)))
          }
          const opciones = lista.filter(({ nombre }) =>
            (' ' + normalizar(nombre)).includes(' ' + consulta)
          )
          res.end(JSON.stringify(opciones.slice(0, 8).map(publico)))
        } catch {
          res.statusCode = 503
          res.end('[]')
        }
      })
    },
  }],
  server: {
    watch: { ignored: ['**/privado/**'] },
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/privado/**'],
    },
  },
}
