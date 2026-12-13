// DOM-level smoke test: renders the real app in jsdom with fake IndexedDB.
import { JSDOM } from 'jsdom'
import 'fake-indexeddb/auto'

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
})

const g = globalThis as unknown as Record<string, unknown>
const w = dom.window as unknown as Record<string, unknown>
g.window = dom.window
g.document = dom.window.document
g.navigator = dom.window.navigator
g.location = dom.window.location
g.history = dom.window.history
g.localStorage = dom.window.localStorage
g.sessionStorage = dom.window.sessionStorage
g.HTMLElement = dom.window.HTMLElement
g.HTMLInputElement = dom.window.HTMLInputElement
g.HTMLTextAreaElement = dom.window.HTMLTextAreaElement
g.HTMLSelectElement = dom.window.HTMLSelectElement
g.Element = dom.window.Element
g.Node = dom.window.Node
g.Event = dom.window.Event
g.MouseEvent = dom.window.MouseEvent
g.KeyboardEvent = dom.window.KeyboardEvent
g.getComputedStyle = dom.window.getComputedStyle
g.requestAnimationFrame = (cb: (t: number) => void) => setTimeout(() => cb(Date.now()), 16)
g.cancelAnimationFrame = (id: number) => clearTimeout(id)
g.scrollTo = () => {}
g.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })
w.scrollTo = () => {}
w.matchMedia = g.matchMedia
g.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
g.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
g.IS_REACT_ACT_ENVIRONMENT = true

const React = await import('react')
const { createRoot } = await import('react-dom/client')
const { App } = await import('../src/App')
const { DataProvider } = await import('../src/lib/store')
const { db } = await import('../src/lib/db')

const results: string[] = []
const check = (label: string, ok: boolean, extra = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'} ${label}${extra ? ` — ${extra}` : ''}`)
}
const text = () => document.body.textContent ?? ''
const wait = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms))
const waitFor = async (predicate: () => boolean, ms = 4000) => {
  const start = Date.now()
  while (Date.now() - start < ms) {
    if (predicate()) return true
    await wait(60)
  }
  return false
}

const click = async (label: string, exact = false) => {
  const matches = (root: ParentNode) =>
    Array.from(root.querySelectorAll('button')).find((button) => {
      const content = (button.textContent ?? '').trim()
      return exact ? content === label : content.includes(label)
    })
  const dialog = document.querySelector('[role="dialog"]')
  const target = (dialog ? matches(dialog) : undefined) ?? matches(document)
  if (!target) throw new Error(`No button matches “${label}”`)
  target.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await wait(80)
  return target
}

const setValue = async (element: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  const proto = Object.getPrototypeOf(element)
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  await wait(30)
}

const dialogInputs = () => Array.from(document.querySelectorAll('[role="dialog"] input')) as HTMLInputElement[]

let root = createRoot(document.getElementById('root')!)
const render = async () => {
  await React.act(async () => {
    root.render(React.createElement(DataProvider, null, React.createElement(App)))
  })
  await wait(200)
}

await render()
check('boot sequence shows', await waitFor(() => text().includes('INITIALIZING CAMPUS//OS')))
check(
  'boot shows the brand and tagline',
  text().includes('YOUR PERSONAL ACADEMIC COMMAND CENTRE') && text().includes('Everything academic. One system.'),
)
check('boot offers a way out', Boolean(Array.from(document.querySelectorAll('button')).find((b) => /skip intro/i.test(b.textContent ?? ''))))
await click('SKIP INTRO')
check(
  'information screen follows the intro',
  await waitFor(() => text().includes('Take Control of') && text().includes('ENTER DASHBOARD')),
)
check('boot overlay is gone', !document.querySelector('[aria-label="CAMPUS//OS is starting"]'))
await click('ENTER DASHBOARD')
check('dashboard opens after ENTER DASHBOARD', await waitFor(() => text().includes('Start your command centre')))

// ---- Add a subject through the form ----
await click('Subjects')
check('subjects page', await waitFor(() => text().includes('Each subject is a workspace')))
await click('Add subject')
check('subject dialog opens', await waitFor(() => Boolean(document.querySelector('[role="dialog"]'))))
const inputs = dialogInputs()
// order: name, code, credits, faculty, email, semester, target
await setValue(inputs[0], 'Database Management Systems')
await setValue(inputs[1], 'CS304')
await setValue(inputs[3], 'Prof. Rao')
await click('Add subject')
check('subject saved', await waitFor(() => text().includes('CS304')))
const subjectRows = await db.subjects.toArray()
check('subject persisted to IndexedDB', subjectRows.length === 1, `${subjectRows.length} row(s)`)

// ---- Mark attendance ----
await click('Attendance')
check('attendance page', await waitFor(() => text().includes('Classes are only counted when you mark them')))
await click('Mark attendance')
const attInputs = dialogInputs()
const sessionInput = attInputs.find((input) => input.placeholder === 'Period 1')
if (!sessionInput) throw new Error('session input missing')
await setValue(sessionInput, 'Period 1')
await click('Save entry')
check('attendance saved', await waitFor(() => text().includes('100.0%')))
const sessions = await db.attendance.toArray()
check('attendance persisted', sessions.length === 1, JSON.stringify(sessions.map((s) => s.status)))

// ---- Create a task ----
await click('Tasks & Assignments')
check('tasks page', await waitFor(() => text().includes('No academic work recorded')))
await click('New task')
const taskInputs = dialogInputs()
await setValue(taskInputs[0], 'DBMS record — Normalization')
const dateInput = taskInputs.find((input) => input.type === 'date' && !input.value)
if (dateInput) await setValue(dateInput, '2026-12-15')
await click('Create task')
check('task saved', await waitFor(() => text().includes('DBMS record')))
const tasks = await db.tasks.toArray()
check('task persisted', tasks.length === 1, tasks[0]?.deadline)

