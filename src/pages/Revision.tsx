import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Layers,
  Link2,
  ListChecks,
  NotebookPen,
  Pencil,
  Plus,
  RotateCcw,
  Target,
  Timer,
  Trash,
  TrendingUp,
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
  Progress,
  Select,
  StatCard,
  Tabs,
  Textarea,
  cx,
} from '../components/ui'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import { COLORS } from '../lib/utils'
import type {
  Priority,
  RevisionCycle,
  RevisionResource,
  RevisionResourceCategory,
  RevisionSession,
  RevisionTask,
  RevisionTopic,
} from '../lib/types'
import {
  addMonths,
  fmtDate,
  fmtDateLong,
  fromISO,
  isSameMonth,
  iso,
  monthMatrix,
  today as todayISO,
} from '../lib/utils'
import {
  CYCLES,
  CYCLE_LABEL,
  RESOURCE_CATEGORIES,
  REVISION_PRIORITIES,
  achievedMilestones,
  cycleLabel,
  cycleStats,
  isDoneTask,
  isDriveUrl,
  isDuplicateSession,
  isOverdueTask,
  priorityTone,
  recentDays,
  sessionCountByDate,
  sortTasks,
  streakStats,
  topicsDoneOn,
  topicsFor,
  validateResourceUrl,
} from '../lib/revision'

type Tab = 'hub' | 'planner' | 'subjects' | 'session'

