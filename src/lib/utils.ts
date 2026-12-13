export const uid = () =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)

export const clamp = (n: number, min = 0, max = 100) => Math.min(max, Math.max(min, n))

/** Local date as YYYY-MM-DD (never shifted by UTC). */
export function iso(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const today = () => iso()

export function fromISO(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(value: string, days: number): string {
  const d = fromISO(value)
  d.setDate(d.getDate() + days)
  return iso(d)
}

export function addMonths(value: string, months: number): string {
  const d = fromISO(value)
  d.setDate(1)
  d.setMonth(d.getMonth() + months)
  return iso(d)
}

/** Whole days from today until the date. Negative means the date has passed. */
export function daysUntil(value: string): number {
  const a = fromISO(today()).getTime()
  const b = fromISO(value).getTime()
  return Math.round((b - a) / 86_400_000)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function fmtDate(value?: string, withYear = true): string {
  if (!value) return '—'
  const d = fromISO(value)
  if (Number.isNaN(d.getTime())) return '—'
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ''}`
}

export function fmtDateLong(value?: string): string {
  if (!value) return '—'
  const d = fromISO(value)
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

export function weekdayShort(index: number): string {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][index] ?? ''
}

export function weekdayName(index: number): string {
  return DAYS[index] ?? ''
}

export function relDays(value?: string): string {
  if (!value) return '—'
  const n = daysUntil(value)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  if (n > 1) return `In ${n} days`
  return `${Math.abs(n)} days ago`
}

export function countdown(value?: string): string {
  if (!value) return '—'
  const n = daysUntil(value)
  if (n < 0) return `${Math.abs(n)}d overdue`
  if (n === 0) return 'Due today'
  if (n === 1) return '1 day left'
  return `${n} days left`
}

export function pct(part: number, total: number): number {
  if (!total || total <= 0) return 0
  return (part / total) * 100
}

export function pctText(part: number, total: number): string {
  if (!total || total <= 0) return '—'
  return `${((part / total) * 100).toFixed(1)}%`
}

export function fmtTime(value?: string): string {
  if (!value) return ''
  const [h, m] = value.split(':').map(Number)
  if (Number.isNaN(h)) return value
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m || 0).padStart(2, '0')} ${suffix}`
}

export function fmtBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

export function monthMatrix(year: number, month: number): string[][] {
  const first = new Date(year, month, 1)
  const start = new Date(year, month, 1 - first.getDay())
  const weeks: string[][] = []
  for (let w = 0; w < 6; w++) {
    const week: string[] = []
    for (let d = 0; d < 7; d++) {
      const day = new Date(start)
      day.setDate(start.getDate() + w * 7 + d)
      week.push(iso(day))
    }
    weeks.push(week)
  }
  return weeks
}

export function isSameMonth(value: string, year: number, month: number): boolean {
  const d = fromISO(value)
  return d.getFullYear() === year && d.getMonth() === month
}

export function greet(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export function hash(str: string): number {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function unique<T>(items: T[]): T[] {
  return Array.from(new Set(items))
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

export const COLORS = ['#D6A34D', '#8A969F', '#63B58A', '#E0AA55', '#DF7777', '#B08A5E', '#6F7C87', '#4F5A63']

/** Small date label for the landing preview (month + year only). */
export function dateOfPreview(): string {
  const d = new Date()
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}
