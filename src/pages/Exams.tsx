import { useMemo, useState } from 'react'
import {
  CircleCheck,
  ClipboardList,
  GraduationCap,
  Hourglass,
  MapPin,
  Pencil,
  Plus,
  Target,
  Trash,
  TrendingUp,
} from 'lucide-react'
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
  Modal,
  PageHeader,
  Progress,
  Select,
  StatCard,
  Tabs,
  Textarea,
  cx,
} from '../components/ui'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { ChecklistItem, Exam, ExamType } from '../lib/types'
import { countdown, daysUntil, fmtDate, fmtTime, relDays, uid } from '../lib/utils'

const EXAM_TYPES: ExamType[] = [
  'Mid-Semester',
  'End-Semester',
  'Practical',
  'Internal Assessment',
  'Surprise Test',
  'Other',
]

interface ExamForm {
  title: string
  subjectId: string
  type: ExamType
  date: string
  time: string
  venue: string
  syllabus: string
  prep: number
  questions: ChecklistItem[]
  revision: ChecklistItem[]
}

const emptyForm = (): ExamForm => ({
  title: '',
  subjectId: '',
  type: 'Mid-Semester',
  date: '',
  time: '',
  venue: '',
  syllabus: '',
  prep: 0,
  questions: [],
  revision: [],
})

