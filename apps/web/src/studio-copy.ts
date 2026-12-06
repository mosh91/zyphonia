export const enStudio = {
  studioControls: 'Studio controls', instrumentSound: 'Instrument sound',
  instrument_triangle: 'Triangle keys', instrument_sine: 'Soft sine', instrument_square: 'Pulse keys',
  startTakeRecording: 'Record MIDI', stopTakeRecording: 'Stop recording',
  takeRecording: 'Recording MIDI. Play the piano, then stop to save your take.',
  takeSaved: 'MIDI take saved on this device.', takeEmpty: 'Play at least one note to save a MIDI take.',
  takeSaveError: 'The MIDI take could not be saved. Try again.',
  midiTakes: 'MIDI takes ({{count}})', takeDuration: '{{seconds, number(maximumFractionDigits: 1)}} s',
  takeDownload: 'Download MIDI', takeDownloadError: 'The MIDI take could not be downloaded.',
  takeRemove: 'Remove take', takeRemoveConfirm: 'Remove this MIDI take from this device?',
  takeConfirmRemove: 'Remove MIDI take', takeRemoved: 'MIDI take removed.',
  takeRemoveError: 'The MIDI take could not be removed.',
} as const

export const esStudio: Record<keyof typeof enStudio, string> = {
  studioControls: 'Controles de Estudio', instrumentSound: 'Sonido del instrumento',
  instrument_triangle: 'Teclas triangulares', instrument_sine: 'Seno suave', instrument_square: 'Teclas de pulso',
  startTakeRecording: 'Grabar MIDI', stopTakeRecording: 'Detener grabación',
  takeRecording: 'Grabando MIDI. Toca el piano y detén la grabación para guardar la toma.',
  takeSaved: 'Toma MIDI guardada en este dispositivo.', takeEmpty: 'Toca al menos una nota para guardar una toma MIDI.',
  takeSaveError: 'No se pudo guardar la toma MIDI. Inténtalo de nuevo.',
  midiTakes: 'Tomas MIDI ({{count}})', takeDuration: '{{seconds, number(maximumFractionDigits: 1)}} s',
  takeDownload: 'Descargar MIDI', takeDownloadError: 'No se pudo descargar la toma MIDI.',
  takeRemove: 'Quitar toma', takeRemoveConfirm: '¿Quitar esta toma MIDI de este dispositivo?',
  takeConfirmRemove: 'Quitar toma MIDI', takeRemoved: 'Toma MIDI eliminada.',
  takeRemoveError: 'No se pudo quitar la toma MIDI.',
}
