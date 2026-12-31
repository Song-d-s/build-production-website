#!/usr/bin/env node
// Read metadata and entry names only. Never load application code or run project tasks.
import { lstat, readFile, readdir, realpath } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const locks = new Map([
  ['package-lock.json', 'npm'],
  ['npm-shrinkwrap.json', 'npm'],
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
  ['deno.lock', 'deno'],
])
const families = [
  ['next', 'next', 'react-next'],
  ['nuxt', 'nuxt', 'vue-nuxt'],
  ['@sveltejs/kit', 'sveltekit', 'svelte-astro'],
  ['astro', 'astro', 'svelte-astro'],
  ['@angular/core', 'angular', 'angular'],
  ['react', 'react', 'react-next'],
  ['vue', 'vue', 'vue-nuxt'],
  ['svelte', 'svelte', 'svelte-astro'],
]
const configNames = {
  next: 'next',
  nuxt: 'nuxt',
  sveltekit: 'svelte',
  astro: 'astro',
  svelte: 'svelte',
}
const commands = new Set([
  'dev',
  'start',
  'serve',
  'preview',
  'build',
  'generate',
  'export',
  'lint',
  'lint:check',
  'format:check',
  'typecheck',
  'type-check',
  'check:types',
  'check',
  'test',
  'test:unit',
  'test:e2e',
  'e2e',
  'test:ci',
  'build:prod',
])
const jsonObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value)
async function exists(path) {
  try {
    return await lstat(path)
  } catch (e) {
    if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw e
  }
}
async function manifest(path) {
  const info = await exists(path)
  if (!info) return {}
  if (!info.isFile() || info.size > 2_000_000)
    throw Error('Expected a regular package manifest up to 2 MB.')
  let data
  try {
    data = JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''))
  } catch {
    throw Error('Could not read valid package.json. Inspect the manifest locally.')
  }
  if (!jsonObject(data)) throw Error('Invalid package.json structure.')
  return data
}

async function projectChain(dir) {
  const chain = []
  for (let i = 0; i < 12; i++) {
    if (i > 0 && dirname(dir) === dir) break
    const names = new Set(await readdir(dir))
    const pkg = names.has('package.json') ? await manifest(join(dir, 'package.json')) : {}
    const workspace = Boolean(
      pkg.workspaces ||
        names.has('pnpm-workspace.yaml') ||
        names.has('nx.json') ||
        names.has('lerna.json'),
    )
    if (i === 0 || workspace) chain.push({ dir, names, pkg, workspace })
    if (names.has('.git') || dirname(dir) === dir) break
    dir = dirname(dir)
  }
  return chain
}

function declared(spec) {
  if (typeof spec !== 'string') return null
  if (!spec || spec.length > 64 || !/^[0-9v~^<>=xX* .|+-]+$/.test(spec)) return 'custom'
  return spec
}
async function version(chain, key) {
  for (const { dir } of chain) {
    const path = join(dir, 'node_modules', key, 'package.json')
    try {
      const data = await manifest(path)
      if (
        data.name === key &&
        typeof data.version === 'string' &&
        /^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(data.version)
      )
        return data.version
    } catch {
      return null
    }
  }
  return null
}
async function entries(dir, names) {
  const result = []
  for (const name of [
    'index.html',
    'index.js',
    'index.ts',
    'angular.json',
    'tsconfig.json',
    'jsconfig.json',
    'src',
    'app',
    'pages',
    'public',
    'index.astro',
    'app.vue',
    'App.vue',
    'App.svelte',
    'server',
  ]) {
    if (names.has(name)) result.push(name)
  }
  for (const sub of ['src', 'app', 'apps', 'packages']) {
    if (!names.has(sub) || !(await exists(join(dir, sub)))?.isDirectory()) continue
    for (const f of await readdir(join(dir, sub), { withFileTypes: true })) {
      if (sub === 'apps' || sub === 'packages') {
        if (f.isDirectory() && (await exists(join(dir, sub, f.name, 'package.json')))?.isFile())
          result.push(sub + '/*/package.json')
      } else if (
        /^(?:main|app|index|layout|page|App|bootstrap)\.(?:[cm]?[jt]sx?|astro|vue|html|svelte)$/.test(
          f.name,
        ) ||
        ['app', 'pages', 'routes'].includes(f.name)
      )
        result.push(sub + '/' + f.name)
    }
  }
  for (const name of names)
    if (/^(?:next|nuxt|svelte|astro|vite|angular|webpack)\.config\.[cm]?[jt]s$/.test(name))
      result.push(name)
  return [...new Set(result)].sort()
}

