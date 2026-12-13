import { ArrowRight, CalendarDays, Flame, Target, Timer } from 'lucide-react'
import { Badge, Button, Card, CardHeader, Progress } from './ui'
import { useApp } from '../lib/store'
import { isDoneTask, sortTasks, streakStats, topicsDoneOn } from '../lib/revision'
import { countdown, fmtDate, today as todayISO } from '../lib/utils'

/** Dashboard widget: today's target, streak, syllabus completion, next task. */
export function RevisionWidget({ navigate }: { navigate: (to: string) => void }) {
  const { data, settings } = useApp()
  const today = todayISO()
  const topics = data.revisionTopics
  const stats = streakStats(data.revisionSessions, today)
  const done = topicsDoneOn(topics, today)
  const target = Math.max(1, settings.revisionTarget || 3)
  const cycleOf = (moduleId: string) => data.modules.find((m) => m.id === moduleId)?.cycle ?? 'first'
  const revised = topics.filter((t) => Boolean(t.marks?.[cycleOf(t.moduleId)])).length
  const overall = { done: revised, total: topics.length, pct: topics.length ? (revised / topics.length) * 100 : 0 }
  const next = sortTasks(data.revisionTasks.filter((t) => !isDoneTask(t) && t.date >= today))[0]
  const nextModule = next?.moduleId ? data.modules.find((m) => m.id === next.moduleId) : undefined
  const nextSubject = next?.subjectId ? data.subjects.find((s) => s.id === next.subjectId) : undefined

  return (
    <Card>
      <CardHeader
        icon={Flame}
        title="Revision hub"
        subtitle="Streak, target and next revision"
        action={
          <Button
            size="sm"
            variant="ghost"
            icon={ArrowRight}
            className="flex-row-reverse"
            onClick={() => navigate('revision')}
          >
            Open
          </Button>
        }
      />
      <div className="space-y-3 p-4">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-line bg-raised/40 px-2 py-2 text-center">
            <p className="font-mono text-lg leading-none text-accent tabular-nums">{stats.current}</p>
            <p className="mt-1 text-[9px] uppercase tracking-wide text-faint">Day streak</p>
          </div>
          <div className="rounded-xl border border-line bg-raised/40 px-2 py-2 text-center">
            <p className="font-mono text-lg leading-none tabular-nums">
              {done}
              <span className="text-[11px] text-faint">/{target}</span>
            </p>
            <p className="mt-1 text-[9px] uppercase tracking-wide text-faint">Today</p>
          </div>
          <div className="rounded-xl border border-line bg-raised/40 px-2 py-2 text-center">
            <p className="font-mono text-lg leading-none tabular-nums">
              {overall.total ? `${Math.round(overall.pct)}%` : '—'}
            </p>
            <p className="mt-1 text-[9px] uppercase tracking-wide text-faint">Syllabus</p>
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[10px] text-faint">
            <span className="inline-flex items-center gap-1">
              <Target size={10} /> Today’s revision target
            </span>
            <span className="font-mono">
              {done}/{target}
            </span>
          </div>
          <Progress value={(done / target) * 100} tone={done >= target ? 'ok' : 'accent'} />
        </div>

        {next ? (
          <div className="rounded-xl border border-line bg-surface-2 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="mono-label">Next revision</p>
              <Badge tone={next.date === today ? 'warn' : 'neutral'}>{countdown(next.date)}</Badge>
            </div>
            <button
              type="button"
              onClick={() => (nextModule ? navigate(`revision/${nextModule.id}`) : navigate('revision'))}
              className="mt-1 block w-full text-left text-xs hover:text-accent"
            >
              {next.title}
            </button>
            <p className="mt-0.5 truncate text-[10px] text-faint">
              {[nextSubject?.name, nextModule?.title, fmtDate(next.date, false)].filter(Boolean).join(' · ')}
            </p>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-3 py-3 text-center text-[11px] text-faint">
            No revision planned. Add a session to the planner.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="primary" icon={Timer} onClick={() => navigate('revision/session')}>
            Start revision
          </Button>
          <Button size="sm" icon={CalendarDays} onClick={() => navigate('revision/planner')}>
            Planner
          </Button>
        </div>
      </div>
    </Card>
  )
}
