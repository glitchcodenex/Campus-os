import { useState } from 'react'
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  CircleAlert,
  ClipboardList,
  Clock,
  FolderKanban,
  GraduationCap,
  ListChecks,
  Plus,
  Settings2,
  Target,
  Trophy,
  Users,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Modal,
  PageHeader,
  Progress,
  StatCard,
  Toggle,
  cx,
} from '../components/ui'
import { attendanceTone, isDoneTask, isOpenTask, overallAttendance, subjectAttendance } from '../lib/calc'
import { RevisionWidget } from '../components/RevisionWidget'
import type { DashboardWidgets } from '../lib/types'
import { useApp } from '../lib/store'
import type { PageProps } from '../lib/router'
import { countdown, daysUntil, fmtDate, fmtTime, greet, relDays, today as todayISO, weekdayName } from '../lib/utils'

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
  revision: 'Revision hub',
}

export function OverviewPage({ navigate }: PageProps) {
  const { data, settings, saveSettings, patch } = useApp()
  const [customize, setCustomize] = useState(false)
  const today = todayISO()
  const dayIndex = new Date().getDay()

  const attendance = overallAttendance(data.attendance)
  const openTasks = data.tasks.filter((t) => isOpenTask(t.status))
  const overdue = openTasks.filter((t) => daysUntil(t.deadline) < 0)
  const dueSoon = openTasks
    .filter((t) => {
      const d = daysUntil(t.deadline)
      return d >= 0 && d <= 7
    })
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
  const activeProjects = data.projects.filter((p) => p.status !== 'Completed')
  const exams = data.exams
    .filter((e) => !e.result && daysUntil(e.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))
  const nextExam = exams[0]
  const events = data.events
    .filter((e) => daysUntil(e.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))
  const todaySessions = data.timetable
    .filter((s) => s.day === dayIndex)
    .sort((a, b) => a.start.localeCompare(b.start))
  const recentDone = data.tasks
    .filter((t) => isDoneTask(t.status))
    .sort((a, b) => (b.completedAt ?? b.updatedAt) - (a.completedAt ?? a.updatedAt))
    .slice(0, 4)
  const priorities = [...overdue, ...dueSoon]
    .filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i)
    .slice(0, 6)
  const widgets = settings.widgets
  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name ?? 'Unassigned'

  const hasData =
    data.subjects.length + data.tasks.length + data.timetable.length + data.attendance.length > 0

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title={`${greet()}${settings.name ? `, ${settings.name}` : ''}`}
        subtitle={
          settings.degree || settings.semester
            ? [settings.degree, settings.branch].filter(Boolean).join(' · ') ||
              `Semester ${settings.semester}`
            : 'Tell CAMPUS//OS about your course in Settings, and this dashboard becomes yours.'
        }
        actions={
          <>
            <Button size="sm" icon={Settings2} onClick={() => setCustomize(true)}>
              Customize
            </Button>
            <Button size="sm" variant="primary" icon={Plus} onClick={() => navigate('tasks')}>
              New task
            </Button>
          </>
        }
      />

      {(settings.academicYear || settings.semester || settings.college) && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <Badge tone="accent">
            <CalendarDays size={11} /> {settings.academicYear || 'Academic year not set'}
          </Badge>
          <Badge>
            <GraduationCap size={11} /> {settings.semester ? `Semester ${settings.semester}` : 'Semester not set'}
          </Badge>
          {settings.college && <span className="text-faint">{settings.college}</span>}
        </div>
      )}

      {!hasData && (
        <Card className="border-accent/25 bg-accent-soft/30 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold">Start your command centre</h2>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
                Add your subjects first. Attendance, tasks, exams and analytics all build on them. Nothing
                here is pre-filled.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" icon={Plus} onClick={() => navigate('subjects')}>
                Add subject
              </Button>
              <Button size="sm" icon={Clock} onClick={() => navigate('timetable')}>
                Timetable
              </Button>
            </div>
          </div>
        </Card>
      )}

      {widgets.stats && (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
          <StatCard
            label="Overall attendance"
            value={attendance.conducted ? `${attendance.pct.toFixed(1)}%` : '—'}
            sub={
              attendance.conducted
                ? `${attendance.attended}/${attendance.conducted} classes · target ${settings.attendanceTarget}%`
                : 'Mark a class to start tracking'
            }
            icon={CalendarCheck}
            tone={attendanceTone(attendance.pct, settings.attendanceTarget, attendance.conducted) === 'safe' ? 'ok' : 'warn'}
            onClick={() => navigate('attendance')}
          />
          <StatCard
            label="Pending assignments"
            value={openTasks.length}
            sub={overdue.length ? `${overdue.length} overdue` : dueSoon.length ? `${dueSoon.length} due within 7 days` : 'Nothing due soon'}
            icon={ClipboardList}
            tone={overdue.length ? 'bad' : 'accent'}
            onClick={() => navigate('tasks')}
          />
          <StatCard
            label="Upcoming exams"
            value={exams.length}
            sub={nextExam ? `${subjectName(nextExam.subjectId)} · ${relDays(nextExam.date)}` : 'No exams scheduled'}
            icon={GraduationCap}
            tone="cool"
            onClick={() => navigate('exams')}
          />
          <StatCard
            label="Active projects"
            value={activeProjects.length}
            sub={
              activeProjects.length
                ? `${Math.round(activeProjects.reduce((sum, p) => sum + p.progress, 0) / activeProjects.length)}% average progress`
                : 'No active project'
            }
            icon={FolderKanban}
            onClick={() => navigate('projects')}
          />
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {widgets.revision && <RevisionWidget navigate={navigate} />}

          {widgets.priorities && (
            <Card>
              <CardHeader
                icon={ListChecks}
                title="Today’s priorities"
                subtitle={today === todayISO() ? `Deadlines and overdue work for ${fmtDate(today)}` : undefined}
                action={
                  <Button size="sm" variant="ghost" onClick={() => navigate('tasks')}>
                    All tasks
                  </Button>
                }
              />
              {priorities.length === 0 ? (
                <EmptyState
                  icon={Target}
                  title="No urgent academic work"
                  body="Add an assignment with a deadline. Overdue and due-soon items appear here automatically."
                  action={
                    <Button size="sm" icon={Plus} onClick={() => navigate('tasks')}>
                      Add task
                    </Button>
                  }
                />
              ) : (
                <ul className="divide-y divide-line">
                  {priorities.map((task) => {
                    const late = daysUntil(task.deadline) < 0
                    return (
                      <li key={task.id} className="flex items-center gap-3 px-4 py-3">
                        <button
                          type="button"
                          aria-label={`Mark ${task.title} as completed`}
                          onClick={() => void patch('tasks', task.id, { status: 'Completed', completedAt: Date.now() })}
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-line-strong text-transparent transition-colors hover:border-ok hover:text-ok"
                        >
                          <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M2 6.5 4.5 9 10 3" />
                          </svg>
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">{task.title}</p>
                          <p className="truncate text-[11px] text-faint">
                            {task.subjectId ? subjectName(task.subjectId) : 'No subject'} · {task.category}
                          </p>
                        </div>
                        <Badge tone={late ? 'bad' : 'warn'}>{countdown(task.deadline)}</Badge>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          )}

          {widgets.subjects && (
            <Card>
              <CardHeader
                icon={ChartColumn}
                title="Subject-wise progress"
                subtitle="Module completion and attendance per subject"
                action={
                  <Button size="sm" variant="ghost" onClick={() => navigate('subjects')}>
                    Subjects
                  </Button>
                }
              />
              {data.subjects.length === 0 ? (
                <EmptyState
                  icon={ChartColumn}
                  title="No subjects yet"
                  body="Subjects connect attendance, assignments, exams and learning records. Add your first one to begin."
                  action={
                    <Button size="sm" icon={Plus} onClick={() => navigate('subjects')}>
                      Add subject
                    </Button>
                  }
                />
              ) : (
                <ul className="divide-y divide-line">
                  {data.subjects.slice(0, 6).map((subject) => {
                    const modules = data.modules.filter((m) => m.subjectId === subject.id)
                    const done = modules.filter((m) => m.completed).length
                    const att = subjectAttendance(data.attendance, subject.id)
                    return (
                      <li key={subject.id} className="px-4 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => navigate(`subjects/${subject.id}`)}
                            className="min-w-0 text-left"
                          >
                            <span className="flex items-center gap-2">
                              <span className="h-1.5 w-1.5 rounded-full" style={{ background: subject.color }} />
                              <span className="truncate text-sm">{subject.name}</span>
                            </span>
                            <span className="mt-0.5 block text-[11px] text-faint">
                              {modules.length ? `${done}/${modules.length} modules` : 'No modules yet'} ·{' '}
                              {att.conducted ? `${att.pct.toFixed(0)}% attendance` : 'attendance not started'}
                            </span>
                          </button>
                          <span className="w-24 shrink-0">
                            <Progress
                              value={modules.length ? (done / modules.length) * 100 : 0}
                              tone={modules.length ? 'accent' : 'neutral'}
                              showLabel={modules.length > 0}
                            />
                          </span>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          )}

          {widgets.timetable && (
            <Card>
              <CardHeader
                icon={Clock}
                title="Today’s timetable"
                subtitle={weekdayName(dayIndex)}
                action={
                  <Button size="sm" variant="ghost" onClick={() => navigate('timetable')}>
                    Full week
                  </Button>
                }
              />
              {todaySessions.length === 0 ? (
                <EmptyState
                  icon={Clock}
                  title="No sessions today"
                  body="Add class sessions to your weekly timetable. Breaks can be added too."
                  action={
                    <Button size="sm" icon={Plus} onClick={() => navigate('timetable')}>
                      Add session
                    </Button>
                  }
                />
              ) : (
                <ul className="divide-y divide-line">
                  {todaySessions.map((session) => (
                    <li key={session.id} className="flex items-center gap-3 px-4 py-2.5">
                      <span className="w-24 shrink-0 font-mono text-[11px] text-muted">
                        {fmtTime(session.start)} – {fmtTime(session.end)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">{session.title}</p>
                        <p className="truncate text-[11px] text-faint">
                          {[session.room, session.faculty].filter(Boolean).join(' · ') || session.kind}
                        </p>
                      </div>
                      <Badge tone={session.kind === 'Break' ? 'neutral' : session.kind === 'Lab' ? 'cool' : 'accent'}>
                        {session.kind}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        <div className="space-y-3">
          {widgets.exams && (
            <Card>
              <CardHeader icon={GraduationCap} title="Next examinations" />
              {exams.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-faint">No upcoming examinations.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {exams.slice(0, 3).map((exam) => (
                    <li key={exam.id} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm">{subjectName(exam.subjectId)}</p>
                          <p className="text-[11px] text-faint">
                            {exam.type} · {fmtDate(exam.date)}
                          </p>
                        </div>
                        <Badge tone="cool">{countdown(exam.date)}</Badge>
                      </div>
                      <Progress value={exam.prep} className="mt-2" tone="cool" showLabel />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {widgets.deadlines && (
            <Card>
              <CardHeader icon={ClipboardList} title="Upcoming deadlines" />
              {dueSoon.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-faint">No deadlines in the next 7 days.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {dueSoon.slice(0, 4).map((task) => (
                    <li key={task.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs">{task.title}</p>
                        <p className="text-[10px] text-faint">{fmtDate(task.deadline, false)}</p>
                      </div>
                      <Badge tone={daysUntil(task.deadline) <= 1 ? 'warn' : 'neutral'}>
                        {countdown(task.deadline)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {widgets.projects && (
            <Card>
              <CardHeader
                icon={FolderKanban}
                title="Active projects"
                action={
                  <button type="button" onClick={() => navigate('projects')} className="text-[11px] text-accent">
                    Open
                  </button>
                }
              />
              {activeProjects.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-faint">No active projects.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {activeProjects.slice(0, 3).map((project) => (
                    <li key={project.id} className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(`projects/${project.id}`)}
                        className="w-full text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-medium">{project.name}</p>
                          <span className="font-mono text-[10px] text-muted">{project.progress}%</span>
                        </div>
                        <Progress value={project.progress} className="mt-1.5" tone="accent" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {widgets.events && (
            <Card>
              <CardHeader icon={CalendarDays} title="Upcoming events" />
              {events.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-faint">No upcoming events.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {events.slice(0, 3).map((event) => (
                    <li key={event.id} className="px-4 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs">{event.title}</p>
                        <span className="shrink-0 font-mono text-[10px] text-faint">{fmtDate(event.date, false)}</span>
                      </div>
                      <p className="text-[10px] text-faint">{event.type}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {widgets.recent && (
            <Card>
              <CardHeader icon={Trophy} title="Recently completed" />
              {recentDone.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-faint">Nothing completed yet.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {recentDone.map((task) => (
                    <li key={task.id} className="flex items-center gap-2 px-4 py-2.5">
                      <span className="text-ok">
                        <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M2 6.5 4.5 9 10 3" />
                        </svg>
                      </span>
                      <span className="min-w-0 flex-1 truncate text-xs text-muted line-through decoration-line-strong">
                        {task.title}
                      </span>
                      <Badge tone="ok">{task.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>

      {data.subjects.length > 0 && data.tasks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" icon={ChartColumn} onClick={() => navigate('analytics')}>
            Open analytics
          </Button>
          <Button size="sm" icon={Users} onClick={() => navigate('logs')}>
            Write today’s log
          </Button>
          <Button size="sm" icon={ArrowRight} className="flex-row-reverse" onClick={() => navigate('calendar')}>
            Academic calendar
          </Button>
        </div>
      )}

      <Modal
        open={customize}
        onClose={() => setCustomize(false)}
        title="Customize dashboard"
        description="Choose which widgets appear on your overview."
        footer={<Button variant="primary" onClick={() => setCustomize(false)}>Done</Button>}
      >
        <div className="divide-y divide-line">
          {(Object.keys(WIDGET_LABELS) as (keyof DashboardWidgets)[]).map((key) => (
            <Toggle
              key={key}
              label={WIDGET_LABELS[key]}
              checked={widgets[key]}
              onChange={(next) => saveSettings({ widgets: { ...widgets, [key]: next } })}
            />
          ))}
        </div>
        <p className={cx('mt-4 flex items-start gap-2 rounded-lg border border-line bg-surface-2 p-3 text-[11px] text-muted')}>
          <CircleAlert size={13} className="mt-0.5 shrink-0 text-warn" />
          Hiding a widget does not delete records. Turn it back on at any time.
        </p>
      </Modal>
    </div>
  )
}
