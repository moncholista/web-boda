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
        const consulta = normalizar(new URL(req.url, 'http://localhost').searchParams.get('q') || '')
        if (!consulta) return res.end('[]')
        try {
          const lista = JSON.parse(await readFile('privado/invitados.json', 'utf8'))
          const opciones = lista.filter(({ nombre }) =>
            (' ' + normalizar(nombre)).includes(' ' + consulta)
          )
          res.end(JSON.stringify(opciones.slice(0, 8)))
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