export function ExamsPage({ navigate }: PageProps) {
  const { data, add, patch, remove } = useApp()
  const [tab, setTab] = useState<'upcoming' | 'past' | 'all'>('upcoming')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<ExamForm>(emptyForm())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [resultFor, setResultFor] = useState<Exam | null>(null)
  const [result, setResult] = useState({ marks: '', max: '', grade: '' })
  const [questionDraft, setQuestionDraft] = useState('')
  const [revisionDraft, setRevisionDraft] = useState('')

  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name ?? 'No subject'

  const sorted = useMemo(
    () => [...data.exams].sort((a, b) => a.date.localeCompare(b.date)),
    [data.exams],
  )
  const upcoming = sorted.filter((exam) => daysUntil(exam.date) >= 0 && !exam.result)
  const past = sorted.filter((exam) => daysUntil(exam.date) < 0 || exam.result)

  const shown = tab === 'upcoming' ? upcoming : tab === 'past' ? [...past].reverse() : sorted

  const withResults = data.exams.filter((e) => e.result && e.result.max > 0)
  const average = withResults.length
    ? withResults.reduce((sum, e) => sum + ((e.result!.marks / e.result!.max) * 100), 0) / withResults.length
    : null

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm())
    setErrors({})
    setQuestionDraft('')
    setRevisionDraft('')
    setModalOpen(true)
  }

  const openEdit = (exam: Exam) => {
    setEditingId(exam.id)
    setForm({
      title: exam.title,
      subjectId: exam.subjectId ?? '',
      type: exam.type,
      date: exam.date,
      time: exam.time ?? '',
      venue: exam.venue ?? '',
      syllabus: exam.syllabus ?? '',
      prep: exam.prep,
      questions: exam.questions ?? [],
      revision: exam.revision ?? [],
    })
    setErrors({})
    setQuestionDraft('')
    setRevisionDraft('')
    setModalOpen(true)
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    if (!form.date) next.date = 'An examination needs a date.'
    if (!form.subjectId && !form.title.trim()) next.title = 'Choose a subject or enter a title.'
    setErrors(next)
    if (Object.keys(next).length) return
    const payload = {
      title: form.title.trim() || form.type,
      subjectId: form.subjectId || undefined,
      type: form.type,
      date: form.date,
      time: form.time || undefined,
      venue: form.venue.trim() || undefined,
      syllabus: form.syllabus.trim() || undefined,
      prep: form.prep,
      questions: form.questions,
      revision: form.revision,
    }
    if (editingId) await patch('exams', editingId, payload)
    else await add('exams', payload)
    setModalOpen(false)
  }

  const saveResult = async () => {
    if (!resultFor) return
    const marks = Number(result.marks)
    const max = Number(result.max)
    if (!Number.isFinite(marks) || !Number.isFinite(max) || max <= 0 || marks < 0 || marks > max) {
      setErrors({ result: 'Enter marks between 0 and the maximum.' })
      return
    }
    await patch('exams', resultFor.id, {
      result: { marks, max, grade: result.grade.trim() || undefined },
    })
    setResultFor(null)
  }

  const addChecklistItem = (kind: 'questions' | 'revision', draft: string, reset: () => void) => {
    if (!draft.trim()) return
    setForm((prev) => ({
      ...prev,
      [kind]: [...prev[kind], { id: uid(), text: draft.trim(), done: false }],
    }))
    reset()
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Examinations"
        subtitle="Prepare with checklists, then record the marks when results arrive."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Examinations' }]}
        navigate={navigate}
        actions={
          <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
            Add examination
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <StatCard label="Total examinations" value={data.exams.length} sub={`${past.length} completed`} icon={GraduationCap} />
        <StatCard
          label="Next examination"
          value={upcoming[0] ? countdown(upcoming[0].date) : '—'}
          sub={upcoming[0] ? `${subjectName(upcoming[0].subjectId)} · ${fmtDate(upcoming[0].date)}` : 'Nothing scheduled'}
          icon={Hourglass}
          tone="violet"
        />
        <StatCard
          label="Average preparation"
          value={upcoming.length ? `${Math.round(upcoming.reduce((s, e) => s + e.prep, 0) / upcoming.length)}%` : '—'}
          sub="Across upcoming exams"
          icon={Target}
          tone="accent"
        />
        <StatCard
          label="Average result"
          value={average === null ? '—' : `${average.toFixed(1)}%`}
          sub={withResults.length ? `${withResults.length} result(s) recorded` : 'No results recorded'}
          icon={TrendingUp}
          tone={average === null ? 'neutral' : 'ok'}
        />
      </div>

      <Tabs
        items={[
          { key: 'upcoming', label: 'Upcoming', count: upcoming.length },
          { key: 'past', label: 'Past & results', count: past.length },
          { key: 'all', label: 'Timeline', count: data.exams.length },
        ]}
        value={tab}
        onChange={setTab}
        className="w-fit"
      />

      {data.exams.length === 0 ? (
        <Card>
          <EmptyState
            icon={GraduationCap}
            title="No examinations added"
            body="Add mid-semester, end-semester, practical, internal or surprise tests. Each exam keeps its own syllabus, revision list and result."
            action={
              <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
                Add examination
              </Button>
            }
          />
        </Card>
      ) : shown.length === 0 ? (
        <Card>
          <EmptyState icon={ClipboardList} title="Nothing in this view" body="Switch tabs to see your other examinations." />
        </Card>
      ) : (
        <div className="relative space-y-3 sm:pl-6">
          <span className="absolute bottom-2 left-2 top-2 hidden w-px bg-line sm:block" aria-hidden />
          {shown.map((exam) => {
            const late = daysUntil(exam.date) < 0
            return (
              <Card key={exam.id} className="relative">
                <span className="absolute -left-[1.35rem] top-6 hidden h-2.5 w-2.5 rounded-full border-2 border-bg bg-accent sm:block" aria-hidden />
                <div className="flex flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold">{subjectName(exam.subjectId)}</h3>
                        <Badge tone="violet">{exam.type}</Badge>
                        {exam.result ? (
                          <Badge tone="ok">
                            {exam.result.marks}/{exam.result.max}
                            {exam.result.grade ? ` · ${exam.result.grade}` : ''}
                          </Badge>
                        ) : (
                          <Badge tone={late ? 'neutral' : 'accent'}>{late ? 'Awaiting result' : countdown(exam.date)}</Badge>
                        )}
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                        <span>{fmtDate(exam.date)}</span>
                        {exam.time && <span>{fmtTime(exam.time)}</span>}
                        {exam.venue && (
                          <span className="flex items-center gap-1">
                            <MapPin size={10} /> {exam.venue}
                          </span>
                        )}
                        <span className="text-faint">{relDays(exam.date)}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {!exam.result && daysUntil(exam.date) < 0 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setResultFor(exam)
                            setResult({ marks: '', max: '100', grade: '' })
                            setErrors({})
                          }}
                        >
                          Result
                        </Button>
                      )}
                      <IconButton label="Edit examination" onClick={() => openEdit(exam)}>
                        <Pencil size={14} />
                      </IconButton>
                      <IconButton label="Delete examination" onClick={() => setDeleteId(exam.id)}>
                        <Trash size={14} />
                      </IconButton>
                    </div>
                  </div>

                  {exam.syllabus && <p className="text-xs leading-relaxed text-muted">{exam.syllabus}</p>}

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-faint">Preparation</span>
                      <span className="font-mono text-muted">{exam.prep}%</span>
                    </div>
                    <Progress value={exam.prep} tone="violet" />
                  </div>

                  {exam.revision.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {exam.revision.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            void patch('exams', exam.id, {
                              revision: exam.revision.map((r) => (r.id === item.id ? { ...r, done: !r.done } : r)),
                            })
                          }
                          className={cx(
                            'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] transition-colors',
                            item.done
                              ? 'border-ok/30 bg-ok/10 text-ok line-through'
                              : 'border-line text-muted hover:border-line-strong',
                          )}
                        >
                          {item.done && <CircleCheck size={10} />}
                          {item.text}
                        </button>
                      ))}
                    </div>
                  )}

                  {exam.questions.length > 0 && (
                    <details className="rounded-lg border border-line bg-surface-2 px-3 py-2">
                      <summary className="cursor-pointer text-[11px] text-muted">
                        Important questions ({exam.questions.length})
                      </summary>
                      <ul className="mt-2 space-y-1">
                        {exam.questions.map((q) => (
                          <li key={q.id} className="text-[11px] text-muted">
                            • {q.text}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit examination' : 'Add examination'}
        size="lg"
        footer={
          <>
            <Button onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void submit()}>
              {editingId ? 'Save examination' : 'Add examination'}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Subject" error={errors.title} className="sm:col-span-2" required>
            <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
              <option value="">Choose a subject…</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Title" hint="Optional label, e.g. Unit test 2">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Mid-semester examination" />
          </Field>
          <Field label="Examination type">
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as ExamType })}>
              {EXAM_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date" required error={errors.date}>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Time">
            <Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
          </Field>
          <Field label="Venue">
            <Input value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} placeholder="Block B, Room 204" />
          </Field>
          <Field label="Preparation progress" hint={`${form.prep}% complete`}>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={form.prep}
              onChange={(e) => setForm({ ...form, prep: Number(e.target.value) })}
              className="mt-3 w-full accent-[var(--color-accent)]"
            />
          </Field>
          <Field label="Syllabus coverage" className="sm:col-span-2">
            <Textarea
              value={form.syllabus}
              onChange={(e) => setForm({ ...form, syllabus: e.target.value })}
              rows={2}
              placeholder="Units 1–3, normalization, SQL joins, transactions…"
            />
          </Field>

          <div className="sm:col-span-2">
            <p className="text-xs font-medium text-muted">Important questions</p>
            <div className="mt-1.5 flex gap-2">
              <Input
                value={questionDraft}
                onChange={(e) => setQuestionDraft(e.target.value)}
                placeholder="Add a question"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addChecklistItem('questions', questionDraft, () => setQuestionDraft(''))
                  }
                }}
              />
              <Button size="sm" icon={Plus} onClick={() => addChecklistItem('questions', questionDraft, () => setQuestionDraft(''))}>
                Add
              </Button>
            </div>
            {form.questions.length > 0 && (
              <ul className="mt-2 space-y-1">
                {form.questions.map((q) => (
                  <li key={q.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2 py-1.5">
                    <span className="min-w-0 flex-1 truncate text-[11px]">{q.text}</span>
                    <IconButton
                      label="Remove question"
                      className="h-6 w-6"
                      onClick={() => setForm({ ...form, questions: form.questions.filter((x) => x.id !== q.id) })}
                    >
                      <Trash size={12} />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="sm:col-span-2">
            <p className="text-xs font-medium text-muted">Revision checklist</p>
            <div className="mt-1.5 flex gap-2">
              <Input
                value={revisionDraft}
                onChange={(e) => setRevisionDraft(e.target.value)}
                placeholder="Add a revision item"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addChecklistItem('revision', revisionDraft, () => setRevisionDraft(''))
                  }
                }}
              />
              <Button size="sm" icon={Plus} onClick={() => addChecklistItem('revision', revisionDraft, () => setRevisionDraft(''))}>
                Add
              </Button>
            </div>
            {form.revision.length > 0 && (
              <ul className="mt-2 space-y-1">
                {form.revision.map((item) => (
                  <li key={item.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2 py-1.5">
                    <button
                      type="button"
                      aria-label="Toggle revision item"
                      onClick={() =>
                        setForm({
                          ...form,
                          revision: form.revision.map((r) => (r.id === item.id ? { ...r, done: !r.done } : r)),
                        })
                      }
                      className={cx(
                        'flex h-3.5 w-3.5 items-center justify-center rounded border',
                        item.done ? 'border-ok/60 bg-ok/20 text-ok' : 'border-line-strong text-transparent',
                      )}
                    >
                      <CircleCheck size={9} />
                    </button>
                    <span className={cx('min-w-0 flex-1 truncate text-[11px]', item.done && 'text-faint line-through')}>
                      {item.text}
                    </span>
                    <IconButton
                      label="Remove revision item"
                      className="h-6 w-6"
                      onClick={() => setForm({ ...form, revision: form.revision.filter((x) => x.id !== item.id) })}
                    >
                      <Trash size={12} />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(resultFor)}
        onClose={() => setResultFor(null)}
        title="Record examination result"
        description={resultFor ? `${subjectName(resultFor.subjectId)} · ${fmtDate(resultFor.date)}` : undefined}
        size="sm"
        footer={
          <>
            <Button onClick={() => setResultFor(null)}>Cancel</Button>
            <Button variant="primary" onClick={() => void saveResult()}>
              Save result
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Marks obtained" required>
            <Input
              type="number"
              min={0}
              value={result.marks}
              onChange={(e) => setResult({ ...result, marks: e.target.value })}
            />
          </Field>
          <Field label="Maximum marks" required>
            <Input type="number" min={1} value={result.max} onChange={(e) => setResult({ ...result, max: e.target.value })} />
          </Field>
          <Field label="Grade" className="sm:col-span-2" hint="Optional, e.g. A+">
            <Input value={result.grade} onChange={(e) => setResult({ ...result, grade: e.target.value })} />
          </Field>
          {errors.result && <p className="text-[11px] text-bad sm:col-span-2">{errors.result}</p>}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this examination?"
        body="Its syllabus, checklist and result will be removed. This cannot be undone."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void remove('exams', deleteId)
        }}
      />

      {data.exams.length > 0 && (
        <Card>
          <CardHeader
            icon={CircleCheck}
            title="Result summary"
            subtitle={withResults.length ? 'Calculated from recorded marks' : 'Record a result to see insights'}
          />
          {withResults.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-faint">No results recorded yet.</p>
          ) : (
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              {withResults.map((exam) => {
                const score = (exam.result!.marks / exam.result!.max) * 100
                return (
                  <div key={exam.id} className="rounded-xl border border-line bg-surface-2 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs">{subjectName(exam.subjectId)}</p>
                      <span className="font-mono text-[11px] text-muted">{score.toFixed(1)}%</span>
                    </div>
                    <Progress value={score} className="mt-1.5" />
                    <p className="mt-1 text-[10px] text-faint">
                      {exam.type} · {exam.result!.marks}/{exam.result!.max}
                      {exam.result!.grade ? ` · ${exam.result!.grade}` : ''} · {fmtDate(exam.date, false)}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
