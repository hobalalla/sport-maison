import { describe, expect, it } from 'vitest'
import { exercices, materiels, muscles } from '../src/data'
import { FILTRES_VIDES, filtrer, type Filtres } from '../src/logic/filtres'

const f = (p: Partial<Filtres>) => filtrer(exercices, { ...FILTRES_VIDES, ...p }, materiels, muscles)

describe('filtres du catalogue', () => {
  it('avec haltères et tapis, tous les exercices sans banc sont visibles', () => {
    const sansBanc = exercices.filter((e) => !e.materiel.some((m) => m.startsWith('banc')))
    expect(sansBanc.length).toBeGreaterThan(200)
    expect(f({ monMateriel: ['halteres', 'tapis'] })).toEqual(sansBanc)
  })

  it('le banc plat ajoute ses exercices, le banc inclinable les a tous', () => {
    const plat = f({ monMateriel: ['halteres', 'tapis', 'banc'] })
    expect(plat.map((e) => e.id)).toContain('developpe-couche-halteres')
    expect(plat.some((e) => e.materiel.includes('banc-inclinable'))).toBe(false)
    expect(f({ monMateriel: ['halteres', 'tapis', 'banc-inclinable'] })).toHaveLength(exercices.length)
  })

  it('avec seulement le tapis, aucun exercice qui exige des haltères', () => {
    const liste = f({ monMateriel: ['tapis'] })
    expect(liste.length).toBeGreaterThan(0)
    expect(liste.some((e) => e.materiel.includes('halteres'))).toBe(false)
    // les exercices « aucun ou haltères » restent, ils se font sans charge
    expect(liste.map((e) => e.id)).toContain('fentes-arriere')
    expect(liste.map((e) => e.id)).toContain('planche')
  })

  it('sans matériel : mur et chaise restent disponibles, le tapis non', () => {
    const ids = f({ monMateriel: [] }).map((e) => e.id)
    expect(ids).toContain('pompes-mur')
    expect(ids).toContain('chaise-contre-le-mur')
    expect(ids).not.toContain('planche')
  })

  it('les filtres se combinent', () => {
    const liste = f({ categorie: 'Gainage', techniques: ['Simple'], monMateriel: ['tapis'] })
    expect(liste.length).toBeGreaterThan(0)
    for (const e of liste) {
      expect(e.categorie).toBe('Gainage')
      expect(e.technique).toBe('Simple')
    }
    expect(liste.map((e) => e.id)).not.toContain('hollow-hold')
  })

  it('plusieurs techniques à la fois', () => {
    const deux = new Set(f({ techniques: ['Simple', 'À apprendre'] }).map((e) => e.technique))
    expect([...deux].sort()).toEqual(['Simple', 'À apprendre'])
    expect(f({ techniques: [] })).toEqual(f({ techniques: ['Simple', 'À apprendre', 'Technique'] }))
  })

  it('filtre par muscle et par zone', () => {
    expect(f({ muscle: 'triceps' }).every((e) => e.musclesPrincipaux.includes('triceps'))).toBe(true)
    const bas = f({ muscle: 'zone:bas' }).map((e) => e.id)
    expect(bas).toContain('squat-goblet')
    expect(bas).not.toContain('curl-biceps')
  })

  it('la recherche ignore les accents et les majuscules', () => {
    const elevations = f({ recherche: 'elevation' })
    expect(elevations.map((e) => e.id)).toContain('elevations-laterales')
    for (const e of elevations) expect(e.nom).toMatch(/élévation/i)
    expect(f({ recherche: 'POMPES' }).length).toBeGreaterThan(10)
  })
})
