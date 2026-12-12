import { useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Trash,
  Trophy,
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
  SearchInput,
  Select,
  Tabs,
  Textarea,
  cx,
  type Tone,
} from '../components/ui'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { EventItem, EventType } from '../lib/types'
import {
  addDays,
  addMonths,
  countdown,
  daysUntil,
  fmtDate,
  fmtDateLong,
  fmtTime,
  fromISO,
  isSameMonth,
  monthMatrix,
  relDays,
  today,
  weekdayShort,
} from '../lib/utils'

type View = 'month' | 'week' | 'agenda'

const TYPES: EventType[] = [
  'College Event',
  'Workshop',
  'Hackathon',
  'Competition',
  'Seminar',
  'Club Activity',
  'Assignment Deadline',
  'Examination',
  'Project Milestone',
  'Personal Reminder',
]

const toneFor = (type: string): Tone => {
  if (type === 'Examination') return 'violet'
  if (type === 'Assignment Deadline') return 'warn'
  if (type === 'Project Milestone') return 'accent'
  if (type === 'Hackathon' || type === 'Competition') return 'ok'
  if (type === 'Personal Reminder') return 'neutral'
  return 'accent'
}

const dotFor: Record<string, string> = {
  violet: 'bg-accent-2',
  warn: 'bg-warn',
  accent: 'bg-accent',
  ok: 'bg-ok',
  neutral: 'bg-muted',
  bad: 'bg-bad',
}

interface Entry {
  id: string
  title: string
  date: string
  type: string
  time?: string
  source: 'event' | 'task' | 'exam' | 'milestone'
  route: string
  tone: Tone
}

interface EventForm {
  title: string
  description: string
  date: string
  endDate: string
  time: string
  type: EventType
  location: string
  subjectId: string
}

const emptyForm = (date = today()): EventForm => ({
  title: '',
  description: '',
  date,
  endDate: '',
  time: '',
  type: 'College Event',
  location: '',
  subjectId: '',
})

