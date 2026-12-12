import { useMemo, useState } from 'react'
import {
  CalendarDays,
  CircleCheck,
  Code,
  ExternalLink,
  FolderKanban,
  Plus,
  Trash,
  Users,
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
  SearchInput,
  Select,
  Tabs,
  Textarea,
  cx,
} from '../components/ui'
import { isDoneTask } from '../lib/calc'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { Project, ProjectCategory, ProjectStatus } from '../lib/types'
import { countdown, daysUntil, fmtDate, today } from '../lib/utils'

const CATEGORIES: ProjectCategory[] = ['Academic', 'Subject', 'Personal', 'Group', 'Hackathon', 'Research']
const STATUSES: ProjectStatus[] = ['Planning', 'Active', 'On Hold', 'Completed']

const statusTone = (status: ProjectStatus) =>
  status === 'Completed' ? 'ok' : status === 'Active' ? 'accent' : status === 'On Hold' ? 'warn' : 'neutral'

interface ProjectForm {
  name: string
  description: string
  subjectId: string
  category: ProjectCategory
  tech: string
  team: string
  startDate: string
  targetDate: string
  progress: number
  status: ProjectStatus
  repo: string
  demo: string
  docs: string
}

const emptyForm = (): ProjectForm => ({
  name: '',
  description: '',
  subjectId: '',
  category: 'Academic',
  tech: '',
  team: '',
  startDate: today(),
  targetDate: '',
  progress: 0,
  status: 'Planning',
  repo: '',
  demo: '',
  docs: '',
})

const splitList = (value: string) =>
  value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)

