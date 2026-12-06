export const FILE_LIMIT = 20 * 1024 * 1024
export const STORAGE_BUDGET = 900_000_000

const formats = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain', md: 'text/markdown', markdown: 'text/markdown', csv: 'text/csv',
  json: 'application/json', xml: 'application/xml',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  zip: 'application/zip',
} as const

const aliases: Partial<Record<keyof typeof formats, string[]>> = {
  csv: ['text/plain', 'application/vnd.ms-excel'], md: ['text/plain', 'text/x-markdown'],
  markdown: ['text/plain', 'text/x-markdown'], xml: ['text/xml'], zip: ['application/x-zip-compressed'],
  jpg: ['image/jpg'], jpeg: ['image/jpg'],
}

export const acceptFiles = Object.keys(formats).map((value) => '.' + value).join(',')

export function fileMime(file: Pick<File, 'name' | 'size' | 'type'>) {
  if (!file.size || file.size > FILE_LIMIT) throw new Error('El archivo debe pesar entre 1 byte y 20 MiB.')
  const forbidden = Array.from(file.name).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127 || char === '/' || char === '\\')
  if (file.name.length > 255 || forbidden) throw new Error('El nombre de archivo no es válido.')
  const ext = file.name.match(/\.([a-z\d]+)$/i)?.[1]?.toLowerCase()
  if (!ext || !Object.hasOwn(formats, ext)) throw new Error('Este formato de archivo no está permitido.')
  const key = ext as keyof typeof formats
  const mime = formats[key]
  const browserMime = file.type.toLowerCase().split(';')[0]
  if (browserMime && browserMime !== 'application/octet-stream' && browserMime !== mime && !aliases[key]?.includes(browserMime)) {
    throw new Error('El tipo de archivo no coincide con su extensión.')
  }
  return mime
}

export function formatBytes(size: number) {
  if (size < 1000) return String(size) + ' B'
  const unit = size >= 1_000_000 ? 'MB' : 'kB'
  const value = size / (unit === 'MB' ? 1_000_000 : 1000)
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 }).format(value) + ' ' + unit
}

const imageTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
export function isPreviewImage(mime: string) { return imageTypes.has(mime) }
export function canPreview(mime: string) { return isPreviewImage(mime) || mime === 'application/pdf' }

const uuid = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}'
const reference = new RegExp('^hutrace-file:(' + uuid + ')$')

export function fileReference(id: string) {
  return 'hutrace-file:' + id
}

export function attachmentId(url: string) {
  return reference.exec(url)?.[1]
}
