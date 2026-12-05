/**
 * Compares the current question bank (src/data) with a reference dataset and prints
 * a count table plus every difference.
 *
 *   npx tsx scripts/verify-data.ts                       # against tag legacy-v1
 *   npx tsx scripts/verify-data.ts --against git:<ref>   # against any revision
 *   npx tsx scripts/verify-data.ts --markdown out.md     # also write the table as Markdown
 *
 * Exit code 1 when anything differs or an integrity rule is broken.
 */
import { writeFileSync } from 'node:fs'
import { CURRENT_DIR, CURRENT_FILES, LEGACY_FILES, loadDataset, parseSource } from './lib/dataset.ts'
import { type Counts, canonical, checkDataset, compareDatasets, countDataset } from './lib/integrity.ts'

function argValue(name: string): string | undefined {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

function flatten(counts: Counts): [string, string][] {
  const rows: [string, string][] = []
  for (const [key, value] of Object.entries(counts)) {
    if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value as Record<string, number>)) rows.push([`${key}.${k}`, String(v)])
    } else rows.push([key, String(value)])
  }
  return rows
}

function main(): void {
  const spec = argValue('--against') ?? 'git:legacy-v1'
  const reference = loadDataset(parseSource(spec), LEGACY_FILES)
  const current = loadDataset({ kind: 'dir', dir: CURRENT_DIR }, CURRENT_FILES)

  const before = new Map(flatten(countDataset(reference)))
  const after = flatten(countDataset(current))
  const table = [
    `| Hạng mục | Bản cũ (${spec}) | Bản mới | Khớp |`,
    '|---|---:|---:|:---:|',
    ...after.map(([k, v]) => `| ${k} | ${before.get(k) ?? '—'} | ${v} | ${before.get(k) === v ? '✓' : '✗'} |`),
  ].join('\n')

  const diffs = compareDatasets(reference, current)
  const issues = checkDataset(current)
  const sameCounts = canonical(countDataset(reference)) === canonical(countDataset(current))

  console.log(table)
  console.log(`\nfield-by-field differences: ${diffs.length}`)
  for (const d of diffs) console.log(`  ${d}`)
  console.log(`integrity issues: ${issues.length}`)
  for (const i of issues) console.log(`  ${i}`)

  const out = argValue('--markdown')
  if (out) writeFileSync(out, `${table}\n`, 'utf8')

  if (diffs.length || issues.length || !sameCounts) process.exit(1)
  console.log('\nOK: current data is identical to the reference')
}

main()
