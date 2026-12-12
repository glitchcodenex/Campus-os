import { useMemo, useState } from 'react'
import {
  BookOpenCheck,
  CircleCheck,
  Eye,
  FileDown,
  Pencil,
  Plus,
  Printer,
  Trash,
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
  SearchInput,
  Select,
  StatCard,
  Tabs,
  Textarea,
  cx,
} from '../components/ui'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { LearningRecord, LearningSections, LRStatus } from '../lib/types'
import { fmtDate, relDays, today, uid } from '../lib/utils'

const SECTION_DEFS: { key: keyof LearningSections; label: string; hint: string }[] = [
  { key: 'concepts', label: '1. Concepts Learned', hint: 'Core ideas and definitions you now understand.' },
  { key: 'techniques', label: '2. New Techniques Learned', hint: 'Methods, procedures or approaches practised.' },
  { key: 'projectWork', label: '3. Related Project / Practice Work', hint: 'Work you experienced and learned from.' },
  { key: 'tools', label: '4. New Software / Machine / Tool / Equipment', hint: 'Tools, equipment or experiments you used.' },
  { key: 'application', label: '5. Application of Concepts', hint: 'Where and how you can apply the concepts.' },
  { key: 'caseStudies', label: '6. Case Studies / Examples', hint: 'Real examples, case studies or scenarios.' },
]

const emptySections = (): LearningSections => ({
  concepts: [],
  techniques: [],
  projectWork: [],
  tools: [],
  application: [],
  caseStudies: [],
})

interface LRForm {
  title: string
  subjectId: string
  moduleId: string
  date: string
  status: LRStatus
  template: string
  notes: string
  sections: LearningSections
}

const emptyForm = (): LRForm => ({
  title: '',
  subjectId: '',
  moduleId: '',
  date: today(),
  status: 'Draft',
  template: 'Standard six-section',
  notes: '',
  sections: emptySections(),
})

const TEMPLATE_KEY = 'campus-os:lr-templates'

