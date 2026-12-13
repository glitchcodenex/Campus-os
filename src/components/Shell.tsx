import { useEffect, useState, type ReactElement } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Command,
  LayoutGrid,
  Menu,
  Moon,
  Search,
  Sun,
  WifiOff,
  X,
} from 'lucide-react'
import { MOBILE_NAV, NAV, navItem } from '../lib/nav'
import { useApp } from '../lib/store'
import { fmtDateLong, initials, today } from '../lib/utils'
import { cx, Badge, IconButton } from './ui'
import { Logo, LogoMark } from './Logo'
import { GlobalSearch } from './GlobalSearch'
import { NotificationBell } from './Notifications'
import { OverviewPage } from '../pages/Overview'
import { AttendancePage } from '../pages/Attendance'
import { TasksPage } from '../pages/Tasks'
import { CalendarPage } from '../pages/Calendar'
import { ExamsPage } from '../pages/Exams'
import { SubjectsPage } from '../pages/Subjects'
import { LearningPage } from '../pages/Learning'
import { ProjectsPage } from '../pages/Projects'
import { TimetablePage } from '../pages/Timetable'
import { LabsPage } from '../pages/Labs'
import { AnalyticsPage } from '../pages/Analytics'
import { AchievementsPage } from '../pages/Achievements'
import { DocumentsPage } from '../pages/Documents'
import { LogsPage } from '../pages/Logs'
import { SettingsPage } from '../pages/Settings'
import type { PageProps } from '../lib/router'

const PAGES: Record<string, (props: PageProps) => ReactElement> = {
  overview: OverviewPage,
  attendance: AttendancePage,
  tasks: TasksPage,
  calendar: CalendarPage,
  exams: ExamsPage,
  subjects: SubjectsPage,
  learning: LearningPage,
  projects: ProjectsPage,
  timetable: TimetablePage,
  labs: LabsPage,
  analytics: AnalyticsPage,
  achievements: AchievementsPage,
  documents: DocumentsPage,
  logs: LogsPage,
  settings: SettingsPage,
}

