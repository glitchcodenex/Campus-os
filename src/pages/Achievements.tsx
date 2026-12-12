import { useMemo, useState } from 'react'
import { Award, ExternalLink, Pencil, Plus, Search, Trash, Trophy } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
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
} from '../components/ui'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { Achievement, AchievementCategory } from '../lib/types'
import { fmtDate, today } from '../lib/utils'

const CATEGORIES: AchievementCategory[] = [
  'Certificate',
  'Award',
  'Competition',
  'Workshop',
  'Hackathon',
  'Course',
  'Milestone',
]

interface AchievementForm {
  title: string
  org: string
  date: string
  category: AchievementCategory
  description: string
  link: string
}

const emptyForm = (): AchievementForm => ({
  title: '',
  org: '',
  date: today(),
  category: 'Certificate',
  description: '',
  link: '',
})

export function AchievementsPage({ navigate }: PageProps) {
  const { data, add, patch, remove } = useApp()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<AchievementForm>(emptyForm())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...data.achievements]
      .filter((item) => {
        if (q && !`${item.title} ${item.org} ${item.description ?? ''}`.toLowerCase().includes(q)) return false
        if (category && item.category !== category) return false
        return true
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [data.achievements, query, category])

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm())
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (item: Achievement) => {
    setEditingId(item.id)
    setForm({
      title: item.title,
      org: item.org,
      date: item.date,
      category: item.category,
      description: item.description ?? '',
      link: item.link ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    if (!form.title.trim()) next.title = 'Give the achievement a title.'
    if (!form.org.trim()) next.org = 'Add the issuing organisation.'
    if (!form.date) next.date = 'Choose a date.'
    if (form.link.trim() && !/^https?:\/\//i.test(form.link.trim())) next.link = 'Links must start with http:// or https://'
    setErrors(next)
    if (Object.keys(next).length) return
    const payload = {
      title: form.title.trim(),
      org: form.org.trim(),
      date: form.date,
      category: form.category,
      description: form.description.trim() || undefined,
      link: form.link.trim() || undefined,
    }
    if (editingId) await patch('achievements', editingId, payload)
    else await add('achievements', payload)
    setModalOpen(false)
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Achievement Vault"
        subtitle="Certificates, awards, competitions, workshops, courses and milestones."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Achievement Vault' }]}
        navigate={navigate}
        actions={
          <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
            Add achievement
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {[
          { label: 'Total achievements', value: data.achievements.length },
          { label: 'Certificates', value: data.achievements.filter((a) => a.category === 'Certificate').length },
          { label: 'Awards & competitions', value: data.achievements.filter((a) => a.category === 'Award' || a.category === 'Competition').length },
          { label: 'Workshops & hackathons', value: data.achievements.filter((a) => a.category === 'Workshop' || a.category === 'Hackathon').length },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-line bg-surface p-4">
            <p className="mono-label">{stat.label}</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          items={[{ key: '', label: 'All', count: data.achievements.length }, ...CATEGORIES.slice(0, 3).map((c) => ({ key: c, label: c }))]}
          value={category}
          onChange={setCategory}
        />
        <div className="flex flex-wrap gap-2">
          <SearchInput value={query} onChange={setQuery} placeholder="Search achievements…" className="flex-1 sm:w-56" />
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-40">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {data.achievements.length === 0 ? (
        <Card>
          <EmptyState
            icon={Trophy}
            title="The vault is empty"
            body="Save certificates, awards, hackathon results and completed courses. Build a record you can show later."
            action={
              <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
                Add your first achievement
              </Button>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={Search} title="Nothing matches" body="Try a different search or category." />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => (
            <Card key={item.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-xl border border-line bg-surface-2 p-2 text-accent">
                  <Award size={16} />
                </span>
                <div className="flex">
                  <IconButton label="Edit achievement" onClick={() => openEdit(item)}>
                    <Pencil size={14} />
                  </IconButton>
                  <IconButton label="Delete achievement" onClick={() => setDeleteId(item.id)}>
                    <Trash size={14} />
                  </IconButton>
                </div>
              </div>
              <h3 className="mt-3 text-sm font-medium">{item.title}</h3>
              <p className="mt-0.5 text-[11px] text-faint">
                {item.org} · {fmtDate(item.date)}
              </p>
              {item.description && (
                <p className="mt-2 line-clamp-3 text-[11px] leading-relaxed text-muted">{item.description}</p>
              )}
              <div className="mt-auto flex items-center gap-2 pt-3">
                <Badge tone="violet">{item.category}</Badge>
                {item.link && (
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex items-center gap-1 text-[11px] text-accent hover:underline"
                  >
                    <ExternalLink size={11} /> View
                  </a>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit achievement' : 'Add achievement'}
        footer={
          <>
            <Button onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void submit()}>
              {editingId ? 'Save changes' : 'Add achievement'}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" required error={errors.title} className="sm:col-span-2">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Winner — National coding contest" />
          </Field>
          <Field label="Issuing organisation" required error={errors.org}>
            <Input value={form.org} onChange={(e) => setForm({ ...form, org: e.target.value })} placeholder="College / platform / company" />
          </Field>
          <Field label="Date" required error={errors.date}>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Category">
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as AchievementCategory })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Certificate / proof link" error={errors.link}>
            <Input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="https://…" />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
          </Field>
        </div>
        <p className="mt-3 text-[11px] text-faint">
          Store the certificate itself in the Document Vault under “Certificates”, and link it here.
        </p>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this achievement?"
        body="It will be removed from your portfolio. Any linked document stays in the Document Vault."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void remove('achievements', deleteId)
        }}
      />
    </div>
  )
}
