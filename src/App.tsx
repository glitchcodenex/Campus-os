import { useEffect, useState } from 'react'
import { AppShell } from './components/Shell'
import { LogoMark } from './components/Logo'
import { useRoute } from './lib/router'
import { useApp } from './lib/store'
import { Landing } from './landing/Landing'

export function App() {
  const { ready, settings, saveSettings, error } = useApp()
  const { route, param, navigate } = useRoute()
  // The introduction opens on every page load; Enter takes you to the dashboard.
  const [entered, setEntered] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', settings.theme === 'dark' ? '#0a0b10' : '#f4f5f9')
  }, [settings.theme])

  const showIntro = !entered || route === 'intro'

  if (!ready) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg">
        <LogoMark size={44} />
        <p className="font-mono text-[11px] tracking-[0.2em] text-faint">LOADING LOCAL WORKSPACE</p>
      </div>
    )
  }

  if (showIntro) {
    const visiting = settings.onboarded && route === 'intro'
    return (
      <Landing
        onEnter={() => {
          saveSettings({ onboarded: true })
          setEntered(true)
          navigate('overview')
        }}
        enterLabel={visiting ? 'BACK TO DASHBOARD' : 'ENTER YOUR CAMPUS'}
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
      <AppShell route={route} param={param} navigate={navigate} />
    </>
  )
}
