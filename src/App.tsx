import { useEffect, useState } from 'react'
import { BootSequence } from './boot/BootSequence'
import { REPLAY_BOOT_EVENT, bootedThisSession } from './boot/session'
import { AppShell } from './components/Shell'
import { LogoMark } from './components/Logo'
import { useRoute } from './lib/router'
import { useApp } from './lib/store'
import { Landing } from './landing/Landing'

export function App() {
  const { ready, settings, saveSettings, error } = useApp()
  const { route, param, navigate } = useRoute()
  // The boot plays once per browser session. Settings can ask for it again.
  const [booting, setBooting] = useState(() => !bootedThisSession())

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', settings.theme === 'dark' ? '#0a0b10' : '#f4f5f9')
  }, [settings.theme])

  useEffect(() => {
    const replay = () => setBooting(true)
    window.addEventListener(REPLAY_BOOT_EVENT, replay)
    return () => window.removeEventListener(REPLAY_BOOT_EVENT, replay)
  }, [])

  // The long-form introduction page stays reachable at #/intro.
  if (route === 'intro') {
    return (
      <Landing
        onEnter={() => {
          saveSettings({ onboarded: true })
          navigate('overview')
        }}
        enterLabel="BACK TO DASHBOARD"
      />
    )
  }

  return (
    <>
      {error && (
        <div className="border-b border-bad/30 bg-bad/10 px-4 py-2 text-center text-xs text-bad">
          Local storage problem: {error}. Your data may not be saved.
        </div>
      )}

      {ready ? (
        <AppShell route={route} param={param} navigate={navigate} />
      ) : (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg">
          <LogoMark size={44} />
          <p className="font-mono text-[11px] tracking-[0.2em] text-faint">LOADING LOCAL WORKSPACE</p>
        </div>
      )}

      {booting && (
        <BootSequence ready={ready} error={error} onDone={() => setBooting(false)} />
      )}
    </>
  )
}
