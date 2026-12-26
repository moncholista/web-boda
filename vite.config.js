export default {
  base: './',
  plugins: [{
    name: 'buscar-invitados-local',
    async configureServer(server) {
      const { readFile } = await import('node:fs/promises')
      const normalizar = texto => texto.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
      server.middlewares.use('/api/invitados', async (req, res) => {
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Type', 'application/json')
        const params = new URL(req.url, 'http://localhost').searchParams
        const consulta = normalizar(params.get('q') || '')
        const seleccionado = Number(params.get('familiaDe'))
        if (!consulta && !seleccionado) return res.end('[]')
        try {
          const lista = JSON.parse(await readFile('privado/invitados.json', 'utf8'))
          const publico = ({ id, nombre }) => ({ id, nombre })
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
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/privado/**'],
    },
  },
}
