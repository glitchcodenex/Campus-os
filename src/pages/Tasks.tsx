import { useMemo, useState } from 'react'
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  ExternalLink,
  Link2,
  ListChecks,
  Pencil,
  Plus,
  Target,
  Trash,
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
  Tabs,
  Textarea,
  cx,
} from '../components/ui'
import { isDoneTask, isOpenTask, priorityRank } from '../lib/calc'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { AssignmentTask, Priority, TaskCategory, TaskStatus } from '../lib/types'
import {
  addMonths,
  countdown,
  daysUntil,
  fmtDate,
  fromISO,
  isSameMonth,
  monthMatrix,
  relDays,
  today,
} from '../lib/utils'

type View = 'board' | 'list' | 'calendar'

const STATUSES: TaskStatus[] = ['Not Started', 'In Progress', 'Completed', 'Submitted']
const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Critical']
const CATEGORIES: TaskCategory[] = ['Assignment', 'Homework', 'Record', 'Presentation', 'Seminar', 'Other']

const statusTone = (status: TaskStatus) =>
  status === 'Completed' ? 'ok' : status === 'Submitted' ? 'accent' : status === 'In Progress' ? 'warn' : 'neutral'
const priorityTone = (priority: Priority) =>
  priority === 'Critical' ? 'bad' : priority === 'High' ? 'warn' : priority === 'Medium' ? 'accent' : 'neutral'

interface TaskForm {
  title: string
  description: string
  subjectId: string
  projectId: string
  faculty: string
  assignedDate: string
  deadline: string
  priority: Priority
  status: TaskStatus
  category: TaskCategory
  notes: string
  links: { label: string; url: string }[]
}

const emptyForm = (): TaskForm => ({
  title: '',
  description: '',
  subjectId: '',
  projectId: '',
  faculty: '',
  assignedDate: today(),
  deadline: '',
  priority: 'Medium',
  status: 'Not Started',
  category: 'Assignment',
  notes: '',
  links: [],
})

