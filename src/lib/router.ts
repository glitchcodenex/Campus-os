import { useEffect, useState } from 'react'

function currentPath(): string[] {
  const raw = window.location.hash.replace(/^#\/?/, '')
  return raw.split('/').filter(Boolean)
}

export function useRoute() {
  const [segments, setSegments] = useState<string[]>(currentPath)

  useEffect(() => {
    const onHash = () => setSegments(currentPath())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = (to: string) => {
    window.location.hash = `/${to.replace(/^\/+/, '')}`
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }

  return { segments, route: segments[0] ?? 'overview', param: segments[1], navigate }
}

export interface PageProps {
  navigate: (to: string) => void
  param?: string
}
