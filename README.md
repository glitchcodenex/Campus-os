# CAMPUS//OS

**Your College Life. Organized. Tracked. Under Control.**

A local-first academic command centre for college students. It tracks attendance,
assignments, exams, subjects, learning records, projects, timetables, labs,
analytics, achievements, documents and daily logs — with no backend, no login and
no external services.

## Run it

```sh
bun install
bun run dev         # http://localhost:3000 (Vite + the Worker in workerd)
bun run typecheck   # tsc --noEmit
bun run test        # DOM smoke test in jsdom (27 checks)
bun run build       # dist/client (assets) + dist/campus_os/index.js (Worker)
bun run build:pages # dist-pages (relative paths, for GitHub Pages)
```

See [DEPLOY.md](DEPLOY.md) to publish with GitHub Pages.

## How it is built

- **React + TypeScript + Tailwind CSS v4**, Lucide icons, Recharts for charts.
- **Dexie / IndexedDB** holds all academic records and uploaded files.
- **localStorage** holds only preferences and the onboarding flag.
- **Service worker + web manifest** give offline loading and installability.
- **JSON export / import** back up every record and stored file, with duplicate
  detection and validation; the Dexie schema is versioned for migrations.

### Key files

| Path | Purpose |
| --- | --- |
| `src/boot/BootSequence.tsx` | Cinematic startup sequence (once per browser session) |
| `src/landing/Landing.tsx` | Information screen after the intro, also at `#/intro` |
| `src/components/Shell.tsx` | Sidebar, top bar, mobile navigation, page routing |
| `src/lib/db.ts` | Dexie schema and settings defaults |
| `src/lib/store.tsx` | Data provider, CRUD, notifications, backup and restore |
| `src/lib/calc.ts` | Attendance maths and target planning |
| `src/lib/types.ts` | All entities |
| `src/pages/*` | One file per module |

## Start-up experience

The start-up has three steps:

1. **Intro.** The brand fades in, the workspace initialises, and the final
   `SYSTEM READY` line appears only when the local records have loaded.
2. **Information.** The introduction screen explains the modules and the
   local-first storage.
3. **Dashboard.** `ENTER DASHBOARD` opens the workspace.

Steps 1 and 2 run once per browser session. The intro can be skipped with
`SKIP INTRO` or Escape, and it can be played again from Settings. A direct link
such as `#/settings` skips both steps and opens Settings at once. With
`prefers-reduced-motion` the sequence shows its final frame and hands over in
under a second.

## Data rules

- Every dashboard number is computed from stored records. Nothing is hardcoded.
- Attendance is only recorded when you save an entry; cancelled classes are
  excluded from the percentage.
- Empty states explain what to add next rather than showing sample records.

## Deploy with Freebuff Sites

`deploy.json` points at the build output. Run `bun run build`, then deploy with
the Sites tool from this directory.
