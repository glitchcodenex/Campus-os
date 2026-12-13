import { useMemo, useState } from 'react'
import {
  CalendarCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Info,
  Pencil,
  Plus,
  Trash,
  TrendingUp,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Progress,
  SearchInput,
  Select,
  StatCard,
  Tabs,
  Textarea,
  cx,
} from '../components/ui'
import {
  allowedAbsences,
  attendanceTone,
  classesToReach,
  overallAttendance,
  subjectAttendance,
} from '../lib/calc'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { AttendanceSession, AttendanceStatus } from '../lib/types'
import {
  addMonths,
  fmtDate,
  fmtDateLong,
  fromISO,
  isSameMonth,
  monthMatrix,
  relDays,
  today,
} from '../lib/utils'

type View = 'subjects' | 'history' | 'calendar'

interface SessionForm {
  subjectId: string
  date: string
  slot: string
  status: AttendanceStatus
  note: string
}

const emptyForm = (subjectId = ''): SessionForm => ({
  subjectId,
  date: today(),
  slot: '',
  status: 'present',
  note: '',
})

const statusTone = (status: AttendanceStatus) =>
  status === 'present' ? 'ok' : status === 'absent' ? 'bad' : 'neutral'

export function AttendancePage({ navigate }: PageProps) {
  const { data, settings, add, patch, remove } = useApp()
  const [view, setView] = useState<View>('subjects')
  const [query, setQuery] = useState('')
  const [historySubject, setHistorySubject] = useState('')
  const [calendarSubject, setCalendarSubject] = useState('')
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = new Date()
    return { y: d.getFullYear(), m: d.getMonth() }
  })
  const [selectedDay, setSelectedDay] = useState(today())
  const [expanded, setExpanded] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<SessionForm>(emptyForm())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const overall = overallAttendance(data.attendance)
  const target = settings.attendanceTarget
  const subjects = data.subjects
    .filter((s) => `${s.name} ${s.code}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name))

  const history = useMemo(
    () =>
      data.attendance
        .filter((s) => !historySubject || s.subjectId === historySubject)
        .sort((a, b) => b.date.localeCompare(a.date) || a.slot.localeCompare(b.slot)),
    [data.attendance, historySubject],
  )

  const calendarSessions = useMemo(
    () => data.attendance.filter((s) => !calendarSubject || s.subjectId === calendarSubject),
    [data.attendance, calendarSubject],
  )

  const weeks = monthMatrix(monthCursor.y, monthCursor.m)
  const selectedSessions = calendarSessions
    .filter((s) => s.date === selectedDay)
    .sort((a, b) => a.slot.localeCompare(b.slot))

  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name ?? 'Unknown subject'

  const openCreate = (subjectId?: string) => {
    if (!data.subjects.length) return
    setEditingId(null)
    setForm(emptyForm(subjectId ?? data.subjects[0].id))
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (session: AttendanceSession) => {
    setEditingId(session.id)
    setForm({
      subjectId: session.subjectId,
      date: session.date,
      slot: session.slot,
      status: session.status,
      note: session.note ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    if (!form.subjectId) next.subjectId = 'Choose a subject.'
    if (!form.date) next.date = 'A class needs a date.'
    if (!form.slot.trim()) next.slot = 'Add a session label, e.g. Period 1 or Lab.'
    setErrors(next)
    if (Object.keys(next).length) return
    if (editingId) {
      await patch('attendance', editingId, {
        subjectId: form.subjectId,
        date: form.date,
        slot: form.slot.trim(),
        status: form.status,
        note: form.note.trim() || undefined,
      })
    } else {
      await add('attendance', {
        subjectId: form.subjectId,
        date: form.date,
        slot: form.slot.trim(),
        status: form.status,
        note: form.note.trim() || undefined,
      })
    }
    setModalOpen(false)
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Attendance"
        subtitle={`Classes are only counted when you mark them. Overall target: ${target}%.`}
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Attendance' }]}
        navigate={navigate}
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => openCreate()}
            disabled={!data.subjects.length}
          >
            Mark attendance
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <StatCard
          label="Overall percentage"
          value={overall.conducted ? `${overall.pct.toFixed(1)}%` : '—'}
          sub={
            overall.conducted
              ? overall.pct >= target
                ? `${(overall.pct - target).toFixed(1)} points above target`
                : `${(target - overall.pct).toFixed(1)} points below target`
              : 'No classes recorded'
          }
          icon={CalendarCheck}
          tone={overall.conducted ? (overall.pct >= target ? 'ok' : 'bad') : 'neutral'}
        />
        <StatCard label="Classes conducted" value={overall.conducted} sub="Cancelled classes excluded" icon={CalendarDays} />
        <StatCard label="Attended" value={overall.attended} sub={`${overall.missed} missed`} icon={TrendingUp} tone="ok" />
        <StatCard
          label="Target"
          value={`${target}%`}
          sub="Change it in Settings"
          icon={Info}
          tone="accent"
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          items={[
            { key: 'subjects', label: 'By subject', count: data.subjects.length },
            { key: 'history', label: 'History', count: data.attendance.length },
            { key: 'calendar', label: 'Calendar' },
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'subjects' && (
          <SearchInput value={query} onChange={setQuery} placeholder="Search subjects…" className="sm:w-64" />
        )}
        {view === 'history' && (
          <Select value={historySubject} onChange={(e) => setHistorySubject(e.target.value)} className="sm:w-56">
            <option value="">All subjects</option>
            {data.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        )}
        {view === 'calendar' && (
          <Select value={calendarSubject} onChange={(e) => setCalendarSubject(e.target.value)} className="sm:w-56">
            <option value="">All subjects</option>
            {data.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        )}
      </div>

      {data.subjects.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarCheck}
            title="No subjects to track"
            body="Attendance is tracked per subject. Add a subject first, then mark each class you attend."
            action={
              <Button variant="primary" size="sm" icon={Plus} onClick={() => navigate('subjects')}>
                Add a subject
              </Button>
            }
          />
        </Card>
      ) : view === 'subjects' ? (
        <div className="space-y-3">
          {subjects.length === 0 && <p className="text-center text-xs text-faint">No subject matches “{query}”.</p>}
          {subjects.map((subject) => {
            const totals = subjectAttendance(data.attendance, subject.id)
            const subjectTarget = subject.target || target
            const tone = attendanceTone(totals.pct, subjectTarget, totals.conducted)
            const need = classesToReach(totals.attended, totals.conducted, subjectTarget)
            const canMiss = allowedAbsences(totals.attended, totals.conducted, subjectTarget)
            const isOpen = expanded === subject.id
            const sessions = data.attendance
              .filter((s) => s.subjectId === subject.id)
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 12)
            return (
              <Card key={subject.id}>
                <div className="flex flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ background: subject.color }} />
                        <button
                          type="button"
                          onClick={() => navigate(`subjects/${subject.id}`)}
                          className="truncate text-sm font-medium hover:text-accent"
                        >
                          {subject.name}
                        </button>
                        <span className="font-mono text-[10px] text-faint">{subject.code}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted">
                        {totals.conducted === 0
                          ? 'No classes recorded yet'
                          : `${totals.attended} attended · ${totals.missed} missed · ${totals.conducted} conducted`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-lg tabular-nums">
                        {totals.conducted ? `${totals.pct.toFixed(1)}%` : '—'}
                      </span>
                      <Badge tone={tone === 'safe' ? 'ok' : tone === 'warning' ? 'warn' : tone === 'critical' ? 'bad' : 'neutral'}>
                        {tone === 'safe' ? 'On track' : tone === 'warning' ? 'Close to limit' : tone === 'critical' ? 'Below target' : 'No data'}
                      </Badge>
                    </div>
                  </div>

                  <div className="relative">
                    <Progress value={totals.pct} tone={tone === 'safe' ? 'ok' : tone === 'critical' ? 'bad' : 'warn'} />
                    <span
                      className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-fg/50"
                      style={{ left: `${Math.min(100, subjectTarget)}%` }}
                      title={`Target ${subjectTarget}%`}
                    />
                  </div>

                  <div className="grid gap-2 text-[11px] sm:grid-cols-2">
                    <div className="rounded-lg border border-line bg-surface-2 px-3 py-2">
                      <p className="text-faint">To reach {subjectTarget}%</p>
                      <p className="mt-0.5 text-fg">
                        {totals.conducted === 0
                          ? 'Mark a class first.'
                          : need === 0
                            ? 'Target already reached.'
                            : Number.isFinite(need)
                              ? `Attend ${need} more class${need === 1 ? '' : 'es'} in a row.`
                              : 'Not reachable with future classes only.'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-line bg-surface-2 px-3 py-2">
                      <p className="text-faint">Future absences allowed</p>
                      <p className="mt-0.5 text-fg">
                        {totals.conducted === 0
                          ? 'No calculation yet.'
                          : Number.isFinite(canMiss)
                            ? `You can miss ${canMiss} class${canMiss === 1 ? '' : 'es'} and stay at ${subjectTarget}%.`
                            : 'Target is 0%, every class counts.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="primary" icon={Plus} onClick={() => openCreate(subject.id)}>
                      Mark class
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setExpanded(isOpen ? null : subject.id)}>
                      {isOpen ? 'Hide history' : 'View history'}
                    </Button>
                    <span className="ml-auto text-[10px] text-faint">
                      Formula: attended ÷ conducted × 100. Cancelled classes are excluded.
                    </span>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-line">
                    {sessions.length === 0 ? (
                      <p className="px-4 py-5 text-center text-xs text-faint">No classes marked for this subject yet.</p>
                    ) : (
                      <ul className="divide-y divide-line">
                        {sessions.map((session) => (
                          <li key={session.id} className="flex items-center gap-3 px-4 py-2.5">
                            <span className="w-24 shrink-0 font-mono text-[11px] text-muted">{fmtDate(session.date)}</span>
                            <span className="min-w-0 flex-1 truncate text-xs">{session.slot}</span>
                            <Badge tone={statusTone(session.status)}>{session.status}</Badge>
                            <div className="flex items-center">
                              <IconButton label="Edit attendance entry" onClick={() => openEdit(session)}>
                                <Pencil size={13} />
                              </IconButton>
                              <IconButton label="Delete attendance entry" onClick={() => setDeleteId(session.id)}>
                                <Trash size={13} />
                              </IconButton>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </Card>
            )
          })}

          {overall.conducted > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-2 p-3 text-[11px] leading-relaxed text-muted">
              <Info size={14} className="mt-0.5 shrink-0 text-accent" />
              <p>
                Assumption: every future class counts the same as a past one, and no classes are cancelled.
                The planner uses your overall target of {target}% unless a subject sets its own target.
              </p>
            </div>
          )}
        </div>
      ) : view === 'history' ? (
        <Card>
          <CardHeader title="Attendance history" subtitle={`${history.length} entries, newest first`} />
          {history.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="No entries yet"
              body="Attendance is never marked automatically. Use “Mark attendance” to add your first class."
              action={<Button size="sm" icon={Plus} onClick={() => openCreate()}>Mark attendance</Button>}
            />
          ) : (
            <ul className="divide-y divide-line">
              {history.map((session) => (
                <li key={session.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 sm:gap-3">
                  <span className="w-20 shrink-0 font-mono text-[11px] text-muted">{fmtDate(session.date, false)}</span>
                  <span className="min-w-0 flex-1 truncate text-xs">
                    <span className="text-fg">{subjectName(session.subjectId)}</span>
                    <span className="text-faint"> · {session.slot}</span>
                    {session.note && <span className="text-faint"> · {session.note}</span>}
                  </span>
                  <span className="font-mono text-[10px] text-faint">{relDays(session.date)}</span>
                  <Badge tone={statusTone(session.status)}>{session.status}</Badge>
                  <IconButton label="Edit attendance entry" onClick={() => openEdit(session)}>
                    <Pencil size={13} />
                  </IconButton>
                  <IconButton label="Delete attendance entry" onClick={() => setDeleteId(session.id)}>
                    <Trash size={13} />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
          <Card>
            <CardHeader
              title={fmtDate(`${monthCursor.y}-${String(monthCursor.m + 1).padStart(2, '0')}-01`, true).replace(/^\d+ /, '')}
              subtitle="Present and absent classes by day"
              action={
                <div className="flex items-center gap-1">
                  <IconButton
                    label="Previous month"
                    onClick={() => {
                      const next = fromISO(addMonths(`${monthCursor.y}-${String(monthCursor.m + 1).padStart(2, '0')}-01`, -1))
                      setMonthCursor({ y: next.getFullYear(), m: next.getMonth() })
                    }}
                  >
                    <ChevronLeft size={15} />
                  </IconButton>
                  <IconButton
                    label="Next month"
                    onClick={() => {
                      const next = fromISO(addMonths(`${monthCursor.y}-${String(monthCursor.m + 1).padStart(2, '0')}-01`, 1))
                      setMonthCursor({ y: next.getFullYear(), m: next.getMonth() })
                    }}
                  >
                    <ChevronRight size={15} />
                  </IconButton>
                </div>
              }
            />
            <div className="p-3">
              <div className="mb-1 grid grid-cols-7 gap-1">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                  <span key={i} className="py-1 text-center font-mono text-[9px] uppercase tracking-widest text-faint">
                    {d}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {weeks.flat().map((day) => {
                  const daySessions = calendarSessions.filter((s) => s.date === day)
                  const present = daySessions.filter((s) => s.status === 'present').length
                  const absent = daySessions.filter((s) => s.status === 'absent').length
                  const inMonth = isSameMonth(day, monthCursor.y, monthCursor.m)
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={cx(
                        'flex min-h-12 flex-col rounded-lg border p-1.5 text-left transition-colors',
                        selectedDay === day ? 'border-accent/60 bg-accent-soft' : 'border-line hover:bg-surface-2',
                        !inMonth && 'opacity-40',
                      )}
                    >
                      <span className={cx('font-mono text-[10px]', day === today() ? 'text-accent' : 'text-muted')}>
                        {fromISO(day).getDate()}
                      </span>
                      <span className="mt-auto flex flex-wrap gap-0.5">
                        {present > 0 && <span className="h-1.5 w-1.5 rounded-full bg-ok" title={`${present} present`} />}
                        {absent > 0 && <span className="h-1.5 w-1.5 rounded-full bg-bad" title={`${absent} absent`} />}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title={fmtDateLong(selectedDay)} subtitle={`${selectedSessions.length} class entries`} />
            {selectedSessions.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-faint">No classes recorded on this day.</p>
            ) : (
              <ul className="divide-y divide-line">
                {selectedSessions.map((session) => (
                  <li key={session.id} className="flex items-center gap-2 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs">{subjectName(session.subjectId)}</p>
                      <p className="text-[10px] text-faint">{session.slot}</p>
                    </div>
                    <Badge tone={statusTone(session.status)}>{session.status}</Badge>
                    <IconButton label="Edit attendance entry" onClick={() => openEdit(session)}>
                      <Pencil size={13} />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-line p-3">
              <Button size="sm" icon={Plus} className="w-full" onClick={() => openCreate()} disabled={!data.subjects.length}>
                Add class on this day
              </Button>
            </div>
          </Card>
        </div>
      )}

      {data.subjects.length > 0 && !modalOpen && (
        <p className="flex items-center gap-1.5 text-[11px] text-faint">
          <CircleAlert size={12} /> Attendance is only recorded when you save an entry.
        </p>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Correct attendance entry' : 'Mark attendance'}
        description="Record one class session. You can edit or delete it later."
        footer={
          <>
            <Button onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void submit()}>
              {editingId ? 'Save correction' : 'Save entry'}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Subject" required error={errors.subjectId} className="sm:col-span-2">
            <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
              <option value="">Choose a subject…</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.code ? `(${s.code})` : ''}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date" required error={errors.date}>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Session" required error={errors.slot} hint="For example: Period 2, Lab batch A">
            <Input
              value={form.slot}
              onChange={(e) => setForm({ ...form, slot: e.target.value })}
              placeholder="Period 1"
            />
          </Field>
          <Field label="Status" required className="sm:col-span-2">
            <div className="grid grid-cols-3 gap-2">
              {(['present', 'absent', 'cancelled'] as AttendanceStatus[]).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setForm({ ...form, status })}
                  className={cx(
                    'rounded-xl border px-3 py-2 text-xs capitalize transition-colors',
                    form.status === status
                      ? status === 'present'
                        ? 'border-ok/50 bg-ok/10 text-ok'
                        : status === 'absent'
                          ? 'border-bad/50 bg-bad/10 text-bad'
                          : 'border-line-strong bg-surface-2 text-fg'
                      : 'border-line text-muted hover:bg-surface-2',
                  )}
                >
                  {status}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Note" className="sm:col-span-2" hint="Optional: reason for absence, substitute teacher, etc.">
            <Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} rows={2} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete attendance entry?"
        body="This record will be removed and your percentages will be recalculated. This cannot be undone."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void remove('attendance', deleteId)
        }}
      />
    </div>
  )
}