export function ProjectsPage({ navigate, param }: PageProps) {
  const { data, add, patch, remove, removeProject } = useApp()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<ProjectForm>(emptyForm())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [milestoneForm, setMilestoneForm] = useState({ title: '', dueDate: '' })
  const [milestoneError, setMilestoneError] = useState('')
  const [taskForm, setTaskForm] = useState({ title: '', deadline: '' })
  const [taskError, setTaskError] = useState('')

  const project = param ? data.projects.find((p) => p.id === param) : undefined
  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...data.projects]
      .filter((p) => {
        if (q && !`${p.name} ${p.description ?? ''} ${p.tech.join(' ')}`.toLowerCase().includes(q)) return false
        if (statusFilter && p.status !== statusFilter) return false
        if (categoryFilter && p.category !== categoryFilter) return false
        return true
      })
      .sort((a, b) => Number(a.status === 'Completed') - Number(b.status === 'Completed') || b.updatedAt - a.updatedAt)
  }, [data.projects, query, statusFilter, categoryFilter])

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm())
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (target: Project) => {
    setEditingId(target.id)
    setForm({
      name: target.name,
      description: target.description ?? '',
      subjectId: target.subjectId ?? '',
      category: target.category,
      tech: target.tech.join(', '),
      team: target.team.join(', '),
      startDate: target.startDate ?? '',
      targetDate: target.targetDate ?? '',
      progress: target.progress,
      status: target.status,
      repo: target.repo ?? '',
      demo: target.demo ?? '',
      docs: target.docs ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    if (!form.name.trim()) next.name = 'A project needs a name.'
    if (form.targetDate && form.startDate && form.targetDate < form.startDate) {
      next.targetDate = 'The target date cannot be before the start date.'
    }
    for (const [key, label] of [
      ['repo', 'Repository'],
      ['demo', 'Demo'],
      ['docs', 'Documentation'],
    ] as const) {
      const value = form[key].trim()
      if (value && !/^https?:\/\//i.test(value)) next[key] = `${label} link must start with http:// or https://`
    }
    setErrors(next)
    if (Object.keys(next).length) return
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      subjectId: form.subjectId || undefined,
      category: form.category,
      tech: splitList(form.tech),
      team: splitList(form.team),
      startDate: form.startDate || undefined,
      targetDate: form.targetDate || undefined,
      progress: form.progress,
      status: form.status,
      repo: form.repo.trim() || undefined,
      demo: form.demo.trim() || undefined,
      docs: form.docs.trim() || undefined,
    }
    if (editingId) await patch('projects', editingId, payload)
    else await add('projects', payload)
    setModalOpen(false)
  }

  if (project) {
    const milestones = data.milestones
      .filter((m) => m.projectId === project.id)
      .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
    const tasks = data.tasks
      .filter((t) => t.projectId === project.id)
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
    const doneMilestones = milestones.filter((m) => m.done).length

    const addMilestone = async () => {
      if (!milestoneForm.title.trim()) {
        setMilestoneError('Give the milestone a title.')
        return
      }
      await add('milestones', {
        projectId: project.id,
        title: milestoneForm.title.trim(),
        dueDate: milestoneForm.dueDate || undefined,
        done: false,
      })
      setMilestoneForm({ title: '', dueDate: '' })
      setMilestoneError('')
    }

    const addTask = async () => {
      if (!taskForm.title.trim() || !taskForm.deadline) {
        setTaskError('A task needs a title and a deadline.')
        return
      }
      await add('tasks', {
        title: taskForm.title.trim(),
        deadline: taskForm.deadline,
        priority: 'Medium',
        status: 'Not Started',
        category: 'Other',
        links: [],
        projectId: project.id,
        subjectId: project.subjectId,
      })
      setTaskForm({ title: '', deadline: '' })
      setTaskError('')
    }

    return (
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title={project.name}
          subtitle={project.description ?? `${project.category} project`}
          crumbs={[{ label: 'Projects', to: 'projects' }, { label: project.name }]}
          navigate={navigate}
          actions={
            <>
              <Button size="sm" icon={FolderKanban} onClick={() => navigate('projects')}>
                All projects
              </Button>
              <Button size="sm" icon={Code} onClick={() => openEdit(project)}>
                Edit project
              </Button>
              <Button size="sm" variant="danger" icon={Trash} onClick={() => setDeleteId(project.id)}>
                Delete
              </Button>
            </>
          }
        />

        <div className="grid gap-3 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Progress" subtitle={`${doneMilestones}/${milestones.length} milestones complete`} />
            <div className="space-y-3 p-4">
              <div className="flex items-center gap-3">
                <Progress value={project.progress} showLabel className="flex-1" />
                <Badge tone={statusTone(project.status)}>{project.status}</Badge>
              </div>
              <input
                aria-label="Project progress"
                type="range"
                min={0}
                max={100}
                step={5}
                value={project.progress}
                onChange={(e) => void patch('projects', project.id, { progress: Number(e.target.value) })}
                className="w-full accent-[var(--color-accent)]"
              />
              <p className="text-[11px] text-faint">
                Drag to update. Progress is your own estimate and feeds the analytics view.
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { label: 'Category', value: project.category },
                  { label: 'Subject', value: subjectName(project.subjectId) ?? 'None' },
                  { label: 'Target date', value: project.targetDate ? fmtDate(project.targetDate) : 'Not set' },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg border border-line bg-surface-2 px-3 py-2">
                    <p className="mono-label">{item.label}</p>
                    <p className="mt-0.5 truncate text-xs">{item.value}</p>
                  </div>
                ))}
              </div>
              {project.tech.length > 0 && (
                <div>
                  <p className="mono-label mb-1.5">Technologies</p>
                  <div className="flex flex-wrap gap-1.5">
                    {project.tech.map((tech) => (
                      <Badge key={tech} tone="accent">
                        {tech}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {project.team.length > 0 && (
                <div>
                  <p className="mono-label mb-1.5">Team</p>
                  <div className="flex flex-wrap gap-1.5">
                    {project.team.map((member) => (
                      <Badge key={member}>
                        <Users size={10} /> {member}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                {[
                  { label: 'Repository', url: project.repo },
                  { label: 'Live demo', url: project.demo },
                  { label: 'Documentation', url: project.docs },
                ]
                  .filter((link) => link.url)
                  .map((link) => (
                    <a
                      key={link.label}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-[11px] text-accent hover:border-line-strong"
                    >
                      <ExternalLink size={11} /> {link.label}
                    </a>
                  ))}
                {!project.repo && !project.demo && !project.docs && (
                  <p className="text-[11px] text-faint">No links saved yet. Add them in Edit project.</p>
                )}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Milestones" subtitle="Track key checkpoints" />
            <div className="space-y-2 p-4">
              {milestones.length === 0 ? (
                <p className="py-4 text-center text-xs text-faint">No milestones yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {milestones.map((milestone) => (
                    <li key={milestone.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2 py-1.5">
                      <button
                        type="button"
                        aria-label="Toggle milestone"
                        onClick={() => void patch('milestones', milestone.id, { done: !milestone.done })}
                        className={cx(
                          'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border',
                          milestone.done ? 'border-ok/60 bg-ok/15 text-ok' : 'border-line-strong text-transparent',
                        )}
                      >
                        <CircleCheck size={9} />
                      </button>
                      <span className={cx('min-w-0 flex-1 truncate text-[11px]', milestone.done && 'text-faint line-through')}>
                        {milestone.title}
                      </span>
                      {milestone.dueDate && (
                        <span className="shrink-0 font-mono text-[9px] text-faint">{fmtDate(milestone.dueDate, false)}</span>
                      )}
                      <IconButton label="Delete milestone" className="h-6 w-6" onClick={() => void remove('milestones', milestone.id)}>
                        <Trash size={11} />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              )}
              <div className="space-y-1.5 border-t border-line pt-2">
                <Input
                  value={milestoneForm.title}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, title: e.target.value })}
                  placeholder="New milestone"
                  className="h-9 text-xs"
                />
                <div className="flex gap-1.5">
                  <Input
                    type="date"
                    value={milestoneForm.dueDate}
                    onChange={(e) => setMilestoneForm({ ...milestoneForm, dueDate: e.target.value })}
                    className="h-9 text-xs"
                  />
                  <Button size="sm" icon={Plus} onClick={() => void addMilestone()}>
                    Add
                  </Button>
                </div>
                {milestoneError && <p className="text-[11px] text-bad">{milestoneError}</p>}
              </div>
            </div>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader title="Project tasks" subtitle={`${tasks.filter((t) => !isDoneTask(t.status)).length} open of ${tasks.length}`} />
            <div className="grid gap-3 p-4 lg:grid-cols-[1.5fr_1fr]">
              <div>
                {tasks.length === 0 ? (
                  <p className="py-4 text-center text-xs text-faint">No tasks linked to this project.</p>
                ) : (
                  <ul className="divide-y divide-line rounded-lg border border-line">
                    {tasks.map((task) => (
                      <li key={task.id} className="flex items-center gap-2 px-3 py-2">
                        <button
                          type="button"
                          aria-label="Toggle task completion"
                          onClick={() =>
                            void patch('tasks', task.id, {
                              status: isDoneTask(task.status) ? 'Not Started' : 'Completed',
                              completedAt: isDoneTask(task.status) ? undefined : Date.now(),
                            })
                          }
                          className={cx(
                            'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border',
                            isDoneTask(task.status) ? 'border-ok/60 bg-ok/15 text-ok' : 'border-line-strong text-transparent',
                          )}
                        >
                          <CircleCheck size={9} />
                        </button>
                        <span className={cx('min-w-0 flex-1 truncate text-xs', isDoneTask(task.status) && 'text-faint line-through')}>
                          {task.title}
                        </span>
                        <span className="font-mono text-[10px] text-faint">{fmtDate(task.deadline, false)}</span>
                        <Badge tone={daysUntil(task.deadline) < 0 && !isDoneTask(task.status) ? 'bad' : 'neutral'}>
                          {countdown(task.deadline)}
                        </Badge>
                        <IconButton label="Delete task" className="h-6 w-6" onClick={() => void remove('tasks', task.id)}>
                          <Trash size={11} />
                        </IconButton>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted">Add a project task</p>
                <Input
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  placeholder="Task title"
                />
                <Input
                  type="date"
                  value={taskForm.deadline}
                  onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}
                />
                {taskError && <p className="text-[11px] text-bad">{taskError}</p>}
                <Button size="sm" variant="primary" icon={Plus} onClick={() => void addTask()}>
                  Add task
                </Button>
              </div>
            </div>
          </Card>
        </div>

        <ProjectModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          form={form}
          setForm={setForm}
          errors={errors}
          editing={Boolean(editingId)}
          submit={submit}
          subjects={data.subjects}
        />

        <ConfirmDialog
          open={Boolean(deleteId)}
          title="Delete this project?"
          body="The project and its milestones will be deleted. Linked tasks stay in Tasks & Assignments."
          onClose={() => setDeleteId(null)}
          onConfirm={() => {
            if (deleteId) {
              void removeProject(deleteId).then(() => navigate('projects'))
            }
          }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Project Laboratory"
        subtitle="Academic, personal, group, hackathon and research projects with milestones."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Projects' }]}
        navigate={navigate}
        actions={
          <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
            New project
          </Button>
        }
      />

      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          items={[
            { key: '', label: 'All', count: data.projects.length },
            { key: 'Active', label: 'Active', count: data.projects.filter((p) => p.status === 'Active').length },
            { key: 'Planning', label: 'Planning', count: data.projects.filter((p) => p.status === 'Planning').length },
            { key: 'Completed', label: 'Completed', count: data.projects.filter((p) => p.status === 'Completed').length },
          ]}
          value={statusFilter}
          onChange={setStatusFilter}
        />
        <div className="flex flex-wrap gap-2">
          <SearchInput value={query} onChange={setQuery} placeholder="Search projects…" className="flex-1 sm:w-56" />
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-40">
            <option value="">All categories</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {data.projects.length === 0 ? (
        <Card>
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            body="Track your mini project, hackathon build or research work with milestones, links and progress."
            action={
              <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
                Create a project
              </Button>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={FolderKanban} title="No projects match" body="Change the filters to see your projects." />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const milestones = data.milestones.filter((m) => m.projectId === item.id)
            const done = milestones.filter((m) => m.done).length
            return (
              <Card key={item.id} className="flex flex-col">
                <div className="flex flex-1 flex-col gap-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => navigate(`projects/${item.id}`)} className="min-w-0 text-left">
                      <h3 className="truncate text-sm font-medium hover:text-accent">{item.name}</h3>
                      <p className="mt-0.5 text-[11px] text-faint">
                        {[item.category, subjectName(item.subjectId)].filter(Boolean).join(' · ')}
                      </p>
                    </button>
                    <Badge tone={statusTone(item.status)}>{item.status}</Badge>
                  </div>
                  {item.description && <p className="line-clamp-2 text-[11px] leading-relaxed text-muted">{item.description}</p>}
                  <Progress value={item.progress} tone="accent" showLabel />
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-faint">
                    <span className="flex items-center gap-1">
                      <CircleCheck size={10} /> {done}/{milestones.length} milestones
                    </span>
                    {item.targetDate && (
                      <span className="flex items-center gap-1">
                        <CalendarDays size={10} /> {fmtDate(item.targetDate, false)}
                      </span>
                    )}
                    {item.team.length > 0 && (
                      <span className="flex items-center gap-1">
                        <Users size={10} /> {item.team.length}
                      </span>
                    )}
                  </div>
                  {item.tech.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {item.tech.slice(0, 4).map((tech) => (
                        <span key={tech} className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] text-muted">
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-auto flex items-center gap-1 border-t border-line pt-2">
                    <Button size="sm" variant="secondary" onClick={() => navigate(`projects/${item.id}`)}>
                      Open project
                    </Button>
                    <div className="ml-auto flex items-center">
                      <IconButton label="Edit project" onClick={() => openEdit(item)}>
                        <Code size={14} />
                      </IconButton>
                      <IconButton label="Delete project" onClick={() => setDeleteId(item.id)}>
                        <Trash size={14} />
                      </IconButton>
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <ProjectModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        form={form}
        setForm={setForm}
        errors={errors}
        editing={Boolean(editingId)}
        submit={submit}
        subjects={data.subjects}
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this project?"
        body="The project and its milestones will be deleted. Linked tasks stay in Tasks & Assignments."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void removeProject(deleteId)
        }}
      />
    </div>
  )
}

function ProjectModal({
  open,
  onClose,
  form,
  setForm,
  errors,
  editing,
  submit,
  subjects,
}: {
  open: boolean
  onClose: () => void
  form: ProjectForm
  setForm: (form: ProjectForm) => void
  errors: Record<string, string>
  editing: boolean
  submit: () => Promise<void>
  subjects: { id: string; name: string }[]
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit project' : 'New project'}
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()}>
            {editing ? 'Save project' : 'Create project'}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Project name" required error={errors.name} className="sm:col-span-2">
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Campus attendance tracker" />
        </Field>
        <Field label="Category">
          <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ProjectCategory })}>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Subject">
          <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
            <option value="">No subject</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Start date">
          <Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
        </Field>
        <Field label="Target completion" error={errors.targetDate}>
          <Input type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} />
        </Field>
        <Field label="Status">
          <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Progress" hint={`${form.progress}%`}>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={form.progress}
            onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
            className="mt-3 w-full accent-[var(--color-accent)]"
          />
        </Field>
        <Field label="Technologies" hint="Comma separated" className="sm:col-span-2">
          <Input value={form.tech} onChange={(e) => setForm({ ...form, tech: e.target.value })} placeholder="React, TypeScript, IndexedDB" />
        </Field>
        <Field label="Team members" hint="Comma separated names" className="sm:col-span-2">
          <Input value={form.team} onChange={(e) => setForm({ ...form, team: e.target.value })} placeholder="You, Teammate A, Teammate B" />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
        </Field>
        <Field label="Repository URL" error={errors.repo}>
          <Input value={form.repo} onChange={(e) => setForm({ ...form, repo: e.target.value })} placeholder="https://github.com/…" />
        </Field>
        <Field label="Live demo URL" error={errors.demo}>
          <Input value={form.demo} onChange={(e) => setForm({ ...form, demo: e.target.value })} placeholder="https://…" />
        </Field>
        <Field label="Documentation URL" error={errors.docs} className="sm:col-span-2">
          <Input value={form.docs} onChange={(e) => setForm({ ...form, docs: e.target.value })} placeholder="https://…" />
        </Field>
      </div>
    </Modal>
  )
}