function readTemplates(): string[] {
  try {
    const raw = localStorage.getItem(TEMPLATE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)
}

function printRecord(lr: LearningRecord, subject?: string, module?: string) {
  const win = window.open('', '_blank', 'width=820,height=900')
  if (!win) return
  const sections = SECTION_DEFS.map((section) => {
    const topics = lr.sections[section.key]
    return `<section><h2>${escapeHtml(section.label)}</h2>${
      topics.length
        ? `<ul>${topics.map((t) => `<li>${escapeHtml(t.text)}</li>`).join('')}</ul>`
        : '<p class="muted">Not recorded.</p>'
    }</section>`
  }).join('')
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(lr.title)}</title>
  <style>
    body{font-family:Inter,system-ui,sans-serif;margin:40px;color:#16181f;line-height:1.55}
    h1{font-size:22px;margin:0 0 4px} .meta{color:#666;font-size:12px;margin-bottom:20px}
    h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;border-bottom:1px solid #ddd;padding-bottom:4px;margin:22px 0 8px;color:#333}
    ul{margin:0;padding-left:18px} li{margin:3px 0;font-size:13px}
    .muted{color:#999;font-size:12px} .badge{display:inline-block;border:1px solid #ccc;border-radius:20px;padding:1px 8px;font-size:11px;margin-left:6px}
  </style></head><body>
  <h1>${escapeHtml(lr.title)}</h1>
  <p class="meta">${escapeHtml(subject ?? 'No subject')}${module ? ` · ${escapeHtml(module)}` : ''} · ${escapeHtml(fmtDate(lr.date))} · ${escapeHtml(lr.status)}<span class="badge">${escapeHtml(lr.template)}</span></p>
  ${sections}
  ${lr.notes ? `<section><h2>Notes</h2><p style="font-size:13px">${escapeHtml(lr.notes)}</p></section>` : ''}
  <p class="meta" style="margin-top:32px">Exported from CAMPUS//OS · Learning Record</p>
  </body></html>`)
  win.document.close()
  win.focus()
  setTimeout(() => win.print(), 300)
}

export function LearningPage({ navigate }: PageProps) {
  const { data, add, patch, remove } = useApp()
  const [query, setQuery] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<LRForm>(emptyForm())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [detail, setDetail] = useState<LearningRecord | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [templates, setTemplates] = useState<string[]>(readTemplates)

  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name
  const moduleName = (id?: string) => data.modules.find((m) => m.id === id)?.title

  const records = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...data.lrs]
      .filter((lr) => {
        if (q) {
          const haystack = `${lr.title} ${lr.notes ?? ''} ${Object.values(lr.sections).flat().map((t) => t.text).join(' ')}`.toLowerCase()
          if (!haystack.includes(q)) return false
        }
        if (subjectFilter && lr.subjectId !== subjectFilter) return false
        if (statusFilter && lr.status !== statusFilter) return false
        return true
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [data.lrs, query, subjectFilter, statusFilter])

  const stats = {
    total: data.lrs.length,
    drafts: data.lrs.filter((l) => l.status === 'Draft').length,
    completed: data.lrs.filter((l) => l.status === 'Completed').length,
    submitted: data.lrs.filter((l) => l.status === 'Submitted').length,
  }

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm())
    setDrafts({})
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (lr: LearningRecord) => {
    setEditingId(lr.id)
    setForm({
      title: lr.title,
      subjectId: lr.subjectId ?? '',
      moduleId: lr.moduleId ?? '',
      date: lr.date,
      status: lr.status,
      template: lr.template,
      notes: lr.notes ?? '',
      sections: {
        concepts: [...lr.sections.concepts],
        techniques: [...lr.sections.techniques],
        projectWork: [...lr.sections.projectWork],
        tools: [...lr.sections.tools],
        application: [...lr.sections.application],
        caseStudies: [...lr.sections.caseStudies],
      },
    })
    setDrafts({})
    setErrors({})
    setDetail(null)
    setModalOpen(true)
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    if (!form.title.trim()) next.title = 'Give the learning record a title.'
    if (!form.date) next.date = 'Choose the date of the record.'
    setErrors(next)
    if (Object.keys(next).length) return
    const payload = {
      title: form.title.trim(),
      subjectId: form.subjectId || undefined,
      moduleId: form.moduleId || undefined,
      date: form.date,
      status: form.status,
      template: form.template.trim() || 'Standard six-section',
      notes: form.notes.trim() || undefined,
      sections: form.sections,
      submittedOn: form.status === 'Submitted' ? form.date : undefined,
    }
    if (editingId) await patch('lrs', editingId, payload)
    else await add('lrs', payload)
    setModalOpen(false)
  }

  const addTopic = (key: keyof LearningSections) => {
    const text = (drafts[key] ?? '').trim()
    if (!text) return
    setForm({
      ...form,
      sections: { ...form.sections, [key]: [...form.sections[key], { id: uid(), text }] },
    })
    setDrafts({ ...drafts, [key]: '' })
  }

  const saveTemplate = () => {
    const name = form.template.trim()
    if (!name || templates.includes(name) || name === 'Standard six-section') return
    const next = [...templates, name]
    setTemplates(next)
    try {
      localStorage.setItem(TEMPLATE_KEY, JSON.stringify(next))
    } catch {
      /* templates are a convenience; the record still saves */
    }
  }

  const moduleOptions = data.modules.filter((m) => !form.subjectId || m.subjectId === form.subjectId)

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Learning Records"
        subtitle="Six structured sections, drafts, submission tracking and printable exports."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Learning Records' }]}
        navigate={navigate}
        actions={
          <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
            New learning record
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <StatCard label="All records" value={stats.total} sub="Across all subjects" icon={BookOpenCheck} />
        <StatCard label="Drafts" value={stats.drafts} sub="Not complete yet" icon={Pencil} tone="warn" />
        <StatCard label="Completed" value={stats.completed} sub="Ready to submit" icon={CircleCheck} tone="accent" />
        <StatCard label="Submitted" value={stats.submitted} sub="Handed over" icon={Printer} tone="ok" />
      </div>

      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          items={[
            { key: '', label: 'All', count: data.lrs.length },
            { key: 'Draft', label: 'Drafts', count: stats.drafts },
            { key: 'Completed', label: 'Completed', count: stats.completed },
            { key: 'Submitted', label: 'Submitted', count: stats.submitted },
          ]}
          value={statusFilter}
          onChange={setStatusFilter}
        />
        <div className="flex flex-wrap gap-2">
          <SearchInput value={query} onChange={setQuery} placeholder="Search records and topics…" className="flex-1 sm:w-64" />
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

      {data.lrs.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpenCheck}
            title="No learning records yet"
            body="A learning record captures what you learned, in six standard sections. Start with today’s lecture or lab."
            action={
              <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
                Create a learning record
              </Button>
            }
          />
        </Card>
      ) : (
        <Card>
          <CardHeader title={`${records.length} record${records.length === 1 ? '' : 's'}`} subtitle="Newest first" />
          {records.length === 0 ? (
            <EmptyState
              icon={BookOpenCheck}
              title="No records match"
              body="Change the filters or clear the search to see all records."
              action={
                <Button size="sm" onClick={() => { setQuery(''); setSubjectFilter(''); setStatusFilter('') }}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {records.map((lr) => {
                const topicCount = Object.values(lr.sections).flat().length
                return (
                  <li key={lr.id} className="flex flex-wrap items-center gap-2 px-3 py-3 sm:flex-nowrap sm:px-4">
                    <div className="min-w-0 flex-1">
                      <button type="button" className="w-full text-left" onClick={() => setDetail(lr)}>
                        <p className="truncate text-sm">{lr.title}</p>
                        <p className="mt-0.5 truncate text-[11px] text-faint">
                          {[subjectName(lr.subjectId) ?? 'No subject', moduleName(lr.moduleId), `${topicCount} topics`]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </button>
                    </div>
                    <span className="font-mono text-[10px] text-faint">{fmtDate(lr.date, false)}</span>
                    <Badge tone={lr.status === 'Submitted' ? 'ok' : lr.status === 'Completed' ? 'accent' : 'neutral'}>
                      {lr.status}
                    </Badge>
                    <div className="flex items-center">
                      <IconButton label="View record" onClick={() => setDetail(lr)}>
                        <Eye size={14} />
                      </IconButton>
                      <IconButton label="Edit record" onClick={() => openEdit(lr)}>
                        <Pencil size={14} />
                      </IconButton>
                      <IconButton
                        label="Print or save as PDF"
                        onClick={() => printRecord(lr, subjectName(lr.subjectId), moduleName(lr.moduleId))}
                      >
                        <FileDown size={14} />
                      </IconButton>
                      <IconButton label="Delete record" onClick={() => setDeleteId(lr.id)}>
                        <Trash size={14} />
                      </IconButton>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit learning record' : 'New learning record'}
        description="The six standard sections are always kept, whatever template you choose."
        size="lg"
        footer={
          <>
            <Button onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void submit()}>
              {editingId ? 'Save record' : 'Create record'}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" required error={errors.title} className="sm:col-span-2">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Unit 3 — Normalization and indexing" />
          </Field>
          <Field label="Subject">
            <Select
              value={form.subjectId}
              onChange={(e) => setForm({ ...form, subjectId: e.target.value, moduleId: '' })}
            >
              <option value="">No subject</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Module">
            <Select value={form.moduleId} onChange={(e) => setForm({ ...form, moduleId: e.target.value })}>
              <option value="">No module</option>
              {moduleOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date" required error={errors.date}>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as LRStatus })}>
              {(['Draft', 'Completed', 'Submitted'] as LRStatus[]).map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Template" className="sm:col-span-2" hint="Type a name, then save it for reuse.">
            <div className="flex gap-2">
              <Input
                list="lr-templates"
                value={form.template}
                onChange={(e) => setForm({ ...form, template: e.target.value })}
              />
              <datalist id="lr-templates">
                <option value="Standard six-section" />
                {templates.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
              <Button size="sm" variant="secondary" onClick={saveTemplate}>
                Save template
              </Button>
            </div>
          </Field>

          {SECTION_DEFS.map((section) => (
            <div key={section.key} className="rounded-xl border border-line bg-surface-2 p-3 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium">{section.label}</p>
                <span className="font-mono text-[10px] text-faint">{form.sections[section.key].length}</span>
              </div>
              <p className="mt-0.5 text-[10px] text-faint">{section.hint}</p>
              {form.sections[section.key].length > 0 && (
                <ul className="mt-2 flex flex-col gap-1">
                  {form.sections[section.key].map((topic) => (
                    <li key={topic.id} className="flex items-start gap-2 rounded-lg border border-line bg-surface px-2 py-1.5">
                      <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-accent" />
                      <span className="min-w-0 flex-1 text-[11px] leading-relaxed">{topic.text}</span>
                      <IconButton
                        label="Remove topic"
                        className="h-6 w-6"
                        onClick={() =>
                          setForm({
                            ...form,
                            sections: {
                              ...form.sections,
                              [section.key]: form.sections[section.key].filter((t) => t.id !== topic.id),
                            },
                          })
                        }
                      >
                        <Trash size={12} />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-2 flex gap-2">
                <Input
                  value={drafts[section.key] ?? ''}
                  onChange={(e) => setDrafts({ ...drafts, [section.key]: e.target.value })}
                  placeholder="Add a topic…"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addTopic(section.key)
                    }
                  }}
                />
                <Button size="sm" icon={Plus} onClick={() => addTopic(section.key)}>
                  Add
                </Button>
              </div>
            </div>
          ))}

          <Field label="Additional notes" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.title ?? 'Learning record'}
        description={
          detail
            ? [subjectName(detail.subjectId), moduleName(detail.moduleId), fmtDate(detail.date), relDays(detail.date)]
                .filter(Boolean)
                .join(' · ')
            : undefined
        }
        size="lg"
        footer={
          detail ? (
            <>
              <Button onClick={() => setDetail(null)}>Close</Button>
              <Button icon={Printer} onClick={() => printRecord(detail, subjectName(detail.subjectId), moduleName(detail.moduleId))}>
                Print / PDF
              </Button>
              <Button variant="primary" icon={Pencil} onClick={() => openEdit(detail)}>
                Edit
              </Button>
            </>
          ) : undefined
        }
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={detail.status === 'Submitted' ? 'ok' : detail.status === 'Completed' ? 'accent' : 'neutral'}>
                {detail.status}
              </Badge>
              <Badge tone="violet">{detail.template}</Badge>
              <span className="text-[11px] text-faint">{Object.values(detail.sections).flat().length} topics</span>
            </div>
            {SECTION_DEFS.map((section) => {
              const topics = detail.sections[section.key]
              return (
                <div key={section.key}>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted">{section.label}</h3>
                  {topics.length === 0 ? (
                    <p className="mt-1 text-[11px] text-faint">Not recorded.</p>
                  ) : (
                    <ul className="mt-1.5 space-y-1">
                      {topics.map((topic) => (
                        <li key={topic.id} className="flex items-start gap-2 text-xs leading-relaxed text-muted">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                          {topic.text}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
            {detail.notes && (
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted">Notes</h3>
                <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-muted">{detail.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this learning record?"
        body="All six sections and their topics will be removed. This cannot be undone."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void remove('lrs', deleteId)
        }}
      />

      {data.lrs.length > 0 && (
        <p className={cx('text-[11px] text-faint')}>
          Print or save a record as PDF from the record row or the preview dialog. The six-section template always
          stays available.
        </p>
      )}
    </div>
  )
}
