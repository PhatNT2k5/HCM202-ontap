/**
 * Moves the question bank from the legacy layout into the current layout, untouched.
 *
 *   npx tsx scripts/migrate-data.ts                     # from tag legacy-v1 (app v1)
 *   npx tsx scripts/migrate-data.ts --from .cache/data  # from a fresh Python pipeline run
 *
 * The records are copied as parsed JSON; nothing is edited. The run fails if the
 * copy, read back from disk, differs from the source in any field.
 */
import { CURRENT_DIR, CURRENT_FILES, LEGACY_FILES, MANIFEST_PATH, loadDataset, parseSource, writeDataset, writeJson } from './lib/dataset.ts'
import { buildManifest, checkDataset, compareDatasets, countDataset } from './lib/integrity.ts'

function argValue(name: string, fallback: string): string {
  const i = process.argv.indexOf(name)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

function main(): void {
  const spec = argValue('--from', 'git:legacy-v1')
  const source = parseSource(spec)
  const legacy = loadDataset(source, LEGACY_FILES)

  const issues = checkDataset(legacy)
  if (issues.length) {
    console.error(`source ${spec} breaks ${issues.length} integrity rule(s):\n  ${issues.join('\n  ')}`)
    process.exit(1)
  }

  writeDataset(legacy, CURRENT_DIR)
  const written = loadDataset({ kind: 'dir', dir: CURRENT_DIR }, CURRENT_FILES)
  const diffs = compareDatasets(legacy, written)
  if (diffs.length) {
    console.error(`migration changed ${diffs.length} thing(s):\n  ${diffs.join('\n  ')}`)
    process.exit(1)
  }
  writeJson(MANIFEST_PATH, buildManifest(written, spec))

  const c = countDataset(written)
  console.log(
    `migrated from ${spec}: ${c.exams} exams, ${c.examSlots} exam slots, ${c.feQuestions} FE questions, ` +
      `${c.teacherQuestions} teacher questions in ${c.teacherSets} sets; 0 differences`,
  )
}

main()
