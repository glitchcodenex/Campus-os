import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  Check,
  ClipboardList,
  Database,
  Download,
  FileText,
  FlaskConical,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  Lock,
  NotebookPen,
  Settings,
  ShieldCheck,
  Sparkles,
  Table2,
  Trophy,
  WifiOff,
  Zap,
} from 'lucide-react'
import LetterGlitch from '../components/LetterGlitch/LetterGlitch'
import { Logo, LogoMark } from '../components/Logo'
import { Button, cx, type IconType } from '../components/ui'
import { useApp } from '../lib/store'
import { dateOfPreview } from '../lib/utils'

const FEATURES: { icon: IconType; title: string; body: string }[] = [
  {
    icon: CalendarCheck,
    title: 'Attendance that tells the truth',
    body: 'Log each class, see subject-wise percentages and know exactly how many classes you can still miss.',
  },
  {
    icon: ClipboardList,
    title: 'Deadlines under command',
    body: 'Assignments live on a board, a list and a calendar. Overdue work is loud; finished work is quiet.',
  },
  {
    icon: BookOpenCheck,
    title: 'Learning records, done right',
    body: 'The six-section LR template is built in. Draft it, complete it, export it as a printable record.',
  },
  {
    icon: ChartColumn,
    title: 'Progress you can prove',
    body: 'Every chart is calculated from your own entries. No sample grades, no invented performance.',
  },
]

const MODULES: { icon: IconType; name: string; body: string }[] = [
  { icon: LayoutDashboard, name: 'Overview', body: 'One dashboard for today’s classes, priorities and warnings.' },
  { icon: CalendarCheck, name: 'Attendance', body: 'Subject-wise sessions, monthly calendar, target planning.' },
  { icon: ClipboardList, name: 'Tasks & Assignments', body: 'Kanban, list and calendar views with deadline countdowns.' },
  { icon: CalendarDays, name: 'Calendar & Events', body: 'College events, workshops, deadlines and personal reminders.' },
  { icon: GraduationCap, name: 'Examinations', body: 'Exam timeline, syllabus, revision checklists and results.' },
  { icon: BookOpen, name: 'Subjects', body: 'A workspace per subject: modules, faculty, credits, materials.' },
  { icon: BookOpenCheck, name: 'Learning Records', body: 'Six-section LR template with drafts and PDF export.' },
  { icon: FolderKanban, name: 'Projects', body: 'Team, tech stack, milestones, repo links and progress.' },
  { icon: Table2, name: 'Timetable', body: 'Weekly sessions, labs and breaks, plus next class.' },
  { icon: FlaskConical, name: 'Lab & Practicals', body: 'Experiments, records, viva prep and submission status.' },
  { icon: ChartColumn, name: 'Academic Analytics', body: 'Attendance, completion, module and exam trends.' },
  { icon: Trophy, name: 'Achievement Vault', body: 'Certificates, awards, hackathons and milestones.' },
  { icon: FileText, name: 'Document Vault', body: 'Files stored in your browser with category filters.' },
  { icon: NotebookPen, name: 'Daily College Log', body: 'What was taught, assigned and learned, day by day.' },
  { icon: Settings, name: 'Settings', body: 'Profile, theme, targets, backups and intro replay.' },
]

const STATS = [
  { label: 'Attendance', value: '88%' },
  { label: 'Open tasks', value: '04' },
  { label: 'Next exam', value: '6d' },
]

const PREVIEW_TASKS = [
  { title: 'DBMS record – Normalization', due: 'Today', tone: 'warn' },
  { title: 'OS lab viva preparation', due: '2 days', tone: 'accent' },
  { title: 'Mini project milestone 2', due: '5 days', tone: 'neutral' },
]

const PREVIEW_BARS = [82, 91, 74, 96, 68, 88]

/** Put your photo at public/creator.jpg. Until then the card shows your initials. */
const CREATOR = {
  name: 'glitchcodenex',
  role: 'Creator & Developer',
  photo: './creator.jpg',
  note: 'Designed and built as a personal academic command centre.',
}

/** Easter egg: tap the creator photo five times to open the secret image. */
const SECRET = {
  image: './secret.png',
  title: 'You found the hidden room.',
  note: 'Five taps on the creator photo. Nobody asked. You looked anyway.',
}
const SECRET_TAPS = 5
const TAP_RESET_MS = 900

