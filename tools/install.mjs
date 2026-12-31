#!/usr/bin/env node
// Dependency-free, project-local install. An existing destination always stays intact.
import { cp, lstat, mkdir, realpath, readdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const name = 'build-production-website'
const source = fileURLToPath(new URL('../skills/' + name + '/', import.meta.url))
const locations = new Map([
  ['codex', '.agents'],
  ['claude-code', '.claude'],
  ['cursor', '.agents'],
])
const usage = 'node tools/install.mjs <existing-project-directory> [--agent codex|claude-code|cursor]'

async function checkTree(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) await checkTree(join(dir, entry.name))
    else if (!entry.isFile()) throw Error('The source contains a link or a special file.')
  }
}
export async function install(target, agent = 'codex') {
  if (!locations.has(agent)) throw Error(usage)
  if (!target || target.startsWith('-')) throw Error(usage)
  let dir = await realpath(resolve(target))
  if (!(await lstat(dir)).isDirectory()) throw Error('Select an existing project directory.')
  if (dir === resolve(source) || dir.startsWith(source))
    throw Error('Choose a directory outside the skill.')
  await checkTree(source)
  for (const part of [locations.get(agent), 'skills']) {
    dir = join(dir, part)
    try {
      await mkdir(dir)
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
    }
    if (!(await lstat(dir)).isDirectory())
      throw Error('Install path contains a link or a non-directory.')
  }
  const destination = join(dir, name)
  try {
    await mkdir(destination)
  } catch (e) {
    if (e.code === 'EEXIST')
      throw Error('Destination already exists. Compare and back up local changes before upgrading.')
    throw e
  }
  try {
    for (const file of await readdir(source)) {
      await cp(join(source, file), join(destination, file), {
        recursive: true,
        force: false,
        errorOnExist: true,
      })
    }
  } catch (e) {
    await rm(destination, { recursive: true, force: true })
    throw e
  }
  return destination
}
if (process.argv[1] && pathToFileURL(await realpath(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2)
  if (args.length === 1 && args[0] === '--help') console.log(usage)
  else if (args.length !== 1 && !(args.length === 3 && args[1] === '--agent')) {
    console.error(usage)
    process.exitCode = 2
  } else
    try {
      console.log('Installed in', await install(args[0], args[2]))
    } catch (e) {
      console.error(e.message)
      process.exitCode = 1
    }
}