export function TasksPage({ navigate }: PageProps) {
  const { data, settings, add, patch, remove } = useApp()
  const [view, setView] = useState<View>('board')
  const [query, setQuery] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<TaskForm>(emptyForm())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const [calendarCursor, setCalendarCursor] = useState(() => {
    const d = new Date()
    return { y: d.getFullYear(), m: d.getMonth() }
  })
  const [selectedDay, setSelectedDay] = useState(today())

  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name
  const projectName = (id?: string) => data.projects.find((p) => p.id === id)?.name

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return data.tasks
      .filter((task) => {
        if (q && !`${task.title} ${task.description ?? ''} ${task.faculty ?? ''}`.toLowerCase().includes(q)) return false
        if (subjectFilter === 'none' && task.subjectId) return false
        if (subjectFilter && subjectFilter !== 'none' && task.subjectId !== subjectFilter) return false
        if (priorityFilter && task.priority !== priorityFilter) return false
        if (categoryFilter && task.category !== categoryFilter) return false
        if (statusFilter && task.status !== statusFilter) return false
        return true
      })
      .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || a.deadline.localeCompare(b.deadline))
  }, [data.tasks, query, subjectFilter, priorityFilter, categoryFilter, statusFilter])

  const open = data.tasks.filter((t) => isOpenTask(t.status))
  const done = data.tasks.filter((t) => isDoneTask(t.status))
  const overdue = open.filter((t) => daysUntil(t.deadline) < 0)
  const completion = data.tasks.length ? (done.length / data.tasks.length) * 100 : 0

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm())
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (task: AssignmentTask) => {
    setEditingId(task.id)
    setForm({
      title: task.title,
      description: task.description ?? '',
      subjectId: task.subjectId ?? '',
      projectId: task.projectId ?? '',
      faculty: task.faculty ?? '',
      assignedDate: task.assignedDate ?? '',
      deadline: task.deadline,
      priority: task.priority,
      status: task.status,
      category: task.category,
      notes: task.notes ?? '',
      links: task.links ?? [],
    })
    setErrors({})
    setModalOpen(true)
  }

  const duplicate = async (task: AssignmentTask) => {
    await add('tasks', {
      title: `${task.title} (copy)`,
      description: task.description,
      subjectId: task.subjectId,
      projectId: task.projectId,
      faculty: task.faculty,
      assignedDate: task.assignedDate,
      deadline: task.deadline,
      priority: task.priority,
      status: 'Not Started',
      category: task.category,
      links: task.links ?? [],
      notes: task.notes,
    })
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    if (!form.title.trim()) next.title = 'Give the task a title.'
    if (!form.deadline) next.deadline = 'A deadline is required.'
    const badLink = form.links.find((l) => l.url.trim() && !/^https?:\/\//i.test(l.url.trim()))
    if (badLink) next.links = 'Links must start with http:// or https://'
    setErrors(next)
    if (Object.keys(next).length) return

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      subjectId: form.subjectId || undefined,
      projectId: form.projectId || undefined,
      faculty: form.faculty.trim() || undefined,
      assignedDate: form.assignedDate || undefined,
      deadline: form.deadline,
      priority: form.priority,
      status: form.status,
      category: form.category,
      links: form.links
        .filter((l) => l.url.trim())
        .map((l) => ({ label: l.label.trim() || l.url.trim(), url: l.url.trim() })),
      notes: form.notes.trim() || undefined,
      completedAt: isDoneTask(form.status) ? Date.now() : undefined,
    }
    if (editingId) await patch('tasks', editingId, payload)
    else await add('tasks', payload)
    setModalOpen(false)
  }

  const moveTask = (task: AssignmentTask, status: TaskStatus) => {
    void patch('tasks', task.id, { status, completedAt: isDoneTask(status) ? Date.now() : undefined })
  }

  const weeks = monthMatrix(calendarCursor.y, calendarCursor.m)
  const dayTasks = filtered.filter((task) => task.deadline === selectedDay)

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Tasks & Assignments"
        subtitle="Every deadline, record and presentation in one queue."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Tasks & Assignments' }]}
        navigate={navigate}
        actions={
          <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
            New task
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {[
          { label: 'Open', value: open.length, sub: `${overdue.length} overdue`, tone: overdue.length ? 'bad' : 'accent' },
          { label: 'Completed', value: done.length, sub: 'Completed or submitted', tone: 'ok' },
          { label: 'Completion rate', value: `${Math.round(completion)}%`, sub: 'Of all recorded work', tone: 'cool' },
          { label: 'Due this week', value: open.filter((t) => daysUntil(t.deadline) >= 0 && daysUntil(t.deadline) <= 7).length, sub: 'Next 7 days', tone: 'warn' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-line bg-surface-2 p-4">
            <p className="mono-label">{stat.label}</p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums">{stat.value}</p>
            <p className="mt-0.5 text-[11px] text-muted">{stat.sub}</p>
            <Progress value={stat.label === 'Completion rate' ? completion : 0} className="mt-3" tone={stat.tone as 'accent'} />
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            items={[
              { key: 'board', label: 'Board' },
              { key: 'list', label: 'List', count: filtered.length },
              { key: 'calendar', label: 'Calendar' },
            ]}
            value={view}
            onChange={setView}
          />
          <div className="flex flex-wrap gap-2">
            <SearchInput value={query} onChange={setQuery} placeholder="Search tasks…" className="min-w-[10rem] flex-1 sm:w-56" />
            <Select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="w-[8.5rem] sm:w-40">
              <option value="">All subjects</option>
              <option value="none">No subject</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="w-[7.5rem] sm:w-32">
              <option value="">Priority</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-[8rem] sm:w-36">
              <option value="">Category</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            {view === 'list' && (
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-[8.5rem] sm:w-36">
                <option value="">Status</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            )}
          </div>
        </div>

        {data.tasks.length === 0 ? (
          <Card>
            <EmptyState
              icon={ClipboardList}
              title="No academic work recorded"
              body="Add an assignment, homework, record, presentation or seminar. Deadlines then appear on your dashboard and calendar."
              action={
                <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
                  Add your first task
                </Button>
              }
            />
          </Card>
        ) : view === 'board' ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {STATUSES.map((status) => {
              const column = filtered.filter((task) => task.status === status)
              return (
                <div
                  key={status}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    const task = data.tasks.find((t) => t.id === dragging)
                    if (task) moveTask(task, status)
                    setDragging(null)
                  }}
                  className="flex min-h-[10rem] flex-col rounded-2xl border border-line bg-surface-2/40"
                >
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <span className="flex items-center gap-2 text-xs font-medium">
                      <span
                        className={cx(
                          'h-1.5 w-1.5 rounded-full',
                          status === 'Completed' ? 'bg-ok' : status === 'Submitted' ? 'bg-accent' : status === 'In Progress' ? 'bg-warn' : 'bg-muted',
                        )}
                      />
                      {status}
                    </span>
                    <span className="font-mono text-[10px] text-faint">{column.length}</span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2 px-2 pb-2">
                    {column.length === 0 && (
                      <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-[11px] text-faint">
                        Drop tasks here
                      </p>
                    )}
                    {column.map((task) => {
                      const late = daysUntil(task.deadline) < 0 && isOpenTask(task.status)
                      return (
                        <article
                          key={task.id}
                          draggable
                          onDragStart={() => setDragging(task.id)}
                          onDragEnd={() => setDragging(null)}
                          className={cx(
                            'cursor-grab rounded-xl border border-line bg-surface-2 p-3 transition-colors hover:border-line-strong active:cursor-grabbing',
                            dragging === task.id && 'opacity-50',
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-[13px] font-medium leading-snug">{task.title}</h3>
                            <span className={cx('mt-1 h-1.5 w-1.5 shrink-0 rounded-full', task.priority === 'Critical' ? 'bg-bad' : task.priority === 'High' ? 'bg-warn' : task.priority === 'Medium' ? 'bg-accent' : 'bg-faint')} />
                          </div>
                          <p className="mt-1 truncate text-[11px] text-faint">
                            {[task.subjectId ? subjectName(task.subjectId) : 'No subject', task.category].join(' · ')}
                          </p>
                          {task.projectId && (
                            <p className="mt-0.5 truncate text-[10px] text-accent">{projectName(task.projectId)}</p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <Badge tone={late ? 'bad' : 'neutral'}>{countdown(task.deadline)}</Badge>
                            <Badge tone={priorityTone(task.priority)}>{task.priority}</Badge>
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-1 border-t border-line pt-1.5">
                            <div className="flex items-center">
                              {task.status !== 'Completed' && (
                                <IconButton
                                  label="Mark completed"
                                  className="h-7 w-7"
                                  onClick={() => moveTask(task, 'Completed')}
                                >
                                  <Check size={13} />
                                </IconButton>
                              )}
                              <IconButton label="Edit task" className="h-7 w-7" onClick={() => openEdit(task)}>
                                <Pencil size={13} />
                              </IconButton>
                              <IconButton label="Duplicate task" className="h-7 w-7" onClick={() => void duplicate(task)}>
                                <Copy size={13} />
                              </IconButton>
                              <IconButton label="Delete task" className="h-7 w-7" onClick={() => setDeleteId(task.id)}>
                                <Trash size={13} />
                              </IconButton>
                            </div>
                            <select
                              aria-label={`Change status of ${task.title}`}
                              value={task.status}
                              onChange={(e) => moveTask(task, e.target.value as TaskStatus)}
                              className="max-w-[6.4rem] rounded-md border border-line bg-surface-2 px-1 py-0.5 text-[10px] text-muted"
                            >
                              {STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        ) : view === 'list' ? (
          <Card>
            <CardHeader title={`${filtered.length} task${filtered.length === 1 ? '' : 's'}`} subtitle="Click a title to open the full record." />
            {filtered.length === 0 ? (
              <EmptyState
                icon={Target}
                title="No tasks match these filters"
                body="Clear the filters or add a new task to see it here."
                action={
                  <Button size="sm" onClick={() => { setQuery(''); setSubjectFilter(''); setPriorityFilter(''); setCategoryFilter(''); setStatusFilter('') }}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {filtered.map((task) => {
                  const late = daysUntil(task.deadline) < 0 && isOpenTask(task.status)
                  return (
                    <li key={task.id} className="flex items-start gap-3 px-3 py-3 sm:px-4">
                      <button
                        type="button"
                        aria-label={isDoneTask(task.status) ? 'Reopen task' : 'Mark task completed'}
                        onClick={() => moveTask(task, isDoneTask(task.status) ? 'Not Started' : 'Completed')}
                        className={cx(
                          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                          isDoneTask(task.status)
                            ? 'border-ok/60 bg-ok/15 text-ok'
                            : 'border-line-strong text-transparent hover:border-ok hover:text-ok',
                        )}
                      >
                        <Check size={11} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <button type="button" onClick={() => openEdit(task)} className="w-full text-left">
                          <p className={cx('text-sm', isDoneTask(task.status) && 'text-muted line-through')}>{task.title}</p>
                          <p className="mt-0.5 text-[11px] text-faint">
                            {[subjectName(task.subjectId) ?? 'No subject', task.category, task.faculty].filter(Boolean).join(' · ')}
                          </p>
                        </button>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <Badge tone={late ? 'bad' : statusTone(task.status)}>{task.status}</Badge>
                          <Badge tone={priorityTone(task.priority)}>{task.priority}</Badge>
                          <span className="text-[10px] text-faint">
                            {fmtDate(task.deadline)} · {relDays(task.deadline)}
                          </span>
                          {task.links?.length > 0 && (
                            <a
                              href={task.links[0].url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] text-accent hover:underline"
                            >
                              <Link2 size={10} /> {task.links.length} link{task.links.length === 1 ? '' : 's'}
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <IconButton label="Edit task" onClick={() => openEdit(task)}>
                          <Pencil size={14} />
                        </IconButton>
                        <IconButton label="Duplicate task" onClick={() => void duplicate(task)}>
                          <Copy size={14} />
                        </IconButton>
                        <IconButton label="Delete task" onClick={() => setDeleteId(task.id)}>
                          <Trash size={14} />
                        </IconButton>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        ) : (
          <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
            <Card>
              <CardHeader
                title={fmtDate(`${calendarCursor.y}-${String(calendarCursor.m + 1).padStart(2, '0')}-01`).replace(/^\d+ /, '')}
                subtitle="Number of deadlines per day"
                action={
                  <div className="flex items-center gap-1">
                    <IconButton
                      label="Previous month"
                      onClick={() => {
                        const d = fromISO(addMonths(`${calendarCursor.y}-${String(calendarCursor.m + 1).padStart(2, '0')}-01`, -1))
                        setCalendarCursor({ y: d.getFullYear(), m: d.getMonth() })
                      }}
                    >
                      <ChevronLeft size={15} />
                    </IconButton>
                    <IconButton
                      label="Next month"
                      onClick={() => {
                        const d = fromISO(addMonths(`${calendarCursor.y}-${String(calendarCursor.m + 1).padStart(2, '0')}-01`, 1))
                        setCalendarCursor({ y: d.getFullYear(), m: d.getMonth() })
                      }}
                    >
                      <ChevronRight size={15} />
                    </IconButton>
                  </div>
                }
              />
              <div className="p-3">
                <div className="grid grid-cols-7 gap-1">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                    <span key={d} className="py-1 text-center font-mono text-[9px] uppercase tracking-widest text-faint">
                      {d.slice(0, 1)}
                    </span>
                  ))}
                  {weeks.flat().map((day) => {
                    const tasks = filtered.filter((t) => t.deadline === day)
                    const inMonth = isSameMonth(day, calendarCursor.y, calendarCursor.m)
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        className={cx(
                          'flex min-h-[3.6rem] flex-col rounded-lg border p-1.5 text-left transition-colors',
                          selectedDay === day ? 'border-accent/60 bg-accent-soft' : 'border-line hover:bg-surface-2',
                          !inMonth && 'opacity-40',
                        )}
                      >
                        <span className={cx('font-mono text-[10px]', day === today() ? 'text-accent' : 'text-muted')}>
                          {fromISO(day).getDate()}
                        </span>
                        {tasks.length > 0 && (
                          <span className="mt-auto flex items-center gap-1">
                            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                            <span className="font-mono text-[9px] text-muted">{tasks.length}</span>
                          </span>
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
                title={fmtDate(selectedDay)}
                action={
                  <Button size="sm" variant="ghost" icon={Plus} onClick={openCreate}>
                    Add
                  </Button>
                }
              />
              {dayTasks.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-faint">No deadlines on this day.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {dayTasks.map((task) => (
                    <li key={task.id} className="px-4 py-2.5">
                      <button type="button" className="w-full text-left" onClick={() => openEdit(task)}>
                        <p className="text-xs">{task.title}</p>
                        <p className="mt-0.5 text-[10px] text-faint">
                          {subjectName(task.subjectId) ?? 'No subject'} · {task.status}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit task' : 'New task'}
        description="Assignments, homework, records, presentations and seminars all live here."
        size="lg"
        footer={
          <>
            <Button onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" icon={editingId ? Check : Plus} onClick={() => void submit()}>
              {editingId ? 'Save changes' : 'Create task'}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" required error={errors.title} className="sm:col-span-2">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="DBMS record – Normalization" />
          </Field>
          <Field label="Subject">
            <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
              <option value="">No subject</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Category">
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as TaskCategory })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Assigned by / faculty">
            <Input value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })} placeholder="Prof. Name" />
          </Field>
          <Field label="Related project">
            <Select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}>
              <option value="">No project</option>
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Assigned date">
            <Input type="date" value={form.assignedDate} onChange={(e) => setForm({ ...form, assignedDate: e.target.value })} />
          </Field>
          <Field label="Submission deadline" required error={errors.deadline}>
            <Input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
          </Field>
          <Field label="Priority">
            <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
          </Field>
          <Field label="Additional notes" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
          </Field>

          <div className="sm:col-span-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted">Attachments / related links</p>
              <Button
                size="sm"
                variant="ghost"
                icon={Plus}
                onClick={() => setForm({ ...form, links: [...form.links, { label: '', url: '' }] })}
              >
                Add link
              </Button>
            </div>
            {form.links.length === 0 ? (
              <p className="mt-1 text-[11px] text-faint">Add a drive link, reference page or submission portal.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {form.links.map((link, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      value={link.label}
                      placeholder="Label"
                      className="w-1/3"
                      onChange={(e) => {
                        const links = [...form.links]
                        links[i] = { ...links[i], label: e.target.value }
                        setForm({ ...form, links })
                      }}
                    />
                    <Input
                      value={link.url}
                      placeholder="https://…"
                      onChange={(e) => {
                        const links = [...form.links]
                        links[i] = { ...links[i], url: e.target.value }
                        setForm({ ...form, links })
                      }}
                    />
                    <IconButton
                      label="Remove link"
                      onClick={() => setForm({ ...form, links: form.links.filter((_, idx) => idx !== i) })}
                    >
                      <Trash size={14} />
                    </IconButton>
                  </div>
                ))}
                {errors.links && <p className="text-[11px] text-bad">{errors.links}</p>}
              </div>
            )}
          </div>
        </div>
        {editingId && form.links.length > 0 && (
          <div className="mt-4 space-y-1 border-t border-line pt-3">
            {form.links
              .filter((l) => /^https?:\/\//i.test(l.url))
              .map((l, i) => (
                <a
                  key={i}
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 text-[11px] text-accent hover:underline"
                >
                  <ExternalLink size={11} /> {l.label || l.url}
                </a>
              ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this task?"
        body="The task and its notes will be removed from every view. This cannot be undone."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void remove('tasks', deleteId)
        }}
      />

      {settings.widgets.priorities && data.tasks.length > 0 && (
        <p className="flex items-center gap-1.5 text-[11px] text-faint">
          <ListChecks size={12} /> Drag cards between columns, or use the status menu on each card.
        </p>
      )}
    </div>
  )
}
