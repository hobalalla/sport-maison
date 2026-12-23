// Corps cliquable des courbatures : images face/dos du mannequin et contour de chaque muscle.
// Sorties : public/corps/{face,dos}.webp et src/data/corps-zones.json.   Usage : npm run zones
const fs = require('fs')
let chromium
try { ({ chromium } = require('playwright')) } catch { console.error('Playwright est nécessaire pour cet outil.'); process.exit(1) }
;(async () => {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { port: 5197 }, logLevel: 'error' })
  await vite.listen()
  try {
    const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
    const p = await b.newPage()
    p.on('pageerror', (e) => console.error(e.message))
    p.on('console', (m) => m.type() === 'error' && console.error(m.text()))
    await p.goto(`http://localhost:${vite.config.server.port}/sport-maison/outils/zones.html`)
    await p.waitForFunction(() => window.resultat, null, { timeout: 60000 })
    const r = await p.evaluate(() => window.resultat)
    fs.mkdirSync('public/corps', { recursive: true })
    for (const v of ['face', 'dos']) fs.writeFileSync(`public/corps/${v}.webp`, Buffer.from(r.images[v].split(',')[1], 'base64'))
    fs.writeFileSync('src/data/corps-zones.json', JSON.stringify(r.zones, null, 1) + '\n')
    for (const v of ['face', 'dos']) console.log(v, Object.keys(r.zones[v]).join(' '))
    await b.close()
  } finally { await vite.close() }
})().catch((e) => { console.error(e.message); process.exit(1) })
