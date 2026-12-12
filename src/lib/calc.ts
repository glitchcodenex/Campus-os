import type { AttendanceSession } from './types'

export interface AttendanceTotals {
  conducted: number
  attended: number
  missed: number
  pct: number
}

/** Cancelled classes are not conducted, so they never count against the student. */
export function attendanceTotals(sessions: Pick<AttendanceSession, 'status'>[]): AttendanceTotals {
  const counted = sessions.filter((s) => s.status !== 'cancelled')
  const attended = counted.filter((s) => s.status === 'present').length
  const conducted = counted.length
  return {
    conducted,
    attended,
    missed: conducted - attended,
    pct: conducted ? (attended / conducted) * 100 : 0,
  }
}

export function subjectAttendance(
  sessions: AttendanceSession[],
  subjectId: string,
): AttendanceTotals {
  return attendanceTotals(sessions.filter((s) => s.subjectId === subjectId))
}

export function overallAttendance(sessions: AttendanceSession[]): AttendanceTotals {
  return attendanceTotals(sessions)
}

/**
 * Consecutive future classes needed to reach the target percentage.
 * (attended + n) / (conducted + n) >= target  =>  n >= (target*conducted - attended) / (1 - target)
 */
export function classesToReach(attended: number, conducted: number, target: number): number {
  const t = Math.min(Math.max(target, 0), 100) / 100
  if (t <= 0) return 0
  if (t >= 1) return attended === conducted ? 0 : Number.POSITIVE_INFINITY
  if (conducted === 0) return 0
  if (attended / conducted >= t) return 0
  return Math.ceil((t * conducted - attended) / (1 - t))
}

/**
 * Future absences allowed before the percentage falls below target.
 * attended / (conducted + n) >= target  =>  n <= attended/target - conducted
 */
export function allowedAbsences(attended: number, conducted: number, target: number): number {
  const t = Math.min(Math.max(target, 0), 100) / 100
  if (t <= 0) return Number.POSITIVE_INFINITY
  if (conducted === 0) return 0
  return Math.max(0, Math.floor(attended / t - conducted))
}

export type AttendanceTone = 'empty' | 'safe' | 'warning' | 'critical'

export function attendanceTone(pctValue: number, target: number, conducted: number): AttendanceTone {
  if (!conducted) return 'empty'
  if (pctValue >= target) return 'safe'
  if (pctValue >= target - 10) return 'warning'
  return 'critical'
}

export function priorityRank(priority: string): number {
  return { Critical: 0, High: 1, Medium: 2, Low: 3 }[priority] ?? 4
}

export const isOpenTask = (status: string) => status === 'Not Started' || status === 'In Progress'
export const isDoneTask = (status: string) => status === 'Completed' || status === 'Submitted'
