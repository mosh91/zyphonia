export const enCatalog = {
  catalogTitle: 'Repertoire catalog', catalogIntro: 'Practice hymn chord charts and classical opening excerpts from public-domain sources.',
  catalogPublicDomain: 'Public-domain source', catalogSource: 'Source edition for {{title}}',
  offlineTitle: 'Offline practice', offlineIntro: 'Save the app, the built-in repertoire, and notation fonts for practice without a connection. External recordings and edition links require internet access.',
  offlineUnsupported: 'Offline downloads require a production build on HTTPS or localhost and a browser with offline storage.',
  offlineDownload: 'Download for offline practice', offlineRefresh: 'Refresh download', offlineRemove: 'Remove download',
  offlineDownloading: 'Downloading practice files…', offlineRemoving: 'Removing download…',
  offlineReady: 'Available offline · {{size}} MiB', offlineRemoved: 'Offline download removed.',
  offlineIncomplete: 'Some offline files are missing. Download them again while connected.',
  offlineReadError: 'Offline storage could not be checked.', offlineSaveError: 'The download could not be completed. Check your connection and browser storage, then try again.',
  offlineRemoveError: 'The download could not be removed. Try again.',
} as const

export const esCatalog: Record<keyof typeof enCatalog, string> = {
  catalogTitle: 'Catálogo de repertorio', catalogIntro: 'Practica acordes de himnos y fragmentos clásicos de fuentes de dominio público.',
  catalogPublicDomain: 'Fuente de dominio público', catalogSource: 'Edición de referencia de {{title}}',
  offlineTitle: 'Práctica sin conexión', offlineIntro: 'Guarda la aplicación, el repertorio incluido y las fuentes de notación para practicar sin conexión. Las grabaciones externas y los enlaces a ediciones requieren internet.',
  offlineUnsupported: 'Para descargar, abre una versión de producción en HTTPS o localhost y usa un navegador con almacenamiento sin conexión.',
  offlineDownload: 'Descargar para practicar sin conexión', offlineRefresh: 'Actualizar descarga', offlineRemove: 'Quitar descarga',
  offlineDownloading: 'Descargando archivos de práctica…', offlineRemoving: 'Quitando la descarga…',
  offlineReady: 'Disponible sin conexión · {{size}} MiB', offlineRemoved: 'Se quitó la descarga sin conexión.',
  offlineIncomplete: 'Faltan archivos. Descárgalos de nuevo cuando tengas conexión.',
  offlineReadError: 'No se pudo consultar el almacenamiento sin conexión.', offlineSaveError: 'No se completó la descarga. Comprueba tu conexión y el almacenamiento del navegador y vuelve a intentarlo.',
  offlineRemoveError: 'No se pudo quitar la descarga. Inténtalo de nuevo.',
}
