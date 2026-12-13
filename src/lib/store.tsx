import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { db, DEFAULT_SETTINGS, readLocalSettings, writeLocalSettings } from './db'
import { EMPTY_DATA, TABLES, type DataMap, type DataState, type TableKey } from './data'
import { deriveNotifications } from './notify'
import { buildBackupFromState } from './export'
import { mergeSettings, parseBackup, dataUrlToBlob, type Backup } from './backup'
import type { AppSettings } from './types'
import { uid } from './utils'

export interface ImportResult {
  added: number
  skipped: number
  files: number
  settings: boolean
}

interface StoreValue {
  ready: boolean
  error: string | null
  data: DataState
  settings: AppSettings
  saveSettings: (patch: Partial<AppSettings>) => void
  add: <K extends TableKey>(
    table: K,
    draft: Omit<DataMap[K], 'id' | 'createdAt' | 'updatedAt'>,
  ) => Promise<DataMap[K]>
  patch: <K extends TableKey>(table: K, id: string, changes: Partial<DataMap[K]>) => Promise<void>
  remove: (table: TableKey, id: string) => Promise<void>
  removeSubject: (id: string) => Promise<void>
  removeModule: (id: string) => Promise<void>
  removeProject: (id: string) => Promise<void>
  refresh: () => Promise<void>
  resetAll: () => Promise<void>
  exportBackup: () => Promise<void>
  importBackup: (file: File) => Promise<ImportResult>
  markAllRead: () => Promise<void>
  setNotificationRead: (id: string, read: boolean) => Promise<void>
  requestBrowserNotifications: () => Promise<string>
}

const StoreContext = createContext<StoreValue | null>(null)

export function useApp(): StoreValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useApp must be used inside <DataProvider>')
  return value
}

const shownBrowserNotifications = new Set<string>()

