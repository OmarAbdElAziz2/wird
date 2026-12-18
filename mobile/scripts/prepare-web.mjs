// Copies the finished web app into the native project's web root and adds the
// native layer on top of it. The web app at the repo root is never modified.
import { cp, copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

const mobileDir = process.cwd()
const repoRoot = path.resolve(mobileDir, '..')
const www = path.join(mobileDir, 'www')
const nativeScript = path.join(mobileDir, 'native', 'wird-native.js')

const distIndex = path.join(repoRoot, 'dist', 'index.html')
const rootIndex = path.join(repoRoot, 'index.html')

await rm(www, { recursive: true, force: true })
await mkdir(www, { recursive: true })

let indexFile
if (existsSync(distIndex)) {
  await cp(path.join(repoRoot, 'dist'), www, { recursive: true })
  indexFile = path.join(www, 'index.html')
  console.log('prepare-web: copied dist/ into www/')
} else if (existsSync(rootIndex)) {
  indexFile = path.join(www, 'index.html')
  await copyFile(rootIndex, indexFile)
  console.log('prepare-web: copied index.html into www/index.html')
} else {
  console.error('prepare-web: no web build found (expected index.html or dist/index.html at the repo root)')
  process.exit(1)
}

// The web app also ships static assets next to index.html (the brand mark and
// favicons live in brand/). Copy every top-level file and folder except the
// things that are not part of the site.
const SKIP = new Set(['.git', '.github', 'mobile', 'node_modules', 'dist', 'index.html', '_config.yml'])
for (const entry of await readdir(repoRoot, { withFileTypes: true })) {
  if (SKIP.has(entry.name) || entry.name.startsWith('.')) continue
  const from = path.join(repoRoot, entry.name)
  const to = path.join(www, entry.name)
  if (entry.isDirectory()) await cp(from, to, { recursive: true })
  else await copyFile(from, to)
  console.log(`prepare-web: copied ${entry.name}`)
}

// The native layer only exists in the app. It adds the branded loading screen,
// reminders, haptics, the back button and the app panel.
if (existsSync(nativeScript)) {
  await copyFile(nativeScript, path.join(www, 'wird-native.js'))
  const html = await readFile(indexFile, 'utf8')
  const tag = '<script src="./wird-native.js"></script>'
  if (html.includes('wird-native.js')) {
    console.log('prepare-web: native layer already present')
  } else {
    const injected = /<\/body>/i.test(html)
      ? html.replace(/<\/body>/i, `  ${tag}\n</body>`)
      : html + `\n${tag}\n`
    await writeFile(indexFile, injected, 'utf8')
    console.log('prepare-web: native layer injected')
  }
} else {
  console.warn('prepare-web: no native/wird-native.js, building the web app as-is')
}
