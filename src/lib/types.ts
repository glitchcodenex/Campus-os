export type ID = string

export interface Base {
  id: ID
  createdAt: number
  updatedAt: number
}

export type Priority = 'Low' | 'Medium' | 'High' | 'Critical'
export type TaskStatus = 'Not Started' | 'In Progress' | 'Completed' | 'Submitted'
export type TaskCategory = 'Assignment' | 'Homework' | 'Record' | 'Presentation' | 'Seminar' | 'Other'
export type AttendanceStatus = 'present' | 'absent' | 'cancelled'

export interface Subject extends Base {
  name: string
  code: string
  faculty: string
  facultyEmail?: string
  credits: number
  semester: string
  color: string
  target: number
  order?: number
  notes?: string
}

export interface SubjectModule extends Base {
  subjectId: ID
  title: string
  description?: string
  order: number
  completed: boolean
  /** Active revision cycle for this module. */
  cycle?: RevisionCycle
  /** Free-form revision notes for the module. */
  notes?: string
}

/** REVISION//HUB ------------------------------------------------------------ */
export type RevisionCycle = 'first' | 'second' | 'final'
export type RevisionResourceCategory = 'Question Bank' | 'Notes' | 'Previous Papers' | 'Other'
export type RevisionTaskStatus = 'Planned' | 'Completed'

export interface RevisionTopic extends Base {
  moduleId: ID
  text: string
  order: number
  /** Completion timestamp per revision cycle. Local time, in ms. */
  marks: Partial<Record<RevisionCycle, number>>
}

export interface RevisionResource extends Base {
  moduleId: ID
  title: string
  url: string
  description?: string
  category: RevisionResourceCategory
}

export interface RevisionTask extends Base {
  title: string
  subjectId?: ID
  moduleId?: ID
  topicIds: ID[]
  /** Local calendar date, YYYY-MM-DD. */
  date: string
  priority: Priority
  /** Optional planned minutes. */
  duration?: number
  status: RevisionTaskStatus
  notes?: string
  completedAt?: number
}

export interface RevisionSession extends Base {
  subjectId?: ID
  moduleId?: ID
  topicIds: ID[]
  cycle: RevisionCycle
  /** Local calendar date when the session was completed. */
  date: string
  startedAt: number
  endedAt?: number
  durationMin?: number
  notes?: string
  completed: boolean
  /** Set when the session came from completing a planner task. */
  taskId?: ID
}

/** Snapshot of a cycle before it was reset, so history is never lost. */
export interface RevisionCycleRecord extends Base {
  moduleId: ID
  cycle: RevisionCycle
  moduleTitle: string
  done: number
  total: number
  kind: 'reset' | 'completed'
}

export interface AttendanceSession extends Base {
  subjectId: ID
  date: string
  slot: string
  status: AttendanceStatus
  note?: string
}

export interface AssignmentTask extends Base {
  title: string
  description?: string
  subjectId?: ID
  faculty?: string
  assignedDate?: string
  deadline: string
  priority: Priority
  status: TaskStatus
  category: TaskCategory
  links: { label: string; url: string }[]
  projectId?: ID
  notes?: string
  completedAt?: number
}

export type EventType =
  | 'College Event'
  | 'Workshop'
  | 'Hackathon'
  | 'Competition'
  | 'Seminar'
  | 'Club Activity'
  | 'Assignment Deadline'
  | 'Examination'
  | 'Project Milestone'
  | 'Personal Reminder'

export interface EventItem extends Base {
  title: string
  description?: string
  date: string
  endDate?: string
  time?: string
  type: EventType
  location?: string
  subjectId?: ID
}

export type ExamType =
  | 'Mid-Semester'
  | 'End-Semester'
  | 'Practical'
  | 'Internal Assessment'
  | 'Surprise Test'
  | 'Other'

export interface ChecklistItem {
  id: ID
  text: string
  done: boolean
}

export interface Exam extends Base {
  title: string
  subjectId?: ID
  type: ExamType
  date: string
  time?: string
  venue?: string
  syllabus?: string
  questions: ChecklistItem[]
  revision: ChecklistItem[]
  prep: number
  result?: { marks: number; max: number; grade?: string }
}

