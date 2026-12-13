import {
  BookOpen,
  BookOpenCheck,
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  FileText,
  FlaskConical,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LibraryBig,
  NotebookPen,
  Settings,
  Table2,
  Trophy,
} from 'lucide-react'
import type { IconType } from '../components/ui'

export interface NavItem {
  key: string
  label: string
  icon: IconType
  short: string
}

export const NAV: NavItem[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard, short: 'Home' },
  { key: 'revision', label: 'Revision Hub', icon: LibraryBig, short: 'Revise' },
  { key: 'attendance', label: 'Attendance', icon: CalendarCheck, short: 'Attend' },
  { key: 'tasks', label: 'Tasks & Assignments', icon: ClipboardList, short: 'Tasks' },
  { key: 'calendar', label: 'Calendar & Events', icon: CalendarDays, short: 'Calendar' },
  { key: 'exams', label: 'Examinations', icon: GraduationCap, short: 'Exams' },
  { key: 'subjects', label: 'Subjects', icon: BookOpen, short: 'Subjects' },
  { key: 'learning', label: 'Learning Records', icon: BookOpenCheck, short: 'LRs' },
  { key: 'projects', label: 'Projects', icon: FolderKanban, short: 'Projects' },
  { key: 'timetable', label: 'Timetable', icon: Table2, short: 'Timetable' },
  { key: 'labs', label: 'Lab & Practicals', icon: FlaskConical, short: 'Labs' },
  { key: 'analytics', label: 'Academic Analytics', icon: ChartColumn, short: 'Analytics' },
  { key: 'achievements', label: 'Achievement Vault', icon: Trophy, short: 'Awards' },
  { key: 'documents', label: 'Document Vault', icon: FileText, short: 'Docs' },
  { key: 'logs', label: 'Daily College Log', icon: NotebookPen, short: 'Log' },
  { key: 'settings', label: 'Settings', icon: Settings, short: 'Settings' },
]

export const MOBILE_NAV = ['overview', 'attendance', 'tasks', 'calendar']

export const navItem = (key: string) => NAV.find((item) => item.key === key)
