import { useMemo, useState } from 'react'
import { CalendarDays, Info, NotebookPen, Plus, Save, Search, Trash } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  PageHeader,
  SearchInput,
  Textarea,
} from '../components/ui'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { DailyLog } from '../lib/types'
import { fmtDateLong, relDays, today } from '../lib/utils'

type FieldKey = Exclude<keyof DailyLog, 'id' | 'createdAt' | 'updatedAt'>

const FIELDS: { key: FieldKey; label: string; hint: string; rows: number }[] = [
  { key: 'classes', label: 'Classes attended', hint: 'Which sessions did you attend today?', rows: 2 },
  { key: 'topics', label: 'Topics taught', hint: 'What was covered in each class?', rows: 3 },
  { key: 'assigned', label: 'Work assigned', hint: 'New assignments, records, readings.', rows: 2 },
  { key: 'completed', label: 'Work completed', hint: 'What did you finish today?', rows: 2 },
  { key: 'announcements', label: 'Faculty announcements', hint: 'Deadlines, changes, instructions.', rows: 2 },
  { key: 'discussions', label: 'Important discussions', hint: 'Questions asked, doubts cleared.', rows: 2 },
  { key: 'remember', label: 'Things to remember', hint: 'Carry record book, submit form, etc.', rows: 2 },
  { key: 'tomorrow', label: 'Notes for tomorrow', hint: 'Plan for the next college day.', rows: 2 },
]

type Draft = Record<FieldKey, string>

const emptyDraft = (): Draft => ({
  date: today(),
  classes: '',
  topics: '',
  assigned: '',
  completed: '',
  announcements: '',
  discussions: '',
  remember: '',
  tomorrow: '',
})

