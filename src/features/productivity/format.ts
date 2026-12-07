export const localZone = 'America/Bogota'
const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: localZone })
const localTime = new Intl.DateTimeFormat('es-CO', { timeZone: localZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export function bogotaDay(value: string | Date) {
  return localDate.format(new Date(value))
}

export function bogotaInput(value: string | Date) {
  const date = new Date(value)
  return localDate.format(date) + 'T' + localTime.format(date)
}

export function bogotaTimestamp(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error('Selecciona una fecha y una hora válidas.')
  const date = new Date(value + '-05:00')
  if (!Number.isFinite(date.valueOf()) || bogotaInput(date) !== value) throw new Error('Selecciona una fecha y una hora válidas.')
  return date.toISOString()
}

export const shortDay = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'UTC' })
export const fullDay = new Intl.DateTimeFormat('es-CO', { dateStyle: 'full', timeZone: 'UTC' })
export const activityTime = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: localZone })

export function dayLabel(day: string, formatter = shortDay) {
  return formatter.format(new Date(day + 'T12:00:00Z'))
}

export function dateShift(day: string, delta: number) {
  const date = new Date(day + 'T12:00:00Z')
  date.setUTCDate(date.getUTCDate() + delta)
  return date.toISOString().slice(0, 10)
}

export function formText(form: FormData, name: string) {
  const value = form.get(name)
  return typeof value === 'string' ? value.trim() : ''
}

export function requiredText(form: FormData, name: string, message: string) {
  const value = formText(form, name)
  if (!value) throw new Error(message)
  return value
}

export const eventTypes = { manual: 'Evento', meeting: 'Reunión', deliverable: 'Entregable', milestone: 'Hito' }
export const journalTypes = {
  meeting: 'Reunión', progress: 'Avance', decision: 'Decisión', problem: 'Problema',
  commitment: 'Compromiso', technical_change: 'Cambio técnico', deliverable: 'Entregable', milestone: 'Hito', system: 'Actividad automática',
}

export function activeProject(project: { archived_at: string | null; deleted_at: string | null }) {
  return !project.archived_at && !project.deleted_at
}
