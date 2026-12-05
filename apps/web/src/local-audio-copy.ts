export const enLocalAudio = {
  localAudio: 'Local audio', localAudioIntro: 'Listen to a recording and slow it down for practice. Files stay in this browser.',
  recordingLibrary: 'Your recordings', recordingSelect: 'Recording', recordingLoading: 'Loading recordings…',
  recordingEmpty: 'Import an MP3 or WAV to start listening.', recordingImport: 'Import a recording',
  recordingFile: 'Choose an audio file', recordingHelp: 'MP3 or WAV, up to 50 MiB. Download recordings separately to keep a copy.',
  recordingPlayer: 'Audio player for {{title}}', recordingSpeed: 'Playback speed', recordingRate: '{{rate, number}}×',
  recordingDownload: 'Download original', recordingRemove: 'Remove recording',
  recordingConfirm: 'Remove this recording from the library on this device?',
  recordingConfirmRemove: 'Remove from library', recordingRemoved: 'Recording removed.', recordingSaved: 'Recording saved on this device.',
  recordingUntitled: 'Untitled recording', recordingTooLarge: 'Choose a recording of 50 MiB or less.',
  recordingInvalid: 'This recording could not be played. Choose a readable MP3 or WAV supported by your browser.',
  recordingSaveFailed: 'The recording could not be saved. Check available browser storage and try again.',
  recordingRemoveFailed: 'The recording could not be removed. Try again.',
}

export const esLocalAudio: Record<keyof typeof enLocalAudio, string> = {
  localAudio: 'Audio local', localAudioIntro: 'Escucha una grabación y reduce la velocidad para practicar. Los archivos quedan en este navegador.',
  recordingLibrary: 'Tus grabaciones', recordingSelect: 'Grabación', recordingLoading: 'Cargando grabaciones…',
  recordingEmpty: 'Importa un MP3 o WAV para empezar a escuchar.', recordingImport: 'Importar una grabación',
  recordingFile: 'Elegir archivo de audio', recordingHelp: 'MP3 o WAV de hasta 50 MiB. Descarga cada grabación por separado para guardar una copia.',
  recordingPlayer: 'Reproductor de {{title}}', recordingSpeed: 'Velocidad de reproducción', recordingRate: '{{rate, number}}×',
  recordingDownload: 'Descargar original', recordingRemove: 'Quitar grabación',
  recordingConfirm: '¿Quitar esta grabación de la biblioteca de este dispositivo?',
  recordingConfirmRemove: 'Quitar de la biblioteca', recordingRemoved: 'Grabación eliminada.', recordingSaved: 'Grabación guardada en este dispositivo.',
  recordingUntitled: 'Grabación sin título', recordingTooLarge: 'Elige una grabación de hasta 50 MiB.',
  recordingInvalid: 'No se pudo reproducir la grabación. Elige un MP3 o WAV válido que tu navegador pueda reproducir.',
  recordingSaveFailed: 'No se pudo guardar la grabación. Comprueba el espacio disponible en el navegador e inténtalo de nuevo.',
  recordingRemoveFailed: 'No se pudo quitar la grabación. Inténtalo de nuevo.',
}
