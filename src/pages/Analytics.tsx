import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ChartColumn, Info, TrendingUp } from 'lucide-react'
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, Progress } from '../components/ui'
import { isDoneTask, overallAttendance, subjectAttendance } from '../lib/calc'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import { addDays, fmtDate, pct, today } from '../lib/utils'

const AXIS = { fontSize: 10, fill: 'var(--color-faint)' }
const TOOLTIP_STYLE = {
  background: 'var(--color-surface)',
  border: '1px solid var(--color-line-strong)',
  borderRadius: 12,
  fontSize: 12,
  color: 'var(--color-fg)',
}
const PIE_COLORS = ['var(--color-faint)', 'var(--color-warn)', 'var(--color-ok)', 'var(--color-accent)']

export function AnalyticsPage({ navigate }: PageProps) {
  const { data, settings } = useApp()

  const attendance = overallAttendance(data.attendance)
  const subjectBars = data.subjects.map((subject) => {
    const totals = subjectAttendance(data.attendance, subject.id)
    return { name: subject.code || subject.name, pct: Number(totals.pct.toFixed(1)), conducted: totals.conducted }
  })

  const completion = data.tasks.length
    ? (data.tasks.filter((t) => isDoneTask(t.status)).length / data.tasks.length) * 100
    : 0

  const statusData = [
    { name: 'Not Started', value: data.tasks.filter((t) => t.status === 'Not Started').length },
    { name: 'In Progress', value: data.tasks.filter((t) => t.status === 'In Progress').length },
    { name: 'Completed', value: data.tasks.filter((t) => t.status === 'Completed').length },
    { name: 'Submitted', value: data.tasks.filter((t) => t.status === 'Submitted').length },
  ].filter((entry) => entry.value > 0)

  const weekly = useMemo(() => {
    const weeks: { label: string; completed: number }[] = []
    for (let i = 5; i >= 0; i--) {
      const end = addDays(today(), -i * 7)
      const start = addDays(end, -6)
      const count = data.tasks.filter((task) => {
        if (!isDoneTask(task.status)) return false
        const stamp = task.completedAt ?? task.updatedAt
        const day = new Date(stamp).toLocaleDateString('en-CA')
        return day >= start && day <= end
      }).length
      weeks.push({ label: fmtDate(start, false).replace(' ', ' '), completed: count })
    }
    return weeks
  }, [data.tasks])

  const moduleBars = data.subjects.map((subject) => {
    const modules = data.modules.filter((m) => m.subjectId === subject.id)
    const done = modules.filter((m) => m.completed).length
    return {
      name: subject.code || subject.name,
      pct: modules.length ? Number(pct(done, modules.length).toFixed(0)) : 0,
      total: modules.length,
      done,
    }
  })

  const lrStats = {
    total: data.lrs.length,
    finished: data.lrs.filter((l) => l.status !== 'Draft').length,
  }

  const examBars = data.exams
    .filter((exam) => exam.result && exam.result.max > 0)
    .map((exam) => ({
      name: `${data.subjects.find((s) => s.id === exam.subjectId)?.code ?? exam.type}`,
      pct: Number(((exam.result!.marks / exam.result!.max) * 100).toFixed(1)),
    }))

  const projectBars = data.projects.map((project) => ({
    name: project.name.length > 16 ? `${project.name.slice(0, 15)}…` : project.name,
    progress: project.progress,
  }))

  const moduleTotals = data.subjects.reduce(
    (acc, subject) => {
      const modules = data.modules.filter((m) => m.subjectId === subject.id)
      acc.total += modules.length
      acc.done += modules.filter((m) => m.completed).length
      return acc
    },
    { total: 0, done: 0 },
  )

  const examAverage = examBars.length
    ? examBars.reduce((sum, exam) => sum + exam.pct, 0) / examBars.length
    : null
  const projectAverage = data.projects.length
    ? data.projects.reduce((sum, project) => sum + project.progress, 0) / data.projects.length
    : null

  const hasAnything =
    data.subjects.length + data.attendance.length + data.tasks.length + data.lrs.length + data.projects.length + data.exams.length > 0

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Academic Analytics"
        subtitle="Every chart is built from the records you entered. Nothing is estimated or invented."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Analytics' }]}
        navigate={navigate}
        actions={
          <Button size="sm" icon={TrendingUp} onClick={() => navigate('overview')}>
            Overview
          </Button>
        }
      />

      {!hasAnything ? (
        <Card>
          <EmptyState
            icon={ChartColumn}
            title="Analytics need records"
            body="Add subjects, attendance, tasks and records. Your charts appear here as soon as there is data to measure."
            action={
              <Button variant="primary" size="sm" onClick={() => navigate('subjects')}>
                Start with a subject
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-3">
            {[
              {
                label: 'Overall attendance',
                value: attendance.conducted ? `${attendance.pct.toFixed(1)}%` : '—',
                hint: `${attendance.attended}/${attendance.conducted} classes · target ${settings.attendanceTarget}%`,
                progress: attendance.pct,
              },
              {
                label: 'Assignment completion',
                value: data.tasks.length ? `${completion.toFixed(1)}%` : '—',
                hint: `${data.tasks.filter((t) => isDoneTask(t.status)).length}/${data.tasks.length} tasks finished`,
                progress: completion,
              },
              {
                label: 'Learning records',
                value: lrStats.total ? `${lrStats.finished}/${lrStats.total}` : '—',
                hint: lrStats.total ? `${Math.round(pct(lrStats.finished, lrStats.total))}% completed or submitted` : 'No records yet',
                progress: pct(lrStats.finished, lrStats.total),
              },
              {
                label: 'Module completion',
                value: moduleTotals.total ? `${Math.round(pct(moduleTotals.done, moduleTotals.total))}%` : '—',
                hint: `${moduleTotals.done}/${moduleTotals.total} modules marked complete`,
                progress: pct(moduleTotals.done, moduleTotals.total),
              },
              {
                label: 'Project progress',
                value: projectAverage === null ? '—' : `${Math.round(projectAverage)}%`,
                hint: `${data.projects.length} project(s) tracked`,
                progress: projectAverage ?? 0,
              },
              {
                label: 'Exam performance',
                value: examAverage === null ? '—' : `${examAverage.toFixed(1)}%`,
                hint: examBars.length ? `${examBars.length} result(s) recorded` : 'No results yet',
                progress: examAverage ?? 0,
              },
            ].map((stat) => (
              <Card key={stat.label} className="p-4">
                <p className="mono-label">{stat.label}</p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums">{stat.value}</p>
                <p className="mt-0.5 text-[11px] text-muted">{stat.hint}</p>
                <Progress value={Number.isFinite(stat.progress) ? stat.progress : 0} className="mt-2.5" />
              </Card>
            ))}
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <Card>
              <CardHeader icon={ChartColumn} title="Subject-wise attendance" subtitle={`Dashed line = ${settings.attendanceTarget}% target`} />
              {subjectBars.length === 0 ? (
                <ChartEmpty message="Add subjects and mark attendance to see this chart." />
              ) : (
                <div className="h-60 p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={subjectBars} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
                      <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} interval={0} />
                      <YAxis domain={[0, 100]} tick={AXIS} axisLine={false} tickLine={false} unit="%" />
                      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'var(--color-surface-2)' }} />
                      <ReferenceLine y={settings.attendanceTarget} stroke="var(--color-warn)" strokeDasharray="4 4" />
                      <Bar dataKey="pct" name="Attendance %" radius={[6, 6, 0, 0]} fill="var(--color-accent)" maxBarSize={46} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <CardHeader icon={ChartColumn} title="Task status split" subtitle={`Completion rate ${completion.toFixed(1)}%`} />
              {statusData.length === 0 ? (
                <ChartEmpty message="Add tasks to see how work is distributed." />
              ) : (
                <div className="flex flex-col items-center gap-3 p-3 sm:flex-row">
                  <div className="h-44 w-full sm:w-1/2">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={44} outerRadius={68} paddingAngle={2} stroke="none">
                          {statusData.map((entry, index) => (
                            <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="w-full space-y-1.5 sm:w-1/2">
                    {statusData.map((entry, index) => (
                      <li key={entry.name} className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-2 text-muted">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ background: PIE_COLORS[index % PIE_COLORS.length] }}
                          />
                          {entry.name}
                        </span>
                        <span className="font-mono text-fg">{entry.value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            <Card>
              <CardHeader icon={TrendingUp} title="Weekly productivity" subtitle="Tasks completed in the last six weeks" />
              <div className="h-56 p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weekly} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
                    <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Line
                      type="monotone"
                      dataKey="completed"
                      name="Completed"
                      stroke="var(--color-ok)"
                      strokeWidth={2}
                      dot={{ r: 3, fill: 'var(--color-ok)' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <CardHeader icon={ChartColumn} title="Module completion by subject" subtitle="Modules marked complete" />
              {moduleBars.every((bar) => bar.total === 0) ? (
                <ChartEmpty message="Add modules inside a subject workspace." />
              ) : (
                <div className="h-56 p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={moduleBars} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} tick={AXIS} axisLine={false} tickLine={false} unit="%" />
                      <YAxis type="category" dataKey="name" width={64} tick={AXIS} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'var(--color-surface-2)' }} />
                      <Bar dataKey="pct" name="Modules complete %" radius={[0, 6, 6, 0]} fill="var(--color-accent-2)" maxBarSize={22} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <CardHeader icon={ChartColumn} title="Examination performance" subtitle="Percentage of maximum marks" />
              {examBars.length === 0 ? (
                <ChartEmpty message="Record a result in Examinations to compare performance." />
              ) : (
                <div className="h-56 p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={examBars} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
                      <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} interval={0} />
                      <YAxis domain={[0, 100]} tick={AXIS} axisLine={false} tickLine={false} unit="%" />
                      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'var(--color-surface-2)' }} />
                      <Bar dataKey="pct" name="Score %" radius={[6, 6, 0, 0]} fill="var(--color-ok)" maxBarSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <CardHeader icon={ChartColumn} title="Project progress" subtitle="Your own progress estimate per project" />
              {projectBars.length === 0 ? (
                <ChartEmpty message="Create a project to track progress here." />
              ) : (
                <div className="h-56 p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={projectBars} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} tick={AXIS} axisLine={false} tickLine={false} unit="%" />
                      <YAxis type="category" dataKey="name" width={80} tick={AXIS} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'var(--color-surface-2)' }} />
                      <Bar dataKey="progress" name="Progress %" radius={[0, 6, 6, 0]} fill="var(--color-accent)" maxBarSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          <Card>
            <CardHeader title="Semester-level progress" subtitle="How much of the recorded syllabus is complete" />
            <div className="space-y-2 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">
                  {moduleTotals.done} of {moduleTotals.total} modules · {data.subjects.length} subjects ·{' '}
                  {data.subjects.reduce((sum, s) => sum + s.credits, 0)} credits
                </span>
                <Badge tone="accent">{moduleTotals.total ? `${Math.round(pct(moduleTotals.done, moduleTotals.total))}%` : 'No modules'}</Badge>
              </div>
              <Progress value={pct(moduleTotals.done, moduleTotals.total)} tone="accent" />
              <p className="flex items-start gap-2 rounded-lg border border-line bg-surface-2 p-2.5 text-[11px] leading-relaxed text-muted">
                <Info size={13} className="mt-0.5 shrink-0 text-accent" />
                Attendance uses attended ÷ conducted × 100, with cancelled classes excluded. Completion uses your
                recorded statuses. Weekly productivity uses the completion timestamp of each finished task.
              </p>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}

function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="flex h-56 items-center justify-center px-6 text-center">
      <p className="text-xs text-faint">{message}</p>
    </div>
  )
}
