import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm, writeFile, mkdir, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, resolve, relative, basename, sep } from 'node:path'
import { execFileSync } from 'node:child_process'
import { parse } from 'yaml'
import { install } from './install.mjs'

const root = process.cwd()
const skill = join(root, 'skills', 'build-production-website')
const text = (path) => readFile(path, 'utf8')
const skipped = new Set(['node_modules', '.git', 'artifacts', 'dist', '.next', '.astro', 'out'])
async function files(dir) {
  const paths = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (skipped.has(entry.name)) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) paths.push(...(await files(path)))
    else if (entry.isFile()) paths.push(path)
    else throw Error('Unexpected link or special file: ' + relative(root, path))
  }
  return paths
}
const all = await files(root)
const skillFiles = all.filter((p) => p.startsWith(skill + sep))
const meta = parse((await text(join(skill, 'SKILL.md'))).split(/^---\s*$/m)[1])
assert.equal(meta.name, basename(skill))
assert.ok(meta.description.length > 0 && meta.description.length <= 1024)
assert.equal(meta.license, 'MIT')
const pkg = JSON.parse(await text('package.json'))
const lock = JSON.parse(await text('package-lock.json'))
assert.equal(pkg.name, meta.name)
assert.equal(meta.metadata?.version, pkg.version, 'Skill version must match the package')
assert.equal(lock.version, pkg.version)
assert.equal(lock.packages[''].version, pkg.version)
const notes = await text('CHANGELOG.md')
assert.ok(notes.split(/\r?\n/).includes('## ' + pkg.version), 'Add release notes for ' + pkg.version)

// Keep the public directory entry aligned with the skill the CLI installs.
const listing = JSON.parse(await text('skills.sh.json'))
assert.equal(listing.$schema, 'https://skills.sh/schemas/skills.sh.schema.json')
assert.match(meta.name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
assert.ok(!['true', '1'].includes(String(meta.metadata?.internal).trim().toLowerCase()))
assert.ok(!listing.hidden?.includes(meta.name) && !Object.hasOwn(listing.redirects ?? {}, meta.name))
assert.deepEqual(listing.groupings.flatMap((group) => group.skills), [meta.name])
for (const group of listing.groupings) {
  assert.ok(group.title.trim() && group.title.length <= 120)
  assert.ok(group.description.trim() && group.description.length <= 500)
}
const directory = 'https://skills.sh/imdyusuf/build-production-website/' + meta.name
for (const guide of ['README.md', 'docs/install.md']) {
  assert.ok((await text(guide)).includes(directory), 'Missing skills.sh link in ' + guide)
}

assert.equal(await text(join(skill, 'LICENSE')), await text('LICENSE'))
const manifest = parse(await text(join(skill, 'agents/openai.yaml')))
assert.ok(manifest.interface.default_prompt.includes('$' + meta.name))
assert.ok(all.includes(join(skill, manifest.interface.icon_small)))
let links = 0
for (const path of all) {
  const data = await text(path)
  assert.ok(!data.includes(String.fromCharCode(8212)), relative(root, path))
  if (path.endsWith('.mjs') || path.endsWith('.js'))
    execFileSync(process.execPath, ['--check', path])
  if (/\.ya?ml$/.test(path)) parse(data)
  if (!path.endsWith('.md')) continue
  for (const [, target] of data.matchAll(/\]\(([^)]+)\)/g)) {
    if (target.startsWith('https://') || target.startsWith('http://127.0.0.1:4173/')) continue
    const [name, section] = target.split('#')
    const dest = name ? resolve(dirname(path), name) : path
    const allowed = skillFiles.includes(path) ? skillFiles : all
    assert.ok(allowed.includes(dest), 'Broken link in ' + relative(root, path) + ' to ' + target)
    if (section) {
      const md = await text(dest)
      const ids = [...md.matchAll(/^#+ (.+)$/gm)].map((m) =>
        m[1]
          .toLowerCase()
          .replace(/[^a-z0-9 -]/g, '')
          .replaceAll(' ', '-'),
      )
      assert.ok(ids.includes(section), 'Missing heading ' + section)
    }
    links++
  }
}
const ci = parse(await text('.github/workflows/ci.yml'))
assert.deepEqual(ci.permissions, { contents: 'read' })
assert.ok(ci.jobs.verify.steps.some((step) => step.run === 'npm test'))
for (const step of ci.jobs.verify.steps) if (step.uses) assert.match(step.uses, /@[0-9a-f]{40}$/)
execFileSync(process.execPath, [join(skill, 'scripts/check-copy.mjs'), '.'], { stdio: 'inherit' })

const temp = await mkdtemp(join(tmpdir(), 'website-skill-'))
try {
  const installed = await install(temp)
  for (const path of skillFiles)
    assert.deepEqual(await readFile(join(installed, relative(skill, path))), await readFile(path))
  const copy = join(installed, 'SKILL.md')
  await writeFile(copy, 'local edit')
  await assert.rejects(install(temp), /already exists/)
  assert.equal(await text(copy), 'local edit')
  if (process.platform !== 'win32') {
    const fake = join(temp, 'another-project')
    await mkdir(fake)
    await symlink(temp, join(fake, '.agents'), 'dir')
    await assert.rejects(install(fake), /link/)
  }
} finally {
  await rm(temp, { recursive: true, force: true })
}
console.log(
  'Verified',
  skillFiles.length,
  'skill files,',
  links,
  'local links, workflow and safe installation.',
)