export function RevisionPage({ navigate, param }: PageProps) {
  const { data, settings, saveSettings } = useApp()
  const [tab, setTab] = useState<Tab>('hub')
  const [openModuleId, setOpenModuleId] = useState<string | null>(null)
  const [targetDraft, setTargetDraft] = useState(String(settings.revisionTarget || 3))

  const sessions = data.revisionSessions
  const topics = data.revisionTopics
  const today = todayISO()

  const stats = streakStats(sessions, today)
  const doneToday = topicsDoneOn(topics, today)
  const target = Math.max(1, settings.revisionTarget || 3)
  const todayPct = Math.min(100, (doneToday / target) * 100)
  const overall = useMemo(() => {
    const cycleOf = (moduleId: string) =>
      data.modules.find((m) => m.id === moduleId)?.cycle ?? ('first' as RevisionCycle)
    const done = topics.filter((t) => Boolean(t.marks?.[cycleOf(t.moduleId)])).length
    return { done, total: topics.length, pct: topics.length ? (done / topics.length) * 100 : 0 }
  }, [topics, data.modules])

  const activeTasks = data.revisionTasks.filter((t) => !isDoneTask(t))
  const upcoming = sortTasks(activeTasks.filter((t) => t.date >= today))
  const overdue = sortTasks(activeTasks.filter((t) => t.date < today))

  useEffect(() => {
    setTargetDraft(String(settings.revisionTarget || 3))
  }, [settings.revisionTarget])

  useEffect(() => {
    if (!param) return
    if (param === 'session' || param === 'planner' || param === 'subjects') {
      setTab(param as Tab)
      return
    }
    if (data.modules.some((m) => m.id === param)) {
      setOpenModuleId(param)
      setTab('subjects')
    } else if (data.subjects.some((s) => s.id === param)) {
      setTab('subjects')
    }
  }, [param, data.modules, data.subjects])

  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name
  const moduleName = (id?: string) => data.modules.find((m) => m.id === id)?.title

  const dayCounts = sessionCountByDate(sessions)

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="REVISION//HUB"
        subtitle="Streaks, module checklists and a planner that turns consistency into progress."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Revision Hub' }]}
        navigate={navigate}
        actions={
          <Button variant="primary" size="sm" icon={Timer} onClick={() => setTab('session')}>
            Start revision
          </Button>
        }
      />

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          items={[
            { key: 'hub', label: 'Dashboard' },
            { key: 'planner', label: 'Planner', count: activeTasks.length },
            { key: 'subjects', label: 'Modules', count: data.modules.length },
            { key: 'session', label: 'Session' },
          ]}
          value={tab}
          onChange={(key) => setTab(key as Tab)}
        />
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone={stats.activeToday ? 'ok' : 'neutral'}>
            <Flame size={11} /> {stats.current} day streak
          </Badge>
          <Badge tone="accent">
            <Target size={11} /> {doneToday}/{target} today
          </Badge>
        </div>
      </div>

      {tab === 'hub' && (
        <div className="space-y-3 sm:space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
            <StatCard
              label="Current streak"
              value={`${stats.current} ${stats.current === 1 ? 'day' : 'days'}`}
              sub={stats.activeToday ? 'Active today · keep it going' : 'One session keeps the streak alive'}
              icon={Flame}
              tone={stats.current > 0 ? 'accent' : 'neutral'}
            />
            <StatCard label="Longest streak" value={`${stats.longest} ${stats.longest === 1 ? 'day' : 'days'}`} sub="Personal best" icon={Trophy} tone="warn" />
            <StatCard label="Revision days" value={stats.totalDays} sub={`${sessions.filter((s) => s.completed).length} completed sessions`} icon={CalendarDays} tone="cool" />
            <StatCard
              label="Syllabus revision"
              value={topics.length ? `${overall.pct.toFixed(0)}%` : '—'}
              sub={topics.length ? `${overall.done}/${overall.total} topics in the active cycle` : 'Add a module checklist to begin'}
              icon={BookMarked}
              tone={overall.pct >= 75 ? 'ok' : 'accent'}
              onClick={() => setTab('subjects')}
            />
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                icon={Target}
                title="Today’s revision progress"
                subtitle={fmtDateLong(today)}
                action={
                  <div className="flex items-center gap-2">
                    <label htmlFor="revision-target" className="text-[11px] text-faint">
                      Daily target
                    </label>
                    <Input
                      id="revision-target"
                      type="number"
                      min={1}
                      max={50}
                      value={targetDraft}
                      onChange={(e) => setTargetDraft(e.target.value)}
                      onBlur={() => {
                        const next = Math.max(1, Math.min(50, Number(targetDraft) || 3))
                        saveSettings({ revisionTarget: next })
                        setTargetDraft(String(next))
                      }}
                      className="h-8 w-16 px-2 text-xs"
                    />
                  </div>
                }
              />
              <div className="space-y-4 p-4 sm:p-5">
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <p className="text-sm">
                      <span className="text-xl font-semibold tabular-nums text-accent">{doneToday}</span>
                      <span className="text-muted"> / {target} topics</span>
                    </p>
                    <span className="font-mono text-[11px] text-muted">{Math.round(todayPct)}%</span>
                  </div>
                  <Progress value={todayPct} tone="accent" />
                  <p className="mt-2 text-[11px] text-muted">
                    {doneToday >= target
                      ? 'Today’s target is complete. One session already keeps the streak alive.'
                      : `${target - doneToday} more topic${target - doneToday === 1 ? '' : 's'} to reach today’s target.`}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <MiniStat label="Open plan" value={activeTasks.length} />
                  <MiniStat label="Overdue" value={overdue.length} tone={overdue.length ? 'bad' : undefined} />
                  <MiniStat label="Today" value={data.revisionTasks.filter((t) => t.date === today && !isDoneTask(t)).length} />
                  <MiniStat label="Cycles logged" value={data.revisionCycles.length} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="primary" icon={Timer} onClick={() => setTab('session')}>
                    Start a session
                  </Button>
                  <Button size="sm" icon={CalendarDays} onClick={() => setTab('planner')}>
                    Plan revision
                  </Button>
                  <Button size="sm" variant="ghost" icon={ArrowRight} className="flex-row-reverse" onClick={() => setTab('subjects')}>
                    Open checklists
                  </Button>
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader icon={TrendingUp} title="Last 7 days" subtitle="Completed sessions per day" />
              <div className="p-4">
                <div className="flex h-28 items-end gap-2">
                  {recentDays(sessions, 7, today).map((day) => {
                    const peak = Math.max(1, ...recentDays(sessions, 7, today).map((d) => d.count))
                    const h = day.count ? Math.max(14, (day.count / peak) * 100) : 4
                    return (
                      <div key={day.date} className="flex flex-1 flex-col items-center gap-1.5">
                        <div className="flex w-full flex-1 items-end">
                          <div
                            className={cx('w-full rounded-t-md transition-all', day.count ? 'bg-accent' : 'bg-surface-2')}
                            style={{ height: `${h}%` }}
                            title={`${fmtDate(day.date)} · ${day.count} session${day.count === 1 ? '' : 's'}`}
                          />
                        </div>
                        <span className={cx('font-mono text-[9px]', day.date === today ? 'text-accent' : 'text-faint')}>
                          {fromISO(day.date).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}
                        </span>
                      </div>
                    )
                  })}
                </div>
                <div className="mt-4 space-y-2 border-t border-line pt-3">
                  <p className="mono-label">Milestones</p>
                  <div className="flex flex-wrap gap-1.5">
                    {achievedMilestones(stats).map((m) => (
                      <Badge key={m.days} tone={m.reached ? 'accent' : 'neutral'}>
                        {m.reached && <Check size={10} />} {m.days}d
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            <Card>
              <CardHeader
                icon={CalendarDays}
                title="Upcoming revision"
                subtitle={`${upcoming.length} planned`}
                action={
                  <Button size="sm" variant="ghost" onClick={() => setTab('planner')}>
                    Plan
                  </Button>
                }
              />
              {upcoming.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-faint">No upcoming revision tasks.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {upcoming.slice(0, 4).map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      subjectName={subjectName(task.subjectId)}
                      moduleName={moduleName(task.moduleId)}
                      onOpen={() => setTab('planner')}
                      onModule={() => task.moduleId && setOpenModuleId(task.moduleId)}
                    />
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader icon={CircleAlert} title="Overdue revisions" subtitle="Reschedule or finish them" />
              {overdue.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-faint">Nothing overdue. Clean slate.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {overdue.slice(0, 4).map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      subjectName={subjectName(task.subjectId)}
                      moduleName={moduleName(task.moduleId)}
                      onOpen={() => setTab('planner')}
                      onModule={() => task.moduleId && setOpenModuleId(task.moduleId)}
                    />
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader icon={Layers} title="Subject revision" subtitle="Active cycle progress" />
              {data.subjects.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-faint">Add a subject to start revising.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {data.subjects.slice(0, 5).map((subject) => {
                    const moduleIds = new Set(data.modules.filter((m) => m.subjectId === subject.id).map((m) => m.id))
                    const subjectTopics = topics.filter((t) => moduleIds.has(t.moduleId))
                    const cycle =
                      data.modules.find((m) => m.subjectId === subject.id)?.cycle ?? ('first' as RevisionCycle)
                    const s = cycleStats(subjectTopics, cycle)
                    return (
                      <li key={subject.id} className="px-4 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`subjects/${subject.id}`)}
                            className="flex min-w-0 items-center gap-2 text-left"
                          >
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: subject.color }} />
                            <span className="truncate text-xs">{subject.name}</span>
                          </button>
                          <span className="font-mono text-[10px] text-faint">
                            {s.total ? `${s.done}/${s.total}` : '—'}
                          </span>
                        </div>
                        <Progress value={s.pct} className="mt-1.5" tone={s.pct >= 75 ? 'ok' : 'accent'} />
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          </div>

          <MonthlyHeatmap
            counts={dayCounts}
            onPick={() => setTab('planner')}
          />
        </div>
      )}

      {tab === 'planner' && (
        <Planner
          onOpenModule={(id) => {
            setOpenModuleId(id)
            setTab('subjects')
          }}
        />
      )}

      {tab === 'subjects' && (
        <SubjectsPanel
          onOpenModule={setOpenModuleId}
          navigate={navigate}
        />
      )}

      {tab === 'session' && <SessionTracker onOpenModule={setOpenModuleId} />}

      {openModuleId && (
        <ModuleWorkspace
          moduleId={openModuleId}
          onClose={() => setOpenModuleId(null)}
          navigate={navigate}
        />
      )}
    </div>
  )
}

function MiniStat({ label, value, tone }: { label: string; value: number | string; tone?: 'bad' }) {
  return (
    <div className="rounded-xl border border-line bg-raised/40 px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-wide text-faint">{label}</p>
      <p className={cx('mt-0.5 text-base font-semibold tabular-nums', tone === 'bad' && 'text-bad')}>{value}</p>
    </div>
  )
}

function TaskRow({
  task,
  subjectName,
  moduleName,
  onOpen,
  onModule,
}: {
  task: RevisionTask
  subjectName?: string
  moduleName?: string
  onOpen: () => void
  onModule: () => void
}) {
  const late = isOverdueTask(task)
  return (
    <li className="flex items-center gap-2 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} className="block w-full truncate text-left text-xs hover:text-accent">
          {task.title}
        </button>
        <p className="mt-0.5 truncate text-[10px] text-faint">
          {[subjectName, moduleName, fmtDate(task.date, false)].filter(Boolean).join(' · ')}
        </p>
      </div>
      {moduleName && (
        <IconButton label="Open module checklist" className="h-7 w-7" onClick={onModule}>
          <ListChecks size={13} />
        </IconButton>
      )}
      <Badge tone={late ? 'bad' : priorityTone(task.priority)}>{late ? 'Overdue' : task.priority}</Badge>
    </li>
  )
}

function MonthlyHeatmap({ counts, onPick }: { counts: Map<string, number>; onPick: (date: string) => void }) {
  const now = new Date()
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const weeks = monthMatrix(cursor.y, cursor.m)
  const monthLabel = new Date(cursor.y, cursor.m, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })
  const level = (n: number) => (n === 0 ? 'bg-surface-2' : n === 1 ? 'bg-accent/25' : n === 2 ? 'bg-accent/45' : 'bg-accent/75')

  return (
    <Card>
      <CardHeader
        icon={Flame}
        title="Revision activity"
        subtitle={`${monthLabel} · sessions per day`}
        action={
          <div className="flex items-center gap-1">
            <IconButton label="Previous month" onClick={() => setCursor((c) => ({ ...c, ...shiftMonth(c.y, c.m, -1) }))}>
              <ChevronLeft size={15} />
            </IconButton>
            <IconButton label="Next month" onClick={() => setCursor((c) => ({ ...c, ...shiftMonth(c.y, c.m, 1) }))}>
              <ChevronRight size={15} />
            </IconButton>
          </div>
        }
      />
      <div className="p-3 sm:p-4">
        <div className="grid grid-cols-7 gap-1">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <span key={d} className="pb-1 text-center font-mono text-[9px] uppercase tracking-widest text-faint">
              {d.slice(0, 1)}
            </span>
          ))}
          {weeks.flat().map((date) => {
            const n = counts.get(date) ?? 0
            const inMonth = isSameMonth(date, cursor.y, cursor.m)
            const isToday = date === todayISO()
            return (
              <button
                key={date}
                type="button"
                onClick={() => onPick(date)}
                title={`${fmtDate(date)} · ${n} session${n === 1 ? '' : 's'}`}
                className={cx(
                  'flex h-8 flex-col items-center justify-center rounded-md border text-center transition-transform hover:scale-[1.04] sm:h-9',
                  level(n),
                  inMonth ? 'border-line' : 'border-transparent opacity-30',
                  isToday && 'ring-1 ring-accent/70',
                )}
              >
                <span className={cx('font-mono text-[9px]', n >= 2 ? 'text-bg' : 'text-muted')}>
                  {fromISO(date).getDate()}
                </span>
              </button>
            )
          })}
        </div>
        <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-faint">
          Less
          {[0, 1, 2, 3].map((n) => (
            <span key={n} className={cx('h-2.5 w-2.5 rounded-sm', level(n))} />
          ))}
          More
        </div>
      </div>
    </Card>
  )
}

