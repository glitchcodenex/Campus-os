import { DEFAULT_SETTINGS } from './db'
import type { AppSettings } from './types'
import { TABLES, type DataState } from './data'

export interface BackupFile {
  id: string
  name: string
  type: string
  size: number
  data: string
}

export interface Backup {
  app: 'campus-os'
  version: number
  exportedAt: string
  settings: Partial<AppSettings>
  data: Record<string, unknown[]>
  files: BackupFile[]
}

export const BACKUP_VERSION = 2

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function downloadJSON(value: unknown, filename: string) {
  downloadBlob(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }), filename)
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'))
    reader.readAsDataURL(blob)
  })
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl)
  return res.blob()
}

export function makeBackup(
  data: DataState,
  settings: AppSettings,
  files: BackupFile[],
): Backup {
  const out: Record<string, unknown[]> = {}
  for (const table of TABLES) {
    out[table] = table === 'notifications' ? data.notifications.filter((n) => !n.read) : data[table]
  }
  return {
    app: 'campus-os',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    data: out,
    files,
  }
}

export async function parseBackup(file: File): Promise<Backup> {
  if (file.size > 60 * 1024 * 1024) throw new Error('This backup is larger than 60 MB.')
  let parsed: unknown
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    throw new Error('This file is not valid JSON.')
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('This backup has no data.')
  const obj = parsed as Record<string, unknown>
  if (obj.app !== 'campus-os') throw new Error('This backup was not made by CAMPUS//OS.')
  if (typeof obj.version !== 'number') throw new Error('This backup has no version number.')
  if (obj.version > BACKUP_VERSION) throw new Error('This backup comes from a newer app version.')
  if (!obj.data || typeof obj.data !== 'object') throw new Error('This backup has no records.')
  const data = obj.data as Record<string, unknown>
  for (const table of TABLES) {
    const rows = data[table]
    if (rows !== undefined && !Array.isArray(rows)) {
      throw new Error(`The "${table}" section of this backup is damaged.`)
    }
  }
  const files = Array.isArray(obj.files) ? (obj.files as BackupFile[]) : []
  return {
    app: 'campus-os',
    version: obj.version,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    settings: (obj.settings as Partial<AppSettings>) ?? {},
    data: Object.fromEntries(
      TABLES.map((t) => [t, Array.isArray(data[t]) ? (data[t] as unknown[]) : []]),
    ),
    files: files.filter((f) => f && typeof f.id === 'string' && typeof f.data === 'string'),
  }
}

export function mergeSettings(partial: Partial<AppSettings>): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...partial,
    widgets: { ...DEFAULT_SETTINGS.widgets, ...(partial.widgets ?? {}) },
    notify: { ...DEFAULT_SETTINGS.notify, ...(partial.notify ?? {}) },
  }
}
