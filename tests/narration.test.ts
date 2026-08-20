import { describe, expect, it } from 'vitest'
import { FAST_RATE, SEGMENT_PAUSE_MS, segmentsFrom, Narrator } from '../src/player/narration'

function screen(html: string): HTMLElement {
  const node = document.createElement('div')
  node.innerHTML = html
  document.body.appendChild(node)
  return node
}

describe('découpage de la narration', () => {
  it('produit un segment par élément de bloc', () => {
    const node = screen('<h2>Le titre</h2><p>Premier paragraphe.</p><p>Second paragraphe.</p>')
    expect(segmentsFrom(node)).toEqual(['Le titre', 'Premier paragraphe.', 'Second paragraphe.'])
  })

  it('retire les emojis, qu’un moteur vocal épellerait', () => {
    const node = screen('<p>🧾 Une trace écrite compte.</p>')
    expect(segmentsFrom(node)).toEqual(['Une trace écrite compte.'])
  })

  it('ignore le bruit : espaces multiples et fragments d’un seul caractère', () => {
    const node = screen('<p>Deux   espaces</p><span>·</span><p> </p>')
    expect(segmentsFrom(node)).toEqual(['Deux espaces'])
  })

  it('ne renvoie rien pour un écran vide', () => {
    expect(segmentsFrom(screen(''))).toEqual([])
  })
})

describe('narrateur', () => {
  it('démarre à vitesse normale', () => {
    expect(new Narrator().rate).toBe(1)
  })

  it('accélère la voix sans laisser les silences en arrière', () => {
    // La pause suit la vitesse : sinon on obtiendrait un débit rapide
    // entrecoupé des mêmes blancs, ce qui ne fait gagner presque rien.
    expect(SEGMENT_PAUSE_MS / FAST_RATE).toBeLessThan(SEGMENT_PAUSE_MS)
    expect(FAST_RATE).toBeGreaterThan(1)
    expect(FAST_RATE).toBeLessThanOrEqual(1.3)
  })

  it('ne lève jamais d’exception sans voix disponible dans l’environnement', () => {
    const narrator = new Narrator()
    const node = screen('<p>Un texte à lire.</p>')
    expect(() => narrator.speak(node, 'fr')).not.toThrow()
    expect(() => narrator.stop()).not.toThrow()
    expect(() => narrator.setRate(FAST_RATE)).not.toThrow()
    expect(narrator.speaking).toBe(false)
  })

  it('s’arrête proprement même sans lecture en cours', () => {
    const narrator = new Narrator()
    expect(() => {
      narrator.stop()
      narrator.stop()
    }).not.toThrow()
  })
})
