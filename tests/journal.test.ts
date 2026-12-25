import { beforeEach, describe, expect, it } from 'vitest'
import { exerciceParId, exercices, materiels, muscles } from '../src/data'
import { estJour, finDeMois, jourDe, joursEntre, lundiDe, plusJours } from '../src/logic/dates'
import { generer, type Parametres } from '../src/logic/generateur'
import { aMenager, compte, conseil, dernieresSemaines, fatigue, semaine, typesAvecMarches, typesSeance, type Activite } from '../src/logic/journal'
import { meilleurs7Jours, planMarches, seancesRestantes } from '../src/logic/marches'
import { apresSeance, demarrer, retirerSeance, seancePompes, type EtatPompes, type Ressenti } from '../src/logic/programmePompes'

const cat = { exercices, materiels, muscles }
let n = 0
const act = (jour: string, x: Partial<Activite> = {}): Activite => ({ id: `a${++n}`, jour, ajout: n, source: 'declaree', types: ['haut'], ...x })
const marches = (jour: string, nombre: number) => act(jour, { types: ['cardio'], marches: nombre })

/** un faux stockage de navigateur */
const memoire = new Map<string, string>()
beforeEach(() => {
  memoire.clear()
  const base = {
    getItem: (c: string) => memoire.get(c) ?? null,
    setItem: (c: string, v: string) => void memoire.set(c, v),
    removeItem: (c: string) => void memoire.delete(c),
  }
  const faux = new Proxy(base, { ownKeys: () => [...memoire.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) })
  Object.defineProperty(globalThis, 'localStorage', { value: faux, configurable: true })
})

describe('jours et semaines', () => {
  it('la semaine commence le lundi, même au changement d\'heure et au nouvel an', () => {
    expect(['2026-12-28', '2027-01-03', '2027-01-04'].map(lundiDe)).toEqual(['2026-12-28', '2026-12-28', '2027-01-04'])
    expect(plusJours('2027-03-27', 2)).toBe('2027-03-29')
    expect(joursEntre('2027-03-22', '2027-03-29')).toBe(7)
    expect(finDeMois('2026-12-25', 3)).toBe('2027-03-31')
    expect(finDeMois('2026-11-30', 3)).toBe('2027-02-28')
    expect(jourDe(new Date(2027, 0, 1, 0, 5).getTime())).toBe('2027-01-01')
    expect([estJour('2027-01-01'), estJour('2027-13-01'), estJour(3)]).toEqual([true, false, false])
  })
})

describe('Ma semaine', () => {
  it('une séance à deux types compte une seule fois dans le total', () => {
    const s = semaine([act('2026-12-28', { types: ['haut', 'cardio'], marches: 2500, minutes: 70 }), act('2027-01-03'), act('2027-01-04')], '2026-12-28')
    expect([s.seances.length, s.parType.haut, s.parType.cardio, s.marches, s.minutes]).toEqual([2, 2, 1, 2500, 70])
    expect(dernieresSemaines([act('2026-12-28'), act('2027-01-04')], '2027-01-05').map((x) => x.seances.length)).toEqual([0, 0, 0, 0, 0, 0, 1, 1])
  })

  it('les types viennent des réglages de la séance, et des marches font du cardio', () => {
    expect(typesSeance({ envie: 'Muscu', zone: 'Corps entier' })).toEqual(['haut', 'bas'])
    expect(typesSeance({ envie: 'Mixte', zone: 'Haut du corps' })).toEqual(['haut', 'cardio'])
    expect(typesSeance({ envie: 'Cardio', zone: 'Bas du corps' })).toEqual(['cardio'])
    expect(typesAvecMarches([], 700)).toEqual(['cardio'])
    expect(typesAvecMarches(['haut'], 2500)).toEqual(['haut', 'cardio'])
    expect([compte(0, 0), compte(3, 6), compte(2, 5)]).toEqual([false, true, false])
  })

  it('le haut hier : on conseille le bas ; beaucoup de marches : on ménage les jambes', () => {
    const f = (j: Activite[]) => fatigue(j, '2026-12-29')
    expect(f([act('2026-12-27')])).toBeNull()
    expect(f([marches('2026-12-28', 700)])).toBeNull()
    expect(conseil(f([act('2026-12-28')]), { zone: 'Haut du corps', envie: 'Muscu' })?.reglage).toEqual({ zone: 'Bas du corps' })
    expect(conseil(f([act('2026-12-28')]), { zone: 'Bas du corps', envie: 'Muscu' })).toBeNull()
    expect(conseil(f([marches('2026-12-28', 1100)]), { zone: 'Bas du corps', envie: 'Muscu' })?.reglage).toEqual({ zone: 'Haut du corps' })
    expect(conseil(f([act('2026-12-28', { types: ['haut', 'bas'] })]), { zone: 'Corps entier', envie: 'Muscu' })?.reglage).toEqual({ envie: 'Mobilité' })
    expect(aMenager(f([marches('2026-12-28', 1100)]), 'Corps entier', muscles)).toContain('quadriceps')
    expect(aMenager(f([marches('2026-12-28', 1100)]), 'Bas du corps', muscles)).toEqual([])
  })

  it('après beaucoup de marches, une séance corps entier a nettement moins d\'exercices de jambes', () => {
    const p: Parametres = { duree: 30, envie: 'Muscu', zone: 'Corps entier', techniques: ['Simple', 'À apprendre'], monMateriel: ['halteres', 'tapis'] }
    const jambes = (menager?: string[]) => {
      let k = 0
      for (let g = 0; g < 25; g++)
        k += generer({ ...p, menager }, cat, g).corps.filter((b) => exerciceParId.get(b.exerciceId)!.musclesPrincipaux.some((m) => ['quadriceps', 'fessiers', 'mollets'].includes(m))).length
      return k
    }
    expect(jambes(['quadriceps', 'fessiers', 'mollets'])).toBeLessThan(jambes() * 0.4)
  })
})

