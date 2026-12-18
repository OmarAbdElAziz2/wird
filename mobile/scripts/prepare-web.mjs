// Copies the finished web app into the native project's web root.
// The web app is built at the repo root (index.html, or dist/ if the build
// ever becomes multi-file). Nothing here edits the web app.
import { cp, copyFile, mkdir, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

const mobileDir = process.cwd()
const repoRoot = path.resolve(mobileDir, '..')
const www = path.join(mobileDir, 'www')

const distIndex = path.join(repoRoot, 'dist', 'index.html')
const rootIndex = path.join(repoRoot, 'index.html')

await rm(www, { recursive: true, force: true })
await mkdir(www, { recursive: true })

if (existsSync(distIndex)) {
  await cp(path.join(repoRoot, 'dist'), www, { recursive: true })
  console.log('prepare-web: copied dist/ into www/')
} else if (existsSync(rootIndex)) {
  await copyFile(rootIndex, path.join(www, 'index.html'))
  console.log('prepare-web: copied index.html into www/index.html')
} else {
  console.error('prepare-web: no web build found (expected index.html or dist/index.html at the repo root)')
  process.exit(1)
}
