// Contrôle automatique des positions : ce qui entre dans le corps, dans le banc ou sous le sol. Lancé par outils/controle.cjs.
import { Matrix4, Vector3 } from 'three'
import { decoder } from '../src/engine3d/corps'
import { Decor, HAUTEUR_BANC, Mannequin } from '../src/engine3d/mannequin'
import { creerClip, creerLecteur, NOMS_OS, type Clip } from '../src/engine3d/squelette'
import type { Animation, Pose, V3 } from '../src/engine3d/types'

export interface Defaut { quoi: string; cm: number; t: number }

export function creerControle(fichier: ArrayBuffer) {
  const g = decoder(fichier)
  const n = g.getAttribute('position').count
  const attr = (nom: string) => g.getAttribute(nom).array
  const [ouvert, poing, nOuvert, nPoing, si, sw] = ['position', 'aPoing', 'normal', 'aNormalePoing', 'skinIndex', 'skinWeight'].map(attr)
  const m = new Mannequin(g)
  const partie = (nom: string) => nom.replace(/^(col\d|thorax|bassin|cou|clavicule.)$/, 'buste').replace(/^(avbras.|main)(.)$/, 'main$2')
    .replace(/^(bras|cuisse|jambe)\d(.)$/, '$1$2').replace(/^(pied|orteils)(.)$/, 'jambe$2')
  const noms = [...new Set(NOMS_OS.map(partie))]
  const de = NOMS_OS.map((x) => noms.indexOf(partie(x)))
  const region = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    let b = 0
    for (let k = 1; k < 4; k++) if (sw[i * 4 + k] > sw[i * 4 + b]) b = k
    region[i] = de[si[i * 4 + b]]
  }
  const pts = new Float32Array(n * 3)
  const nor = new Float32Array(n * 3)
  const R = (x: string) => noms.indexOf(x)
  const membres = (r: string[]) => {
    const s = new Set(r.map(R))
    return Array.from({ length: n }, (_, i) => i).filter((i) => s.has(region[i]))
  }
  // poignet et coude : loin des plis, sinon on compterait des contacts normaux
  const listes = {
    mainD: membres(['mainD']), mainG: membres(['mainG']), jambeD: membres(['jambeD']), jambeG: membres(['jambeG']),
    corps: membres(['buste', 'tete', 'cuisseD', 'cuisseG', 'jambeD', 'jambeG']),
    corpsSansD: membres(['cuisseG', 'jambeG']), corpsSansG: membres(['cuisseD', 'jambeD']),
    brasD: membres(['brasD']), brasG: membres(['brasG']), tete: membres(['tete']),
  }
  const CASE = 0.05
  const cle = (x: number, y: number, z: number) => (Math.round(x / CASE) + 500) * 1e6 + (Math.round(y / CASE) + 500) * 1e3 + Math.round(z / CASE) + 500
  function grille(l: number[]) {
    const h = new Map<number, number[]>()
    for (const i of l) {
      const k = cle(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2])
      const c = h.get(k)
      if (c) c.push(i)
      else h.set(k, [i])
    }
    return h
  }
  /** profondeur d'un point dans la peau (négatif : dehors ou loin) */
  function dedans(h: Map<number, number[]>, x: number, y: number, z: number): [number, number] {
    let d = 1, b = -1
    for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) {
      const c = h.get(cle(x + a * CASE, y + e * CASE, z + f * CASE))
      if (c) for (const i of c) {
        const q = (pts[i * 3] - x) ** 2 + (pts[i * 3 + 1] - y) ** 2 + (pts[i * 3 + 2] - z) ** 2
        if (q < d) { d = q; b = i }
      }
    }
    if (b < 0) return [-1, -1]
    const p = -((x - pts[b * 3]) * nor[b * 3] + (y - pts[b * 3 + 1]) * nor[b * 3 + 1] + (z - pts[b * 3 + 2]) * nor[b * 3 + 2])
    return [p > 0.6 * Math.sqrt(d) ? p : -1, b]
  }

  /** calcule la place de chaque point de la peau à l'instant t (après « appliquer ») */
  function placer(clip: Clip, t: number) {
    const M = m.objet.skeleton.boneMatrices as Float32Array
    const img = Math.floor((t / clip.duree) * clip.images)
    for (let i = 0; i < n; i++) {
      const f = clip.poigne[img * 2 + (ouvert[i * 3 + 2] > 0 ? 0 : 1)]
      const a = [0, 1, 2].map((c) => ouvert[i * 3 + c] * (1 - f) + poing[i * 3 + c] * f)
      const u = [0, 1, 2].map((c) => nOuvert[i * 4 + c] * (1 - f) + nPoing[i * 4 + c] * f)
      let x = 0, y = 0, z = 0, p = 0, q = 0, r = 0
      for (let k = 0; k < 4; k++) {
        const w = sw[i * 4 + k] / 255
        if (!w) continue
        const o = si[i * 4 + k] * 16
        x += w * (M[o] * a[0] + M[o + 4] * a[1] + M[o + 8] * a[2] + M[o + 12])
        y += w * (M[o + 1] * a[0] + M[o + 5] * a[1] + M[o + 9] * a[2] + M[o + 13])
        z += w * (M[o + 2] * a[0] + M[o + 6] * a[1] + M[o + 10] * a[2] + M[o + 14])
        p += w * (M[o] * u[0] + M[o + 4] * u[1] + M[o + 8] * u[2])
        q += w * (M[o + 1] * u[0] + M[o + 5] * u[1] + M[o + 9] * u[2])
        r += w * (M[o + 2] * u[0] + M[o + 6] * u[1] + M[o + 10] * u[2])
      }
      const l = Math.hypot(p, q, r) || 1
      pts[i * 3] = x; pts[i * 3 + 1] = y; pts[i * 3 + 2] = z
      nor[i * 3] = p / l; nor[i * 3 + 1] = q / l; nor[i * 3 + 2] = r / l
    }
  }

  function controler(anim: Animation, pas = 0.12): Defaut[] {
    const clip = creerClip(anim)
    const decor = new Decor(anim, 0)
    const pire = new Map<string, Defaut>()
    const noter = (quoi: string, m: number, t: number) => {
      const d = pire.get(quoi)
      if (!d || d.cm < m * 100) pire.set(quoi, { quoi, cm: +(m * 100).toFixed(1), t: +t.toFixed(2) })
    }
    const nb = Math.max(4, Math.ceil(clip.duree / pas))
    const contactBanc: number[] = []
    let piedPose = Infinity
    for (let e = 0; e < nb; e++) {
      const t = (e / nb) * clip.duree
      m.appliquer(clip, t)
      decor.appliquer(m.os)
      placer(clip, t)
      // sol
      const bas = new Map<number, number>()
      for (let i = 0; i < n; i++) bas.set(region[i], Math.min(bas.get(region[i]) ?? 9, pts[i * 3 + 1]))
      for (const [r, y] of bas) if (y < -0.012) noter(`${noms[r]} sous le sol`, -y, t)
      piedPose = Math.min(piedPose, ...bas.values())
      // mains et avant-bras dans le corps, jambes l'une dans l'autre
      const paires: [keyof typeof listes, keyof typeof listes, string][] = [
        ['mainD', 'corps', 'main'], ['mainG', 'corps', 'main'], ['jambeD', 'corpsSansD', 'jambe'], ['brasD', 'tete', 'bras'], ['brasG', 'tete', 'bras'],
        ['mainD', 'mainG', 'mains'],
      ]
      for (const [a, b, nom] of paires) {
        const h = grille(listes[b])
        const vus = new Map<number, number[]>()
        for (let k = 0; k < listes[a].length; k += 3) {
          const i = listes[a][k]
          const [p, j] = dedans(h, pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2])
          if (p > 0.008) { const r = region[j]; if (!vus.has(r)) vus.set(r, []); vus.get(r)!.push(p) }
        }
        for (const [r, l] of vus) if (l.length > 4) noter(`${a === 'mainG' || a === 'brasG' ? nom + ' gauche' : nom} dans ${noms[r]}`, l.sort((x, y) => y - x)[2], t)
      }
      // haltères dans le corps
      const tout = decor.groupe.children.filter((o) => (o as { geometry?: { type?: string } }).geometry && o.name === 'haltere')
      tout.forEach((o, k) => {
        const inv = new Matrix4().compose(o.position, o.quaternion, new Vector3(1, 1, 1)).invert()
        const p = new Vector3()
        const vus = new Map<number, number>()
        for (let i = 0; i < n; i++) {
          if (noms[region[i]].startsWith('main')) continue
          p.fromArray(pts, i * 3)
          if (p.distanceToSquared(o.position) > 0.03) continue
          p.applyMatrix4(inv)
          const y = Math.abs(p.y), r = Math.hypot(p.x, p.z)
          if (y < 0.139 && y > 0.066 && r < 0.05) vus.set(region[i], Math.max(vus.get(region[i]) ?? 0, 0.05 - r))
        }
        for (const [r, d] of vus) if (d > 0.008) noter(`haltère ${k ? 'gauche' : ''} dans ${noms[r]}`, d, t)
        if (o.position.y < 0.045) noter('haltère sous le sol', 0.05 - o.position.y, t)
      })
      // banc : le corps ne le traverse pas, et repose bien dessus
      if (anim.banc) {
        const a = ((anim.banc.angle ?? 0) * Math.PI) / 180, d = ((anim.banc.dossier ?? 0) * Math.PI) / 180
        let ecart = 1
        for (let i = 0; i < n; i++) {
          const x0 = pts[i * 3] - anim.banc.x, z0 = pts[i * 3 + 2] - (anim.banc.z ?? 0)
          const x = x0 * Math.cos(a) - z0 * Math.sin(a), z = x0 * Math.sin(a) + z0 * Math.cos(a), y = pts[i * 3 + 1] - HAUTEUR_BANC
          if (Math.abs(z) > 0.135) continue
          // assise, puis dossier (relevé de d) : hauteur au-dessus de la housse
          const h = x >= -0.02 ? (x < 0.35 ? y : 9) : (() => { const u = -(x + 0.02), s = u * Math.cos(d) + y * Math.sin(d), v = y * Math.cos(d) - u * Math.sin(d); return s > 0.78 || v < -0.3 ? 9 : v })()
          if (h > 8) continue
          if (h < -0.03 && h > -0.06 - 0.02) noter(`${noms[region[i]]} dans le banc`, -h, t)
          if (h > -0.08) ecart = Math.min(ecart, h)
        }
        contactBanc.push(ecart)
      }
    }
    if (contactBanc.length && Math.min(...contactBanc) > 0.02) noter('au-dessus du banc sans le toucher', Math.min(...contactBanc), 0)
    if (piedPose > 0.012 && !anim.banc) noter('flotte au-dessus du sol', piedPose, 0)
    return [...pire.values()].sort((a, b) => b.cm - a.cm)
  }
  /**
   * Corrige les contacts aux positions clés : la main (ou l'haltère) qui entre dans le corps est poussée dehors, le corps qui
   * entre dans le sol ou dans le banc est relevé. Ne change rien d'autre au mouvement. Renvoie les corrections faites.
   */
  function ajuster(anim: Animation, garde = 0.009, tours = 14): string[] {
    const journal = new Map<string, Vector3>()
    const bouge = (pose: string, quoi: string, v: Vector3) => {
      const k = `${pose}.${quoi}`
      journal.set(k, (journal.get(k) ?? new Vector3()).add(v))
    }
    const arrondi = (x: number) => Math.round(x * 1000) / 1000
    const plus = (c: V3, v: Vector3) => { c[0] = arrondi(c[0] + v.x); c[1] = arrondi(c[1] + v.y); c[2] = arrondi(c[2] + v.z) }
    for (let tour = 0; tour < tours; tour++) {
      let change = false
      const clip = creerClip(anim)
      const lecteur = creerLecteur(anim)
      const decor = new Decor(anim, 0)
      let debut = 0
      const faites = new Set<string>()
      for (const ph of anim.phases) {
        const t = debut
        debut += ph.duree
        if (faites.has(ph.de)) continue
        faites.add(ph.de)
        const pose: Pose = anim.poses[ph.de]
        const s = lecteur.poses[ph.de]
        m.appliquer(clip, t)
        decor.appliquer(m.os)
        placer(clip, t)
        // ce qui pousse chaque main, et le corps entier
        const pousse = [new Vector3(), new Vector3()]
        const depasse = (l: [number, number][]) => {
          // moyenne des points les plus enfoncés, à la profondeur maximale
          l.sort((a, b) => b[0] - a[0])
          const v = new Vector3()
          if (l.length < 4 || l[2][0] <= garde) return v
          const haut = l.slice(0, Math.max(4, Math.ceil(l.length * 0.25)))
          for (const [p, j] of haut) v.add(new Vector3(nor[j * 3], nor[j * 3 + 1], nor[j * 3 + 2]).multiplyScalar(p))
          return v.lengthSq() < 1e-9 ? v : v.setLength(l[2][0] - garde * 0.6)
        }
        ;(['mainD', 'mainG'] as const).forEach((a, c) => {
          const l: [number, number][] = []
          const h = grille(listes.corps)
          for (let k = 0; k < listes[a].length; k += 2) {
            const i = listes[a][k]
            const r = dedans(h, pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2])
            if (r[0] > 0.004) l.push(r)
          }
          pousse[c].add(depasse(l))
        })
        const halteres = decor.groupe.children.filter((o) => o.name === 'haltere')
        halteres.forEach((o, k) => {
          const inv = new Matrix4().compose(o.position, o.quaternion, new Vector3(1, 1, 1)).invert()
          const p = new Vector3()
          const l: [number, number][] = []
          for (let i = 0; i < n; i++) {
            if (noms[region[i]].startsWith('main')) continue
            p.fromArray(pts, i * 3)
            if (p.distanceToSquared(o.position) > 0.03) continue
            p.applyMatrix4(inv)
            const y = Math.abs(p.y), r = Math.hypot(p.x, p.z)
            if (y < 0.139 && y > 0.06 && r < 0.052) l.push([0.052 - r, i])
          }
          const v = depasse(l)
          if (halteres.length === 1 && anim.halteres !== 'droite') pousse.forEach((x) => x.add(v))
          else if (v.length() > pousse[k].length() * 0.5) pousse[k].add(v.multiplyScalar(0.7))
        })
        const appui = (c: number) => {
          const prise = (c === 0 ? pose.priseD : (pose.priseG ?? pose.priseD)) ?? anim.prise
          return prise === 'sol' || prise === 'mur' || s.bras[c].bout.y < 0.075
        }
        const versBuste = s.qThorax.clone().invert()
        const cible = (c: number, v: Vector3) => {
          if (v.length() < 0.0025) return
          const cle = c === 0 ? 'mainD' : 'mainG'
          const but = pose[cle]!
          v.multiplyScalar(0.8)
          if (v.length() > 0.03) v.setLength(0.03)
          if (Array.isArray(but)) plus(but, v)
          else plus(but.tronc, v.clone().applyQuaternion(versBuste))
          bouge(ph.de, cle, v)
          change = true
        }
        const ensemble = anim.halteres === 'goblet' || anim.halteres === 'suspendu'
        if (ensemble) {
          // les deux mains portent le même haltère : elles bougent ensemble
          const v = pousse[0].clone().add(pousse[1])
          if (pose.mainG) [0, 1].forEach((c) => cible(c, v.clone()))
          else cible(0, v.applyQuaternion(versBuste).setZ(0).applyQuaternion(s.qThorax))
        } else if (pose.mainG) [0, 1].forEach((c) => !appui(c) && cible(c, pousse[c]))
        else if (!appui(0)) {
          // une seule main écrite, l'autre en miroir (dans le repère du buste)
          const d = pousse[0].clone().applyQuaternion(versBuste), g = pousse[1].clone().applyQuaternion(versBuste)
          const v = d.length() > g.length() * 1.3 ? d : g.length() > d.length() * 1.3 ? g.setZ(-g.z) : d.add(g.setZ(-g.z)).multiplyScalar(0.5)
          cible(0, v.applyQuaternion(s.qThorax))
        }
        // corps dans le sol ou dans le banc
        let monte = 0
        const versBanc = new Vector3()
        const pied = [0, 0]
        let bancPied = [0, 0]
        for (let i = 0; i < n; i++) {
          const r = noms[region[i]]
          const y = pts[i * 3 + 1]
          if (/buste|tete|cuisse/.test(r)) monte = Math.max(monte, -y - 0.006)
          if (r === 'jambeD') pied[0] = Math.max(pied[0], -y - 0.006)
          if (r === 'jambeG') pied[1] = Math.max(pied[1], -y - 0.006)
          if (anim.banc && !/main|bras/.test(r)) {
            const a = ((anim.banc.angle ?? 0) * Math.PI) / 180, d = ((anim.banc.dossier ?? 0) * Math.PI) / 180
            const x0 = pts[i * 3] - anim.banc.x, z0 = pts[i * 3 + 2] - (anim.banc.z ?? 0)
            const x = x0 * Math.cos(a) - z0 * Math.sin(a), z = x0 * Math.sin(a) + z0 * Math.cos(a), h = y - HAUTEUR_BANC
            if (Math.abs(z) > 0.13) continue
            const u = -(x + 0.02), dos = u * Math.cos(d) + h * Math.sin(d), v = h * Math.cos(d) - u * Math.sin(d)
            const p = x >= -0.02 ? (x < 0.33 ? h : 9) : dos < 0.76 ? v : 9
            // au-delà de 14 cm, le point est de l'autre côté du banc
            if (p < -0.02 && p > -0.14) {
              const prof = -p - 0.016
              if (/jambe/.test(r)) { const c = r.endsWith('D') ? 0 : 1; bancPied[c] = Math.max(bancPied[c], prof) }
              else if (prof > versBanc.length()) {
                const N = x >= -0.02 ? new Vector3(0, 1, 0) : new Vector3(Math.sin(d) * Math.cos(a), Math.cos(d), -Math.sin(d) * Math.sin(a))
                versBanc.copy(N).setLength(prof)
              }
            }
          }
        }
        versBanc.y += monte
        if (versBanc.length() > 0.003) {
          if (versBanc.length() > 0.03) versBanc.setLength(0.03)
          plus(pose.bassin, versBanc)
          bouge(ph.de, 'bassin', versBanc)
          change = true
        }
        ;[0, 1].forEach((c) => {
          const cle = c === 0 ? 'piedD' : 'piedG'
          const but = pose[cle]
          const v = Math.max(pied[c], bancPied[c])
          if (v < 0.004) return
          const dest = but ?? pose.piedD
          if (!Array.isArray(dest) || (!but && pied[0] >= v)) return
          dest[1] = arrondi(dest[1] + Math.min(0.03, v))
          bouge(ph.de, cle, new Vector3(0, v, 0))
          change = true
        })
      }
      if (!change) break
    }
    return [...journal].filter(([, v]) => v.length() > 0.004).map(([k, v]) => `${k} ${v.toArray().map((x) => (x * 100).toFixed(0)).join('/')}`)
  }

  return { controler, ajuster }
}
