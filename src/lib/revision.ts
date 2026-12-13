import type {
  Priority,
  RevisionCycle,
  RevisionSession,
  RevisionTask,
  RevisionTopic,
  SubjectModule,
} from './types'
import { addDays, iso, today } from './utils'

export const CYCLES: { key: RevisionCycle; label: string; short: string; hint: string }[] = [
  { key: 'first', label: 'First Revision', short: 'First', hint: 'Initial understanding' },
  { key: 'second', label: 'Second Revision', short: 'Second', hint: 'Reinforcement and practice' },
  { key: 'final', label: 'Final Revision', short: 'Final', hint: 'Examination preparation' },
]

export const CYCLE_LABEL: Record<RevisionCycle, string> = {
  first: 'First Revision',
  second: 'Second Revision',
  final: 'Final Revision',
}

export const RESOURCE_CATEGORIES = [
  'Question Bank',
  'Notes',
  'Previous Papers',
  'Other',
] as const

export const REVISION_PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Critical']

export const PRIORITY_ORDER: Record<Priority, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
}

export const priorityTone = (priority: Priority) =>
  priority === 'Critical' ? 'bad' : priority === 'High' ? 'warn' : priority === 'Medium' ? 'accent' : 'neutral'

export const cycleLabel = (cycle?: RevisionCycle) => (cycle ? CYCLE_LABEL[cycle] : CYCLE_LABEL.first)

export function topicsFor(topics: RevisionTopic[], moduleId: string): RevisionTopic[] {
  return topics.filter((t) => t.moduleId === moduleId).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
}

export function cycleStats(topics: RevisionTopic[], cycle: RevisionCycle) {
  const total = topics.length
  const done = topics.filter((t) => Boolean(t.marks?.[cycle])).length
  return { done, remaining: total - done, total, pct: total ? (done / total) * 100 : 0 }
}

export function overallStats(topics: RevisionTopic[], cycle: RevisionCycle) {
  return cycleStats(topics, cycle)
}

/** Weighted revision completion for one subject: its modules' topics. */
export function subjectStats(
  subjectId: string,
  modules: SubjectModule[],
  topics: RevisionTopic[],
  cycle: RevisionCycle,
) {
  const ids = new Set(modules.filter((m) => m.subjectId === subjectId).map((m) => m.id))
  return cycleStats(
    topics.filter((t) => ids.has(t.moduleId)),
    cycle,
  )
}

/** Topic marks completed on a local calendar date. */
export function topicsDoneOn(topics: RevisionTopic[], date: string): number {
  let count = 0
  for (const topic of topics) {
    for (const cycle of CYCLES) {
      const stamp = topic.marks?.[cycle.key]
      if (stamp && iso(new Date(stamp)) === date) count++
    }
  }
  return count
}

export function doneTopicIdsOn(topics: RevisionTopic[], date: string): Set<string> {
  const ids = new Set<string>()
  for (const topic of topics) {
    for (const cycle of CYCLES) {
      const stamp = topic.marks?.[cycle.key]
      if (stamp && iso(new Date(stamp)) === date) ids.add(topic.id)
    }
  }
  return ids
}

export interface StreakStats {
  current: number
  longest: number
  totalDays: number
  /** Unique active dates, oldest first. */
  dates: string[]
  activeToday: boolean
  activeYesterday: boolean
}

/**
 * Streak engine. One completed session per local day is enough, and several
 * sessions on the same date count once. The current streak is still alive on a
 * day with no session yet if yesterday was active.
 */
export function streakStats(sessions: RevisionSession[], on: string = today()): StreakStats {
  const dates = Array.from(
    new Set(
      sessions
        .filter((s) => s.completed && typeof s.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.date))
        .map((s) => s.date),
    ),
  ).sort()

  let longest = 0
  let run = 0
  let previous: string | null = null
  for (const date of dates) {
    run = previous && addDays(previous, 1) === date ? run + 1 : 1
    if (run > longest) longest = run
    previous = date
  }

  const set = new Set(dates)
  const activeToday = set.has(on)
  const yesterday = addDays(on, -1)
  const activeYesterday = set.has(yesterday)
  let current = 0
  let cursor = activeToday ? on : activeYesterday ? yesterday : null
  while (cursor && set.has(cursor)) {
    current++
    cursor = addDays(cursor, -1)
  }

  return { current, longest, totalDays: dates.length, dates, activeToday, activeYesterday }
}

export const STREAK_MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365]

export function achievedMilestones(stats: StreakStats) {
  const best = Math.max(stats.longest, stats.current)
  return STREAK_MILESTONES.map((days) => ({
    days,
    reached: best >= days,
    next: days > best && !STREAK_MILESTONES.some((d) => d > best && d < days),
  }))
}

/** Last `count` days, oldest first, with the number of completed sessions. */
export function recentDays(sessions: RevisionSession[], count = 7, on: string = today()) {
  const byDate = new Map<string, number>()
  for (const session of sessions) {
    if (!session.completed) continue
    byDate.set(session.date, (byDate.get(session.date) ?? 0) + 1)
  }
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(on, -(count - 1 - i))
    return { date, count: byDate.get(date) ?? 0 }
  })
}

export function sessionCountByDate(sessions: RevisionSession[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const session of sessions) {
    if (!session.completed) continue
    map.set(session.date, (map.get(session.date) ?? 0) + 1)
  }
  return map
}

export const isDoneTask = (task: RevisionTask) => task.status === 'Completed'

export const isOverdueTask = (task: RevisionTask, on: string = today()) =>
  !isDoneTask(task) && task.date < on

export function openTasks(tasks: RevisionTask[]) {
  return tasks.filter((task) => !isDoneTask(task))
}

export function sortTasks(tasks: RevisionTask[]) {
  return [...tasks].sort(
    (a, b) => a.date.localeCompare(b.date) || PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority],
  )
}

/** Only http(s) links are accepted, and Google Drive links must be shareable. */
export function validateResourceUrl(raw: string): string | null {
  const value = raw.trim()
  if (!value) return 'Enter a URL.'
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return 'Enter a full URL that starts with https://'
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'Use an http or https link.'
  if (!url.hostname.includes('.')) return 'That address does not look valid.'
  return null
}

export function isDriveUrl(raw: string): boolean {
  try {
    return new URL(raw).hostname.includes('drive.google.com') || new URL(raw).hostname.includes('docs.google.com')
  } catch {
    return false
  }
}

/** Two sessions with the same module and topics within a minute are duplicates. */
export function isDuplicateSession(
  sessions: RevisionSession[],
  draft: { moduleId?: string; topicIds: string[]; at: number },
): boolean {
  const signature = [...draft.topicIds].sort().join('|')
  return sessions.some(
    (s) =>
      s.completed &&
      s.moduleId === draft.moduleId &&
      [...s.topicIds].sort().join('|') === signature &&
      Math.abs((s.endedAt ?? s.updatedAt) - draft.at) < 60_000,
  )
}
