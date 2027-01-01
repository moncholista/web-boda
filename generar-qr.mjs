import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import QRCode from 'qrcode'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'

const css = readFileSync('src/style.css', 'utf8')
const vino = css.match(/:root\s*\{[^}]*--vino:\s*(#[\da-f]{6})\s*;/i)?.[1]
if (!vino) throw Error('Falta el color hexadecimal --vino en :root')

mkdirSync('invitaciones', { recursive: true })
for (const idioma of ['es', 'gl']) {
  const url = 'https://moncholista.github.io/web-boda/?idioma=' + idioma
  const opciones = { errorCorrectionLevel: 'Q', margin: 4, color: { dark: vino, light: '#ffffff00' } }
  const datos = await QRCode.toBuffer(url, { ...opciones, scale: 32 })
  const { data, width, height } = PNG.sync.read(datos)
  // Simular el papel crema solo en la copia que se usa para comprobar la lectura.
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) data.writeUInt32BE(0xfff9ebff, i)
  }
  if (jsQR(data, width, height)?.data !== url) throw Error('QR ilegible ' + idioma)
  const svg = await QRCode.toString(url, { ...opciones, type: 'svg' })
  writeFileSync('invitaciones/' + idioma + '.svg', svg)
  writeFileSync('invitaciones/' + idioma + '.png', datos)
  console.log('Verificado', vino, width, height, url)
}
