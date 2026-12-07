// Copy the compiled client to the main branch's GitHub Pages publishing root.
import { cp, readdir, readFile, unlink } from 'node:fs/promises'
const names = await readdir('dist')
for (const name of names)
  await cp('dist/' + name, name, { recursive: true, force: true })
const current = new Set(await readdir('dist/assets'))
for (const name of await readdir('assets'))
  if (!current.has(name)) await unlink('assets/' + name)
