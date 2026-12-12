// Strips files the uploaders refuse (hidden files and source maps) from a build
// output folder. Pass the folder as the first argument; "dist" is the default.
import { readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

function clean(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (name.startsWith('.') || name.endsWith('.map')) {
      rmSync(path, { recursive: true, force: true })
      continue
    }
    if (statSync(path).isDirectory()) clean(path)
  }
}

const target = process.argv[2] ?? 'dist'
clean(new URL(`../${target}`, import.meta.url).pathname)