// ---- Dashboard recalculates from stored data ----
await click('Overview')
check('dashboard shows attendance metric', await waitFor(() => text().includes('100.0%')))
check('dashboard shows pending assignment', text().includes('Pending assignments'))

// ---- Learning record ----
await click('Learning Records')
await wait(300)
check('learning page', text().includes('Six structured sections'))
await click('New learning record')
const lrInputs = dialogInputs()
await setValue(lrInputs[0], 'Unit 3 — Normalization')
const topicInput = lrInputs.find((input) => input.placeholder === 'Add a topic…')
if (topicInput) await setValue(topicInput, '1NF removes repeating groups')
await click('Add')
await click('Create record')
check('learning record saved', await waitFor(() => text().includes('Unit 3 — Normalization')))
const lrs = await db.lrs.toArray()
check('learning record persisted', lrs.length === 1, `${lrs[0]?.sections.concepts.length} concept topic(s)`)

// ---- Analytics (recharts) ----
await click('Academic Analytics')
await wait(800)
check('analytics renders', text().includes('Subject-wise attendance') && !text().includes('Analytics need records'))

// ---- Reload: unmount and mount again to prove persistence ----
await React.act(async () => {
  root.unmount()
})
await wait(200)
root = createRoot(document.getElementById('root')!)
await render()
check('boot does not replay in the same session', !text().includes('INITIALIZING CAMPUS//OS'))
check('app restores session after remount', await waitFor(() => text().includes('100.0%')))
check('information screen does not return in the same session', !text().includes('ENTER DASHBOARD'))

// ---- Backup export shape ----
const { makeBackup } = await import('../src/lib/backup')
const store = await db.subjects.toArray()
const backup = makeBackup(
  {
    subjects: store,
    modules: [],
    attendance: await db.attendance.toArray(),
    tasks: await db.tasks.toArray(),
    events: [],
    exams: [],
    lrs: await db.lrs.toArray(),
    projects: [],
    milestones: [],
    timetable: [],
    labs: [],
    achievements: [],
    documents: [],
    logs: [],
    notifications: [],
    revisionTopics: [],
    revisionResources: [],
    revisionTasks: [],
    revisionSessions: [],
    revisionCycles: [],
  },
  {
    name: 'Test Student',
    college: 'Test College',
    department: '',
    degree: '',
    branch: '',
    academicYear: '2026–27',
    semester: '5',
    attendanceTarget: 75,
    revisionTarget: 3,
    theme: 'dark',
    widgets: { stats: true, priorities: true, timetable: true, deadlines: true, exams: true, subjects: true, projects: true, events: true, recent: true, revision: true },
    notify: { deadlines: true, exams: true, events: true, attendance: true, lr: true, milestones: true },
    browserNotifications: false,
    onboarded: true,
  },
  [],
)
check('backup contains records', backup.data.subjects.length === 1 && backup.data.attendance.length === 1)
check('backup is versioned', backup.app === 'campus-os' && backup.version === 2)

// ---- REVISION//HUB ----
await click('Revision Hub')
check('revision hub opens', await waitFor(() => text().includes('REVISION//HUB')))
check('revision hub shows streak cards', text().includes('Current streak') && text().includes('Longest streak'))
await click('Modules')
check('revision module manager opens', await waitFor(() => text().includes('Add subject')))
check(
  'existing subject appears in the hub',
  await waitFor(() => text().includes('Database Management Systems')),
  text().slice(0, 40),
)

// Streak engine: local dates, no duplicates, current streak survives today.
const { streakStats, validateResourceUrl, isDuplicateSession } = await import('../src/lib/revision')
const { today, addDays } = await import('../src/lib/utils')
const stamp = Date.now()
const makeSession = (date: string) => ({
  id: date + Math.random(),
  createdAt: stamp,
  updatedAt: stamp,
  date,
  cycle: 'first' as const,
  topicIds: ['t1'],
  startedAt: stamp,
  completed: true,
})
const streakA = streakStats([
  makeSession(addDays(today(), -2)),
  makeSession(addDays(today(), -1)),
  makeSession(today()),
  makeSession(today()),
])
check('streak counts one day once', streakA.totalDays === 3 && streakA.current === 3, `${streakA.totalDays}/${streakA.current}`)
const streakB = streakStats([makeSession(addDays(today(), -3)), makeSession(addDays(today(), -2))])
check('missed day resets the current streak', streakB.longest === 2 && streakB.current === 0)
const streakC = streakStats([makeSession(addDays(today(), -1))])
check('yesterday keeps the streak alive today', streakC.current === 1)
check('bad resource URLs are rejected', Boolean(validateResourceUrl('not a url')) && Boolean(validateResourceUrl('javascript:alert(1)')))
check('Drive share links are accepted', validateResourceUrl('https://drive.google.com/drive/folders/abc') === null)
check(
  'duplicate sessions are blocked',
  isDuplicateSession(
    [{ ...makeSession(today()), moduleId: 'm1', topicIds: ['t1'], endedAt: stamp } as never],
    { moduleId: 'm1', topicIds: ['t1'], at: stamp + 20000 },
  ),
)

console.log(results.join('\n'))
const failures = results.filter((line) => line.startsWith('FAIL'))
console.log(`\n${results.length - failures.length}/${results.length} checks passed`)
if (failures.length) process.exitCode = 1