describe('objectif marches', () => {
  const o = { nombre: 10000, fin: '2027-03-31' }
  const REFERENCE = [2000, 2500, 3000, 2500, 3600, 4400, 5200, 4000, 6000, 7000, 8000, 6000, 10000]

  it('donne le plan de référence de 13 semaines, avec la grande semaine à la fin', () => {
    const p = planMarches(o, [], '2026-12-28')
    expect(p.semaines.map((s) => s.cible)).toEqual(REFERENCE)
    expect(p.semaines.map((s) => s.finale).lastIndexOf(true)).toBe(12)
    expect([p.semaines[12].lundi, p.semaines.filter((s) => s.legere).length, p.tenable]).toEqual(['2027-03-22', 3, true])
  })

  it('en suivant le plan, il ne bouge pas ; en ratant des semaines, il redescend puis remonte sans dépasser 30 %', () => {
    const j: Activite[] = []
    REFERENCE.forEach((cible, i) => {
      const lundi = plusJours('2026-12-28', 7 * i)
      expect(planMarches(o, j, lundi).semaines[0].cible, `semaine ${i + 1}`).toBe(cible)
      j.push(marches(lundi, cible))
    })
    // trois semaines sans rien, à la mi-février : on repart de 2 000
    const debut = REFERENCE.slice(0, 5).map((c, i) => marches(plusJours('2026-12-28', 7 * i), c))
    const p = planMarches(o, debut, '2027-02-22')
    expect(p.semaines[0].cible).toBe(2000)
    expect(p.tenable).toBe(false)
    p.semaines.slice(1).forEach((s, i) => expect(s.cible).toBeLessThanOrEqual(1.3 * Math.max(...p.semaines.slice(Math.max(0, i - 2), i + 1).map((x) => x.cible))))
  })

  it('avant le début du plan une séance suffit, après la date il n\'y a plus de semaine', () => {
    expect(planMarches(o, [], '2026-12-25').semaines[0].cible).toBe(1000)
    expect(planMarches(o, [], '2027-03-30').semaines).toEqual([])
  })

  it('l\'objectif se gagne sur 7 jours de suite, à cheval sur deux semaines', () => {
    const j = [marches('2027-01-01', 4000), marches('2027-01-04', 3000), marches('2027-01-04', 1000), marches('2027-01-07', 2000), marches('2027-01-08', 500)]
    expect(meilleurs7Jours(j)).toEqual({ total: 10000, fin: '2027-01-07' })
    expect(planMarches(o, j, '2027-01-08').atteint).toBe(true)
    expect(planMarches(o, j, '2027-01-08').sur7).toBe(6500)
    expect(planMarches({ ...o, record: 1600 }, [marches('2027-01-01', 1000)], '2027-01-08').record).toBe(1600)
  })

  it('découpe le reste de la semaine en séances de 1 000 à 1 500 marches', () => {
    const s = (cible: number, fait = 0) => seancesRestantes({ lundi: '', cible, fait, legere: false, finale: false })
    expect(REFERENCE.map((c) => s(c)!.taille).every((t) => t >= 1000 && t <= 1500)).toBe(true)
    expect(s(2000)).toEqual({ nombre: 2, taille: 1000 })
    expect(s(10000)).toEqual({ nombre: 7, taille: 1450 })
    expect(s(2000, 1000)).toEqual({ nombre: 1, taille: 1000 })
    expect(s(2000, 2100)).toBeNull()
  })
})

