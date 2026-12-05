export const enMidiFile = {
  importMidi: 'Import MIDI', midiFile: 'Choose a MIDI file', midiUntitled: 'Untitled MIDI',
  midiFileHelp: 'Choose a Standard MIDI File of 512 KiB or less to practice a pitched track. The file stays on this device.',
  saveMidi: 'Save MIDI and practice',
  midiFile_invalid: 'This MIDI file is malformed or could not be read.',
  midiFile_unsupported: 'Use a format 0 or 1 MIDI file with quarter-note timing and at most 64 tracks.',
  midiFile_tooLarge: 'Choose a MIDI file of 512 KiB or less.',
  midiFile_noNotes: 'No playable pitched tracks were found. Choose a file with pitched notes and chords of up to ten notes.',
  midiPracticeIntro: 'Choose a track and play each group of notes at your own pace. Notes that start together are practiced as a chord.',
  midiTrack: 'MIDI track', midiTrackChoice: 'Track {{track}} · {{count}} steps', midiTrackWide: 'Track {{track}} · chords exceed ten notes',
  midiReviewTitle: '{{title}} · Track {{track}}, section {{section}}',
  midiSection: 'Practice section', midiSectionChoice: 'Steps {{from}}–{{to}}',
} as const

export const esMidiFile: Record<keyof typeof enMidiFile, string> = {
  importMidi: 'Importar MIDI', midiFile: 'Elegir archivo MIDI', midiUntitled: 'MIDI sin título',
  midiFileHelp: 'Elige un archivo MIDI estándar de hasta 512 KiB para practicar una pista melódica. El archivo queda en este dispositivo.',
  saveMidi: 'Guardar MIDI y practicar',
  midiFile_invalid: 'El archivo MIDI no es válido o no se pudo leer.',
  midiFile_unsupported: 'Usa un archivo MIDI de formato 0 o 1 con unidades por negra y un máximo de 64 pistas.',
  midiFile_tooLarge: 'Elige un archivo MIDI de 512 KiB o menos.',
  midiFile_noNotes: 'No se encontraron pistas que se puedan practicar. Elige un archivo con notas melódicas y acordes de hasta diez notas.',
  midiPracticeIntro: 'Elige una pista y toca cada grupo de notas a tu ritmo. Las notas que empiezan juntas se practican como un acorde.',
  midiTrack: 'Pista MIDI', midiTrackChoice: 'Pista {{track}} · {{count}} pasos', midiTrackWide: 'Pista {{track}} · acordes de más de diez notas',
  midiReviewTitle: '{{title}} · Pista {{track}}, sección {{section}}',
  midiSection: 'Sección de práctica', midiSectionChoice: 'Pasos {{from}}–{{to}}',
}
