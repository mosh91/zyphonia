import { enStudio, esStudio } from './studio-copy'
import { enPerformance, esPerformance } from './performance-copy'
import { enCatalog, esCatalog } from './catalog-copy'
import { enClassical, esClassical } from './classical-copy'
import { enMediaSync, esMediaSync } from './media-sync-copy'
import { enLocalAudio, esLocalAudio } from './local-audio-copy'
import { enMidiFile, esMidiFile } from './midi-file-copy'
import { enPlanner, esPlanner } from './planner-copy'
import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import { enLearning, esLearning } from './m1-copy'

import { enTimed, esTimed } from './timed-copy'

const en = {
  expandNav: 'Expand navigation', collapseNav: 'Collapse navigation',
  skip: 'Skip to workspace', navigation: 'Workspaces', tagline: 'Learn music. Play freely.',
  learn: 'Learn', studio: 'Studio', settings: 'Settings', local: 'Stored on this device',
  connect: 'Connect MIDI', retryMidi: 'Retry MIDI', startAudio: 'Enable sound', enablingAudio: 'Enabling sound…',
  audioReady: 'Sound on', audioError: 'Sound could not start. Try enabling it again.',
  stop: 'Stop sound', stopped: 'All Zyphonia notes stopped.',
  idle: 'Connect a USB MIDI keyboard to play here.',
  requesting: 'Waiting for browser MIDI permission…',
  unsupported: 'Web MIDI is unavailable here. Try Chrome or Edge, or use the piano below.',
  insecure: 'Open Zyphonia on localhost or HTTPS to connect MIDI.',
  denied: 'MIDI access was blocked. Allow MIDI for this site in your browser settings, then retry.',
  empty: 'No MIDI inputs detected. Plug in a USB MIDI keyboard.',
  opening: 'Opening MIDI input…',
  connected: 'MIDI connected', disconnected: 'MIDI device disconnected. Reconnect it or select another input.',
  midiError: 'MIDI could not open. Check the connection and retry.', midiInput: 'MIDI input',
  genericInput: 'Unnamed MIDI input', missingInput: 'Unavailable input',
  exerciseTitle: 'Build a {{tonic}} major chord',
  exerciseIntro: 'Play three notes one at a time, then hold them together to make a chord.',
  patient: 'Patient mode', steps: '{{done}} of {{total}} complete', sequence: 'Exercise steps',
  together: 'Together', step: 'Step {{number}}', stepDone: 'Complete: {{notes}}', stepCurrent: 'Current: {{notes}}',
  start: 'Start exercise', restart: 'Restart', again: 'Play again', ready: 'The exercise waits for each note. There’s no timer.',
  waiting: 'Play {{notes}}.', waitingChord: 'Hold {{notes}} together. If you play an extra note, release it and replay a target.',
  wrong: 'Try again. The target is {{notes}}.', correct: 'Correct. Next: {{notes}}.',
  correctChord: 'Correct. Now hold {{notes}} together.',
  complete: 'Exercise complete', result: '{{accuracy}}% pitch accuracy',
  mastered: 'Mastery reached', practiceMore: 'Practice again to reach {{threshold}}% mastery.',
  lastResult: 'Last result: {{accuracy}}% pitch accuracy', resultPending: 'Saving on this device…',
  resultSaveError: 'This result could not be saved.', retrySave: 'Retry save',
  freePlay: 'Play freely', studioIntro: 'Play the virtual piano or connect a MIDI keyboard and hear the built-in synth.',
  piano: 'Piano keyboard', keyLabel: '{{note}}', targetKey: '{{note}}, target note',
  focusHint: 'Focus the piano. Use A–K to play, arrows to move, and Enter or Space to play the focused key.',
  chordHint: 'For the chord, hold A, D and G together or turn on Latch keys and click all three notes.',
  latch: 'Latch keys', latchHint: 'Click a key to hold it. Click it again to release it.',
  sustainOn: 'Sustain on', sustainOff: 'Sustain off', noNotes: 'No active notes',
  velocity: 'Velocity {{value}}', held: 'Held', sustained: 'Sustained',
  rangeLabel: '{{low}} to {{high}}', rangeFallback: 'Showing an exercise range that includes the target notes.',
  settingsIntro: 'Choose how Zyphonia looks, labels notes and plays sound.',
  appearance: 'Appearance', language: 'Language', theme: 'Theme', system: 'System',
  english: 'English', spanish: 'Español', light: 'Light', dark: 'Dark',
  keyboardSettings: 'Keyboard', range: 'Key range', custom: 'Custom range', keys: '{{count}} keys',
  lowNote: 'Lowest MIDI note', highNote: 'Highest MIDI note', applyRange: 'Apply range',
  rangeError: 'Enter MIDI note numbers from 0 to 127, with the lowest note first.',
  naming: 'Note names', matchLanguage: 'Follow language', american: 'American (C, D, E)', latin: 'Latin (Do, Re, Mi)',
  audioRouting: 'Sound output', software: 'Zyphonia synth', hardware: 'Keyboard sound only', both: 'Both sounds',
  softwareHelp: 'Sound comes from your Mac or computer. Turn off Local Control on your MIDI keyboard to silence its built-in sound.',
  hardwareHelp: 'Zyphonia’s synth is muted. Keep Local Control on to hear the physical keyboard.',
  bothHelp: 'Keep Local Control on to hear your keyboard alongside the Zyphonia synth.',
  storageReadError: 'Local data could not be loaded. Check browser storage permissions and reload.',
  storageWriteError: 'Settings could not be saved on this device.', retrySettings: 'Retry saving settings',
} as const

