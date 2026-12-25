// Contrôle automatique des positions de tous les exercices (ou de ceux cités) : node outils/controle.cjs [id …] [--min=1.5] [--ajuster]
// Avec --ajuster : écarte les mains et relève le corps là où il y a un contact impossible, et enregistre l'animation.
// Une petite pénétration (moins de 2 cm) est normale : la peau s'écrase au contact.
const fs = require('fs')
const { fork } = require('child_process')
const args = process.argv.slice(2)
const min = +(args.find((a) => a.startsWith('--min='))?.slice(6) ?? 1.8)
const ids = args.filter((a) => !a.startsWith('--'))
const lot = process.env.LOT
;(async () => {
  if (!lot) {
    // plusieurs calculs en parallèle
    const N = Math.min(8, require('os').cpus().length)
    const sorties = await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok) => {
      const p = fork(__filename, args, { env: { ...process.env, LOT: `${i}/${N}` }, stdio: ['ignore', 'pipe', 'inherit', 'ipc'] })
      let s = ''
      p.stdout.on('data', (d) => (s += d))
      p.on('close', () => ok(s))
    })))
    const l = sorties.join('').split('\n').filter(Boolean).sort()
    console.log(l.join('\n'))
    console.log(`${l.length} exercice(s) à regarder`)
    return
  }
  const { createServer } = await import('vite')
  const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
  const { creerControle } = await v.ssrLoadModule('/outils/controle.ts')
  const { animations } = await v.ssrLoadModule('/src/data/animations.ts')
  const b = fs.readFileSync('src/engine3d/corps.bin')
  const { controler, ajuster } = creerControle(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
  const [i, N] = lot.split('/').map(Number)
  const liste = (ids.length ? ids : [...animations.keys()].sort()).filter((_, k) => k % N === i)
  for (const id of liste) {
    if (args.includes('--ajuster')) {
      const f = `src/data/animations/${id}.json`
      const a = JSON.parse(fs.readFileSync(f, 'utf8'))
      const faits = ajuster(a)
      if (faits.length) {
        fs.writeFileSync(f, JSON.stringify(a, null, 1) + '\n')
        console.log(`${id} > ${faits.join(' ; ')} (cm)`)
      }
      continue
    }
    const d = controler(animations.get(id)).filter((x) => x.cm >= min)
    if (d.length) console.log(`${id} : ${d.map((x) => `${x.quoi} ${x.cm} cm à ${x.t} s`).join(' ; ')}`)
  }
  await v.close()
  process.exit(0)
})().catch((e) => { console.error(e); process.exit(1) })
