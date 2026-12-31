#!/usr/bin/env node
import { lstat, readdir, readFile } from 'node:fs/promises'
import { basename, extname, join, relative, resolve } from 'node:path'
import { realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Use the CSS-only form in stylesheets. Plain text can contain paths like a year folder.
const basePattern =
  String.fromCodePoint(0x2014) +
  '|&(?:amp;)*(?:mdash;|#(?:0*8212(?!\\d)|x0*2014(?![a-f\\d]));?)' +
  '|\\\\u(?:2014|\\{0*2014\\})|%[e]2%80%94'
export const banned = new RegExp(basePattern, 'gi')
const cssBanned = new RegExp(basePattern + '|\\\\(?:002014|0?2014(?![a-f\\d]))', 'gi')
const styleExt = new Set(['css', 'less', 'scss', 'sass', 'styl', 'pcss', 'postcss'])
const mixedExt = new Set(['vue', 'svelte', 'html', 'htm', 'astro', 'svg', 'xhtml'])
const outputs = new Set(['dist', 'build', 'coverage', 'out', 'playwright-report', 'test-results'])
const clean = (value) => value.replace(banned, '[replace punctuation]')
const skip = new Set([
  '.git',
  '.svn',
  '.hg',
  'node_modules',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.astro',
  '.angular',
  '.output',
  '.cache',
  '.turbo',
  '.yarn',
  '.pnpm-store',
  '.vite',
  'vendor',
])
const extensions = new Set(
  (
    'html htm xhtml ejs pug njk hbs liquid nunjucks shtml astro vue svelte ' +
    'js mjs cjs jsx ts mts cts tsx css scss sass less styl pcss postcss svg md mdx txt ' +
    'json jsonc xml yml yaml toml csv tsv po pot properties webmanifest graphql gql sql'
  ).split(' '),
)
const generated = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lock',
  'npm-shrinkwrap.json',
])

async function scan(inputs) {
  let files = 0
  let hits = 0
  const seen = new Set()
  async function visit(path, explicit = false) {
    if (seen.has(path)) return
    seen.add(path)
    const info = await lstat(path)
    if (info.isSymbolicLink()) {
      if (explicit) throw Error('Pass an actual file or folder instead of a symbolic link.')
      return
    }
    if (basename(path).match(banned)) {
      hits++
      if (hits <= 50)
        console.error(
          clean(relative(process.cwd(), path) || basename(path)) +
            '  Rename path containing em dash',
        )
    }
    if (info.isDirectory()) {
      const entries = await readdir(path)
      const projectRoot = explicit || entries.includes('package.json')
      for (const name of entries.sort()) {
        if (projectRoot && outputs.has(name)) {
          console.error('Skipped output root: ' + clean(relative(process.cwd(), join(path, name))))
          continue
        }
        if (!skip.has(name) && !generated.has(name) && !name.startsWith('.env')) {
          await visit(join(path, name))
        }
      }
      return
    }
    if (!info.isFile() || (!explicit && !extensions.has(extname(path).slice(1).toLowerCase())))
      return
    const text = await readFile(path, 'utf8')
    if (text.includes('\x00'))
      throw Error('Expected UTF-8 text in ' + relative(process.cwd(), path))
    files++
    const extension = extname(path).slice(1).toLowerCase()
    const cssRanges = mixedExt.has(extension)
      ? [
          ...text.matchAll(
            /<style\b[^>]*>[\s\S]*?<\/style\s*>|\bstyle\s*=\s*(?:"[^"]*"|'[^']*')/gi,
          ),
        ].map((m) => [m.index, m.index + m[0].length])
      : []
    const matcher = styleExt.has(extension) || cssRanges.length ? cssBanned : banned
    let offset = 0
    const lines = text.split(/\r\n?|\n/)
    for (let i = 0; i < lines.length; i++) {
      for (const match of lines[i].matchAll(matcher)) {
        if (
          cssRanges.length &&
          !match[0].match(banned) &&
          !cssRanges.some(
            ([start, end]) => offset + match.index >= start && offset + match.index < end,
          )
        )
          continue
        hits++
        if (hits <= 50)
          console.error(
            [clean(relative(process.cwd(), path)), i + 1, match.index + 1].join(':') +
              '  Replace em dash',
          )
      }
      offset += lines[i].length
      offset += text.startsWith('\r\n', offset) ? 2 : 1
    }
  }
  for (const input of inputs) await visit(resolve(input), true)
  if (!files) throw Error('No source files found. Pass a first-party file or directory.')
  console.log('Copy check: ' + files + ' files, ' + hits + ' matches.')
  process.exitCode = hits ? 1 : 0
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2)
  if (args.includes('--help')) {
    console.log('Usage: node check-copy.mjs [file or directory ...] (default: current directory)')
  } else {
    scan(args.length ? args : ['.']).catch((error) => {
      console.error(clean(error.message))
      process.exitCode = 2
    })
  }
}
