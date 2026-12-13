import type { DataState } from './data'

export interface SearchHit {
  category: string
  title: string
  sub?: string
  route: string
}

const has = (value: string | undefined, q: string) => (value ?? '').toLowerCase().includes(q)

export function searchAll(data: DataState, rawQuery: string): { category: string; hits: SearchHit[] }[] {
  const q = rawQuery.trim().toLowerCase()
  if (q.length < 2) return []
  const subjectName = (id?: string) => data.subjects.find((s) => s.id === id)?.name

  const groups: { category: string; hits: SearchHit[] }[] = [
    {
      category: 'Subjects',
      hits: data.subjects
        .filter((s) => has(s.name, q) || has(s.code, q) || has(s.faculty, q))
        .map((s) => ({ category: 'Subjects', title: s.name, sub: s.code, route: `subjects/${s.id}` })),
    },
    {
      category: 'Tasks & Assignments',
      hits: data.tasks
        .filter((t) => has(t.title, q) || has(t.description, q) || has(t.faculty, q) || has(t.notes, q))
        .map((t) => ({
          category: 'Tasks & Assignments',
          title: t.title,
          sub: `${t.category}${t.subjectId ? ` · ${subjectName(t.subjectId)}` : ''} · ${t.status}`,
          route: 'tasks',
        })),
    },
    {
      category: 'Learning Records',
      hits: data.lrs
        .filter(
          (l) =>
            has(l.title, q) ||
            Object.values(l.sections)
              .flat()
              .some((topic) => has(topic.text, q)),
        )
        .map((l) => ({
          category: 'Learning Records',
          title: l.title,
          sub: `${l.status}${l.subjectId ? ` · ${subjectName(l.subjectId)}` : ''}`,
          route: 'learning',
        })),
    },
    {
      category: 'Projects',
      hits: data.projects
        .filter((p) => has(p.name, q) || has(p.description, q) || p.tech.some((t) => has(t, q)))
        .map((p) => ({
          category: 'Projects',
          title: p.name,
          sub: `${p.category} · ${p.status}`,
          route: `projects/${p.id}`,
        })),
    },
    {
      category: 'Events',
      hits: data.events
        .filter((e) => has(e.title, q) || has(e.description, q) || has(e.location, q))
        .map((e) => ({ category: 'Events', title: e.title, sub: `${e.type} · ${e.date}`, route: 'calendar' })),
    },
    {
      category: 'Examinations',
      hits: data.exams
        .filter((e) => has(e.title, q) || has(e.syllabus, q) || has(e.venue, q))
        .map((e) => ({
          category: 'Examinations',
          title: `${e.type}${e.subjectId ? ` · ${subjectName(e.subjectId)}` : e.title ? ` · ${e.title}` : ''}`,
          sub: e.date,
          route: 'exams',
        })),
    },
    {
      category: 'Documents',
      hits: data.documents
        .filter((d) => has(d.name, q) || has(d.notes, q))
        .map((d) => ({ category: 'Documents', title: d.name, sub: d.category, route: 'documents' })),
    },
    {
      category: 'Daily Logs',
      hits: data.logs
        .filter(
          (l) =>
            has(l.topics, q) ||
            has(l.classes, q) ||
            has(l.assigned, q) ||
            has(l.completed, q) ||
            has(l.announcements, q) ||
            has(l.discussions, q) ||
            has(l.remember, q) ||
            has(l.tomorrow, q),
        )
        .map((l) => ({
          category: 'Daily Logs',
          title: l.date,
          sub: l.topics.slice(0, 90) || l.classes.slice(0, 90),
          route: 'logs',
        })),
    },
    {
      category: 'Revision modules',
      hits: data.modules
        .filter((m) => has(m.title, q) || has(m.description, q))
        .map((m) => ({
          category: 'Revision modules',
          title: m.title,
          sub: `${subjectName(m.subjectId) ?? 'No subject'} · module checklist`,
          route: `revision/${m.id}`,
        })),
    },
    {
      category: 'Revision plans',
      hits: data.revisionTasks
        .filter((t) => has(t.title, q) || has(t.notes, q))
        .map((t) => ({
          category: 'Revision plans',
          title: t.title,
          sub: `${t.date} · ${t.priority}${t.subjectId ? ` · ${subjectName(t.subjectId)}` : ''}`,
          route: 'revision',
        })),
    },
    {
      category: 'Revision resources',
      hits: data.revisionResources
        .filter((r) => has(r.title, q) || has(r.description, q) || has(r.url, q))
        .map((r) => ({
          category: 'Revision resources',
          title: r.title,
          sub: `${r.category} · ${data.modules.find((m) => m.id === r.moduleId)?.title ?? 'Module'}`,
          route: 'revision',
        })),
    },
    {
      category: 'Achievements',
      hits: data.achievements
        .filter((a) => has(a.title, q) || has(a.org, q))
        .map((a) => ({ category: 'Achievements', title: a.title, sub: `${a.category} · ${a.org}`, route: 'achievements' })),
    },
  ]

  return groups.filter((group) => group.hits.length > 0)
}
