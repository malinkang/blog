import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
const source = args.find((argument) => argument.startsWith('--source='))?.slice('--source='.length)
const generatedPath = args
  .find((argument) => argument.startsWith('--generated='))
  ?.slice('--generated='.length)
const outputPath =
  args.find((argument) => argument.startsWith('--output='))?.slice('--output='.length) ??
  'data/notion-diary.json'
const allowEmpty = args.includes('--allow-empty')

if (!source || !generatedPath) {
  console.error('Usage: node scripts/merge-notion-snapshot.mjs --source=<id> --generated=<file>')
  process.exit(1)
}

function parseEntries(value, label) {
  if (!Array.isArray(value)) throw new Error(`${label} must contain an array of entries`)
  return value.filter(
    (entry) =>
      entry &&
      typeof entry === 'object' &&
      typeof entry.id === 'string' &&
      typeof entry.source === 'string',
  )
}

const currentEntries = parseEntries(
  JSON.parse(await readFile(resolve(outputPath), 'utf8')),
  outputPath,
)
const generatedEntries = parseEntries(
  JSON.parse(await readFile(resolve(generatedPath), 'utf8')),
  generatedPath,
)

const merged = new Map()
for (const entry of currentEntries) {
  if (entry.source !== source) merged.set(entry.id, entry)
}
let sourceCount = 0
for (const entry of generatedEntries) {
  if (entry.source !== source) continue
  merged.set(entry.id, entry)
  sourceCount += 1
}
if (
  sourceCount === 0 &&
  !allowEmpty &&
  currentEntries.some((entry) => entry.source === source)
) {
  throw new Error(`Refusing to remove all ${source} entries; pass --allow-empty to confirm`)
}

const result = [...merged.values()].sort(
  (first, second) =>
    String(second.timestamp ?? '').localeCompare(String(first.timestamp ?? '')) ||
    String(first.id).localeCompare(String(second.id)),
)
await writeFile(resolve(outputPath), `${JSON.stringify(result, null, 2)}\n`)
console.log(
  `[notion] merged ${source}: ${sourceCount} generated, ${result.length} total entries`,
)