function NavLinks({
  route,
  navigate,
  collapsed,
  onPick,
}: {
  route: string
  navigate: (to: string) => void
  collapsed: boolean
  onPick?: () => void
}) {
  return (
    <ul className="flex flex-col gap-0.5">
      {NAV.map((item) => {
        const active = route === item.key || (item.key === 'overview' && route === '')
        return (
          <li key={item.key}>
            <button
              type="button"
              onClick={() => {
                navigate(item.key)
                onPick?.()
              }}
              title={collapsed ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={cx(
                'group relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors',
                active
                  ? 'bg-accent-soft font-medium text-fg'
                  : 'text-muted hover:bg-surface-2 hover:text-fg',
                collapsed && 'justify-center px-0',
              )}
            >
              {active && (
                <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-accent" />
              )}
              <item.icon size={16} className={cx('shrink-0', active ? 'text-accent' : 'text-faint group-hover:text-fg')} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function AppShell({
  route,
  param,
  navigate,
}: {
  route: string
  param?: string
  navigate: (to: string) => void
}) {
  const { settings, saveSettings, data } = useApp()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('campus-os:sidebar') === '1')
  const [drawer, setDrawer] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine)

  const Page = PAGES[route] ?? OverviewPage
  const current = navItem(route) ?? NAV[0]
  const unread = data.notifications.filter((n) => !n.read).length

  useEffect(() => {
    localStorage.setItem('campus-os:sidebar', collapsed ? '1' : '0')
  }, [collapsed])

  useEffect(() => {
    setDrawer(false)
  }, [route, param])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    const onOnline = () => setOffline(false)
    const onOffline = () => setOffline(true)
    document.addEventListener('keydown', onKey)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  return (
    <div className="min-h-dvh bg-bg text-fg">
      {/* Desktop sidebar */}
      <aside
        className={cx(
          'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[76px]' : 'w-[244px]',
        )}
      >
        <div className={cx('flex h-16 items-center border-b border-line', collapsed ? 'justify-center px-2' : 'px-4')}>
          {collapsed ? <LogoMark size={28} /> : <Logo />}
        </div>
        <nav className="scroll-thin flex-1 overflow-y-auto px-2.5 py-4" aria-label="Main navigation">
          {!collapsed && <p className="readout px-2 pb-2">Modules</p>}
          <NavLinks route={route} navigate={navigate} collapsed={collapsed} />
        </nav>
        <div className={cx('border-t border-line p-2.5', collapsed && 'px-1.5')}>
          <button
            type="button"
            onClick={() => navigate('settings')}
            className={cx(
              'flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-surface-2',
              collapsed && 'justify-center',
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-surface-2 text-[11px] font-semibold text-accent">
              {settings.avatar ? (
                <img src={settings.avatar} alt="" className="h-full w-full object-cover" />
              ) : settings.name ? (
                initials(settings.name)
              ) : (
                'Me'
              )}
            </span>
            {!collapsed && (
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium">{settings.name || 'Set up profile'}</span>
                <span className="block truncate text-[10px] text-faint">
                  {settings.semester ? `Semester ${settings.semester}` : 'Student profile'}
                </span>
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className={cx(
              'mt-1 flex w-full items-center gap-2 rounded-lg p-2 text-[11px] text-faint transition-colors hover:bg-surface-2 hover:text-fg',
              collapsed && 'justify-center',
            )}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={14} /> : <><ChevronLeft size={14} /> Collapse</>}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade bg-black/60" onClick={() => setDrawer(false)} />
          <div className="relative flex h-full w-[82%] max-w-[300px] animate-fade-up flex-col border-r border-line bg-surface">
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <Logo compact />
              <IconButton label="Close navigation" onClick={() => setDrawer(false)}>
                <X size={16} />
              </IconButton>
            </div>
            <nav className="scroll-thin flex-1 overflow-y-auto px-2.5 py-4" aria-label="Mobile navigation">
              <NavLinks route={route} navigate={navigate} collapsed={false} onPick={() => setDrawer(false)} />
            </nav>
            <div className="border-t border-line px-4 py-3">
              <p className="text-[10px] text-faint">
                {settings.college || 'CAMPUS//OS'} · {settings.semester ? `Semester ${settings.semester}` : 'Local-first'}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className={cx('transition-[padding] duration-200', collapsed ? 'lg:pl-[76px]' : 'lg:pl-[244px]')}>
        <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-3 sm:gap-3 sm:px-5">
            <IconButton label="Open navigation" className="lg:hidden" onClick={() => setDrawer(true)}>
              <Menu size={18} />
            </IconButton>
            <div className="hidden min-w-0 items-center gap-2 sm:flex">
              <span className="mono-label">{current.label}</span>
              {offline && (
                <Badge tone="warn">
                  <WifiOff size={11} /> Offline · data is local
                </Badge>
              )}
            </div>

            <div className="flex flex-1 items-center justify-end gap-1.5 sm:gap-2">
              <span className="hidden items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 font-mono text-[10px] tracking-[0.12em] text-faint xl:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-ok shadow-[0_0_6px_var(--color-ok)]" />
                {offline ? 'LOCAL ONLY' : 'SYS READY'}
              </span>
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-xs text-faint transition-colors hover:border-line-strong hover:text-muted sm:w-56 sm:justify-start"
                aria-label="Open global search"
              >
                <Search size={14} />
                <span className="hidden flex-1 text-left sm:block">Search everything…</span>
                <kbd className="hidden items-center gap-0.5 rounded border border-line bg-surface-2 px-1 py-0.5 font-mono text-[10px] sm:flex">
                  <Command size={9} />K
                </kbd>
              </button>
              <button
                type="button"
                onClick={() => saveSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg"
                aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
              >
                {settings.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              </button>
              <NotificationBell navigate={navigate} />
              <div className="mx-1 hidden h-6 w-px bg-line sm:block" />
              <span className="hidden font-mono text-[10px] tracking-[0.1em] text-faint lg:block">
                [{fmtDateLong(today())}]
              </span>
              <button
                type="button"
                onClick={() => navigate('settings')}
                aria-label="Open student profile"
                className="ml-1 flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-line bg-surface-2 text-[11px] font-semibold text-accent transition-colors hover:border-line-strong"
              >
                {settings.avatar ? (
                  <img src={settings.avatar} alt="" className="h-full w-full object-cover" />
                ) : settings.name ? (
                  initials(settings.name)
                ) : (
                  'Me'
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-3 pb-28 pt-5 sm:px-5 lg:pb-12">
          <div key={`${route}-${param ?? ''}`} className="animate-fade-up">
            <Page navigate={navigate} param={param} />
          </div>
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        aria-label="Mobile bottom navigation"
      >
        <ul className="mx-auto flex max-w-md items-stretch justify-between px-2 py-1.5">
          {MOBILE_NAV.map((key) => {
            const item = navItem(key)!
            const active = route === item.key
            return (
              <li key={key} className="flex-1">
                <button
                  type="button"
                  onClick={() => navigate(key)}
                  className={cx(
                    'flex w-full flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] transition-colors',
                    active ? 'text-accent' : 'text-faint',
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  <item.icon size={19} />
                  {item.short}
                </button>
              </li>
            )
          })}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              className="relative flex w-full flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] text-faint"
              aria-label="Open all modules"
            >
              <LayoutGrid size={19} />
              More
              {unread > 0 && (
                <span className="absolute right-4 top-0.5 h-1.5 w-1.5 rounded-full bg-accent" />
              )}
            </button>
          </li>
        </ul>
      </nav>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} navigate={navigate} />
    </div>
  )
}