function shiftMonth(y: number, m: number, delta: number) {
  const d = fromISO(addMonths(`${y}-${String(m + 1).padStart(2, '0')}-01`, delta))
  return { y: d.getFullYear(), m: d.getMonth() }
}

/* -------------------------------------------------------------------------- */
/*  PLANNER                                                                    */
/* -------------------------------------------------------------------------- */

function Planner({ onOpenModule }: { onOpenModule: (id: string) => void }) {
  const { data, add, patch, remove } = useApp()
  const today = todayISO()
  const [range, setRange] = useState<'day' | 'week' | 'month'>('day')
  const [selected, setSelected] = useState(today)
  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return { y: d.getFullYear(), m: d.getMonth() }
  })
  const [modal, setModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [form, setForm] = useState({
    title: '',
    subjectId: '',
    moduleId: '',
    topicIds: [] as string[],
    date: today,
    priority: 'Medium' as Priority,
    duration: '',
    notes: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const tasks = data.revisionTasks
  const active = tasks.filter((t) => !isDoneTask(t))
  const completed = tasks.filter(isDoneTask).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0))

  const modulesFor = (subjectId: string) =>
    data.modules.filter((m) => !subjectId || m.subjectId === subjectId).sort((a, b) => a.order - b.order)
  const topicsForModule = (moduleId: string) => topicsFor(data.revisionTopics, moduleId)
  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name
  const moduleName = (id?: string) => data.modules.find((m) => m.id === id)?.title

  const inRange = (date: string) => {
    if (range === 'day') return date === selected
    if (range === 'week') {
      const start = fromISO(selected)
      start.setDate(start.getDate() - start.getDay())
      const end = new Date(start)
      end.setDate(start.getDate() + 6)
      return date >= iso(start) && date <= iso(end)
    }
    return isSameMonth(date, cursor.y, cursor.m)
  }

  const listed = sortTasks(active.filter((t) => inRange(t.date)))

  const openCreate = (date = selected) => {
    setEditingId(null)
    setForm({
      title: '',
      subjectId: '',
      moduleId: '',
      topicIds: [],
      date,
      priority: 'Medium',
      duration: '',
      notes: '',
    })
    setErrors({})
    setModal(true)
  }

  const openEdit = (task: RevisionTask) => {
    setEditingId(task.id)
    setForm({
      title: task.title,
      subjectId: task.subjectId ?? '',
      moduleId: task.moduleId ?? '',
      topicIds: task.topicIds ?? [],
      date: task.date,
      priority: task.priority,
      duration: task.duration ? String(task.duration) : '',
      notes: task.notes ?? '',
    })
    setErrors({})
    setModal(true)
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    if (!form.title.trim()) next.title = 'Give the revision task a title.'
    if (!form.date) next.date = 'Pick a planned date.'
    setErrors(next)
    if (Object.keys(next).length) return
    const payload = {
      title: form.title.trim(),
      subjectId: form.subjectId || undefined,
      moduleId: form.moduleId || undefined,
      topicIds: form.topicIds,
      date: form.date,
      priority: form.priority,
      duration: form.duration ? Math.max(1, Number(form.duration)) : undefined,
      notes: form.notes.trim() || undefined,
    }
    if (editingId) await patch('revisionTasks', editingId, payload)
    else await add('revisionTasks', { ...payload, status: 'Planned' })
    setModal(false)
  }

  const completeTask = async (task: RevisionTask) => {
    if (isDoneTask(task)) {
      await patch('revisionTasks', task.id, { status: 'Planned', completedAt: undefined })
      return
    }
    const now = Date.now()
    const module = data.modules.find((m) => m.id === task.moduleId)
    const cycle = module?.cycle ?? 'first'
    const topicIds = task.topicIds.filter((id) => data.revisionTopics.some((t) => t.id === id))
    for (const id of topicIds) {
      const topic = data.revisionTopics.find((t) => t.id === id)
      if (!topic) continue
      await patch('revisionTopics', id, { marks: { ...(topic.marks ?? {}), [cycle]: now } })
    }
    const duplicate = data.revisionSessions.some((s) => s.taskId === task.id && s.completed)
    const valid = Boolean(task.moduleId) && topicIds.length > 0
    if (valid && !duplicate) {
      await add('revisionSessions', {
        subjectId: task.subjectId,
        moduleId: task.moduleId,
        topicIds,
        cycle,
        date: todayISO(),
        startedAt: now,
        endedAt: now,
        durationMin: task.duration,
        notes: task.notes,
        completed: true,
        taskId: task.id,
      })
    }
    await patch('revisionTasks', task.id, { status: 'Completed', completedAt: now })
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          items={[
            { key: 'day', label: 'Day' },
            { key: 'week', label: 'Week' },
            { key: 'month', label: 'Month' },
          ]}
          value={range}
          onChange={(key) => setRange(key as 'day' | 'week' | 'month')}
        />
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" icon={Plus} onClick={() => openCreate(selected)}>
            New revision task
          </Button>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.15fr_1fr]">
        <Card>
          <CardHeader
            title={new Date(cursor.y, cursor.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            subtitle="Tasks per day"
            icon={CalendarDays}
            action={
              <div className="flex items-center gap-1">
                <IconButton label="Previous month" onClick={() => setCursor((c) => ({ ...c, ...shiftMonth(c.y, c.m, -1) }))}>
                  <ChevronLeft size={15} />
                </IconButton>
                <IconButton label="Next month" onClick={() => setCursor((c) => ({ ...c, ...shiftMonth(c.y, c.m, 1) }))}>
                  <ChevronRight size={15} />
                </IconButton>
              </div>
            }
          />
          <div className="p-3">
            <div className="grid grid-cols-7 gap-1">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <span key={d} className="pb-1 text-center font-mono text-[9px] uppercase tracking-widest text-faint">
                  {d.slice(0, 1)}
                </span>
              ))}
              {monthMatrix(cursor.y, cursor.m)
                .flat()
                .map((date) => {
                  const dayTasks = tasks.filter((t) => t.date === date && !isDoneTask(t))
                  const doneCount = tasks.filter((t) => t.date === date && isDoneTask(t)).length
                  return (
                    <button
                      key={date}
                      type="button"
                      onClick={() => setSelected(date)}
                      className={cx(
                        'flex min-h-[3.4rem] flex-col rounded-lg border p-1.5 text-left transition-colors',
                        selected === date ? 'border-accent/60 bg-accent-soft' : 'border-line hover:bg-surface-2',
                        !isSameMonth(date, cursor.y, cursor.m) && 'opacity-40',
                      )}
                    >
                      <span className={cx('font-mono text-[10px]', date === todayISO() ? 'text-accent' : 'text-muted')}>
                        {fromISO(date).getDate()}
                      </span>
                      <span className="mt-auto flex flex-wrap items-center gap-0.5">
                        {dayTasks.slice(0, 3).map((t) => (
                          <span key={t.id} className="h-1.5 w-1.5 rounded-full bg-accent" />
                        ))}
                        {doneCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-ok" />}
                      </span>
                    </button>
                  )
                })}
            </div>
          </div>
        </Card>

        <div className="space-y-3">
          <Card>
            <CardHeader
              icon={ListChecks}
              title={range === 'day' ? fmtDate(selected) : range === 'week' ? 'This week' : 'This month'}
              subtitle={`${listed.length} planned · ${overdueCount(active, today)} overdue overall`}
              action={
                <Button size="sm" variant="ghost" icon={Plus} onClick={() => openCreate(selected)}>
                  Add
                </Button>
              }
            />
            {listed.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="Nothing planned in this view"
                body="Create a revision task with a subject, module and topics. It appears in this schedule and on the hub."
                action={
                  <Button size="sm" icon={Plus} onClick={() => openCreate(selected)}>
                    Plan revision
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {listed.map((task) => (
                  <li key={task.id} className="px-3 py-2.5 sm:px-4">
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        aria-label="Mark revision session complete"
                        onClick={() => void completeTask(task)}
                        className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-line-strong text-transparent transition-colors hover:border-ok hover:text-ok"
                      >
                        <Check size={11} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <button type="button" onClick={() => openEdit(task)} className="block w-full text-left">
                          <p className="truncate text-xs">{task.title}</p>
                          <p className="mt-0.5 truncate text-[10px] text-faint">
                            {[subjectName(task.subjectId) ?? 'No subject', moduleName(task.moduleId), fmtDate(task.date, false)]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge tone={isOverdueTask(task) ? 'bad' : priorityTone(task.priority)}>
                            {isOverdueTask(task) ? 'Overdue' : task.priority}
                          </Badge>
                          {task.duration ? <span className="text-[10px] text-faint">{task.duration} min</span> : null}
                          {task.topicIds.length > 0 && (
                            <span className="text-[10px] text-faint">{task.topicIds.length} topics</span>
                          )}
                          {task.moduleId && data.modules.some((m) => m.id === task.moduleId) && (
                            <button
                              type="button"
                              onClick={() => onOpenModule(task.moduleId!)}
                              className="inline-flex items-center gap-1 text-[10px] text-accent hover:underline"
                            >
                              <ListChecks size={10} /> Checklist
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <IconButton label="Edit task" className="h-7 w-7" onClick={() => openEdit(task)}>
                          <Pencil size={13} />
                        </IconButton>
                        <IconButton label="Delete task" className="h-7 w-7" onClick={() => setDeleteId(task.id)}>
                          <Trash size={13} />
                        </IconButton>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              icon={Trophy}
              title="Completed revision"
              subtitle={`${completed.length} finished task${completed.length === 1 ? '' : 's'}`}
            />
            {completed.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-faint">Completed revision tasks appear here.</p>
            ) : (
              <ul className="max-h-56 divide-y divide-line overflow-y-auto">
                {completed.slice(0, 12).map((task) => (
                  <li key={task.id} className="flex items-center gap-2 px-4 py-2">
                    <span className="text-ok">
                      <Check size={12} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[11px] text-muted">{task.title}</span>
                    <span className="shrink-0 font-mono text-[10px] text-faint">{fmtDate(task.date, false)}</span>
                    <IconButton label="Reopen task" className="h-6 w-6" onClick={() => void completeTask(task)}>
                      <RotateCcw size={11} />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editingId ? 'Edit revision task' : 'New revision task'}
        size="lg"
        footer={
          <>
            <Button onClick={() => setModal(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void submit()}>
              {editingId ? 'Save changes' : 'Add to planner'}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Task title" required error={errors.title} className="sm:col-span-2">
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Revise normalization and SQL joins"
            />
          </Field>
          <Field label="Subject">
            <Select
              value={form.subjectId}
              onChange={(e) => setForm({ ...form, subjectId: e.target.value, moduleId: '', topicIds: [] })}
            >
              <option value="">No subject</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Module">
            <Select
              value={form.moduleId}
              onChange={(e) => setForm({ ...form, moduleId: e.target.value, topicIds: [] })}
            >
              <option value="">No module</option>
              {modulesFor(form.subjectId).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </Select>
          </Field>
          {form.moduleId && (
            <Field label="Topics" hint="Selected topics are marked complete when the task is finished." className="sm:col-span-2">
              {topicsForModule(form.moduleId).length === 0 ? (
                <p className="rounded-lg border border-line bg-surface-2 p-2 text-[11px] text-faint">
                  This module has no topics yet. Open its checklist to add some.
                </p>
              ) : (
                <div className="grid max-h-36 gap-1 overflow-y-auto rounded-lg border border-line bg-surface-2 p-2 sm:grid-cols-2">
                  {topicsForModule(form.moduleId).map((topic) => (
                    <label key={topic.id} className="flex items-start gap-2 rounded p-1 text-[11px] hover:bg-raised/60">
                      <input
                        type="checkbox"
                        checked={form.topicIds.includes(topic.id)}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            topicIds: e.target.checked
                              ? [...form.topicIds, topic.id]
                              : form.topicIds.filter((id) => id !== topic.id),
                          })
                        }
                        className="mt-0.5 accent-[#D6A34D]"
                      />
                      <span className="min-w-0">{topic.text}</span>
                    </label>
                  ))}
                </div>
              )}
            </Field>
          )}
          <Field label="Planned date" required error={errors.date}>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Priority">
            <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
              {REVISION_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Duration (minutes)" hint="Optional.">
            <Input
              type="number"
              min={1}
              max={600}
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              placeholder="45"
            />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this revision task?"
        body="The planned task is removed. Completed revision sessions and streak history stay in place."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void remove('revisionTasks', deleteId)
        }}
      />

      {data.revisionTasks.length === 0 && data.subjects.length === 0 && (
        <p className="text-center text-[11px] text-faint">
          Tip: add a subject and module first, then plan revision around the topics you selected.
        </p>
      )}
    </div>
  )
}

function overdueCount(tasks: RevisionTask[], today: string) {
  return tasks.filter((t) => isOverdueTask(t, today)).length
}

/* -------------------------------------------------------------------------- */
/*  SUBJECTS + MODULE CHECKLISTS                                               */
/* -------------------------------------------------------------------------- */

function SubjectsPanel({
  onOpenModule,
  navigate,
}: {
  onOpenModule: (id: string) => void
  navigate: (to: string) => void
}) {
  const { data, settings, add, patch, removeModule, removeSubject } = useApp()
  const [subjectModal, setSubjectModal] = useState(false)
  const [editingSubject, setEditingSubject] = useState<string | null>(null)
  const [subjectForm, setSubjectForm] = useState({ name: '', code: '', color: COLORS[0] })
  const [subjectErrors, setSubjectErrors] = useState<Record<string, string>>({})
  const [deleteSubjectId, setDeleteSubjectId] = useState<string | null>(null)
  const [moduleModal, setModuleModal] = useState(false)
  const [editingModule, setEditingModule] = useState<string | null>(null)
  const [moduleForm, setModuleForm] = useState({ subjectId: '', title: '', description: '' })
  const [moduleErrors, setModuleErrors] = useState<Record<string, string>>({})
  const [deleteModuleId, setDeleteModuleId] = useState<string | null>(null)

  const modulesOf = (subjectId: string) =>
    data.modules.filter((m) => m.subjectId === subjectId).sort((a, b) => a.order - b.order)

  const openSubject = (id?: string) => {
    const subject = id ? data.subjects.find((s) => s.id === id) : undefined
    setEditingSubject(id ?? null)
    setSubjectForm({ name: subject?.name ?? '', code: subject?.code ?? '', color: subject?.color ?? COLORS[0] })
    setSubjectErrors({})
    setSubjectModal(true)
  }

  const submitSubject = async () => {
    const next: Record<string, string> = {}
    if (!subjectForm.name.trim()) next.name = 'Give the subject a name.'
    setSubjectErrors(next)
    if (Object.keys(next).length) return
    if (editingSubject) {
      await patch('subjects', editingSubject, { name: subjectForm.name.trim(), code: subjectForm.code.trim() })
      if (subjectForm.color) await patch('subjects', editingSubject, { color: subjectForm.color })
    } else {
      await add('subjects', {
        name: subjectForm.name.trim(),
        code: subjectForm.code.trim(),
        faculty: '',
        credits: 0,
        semester: settings.semester,
        color: subjectForm.color,
        target: settings.attendanceTarget,
        order: data.subjects.length,
      })
    }
    setSubjectModal(false)
  }

  const openModule = (subjectId: string, moduleId?: string) => {
    const module = moduleId ? data.modules.find((m) => m.id === moduleId) : undefined
    setEditingModule(moduleId ?? null)
    setModuleForm({ subjectId, title: module?.title ?? '', description: module?.description ?? '' })
    setModuleErrors({})
    setModuleModal(true)
  }

  const submitModule = async () => {
    if (!moduleForm.title.trim()) {
      setModuleErrors({ title: 'Give the module a title.' })
      return
    }
    if (editingModule) {
      await patch('modules', editingModule, {
        title: moduleForm.title.trim(),
        description: moduleForm.description.trim() || undefined,
      })
    } else {
      await add('modules', {
        subjectId: moduleForm.subjectId,
        title: moduleForm.title.trim(),
        description: moduleForm.description.trim() || undefined,
        order: modulesOf(moduleForm.subjectId).length,
        completed: false,
        cycle: 'first',
      })
    }
    setModuleModal(false)
  }

  const moveModule = async (moduleId: string, direction: -1 | 1) => {
    const module = data.modules.find((m) => m.id === moduleId)
    if (!module) return
    const list = modulesOf(module.subjectId)
    const index = list.findIndex((m) => m.id === moduleId)
    const swap = index + direction
    if (swap < 0 || swap >= list.length) return
    await patch('modules', list[index].id, { order: swap })
    await patch('modules', list[swap].id, { order: index })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          Subjects come from CAMPUS//OS. Each module keeps its own topic checklist, cycles and resources.
        </p>
        <Button size="sm" variant="primary" icon={Plus} onClick={() => openSubject()}>
          Add subject
        </Button>
      </div>

      {data.subjects.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookMarked}
            title="No subjects yet"
            body="Add a subject, then break it into modules with topics. Revision progress, streaks and the planner all build on this structure."
            action={
              <Button size="sm" variant="primary" icon={Plus} onClick={() => openSubject()}>
                Add your first subject
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {data.subjects.map((subject) => {
            const modules = modulesOf(subject.id)
            const moduleIds = new Set(modules.map((m) => m.id))
            const subjectTopics = data.revisionTopics.filter((t) => moduleIds.has(t.moduleId))
            const cycle = modules[0]?.cycle ?? 'first'
            const s = cycleStats(subjectTopics, cycle)
            return (
              <Card key={subject.id}>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: subject.color }} />
                      <h3 className="truncate text-sm font-semibold">{subject.name}</h3>
                      {subject.code && <Badge tone="neutral">{subject.code}</Badge>}
                    </div>
                    <p className="mt-1 text-[11px] text-muted">
                      {modules.length} module{modules.length === 1 ? '' : 's'} ·{' '}
                      {s.total ? `${s.total} topics · ${s.done} revised in ${CYCLE_LABEL[cycle]}` : 'no topics yet'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="w-28">
                      <Progress value={s.pct} showLabel tone={s.pct >= 75 ? 'ok' : 'accent'} />
                    </div>
                    <Button size="sm" icon={Plus} onClick={() => openModule(subject.id)}>
                      Module
                    </Button>
                    <IconButton label="Edit subject" onClick={() => openSubject(subject.id)}>
                      <Pencil size={14} />
                    </IconButton>
                    <IconButton label="Delete subject" onClick={() => setDeleteSubjectId(subject.id)}>
                      <Trash size={14} />
                    </IconButton>
                  </div>
                </div>
                {modules.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-faint">
                    No modules yet. Add the first module to start a checklist.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {modules.map((module, index) => {
                      const moduleTopics = topicsFor(data.revisionTopics, module.id)
                      const moduleCycle = module.cycle ?? 'first'
                      const ms = cycleStats(moduleTopics, moduleCycle)
                      return (
                        <li key={module.id} className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
                          <button
                            type="button"
                            onClick={() => onOpenModule(module.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p className="truncate text-xs">
                              {index + 1}. {module.title}
                            </p>
                            <p className="mt-0.5 truncate text-[10px] text-faint">
                              {cycleLabel(moduleCycle)} · {ms.total ? `${ms.done}/${ms.total} topics` : 'no topics'}
                              {module.description ? ` · ${module.description}` : ''}
                            </p>
                          </button>
                          <div className="hidden w-24 shrink-0 sm:block">
                            <Progress value={ms.pct} tone={ms.pct >= 75 ? 'ok' : 'accent'} />
                          </div>
                          <div className="flex shrink-0 items-center">
                            <IconButton label="Move module up" className="h-7 w-7" disabled={index === 0} onClick={() => void moveModule(module.id, -1)}>
                              <ChevronUp size={13} />
                            </IconButton>
                            <IconButton
                              label="Move module down"
                              className="h-7 w-7"
                              disabled={index === modules.length - 1}
                              onClick={() => void moveModule(module.id, 1)}
                            >
                              <ChevronDown size={13} />
                            </IconButton>
                            <IconButton label="Open checklist" className="h-7 w-7" onClick={() => onOpenModule(module.id)}>
                              <ListChecks size={13} />
                            </IconButton>
                            <IconButton label="Edit module" className="h-7 w-7" onClick={() => openModule(subject.id, module.id)}>
                              <Pencil size={13} />
                            </IconButton>
                            <IconButton label="Delete module" className="h-7 w-7" onClick={() => setDeleteModuleId(module.id)}>
                              <Trash size={13} />
                            </IconButton>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" icon={BookMarked} onClick={() => navigate('subjects')}>
          Full subject workspace
        </Button>
        <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={() => navigate('overview')}>
          Back to overview
        </Button>
      </div>

      <Modal
        open={subjectModal}
        onClose={() => setSubjectModal(false)}
        title={editingSubject ? 'Edit revision subject' : 'Add revision subject'}
        size="sm"
        footer={
          <>
            <Button onClick={() => setSubjectModal(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void submitSubject()}>
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Subject name" required error={subjectErrors.name}>
            <Input
              value={subjectForm.name}
              onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
              placeholder="Operating Systems"
            />
          </Field>
          <Field label="Subject code" hint="Optional.">
            <Input
              value={subjectForm.code}
              onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
              placeholder="CS303"
            />
          </Field>
          <Field label="Colour">
            <div className="flex flex-wrap gap-2">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Use colour ${color}`}
                  onClick={() => setSubjectForm({ ...subjectForm, color })}
                  className={cx(
                    'h-7 w-7 rounded-lg border-2 transition-transform',
                    subjectForm.color === color ? 'scale-110 border-fg' : 'border-transparent',
                  )}
                  style={{ background: color }}
                />
              ))}
            </div>
          </Field>
        </div>
      </Modal>

      <Modal
        open={moduleModal}
        onClose={() => setModuleModal(false)}
        title={editingModule ? 'Edit module' : 'Add module'}
        size="sm"
        footer={
          <>
            <Button onClick={() => setModuleModal(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void submitModule()}>
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Module title" required error={moduleErrors.title}>
            <Input
              value={moduleForm.title}
              onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
              placeholder="Module 3 — Synchronization"
            />
          </Field>
          <Field label="Description">
            <Textarea
              rows={3}
              value={moduleForm.description}
              onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })}
              placeholder="What this module covers"
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteSubjectId)}
        title="Delete this subject?"
        body="The subject and its modules, checklists and resource links are removed. Revision sessions and streak history stay in place."
        onClose={() => setDeleteSubjectId(null)}
        onConfirm={() => {
          if (deleteSubjectId) void removeSubject(deleteSubjectId)
        }}
      />
      <ConfirmDialog
        open={Boolean(deleteModuleId)}
        title="Delete this module?"
        body="Its topics, resources and cycle snapshots are removed. Revision sessions and streak history stay in place."
        onClose={() => setDeleteModuleId(null)}
        onConfirm={() => {
          if (deleteModuleId) void removeModule(deleteModuleId)
        }}
      />
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  MODULE WORKSPACE                                                           */
/* -------------------------------------------------------------------------- */

function ModuleWorkspace({
  moduleId,
  onClose,
  navigate,
}: {
  moduleId: string
  onClose: () => void
  navigate: (to: string) => void
}) {
  const { data, add, patch, remove } = useApp()
  const module = data.modules.find((m) => m.id === moduleId)
  const subject = data.subjects.find((s) => s.id === module?.subjectId)
  const [cycle, setCycle] = useState<RevisionCycle>(module?.cycle ?? 'first')
  const [topicDraft, setTopicDraft] = useState('')
  const [editingTopic, setEditingTopic] = useState<string | null>(null)
  const [topicText, setTopicText] = useState('')
  const [notesDraft, setNotesDraft] = useState(module?.notes ?? '')
  const [resetOpen, setResetOpen] = useState(false)
  const [resourceOpen, setResourceOpen] = useState(false)
  const [editingResource, setEditingResource] = useState<string | null>(null)
  const [resourceForm, setResourceForm] = useState({
    title: '',
    url: '',
    category: 'Question Bank' as RevisionResourceCategory,
    description: '',
  })
  const [resourceErrors, setResourceErrors] = useState<Record<string, string>>({})
  const [deleteResourceId, setDeleteResourceId] = useState<string | null>(null)
  const [deleteTopicId, setDeleteTopicId] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    setCycle(module?.cycle ?? 'first')
    setNotesDraft(module?.notes ?? '')
  }, [moduleId, module?.cycle, module?.notes])

  if (!module) return null
  const topics = topicsFor(data.revisionTopics, module.id)
  const stats = cycleStats(topics, cycle)
  const resources = data.revisionResources.filter((r) => r.moduleId === module.id)
  const history = data.revisionCycles
    .filter((r) => r.moduleId === module.id)
    .sort((a, b) => b.createdAt - a.createdAt)

  const setActiveCycle = async (next: RevisionCycle) => {
    setCycle(next)
    await patch('modules', module.id, { cycle: next })
  }

  const toggleTopic = async (topic: RevisionTopic) => {
    const marks = { ...(topic.marks ?? {}) }
    const at = Date.now()
    if (marks[cycle]) delete marks[cycle]
    else marks[cycle] = at
    await patch('revisionTopics', topic.id, { marks })
  }

  const addTopic = async () => {
    const text = topicDraft.trim()
    if (!text) return
    await add('revisionTopics', {
      moduleId: module.id,
      text,
      order: topics.length,
      marks: {},
    })
    setTopicDraft('')
  }

  const saveTopic = async (topic: RevisionTopic) => {
    const text = topicText.trim()
    if (text) await patch('revisionTopics', topic.id, { text })
    setEditingTopic(null)
  }

  const resetCycle = async () => {
    await add('revisionCycles', {
      moduleId: module.id,
      cycle,
      moduleTitle: module.title,
      done: stats.done,
      total: stats.total,
      kind: 'reset',
    })
    for (const topic of topics) {
      if (!topic.marks?.[cycle]) continue
      const marks = { ...(topic.marks ?? {}) }
      delete marks[cycle]
      await patch('revisionTopics', topic.id, { marks })
    }
  }

  const moveTopic = async (topic: RevisionTopic, direction: -1 | 1) => {
    const index = topics.findIndex((t) => t.id === topic.id)
    const swap = index + direction
    if (swap < 0 || swap >= topics.length) return
    await patch('revisionTopics', topics[index].id, { order: swap })
    await patch('revisionTopics', topics[swap].id, { order: index })
  }

  const openResource = (resource?: RevisionResource) => {
    setEditingResource(resource?.id ?? null)
    setResourceForm({
      title: resource?.title ?? '',
      url: resource?.url ?? '',
      category: resource?.category ?? 'Question Bank',
      description: resource?.description ?? '',
    })
    setResourceErrors({})
    setResourceOpen(true)
  }

  const submitResource = async () => {
    const next: Record<string, string> = {}
    if (!resourceForm.title.trim()) next.title = 'Give the resource a title.'
    const urlError = validateResourceUrl(resourceForm.url)
    if (urlError) next.url = urlError
    setResourceErrors(next)
    if (Object.keys(next).length) return
    const payload = {
      moduleId: module.id,
      title: resourceForm.title.trim(),
      url: resourceForm.url.trim(),
      description: resourceForm.description.trim() || undefined,
      category: resourceForm.category,
    }
    if (editingResource) await patch('revisionResources', editingResource, payload)
    else await add('revisionResources', payload)
    setResourceOpen(false)
  }

  const copyUrl = async (resource: RevisionResource) => {
    try {
      await navigator.clipboard.writeText(resource.url)
      setCopied(resource.id)
      setTimeout(() => setCopied(null), 1600)
    } catch {
      setCopied(null)
    }
  }

  const resourceTone = (category: RevisionResourceCategory) =>
    category === 'Question Bank' ? 'accent' : category === 'Previous Papers' ? 'warn' : category === 'Notes' ? 'cool' : 'neutral'

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={module.title}
        description={`${subject?.name ?? 'No subject'} · ${CYCLE_LABEL[cycle]} · ${stats.done}/${stats.total} topics`}
        size="lg"
        footer={
          <>
            {subject && (
              <Button size="sm" variant="ghost" icon={ExternalLink} onClick={() => navigate(`subjects/${subject.id}`)}>
                Subject workspace
              </Button>
            )}
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="flex flex-col gap-3">
            <Tabs
              items={CYCLES.map((c) => ({ key: c.key, label: c.label, count: cycleStats(topics, c.key).done }))}
              value={cycle}
              onChange={(key) => void setActiveCycle(key as RevisionCycle)}
            />
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="text-muted">
                  {CYCLE_LABEL[cycle]} — {CYCLES.find((c) => c.key === cycle)?.hint}
                </span>
                <span className="font-mono text-faint">
                  {stats.done} done · {stats.remaining} left
                </span>
              </div>
              <Progress value={stats.pct} tone={stats.pct >= 75 ? 'ok' : 'accent'} showLabel />
            </div>
          </div>

          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-xs font-semibold">
                <ListChecks size={14} className="text-accent" /> Topic checklist
              </h4>
              <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setResetOpen(true)}>
                Reset cycle
              </Button>
            </div>
            <div className="flex gap-2">
              <Input
                value={topicDraft}
                onChange={(e) => setTopicDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void addTopic()
                  }
                }}
                placeholder="Add a topic to this module…"
              />
              <Button variant="primary" icon={Plus} onClick={() => void addTopic()}>
                Add
              </Button>
            </div>
            {topics.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-6 text-center text-[11px] text-faint">
                No topics yet. Add the sections you must revise for this module.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
                {topics.map((topic, index) => {
                  const done = Boolean(topic.marks?.[cycle])
                  return (
                    <li key={topic.id} className="flex items-center gap-2 px-2.5 py-2">
                      <button
                        type="button"
                        aria-label={done ? `Mark ${topic.text} incomplete` : `Mark ${topic.text} complete`}
                        onClick={() => void toggleTopic(topic)}
                        className={cx(
                          'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                          done ? 'border-ok/60 bg-ok/15 text-ok' : 'border-line-strong text-transparent hover:border-ok hover:text-ok',
                        )}
                      >
                        <Check size={11} />
                      </button>
                      {editingTopic === topic.id ? (
                        <Input
                          autoFocus
                          value={topicText}
                          onChange={(e) => setTopicText(e.target.value)}
                          onBlur={() => void saveTopic(topic)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void saveTopic(topic)
                            if (e.key === 'Escape') setEditingTopic(null)
                          }}
                          className="h-8 text-xs"
                        />
                      ) : (
                        <span className={cx('min-w-0 flex-1 text-xs', done && 'text-muted line-through decoration-line-strong')}>
                          {index + 1}. {topic.text}
                        </span>
                      )}
                      <IconButton label="Move topic up" className="h-7 w-7" disabled={index === 0} onClick={() => void moveTopic(topic, -1)}>
                        <ChevronUp size={12} />
                      </IconButton>
                      <IconButton
                        label="Move topic down"
                        className="h-7 w-7"
                        disabled={index === topics.length - 1}
                        onClick={() => void moveTopic(topic, 1)}
                      >
                        <ChevronDown size={12} />
                      </IconButton>
                      <IconButton
                        label="Edit topic"
                        className="h-7 w-7"
                        onClick={() => {
                          setEditingTopic(topic.id)
                          setTopicText(topic.text)
                        }}
                      >
                        <Pencil size={12} />
                      </IconButton>
                      <IconButton label="Delete topic" className="h-7 w-7" onClick={() => setDeleteTopicId(topic.id)}>
                        <Trash size={12} />
                      </IconButton>
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="mt-2 text-[10px] text-faint">
              Cycles are independent. Marks in the first cycle stay when you switch to the second or final cycle.
            </p>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-xs font-semibold">
                <Link2 size={14} className="text-accent" /> Question bank & resources
              </h4>
              <Button size="sm" variant="ghost" icon={Plus} onClick={() => openResource()}>
                Add resource
              </Button>
            </div>
            {resources.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-3 py-5 text-center text-[11px] text-faint">
                Add a Google Drive question bank, notes or previous paper link. Shareable links only.
              </p>
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {resources.map((resource) => (
                  <li key={resource.id} className="px-3 py-2.5">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs">{resource.title}</span>
                          <Badge tone={resourceTone(resource.category)}>{resource.category}</Badge>
                          {isDriveUrl(resource.url) && <Badge tone="neutral">Drive</Badge>}
                        </div>
                        {resource.description && <p className="mt-0.5 text-[10px] text-faint">{resource.description}</p>}
                        <p className="mt-0.5 truncate font-mono text-[10px] text-faint">{resource.url}</p>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <a
                          href={resource.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
                          aria-label={`Open ${resource.title}`}
                          title="Open in a new tab"
                        >
                          <ExternalLink size={13} />
                        </a>
                        <IconButton label={copied === resource.id ? 'URL copied' : 'Copy URL'} className="h-7 w-7" onClick={() => void copyUrl(resource)}>
                          <Copy size={13} />
                        </IconButton>
                        <IconButton label="Edit resource" className="h-7 w-7" onClick={() => openResource(resource)}>
                          <Pencil size={13} />
                        </IconButton>
                        <IconButton label="Delete resource" className="h-7 w-7" onClick={() => setDeleteResourceId(resource.id)}>
                          <Trash size={13} />
                        </IconButton>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold">
              <NotebookPen size={14} className="text-accent" /> Module notes
            </h4>
            <Textarea
              rows={4}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Formulas, weak areas, questions to ask in class…"
            />
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[10px] text-faint">{copied === 'notes' ? 'Notes saved.' : ''}</span>
              <Button
                size="sm"
                variant="primary"
                disabled={notesDraft === (module.notes ?? '')}
                onClick={() => void patch('modules', module.id, { notes: notesDraft.trim() || undefined })}
              >
                Save notes
              </Button>
            </div>
          </section>

          {history.length > 0 && (
            <section>
              <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold">
                <Clock size={14} className="text-accent" /> Cycle history
              </h4>
              <ul className="divide-y divide-line rounded-xl border border-line">
                {history.map((record) => (
                  <li key={record.id} className="flex items-center gap-2 px-3 py-2">
                    <Badge tone={record.kind === 'reset' ? 'warn' : 'ok'}>{record.kind === 'reset' ? 'Reset' : 'Saved'}</Badge>
                    <span className="min-w-0 flex-1 truncate text-[11px] text-muted">{CYCLE_LABEL[record.cycle]}</span>
                    <span className="font-mono text-[10px] text-faint">
                      {record.done}/{record.total} · {fmtDate(iso(new Date(record.createdAt)))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </Modal>

      <Modal
        open={resourceOpen}
        onClose={() => setResourceOpen(false)}
        title={editingResource ? 'Edit resource' : 'Add resource'}
        size="sm"
        footer={
          <>
            <Button onClick={() => setResourceOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void submitResource()}>
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Resource title" required error={resourceErrors.title}>
            <Input
              value={resourceForm.title}
              onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
              placeholder="DBMS previous papers"
            />
          </Field>
          <Field label="URL" required error={resourceErrors.url}>
            <Input
              type="url"
              value={resourceForm.url}
              onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })}
              placeholder="https://drive.google.com/…"
            />
          </Field>
          <Field label="Category">
            <Select
              value={resourceForm.category}
              onChange={(e) =>
                setResourceForm({ ...resourceForm, category: e.target.value as RevisionResourceCategory })
              }
            >
              {RESOURCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Description" hint="Optional. For Drive files, the link must be shared with your college account.">
            <Textarea
              rows={2}
              value={resourceForm.description}
              onChange={(e) => setResourceForm({ ...resourceForm, description: e.target.value })}
            />
          </Field>
          <p className="flex items-start gap-2 rounded-lg border border-line bg-raised/40 p-2.5 text-[10px] leading-relaxed text-faint">
            <CircleAlert size={12} className="mt-0.5 shrink-0 text-warn" />
            CAMPUS//OS only stores the link you provide. It does not access Google Drive or private files.
          </p>
        </div>
      </Modal>

      <ConfirmDialog
        open={resetOpen}
        title={`Reset ${CYCLE_LABEL[cycle]}?`}
        body="The current cycle marks are cleared so you can revise again. A snapshot of this pass is saved in cycle history. Other cycles are not touched."
        confirmLabel="Reset cycle"
        onClose={() => setResetOpen(false)}
        onConfirm={() => void resetCycle()}
      />
      <ConfirmDialog
        open={Boolean(deleteTopicId)}
        title="Delete this topic?"
        body="The topic and all its cycle marks are removed. Other topics and cycles stay as they are."
        onClose={() => setDeleteTopicId(null)}
        onConfirm={() => {
          if (deleteTopicId) void remove('revisionTopics', deleteTopicId)
        }}
      />
      <ConfirmDialog
        open={Boolean(deleteResourceId)}
        title="Delete this resource?"
        body="The link is removed from this module. The file in your Drive stays untouched."
        onClose={() => setDeleteResourceId(null)}
        onConfirm={() => {
          if (deleteResourceId) void remove('revisionResources', deleteResourceId)
        }}
      />
    </>
  )
}

/* -------------------------------------------------------------------------- */
/*  SESSION TRACKER                                                            */
/* -------------------------------------------------------------------------- */

function SessionTracker({ onOpenModule }: { onOpenModule: (id: string) => void }) {
  const { data, add, patch } = useApp()
  const [subjectId, setSubjectId] = useState('')
  const [moduleId, setModuleId] = useState('')
  const [cycle, setCycle] = useState<RevisionCycle>('first')
  const [topicIds, setTopicIds] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [duration, setDuration] = useState('')
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!startedAt) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [startedAt])

  const modules = data.modules.filter((m) => !subjectId || m.subjectId === subjectId).sort((a, b) => a.order - b.order)
  const topics = moduleId ? topicsFor(data.revisionTopics, moduleId) : []
  const elapsedSec = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0
  const elapsedLabel = `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(elapsedSec % 60).padStart(2, '0')}`

  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name
  const moduleName = (id?: string) => data.modules.find((m) => m.id === id)?.title
  const recent = [...data.revisionSessions]
    .filter((s) => s.completed)
    .sort((a, b) => (b.endedAt ?? b.updatedAt) - (a.endedAt ?? a.updatedAt))
    .slice(0, 6)

  const reset = () => {
    setSubjectId('')
    setModuleId('')
    setTopicIds([])
    setNotes('')
    setDuration('')
    setStartedAt(null)
    setCycle('first')
  }

  const start = () => {
    const next: Record<string, string> = {}
    if (!subjectId) next.subject = 'Select a subject.'
    if (!moduleId) next.module = 'Select a module.'
    if (topicIds.length === 0) next.topics = 'Select at least one topic for this session.'
    setErrors(next)
    if (Object.keys(next).length) return
    setStartedAt(Date.now())
    setNow(Date.now())
    setSaved('')
  }

  const complete = async () => {
    if (!subjectId || !moduleId || topicIds.length === 0 || saving) return
    setSaving(true)
    const at = Date.now()
    if (isDuplicateSession(data.revisionSessions, { moduleId, topicIds, at })) {
      setErrors({ form: 'This session was just saved. Duplicate records are blocked.' })
      setSaving(false)
      setConfirmOpen(false)
      return
    }
    for (const id of topicIds) {
      const topic = data.revisionTopics.find((t) => t.id === id)
      if (!topic) continue
      await patch('revisionTopics', id, { marks: { ...(topic.marks ?? {}), [cycle]: at } })
    }
    await add('revisionSessions', {
      subjectId,
      moduleId,
      topicIds,
      cycle,
      date: todayISO(),
      startedAt: startedAt ?? at,
      endedAt: at,
      durationMin: duration ? Math.max(1, Number(duration)) : Math.max(1, Math.round((at - (startedAt ?? at)) / 60000)),
      notes: notes.trim() || undefined,
      completed: true,
    })
    setSaved(
      `Session saved. ${CYCLE_LABEL[cycle]} marks updated for ${topicIds.length} topic${topicIds.length === 1 ? '' : 's'}.`,
    )
    setConfirmOpen(false)
    setSaving(false)
    reset()
  }

  return (
    <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]">
      <Card>
        <CardHeader icon={Timer} title="Revision session" subtitle="Only completed sessions count toward your streak" />
        <div className="space-y-3 p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Subject" required error={errors.subject}>
              <Select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value)
                  setModuleId('')
                  setTopicIds([])
                  setStartedAt(null)
                }}
              >
                <option value="">Select subject</option>
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Module" required error={errors.module}>
              <Select
                value={moduleId}
                onChange={(e) => {
                  setModuleId(e.target.value)
                  setTopicIds([])
                  setStartedAt(null)
                  const module = data.modules.find((m) => m.id === e.target.value)
                  setCycle(module?.cycle ?? 'first')
                }}
              >
                <option value="">Select module</option>
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Revision cycle">
            <div className="flex flex-wrap gap-1.5">
              {CYCLES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCycle(c.key)}
                  className={cx(
                    'rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors',
                    cycle === c.key
                      ? 'border-accent/50 bg-accent-soft text-accent'
                      : 'border-line text-muted hover:border-line-strong hover:text-fg',
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </Field>

          <Field
            label="Topics"
            required
            error={errors.topics}
            hint={moduleId ? undefined : 'Pick a module to load its checklist.'}
          >
            {!moduleId ? (
              <p className="rounded-lg border border-dashed border-line px-3 py-5 text-center text-[11px] text-faint">
                Topics appear after you choose a module.
              </p>
            ) : topics.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[11px] text-faint">
                This module has no topics.{' '}
                <button type="button" className="text-accent hover:underline" onClick={() => onOpenModule(moduleId)}>
                  Open the checklist
                </button>
              </p>
            ) : (
              <div className="grid max-h-52 gap-1 overflow-y-auto rounded-xl border border-line bg-surface-2 p-2 sm:grid-cols-2">
                {topics.map((topic) => {
                  const already = Boolean(topic.marks?.[cycle])
                  return (
                    <label key={topic.id} className="flex items-start gap-2 rounded p-1.5 text-[11px] hover:bg-raised/60">
                      <input
                        type="checkbox"
                        checked={topicIds.includes(topic.id)}
                        onChange={(e) =>
                          setTopicIds(
                            e.target.checked
                              ? [...topicIds, topic.id]
                              : topicIds.filter((id) => id !== topic.id),
                          )
                        }
                        className="mt-0.5 accent-[#D6A34D]"
                      />
                      <span className={cx('min-w-0 flex-1', already && 'text-muted')}>{topic.text}</span>
                      {already && <Check size={11} className="mt-0.5 shrink-0 text-ok" />}
                    </label>
                  )
                })}
              </div>
            )}
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Optional duration override (minutes)">
              <Input
                type="number"
                min={1}
                max={600}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="Leave blank to use the timer"
              />
            </Field>
            <div className="flex flex-col justify-end">
              <div className="rounded-xl border border-line bg-raised/40 px-3 py-2 text-center">
                <p className="mono-label">Session timer</p>
                <p className="font-mono text-xl tabular-nums">{startedAt ? elapsedLabel : '00:00'}</p>
              </div>
            </div>
          </div>

          <Field label="Session notes">
            <Textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What you revised, what still feels weak…"
            />
          </Field>

          {errors.form && (
            <p className="flex items-start gap-2 rounded-lg border border-bad/30 bg-bad/10 p-2.5 text-[11px] text-bad">
              <CircleAlert size={13} className="mt-0.5 shrink-0" />
              {errors.form}
            </p>
          )}
          {saved && (
            <p className="rounded-lg border border-ok/30 bg-ok/10 p-2.5 text-[11px] text-ok">{saved}</p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!startedAt ? (
              <Button variant="primary" icon={Timer} onClick={start}>
                Start session
              </Button>
            ) : (
              <Button variant="primary" icon={Check} disabled={saving} onClick={() => setConfirmOpen(true)}>
                Complete & save session
              </Button>
            )}
            {startedAt && (
              <Button
                variant="ghost"
                onClick={() => {
                  setStartedAt(null)
                  setSaved('')
                }}
              >
                Discard timer
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={() => {
                reset()
                setErrors({})
                setSaved('')
              }}
            >
              Clear form
            </Button>
          </div>
          <p className="text-[10px] leading-relaxed text-faint">
            A session counts once per local day. Opening the app never counts. Several sessions on one day keep the
            same streak day.
          </p>
        </div>
      </Card>

      <div className="space-y-3">
        <Card>
          <CardHeader icon={Clock} title="Recent sessions" subtitle={`${data.revisionSessions.filter((s) => s.completed).length} completed`} />
          {recent.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-faint">No completed sessions yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((session) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  subject={subjectName(session.subjectId) ?? 'Unlinked subject'}
                  module={moduleName(session.moduleId) ?? 'Removed module'}
                  onOpen={() => session.moduleId && onOpenModule(session.moduleId)}
                />
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader icon={CircleAlert} title="How streaks work" />
          <ul className="space-y-2 p-4 text-[11px] leading-relaxed text-muted">
            <li>• One completed session marks the day as active.</li>
            <li>• Several sessions on one date count as one streak day.</li>
            <li>• The streak stays alive until a full local day is missed.</li>
            <li>• Resetting a cycle never deletes past session history.</li>
          </ul>
        </Card>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Complete this revision session?"
        size="sm"
        footer={
          <>
            <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={saving} onClick={() => void complete()}>
              {saving ? 'Saving…' : 'Yes, complete'}
            </Button>
          </>
        }
      >
        <div className="space-y-2 text-xs text-muted">
          <p>
            <span className="text-fg">{subjectName(subjectId)}</span> · {moduleName(moduleId)}
          </p>
          <p>{CYCLE_LABEL[cycle]}</p>
          <p>
            {topicIds.length} topic{topicIds.length === 1 ? '' : 's'} will be marked complete in this cycle.
          </p>
          <p className="text-faint">This adds today to your revision streak and cannot add a duplicate session.</p>
        </div>
      </Modal>
    </div>
  )
}

function SessionRow({
  session,
  subject,
  module,
  onOpen,
}: {
  session: RevisionSession
  subject: string
  module: string
  onOpen: () => void
}) {
  return (
    <li className="px-4 py-2.5">
      <button type="button" onClick={onOpen} className="w-full text-left">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 flex-1 truncate text-xs">{subject}</p>
          <span className="shrink-0 font-mono text-[10px] text-faint">{fmtDate(session.date, false)}</span>
        </div>
        <p className="mt-0.5 truncate text-[10px] text-faint">
          {module} · {CYCLE_LABEL[session.cycle]} · {session.topicIds.length} topic{session.topicIds.length === 1 ? '' : 's'}
          {session.durationMin ? ` · ${session.durationMin} min` : ''}
        </p>
        {session.notes && <p className="mt-1 line-clamp-2 text-[10px] text-muted">{session.notes}</p>}
      </button>
    </li>
  )
}
