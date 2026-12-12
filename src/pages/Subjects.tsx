import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  GraduationCap,
  Layers,
  NotebookPen,
  Pencil,
  Plus,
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
  Progress,
  SearchInput,
  Textarea,
  cx,
} from '../components/ui'
import { isDoneTask, subjectAttendance } from '../lib/calc'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { Subject, SubjectModule } from '../lib/types'
import { COLORS, fmtDate, today } from '../lib/utils'

interface SubjectForm {
  name: string
  code: string
  faculty: string
  facultyEmail: string
  credits: string
  semester: string
  target: string
  color: string
  notes: string
}

const emptyForm = (semester = '', target = 75): SubjectForm => ({
  name: '',
  code: '',
  faculty: '',
  facultyEmail: '',
  credits: '4',
  semester,
  target: String(target),
  color: COLORS[0],
  notes: '',
})

export function SubjectsPage({ navigate, param }: PageProps) {
  const { data, settings, add, patch, remove, removeSubject } = useApp()
  const [query, setQuery] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<SubjectForm>(emptyForm(settings.semester, settings.attendanceTarget))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [moduleModal, setModuleModal] = useState(false)
  const [moduleEditingId, setModuleEditingId] = useState<string | null>(null)
  const [moduleForm, setModuleForm] = useState({ title: '', description: '' })
  const [moduleErrors, setModuleErrors] = useState<Record<string, string>>({})
  const [notesDraft, setNotesDraft] = useState<string | null>(null)
  const [expandedModule, setExpandedModule] = useState<string | null>(null)

  const sorted = useMemo(
    () =>
      [...data.subjects].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt - b.createdAt || a.name.localeCompare(b.name),
      ),
    [data.subjects],
  )

  const subject = param ? data.subjects.find((s) => s.id === param) : undefined

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm(settings.semester, settings.attendanceTarget))
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (target: Subject) => {
    setEditingId(target.id)
    setForm({
      name: target.name,
      code: target.code,
      faculty: target.faculty,
      facultyEmail: target.facultyEmail ?? '',
      credits: String(target.credits),
      semester: target.semester,
      target: String(target.target),
      color: target.color,
      notes: target.notes ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const submit = async () => {
    const next: Record<string, string> = {}
    if (!form.name.trim()) next.name = 'A subject needs a name.'
    if (!form.code.trim()) next.code = 'A subject code helps you identify it.'
    const credits = Number(form.credits)
    if (!Number.isFinite(credits) || credits < 0) next.credits = 'Enter a valid credit value.'
    const target = Number(form.target)
    if (!Number.isFinite(target) || target < 0 || target > 100) next.target = 'Target must be between 0 and 100.'
    setErrors(next)
    if (Object.keys(next).length) return
    const payload = {
      name: form.name.trim(),
      code: form.code.trim(),
      faculty: form.faculty.trim(),
      facultyEmail: form.facultyEmail.trim() || undefined,
      credits,
      semester: form.semester.trim() || settings.semester,
      target,
      color: form.color,
      notes: form.notes.trim() || undefined,
      order: editingId ? undefined : sorted.length,
    }
    if (editingId) {
      const { order: _discard, ...rest } = payload
      void _discard
      await patch('subjects', editingId, rest)
    } else {
      await add('subjects', payload)
    }
    setModalOpen(false)
  }

  const moveSubject = async (id: string, direction: -1 | 1) => {
    const index = sorted.findIndex((s) => s.id === id)
    const swap = index + direction
    if (index < 0 || swap < 0 || swap >= sorted.length) return
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].order !== i) await patch('subjects', sorted[i].id, { order: i })
    }
    await patch('subjects', sorted[index].id, { order: swap })
    await patch('subjects', sorted[swap].id, { order: index })
  }

  const openModuleModal = (module?: SubjectModule) => {
    setModuleEditingId(module?.id ?? null)
    setModuleForm({ title: module?.title ?? '', description: module?.description ?? '' })
    setModuleErrors({})
    setModuleModal(true)
  }

  const submitModule = async () => {
    if (!subject) return
    if (!moduleForm.title.trim()) {
      setModuleErrors({ title: 'Give the module a title.' })
      return
    }
    if (moduleEditingId) {
      await patch('modules', moduleEditingId, {
        title: moduleForm.title.trim(),
        description: moduleForm.description.trim() || undefined,
      })
    } else {
      await add('modules', {
        subjectId: subject.id,
        title: moduleForm.title.trim(),
        description: moduleForm.description.trim() || undefined,
        order: data.modules.filter((m) => m.subjectId === subject.id).length,
        completed: false,
      })
    }
    setModuleModal(false)
  }

  const moveModule = async (module: SubjectModule, direction: -1 | 1) => {
    const list = data.modules
      .filter((m) => m.subjectId === module.subjectId)
      .sort((a, b) => a.order - b.order)
    const index = list.findIndex((m) => m.id === module.id)
    const swap = index + direction
    if (swap < 0 || swap >= list.length) return
    await patch('modules', list[index].id, { order: swap })
    await patch('modules', list[swap].id, { order: index })
  }

  if (subject) {
    const modules = data.modules
      .filter((m) => m.subjectId === subject.id)
      .sort((a, b) => a.order - b.order)
    const completedModules = modules.filter((m) => m.completed).length
    const attendance = subjectAttendance(data.attendance, subject.id)
    const tasks = data.tasks.filter((t) => t.subjectId === subject.id)
    const openTasks = tasks.filter((t) => !isDoneTask(t.status))
    const lrs = data.lrs.filter((l) => l.subjectId === subject.id)
    const exams = data.exams.filter((e) => e.subjectId === subject.id)
    const projects = data.projects.filter((p) => p.subjectId === subject.id)
    const labs = data.labs.filter((l) => l.subjectId === subject.id)
    const documents = data.documents.filter((d) => d.subjectId === subject.id)
    const questions = exams.flatMap((e) => e.questions.map((q) => ({ ...q, exam: e.type, date: e.date })))

    return (
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title={subject.name}
          subtitle={`${subject.code}${subject.faculty ? ` · ${subject.faculty}` : ''} · ${subject.credits} credits`}
          crumbs={[{ label: 'Subjects', to: 'subjects' }, { label: subject.code || subject.name }]}
          navigate={navigate}
          actions={
            <>
              <Button size="sm" icon={ArrowLeft} onClick={() => navigate('subjects')}>
                All subjects
              </Button>
              <Button size="sm" icon={Pencil} onClick={() => openEdit(subject)}>
                Edit
              </Button>
              <Button size="sm" variant="danger" icon={Trash} onClick={() => setDeleteId(subject.id)}>
                Delete
              </Button>
            </>
          }
        />

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {[
            {
              label: 'Attendance',
              value: attendance.conducted ? `${attendance.pct.toFixed(1)}%` : '—',
              sub: `${attendance.attended}/${attendance.conducted} classes`,
            },
            {
              label: 'Modules complete',
              value: modules.length ? `${completedModules}/${modules.length}` : '—',
              sub: modules.length ? `${Math.round((completedModules / modules.length) * 100)}% of syllabus` : 'No modules yet',
            },
            { label: 'Open work', value: openTasks.length, sub: `${tasks.length} tasks total` },
            {
              label: 'Records',
              value: lrs.length,
              sub: `${exams.length} exams · ${labs.length} labs`,
            },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-line bg-surface p-4">
              <p className="mono-label">{stat.label}</p>
              <p className="mt-1.5 text-xl font-semibold tabular-nums">{stat.value}</p>
              <p className="mt-0.5 text-[11px] text-muted">{stat.sub}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <Card className="lg:col-span-2">
            <CardHeader
              icon={Layers}
              title="Modules / syllabus"
              subtitle="Expand a module for notes and progress"
              action={
                <Button size="sm" icon={Plus} onClick={() => openModuleModal()}>
                  Add module
                </Button>
              }
            />
            {modules.length === 0 ? (
              <EmptyState
                icon={Layers}
                title="No modules yet"
                body="Break the syllabus into modules. Module completion feeds your analytics and subject progress."
                action={
                  <Button size="sm" icon={Plus} onClick={() => openModuleModal()}>
                    Add first module
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {modules.map((module, index) => (
                  <li key={module.id} className="px-3 py-2.5 sm:px-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void patch('modules', module.id, { completed: !module.completed })}
                        aria-label={module.completed ? 'Mark module incomplete' : 'Mark module complete'}
                        className={cx(
                          'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                          module.completed
                            ? 'border-ok/60 bg-ok/15 text-ok'
                            : 'border-line-strong text-transparent hover:border-ok hover:text-ok',
                        )}
                      >
                        <CircleCheck size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedModule(expandedModule === module.id ? null : module.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className={cx('truncate text-sm', module.completed && 'text-muted')}>
                          {index + 1}. {module.title}
                        </p>
                        {module.description && !expandedModule && (
                          <p className="truncate text-[11px] text-faint">{module.description}</p>
                        )}
                      </button>
                      <div className="flex items-center">
                        <IconButton
                          label="Move module up"
                          className="h-7 w-7"
                          disabled={index === 0}
                          onClick={() => void moveModule(module, -1)}
                        >
                          <ChevronUp size={13} />
                        </IconButton>
                        <IconButton
                          label="Move module down"
                          className="h-7 w-7"
                          disabled={index === modules.length - 1}
                          onClick={() => void moveModule(module, 1)}
                        >
                          <ChevronDown size={13} />
                        </IconButton>
                        <IconButton label="Edit module" className="h-7 w-7" onClick={() => openModuleModal(module)}>
                          <Pencil size={13} />
                        </IconButton>
                        <IconButton
                          label="Delete module"
                          className="h-7 w-7"
                          onClick={() => void remove('modules', module.id)}
                        >
                          <Trash size={13} />
                        </IconButton>
                      </div>
                    </div>
                    {expandedModule === module.id && module.description && (
                      <p className="mt-2 whitespace-pre-wrap pl-6 text-xs leading-relaxed text-muted">
                        {module.description}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader icon={NotebookPen} title="Subject notes" subtitle="Faculty details, classroom, reminders" />
            <div className="p-4">
              <Textarea
                value={notesDraft ?? subject.notes ?? ''}
                onChange={(e) => setNotesDraft(e.target.value)}
                rows={5}
                placeholder="Reference books, faculty consultation hours, lab batch…"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-[10px] text-faint">
                  {subject.facultyEmail ? `Faculty: ${subject.facultyEmail}` : 'No faculty email saved'}
                </p>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={notesDraft === null || notesDraft === (subject.notes ?? '')}
                  onClick={() => {
                    void patch('subjects', subject.id, { notes: notesDraft ?? undefined })
                    setNotesDraft(null)
                  }}
                >
                  Save notes
                </Button>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader icon={CalendarCheck} title="Attendance" subtitle="Classes are only counted when marked" />
            <div className="space-y-2 p-4">
              <Progress value={attendance.pct} showLabel />
              <p className="text-[11px] text-muted">
                {attendance.conducted
                  ? `${attendance.attended} attended, ${attendance.missed} missed. Target ${subject.target || settings.attendanceTarget}%.`
                  : 'No attendance recorded for this subject.'}
              </p>
              <Button size="sm" variant="secondary" onClick={() => navigate('attendance')}>
                Open attendance
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader
              icon={BookOpen}
              title="Assignments & tasks"
              subtitle={`${openTasks.length} open of ${tasks.length}`}
              action={
                <Button size="sm" variant="ghost" onClick={() => navigate('tasks')}>
                  Open
                </Button>
              }
            />
            {tasks.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-faint">No tasks for this subject.</p>
            ) : (
              <ul className="divide-y divide-line">
                {tasks.slice(0, 6).map((task) => (
                  <li key={task.id} className="flex items-center gap-2 px-4 py-2">
                    <span className="min-w-0 flex-1 truncate text-xs">{task.title}</span>
                    <span className="font-mono text-[10px] text-faint">{fmtDate(task.deadline, false)}</span>
                    <Badge tone={isDoneTask(task.status) ? 'ok' : 'warn'}>{task.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              icon={GraduationCap}
              title="Examinations"
              subtitle={`${exams.length} recorded`}
              action={
                <Button size="sm" variant="ghost" onClick={() => navigate('exams')}>
                  Open
                </Button>
              }
            />
            {exams.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-faint">No examinations for this subject.</p>
            ) : (
              <ul className="divide-y divide-line">
                {exams.map((exam) => (
                  <li key={exam.id} className="flex items-center gap-2 px-4 py-2">
                    <span className="min-w-0 flex-1 truncate text-xs">{exam.type}</span>
                    <span className="font-mono text-[10px] text-faint">{fmtDate(exam.date, false)}</span>
                    <Badge tone={exam.result ? 'ok' : 'violet'}>
                      {exam.result ? `${exam.result.marks}/${exam.result.max}` : `${exam.prep}% prep`}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Learning records" subtitle={`${lrs.length} linked`} action={<Button size="sm" variant="ghost" onClick={() => navigate('learning')}>Open</Button>} icon={NotebookPen} />
            {lrs.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-faint">No learning records yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {lrs.map((lr) => (
                  <li key={lr.id} className="flex items-center gap-2 px-4 py-2">
                    <span className="min-w-0 flex-1 truncate text-xs">{lr.title}</span>
                    <Badge tone={lr.status === 'Submitted' ? 'ok' : lr.status === 'Completed' ? 'accent' : 'neutral'}>
                      {lr.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Projects & practicals" subtitle={`${projects.length} projects · ${labs.length} experiments`} icon={Layers} />
            {projects.length + labs.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-faint">No projects or lab experiments linked.</p>
            ) : (
              <ul className="divide-y divide-line">
                {projects.map((project) => (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`projects/${project.id}`)}
                      className="flex w-full items-center gap-2 px-4 py-2 text-left hover:bg-surface-2"
                    >
                      <span className="min-w-0 flex-1 truncate text-xs">{project.name}</span>
                      <span className="font-mono text-[10px] text-faint">{project.progress}%</span>
                    </button>
                  </li>
                ))}
                {labs.map((lab) => (
                  <li key={lab.id} className="flex items-center gap-2 px-4 py-2">
                    <span className="min-w-0 flex-1 truncate text-xs">
                      Exp {lab.number} · {lab.title}
                    </span>
                    <Badge tone={lab.submitted ? 'ok' : 'warn'}>{lab.submitted ? 'Submitted' : 'Pending'}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Important questions" subtitle="Collected from this subject’s exams" icon={CircleCheck} />
            {questions.length === 0 ? (
              <p className="px-4 py-6 text-xs text-center text-faint">Add questions inside an examination.</p>
            ) : (
              <ul className="divide-y divide-line">
                {questions.map((q) => (
                  <li key={q.id} className="flex items-start gap-2 px-4 py-2">
                    <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-accent" />
                    <span className="min-w-0 flex-1 text-[11px] leading-relaxed text-muted">{q.text}</span>
                    <span className="shrink-0 font-mono text-[9px] text-faint">{q.exam}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Study materials" subtitle={`${documents.length} documents`} icon={BookOpen} action={<Button size="sm" variant="ghost" onClick={() => navigate('documents')}>Open</Button>} />
            {documents.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-faint">Upload notes in the Document Vault and link them here.</p>
            ) : (
              <ul className="divide-y divide-line">
                {documents.map((doc) => (
                  <li key={doc.id} className="flex items-center gap-2 px-4 py-2">
                    <span className="min-w-0 flex-1 truncate text-xs">{doc.name}</span>
                    <span className="text-[10px] text-faint">{doc.category}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Modal
          open={moduleModal}
          onClose={() => setModuleModal(false)}
          title={moduleEditingId ? 'Edit module' : 'Add module'}
          size="sm"
          footer={
            <>
              <Button onClick={() => setModuleModal(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => void submitModule()}>
                Save
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <Field label="Module title" required error={moduleErrors.title}>
              <Input
                value={moduleForm.title}
                onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
                placeholder="Module 1 — Introduction to databases"
              />
            </Field>
            <Field label="What it covers">
              <Textarea
                value={moduleForm.description}
                onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })}
                rows={3}
              />
            </Field>
          </div>
        </Modal>

        <SubjectFormModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          form={form}
          setForm={setForm}
          errors={errors}
          editing={Boolean(editingId)}
          submit={submit}
          defaultSemester={settings.semester}
        />

        <ConfirmDialog
          open={Boolean(deleteId)}
          title="Delete this subject?"
          body="Its modules and attendance entries will be removed. Tasks, exams, records, projects and labs stay, but they will no longer have a subject."
          onClose={() => setDeleteId(null)}
          onConfirm={() => {
            if (deleteId) {
              void removeSubject(deleteId).then(() => navigate('subjects'))
            }
          }}
        />
      </div>
    )
  }

  const filtered = sorted.filter((s) =>
    `${s.name} ${s.code} ${s.faculty}`.toLowerCase().includes(query.trim().toLowerCase()),
  )

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Subjects"
        subtitle="Each subject is a workspace for modules, attendance, tasks, records and exams."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Subjects' }]}
        navigate={navigate}
        actions={
          <>
            <SearchInput value={query} onChange={setQuery} placeholder="Search subjects…" className="w-40 sm:w-56" />
            <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
              Add subject
            </Button>
          </>
        }
      />

      {data.subjects.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpen}
            title="No subjects yet"
            body="Add the subjects you are studying this semester. Everything else in CAMPUS//OS connects to them."
            action={
              <Button variant="primary" size="sm" icon={Plus} onClick={openCreate}>
                Add your first subject
              </Button>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={BookOpen} title="No subject matches" body={`No subject matches “${query}”.`} />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item, index) => {
            const modules = data.modules.filter((m) => m.subjectId === item.id)
            const done = modules.filter((m) => m.completed).length
            const attendance = subjectAttendance(data.attendance, item.id)
            const openWork = data.tasks.filter((t) => t.subjectId === item.id && !isDoneTask(t.status)).length
            return (
              <Card key={item.id} className="flex flex-col">
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`subjects/${item.id}`)}
                      className="min-w-0 text-left"
                    >
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} />
                        <span className="truncate text-sm font-medium hover:text-accent">{item.name}</span>
                      </span>
                      <span className="mt-1 block font-mono text-[10px] text-faint">
                        {item.code}
                        {item.faculty ? ` · ${item.faculty}` : ''}
                      </span>
                    </button>
                    <div className="flex flex-col">
                      <IconButton
                        label="Move subject up"
                        className="h-6 w-6"
                        disabled={sorted.findIndex((s) => s.id === item.id) === 0}
                        onClick={() => void moveSubject(item.id, -1)}
                      >
                        <ChevronUp size={12} />
                      </IconButton>
                      <IconButton
                        label="Move subject down"
                        className="h-6 w-6"
                        disabled={sorted.findIndex((s) => s.id === item.id) === sorted.length - 1}
                        onClick={() => void moveSubject(item.id, 1)}
                      >
                        <ChevronDown size={12} />
                      </IconButton>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-faint">Modules</span>
                      <span className="font-mono text-muted">{modules.length ? `${done}/${modules.length}` : '—'}</span>
                    </div>
                    <Progress value={modules.length ? (done / modules.length) * 100 : 0} tone="accent" />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg border border-line bg-surface-2 px-1 py-1.5">
                      <p className="font-mono text-[13px]">{attendance.conducted ? `${attendance.pct.toFixed(0)}%` : '—'}</p>
                      <p className="text-[9px] text-faint">Attendance</p>
                    </div>
                    <div className="rounded-lg border border-line bg-surface-2 px-1 py-1.5">
                      <p className="font-mono text-[13px]">{openWork}</p>
                      <p className="text-[9px] text-faint">Open work</p>
                    </div>
                    <div className="rounded-lg border border-line bg-surface-2 px-1 py-1.5">
                      <p className="font-mono text-[13px]">{item.credits}</p>
                      <p className="text-[9px] text-faint">Credits</p>
                    </div>
                  </div>

                  <div className="mt-auto flex items-center gap-1 border-t border-line pt-2">
                    <Button size="sm" variant="secondary" onClick={() => navigate(`subjects/${item.id}`)}>
                      Open workspace
                    </Button>
                    <div className="ml-auto flex items-center">
                      <IconButton label="Edit subject" onClick={() => openEdit(item)}>
                        <Pencil size={14} />
                      </IconButton>
                      <IconButton label="Delete subject" onClick={() => setDeleteId(item.id)}>
                        <Trash size={14} />
                      </IconButton>
                    </div>
                  </div>
                  <span className="sr-only">Subject {index + 1}</span>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <SubjectFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        form={form}
        setForm={setForm}
        errors={errors}
        editing={Boolean(editingId)}
        submit={submit}
        defaultSemester={settings.semester}
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this subject?"
        body="Its modules and attendance entries will be removed. Tasks, exams, records, projects and labs stay, but they will no longer have a subject."
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) void removeSubject(deleteId)
        }}
      />
    </div>
  )
}

function SubjectFormModal({
  open,
  onClose,
  form,
  setForm,
  errors,
  editing,
  submit,
  defaultSemester,
}: {
  open: boolean
  onClose: () => void
  form: SubjectForm
  setForm: (form: SubjectForm) => void
  errors: Record<string, string>
  editing: boolean
  submit: () => Promise<void>
  defaultSemester: string
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit subject' : 'Add subject'}
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()}>
            {editing ? 'Save changes' : 'Add subject'}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Subject name" required error={errors.name} className="sm:col-span-2">
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Database Management Systems" />
        </Field>
        <Field label="Subject code" required error={errors.code}>
          <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="CS304" />
        </Field>
        <Field label="Credits" error={errors.credits}>
          <Input type="number" min={0} step={0.5} value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} />
        </Field>
        <Field label="Faculty name">
          <Input value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })} placeholder="Prof. Name" />
        </Field>
        <Field label="Faculty email">
          <Input type="email" value={form.facultyEmail} onChange={(e) => setForm({ ...form, facultyEmail: e.target.value })} placeholder="name@college.edu" />
        </Field>
        <Field label="Semester" hint={`Defaults to “${defaultSemester || 'not set'}”`}>
          <Input value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} placeholder="5" />
        </Field>
        <Field label="Minimum attendance target" error={errors.target} hint="Percent. Used for warnings and planning.">
          <Input type="number" min={0} max={100} value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
        </Field>
        <Field label="Colour" className="sm:col-span-2">
          <div className="flex flex-wrap gap-2">
            {COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Use colour ${color}`}
                onClick={() => setForm({ ...form, color })}
                className={cx(
                  'h-7 w-7 rounded-lg border-2 transition-transform',
                  form.color === color ? 'scale-110 border-fg' : 'border-transparent',
                )}
                style={{ background: color }}
              />
            ))}
          </div>
        </Field>
        <Field label="Notes" className="sm:col-span-2" hint="Reference books, consultation hours, classroom.">
          <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} />
        </Field>
        {!form.semester && defaultSemester && <p className="text-[11px] text-faint">Current session: {today()}</p>}
      </div>
    </Modal>
  )
}