export function CalendarPage({ navigate }: PageProps) {
  const { data, add, patch, remove } = useApp()
  const [view, setView] = useState<View>('month')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return { y: d.getFullYear(), m: d.getMonth() }
  })
  const [selectedDay, setSelectedDay] = useState(today())
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<EventForm>(emptyForm())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [showDeadlines, setShowDeadlines] = useState(true)
  const [showExams, setShowExams] = useState(true)
  const [showMilestones, setShowMilestones] = useState(true)

  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name

  const entries = useMemo<Entry[]>(() => {
    const list: Entry[] = data.events.map((event) => ({
      id: event.id,
      title: event.title,
      date: event.date,
      type: event.type,
      time: event.time,
      source: 'event',
      route: 'calendar',
      tone: toneFor(event.type),
    }))
    if (showDeadlines) {
      for (const task of data.tasks) {
        if (task.status === 'Completed' || task.status === 'Submitted') continue
        list.push({
          id: `task-${task.id}`,
          title: task.title,
          date: task.deadline,
          type: 'Assignment Deadline',
          source: 'task',
          route: 'tasks',
          tone: 'warn',
        })
      }
    }
    if (showExams) {
      for (const exam of data.exams) {
        list.push({
          id: `exam-${exam.id}`,
          title: `${exam.type}${exam.subjectId ? ` · ${subjectName(exam.subjectId)}` : ''}`,
          date: exam.date,
          time: exam.time,
          type: 'Examination',
          source: 'exam',
          route: 'exams',
          tone: 'violet',
        })
      }
    }
    if (showMilestones) {
      for (const milestone of data.milestones) {
        if (!milestone.dueDate || milestone.done) continue
        const project = data.projects.find((p) => p.id === milestone.projectId)
        list.push({
          id: `ms-${milestone.id}`,
          title: `${milestone.title}${project ? ` · ${project.name}` : ''}`,
          date: milestone.dueDate,
          type: 'Project Milestone',
          source: 'milestone',
          route: project ? `projects/${project.id}` : 'projects',
          tone: 'accent',
        })
      }
    }
    const q = query.trim().toLowerCase()
    return list
      .filter((entry) => !filter || entry.type === filter)
      .filter((entry) => !q || entry.title.toLowerCase().includes(q))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''))
  }, [data.events, data.tasks, data.exams, data.milestones, data.projects, subjectName, query, filter, showDeadlines, showExams, showMilestones])

  const daysFor = (date: string) => entries.filter((entry) => entry.date === date)
  const weeks = monthMatrix(cursor.y, cursor.m)
  const weekStart = addDays(selectedDay, -fromISO(selectedDay).getDay())
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const todayEntries = daysFor(today())
  const upcoming = entries.filter((entry) => daysUntil(entry.date) >= 0)

  const openCreate = (date?: string) => {
    setEditingId(null)
    setForm(emptyForm(date ?? selectedDay))
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (event: EventItem) => {
    setEditingId(event.id)
    setForm({
      title: event.title,
      description: event.description ?? '',
      date: event.date,
      endDate: event.endDate ?? '',
      time: event.time ?? '',
      type: event.type,
      location: event.location ?? '',
      subjectId: event.subjectId ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    if (!form.title.trim()) next.title = 'Give the event a title.'
    if (!form.date) next.date = 'Choose a date.'
    if (form.endDate && form.endDate < form.date) next.endDate = 'The end date cannot be before the start date.'
    setErrors(next)
    if (Object.keys(next).length) return
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      date: form.date,
      endDate: form.endDate || undefined,
      time: form.time || undefined,
      type: form.type,
      location: form.location.trim() || undefined,
      subjectId: form.subjectId || undefined,
    }
    if (editingId) await patch('events', editingId, payload)
    else await add('events', payload)
    setModalOpen(false)
  }

  const goToMonth = (delta: number) => {
    const d = fromISO(addMonths(`${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}-01`, delta))
    setCursor({ y: d.getFullYear(), m: d.getMonth() })
  }

  const openEntry = (entry: Entry) => {
    const event = data.events.find((e) => e.id === entry.id)
    if (event) openEdit(event)
    else navigate(entry.route)
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Calendar & Events"
        subtitle="College events, workshops, deadlines, exams and milestones on one calendar."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Calendar' }]}
        navigate={navigate}
        actions={
          <Button variant="primary" size="sm" icon={Plus} onClick={() => openCreate()}>
            New event
          </Button>
        }
      />

      <Card className="p-3 sm:p-4">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            items={[
              { key: 'month', label: 'Month' },
              { key: 'week', label: 'Week' },
              { key: 'agenda', label: 'Agenda', count: upcoming.length },
            ]}
            value={view}
            onChange={setView}
          />
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={query} onChange={setQuery} placeholder="Search calendar…" className="w-full sm:w-48" />
            <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-full sm:w-44">
              <option value="">All event types</option>
              {TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
          <span className="mono-label">Show</span>
          {[
            { label: 'Deadlines', value: showDeadlines, set: setShowDeadlines },
            { label: 'Exams', value: showExams, set: setShowExams },
            { label: 'Milestones', value: showMilestones, set: setShowMilestones },
          ].map((toggle) => (
            <button
              key={toggle.label}
              type="button"
              onClick={() => toggle.set(!toggle.value)}
              aria-pressed={toggle.value}
              className={cx(
                'rounded-full border px-2.5 py-0.5 text-[11px] transition-colors',
                toggle.value ? 'border-accent/30 bg-accent-soft text-accent' : 'border-line text-faint',
              )}
            >
              {toggle.label}
            </button>
          ))}
          <span className="ml-auto flex items-center gap-1 text-[10px] text-faint">
            <Trophy size={10} /> Events are editable; deadlines link to their module.
          </span>
        </div>
      </Card>

      {view === 'month' && (
        <div className="grid gap-3 xl:grid-cols-[1.6fr_1fr]">
          <Card>
            <CardHeader
              title={`${fmtDate(`${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}-01`).replace(/^\d+ /, '')}`}
              subtitle={`${entries.filter((e) => isSameMonth(e.date, cursor.y, cursor.m)).length} entries this month`}
              action={
                <div className="flex items-center gap-1">
                  <IconButton label="Previous month" onClick={() => goToMonth(-1)}>
                    <ChevronLeft size={15} />
                  </IconButton>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const d = new Date()
                      setCursor({ y: d.getFullYear(), m: d.getMonth() })
                      setSelectedDay(today())
                    }}
                  >
                    Today
                  </Button>
                  <IconButton label="Next month" onClick={() => goToMonth(1)}>
                    <ChevronRight size={15} />
                  </IconButton>
                </div>
              }
            />
            <div className="p-2 sm:p-3">
              <div className="grid grid-cols-7 gap-1">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <span key={d} className="py-1 text-center font-mono text-[9px] uppercase tracking-widest text-faint">
                    <span className="hidden sm:inline">{d}</span>
                    <span className="sm:hidden">{d[0]}</span>
                  </span>
                ))}
                {weeks.flat().map((day) => {
                  const dayEntries = daysFor(day)
                  const inMonth = isSameMonth(day, cursor.y, cursor.m)
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      onDoubleClick={() => openCreate(day)}
                      className={cx(
                        'flex min-h-[4.2rem] flex-col gap-0.5 rounded-lg border p-1 text-left transition-colors sm:min-h-[5.2rem] sm:p-1.5',
                        selectedDay === day ? 'border-accent/60 bg-accent-soft' : 'border-line hover:bg-surface-2',
                        !inMonth && 'opacity-40',
                      )}
                    >
                      <span
                        className={cx(
                          'font-mono text-[10px]',
                          day === today()
                            ? 'flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[9px] font-semibold text-[#0b0c12]'
                            : 'text-muted',
                        )}
                      >
                        {fromISO(day).getDate()}
                      </span>
                      {dayEntries.slice(0, 2).map((entry) => (
                        <span
                          key={entry.id}
                          className="flex items-center gap-1 truncate rounded bg-surface-2 px-1 py-0.5 text-[9px] text-muted"
                          title={`${entry.title} · ${entry.type}`}
                        >
                          <span className={cx('h-1 w-1 shrink-0 rounded-full', dotFor[entry.tone])} />
                          <span className="truncate">{entry.title}</span>
                        </span>
                      ))}
                      {dayEntries.length > 2 && (
                        <span className="pl-1 font-mono text-[9px] text-faint">+{dayEntries.length - 2} more</span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              icon={CalendarDays}
              title={fmtDateLong(selectedDay)}
              subtitle={`${daysFor(selectedDay).length} entries`}
              action={
                <Button size="sm" variant="ghost" icon={Plus} onClick={() => openCreate(selectedDay)}>
                  Add
                </Button>
              }
            />
            <DayList entries={daysFor(selectedDay)} onOpen={openEntry} onDelete={setDeleteId} />
          </Card>
        </div>
      )}

      {view === 'week' && (
        <Card>
          <CardHeader
            title={`Week of ${fmtDate(weekStart)}`}
            subtitle="Seven-day view with all calendar entries"
            action={
              <div className="flex items-center gap-1">
                <IconButton label="Previous week" onClick={() => setSelectedDay(addDays(selectedDay, -7))}>
                  <ChevronLeft size={15} />
                </IconButton>
                <Button size="sm" variant="ghost" onClick={() => setSelectedDay(today())}>
                  Today
                </Button>
                <IconButton label="Next week" onClick={() => setSelectedDay(addDays(selectedDay, 7))}>
                  <ChevronRight size={15} />
                </IconButton>
              </div>
            }
          />
          <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-7 sm:divide-x sm:divide-y-0">
            {weekDays.map((day) => (
              <div key={day} className="min-h-[8rem] p-2">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wide text-faint">
                    {weekdayShort(fromISO(day).getDay())}
                  </span>
                  <span
                    className={cx(
                      'font-mono text-[10px]',
                      day === today() ? 'rounded-full bg-accent px-1.5 text-[#0b0c12]' : 'text-muted',
                    )}
                  >
                    {fromISO(day).getDate()}
                  </span>
                </div>
                <div className="space-y-1">
                  {daysFor(day).length === 0 && <p className="text-[10px] text-faint">—</p>}
                  {daysFor(day).map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => openEntry(entry)}
                      className="w-full rounded-md border border-line bg-surface-2 px-1.5 py-1 text-left"
                    >
                      <span className={cx('mb-0.5 block h-0.5 w-4 rounded-full', dotFor[entry.tone])} />
                      <span className="block text-[10px] leading-tight">{entry.title}</span>
                      {entry.time && <span className="block font-mono text-[9px] text-faint">{fmtTime(entry.time)}</span>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {view === 'agenda' && (
        <Card>
          <CardHeader title="Upcoming agenda" subtitle="Everything ahead, in date order" />
          {upcoming.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Nothing upcoming"
              body="Create an event or add a task deadline and it appears here automatically."
              action={
                <Button size="sm" icon={Plus} onClick={() => openCreate()}>
                  New event
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.map((entry) => (
                <li key={entry.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                  <div className="flex w-12 shrink-0 flex-col items-center rounded-lg border border-line bg-surface-2 py-1">
                    <span className="font-mono text-[9px] uppercase text-faint">{fmtDate(entry.date).split(' ')[1]}</span>
                    <span className="text-sm font-semibold">{fromISO(entry.date).getDate()}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{entry.title}</p>
                    <p className="truncate text-[11px] text-faint">
                      {entry.type}
                      {entry.time ? ` · ${fmtTime(entry.time)}` : ''} · {relDays(entry.date)}
                    </p>
                  </div>
                  <Badge tone={entry.tone}>{countdown(entry.date)}</Badge>
                  <Button size="sm" variant="ghost" onClick={() => openEntry(entry)}>
                    Open
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {todayEntries.length > 0 && (
        <Card>
          <CardHeader icon={Clock} title="Today at a glance" subtitle={fmtDateLong(today())} />
          <DayList entries={todayEntries} onOpen={openEntry} onDelete={setDeleteId} />
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit event' : 'New calendar event'}
        description="Only your own events are editable. Deadlines and exams stay in their own modules."
        footer={
          <>
            <Button onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void submit()}>
              {editingId ? 'Save event' : 'Create event'}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" required error={errors.title} className="sm:col-span-2">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="National level hackathon" />
          </Field>
          <Field label="Type">
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as EventType })}>
              {TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Subject (optional)">
            <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
              <option value="">No subject</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Start date" required error={errors.date}>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="End date" error={errors.endDate} hint="Leave empty for a single-day event.">
            <Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
          </Field>
          <Field label="Time">
            <Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
          </Field>
          <Field label="Location">
            <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Auditorium / online" />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this event?"
        body="It will disappear from the calendar and any upcoming summaries. Deadlines, exams and milestones are not affected."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void remove('events', deleteId)
        }}
      />
    </div>
  )
}

function DayList({
  entries,
  onOpen,
  onDelete,
}: {
  entries: Entry[]
  onOpen: (entry: Entry) => void
  onDelete: (id: string) => void
}) {
  if (entries.length === 0) {
    return <p className="px-4 py-8 text-center text-xs text-faint">No entries on this day.</p>
  }
  return (
    <ul className="divide-y divide-line">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-center gap-2.5 px-3 py-2.5 sm:px-4">
          <span className={cx('h-2 w-2 shrink-0 rounded-full', dotFor[entry.tone])} />
          <button type="button" onClick={() => onOpen(entry)} className="min-w-0 flex-1 text-left">
            <p className="truncate text-xs">{entry.title}</p>
            <p className="truncate text-[10px] text-faint">
              {entry.type}
              {entry.source === 'event' && entry.time ? ` · ${fmtTime(entry.time)}` : ''}
            </p>
          </button>
          {entry.source === 'event' ? (
            <>
              <Badge tone={entry.tone}>{entry.type}</Badge>
              <IconButton label="Edit event" onClick={() => onOpen(entry)}>
                <Pencil size={13} />
              </IconButton>
              <IconButton label="Delete event" onClick={() => onDelete(entry.id)}>
                <Trash size={13} />
              </IconButton>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => onOpen(entry)}>
              Open
            </Button>
          )}
        </li>
      ))}
    </ul>
  )
}

function TimeInfo({ time, location }: { time?: string; location?: string }) {
  return (
    <span className="flex flex-wrap items-center gap-2 text-[10px] text-faint">
      {time && (
        <span className="flex items-center gap-1">
          <Clock size={10} /> {fmtTime(time)}
        </span>
      )}
      {location && (
        <span className="flex items-center gap-1">
          <MapPin size={10} /> {location}
        </span>
      )}
    </span>
  )
}

export { TimeInfo }
