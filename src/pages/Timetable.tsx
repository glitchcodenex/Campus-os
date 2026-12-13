import { useMemo, useState } from 'react'
import { Clock, Coffee, MapPin, Pencil, Plus, Table2, Trash, TriangleAlert } from 'lucide-react'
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
  Select,
  Tabs,
  cx,
} from '../components/ui'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { SessionKind, TimetableSession } from '../lib/types'
import { fmtTime, toMinutes, weekdayName, weekdayShort } from '../lib/utils'

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]
const KINDS: SessionKind[] = ['Class', 'Lab', 'Break']

interface SessionForm {
  subjectId: string
  title: string
  faculty: string
  room: string
  day: number
  start: string
  end: string
  kind: SessionKind
}

const emptyForm = (day = new Date().getDay()): SessionForm => ({
  subjectId: '',
  title: '',
  faculty: '',
  room: '',
  day,
  start: '09:00',
  end: '10:00',
  kind: 'Class',
})

export function TimetablePage({ navigate }: PageProps) {
  const { data, add, patch, remove } = useApp()
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<SessionForm>(emptyForm())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [mobileDay, setMobileDay] = useState(new Date().getDay())

  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const todayIndex = now.getDay()

  const sessions = useMemo(
    () => [...data.timetable].sort((a, b) => a.start.localeCompare(b.start)),
    [data.timetable],
  )

  const forDay = (day: number) => sessions.filter((s) => s.day === day)
  const todaySessions = forDay(todayIndex)

  const next = useMemo(() => {
    for (let offset = 0; offset < 8; offset++) {
      const day = (todayIndex + offset) % 7
      for (const session of sessions.filter((s) => s.day === day)) {
        if (offset === 0 && toMinutes(session.start) <= nowMin) continue
        return { session, offset }
      }
    }
    return null
  }, [sessions, todayIndex, nowMin])

  const current = todaySessions.find(
    (s) => toMinutes(s.start) <= nowMin && toMinutes(s.end) >= nowMin,
  )

  const conflicts = (candidate: SessionForm, ignoreId?: string) =>
    data.timetable.filter(
      (s) =>
        s.id !== ignoreId &&
        s.day === candidate.day &&
        toMinutes(candidate.start) < toMinutes(s.end) &&
        toMinutes(candidate.end) > toMinutes(s.start),
    )

  const openCreate = (day = todayIndex) => {
    setEditingId(null)
    setForm(emptyForm(day))
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (session: TimetableSession) => {
    setEditingId(session.id)
    setForm({
      subjectId: session.subjectId ?? '',
      title: session.title,
      faculty: session.faculty ?? '',
      room: session.room ?? '',
      day: session.day,
      start: session.start,
      end: session.end,
      kind: session.kind,
    })
    setErrors({})
    setModalOpen(true)
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    const title = form.title.trim() || (form.subjectId ? subjectName(form.subjectId) ?? '' : '')
    if (!title) next.title = 'Choose a subject or type a title.'
    if (!form.start || !form.end) next.start = 'Start and end times are required.'
    else if (toMinutes(form.end) <= toMinutes(form.start)) next.end = 'The end time must be after the start time.'
    setErrors(next)
    if (Object.keys(next).length) return
    const payload = {
      subjectId: form.subjectId || undefined,
      title,
      faculty: form.faculty.trim() || undefined,
      room: form.room.trim() || undefined,
      day: form.day,
      start: form.start,
      end: form.end,
      kind: form.kind,
    }
    if (editingId) await patch('timetable', editingId, payload)
    else await add('timetable', payload)
    setModalOpen(false)
  }

  const modalConflicts = modalOpen ? conflicts(form, editingId ?? undefined) : []

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Timetable"
        subtitle="Your own college timings — no fixed slots are assumed."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Timetable' }]}
        navigate={navigate}
        actions={
          <Button variant="primary" size="sm" icon={Plus} onClick={() => openCreate()}>
            Add session
          </Button>
        }
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            icon={Clock}
            title="Today’s schedule"
            subtitle={weekdayName(todayIndex)}
            action={
              <Button size="sm" variant="ghost" icon={Plus} onClick={() => openCreate(todayIndex)}>
                Add
              </Button>
            }
          />
          {todaySessions.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="Nothing scheduled today"
              body="Add class sessions to your weekly timetable. Break periods can be added too."
              action={
                <Button size="sm" icon={Plus} onClick={() => openCreate(todayIndex)}>
                  Add session
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {todaySessions.map((session) => {
                const isNow = toMinutes(session.start) <= nowMin && toMinutes(session.end) >= nowMin
                return (
                  <li
                    key={session.id}
                    className={cx('flex items-center gap-3 px-4 py-2.5', isNow && 'bg-accent-soft/50')}
                  >
                    <span className="w-24 shrink-0 font-mono text-[11px] text-muted">
                      {fmtTime(session.start)} – {fmtTime(session.end)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        {session.title}
                        {isNow && <span className="ml-2 font-mono text-[9px] text-accent">NOW</span>}
                      </p>
                      <p className="truncate text-[11px] text-faint">
                        {[session.room, session.faculty].filter(Boolean).join(' · ') || session.kind}
                      </p>
                    </div>
                    <Badge tone={session.kind === 'Break' ? 'neutral' : session.kind === 'Lab' ? 'cool' : 'accent'}>
                      {session.kind === 'Break' ? <Coffee size={10} /> : session.kind}
                    </Badge>
                    <IconButton label="Edit session" onClick={() => openEdit(session)}>
                      <Pencil size={13} />
                    </IconButton>
                    <IconButton label="Delete session" onClick={() => setDeleteId(session.id)}>
                      <Trash size={13} />
                    </IconButton>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader icon={Clock} title="Next class" subtitle="Across the next seven days" />
          <div className="p-4">
            {next ? (
              <div>
                <p className="text-sm font-medium">{next.session.title}</p>
                <p className="mt-1 text-xs text-muted">
                  {weekdayName(next.session.day)} · {fmtTime(next.session.start)} – {fmtTime(next.session.end)}
                </p>
                <p className="mt-0.5 text-[11px] text-faint">
                  {[next.session.room, next.session.faculty].filter(Boolean).join(' · ') || 'No room saved'}
                </p>
                <Badge tone={next.offset === 0 ? 'accent' : 'neutral'} className="mt-2">
                  {next.offset === 0 ? 'Later today' : next.offset === 1 ? 'Tomorrow' : `In ${next.offset} days`}
                </Badge>
              </div>
            ) : (
              <p className="text-xs text-faint">No sessions in the timetable.</p>
            )}
            {current && (
              <div className="mt-3 rounded-lg border border-accent/25 bg-accent-soft/40 p-2.5">
                <p className="mono-label text-accent">Happening now</p>
                <p className="mt-1 text-xs">{current.title}</p>
                <p className="text-[10px] text-faint">Ends {fmtTime(current.end)}</p>
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          icon={Table2}
          title="Weekly timetable"
          subtitle={`${data.timetable.length} sessions`}
          action={
            <Button size="sm" icon={Plus} onClick={() => openCreate()}>
              Add session
            </Button>
          }
        />
        {data.timetable.length === 0 ? (
          <EmptyState
            icon={Table2}
            title="Your week is empty"
            body="Add the classes, labs and breaks for each weekday. Times are fully yours to set."
            action={
              <Button size="sm" variant="primary" icon={Plus} onClick={() => openCreate()}>
                Add first session
              </Button>
            }
          />
        ) : (
          <>
            <div className="border-b border-line p-3 lg:hidden">
              <Tabs
                items={DAY_ORDER.map((day) => ({ key: String(day), label: weekdayShort(day) }))}
                value={String(mobileDay)}
                onChange={(key) => setMobileDay(Number(key))}
              />
            </div>
            <div className="hidden gap-2 p-3 lg:grid lg:grid-cols-4 xl:grid-cols-7">
              {DAY_ORDER.map((day) => (
                <DayColumn
                  key={day}
                  day={day}
                  sessions={forDay(day)}
                  onAdd={() => openCreate(day)}
                  onEdit={openEdit}
                  onDelete={setDeleteId}
                  isToday={day === todayIndex}
                  subjectName={subjectName}
                />
              ))}
            </div>
            <div className="p-3 lg:hidden">
              <DayColumn
                day={mobileDay}
                sessions={forDay(mobileDay)}
                onAdd={() => openCreate(mobileDay)}
                onEdit={openEdit}
                onDelete={setDeleteId}
                isToday={mobileDay === todayIndex}
                subjectName={subjectName}
              />
            </div>
          </>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit session' : 'Add session'}
        footer={
          <>
            <Button onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void submit()}>
              {editingId ? 'Save session' : 'Add session'}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Subject" className="sm:col-span-2">
            <Select
              value={form.subjectId}
              onChange={(e) => {
                const subjectId = e.target.value
                const subject = data.subjects.find((s) => s.id === subjectId)
                setForm({
                  ...form,
                  subjectId,
                  title: subject ? (form.title || subject.name) : form.title,
                  faculty: form.faculty || subject?.faculty || '',
                })
              }}
            >
              <option value="">No subject (custom title)</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Title" required error={errors.title}>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Database lecture" />
          </Field>
          <Field label="Type">
            <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as SessionKind })}>
              {KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Weekday">
            <Select value={form.day} onChange={(e) => setForm({ ...form, day: Number(e.target.value) })}>
              {DAY_ORDER.map((day) => (
                <option key={day} value={day}>
                  {weekdayName(day)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Faculty">
            <Input value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })} />
          </Field>
          <Field label="Start time" required error={errors.start}>
            <Input type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
          </Field>
          <Field label="End time" required error={errors.end}>
            <Input type="time" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
          </Field>
          <Field label="Classroom / lab" className="sm:col-span-2">
            <Input value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder="Room CS-204" />
          </Field>
        </div>
        {modalConflicts.length > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-warn/30 bg-warn/10 p-2.5 text-[11px] text-warn">
            <TriangleAlert size={13} className="mt-0.5 shrink-0" />
            <p>
              This overlaps with {modalConflicts.map((c) => `“${c.title}” (${fmtTime(c.start)}–${fmtTime(c.end)})`).join(', ')}.
              You can still save it if the overlap is intended.
            </p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this session?"
        body="It will be removed from your weekly timetable. Past records are not affected."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void remove('timetable', deleteId)
        }}
      />
    </div>
  )
}

function DayColumn({
  day,
  sessions,
  onAdd,
  onEdit,
  onDelete,
  isToday,
  subjectName,
}: {
  day: number
  sessions: TimetableSession[]
  onAdd: () => void
  onEdit: (session: TimetableSession) => void
  onDelete: (id: string) => void
  isToday: boolean
  subjectName: (id?: string) => string | undefined
}) {
  return (
    <div
      className={cx(
        'flex flex-col rounded-xl border p-2',
        isToday ? 'border-accent/30 bg-accent-soft/20' : 'border-line bg-surface-2/40',
      )}
    >
      <div className="mb-2 flex items-center justify-between px-1">
        <span className={cx('font-mono text-[10px] uppercase tracking-widest', isToday ? 'text-accent' : 'text-faint')}>
          {weekdayShort(day)}
        </span>
        <button
          type="button"
          onClick={onAdd}
          aria-label={`Add session on ${weekdayName(day)}`}
          className="rounded p-0.5 text-faint transition-colors hover:text-fg"
        >
          <Plus size={12} />
        </button>
      </div>
      {sessions.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-2 py-4 text-center text-[10px] text-faint">
          No sessions
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {sessions.map((session) => (
            <li
              key={session.id}
              className={cx(
                'group rounded-lg border border-line bg-surface-2 p-1.5',
                session.kind === 'Break' && 'border-dashed bg-transparent',
              )}
            >
              <div className="flex items-start justify-between gap-1">
                <div className="min-w-0">
                  <p className="font-mono text-[9px] text-faint">
                    {fmtTime(session.start)}–{fmtTime(session.end)}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] font-medium">{session.title}</p>
                  <p className="truncate text-[9px] text-faint">
                    {[session.room, subjectName(session.subjectId)].filter(Boolean).join(' · ') || session.kind}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  <button
                    type="button"
                    onClick={() => onEdit(session)}
                    aria-label="Edit session"
                    className="p-0.5 text-faint hover:text-fg"
                  >
                    <Pencil size={10} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(session.id)}
                    aria-label="Delete session"
                    className="p-0.5 text-faint hover:text-bad"
                  >
                    <Trash size={10} />
                  </button>
                </div>
              </div>
              {session.room && session.kind !== 'Break' && (
                <p className="mt-1 flex items-center gap-0.5 text-[9px] text-faint">
                  <MapPin size={8} /> {session.room}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
