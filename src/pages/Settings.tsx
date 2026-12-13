import { useEffect, useRef, useState } from 'react'
import {
  Bell,
  Database,
  Download,
  HardDriveDownload,
  Info,
  LayoutDashboard,
  Moon,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  User,
  WifiOff,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Field,
  Input,
  PageHeader,
  Toggle,
  cx,
} from '../components/ui'
import { requestBootReplay } from '../boot/session'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { DashboardWidgets, NotifyPrefs } from '../lib/types'
import { fmtBytes } from '../lib/utils'

const AVATAR_PIXELS = 192

/** Loads the file, crops the centre square, and returns a small JPEG data URL. */
function makeAvatar(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    return Promise.reject(new Error('Choose an image file: PNG, JPG or WebP.'))
  }
  if (file.size > 8 * 1024 * 1024) {
    return Promise.reject(new Error('That image is larger than 8 MB. Choose a smaller one.'))
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      try {
        const side = Math.min(image.naturalWidth, image.naturalHeight)
        if (!side) throw new Error('That image has no visible pixels.')
        const canvas = document.createElement('canvas')
        canvas.width = AVATAR_PIXELS
        canvas.height = AVATAR_PIXELS
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('This browser cannot prepare the image.')
        ctx.drawImage(
          image,
          (image.naturalWidth - side) / 2,
          (image.naturalHeight - side) / 2,
          side,
          side,
          0,
          0,
          AVATAR_PIXELS,
          AVATAR_PIXELS,
        )
        resolve(canvas.toDataURL('image/jpeg', 0.86))
      } catch (e) {
        reject(e instanceof Error ? e : new Error('The photo could not be used.'))
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('This file is not an image this browser can read.'))
    }
    image.src = url
  })
}

const WIDGET_LABELS: Record<keyof DashboardWidgets, string> = {
  stats: 'Summary metrics',
  priorities: 'Today’s priorities',
  timetable: 'Today’s timetable',
  deadlines: 'Upcoming deadlines',
  exams: 'Upcoming examinations',
  subjects: 'Subject-wise progress',
  projects: 'Active projects',
  events: 'Upcoming events',
  recent: 'Recently completed',
}

const NOTIFY_LABELS: Record<keyof NotifyPrefs, string> = {
  deadlines: 'Assignment deadlines',
  exams: 'Examinations',
  events: 'College events',
  attendance: 'Attendance warnings',
  lr: 'Pending learning records',
  milestones: 'Project milestones',
}