export async function inspectStack(directory = '.') {
  const dir = await realpath(resolve(directory))
  const chain = await projectChain(dir)
  const { names, pkg, workspace } = chain[0]
  const signals = await entries(dir, names)
  const dependencies = { ...pkg.peerDependencies, ...pkg.devDependencies, ...pkg.dependencies }
  const has = (key) => Object.hasOwn(dependencies, key)
  const warnings = []
  const metadata = []
  const managers = new Set()
  for (const level of chain) {
    const declaredManager =
      typeof level.pkg.packageManager === 'string'
        ? level.pkg.packageManager.match(/^(npm|yarn|pnpm|bun|deno)(?:@|$)/)?.[1]
        : null
    if (declaredManager) managers.add(declaredManager)
    const found = [...locks.keys()].filter((k) => level.names.has(k))
    for (const file of found) managers.add(locks.get(file))
    if (declaredManager || found.length || level.workspace) {
      metadata.push({
        scope: relative(dir, level.dir).split(sep).join('/') || '.',
        workspace: level.workspace,
        manager: declaredManager || null,
        locks: found,
      })
    }
  }
  const projectType =
    signals.some((s) => s.includes('/*/')) ||
    (workspace &&
      !signals.some((s) => s.startsWith('src/') || s.startsWith('app/') || s === 'index.html'))
      ? 'workspace'
      : 'project'
  if (projectType === 'workspace')
    warnings.push(
      'Identify the target package and inspect it separately. Root tools can serve multiple applications.',
    )
  if (managers.size > 1)
    warnings.push(
      'Conflicting package managers. Check workspace ownership and CI before installing anything.',
    )
  if (!managers.size && names.has('package.json'))
    warnings.push('No package manager evidence found. Inspect project instructions and CI.')
  const candidates = []
  for (const [key, name, guide] of families) {
    if (!has(key)) continue
    if (name === 'react' && has('react-native') && !has('react-dom') && !has('react-native-web'))
      continue
    if (
      (name === 'react' && has('next')) ||
      (name === 'vue' && has('nuxt')) ||
      (name === 'svelte' && has('@sveltejs/kit'))
    )
      continue
    if (has('astro') && ['react', 'vue', 'svelte'].includes(name) && has('@astrojs/' + name))
      continue
    const config = signals.filter((v) =>
      name === 'angular'
        ? v === 'angular.json'
        : configNames[name] && v.startsWith(configNames[name] + '.config.'),
    )
    candidates.push({
      name,
      dependency: key,
      declared: declared(dependencies[key]),
      installed: await version(chain, key),
      config,
      guide: 'references/' + guide + '.md',
    })
  }
  const tsConfig = names.has('tsconfig.json')
  const tsEntry = signals.some((s) => /\.[cm]?tsx?$/.test(s) && !s.includes('.config.'))
  const jsEntry = signals.some((s) => /\.[cm]?jsx?$/.test(s) && !s.includes('.config.'))
  const language = tsEntry
    ? 'typescript-entry'
    : tsConfig
      ? 'typescript-config'
      : jsEntry
        ? 'javascript-entry'
        : 'inspect-source'
  const flags = {
    typescriptConfig: tsConfig,
    typescriptDependency: has('typescript'),
    javascriptEntry: jsEntry,
    typescriptEntry: tsEntry,
  }
  const scripts = jsonObject(pkg.scripts)
    ? Object.keys(pkg.scripts)
        .filter(
          (k) => commands.has(k) && typeof pkg.scripts[k] === 'string' && pkg.scripts[k].trim(),
        )
        .sort()
    : []
  const missing = candidates.filter((item) => !item.installed)
  if (missing.length)
    warnings.push(
      'At least one installed version is unknown. Check the app lockfile or package manager before selecting version-specific APIs.',
    )
  if (candidates.length > 1)
    warnings.push('Multiple framework candidates. Resolve the active entry point before editing.')
  if (has('react-native') && !has('react-dom'))
    warnings.push('Confirm that the target is a web app before applying browser guidance.')
  const knownDeps = [
    'vite',
    'typescript',
    'react',
    'react-dom',
    'vue',
    'svelte',
    '@angular/cli',
    '@angular/build',
    '@sveltejs/adapter-static',
    '@sveltejs/adapter-node',
    '@astrojs/react',
    '@astrojs/vue',
    '@astrojs/svelte',
    'vue-tsc',
    'svelte-check',
  ]
  const tools = {}
  for (const key of knownDeps)
    if (has(key))
      tools[key] = { declared: declared(dependencies[key]), installed: await version(chain, key) }
  const hasRoot = (folder) => signals.includes(folder) || signals.includes('src/' + folder)
  if (hasRoot('app') && hasRoot('pages') && has('next'))
    warnings.push('Both app and pages folders exist. Check which router owns each URL.')
  if (metadata.filter((m) => m.locks.length).length > 1)
    warnings.push(
      'More than one lockfile scope. Identify the deployment root before resolving dependencies.',
    )
  const empty = !names.has('package.json') && signals.length === 0
  const selection =
    projectType === 'workspace'
      ? 'choose-package'
      : candidates.length > 1
        ? 'mixed'
        : candidates[0]?.name ||
          (empty
            ? 'no-project-evidence'
            : signals.includes('index.html')
              ? 'html-entry'
              : 'unclassified')
  return {
    selection,
    language,
    flags,
    candidates,
    tools,
    signals,
    scripts,
    packageManager: managers.size === 1 ? [...managers][0] : null,
    packageEvidence: metadata,
    guidance: ['references/javascript-typescript.md', ...new Set(candidates.map((c) => c.guide))],
    warnings,
  }
}
if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  try {
    const { positionals, values } = parseArgs({
      allowPositionals: true,
      options: { help: { type: 'boolean' } },
    })
    if (values.help)
      console.log(
        'Usage: node inspect-stack.mjs [app-directory]\nRead-only hints. Inspect the selected package and its actual entry points before choosing a stack.',
      )
    else {
      if (positionals.length > 1) throw Error('Pass one application folder at a time.')
      console.log(JSON.stringify(await inspectStack(positionals[0]), null, 2))
    }
  } catch (error) {
    console.error(error.code ? 'Cannot inspect project (' + error.code + ').' : error.message)
    process.exitCode = 2
  }
}
