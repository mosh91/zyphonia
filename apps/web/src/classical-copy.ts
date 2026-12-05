export const enClassical = {
  classicalRepertoire: 'Classical excerpts',
  furElise: 'Für Elise',
  bachPrelude: 'Prelude in C major, BWV 846',
  mozartSonata: 'Piano Sonata No. 16 in C major, K. 545',
  eliseExcerpt: 'Right-hand practice from the pickup through measure 2. Play the highlighted notes at your own pace.',
  bachExcerpt: 'Measures 1–2. This single-staff exercise combines the attacks from both hands into one arpeggio line.',
  mozartExcerpt: 'Right-hand practice for measures 1–4 of the Allegro. Begin with the written melody and leave out the trill.',
} as const

export const esClassical: Record<keyof typeof enClassical, string> = {
  classicalRepertoire: 'Fragmentos clásicos',
  furElise: 'Para Elisa',
  bachPrelude: 'Preludio en do mayor, BWV 846',
  mozartSonata: 'Sonata para piano n.º 16 en do mayor, K. 545',
  eliseExcerpt: 'Practica la mano derecha desde la anacrusa hasta el compás 2. Toca a tu ritmo las notas resaltadas.',
  bachExcerpt: 'Compases 1–2. Este ejercicio reúne las pulsaciones de ambas manos en una sola línea de arpegios.',
  mozartExcerpt: 'Practica la mano derecha en los compases 1–4 del Allegro. Empieza por la melodía escrita y omite el trino.',
}
