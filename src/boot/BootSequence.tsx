import { useEffect, useRef, useState } from 'react'
import { cx } from '../components/ui'
import { markBooted } from './session'

/**
 * Cinematic boot sequence. It sits above the app while the local records load,
 * then fades away. It never hides a real problem: the last line only says
 * SYSTEM READY when the store is genuinely ready.
 */

const LINES = [
  'INITIALIZING CAMPUS//OS',
  'Loading academic workspace',
  'Preparing dashboard',
  'Synchronizing local records',
  'Checking upcoming deadlines',
]

const LINE_START = 1500
const LINE_STEP = 340
const READY_HOLD = 700
const LEAVE_MS = 450

export function BootSequence({
  ready,
  error,
  onDone,
}: {
  ready: boolean
  error: string | null
  onDone: () => void
}) {
  const reduced =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

  const [shown, setShown] = useState(reduced ? LINES.length : 0)
  const [readyShown, setReadyShown] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [slow, setSlow] = useState(false)
  const finished = useRef(false)

  const finish = () => {
    if (finished.current) return
    finished.current = true
    markBooted()
    onDone()
  }

  // Steps of the sequence.
  useEffect(() => {
    if (reduced) return
    const timers: number[] = []
    LINES.forEach((_, index) => {
      timers.push(
        window.setTimeout(() => setShown(index + 1), LINE_START + index * LINE_STEP),
      )
    })
    timers.push(window.setTimeout(() => setSlow(true), 9000))
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [reduced])

  useEffect(() => {
    if (reduced) setShown(LINES.length)
  }, [reduced])

  // SYSTEM READY only when the workspace really is ready.
  useEffect(() => {
    if (!ready || readyShown) return
    if (!reduced && shown < LINES.length) return
    const hold = reduced ? 350 : READY_HOLD
    const timer = window.setTimeout(() => setReadyShown(true), hold)
    return () => window.clearTimeout(timer)
  }, [ready, readyShown, shown, reduced])

  useEffect(() => {
    if (!readyShown) return
    const timer = window.setTimeout(() => setLeaving(true), reduced ? 250 : 600)
    return () => window.clearTimeout(timer)
  }, [readyShown, reduced])

  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(finish, reduced ? 60 : LEAVE_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, reduced])

  // Escape skips, and the page must not scroll behind the overlay.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish()
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const progress = readyShown ? 100 : Math.round((shown / LINES.length) * 100)

  return (
    <div
      className={cx(
        'fixed inset-0 z-[100] flex flex-col overflow-hidden bg-[#090A0F] text-[#EDEDF2]',
        leaving && (reduced ? 'boot-fade-out' : 'boot-leave'),
      )}
      role="dialog"
      aria-modal="true"
      aria-label="CAMPUS//OS is starting"
    >
      {/* Ambient light and grid */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 45% at 50% -5%, rgb(214 168 79 / 0.16), transparent 70%), radial-gradient(ellipse 55% 40% at 50% 105%, rgb(214 168 79 / 0.07), transparent 70%)',
        }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.5]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgb(214 168 79 / 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgb(214 168 79 / 0.05) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse 75% 65% at 50% 45%, #000 10%, transparent 85%)',
        }}
        aria-hidden
      />

      {/* Top bar */}
      <div className="relative flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <span className="font-mono text-[10px] tracking-[0.28em] text-[#A1A1AA]">
          CAMPUS//OS <span className="text-[#D6A84F]">V1.0</span>
        </span>
        <button
          type="button"
          onClick={finish}
          className="rounded-md border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] tracking-[0.18em] text-[#A1A1AA] transition-colors hover:border-[#D6A84F]/40 hover:text-[#EDEDF2] focus-visible:outline-[#D6A84F]"
        >
          SKIP INTRO
        </button>
      </div>

      {/* Identity */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-6 pb-16 pt-10 text-center">
        <div className={cx('w-full max-w-2xl', !reduced && 'boot-rise')}>
          <p className="font-mono text-[10px] tracking-[0.34em] text-[#D6A84F]/80">
            ACADEMIC OPERATING SYSTEM
          </p>

          <div className="relative mt-5 inline-block overflow-hidden">
            <h1 className="text-[clamp(2.4rem,9vw,4.75rem)] leading-[0.98] font-semibold tracking-[-0.035em]">
              CAMPUS<span className="text-[#D6A84F]">//</span>OS
            </h1>
            {!reduced && (
              <span
                className="boot-sweep pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-[#D6A84F]/45 to-transparent"
                aria-hidden
              />
            )}
          </div>

          <div className="mx-auto mt-6 h-px w-40 bg-gradient-to-r from-transparent via-[#D6A84F]/60 to-transparent" />

          <p className="mt-6 font-mono text-[11px] tracking-[0.3em] text-[#A1A1AA] sm:text-xs">
            YOUR PERSONAL ACADEMIC COMMAND CENTRE
          </p>
          <p className="mt-3 text-sm text-[#8b8b95]">
            Everything academic. One system.
          </p>
        </div>

        {/* Boot log */}
        <div className="mt-10 w-full max-w-md text-left">
          <ul className="space-y-1.5" aria-live="polite">
            {LINES.slice(0, shown).map((line, index) => (
              <li
                key={line}
                className={cx(
                  'flex items-baseline gap-2.5 font-mono text-[11px] tracking-[0.06em]',
                  index === LINES.length - 1 && !readyShown ? 'text-[#EDEDF2]' : 'text-[#A1A1AA]',
                  !reduced && 'boot-line',
                )}
              >
                <span className="text-[#D6A84F]/70">›</span>
                <span className="flex-1">{line}</span>
                <span className="text-[#D6A84F]/50">OK</span>
              </li>
            ))}
            {readyShown && (
              <li
                className={cx(
                  'flex items-baseline gap-2.5 pt-1 font-mono text-[11px] tracking-[0.14em] text-[#D6A84F]',
                  !reduced && 'boot-line',
                )}
              >
                <span aria-hidden>›</span>
                <span className="flex-1">SYSTEM READY</span>
                <span className="h-1.5 w-1.5 rounded-full bg-[#D6A84F]" aria-hidden />
              </li>
            )}
            {!readyShown && error && (
              <li className="flex items-baseline gap-2.5 font-mono text-[11px] text-[#fb7185]">
                <span aria-hidden>›</span>
                <span>Local storage problem: {error}</span>
              </li>
            )}
            {!readyShown && !ready && !error && (shown >= LINES.length || slow) && (
              <li className="flex items-baseline gap-2.5 font-mono text-[11px] text-[#A1A1AA]">
                <span className="text-[#D6A84F]/70">›</span>
                <span>Waiting for local records…</span>
              </li>
            )}
          </ul>

          {/* Progress */}
          <div className="mt-5">
            <div className="h-px w-full bg-white/10">
              <div
                className="h-px bg-[#D6A84F] transition-[width] duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between font-mono text-[10px] tracking-[0.2em] text-[#6b6b74]">
              <span>{readyShown ? 'READY' : 'BOOTING'}</span>
              <span>{progress.toString().padStart(3, '0')}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="relative flex items-center justify-between px-5 pb-5 font-mono text-[10px] tracking-[0.2em] text-[#6b6b74] sm:px-8 sm:pb-7">
        <span>LOCAL WORKSPACE</span>
        <span className="hidden sm:block">NO ACCOUNT · NO NETWORK CALLS</span>
        <span>{new Date().getFullYear()}</span>
      </div>

      <p className="sr-only" role="status">
        {readyShown ? 'CAMPUS//OS is ready.' : 'CAMPUS//OS is starting.'}
      </p>
    </div>
  )
}
