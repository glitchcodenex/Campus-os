import { useMemo, useState } from 'react'
import { CircleCheck, ExternalLink, FlaskConical, Pencil, Plus, Trash } from 'lucide-react'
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
  SearchInput,
  Select,
  Tabs,
  Textarea,
  cx,
} from '../components/ui'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { LabExperiment } from '../lib/types'
import { fmtDate, today } from '../lib/utils'

interface LabForm {
  subjectId: string
  number: string
  title: string
  date: string
  recordDone: boolean
  vivaReady: boolean
  submitted: boolean
  observations: string
  result: string
  links: string
}

const emptyForm = (): LabForm => ({
  subjectId: '',
  number: '',
  title: '',
  date: today(),
  recordDone: false,
  vivaReady: false,
  submitted: false,
  observations: '',
  result: '',
  links: '',
})

export function LabsPage({ navigate }: PageProps) {
  const { data, add, patch, remove } = useApp()
  const [query, setQuery] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [tab, setTab] = useState<'all' | 'record' | 'viva' | 'submitted'>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<LabForm>(emptyForm())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name ?? 'No subject'

  const labs = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...data.labs]
      .filter((lab) => {
        if (q && !`${lab.title} ${lab.number} ${lab.observations ?? ''}`.toLowerCase().includes(q)) return false
        if (subjectFilter && lab.subjectId !== subjectFilter) return false
        if (tab === 'record' && lab.recordDone) return false
        if (tab === 'viva' && lab.vivaReady) return false
        if (tab === 'submitted' && !lab.submitted) return false
        return true
      })
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.number.localeCompare(b.number))
  }, [data.labs, query, subjectFilter, tab])

  const openCreate = () => {
    setEditingId(null)
    setForm({ ...emptyForm(), subjectId: data.subjects[0]?.id ?? '' })
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (lab: LabExperiment) => {
    setEditingId(lab.id)
    setForm({
      subjectId: lab.subjectId,
      number: lab.number,
      title: lab.title,
      date: lab.date ?? '',
      recordDone: lab.recordDone,
      vivaReady: lab.vivaReady,
      submitted: lab.submitted,
      observations: lab.observations ?? '',
      result: lab.result ?? '',
      links: lab.links.join('\n'),
    })
    setErrors({})
    setModalOpen(true)
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    if (!form.subjectId) next.subjectId = 'Choose the subject for this experiment.'
    if (!form.title.trim()) next.title = 'An experiment needs a title.'
    if (!form.number.trim()) next.number = 'Add the experiment number.'
    const links = form.links
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    const bad = links.find((l) => !/^https?:\/\//i.test(l))
    if (bad) next.links = 'Each reference link must start with http:// or https://'
    setErrors(next)
    if (Object.keys(next).length) return
    const payload = {
      subjectId: form.subjectId,
      number: form.number.trim(),
      title: form.title.trim(),
      date: form.date || undefined,
      recordDone: form.recordDone,
      vivaReady: form.vivaReady,
      submitted: form.submitted,
      observations: form.observations.trim() || undefined,
      result: form.result.trim() || undefined,
      links,
    }
    if (editingId) await patch('labs', editingId, payload)
    else await add('labs', payload)
    setModalOpen(false)
  }

  const quickToggle = (lab: LabExperiment, key: 'recordDone' | 'vivaReady' | 'submitted') => {
    void patch('labs', lab.id, { [key]: !lab[key] })
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Lab & Practicals"
        subtitle="Experiments, records, viva preparation and submission status."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Lab & Practicals' }]}
        navigate={navigate}
        actions={
          <Button variant="primary" size="sm" icon={Plus} onClick={openCreate} disabled={!data.subjects.length}>
            Add experiment
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {[
          { label: 'Experiments', value: data.labs.length, sub: `${new Set(data.labs.map((l) => l.subjectId)).size} subjects` },
          { label: 'Records pending', value: data.labs.filter((l) => !l.recordDone).length, sub: 'Practical record not complete' },
          { label: 'Viva pending', value: data.labs.filter((l) => !l.vivaReady).length, sub: 'Preparation not done' },
          { label: 'Submitted', value: data.labs.filter((l) => l.submitted).length, sub: 'Handed to faculty' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-line bg-surface-2 p-4">
            <p className="mono-label">{stat.label}</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums">{stat.value}</p>
            <p className="mt-0.5 text-[11px] text-muted">{stat.sub}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          items={[
            { key: 'all', label: 'All', count: data.labs.length },
            { key: 'record', label: 'Record pending', count: data.labs.filter((l) => !l.recordDone).length },
            { key: 'viva', label: 'Viva pending', count: data.labs.filter((l) => !l.vivaReady).length },
            { key: 'submitted', label: 'Submitted', count: data.labs.filter((l) => l.submitted).length },
          ]}
          value={tab}
          onChange={setTab}
        />
        <div className="flex flex-wrap gap-2">
          <SearchInput value={query} onChange={setQuery} placeholder="Search experiments…" className="flex-1 sm:w-56" />
          <Select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="w-[10rem] sm:w-44">
            <option value="">All subjects</option>
            {data.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {!data.subjects.length ? (
        <Card>
          <EmptyState
            icon={FlaskConical}
            title="Add a subject first"
            body="Lab experiments belong to a subject. Create a subject, then add its experiments here."
            action={
              <Button variant="primary" size="sm" icon={Plus} onClick={() => navigate('subjects')}>
                Add subject
              </Button>
            }
          />
        </Card>
      ) : data.labs.length === 0 ? (
        <Card>
          <EmptyState
            icon={FlaskConical}
            title="No experiments recorded"
            body="Track each practical: experiment number, date, record status, viva preparation and observations."
            action={
              <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
                Add experiment
              </Button>
            }
          />
        </Card>
      ) : labs.length === 0 ? (
        <Card>
          <EmptyState icon={FlaskConical} title="No experiments match" body="Change the filters to see other experiments." />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {labs.map((lab) => (
            <Card key={lab.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-2 border-b border-line px-4 py-3">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] text-faint">
                    EXP {lab.number} · {subjectName(lab.subjectId)}
                  </p>
                  <h3 className="mt-0.5 truncate text-sm font-medium">{lab.title}</h3>
                  <p className="text-[10px] text-faint">{lab.date ? fmtDate(lab.date) : 'No date recorded'}</p>
                </div>
                <div className="flex shrink-0 flex-col">
                  <IconButton label="Edit experiment" className="h-7 w-7" onClick={() => openEdit(lab)}>
                    <Pencil size={13} />
                  </IconButton>
                  <IconButton label="Delete experiment" className="h-7 w-7" onClick={() => setDeleteId(lab.id)}>
                    <Trash size={13} />
                  </IconButton>
                </div>
              </div>
              <div className="flex flex-1 flex-col gap-2.5 p-4">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { key: 'recordDone', label: 'Record', tone: lab.recordDone ? 'ok' : 'warn' },
                      { key: 'vivaReady', label: 'Viva', tone: lab.vivaReady ? 'ok' : 'warn' },
                      { key: 'submitted', label: 'Submitted', tone: lab.submitted ? 'ok' : 'neutral' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => quickToggle(lab, item.key)}
                      aria-pressed={lab[item.key]}
                      className="focus-visible:outline-offset-2"
                    >
                      <Badge tone={item.tone}>
                        {lab[item.key] && <CircleCheck size={10} />}
                        {item.label}
                      </Badge>
                    </button>
                  ))}
                </div>
                {lab.observations && (
                  <p className="line-clamp-3 text-[11px] leading-relaxed text-muted">{lab.observations}</p>
                )}
                {lab.result && <p className="text-[11px] text-fg">Result: {lab.result}</p>}
                {lab.links.length > 0 && (
                  <div className="mt-auto flex flex-wrap gap-1.5">
                    {lab.links.map((link) => (
                      <a
                        key={link}
                        href={link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] text-accent hover:underline"
                      >
                        <ExternalLink size={10} /> Reference
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit experiment' : 'Add experiment'}
        size="lg"
        footer={
          <>
            <Button onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void submit()}>
              {editingId ? 'Save experiment' : 'Add experiment'}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Subject" required error={errors.subjectId} className="sm:col-span-2">
            <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
              <option value="">Choose a subject…</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Experiment number" required error={errors.number}>
            <Input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} placeholder="3" />
          </Field>
          <Field label="Date performed">
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Experiment title" required error={errors.title} className="sm:col-span-2">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Implementation of scheduling algorithms" />
          </Field>
          <div className="sm:col-span-2">
            <p className="text-xs font-medium text-muted">Status</p>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(
                [
                  { key: 'recordDone', label: 'Record complete' },
                  { key: 'vivaReady', label: 'Viva ready' },
                  { key: 'submitted', label: 'Submitted' },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setForm({ ...form, [item.key]: !form[item.key] })}
                  aria-pressed={form[item.key]}
                  className={cx(
                    'rounded-xl border px-2 py-2 text-[11px] transition-colors',
                    form[item.key]
                      ? 'border-ok/50 bg-ok/10 text-ok'
                      : 'border-line text-muted hover:bg-surface-2',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <Field label="Observations" className="sm:col-span-2">
            <Textarea
              value={form.observations}
              onChange={(e) => setForm({ ...form, observations: e.target.value })}
              rows={3}
              placeholder="What you observed, errors, output…"
            />
          </Field>
          <Field label="Result">
            <Input value={form.result} onChange={(e) => setForm({ ...form, result: e.target.value })} placeholder="Successful / verified" />
          </Field>
          <Field label="Reference links" error={errors.links} hint="One URL per line." className="sm:col-span-2">
            <Textarea
              value={form.links}
              onChange={(e) => setForm({ ...form, links: e.target.value })}
              rows={2}
              placeholder="https://drive.google.com/…"
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this experiment?"
        body="Its observations, result and links will be removed. This cannot be undone."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void remove('labs', deleteId)
        }}
      />

      {data.labs.length > 0 && (
        <Card>
          <CardHeader title="Practical record checklist" subtitle="Quick view of what is still pending" />
          <ul className="divide-y divide-line">
            {data.labs.map((lab) => (
              <li key={lab.id} className="flex flex-wrap items-center gap-2 px-4 py-2">
                <span className="min-w-0 flex-1 truncate text-xs">
                  Exp {lab.number} · {lab.title}
                </span>
                <Badge tone={lab.recordDone ? 'ok' : 'warn'}>{lab.recordDone ? 'Record done' : 'Record pending'}</Badge>
                <Badge tone={lab.vivaReady ? 'ok' : 'warn'}>{lab.vivaReady ? 'Viva ready' : 'Viva pending'}</Badge>
                <Badge tone={lab.submitted ? 'ok' : 'neutral'}>{lab.submitted ? 'Submitted' : 'Not submitted'}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
