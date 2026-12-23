// Planche de contrôle : node outils/planche.cjs sortie.png "id:vue:nb,id2:vue:nb" [largeur hauteur colonnes]
// Il faut lancer avant : npx vite --port 5199
const { chromium } = require('playwright')
const [, , sortie, liste, L = 300, H = 230, C = 6] = process.argv
;(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: L * C, height: 900 } })
  p.on('pageerror', (e) => console.log('ERREUR', e.message))
  p.on('console', (m) => m.type() === 'error' && console.log(m.text()))
  await p.goto('http://localhost:5199/sport-maison/outils/atelier.html')
  await p.waitForFunction(() => window.atelier, null, { timeout: 60000 })
  const h = await p.evaluate(([liste, L, H, C]) => {
    const { moteur, animations } = window.atelier
    const cases = liste.split(',').flatMap((x) => {
      const [id, vue = 'iso', nb = '6'] = x.split(':')
      const a = animations.get(id)
      if (!a) throw new Error('inconnu : ' + id)
      const d = a.phases.reduce((t, f) => t + f.duree, 0)
      // « t=1,5 » : un instant précis ; sinon nb images réparties sur la boucle
      const temps = nb.startsWith('t') ? nb.slice(1).split('+').map(Number) : Array.from({ length: +nb }, (_, i) => (i * d) / +nb)
      return temps.map((t) => ({ id, vue, t, a }))
    })
    const c = document.createElement('canvas')
    c.width = L * C; c.height = H * Math.ceil(cases.length / C)
    const x = c.getContext('2d'); x.fillStyle = '#1b1e24'; x.fillRect(0, 0, c.width, c.height)
    x.font = '13px sans-serif'
    cases.forEach((k, i) => {
      const X = (i % C) * L, Y = Math.floor(i / C) * H
      x.drawImage(moteur.capturer(k.a, k.t, k.vue, L, H), X, Y)
      x.fillStyle = '#fff'; x.fillText(`${k.id} ${k.vue} ${k.t.toFixed(2)}`, X + 5, Y + 14)
      x.strokeStyle = '#000'; x.strokeRect(X, Y, L, H)
    })
    document.body.append(c)
    return c.height
  }, [liste, +L, +H, +C])
  await p.setViewportSize({ width: L * C, height: Math.max(100, h) })
  await p.locator('canvas').last().screenshot({ path: sortie })
  await b.close()
})().catch((e) => { console.log(e.message); process.exit(1) })
