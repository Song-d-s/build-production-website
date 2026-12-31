import { execFileSync } from 'node:child_process'
import { cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { build } from 'vite'
process.env.NEXT_TELEMETRY_DISABLED = '1'
process.env.ASTRO_TELEMETRY_DISABLED = '1'
const root = 'dist/build-production-website/showcases/'
rmSync('dist', { recursive: true, force: true })
const run = (bin, ...args) =>
  execFileSync(process.execPath, ['node_modules/' + bin, ...args], { stdio: 'inherit' })
run('next/dist/bin/next', 'build', 'studio', '--webpack')
run('astro/bin/astro.mjs', 'build', '--root', 'objects')
await build({ root: 'desk', base: '/build-production-website/showcases/desk/' })
for (const [name, folder] of [
  ['studio', 'out'],
  ['objects', 'dist'],
  ['desk', 'dist'],
])
  cpSync(name + '/' + folder, root + name, { recursive: true })

// Keep the redistribution notices alongside the hosted assets.
const notices = [
  '@fontsource-variable/inter',
  '@fontsource-variable/dm-sans',
  '@fontsource-variable/manrope',
  '@fontsource/instrument-serif',
  'lucide-react',
  'react',
  'react-dom',
  'astro',
  'next',
].map((name) => {
  const license = name === 'next' ? 'license.md' : 'LICENSE'
  return (
    name +
    '\n\n' +
    readFileSync('node_modules/' + name + '/' + license, 'utf8')
      .trim()
      .replace(/[ \t]+$/gm, '')
  )
})
writeFileSync(root + 'licenses.txt', notices.join('\n\n') + '\n')