const es: Record<keyof typeof en, string> = {
  expandNav: 'Expandir navegación', collapseNav: 'Contraer navegación',
  skip: 'Saltar al espacio de trabajo', navigation: 'Espacios de trabajo', tagline: 'Aprende música. Toca con libertad.',
  learn: 'Aprender', studio: 'Estudio', settings: 'Ajustes', local: 'Datos guardados en este dispositivo',
  connect: 'Conectar MIDI', retryMidi: 'Reintentar MIDI', startAudio: 'Activar sonido', enablingAudio: 'Activando sonido…',
  audioReady: 'Sonido activo', audioError: 'No se pudo activar el sonido. Inténtalo de nuevo.',
  stop: 'Detener sonido', stopped: 'Se detuvieron todas las notas de Zyphonia.',
  idle: 'Conecta un teclado USB MIDI para tocar aquí.',
  requesting: 'Esperando permiso MIDI del navegador…',
  unsupported: 'MIDI web no está disponible aquí. Usa Chrome o Edge, o toca el piano virtual.',
  insecure: 'Abre Zyphonia en localhost o con HTTPS para conectar MIDI.',
  denied: 'Se bloqueó el acceso MIDI. Permite MIDI para este sitio en el navegador y vuelve a intentarlo.',
  empty: 'No se detectaron entradas MIDI. Conecta un teclado USB MIDI.',
  opening: 'Abriendo la entrada MIDI…',
  connected: 'MIDI conectado', disconnected: 'Se desconectó el dispositivo MIDI. Reconéctalo o elige otra entrada.',
  midiError: 'No se pudo abrir MIDI. Revisa la conexión y vuelve a intentarlo.', midiInput: 'Entrada MIDI',
  genericInput: 'Entrada MIDI sin nombre', missingInput: 'Entrada no disponible',
  exerciseTitle: 'Forma un acorde de {{tonic}} mayor',
  exerciseIntro: 'Toca tres notas por separado y después mantenlas pulsadas juntas para formar un acorde.',
  patient: 'Modo paciente', steps: '{{done}} de {{total}} completados', sequence: 'Pasos del ejercicio',
  together: 'Juntas', step: 'Paso {{number}}', stepDone: 'Completado: {{notes}}', stepCurrent: 'Actual: {{notes}}',
  start: 'Iniciar ejercicio', restart: 'Reiniciar', again: 'Volver a tocar', ready: 'El ejercicio espera cada nota sin límite de tiempo.',
  waiting: 'Toca {{notes}}.', waitingChord: 'Mantén pulsadas {{notes}} juntas. Si tocas una nota adicional, suéltala y vuelve a tocar una nota objetivo.',
  wrong: 'Inténtalo de nuevo. Toca {{notes}}.', correct: 'Correcto. Ahora: {{notes}}.',
  correctChord: 'Correcto. Ahora mantén pulsadas {{notes}} juntas.',
  complete: 'Ejercicio completado', result: '{{accuracy}}% de precisión de notas',
  mastered: 'Dominio alcanzado', practiceMore: 'Practica otra vez para alcanzar el {{threshold}}% de dominio.',
  lastResult: 'Último resultado: {{accuracy}}% de precisión de notas', resultPending: 'Guardando en este dispositivo…',
  resultSaveError: 'No se pudo guardar este resultado.', retrySave: 'Reintentar guardado',
  freePlay: 'Toca con libertad', studioIntro: 'Toca el piano virtual o conecta un teclado MIDI para escuchar el sintetizador integrado.',
  piano: 'Teclado de piano', keyLabel: '{{note}}', targetKey: '{{note}}, nota objetivo',
  focusHint: 'Enfoca el piano. Usa A–K para tocar, las flechas para moverte y Enter o Espacio para tocar la tecla enfocada.',
  chordHint: 'Para el acorde, mantén A, D y G juntas, o activa Fijar teclas y pulsa las tres notas.',
  latch: 'Fijar teclas', latchHint: 'Pulsa una tecla para mantenerla y vuelve a pulsarla para soltarla.',
  sustainOn: 'Pedal activo', sustainOff: 'Pedal inactivo', noNotes: 'Sin notas activas',
  velocity: 'Velocidad {{value}}', held: 'Pulsada', sustained: 'Sostenida',
  rangeLabel: '{{low}} a {{high}}', rangeFallback: 'Se muestra un rango que incluye las notas del ejercicio.',
  settingsIntro: 'Elige la apariencia, los nombres de las notas y la salida de sonido de Zyphonia.',
  appearance: 'Apariencia', language: 'Idioma', theme: 'Tema', system: 'Sistema',
  english: 'English', spanish: 'Español', light: 'Claro', dark: 'Oscuro',
  keyboardSettings: 'Teclado', range: 'Rango de teclas', custom: 'Rango personalizado', keys: '{{count}} teclas',
  lowNote: 'Nota MIDI más grave', highNote: 'Nota MIDI más aguda', applyRange: 'Aplicar rango',
  rangeError: 'Escribe números de nota MIDI de 0 a 127. La nota más grave va primero.',
  naming: 'Nombre de las notas', matchLanguage: 'Según el idioma', american: 'Americana (C, D, E)', latin: 'Latina (Do, Re, Mi)',
  audioRouting: 'Salida de sonido', software: 'Sintetizador de Zyphonia', hardware: 'Solo el teclado físico', both: 'Ambos sonidos',
  softwareHelp: 'El sonido sale de tu computadora. Desactiva el control local en tu teclado MIDI para silenciar su sonido integrado.',
  hardwareHelp: 'El sintetizador de Zyphonia está silenciado. Mantén activo el control local para escuchar el teclado físico.',
  bothHelp: 'Mantén activo el control local para escuchar el teclado junto al sintetizador de Zyphonia.',
  storageReadError: 'No se pudieron cargar los datos. Revisa los permisos de almacenamiento del navegador y recarga.',
  storageWriteError: 'No se pudieron guardar los ajustes en este dispositivo.', retrySettings: 'Reintentar guardado de ajustes',
}

export const systemLanguage = () => navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en'

void i18next.use(initReactI18next).init({
  resources: { en: { translation: { ...en, ...enLearning, ...enTimed, ...enPlanner, ...enMidiFile, ...enLocalAudio, ...enMediaSync, ...enClassical, ...enCatalog, ...enStudio, ...enPerformance } }, es: { translation: { ...es, ...esLearning, ...esTimed, ...esPlanner, ...esMidiFile, ...esLocalAudio, ...esMediaSync, ...esClassical, ...esCatalog, ...esStudio, ...esPerformance } } },
  lng: systemLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

export default i18next