export function LogsPage({ navigate }: PageProps) {
  const { data, add, patch, remove } = useApp()
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [editing, setEditing] = useState<DailyLog | null>(null)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const entryForDate = data.logs.find((log) => log.date === draft.date)

  const timeline = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...data.logs]
      .filter((log) => {
        if (!q) return true
        const haystack = [log.date, log.classes, log.topics, log.assigned, log.completed, log.announcements, log.discussions, log.remember, log.tomorrow]
          .join(' ')
          .toLowerCase()
        return haystack.includes(q)
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [data.logs, query])

  const loadEntry = (log: DailyLog) => {
    setEditing(log)
    setDraft({
      date: log.date,
      classes: log.classes,
      topics: log.topics,
      assigned: log.assigned,
      completed: log.completed,
      announcements: log.announcements,
      discussions: log.discussions,
      remember: log.remember,
      tomorrow: log.tomorrow,
    })
    setError('')
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const startNew = () => {
    setEditing(null)
    setDraft(emptyDraft())
    setError('')
    setMessage('')
  }

  const save = async () => {
    const filled = Object.entries(draft).some(([key, value]) => key !== 'date' && value.trim())
    if (!draft.date) {
      setError('Choose the date for this log.')
      return
    }
    if (!filled) {
      setError('Write at least one field before saving.')
      return
    }
    const payload = {
      date: draft.date,
      classes: draft.classes.trim(),
      topics: draft.topics.trim(),
      assigned: draft.assigned.trim(),
      completed: draft.completed.trim(),
      announcements: draft.announcements.trim(),
      discussions: draft.discussions.trim(),
      remember: draft.remember.trim(),
      tomorrow: draft.tomorrow.trim(),
    }
    const existing = data.logs.find((log) => log.date === draft.date)
    if (existing) {
      await patch('logs', existing.id, payload)
      setMessage(`Updated the log for ${fmtDateLong(draft.date)}.`)
      setEditing(existing)
    } else {
      const created = await add('logs', payload)
      setEditing(created)
      setMessage(`Saved the log for ${fmtDateLong(draft.date)}.`)
    }
    setError('')
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Daily College Log"
        subtitle="A short journal of what happened each college day."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Daily College Log' }]}
        navigate={navigate}
        actions={
          <>
            <Button size="sm" icon={CalendarDays} onClick={() => setDraft({ ...emptyDraft(), date: today() })}>
              Today
            </Button>
            <Button size="sm" icon={Plus} onClick={startNew}>
              New entry
            </Button>
          </>
        }
      />

      <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader
            icon={NotebookPen}
            title={entryForDate ? `Log for ${fmtDateLong(draft.date)}` : `New log for ${fmtDateLong(draft.date)}`}
            subtitle={
              entryForDate
                ? 'An entry already exists for this date. Saving updates it.'
                : 'One entry per day. You can edit it later.'
            }
            action={
              entryForDate ? (
                <Badge tone="ok">Saved</Badge>
              ) : (
                <Badge tone="neutral">Draft</Badge>
              )
            }
          />
          <div className="space-y-3 p-4">
            <Field label="Date" required>
              <Input
                type="date"
                value={draft.date}
                onChange={(e) => {
                  const value = e.target.value
                  const existing = data.logs.find((log) => log.date === value)
                  setEditing(existing ?? null)
                  setDraft(
                    existing
                      ? {
                          date: existing.date,
                          classes: existing.classes,
                          topics: existing.topics,
                          assigned: existing.assigned,
                          completed: existing.completed,
                          announcements: existing.announcements,
                          discussions: existing.discussions,
                          remember: existing.remember,
                          tomorrow: existing.tomorrow,
                        }
                      : { ...emptyDraft(), date: value },
                  )
                  setError('')
                  setMessage('')
                }}
                className="sm:w-56"
              />
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              {FIELDS.map((field) => (
                <Field key={field.key} label={field.label} hint={field.hint} className={field.rows > 2 ? 'sm:col-span-2' : undefined}>
                  <Textarea
                    rows={field.rows}
                    value={draft[field.key]}
                    onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}
                  />
                </Field>
              ))}
            </div>

            {error && <p className="text-[11px] text-bad">{error}</p>}
            {message && <p className="text-[11px] text-ok">{message}</p>}

            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
              <Button variant="primary" icon={Save} onClick={() => void save()}>
                {entryForDate ? 'Update log' : 'Save log'}
              </Button>
              {editing && (
                <Button
                  variant="danger"
                  size="sm"
                  icon={Trash}
                  onClick={() => setDeleteId(editing.id)}
                >
                  Delete this entry
                </Button>
              )}
              <span className="ml-auto text-[10px] text-faint">
                {draft.date === today() ? 'Today' : relDays(draft.date)}
              </span>
            </div>
          </div>
        </Card>

        <div className="space-y-3">
          <Card>
            <CardHeader title="Timeline" subtitle={`${data.logs.length} entries`} />
            <div className="p-3">
              <SearchInput value={query} onChange={setQuery} placeholder="Search logs or pick a date…" />
              <p className="mt-2 flex items-center gap-1 text-[10px] text-faint">
                <Search size={10} /> Searches every field, including the date.
              </p>
            </div>
          </Card>

          {data.logs.length === 0 ? (
            <Card>
              <EmptyState
                icon={NotebookPen}
                title="No log entries yet"
                body="Write your first entry: what was taught, what was assigned and what you must remember."
                action={
                  <Button size="sm" icon={Plus} onClick={startNew}>
                    Write today’s log
                  </Button>
                }
              />
            </Card>
          ) : timeline.length === 0 ? (
            <Card>
              <EmptyState icon={Search} title="No entries match" body="Try another search term or date." />
            </Card>
          ) : (
            <ol className="relative space-y-2 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-line">
              {timeline.map((log) => (
                <li key={log.id} className="relative pl-8">
                  <span className="absolute left-[11px] top-4 h-2 w-2 rounded-full border-2 border-bg bg-accent" aria-hidden />
                  <Card className="p-3">
                    <button type="button" onClick={() => loadEntry(log)} className="w-full text-left">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium">{fmtDateLong(log.date)}</p>
                        <span className="font-mono text-[9px] text-faint">{relDays(log.date)}</span>
                      </div>
                      {log.topics && <p className="mt-1 line-clamp-2 text-[11px] text-muted">{log.topics}</p>}
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {log.assigned && <Badge tone="warn">Work assigned</Badge>}
                        {log.completed && <Badge tone="ok">Work completed</Badge>}
                        {log.remember && <Badge tone="violet">Reminder</Badge>}
                      </div>
                    </button>
                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="text-[10px] text-faint">
                        {log.classes ? log.classes.slice(0, 48) : 'No classes noted'}
                      </span>
                      <IconButton label="Delete log entry" className="h-7 w-7" onClick={() => setDeleteId(log.id)}>
                        <Trash size={12} />
                      </IconButton>
                    </div>
                  </Card>
                </li>
              ))}
            </ol>
          )}

          <Card>
            <CardHeader icon={Info} title="Why keep a log?" />
            <p className="p-4 text-[11px] leading-relaxed text-muted">
              A daily log is the fastest way to remember what a faculty member announced, which topics were
              covered and what you promised to submit. It also feeds global search.
            </p>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this log entry?"
        body="The entry will be removed from your timeline. This cannot be undone."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) {
            void remove('logs', deleteId)
            if (editing?.id === deleteId) startNew()
          }
        }}
      />
    </div>
  )
}