describe('supprimer une séance de pompes', () => {
  const materiel = ['banc', 'tapis', 'halteres']
  const jouer = (e: EtatPompes, r: Ressenti, jour: number) => {
    const { journal: _, ...avant } = e
    const apres = apresSeance(e, r, e, Date.parse('2027-01-01') + jour * 864e5, materiel, cat)
    return { apres, avant, date: apres.journal.at(-1)!.date }
  }

  it('la dernière : on revient exactement avant', () => {
    const e = jouer(demarrer(2), 'facile', 0).apres
    const s = jouer(e, 'facile', 2)
    expect(retirerSeance(s.apres, s.date, s.avant, materiel, cat)).toEqual(e)
  })
  it('une plus ancienne : les suivantes sont rejouées', () => {
    const a = jouer(demarrer(2), 'dur', 0)
    const b = jouer(a.apres, 'dur', 2) // deuxième « dur » : on monte
    expect(b.apres.marche).toBe(1)
    const r = retirerSeance(b.apres, a.date, a.avant, materiel, cat)
    expect([r.marche, r.durs, r.journal.length]).toEqual([0, 1, 1])
  })
  it('un palier changé à la main depuis est gardé', () => {
    const s = jouer(demarrer(2), 'facile', 0)
    const r = retirerSeance({ ...s.apres, palier: 5, marche: 0 }, s.date, s.avant, materiel, cat)
    expect([r.palier, r.marche, r.journal.length]).toEqual([5, 0, 0])
  })
})

describe('sur l\'appareil', () => {
  it('une séance ne compte qu\'une fois, se supprime avec ses effets, et tout peut revenir', async () => {
    const { chargerJournal, garderActivite, garderSeance, supprimerActivite } = await import('../src/storage/journal')
    const { chargerPompes, enregistrerPompes } = await import('../src/storage/pompes')
    const { chargerEfforts, enregistrerEffort } = await import('../src/storage/efforts')
    const depart = demarrer(2)
    const seance = seancePompes(depart, ['tapis'], cat)
    expect(garderSeance('pompes', seance, [2, 1, 5], 18.4, 'p1')).toBe(true)
    garderSeance('pompes', seance, [1], 3, 'p1')
    const [a] = chargerJournal()
    expect([chargerJournal().length, a.minutes, a.exercices!.length, a.types]).toEqual([1, 18, 3, ['haut']])
    const apres = apresSeance(depart, 'facile', depart, Date.now(), ['tapis'], cat)
    enregistrerPompes(apres)
    enregistrerEffort('squat', { cran: 1, biens: 0, seance: 'p1', avant: { cran: 0, biens: 0 } })
    enregistrerEffort('planche', { cran: 2, biens: 0, seance: 'autre', avant: { cran: 1, biens: 0 } })
    const { journal: _, ...avant } = depart
    garderActivite({ ...a, pompes: { date: apres.journal[0].date, avant } })
    const annuler = supprimerActivite('p1')
    expect([chargerJournal().length, chargerPompes()!.marche, chargerPompes()!.journal.length, Object.keys(chargerEfforts())]).toEqual([0, 0, 0, ['planche']])
    annuler()
    expect([chargerJournal().length, chargerPompes(), Object.keys(chargerEfforts()).length]).toEqual([1, apres, 2])
  })

  it('une séance quittée en route compte si la moitié est faite', async () => {
    const { chargerJournal, solderEnCours } = await import('../src/storage/journal')
    const { chargerEnCours, enregistrerEnCours } = await import('../src/storage/seances')
    const seance = generer({ duree: 20, envie: 'Muscu', zone: 'Haut du corps', techniques: ['Simple'], monMateriel: [] }, cat, 1)
    const nb = seance.echauffement.length + seance.corps.length
    const poser = (faits: number, date: number) => enregistrerEnCours('libre', { seance, index: 3, faits: Array.from({ length: faits }, (_, i) => i + 1), actif: 600, fini: false, passage: `s${faits}`, date })
    poser(nb - 1, Date.now())
    solderEnCours('libre') // encore possible de la reprendre : on n'y touche pas
    expect([chargerJournal().length, !!chargerEnCours('libre')]).toEqual([0, true])
    poser(nb - 1, Date.now() - 20 * 3600e3)
    solderEnCours('libre')
    expect([chargerJournal().length, chargerJournal()[0].minutes, memoire.has('sport-maison.en-cours.libre.v1')]).toEqual([1, 10, false])
    poser(1, Date.now())
    solderEnCours('libre', true)
    expect(chargerJournal().length).toBe(1)
  })

  it('la sauvegarde se relit à l\'identique et refuse un fichier qui n\'en est pas un', async () => {
    const { creerSauvegarde, lireSauvegarde, restaurer } = await import('../src/storage/sauvegarde')
    memoire.set('sport-maison.journal.v1', '[1]')
    memoire.set('autre-site', 'x')
    const texte = JSON.stringify(creerSauvegarde())
    memoire.set('sport-maison.journal.v1', '[]')
    memoire.set('sport-maison.objectifs.v1', '{}')
    expect(restaurer(lireSauvegarde(texte)!)).toBe(true)
    expect(Object.fromEntries(memoire)).toEqual({ 'autre-site': 'x', 'sport-maison.journal.v1': '[1]' })
    for (const faux of ['', '{}', 'null', '{"appli":"sport-maison","version":1,"date":"2027-01-01","donnees":{"autre":"1"}}', texte.replace('[1]', '[1')])
      expect(lireSauvegarde(faux)).toBeNull()
  })
})