export function Landing({ onEnter, enterLabel }: { onEnter: () => void; enterLabel: string }) {
  const { settings } = useApp()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const explore = () => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header
        className={cx(
          'sticky top-0 z-40 border-b transition-colors',
          scrolled ? 'border-line bg-bg/85 backdrop-blur-md' : 'border-transparent',
        )}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-6 text-xs text-muted md:flex" aria-label="Introduction sections">
            <a href="#features" className="transition-colors hover:text-fg">
              Features
            </a>
            <a href="#modules" className="transition-colors hover:text-fg">
              Modules
            </a>
            <a href="#offline" className="transition-colors hover:text-fg">
              Offline & privacy
            </a>
          </nav>
          <div className="flex items-center gap-2">
            {settings.avatar && (
              <img
                src={settings.avatar}
                alt={settings.name ? `${settings.name} profile photo` : 'Profile photo'}
                className="h-8 w-8 rounded-full border border-line object-cover"
              />
            )}
            <Button variant="primary" size="sm" icon={ArrowRight} className="flex-row-reverse" onClick={onEnter}>
              Enter
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden px-4 pb-14 pt-10 sm:px-6 sm:pt-16">
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <LetterGlitch
              lightMode={false}
              glitchColors={['#D6A34D', '#F1F0E9']}
              fontSize={14}
              spacing={1}
              density={0.62}
              baseOpacity={0.13}
              glitchAmount={0.4}
              speed={0.9}
              flow={0.45}
              cursorRadius={170}
              clickEffect="tear"
              edgeFade={0.4}
            />
          </div>
          <div className="grid-bg pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-60" aria-hidden />
          <div
            className="pointer-events-none absolute left-1/2 top-[-12rem] h-[26rem] w-[46rem] -translate-x-1/2 rounded-full opacity-40 blur-3xl"
            style={{ background: 'radial-gradient(circle, var(--color-accent-soft), transparent 70%)' }}
            aria-hidden
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 px-3 py-1 font-mono text-[10px] tracking-[0.16em] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-ok" />
                PERSONAL ACADEMIC COMMAND CENTRE
              </span>
              <h1 className="mt-5 text-[2.6rem] leading-[1.04] font-semibold tracking-[-0.03em] text-balance sm:text-6xl">
                Take Control of
                <br />
                <span className="text-gradient">Your College Life.</span>
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                CAMPUS//OS is the single place for your attendance, assignments, deadlines,
                examinations, projects, learning records and academic progress. Built to run on your
                device, with your data.
              </p>
              <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <Button variant="primary" icon={ArrowRight} className="h-11 flex-row-reverse px-5" onClick={onEnter}>
                  {enterLabel}
                </Button>
                <Button variant="secondary" icon={Sparkles} className="h-11 px-5" onClick={explore}>
                  Explore features
                </Button>
              </div>
              <ul className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-faint">
                {['No login required', 'Works offline', 'Free and local-first'].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check size={12} className="text-ok" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <DashboardPreview />
          </div>
        </section>

        {/* Feature highlights */}
        <section id="features" className="scroll-mt-20 border-t border-line px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <p className="mono-label">Why it is different</p>
            <h2 className="mt-2 max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">
              A command centre, not another checklist.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
              Everything is connected. A subject owns its modules, attendance, assignments, exams and
              learning records. Update one record and the dashboard, analytics and notifications follow.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature, i) => (
                <div
                  key={feature.title}
                  className="animate-fade-up rounded-2xl border border-line bg-surface-2 p-5"
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  <span className="inline-flex rounded-xl border border-line bg-surface-2 p-2.5 text-accent">
                    <feature.icon size={18} />
                  </span>
                  <h3 className="mt-4 text-sm font-semibold">{feature.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted">{feature.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Modules */}
        <section id="modules" className="scroll-mt-20 border-t border-line px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mono-label">Fifteen connected modules</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                  Everything Your Academic Life Needs
                </h2>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-muted">
                From the first lecture of the semester to the final result, each module shares the same
                subject list, dates and records.
              </p>
            </div>
            <div className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
              {MODULES.map((module) => (
                <div key={module.name} className="group bg-surface-2 p-4 transition-colors hover:bg-surface-2">
                  <div className="flex items-center gap-2.5">
                    <module.icon size={15} className="text-accent" />
                    <h3 className="text-sm font-medium">{module.name}</h3>
                  </div>
                  <p className="mt-1.5 pl-[26px] text-xs leading-relaxed text-muted">{module.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Offline / ownership */}
        <section id="offline" className="scroll-mt-20 border-t border-line px-4 py-16 sm:px-6">
          <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="mono-label">Your records, your device</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                Offline by design. Private by default.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Academic records stay in your browser’s IndexedDB storage. Plain preferences stay in
                localStorage. Nothing is uploaded, and no account is needed.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Install CAMPUS//OS as an app and open it without a connection. Export a JSON backup
                whenever you want, and restore it on another device.
              </p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  icon: WifiOff,
                  title: 'Offline ready',
                  body: 'A service worker caches the app shell, so the interface loads without a network.',
                },
                {
                  icon: ShieldCheck,
                  title: 'No account',
                  body: 'No sign-up, no tracking scripts, no external service holds your academic record.',
                },
                {
                  icon: Database,
                  title: 'Portable data',
                  body: 'Export every record and file as JSON, then import it back with duplicate handling.',
                },
              ].map((item) => (
                <li key={item.title} className="rounded-2xl border border-line bg-surface-2 p-4">
                  <item.icon size={17} className="text-accent" />
                  <h3 className="mt-3 text-sm font-medium">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{item.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* CTA */}
        <section className="px-4 pb-16 sm:px-6">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl border border-line bg-surface-2">
            <div className="relative flex flex-col items-start gap-6 p-8 sm:p-12">
              <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" aria-hidden />
              <div className="relative">
                                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-muted">
                  <Zap size={11} className="text-accent" /> BUILT FOR ACADEMIC PRECISION
                </span>
                <h2 className="mt-4 max-w-xl text-2xl font-semibold leading-tight tracking-tight text-balance sm:text-4xl">
                  Don’t just attend college. Manage your entire academic journey.
                </h2>
                <p className="mt-3 max-w-lg text-sm text-muted">
                  Start with your subjects and timetable. The dashboard fills itself from there.
                </p>
              </div>
              <div className="relative flex flex-col gap-2.5 sm:flex-row">
                <Button variant="primary" icon={ArrowRight} className="h-11 flex-row-reverse px-5" onClick={onEnter}>
                  {enterLabel}
                </Button>
                <Button variant="secondary" icon={Download} className="h-11 px-5" onClick={explore}>
                  Explore features
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-6">
          <CreatorCard />
          <div className="flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <LogoMark size={22} />
              <div>
                <p className="text-xs font-medium">CAMPUS//OS</p>
                <p className="text-[10px] text-faint">Built for Academic Precision · OBSIDIAN × AMBER</p>
              </div>
            </div>
            <p className="flex items-center gap-1.5 text-[10px] text-faint">
              <Lock size={11} /> Data stays in this browser · Export anytime
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}

function CreatorCard() {
  const [noPhoto, setNoPhoto] = useState(false)
  const [taps, setTaps] = useState(0)
  const [secret, setSecret] = useState(false)
  const resetTimer = useRef<number | null>(null)
  const initials = CREATOR.name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

  useEffect(() => () => {
    if (resetTimer.current) window.clearTimeout(resetTimer.current)
  }, [])

  useEffect(() => {
    if (!secret) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSecret(false)
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [secret])

  const tapPhoto = () => {
    if (resetTimer.current) window.clearTimeout(resetTimer.current)
    const next = taps + 1
    if (next >= SECRET_TAPS) {
      setTaps(0)
      setSecret(true)
      return
    }
    setTaps(next)
    resetTimer.current = window.setTimeout(() => setTaps(0), TAP_RESET_MS)
  }

  return (
    <>
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface-2 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={tapPhoto}
          aria-label={`${CREATOR.name} photo`}
          className="relative h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-full border border-accent/40 bg-raised transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {noPhoto ? (
            <span
              className="flex h-full w-full items-center justify-center font-mono text-sm tracking-[0.1em] text-accent"
              aria-hidden
            >
              {initials}
            </span>
          ) : (
            <img
              src={CREATOR.photo}
              alt={`${CREATOR.name}, ${CREATOR.role}`}
              width={128}
              height={128}
              loading="lazy"
              decoding="async"
              onError={() => setNoPhoto(true)}
              className="h-full w-full object-cover"
            />
          )}
        </button>
        <div className="min-w-0">
          <p className="mono-label">Creator</p>
          <p className="mt-1 text-sm font-semibold">{CREATOR.name}</p>
          <p className="text-[11px] text-muted">{CREATOR.role}</p>
        </div>
      </div>
      <p className="max-w-sm text-[11px] leading-relaxed text-faint sm:text-right">{CREATOR.note}</p>
    </div>
    {secret && <SecretReveal onClose={() => setSecret(false)} />}
    </>
  )
}

function SecretReveal({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Secret unlocked"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Close secret"
        onClick={onClose}
        className="absolute inset-0 cursor-pointer bg-bg/85 backdrop-blur-md"
      />
      <div className="animate-fade-up relative w-full max-w-sm overflow-hidden rounded-2xl border border-accent/40 bg-surface-2 shadow-2xl">
        <img
          src={SECRET.image}
          alt="Hidden amber sigil"
          width={512}
          height={512}
          className="aspect-square w-full object-cover"
        />
        <div className="space-y-2 p-4">
          <p className="mono-label text-accent">Secret unlocked</p>
          <p className="text-sm font-semibold">{SECRET.title}</p>
          <p className="text-[11px] leading-relaxed text-muted">{SECRET.note}</p>
          <button
            type="button"
            onClick={onClose}
            className="mt-1 cursor-pointer rounded-lg border border-line bg-raised px-3 py-1.5 text-xs font-medium text-fg transition-colors hover:border-accent/40 hover:text-accent"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

function DashboardPreview() {
  return (
    <div className="relative">
      <div className="pointer-events-none absolute -inset-4 rounded-3xl bg-accent-soft opacity-40 blur-2xl" aria-hidden />
      <div className="relative overflow-hidden rounded-2xl border border-line bg-surface-2 shadow-2xl">
        <div className="flex items-center gap-2 border-b border-line px-3 py-2">
          <span className="flex gap-1">
            <span className="h-2 w-2 rounded-full bg-line-strong" />
            <span className="h-2 w-2 rounded-full bg-line-strong" />
            <span className="h-2 w-2 rounded-full bg-line-strong" />
          </span>
          <span className="mx-auto rounded-md border border-line bg-surface-2 px-2 py-0.5 font-mono text-[9px] text-faint">
            campus-os / overview
          </span>
          <span className="font-mono text-[9px] text-faint">PREVIEW</span>
        </div>
        <div className="flex">
          <div className="hidden w-11 shrink-0 flex-col items-center gap-3 border-r border-line py-4 sm:flex">
            {[LayoutDashboard, CalendarCheck, ClipboardList, CalendarDays, BookOpen].map((Icon, i) => (
              <span
                key={i}
                className={cx(
                  'flex h-6 w-6 items-center justify-center rounded-md',
                  i === 0 ? 'bg-accent-soft text-accent' : 'text-faint',
                )}
              >
                <Icon size={12} />
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1 space-y-3 p-3.5">
            <div className="flex items-end justify-between">
              <div>
                <p className="font-mono text-[8px] tracking-[0.16em] text-faint">MONDAY · SEMESTER 5</p>
                <p className="mt-0.5 text-sm font-semibold">Good morning, Student</p>
              </div>
              <span className="rounded-full border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[8px] text-faint">
                {dateOfPreview()}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {STATS.map((stat) => (
                <div key={stat.label} className="rounded-lg border border-line bg-surface-2 px-2 py-1.5">
                  <p className="font-mono text-[7px] tracking-[0.12em] text-faint uppercase">{stat.label}</p>
                  <p className="text-sm font-semibold tabular-nums">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-2 sm:grid-cols-[1.1fr_1fr]">
              <div className="rounded-lg border border-line bg-surface-2 p-2.5">
                <p className="font-mono text-[7px] tracking-[0.12em] text-faint uppercase">Subject attendance</p>
                <div className="mt-2 flex h-16 items-end gap-1.5">
                  {PREVIEW_BARS.map((height, i) => (
                    <span
                      key={i}
                      className={cx('flex-1 rounded-sm', i === 4 ? 'bg-warn' : 'bg-accent/70')}
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>
              </div>
              <div className="rounded-lg border border-line bg-surface-2 p-2.5">
                <p className="font-mono text-[7px] tracking-[0.12em] text-faint uppercase">Next deadlines</p>
                <ul className="mt-1.5 space-y-1.5">
                  {PREVIEW_TASKS.map((task) => (
                    <li key={task.title} className="flex items-center justify-between gap-2">
                      <span className="truncate text-[9px]">{task.title}</span>
                      <span
                        className={cx(
                          'shrink-0 rounded px-1 py-0.5 font-mono text-[7px]',
                          task.tone === 'warn'
                            ? 'bg-warn/15 text-warn'
                            : task.tone === 'accent'
                              ? 'bg-accent-soft text-accent'
                              : 'bg-surface-2 text-faint',
                        )}
                      >
                        {task.due}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-2">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-accent-soft text-[8px] font-semibold text-accent">
                10
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[9px] font-medium">Database Management Systems</p>
                <p className="text-[7px] text-faint">Room CS-204 · 10:00 – 11:00 · Prof. Faculty</p>
              </div>
              <span className="font-mono text-[7px] text-ok">NEXT</span>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-[10px] text-faint">Illustrative preview · your dashboard shows only your records</p>
    </div>
  )
}