const BLOCKED_MESSAGE =
  'Another CAMPUS//OS tab is holding an older copy of the database. Close the other tabs, then reload this page.'

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DataState>(EMPTY_DATA)
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dataRef = useRef(data)
  dataRef.current = data

  const refresh = useCallback(async () => {
    const next = { ...EMPTY_DATA } as DataState
    for (const table of TABLES) {
      const rows = (await db.table(table).toArray()) as unknown[]
      ;(next as unknown as Record<string, unknown[]>)[table] = rows
    }
    setData(next)
  }, [])

  useEffect(() => {
    let alive = true
    setSettings(readLocalSettings())

    // An older tab can hold the database and block the schema update. Say so
    // at once instead of leaving the boot screen waiting on a promise that
    // only settles when that tab closes.
    const onBlocked = () => {
      if (alive) setError(BLOCKED_MESSAGE)
    }
    db.on('blocked', onBlocked)

    // If the update is still pending after a few seconds, explain it anyway:
    // some browsers do not fire the blocked event for a missing version.
    const slow = window.setTimeout(() => {
      if (alive && !db.isOpen()) setError(BLOCKED_MESSAGE)
    }, 5000)

    ;(async () => {
      // db.open() stays pending while another tab blocks the update, so the
      // app must not wait on it to show its first screen. When the other tab
      // closes the same promise resolves and the records load by themselves.
      try {
        await db.open()
        await refresh()
        if (alive) {
          setError(null)
          setReady(true)
        }
      } catch (e) {
        if (alive) {
          setError(e instanceof Error ? e.message : 'Local storage could not be opened.')
          setReady(true)
        }
      }
    })()

    return () => {
      alive = false
      window.clearTimeout(slow)
      db.on('blocked').unsubscribe(onBlocked)
    }
  }, [refresh])

  const saveSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = {
        ...prev,
        ...patch,
        widgets: { ...prev.widgets, ...(patch.widgets ?? {}) },
        notify: { ...prev.notify, ...(patch.notify ?? {}) },
      }
      writeLocalSettings(next)
      return next
    })
  }, [])

  const add = useCallback(async <K extends TableKey>(
    table: K,
    draft: Omit<DataMap[K], 'id' | 'createdAt' | 'updatedAt'>,
  ) => {
    const now = Date.now()
    const row = { ...draft, id: uid(), createdAt: now, updatedAt: now } as DataMap[K]
    await db.table(table).add(row)
    setData((prev) => ({
      ...prev,
      [table]: [...(prev[table] as DataMap[K][]), row],
    }) as DataState)
    return row
  }, [])

  const patch = useCallback(async <K extends TableKey>(
    table: K,
    id: string,
    changes: Partial<DataMap[K]>,
  ) => {
    const current = (dataRef.current[table] as DataMap[K][]).find((r) => r.id === id)
    if (!current) return
    const next = { ...current, ...changes, updatedAt: Date.now() } as DataMap[K]
    await db.table(table).put(next)
    setData((prev) => ({
      ...prev,
      [table]: (prev[table] as DataMap[K][]).map((r) => (r.id === id ? next : r)),
    }) as DataState)
  }, [])

  const remove = useCallback(async (table: TableKey, id: string) => {
    await db.table(table).delete(id)
    setData((prev) => ({
      ...prev,
      [table]: (prev[table] as { id: string }[]).filter((r) => r.id !== id),
    }) as DataState)
  }, [])

  const removeSubject = useCallback(
    async (id: string) => {
      const moduleIds = (await db.modules.where('subjectId').equals(id).toArray()).map((m) => m.id)
      await db.transaction(
        'rw',
        [
          db.subjects,
          db.modules,
          db.attendance,
          db.timetable,
          db.revisionTopics,
          db.revisionResources,
          db.revisionCycles,
        ],
        async () => {
          for (const moduleId of moduleIds) {
            await db.revisionTopics.where('moduleId').equals(moduleId).delete()
            await db.revisionResources.where('moduleId').equals(moduleId).delete()
            await db.revisionCycles.where('moduleId').equals(moduleId).delete()
          }
          await db.modules.where('subjectId').equals(id).delete()
          await db.attendance.where('subjectId').equals(id).delete()
          await db.timetable.where('subjectId').equals(id).delete()
          await db.subjects.delete(id)
        },
      )
      // Revision history stays: sessions keep the streak, tasks keep their dates.
      const unlink = async (table: 'revisionTasks' | 'revisionSessions') => {
        const rows = await db.table<{ id: string; subjectId?: string; moduleId?: string; topicIds: string[] }>(table).toArray()
        const updates = rows
          .filter((r) => r.subjectId === id || (r.moduleId ? moduleIds.includes(r.moduleId) : false))
          .map((r) => ({ ...r, subjectId: undefined, moduleId: undefined, topicIds: [] }))
        if (updates.length) await db.table(table).bulkPut(updates)
      }
      await unlink('revisionTasks')
      await unlink('revisionSessions')
      const clear = async (table: 'tasks' | 'exams' | 'lrs' | 'projects' | 'labs' | 'documents') => {
        const rows = (await db.table(table).toArray()) as { id: string; subjectId?: string }[]
        const updates = rows
          .filter((r) => r.subjectId === id)
          .map((r) => ({ ...r, subjectId: undefined }))
        if (updates.length) await db.table(table).bulkPut(updates)
      }
      for (const table of ['tasks', 'exams', 'lrs', 'projects', 'labs', 'documents'] as const) {
        await clear(table)
      }
      await refresh()
    },
    [refresh],
  )

  const removeModule = useCallback(
    async (id: string) => {
      await db.transaction(
        'rw',
        db.modules,
        db.revisionTopics,
        db.revisionResources,
        db.revisionCycles,
        async () => {
          await db.revisionTopics.where('moduleId').equals(id).delete()
          await db.revisionResources.where('moduleId').equals(id).delete()
          await db.revisionCycles.where('moduleId').equals(id).delete()
          await db.modules.delete(id)
        },
      )
      const rows = await db.revisionSessions.where('moduleId').equals(id).toArray()
      if (rows.length) {
        await db.revisionSessions.bulkPut(
          rows.map((r) => ({ ...r, moduleId: undefined, topicIds: [] })),
        )
      }
      const plans = await db.revisionTasks.where('moduleId').equals(id).toArray()
      if (plans.length) {
        await db.revisionTasks.bulkPut(plans.map((r) => ({ ...r, moduleId: undefined, topicIds: [] })))
      }
      await refresh()
    },
    [refresh],
  )

  const removeProject = useCallback(
    async (id: string) => {
      await db.milestones.where('projectId').equals(id).delete()
      await db.projects.delete(id)
      await refresh()
    },
    [refresh],
  )

  const resetAll = useCallback(async () => {
    for (const table of TABLES) await db.table(table).clear()
    await db.files.clear()
    await refresh()
  }, [refresh])

  const exportBackup = useCallback(async () => {
    await buildBackupFromState(dataRef.current, settings)
  }, [settings])

  const importBackup = useCallback(
    async (file: File): Promise<ImportResult> => {
      const backup: Backup = await parseBackup(file)
      const result: ImportResult = { added: 0, skipped: 0, files: 0, settings: false }
      const existingIds = new Map<TableKey, Set<string>>()
      for (const table of TABLES) {
        const rows = (await db.table(table).toArray()) as { id: string }[]
        existingIds.set(table, new Set(rows.map((r) => r.id)))
      }
      for (const table of TABLES) {
        const rows = (backup.data[table] ?? []) as Record<string, unknown>[]
        const known = existingIds.get(table)!
        const fresh: Record<string, unknown>[] = []
        for (const row of rows) {
          if (!row || typeof row.id !== 'string') {
            result.skipped++
            continue
          }
          if (known.has(row.id)) {
            result.skipped++
            continue
          }
          known.add(row.id)
          const now = Date.now()
          fresh.push({
            ...row,
            createdAt: typeof row.createdAt === 'number' ? row.createdAt : now,
            updatedAt: typeof row.updatedAt === 'number' ? row.updatedAt : now,
          })
        }
        if (fresh.length) {
          await db.table(table).bulkPut(fresh)
          result.added += fresh.length
        }
      }
      const fileIds = new Set((await db.files.toArray()).map((f) => f.id))
      for (const file of backup.files) {
        if (fileIds.has(file.id)) {
          result.skipped++
          continue
        }
        try {
          const blob = await dataUrlToBlob(file.data)
          await db.files.put({
            id: file.id,
            name: file.name || 'file',
            type: file.type || blob.type,
            size: blob.size,
            blob,
            createdAt: Date.now(),
          })
          result.files++
        } catch {
          result.skipped++
        }
      }
      if (backup.settings && Object.keys(backup.settings).length > 0) {
        saveSettings(mergeSettings(backup.settings))
        result.settings = true
      }
      await refresh()
      return result
    },
    [refresh, saveSettings],
  )

  const markAllRead = useCallback(async () => {
    const unread = dataRef.current.notifications.filter((n) => !n.read)
    if (!unread.length) return
    const now = Date.now()
    await db.notifications.bulkPut(unread.map((n) => ({ ...n, read: true, updatedAt: now })))
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.read ? n : { ...n, read: true })),
    }))
  }, [])

  const setNotificationRead = useCallback(async (id: string, read: boolean) => {
    const current = dataRef.current.notifications.find((n) => n.id === id)
    if (!current) return
    await db.notifications.put({ ...current, read, updatedAt: Date.now() })
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read } : n)),
    }))
  }, [])

  const requestBrowserNotifications = useCallback(async () => {
    if (!('Notification' in window)) return 'This browser does not support notifications.'
    if (Notification.permission === 'denied') {
      return 'Notifications are blocked in your browser settings.'
    }
    const permission = await Notification.requestPermission()
    saveSettings({ browserNotifications: permission === 'granted' })
    return permission === 'granted'
      ? 'Browser notifications are on while CAMPUS//OS is open.'
      : 'Permission was not granted.'
  }, [saveSettings])

  // Keep the notification centre in step with the records, preserving read state.
  useEffect(() => {
    if (!ready) return
    let cancelled = false
    const drafts = deriveNotifications(data, settings)
    const existing = data.notifications
    const byKey = new Map(existing.map((n) => [n.key, n]))
    const fresh = drafts.filter((d) => !byKey.has(d.key))
    const stale = existing.filter((n) => !drafts.some((d) => d.key === n.key))
    if (!fresh.length && !stale.length) return
    ;(async () => {
      const now = Date.now()
      const rows = fresh.map((d) => ({ ...d, id: uid(), read: false, createdAt: now, updatedAt: now }))
      try {
        await db.transaction('rw', db.notifications, async () => {
          if (rows.length) await db.notifications.bulkAdd(rows)
          if (stale.length) await db.notifications.bulkDelete(stale.map((n) => n.id))
        })
        if (cancelled) return
        setData((prev) => ({
          ...prev,
          notifications: [
            ...prev.notifications.filter((n) => !stale.some((s) => s.id === n.id)),
            ...rows,
          ],
        }))
        if (
          rows.length &&
          settings.browserNotifications &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          for (const row of rows) {
            if (shownBrowserNotifications.has(row.key)) continue
            shownBrowserNotifications.add(row.key)
            try {
              new Notification(row.title, { body: row.body, tag: row.key })
            } catch {
              break
            }
          }
        }
      } catch {
        /* notifications are a convenience; the records stay authoritative */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [ready, data, settings])

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      error,
      data,
      settings,
      saveSettings,
      add,
      patch,
      remove,
      removeSubject,
      removeModule,
      removeProject,
      refresh,
      resetAll,
      exportBackup,
      importBackup,
      markAllRead,
      setNotificationRead,
      requestBrowserNotifications,
    }),
    [
      ready,
      error,
      data,
      settings,
      saveSettings,
      add,
      patch,
      remove,
      removeSubject,
      removeModule,
      removeProject,
      refresh,
      resetAll,
      exportBackup,
      importBackup,
      markAllRead,
      setNotificationRead,
      requestBrowserNotifications,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