export interface Topic {
  id: ID
  text: string
}

export interface LearningSections {
  concepts: Topic[]
  techniques: Topic[]
  projectWork: Topic[]
  tools: Topic[]
  application: Topic[]
  caseStudies: Topic[]
}

export type LRStatus = 'Draft' | 'Completed' | 'Submitted'

export interface LearningRecord extends Base {
  title: string
  subjectId?: ID
  moduleId?: ID
  date: string
  status: LRStatus
  template: string
  sections: LearningSections
  notes?: string
  submittedOn?: string
}

export type ProjectCategory =
  | 'Academic'
  | 'Subject'
  | 'Personal'
  | 'Group'
  | 'Hackathon'
  | 'Research'

export type ProjectStatus = 'Planning' | 'Active' | 'On Hold' | 'Completed'

export interface Project extends Base {
  name: string
  description?: string
  subjectId?: ID
  category: ProjectCategory
  tech: string[]
  team: string[]
  startDate?: string
  targetDate?: string
  progress: number
  status: ProjectStatus
  repo?: string
  demo?: string
  docs?: string
}

export interface Milestone extends Base {
  projectId: ID
  title: string
  dueDate?: string
  done: boolean
}

export type SessionKind = 'Class' | 'Lab' | 'Break'

export interface TimetableSession extends Base {
  subjectId?: ID
  title: string
  faculty?: string
  room?: string
  day: number
  start: string
  end: string
  kind: SessionKind
}

export interface LabExperiment extends Base {
  subjectId: ID
  number: string
  title: string
  date?: string
  recordDone: boolean
  vivaReady: boolean
  submitted: boolean
  observations?: string
  result?: string
  links: string[]
}

export type AchievementCategory =
  | 'Certificate'
  | 'Award'
  | 'Competition'
  | 'Workshop'
  | 'Hackathon'
  | 'Course'
  | 'Milestone'

export interface Achievement extends Base {
  title: string
  org: string
  date: string
  category: AchievementCategory
  description?: string
  link?: string
}

export type DocumentCategory =
  | 'Assignments'
  | 'Learning Records'
  | 'Lecture Notes'
  | 'Study Materials'
  | 'Certificates'
  | 'Project Documentation'
  | 'Examination Materials'
  | 'Other Documents'

export interface DocumentMeta extends Base {
  name: string
  category: DocumentCategory
  size: number
  mime: string
  subjectId?: ID
  notes?: string
  link?: string
  fileId?: ID
}

export interface DailyLog extends Base {
  date: string
  classes: string
  topics: string
  assigned: string
  completed: string
  announcements: string
  discussions: string
  remember: string
  tomorrow: string
}

export type NotificationType = 'deadline' | 'overdue' | 'exam' | 'event' | 'milestone' | 'attendance' | 'lr'

export interface AppNotification extends Base {
  key: string
  title: string
  body: string
  date: string
  type: NotificationType
  route: string
  read: boolean
}

export interface DashboardWidgets {
  stats: boolean
  priorities: boolean
  timetable: boolean
  deadlines: boolean
  exams: boolean
  subjects: boolean
  projects: boolean
  events: boolean
  recent: boolean
  revision: boolean
}

export interface NotifyPrefs {
  deadlines: boolean
  exams: boolean
  events: boolean
  attendance: boolean
  lr: boolean
  milestones: boolean
}

export interface AppSettings {
  name: string
  /** Small square profile photo, stored as a data URL. */
  avatar?: string
  college: string
  department: string
  degree: string
  branch: string
  academicYear: string
  semester: string
  attendanceTarget: number
  /** Topics to revise per day. Drives today's revision progress. */
  revisionTarget: number
  theme: 'dark' | 'light'
  widgets: DashboardWidgets
  notify: NotifyPrefs
  browserNotifications: boolean
  onboarded: boolean
}

export interface StoredFile {
  id: ID
  name: string
  type: string
  size: number
  blob: Blob
  createdAt: number
}
