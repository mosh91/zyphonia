import { maxMusicXmlSize, readMusicXml, type MusicXmlResult } from '@zyphonia/music-engine'

// Some notation editors include the historical public MusicXML DTD. Strip a
// known declaration before parsing so the browser never receives external IDs.
const publicDoctype = /<!DOCTYPE score-partwise\s+PUBLIC\s+"-\/\/Recordare\/\/DTD MusicXML [1-4]\.0 Partwise\/\/EN"\s+"https?:\/\/www\.musicxml\.org\/dtds\/partwise\.dtd"\s*>/

export function parseMusicXmlSource(source: string): MusicXmlResult {
  if (source.length > maxMusicXmlSize) return { error: 'tooLarge' }
  const xml = source.replace(publicDoctype, '')
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) return { error: 'unsupported' }
  const document = new DOMParser().parseFromString(xml, 'application/xml')
  if (!document.documentElement || document.getElementsByTagNameNS('*', 'parsererror').length) return { error: 'invalid' }
  return readMusicXml(document.documentElement)
}
