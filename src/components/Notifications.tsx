import { useEffect, useRef, useState } from 'react'
import { Bell, BellRing, CheckCheck, Inbox } from 'lucide-react'
import { useApp } from '../lib/store'
import { fmtDate, relDays } from '../lib/utils'
import { Badge, Button, IconButton, cx } from './ui'

const toneFor = (type: string) => {
  if (type === 'overdue') return 'bad'
  if (type === 'deadline' || type === 'exam') return 'warn'
  if (type === 'attendance') return 'bad'
  if (type === 'lr' || type === 'milestone') return 'violet'
  return 'accent'
}

export function NotificationBell({ navigate }: { navigate: (to: string) => void }) {
  const { data, markAllRead, setNotificationRead } = useApp()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const items = [...data.notifications].sort((a, b) => a.date.localeCompare(b.date))
  const unread = items.filter((n) => !n.read).length

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <IconButton
        label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        onClick={() => setOpen((v) => !v)}
        active={open}
        className="relative"
      >
        {unread ? <BellRing size={17} /> : <Bell size={17} />}
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-semibold text-[#0b0c12]">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </IconButton>

      {open && (
        <>
          <div className="fixed inset-0 z-30 sm:hidden" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div>
                <p className="text-sm font-semibold">Notifications</p>
                <p className="text-[11px] text-muted">Generated from your records</p>
              </div>
              <Button size="sm" variant="ghost" icon={CheckCheck} onClick={() => void markAllRead()} disabled={!unread}>
                Read all
              </Button>
            </div>
            <div className="scroll-thin max-h-[22rem] overflow-y-auto">
              {items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                  <Inbox size={20} className="text-faint" />
                  <p className="text-xs text-muted">Nothing needs your attention yet.</p>
                  <p className="text-[11px] text-faint">
                    Add a deadline, exam or attendance entry and alerts appear here.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          void setNotificationRead(item.id, true)
                          navigate(item.route)
                          setOpen(false)
                        }}
                        className={cx(
                          'flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-surface-2',
                          !item.read && 'bg-accent-soft/40',
                        )}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-2">
                            {!item.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}
                            <span className="truncate text-xs font-medium text-fg">{item.title}</span>
                          </span>
                          <Badge tone={toneFor(item.type) as 'bad'}>{item.type}</Badge>
                        </span>
                        <span className="text-[11px] leading-relaxed text-muted">{item.body}</span>
                        <span className="text-[10px] text-faint">
                          {fmtDate(item.date, false)} · {relDays(item.date)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-line bg-surface-2 px-4 py-2">
              <p className="text-[10px] text-faint">In-app alerts only. No background push.</p>
              <button
                type="button"
                onClick={() => {
                  navigate('settings')
                  setOpen(false)
                }}
                className="text-[11px] text-accent hover:underline"
              >
                Preferences
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
