import Dexie, { type Table } from 'dexie'
import type {
  Achievement,
  AppNotification,
  AppSettings,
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
  RevisionCycleRecord,
  RevisionResource,
  RevisionSession,
  RevisionTask,
  RevisionTopic,
  StoredFile,
  Subject,
  SubjectModule,
  TimetableSession,
} from './types'

export interface KV {
  key: string
  value: unknown
}

/**
 * Local-first storage. Academic records live in IndexedDB (Dexie).
 * Small preferences and onboarding state live in localStorage.
 */
export class CampusDB extends Dexie {
  subjects!: Table<Subject, string>
  modules!: Table<SubjectModule, string>
  attendance!: Table<AttendanceSession, string>
  tasks!: Table<AssignmentTask, string>
  events!: Table<EventItem, string>
  exams!: Table<Exam, string>
  lrs!: Table<LearningRecord, string>
  projects!: Table<Project, string>
  milestones!: Table<Milestone, string>
  timetable!: Table<TimetableSession, string>
  labs!: Table<LabExperiment, string>
  achievements!: Table<Achievement, string>
  documents!: Table<DocumentMeta, string>
  logs!: Table<DailyLog, string>
  notifications!: Table<AppNotification, string>
  revisionTopics!: Table<RevisionTopic, string>
  revisionResources!: Table<RevisionResource, string>
  revisionTasks!: Table<RevisionTask, string>
  revisionSessions!: Table<RevisionSession, string>
  revisionCycles!: Table<RevisionCycleRecord, string>
  files!: Table<StoredFile, string>
  kv!: Table<KV, string>

  constructor() {
    super('campus-os')
    this.version(1).stores({
      subjects: 'id, name, code, semester',
      modules: 'id, subjectId, order',
      attendance: 'id, subjectId, date, status',
      tasks: 'id, subjectId, status, priority, deadline, category',
      events: 'id, date, type',
      exams: 'id, subjectId, date, type',
      lrs: 'id, subjectId, status, date',
      projects: 'id, status, subjectId',
      milestones: 'id, projectId, dueDate',
      timetable: 'id, day, subjectId',
      labs: 'id, subjectId, number',
      achievements: 'id, category, date',
      documents: 'id, category, name',
      logs: 'id, date',
      notifications: 'id, key, date, read',
      files: 'id',
      kv: 'key',
    })
    // v2 — category backfill keeps old task rows valid after the task model changed.
    this.version(2)
      .stores({ tasks: 'id, subjectId, status, priority, deadline, category' })
      .upgrade(async (tx) => {
        await tx
          .table('tasks')
          .toCollection()
          .modify((row: Partial<AssignmentTask>) => {
            if (!row.category) row.category = 'Assignment'
            if (!Array.isArray(row.links)) row.links = []
          })
      })
    // v3 — REVISION//HUB tables. Existing records are untouched.
    this.version(3).stores({
      revisionTopics: 'id, moduleId, order',
      revisionResources: 'id, moduleId, category',
      revisionTasks: 'id, subjectId, moduleId, date, status',
      revisionSessions: 'id, subjectId, moduleId, date, completed',
      revisionCycles: 'id, moduleId, cycle',
    })
  }
}

export const db = new CampusDB()

export const DEFAULT_SETTINGS: AppSettings = {
  name: '',
  avatar: '',
  college: '',
  department: '',
  degree: '',
  branch: '',
  academicYear: '',
  semester: '',
  attendanceTarget: 75,
  revisionTarget: 3,
  theme: 'dark',
  widgets: {
    stats: true,
    priorities: true,
    timetable: true,
    deadlines: true,
    exams: true,
    subjects: true,
    projects: true,
    events: true,
    recent: true,
    revision: true,
  },
  notify: { deadlines: true, exams: true, events: true, attendance: true, lr: true, milestones: true },
  browserNotifications: false,
  onboarded: false,
}

const SETTINGS_KEY = 'campus-os:settings'
const ONBOARDED_KEY = 'campus-os:onboarded'

export function readLocalSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS, onboarded: localStorage.getItem(ONBOARDED_KEY) === '1' }
    const parsed = JSON.parse(raw) as Partial<AppSettings>
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      widgets: { ...DEFAULT_SETTINGS.widgets, ...(parsed.widgets ?? {}) },
      notify: { ...DEFAULT_SETTINGS.notify, ...(parsed.notify ?? {}) },
      onboarded: localStorage.getItem(ONBOARDED_KEY) === '1' || parsed.onboarded === true,
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function writeLocalSettings(settings: AppSettings) {
  try {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ ...settings, onboarded: undefined }),
    )
    localStorage.setItem(ONBOARDED_KEY, settings.onboarded ? '1' : '0')
  } catch {
    /* storage can be full or blocked; the app keeps working in memory */
  }
}
