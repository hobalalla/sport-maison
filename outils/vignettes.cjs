// Crée les images fixes des exercices (public/vignettes/*.webp) à partir du modèle 3D.
// Usage : npm run vignettes            → toutes
//         npm run vignettes -- id1 id2 → seulement celles-ci
const fs = require('fs')
let chromium
try { ({ chromium } = require('playwright')) } catch { console.error('Playwright est nécessaire pour cet outil.'); process.exit(1) }
const DOSSIER = 'public/vignettes'
;(async () => {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { port: 5198 }, logLevel: 'error' })
  await vite.listen()
  try {
    const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
    const p = await b.newPage()
    p.on('pageerror', (e) => console.error(e.message))
    await p.goto(`http://localhost:${vite.config.server.port}/sport-maison/outils/atelier.html`)
    await p.waitForFunction(() => window.atelier, null, { timeout: 60000 })
    const demandes = process.argv.slice(2)
    const ids = demandes.length ? demandes : await p.evaluate(() => [...window.atelier.animations.keys()])
    fs.mkdirSync(DOSSIER, { recursive: true })
    let total = 0
    for (const id of ids) {
      const url = await p.evaluate((id) => {
        const { moteur, animations } = window.atelier
        const a = animations.get(id)
        // l'instant le plus parlant : la position où les muscles travaillent le plus
        const force = (p) => Object.values(a.poses[p].effort).reduce((x, y) => x + y, 0)
        let t = 0, mieux = -1, choix = 0
        for (const ph of a.phases) { t += ph.duree; if (force(ph.a) > mieux + 0.01) { mieux = force(ph.a); choix = t } }
        const grand = moteur.capturer(a, choix, 'iso', 640, 480, true)
        const c = document.createElement('canvas'); c.width = 320; c.height = 240
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'
        x.drawImage(grand, 0, 0, 320, 240)
        return c.toDataURL('image/webp', 0.72)
      }, id)
      const octets = Buffer.from(url.split(',')[1], 'base64')
      total += octets.length
      fs.writeFileSync(`${DOSSIER}/${id}.webp`, octets)
    }
    // la grande image de l'accueil
    if (!demandes.length) {
      const url = await p.evaluate(() => {
        const { moteur, animations } = window.atelier
        const c = moteur.capturer(animations.get('developpe-incline-halteres'), 2.3, 'iso', 860, 640)
        const d = document.createElement('canvas'); d.width = 860; d.height = 640
        const x = d.getContext('2d')
        x.drawImage(c, 0, 0)
        // le sol s'efface vers les bords
        const g = x.createLinearGradient(0, 0, 860, 0)
        g.addColorStop(0, 'transparent'); g.addColorStop(0.2, '#000'); g.addColorStop(0.8, '#000'); g.addColorStop(1, 'transparent')
        x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, 860, 640)
        return d.toDataURL('image/webp', 0.85)
      })
      fs.writeFileSync('public/heros-seance.webp', Buffer.from(url.split(',')[1], 'base64'))
    }
    // on retire les images d'exercices disparus
    if (!demandes.length) for (const f of fs.readdirSync(DOSSIER)) if (!ids.includes(f.replace('.webp', ''))) fs.unlinkSync(`${DOSSIER}/${f}`)
    console.log(`${ids.length} vignettes, ${Math.round(total / 1024)} Ko`)
    await b.close()
  } finally { await vite.close() }
})().catch((e) => { console.error(e.message); process.exit(1) })
