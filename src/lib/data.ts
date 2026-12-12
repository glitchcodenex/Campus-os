import type {
  Achievement,
  AppNotification,
  AssignmentTask,
  AttendanceSession,
  DailyLog,
  DocumentMeta,
  EventItem,
  Exam,
  LabExperiment,
  LearningRecord,
  Milestone,
  Project,
  Subject,
  SubjectModule,
  TimetableSession,
} from './types'

export interface DataMap {
  subjects: Subject
  modules: SubjectModule
  attendance: AttendanceSession
  tasks: AssignmentTask
  events: EventItem
  exams: Exam
  lrs: LearningRecord
  projects: Project
  milestones: Milestone
  timetable: TimetableSession
  labs: LabExperiment
  achievements: Achievement
  documents: DocumentMeta
  logs: DailyLog
  notifications: AppNotification
}

export type DataState = { [K in keyof DataMap]: DataMap[K][] }
export type TableKey = keyof DataMap

export const TABLES: TableKey[] = [
  'subjects',
  'modules',
  'attendance',
  'tasks',
  'events',
  'exams',
  'lrs',
  'projects',
  'milestones',
  'timetable',
  'labs',
  'achievements',
  'documents',
  'logs',
  'notifications',
]

export const EMPTY_DATA: DataState = {
  subjects: [],
  modules: [],
  attendance: [],
  tasks: [],
  events: [],
  exams: [],
  lrs: [],
  projects: [],
  milestones: [],
  timetable: [],
  labs: [],
  achievements: [],
  documents: [],
  logs: [],
  notifications: [],
}