export function SettingsPage({ navigate }: PageProps) {
  const {
    data,
    settings,
    saveSettings,
    exportBackup,
    importBackup,
    resetAll,
    requestBrowserNotifications,
  } = useApp()
  const [profile, setProfile] = useState({
    name: settings.name,
    college: settings.college,
    department: settings.department,
    degree: settings.degree,
    branch: settings.branch,
  })
  const [academic, setAcademic] = useState({
    academicYear: settings.academicYear,
    semester: settings.semester,
    attendanceTarget: String(settings.attendanceTarget),
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState('')
  const [importResult, setImportResult] = useState('')
  const [importError, setImportError] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [notifyMessage, setNotifyMessage] = useState('')
  const [avatarError, setAvatarError] = useState('')
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null)
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const fileRef = useRef<HTMLInputElement>(null)
  const avatarRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return
    navigator.storage.estimate().then((estimate) => {
      setStorage({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 })
    })
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [data])

  const pickAvatar = async (file: File) => {
    setAvatarError('')
    try {
      saveSettings({ avatar: await makeAvatar(file) })
      setSaved('Profile photo saved.')
    } catch (e) {
      setAvatarError(e instanceof Error ? e.message : 'The photo could not be used.')
    }
  }

  const saveProfile = () => {
    saveSettings({
      name: profile.name.trim(),
      college: profile.college.trim(),
      department: profile.department.trim(),
      degree: profile.degree.trim(),
      branch: profile.branch.trim(),
    })
    setSaved('Student profile saved.')
  }

  const saveAcademic = () => {
    const next: Record<string, string> = {}
    const target = Number(academic.attendanceTarget)
    if (!Number.isFinite(target) || target < 0 || target > 100) {
      next.attendanceTarget = 'Enter a target between 0 and 100.'
    }
    setErrors(next)
    if (Object.keys(next).length) return
    saveSettings({
      academicYear: academic.academicYear.trim(),
      semester: academic.semester.trim(),
      attendanceTarget: target,
    })
    setSaved('Academic details saved.')
  }

  const handleImport = async (file: File) => {
    setBusy(true)
    setImportError('')
    setImportResult('')
    try {
      const result = await importBackup(file)
      setImportResult(
        `Imported ${result.added} record(s) and ${result.files} file(s). Skipped ${result.skipped} duplicate or invalid item(s).`,
      )
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'The backup could not be imported.')
    } finally {
      setBusy(false)
    }
  }

  const counts = [
    { label: 'Subjects', value: data.subjects.length },
    { label: 'Attendance entries', value: data.attendance.length },
    { label: 'Tasks', value: data.tasks.length },
    { label: 'Learning records', value: data.lrs.length },
    { label: 'Exams', value: data.exams.length },
    { label: 'Events', value: data.events.length },
    { label: 'Projects', value: data.projects.length },
    { label: 'Documents', value: data.documents.length },
    { label: 'Logs', value: data.logs.length },
  ]

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Settings"
        subtitle="Your profile, academic details, appearance, notifications and data."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Settings' }]}
        navigate={navigate}
        actions={
          <Button size="sm" icon={Sparkles} onClick={requestBootReplay}>
            Replay boot intro
          </Button>
        }
      />

      {saved && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-ok/30 bg-ok/10 px-3 py-2 text-[11px] text-ok">
          {saved}
          <button type="button" onClick={() => setSaved('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader icon={User} title="Student profile" subtitle="Shown in the sidebar and on your dashboard." />
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-surface-2 text-accent">
              {settings.avatar ? (
                <img src={settings.avatar} alt="Your profile photo" className="h-full w-full object-cover" />
              ) : (
                <User size={20} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium">Profile photo</p>
              <p className="text-[10px] leading-relaxed text-faint">
                PNG, JPG or WebP up to 8 MB. It is cropped square and kept in this browser.
              </p>
              {avatarError && <p className="mt-1 text-[11px] text-bad">{avatarError}</p>}
            </div>
            <div className="flex gap-2">
              <Button size="sm" icon={Upload} onClick={() => avatarRef.current?.click()}>
                {settings.avatar ? 'Change photo' : 'Add photo'}
              </Button>
              {settings.avatar && (
                <Button
                  size="sm"
                  icon={Trash2}
                  onClick={() => {
                    saveSettings({ avatar: '' })
                    setSaved('Profile photo removed.')
                  }}
                >
                  Remove
                </Button>
              )}
            </div>
            <input
              ref={avatarRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void pickAvatar(file)
                e.target.value = ''
              }}
            />
          </div>
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            <Field label="Full name" className="sm:col-span-2">
              <Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="Your name" />
            </Field>
            <Field label="College / university" className="sm:col-span-2">
              <Input value={profile.college} onChange={(e) => setProfile({ ...profile, college: e.target.value })} placeholder="College name" />
            </Field>
            <Field label="Department">
              <Input value={profile.department} onChange={(e) => setProfile({ ...profile, department: e.target.value })} placeholder="Computer Science" />
            </Field>
            <Field label="Degree">
              <Input value={profile.degree} onChange={(e) => setProfile({ ...profile, degree: e.target.value })} placeholder="B.Tech" />
            </Field>
            <Field label="Branch" className="sm:col-span-2">
              <Input value={profile.branch} onChange={(e) => setProfile({ ...profile, branch: e.target.value })} placeholder="Computer Engineering" />
            </Field>
          </div>
          <div className="flex justify-end border-t border-line px-4 py-3">
            <Button variant="primary" size="sm" icon={Save} onClick={saveProfile}>
              Save profile
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader icon={Database} title="Academic session" subtitle="Used across attendance, analytics and records." />
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            <Field label="Academic year" hint="For example 2026–27">
              <Input value={academic.academicYear} onChange={(e) => setAcademic({ ...academic, academicYear: e.target.value })} />
            </Field>
            <Field label="Current semester" hint="For example 5">
              <Input value={academic.semester} onChange={(e) => setAcademic({ ...academic, semester: e.target.value })} />
            </Field>
            <Field label="Attendance target %" required error={errors.attendanceTarget} className="sm:col-span-2" hint="Used for warnings and attendance planning.">
              <Input
                type="number"
                min={0}
                max={100}
                value={academic.attendanceTarget}
                onChange={(e) => setAcademic({ ...academic, attendanceTarget: e.target.value })}
              />
            </Field>
          </div>
          <div className="flex justify-end border-t border-line px-4 py-3">
            <Button variant="primary" size="sm" icon={Save} onClick={saveAcademic}>
              Save academic details
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader icon={Palette} title="Appearance" subtitle="Both themes keep the same layout and data." />
          <div className="grid gap-2 p-4 sm:grid-cols-2">
            {(
              [
                { key: 'dark', label: 'Midnight (dark)', icon: Moon },
                { key: 'light', label: 'Daylight (light)', icon: Sun },
              ] as const
            ).map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => saveSettings({ theme: option.key })}
                className={cx(
                  'flex items-center gap-2.5 rounded-xl border p-3 text-left transition-colors',
                  settings.theme === option.key ? 'border-accent/50 bg-accent-soft' : 'border-line hover:bg-surface-2',
                )}
              >
                <option.icon size={15} className={settings.theme === option.key ? 'text-accent' : 'text-faint'} />
                <span className="text-xs">{option.label}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader icon={LayoutDashboard} title="Dashboard widgets" subtitle="Choose what appears on your overview." />
          <div className="divide-y divide-line px-4 py-2">
            {(Object.keys(WIDGET_LABELS) as (keyof DashboardWidgets)[]).map((key) => (
              <Toggle
                key={key}
                label={WIDGET_LABELS[key]}
                checked={settings.widgets[key]}
                onChange={(next) => saveSettings({ widgets: { ...settings.widgets, [key]: next } })}
              />
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader icon={Bell} title="Notifications" subtitle="Alerts are generated from your records, in the app." />
          <div className="divide-y divide-line px-4 py-2">
            {(Object.keys(NOTIFY_LABELS) as (keyof NotifyPrefs)[]).map((key) => (
              <Toggle
                key={key}
                label={NOTIFY_LABELS[key]}
                checked={settings.notify[key]}
                onChange={(next) => saveSettings({ notify: { ...settings.notify, [key]: next } })}
              />
            ))}
            <div className="py-2">
              <Toggle
                label="Browser notifications"
                description="Only while CAMPUS//OS is open in a tab. This is not a background reminder service."
                checked={settings.browserNotifications}
                onChange={async (next) => {
                  if (next) {
                    const result = await requestBrowserNotifications()
                    setNotifyMessage(result)
                  } else {
                    saveSettings({ browserNotifications: false })
                    setNotifyMessage('Browser notifications turned off.')
                  }
                }}
              />
              {notifyMessage && <p className="pb-1 text-[11px] text-muted">{notifyMessage}</p>}
              <p className="flex items-start gap-1.5 pt-1 text-[10px] text-faint">
                <Info size={11} className="mt-0.5 shrink-0" />
                The notification centre always works inside the app. No background push is claimed when the app is
                closed.
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader icon={HardDriveDownload} title="Data, backup and restore" subtitle="Everything stays in this browser until you export it." />
          <div className="space-y-3 p-4">
            <div className="grid grid-cols-3 gap-2">
              {counts.map((item) => (
                <div key={item.label} className="rounded-lg border border-line bg-surface-2 px-2 py-1.5">
                  <p className="font-mono text-sm">{item.value}</p>
                  <p className="text-[9px] text-faint">{item.label}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" icon={Download} onClick={() => void exportBackup()}>
                Export JSON backup
              </Button>
              <Button size="sm" icon={Upload} disabled={busy} onClick={() => fileRef.current?.click()}>
                {busy ? 'Importing…' : 'Import backup'}
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void handleImport(file)
                  e.target.value = ''
                }}
              />
              <Button size="sm" variant="danger" icon={RotateCcw} onClick={() => setResetOpen(true)}>
                Erase all records
              </Button>
            </div>
            {importResult && <p className="text-[11px] text-ok">{importResult}</p>}
            {importError && <p className="text-[11px] text-bad">{importError}</p>}
            <p className="text-[10px] leading-relaxed text-faint">
              Import merges records and skips duplicates by ID. The backup is validated before anything is written.
              Settings are restored from the backup when present.
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader icon={ShieldCheck} title="Storage and privacy" subtitle="Local-first by design." />
          <div className="space-y-2 p-4">
            <div className="grid gap-2 sm:grid-cols-3">
              {[
                { label: 'Browser storage used', value: storage ? fmtBytes(storage.usage) : '—' },
                { label: 'Approximate quota', value: storage?.quota ? fmtBytes(storage.quota) : '—' },
                {
                  label: 'Connection',
                  value: online ? 'Online' : 'Offline',
                },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-line bg-surface-2 px-2.5 py-2">
                  <p className="mono-label">{item.label}</p>
                  <p className="mt-0.5 text-xs">{item.value}</p>
                </div>
              ))}
            </div>
            <p className="text-[11px] leading-relaxed text-muted">
              Academic records are stored in IndexedDB. Preferences and the onboarding flag use localStorage. No
              account, server or analytics service receives your data.
            </p>
            <p className="flex items-center gap-1.5 text-[10px] text-faint">
              <WifiOff size={11} /> Installed builds keep working offline; records save locally as you type.
            </p>
            <Badge tone="ok">CAMPUS//OS v1.0</Badge>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Erase all academic records?"
        body="Subjects, attendance, tasks, exams, records, projects, documents and logs will be deleted from this browser. Export a backup first if you need one. Your settings are kept."
        confirmLabel="Erase everything"
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          void resetAll()
          setSaved('All academic records were erased.')
        }}
      />

      <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-faint">
        <Info size={12} /> Need the startup sequence again? Use “Replay boot intro” at the top. The full
        introduction page is at{' '}
        <button type="button" onClick={() => navigate('intro')} className="underline hover:text-fg">
          #/intro
        </button>
        .
      </p>
    </div>
  )
}
