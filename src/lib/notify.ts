import { attendanceTotals, isDoneTask, isOpenTask } from './calc'
import type { DataState } from './data'
import type { AppNotification, AppSettings, NotificationType } from './types'
import { addDays, daysUntil, today } from './utils'

type Draft = Pick<AppNotification, 'key' | 'title' | 'body' | 'date' | 'type' | 'route'>

/**
 * Notifications are derived from real records each time the data changes.
 * Nothing is invented and no background scheduling is claimed.
 */
export function deriveNotifications(data: DataState, settings: AppSettings): Draft[] {
  const now = today()
  const out: Draft[] = []
  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name

  if (settings.notify.deadlines) {
    for (const task of data.tasks) {
      if (!isOpenTask(task.status)) continue
      const d = daysUntil(task.deadline)
      if (d < 0) {
        out.push({
          key: `task-overdue-${task.id}`,
          title: `Overdue: ${task.title}`,
          body: `${subjectName(task.subjectId) ?? 'No subject'} · ${Math.abs(d)} day(s) past the deadline.`,
          date: task.deadline,
          type: 'overdue',
          route: 'tasks',
        })
      } else if (d <= 7) {
        out.push({
          key: `task-due-${task.id}`,
          title: `Deadline: ${task.title}`,
          body:
            d === 0
              ? 'Due today.'
              : `Due in ${d} day(s)${task.subjectId ? ` · ${subjectName(task.subjectId)}` : ''}.`,
          date: task.deadline,
          type: 'deadline',
          route: 'tasks',
        })
      }
    }
  }

  if (settings.notify.exams) {
    for (const exam of data.exams) {
      if (exam.result) continue
      const d = daysUntil(exam.date)
      if (d >= 0 && d <= 14) {
        out.push({
          key: `exam-${exam.id}`,
          title: `${exam.type}: ${subjectName(exam.subjectId) ?? exam.title}`,
          body: d === 0 ? 'Examination today.' : `In ${d} day(s)${exam.venue ? ` · ${exam.venue}` : ''}.`,
          date: exam.date,
          type: 'exam',
          route: 'exams',
        })
      }
    }
  }

  if (settings.notify.events) {
    for (const event of data.events) {
      const d = daysUntil(event.date)
      if (d >= 0 && d <= 7) {
        out.push({
          key: `event-${event.id}`,
          title: `${event.title}`,
          body: `${event.type} · ${d === 0 ? 'today' : `in ${d} day(s)`}`,
          date: event.date,
          type: 'event',
          route: 'calendar',
        })
      }
    }
  }

  if (settings.notify.attendance) {
    for (const subject of data.subjects) {
      const totals = attendanceTotals(data.attendance.filter((a) => a.subjectId === subject.id))
      if (totals.conducted >= 3 && totals.pct < settings.attendanceTarget) {
        out.push({
          key: `attendance-${subject.id}`,
          title: `Attendance below target: ${subject.name}`,
          body: `${totals.pct.toFixed(1)}% attended, target ${settings.attendanceTarget}%.`,
          date: now,
          type: 'attendance',
          route: 'attendance',
        })
      }
    }
  }

  if (settings.notify.lr) {
    for (const lr of data.lrs) {
      if (lr.status !== 'Draft') continue
      const age = Math.abs(daysUntil(lr.date))
      if (age >= 7) {
        out.push({
          key: `lr-${lr.id}`,
          title: `Learning record still in draft`,
          body: `${lr.title}${lr.subjectId ? ` · ${subjectName(lr.subjectId)}` : ''}`,
          date: lr.date,
          type: 'lr',
          route: 'learning',
        })
      }
    }
  }

  if (settings.notify.milestones) {
    for (const milestone of data.milestones) {
      if (milestone.done || !milestone.dueDate) continue
      const d = daysUntil(milestone.dueDate)
      if (d >= 0 && d <= 7) {
        const project = data.projects.find((p) => p.id === milestone.projectId)
        out.push({
          key: `milestone-${milestone.id}`,
          title: `Milestone: ${milestone.title}`,
          body: `${project?.name ?? 'Project'} · ${d === 0 ? 'due today' : `in ${d} day(s)`}`,
          date: milestone.dueDate,
          type: 'milestone',
          route: project ? `projects/${project.id}` : 'projects',
        })
      }
    }
  }

  const order: Record<NotificationType, number> = {
    overdue: 0,
    deadline: 1,
    exam: 2,
    attendance: 3,
    milestone: 4,
    event: 5,
    lr: 6,
  }
  return out
    .filter((n) => n.date >= addDays(now, -400))
    .sort((a, b) => order[a.type] - order[b.type] || a.date.localeCompare(b.date))
}

export function openTaskCount(data: DataState) {
  return data.tasks.filter((t) => isOpenTask(t.status)).length
}

export function doneTaskCount(data: DataState) {
  return data.tasks.filter((t) => isDoneTask(t.status)).length
}
