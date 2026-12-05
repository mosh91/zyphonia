export const repertoire = [
  {
    id: 'new-britain', titleKey: 'amazingGrace', tune: 'NEW BRITAIN',
    edition: 'Edwin Othello Excell, 1900',
    credit: 'https://openhymnal.org/Lyrics/Amazing_Grace-New_Britain.html',
    source: '{key: G}\nG D7 Em C G\nG D7 G\nG C G C G\nG Em G D7 G',
  },
  {
    id: 'nicaea', titleKey: 'holyHolyHoly', tune: 'NICAEA',
    edition: 'Hymns Ancient and Modern, 1869',
    credit: 'https://openhymnal.org/Lyrics/Holy_Holy_Holy-Nicaea.html',
    source: '{key: D}\nD Bm A A7 D G Em6 D\nA D A Bm E7 A D A E7 A A7\nD Bm A A7 D G Em6 D\nBm G D D7 G D D7 G Em A7 D',
  },
  {
    id: 'ein-feste-burg', titleKey: 'mightyFortress', tune: 'EIN FESTE BURG',
    edition: 'Common Service Book, 1917',
    credit: 'https://openhymnal.org/Lyrics/A_Mighty_Fortress_Is_Our_God-Ein_Feste_Burg_Isorhythmic.html',
    source: '{key: D}\nD A E A Bm E A Bm F#m G D Bm Em A D\nD A E A Bm E A Bm F#m G D Bm Em A D\nD A Bm E A Bm A D G C#dim D F#m Bm A D6 E E7 A\nG D D7 B Em F# Bm F#m F#m7 G D D7 B Em Am Am7 D',
  },
] as const

export type RepertoireChart = typeof repertoire[number]
