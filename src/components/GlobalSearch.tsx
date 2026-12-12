import { useEffect, useMemo, useRef, useState } from 'react'
import { CornerDownLeft, Search } from 'lucide-react'
import { searchAll } from '../lib/search'
import { useApp } from '../lib/store'
import { Modal, cx } from './ui'

export function GlobalSearch({
  open,
  onClose,
  navigate,
}: {
  open: boolean
  onClose: () => void
  navigate: (to: string) => void
}) {
  const { data } = useApp()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
      setTimeout(() => inputRef.current?.focus(), 40)
    }
  }, [open])

  const groups = useMemo(() => searchAll(data, query), [data, query])
  const flat = groups.flatMap((g) => g.hits)

  const go = (index: number) => {
    const hit = flat[index]
    if (!hit) return
    navigate(hit.route)
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Search CAMPUS//OS" description="Every module, one search box.">
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(a + 1, flat.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(a - 1, 0))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              go(active)
            }
          }}
          placeholder="Search subjects, tasks, LRs, projects, events, documents…"
          aria-label="Search everything"
          className="h-11 w-full rounded-xl border border-line bg-surface-2 pl-10 pr-3 text-sm placeholder:text-faint focus:border-accent/60 focus:outline-none"
        />
      </div>

      <div className="mt-4 min-h-[8rem]">
        {query.trim().length < 2 ? (
          <p className="py-8 text-center text-xs text-faint">Type at least two characters to search your records.</p>
        ) : flat.length === 0 ? (
          <p className="py-8 text-center text-xs text-faint">No records match “{query.trim()}”.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {(() => {
              let index = 0
              return groups.map((group) => (
                <div key={group.category}>
                  <p className="mono-label mb-1.5">{group.category}</p>
                  <ul className="flex flex-col gap-1">
                    {group.hits.map((hit) => {
                      const i = index++
                      return (
                        <li key={`${hit.category}-${hit.title}-${i}`}>
                          <button
                            type="button"
                            onMouseEnter={() => setActive(i)}
                            onClick={() => go(i)}
                            className={cx(
                              'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors',
                              active === i ? 'bg-accent-soft text-fg' : 'hover:bg-surface-2',
                            )}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-sm">{hit.title}</span>
                              {hit.sub && <span className="block truncate text-[11px] text-muted">{hit.sub}</span>}
                            </span>
                            <CornerDownLeft size={13} className="shrink-0 text-faint" />
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))
            })()}
          </div>
        )}
      </div>
    </Modal>
  )
}
