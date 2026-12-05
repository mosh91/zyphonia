export const enPlanner = {
  planner: 'Practice planner', planIntro: 'Choose how much time you have, then open a lesson or song for each part of your session.',
  planSession: 'Today’s session', planLength: 'Session length', planEmphasis: 'Focus', planMinutes: '{{count}} min',
  area_balanced: 'Balanced', area_technique: 'Technique', area_theory: 'Theory', area_reading: 'Reading', area_repertoire: 'Repertoire',
  planPracticed: 'Practiced today', planFree: 'Play freely in Studio', planReviews: 'Spaced reviews',
  planEmpty: 'Complete a lesson or song to schedule your first review for tomorrow.',
  planClear: 'You’re up to date for today.', planLoading: 'Loading practice history…',
  planDueToday: 'Due today', planOverdue: 'Due since {{date}}', planUpcoming: 'Upcoming reviews ({{count}})',
  planTimedTitle: 'Play on the beat · {{bpm}} BPM', planSongShift: '{{title}} · {{shift}} semitones',
  planSongUnavailable: 'This song is unavailable on this device. Choose another song or restore a local backup.',
} as const

export const esPlanner: Record<keyof typeof enPlanner, string> = {
  planner: 'Plan de práctica', planIntro: 'Elige cuánto tiempo tienes y abre una lección o canción para cada parte de tu sesión.',
  planSession: 'Sesión de hoy', planLength: 'Duración de la sesión', planEmphasis: 'Enfoque', planMinutes: '{{count}} min',
  area_balanced: 'Equilibrado', area_technique: 'Técnica', area_theory: 'Teoría', area_reading: 'Lectura', area_repertoire: 'Repertorio',
  planPracticed: 'Practicado hoy', planFree: 'Toca libremente en el Estudio', planReviews: 'Repasos espaciados',
  planEmpty: 'Completa una lección o una canción para programar tu primer repaso para mañana.',
  planClear: 'Estás al día con tus repasos.', planLoading: 'Cargando el historial de práctica…',
  planDueToday: 'Para hoy', planOverdue: 'Pendiente desde el {{date}}', planUpcoming: 'Próximos repasos ({{count}})',
  planTimedTitle: 'Toca al pulso · {{bpm}} BPM', planSongShift: '{{title}} · {{shift}} semitonos',
  planSongUnavailable: 'Esta canción no está disponible en este dispositivo. Elige otra o restaura una copia de seguridad local.',
}
