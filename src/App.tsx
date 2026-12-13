import { useEffect, useState } from 'react'
import { BootSequence } from './boot/BootSequence'
import {
  REPLAY_BOOT_EVENT,
  bootedThisSession,
  enteredThisSession,
  markEntered,
} from './boot/session'
import { AppShell } from './components/Shell'
import { LogoMark } from './components/Logo'
import { useRoute } from './lib/router'
import { useApp } from './lib/store'
import { Landing } from './landing/Landing'

export function App() {
  const { ready, saveSettings, error } = useApp()
  const { route, param, navigate } = useRoute()
  // The boot plays once per browser session. Settings can ask for it again.
  const [booting, setBooting] = useState(() => !bootedThisSession())
  // The information screen follows the boot, also once per session.
  const [entered, setEntered] = useState(() => enteredThisSession())
  // A direct link such as #/settings skips both and opens that page.
  const [deepLink] = useState(() => {
    const first = window.location.hash.replace(/^#\/?/, '').split('/')[0]
    return Boolean(first) && first !== 'overview'
  })

  // CAMPUS//OS is dark only: OBSIDIAN × AMBER.
  useEffect(() => {
    document.documentElement.dataset.theme = 'dark'
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', '#0B0D0F')
  }, [])

  useEffect(() => {
    const replay = () => setBooting(true)
    window.addEventListener(REPLAY_BOOT_EVENT, replay)
    return () => window.removeEventListener(REPLAY_BOOT_EVENT, replay)
  }, [])

  const enterDashboard = () => {
    markEntered()
    setEntered(true)
    saveSettings({ onboarded: true })
    navigate('overview')
  }

  const enterLabel = 'ENTER DASHBOARD'

  // The long-form introduction page stays reachable at #/intro.
  if (route === 'intro') {
    return <Landing onEnter={enterDashboard} enterLabel={enterLabel} />
  }

  // Step two of the start-up: the information screen before the dashboard.
  const showInfo = ready && !entered && !deepLink && route === 'overview'

  return (
    <>
      {error && ready && (
        <div className="border-b border-bad/30 bg-bad/10 px-4 py-2 text-center text-xs text-bad">
          Local storage problem: {error} Your data may not be saved.
        </div>
      )}

      {showInfo ? (
        <Landing onEnter={enterDashboard} enterLabel={enterLabel} />
      ) : ready ? (
        <AppShell route={route} param={param} navigate={navigate} />
      ) : (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
          <LogoMark size={44} />
          {error ? (
            <>
              <p className="max-w-sm text-sm text-fg">Local storage is busy.</p>
              <p className="max-w-sm text-xs text-muted">{error}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-md border border-accent/40 bg-accent/10 px-4 py-2 font-mono text-[11px] tracking-[0.18em] text-accent transition-colors hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-accent"
              >
                RELOAD
              </button>
            </>
          ) : (
            <p className="font-mono text-[11px] tracking-[0.2em] text-faint">
              LOADING LOCAL WORKSPACE
            </p>
          )}
        </div>
      )}

      {/* A blocked database must not hide behind the intro: show the reason. */}
      {booting && (ready || !error) && (
        <BootSequence ready={ready} error={error} onDone={() => setBooting(false)} />
      )}
    </>
  )
}
