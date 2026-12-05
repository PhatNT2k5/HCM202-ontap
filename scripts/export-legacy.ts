/**
 * Writes the current question bank (src/data) in the legacy flat layout, so the Python
 * pipeline can rebuild on top of it in a staging dir:
 *
 *   npx tsx scripts/export-legacy.ts --to .cache/data
 */
import { CURRENT_DIR, CURRENT_FILES, LEGACY_FILES, loadDataset, writeDataset } from './lib/dataset.ts'

const i = process.argv.indexOf('--to')
const target = i >= 0 ? process.argv[i + 1] : undefined
if (!target) {
  console.error('usage: tsx scripts/export-legacy.ts --to <dir>')
  process.exit(2)
}
writeDataset(loadDataset({ kind: 'dir', dir: CURRENT_DIR }, CURRENT_FILES), target, LEGACY_FILES)
console.log(`exported src/data to ${target} (legacy layout)`)
