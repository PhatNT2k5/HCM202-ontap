/**
 * Read-only audit of the answer key against the original sources. Changes no data.
 *
 *   npx tsx scripts/audit-answers.ts [--src ../HCM202_FE_DeThi_DapAn] [--out docs/redesign/data-audit.md]
 *
 * For every screenshot (source) of every FE question it checks:
 *  1. the answer letter stored for that paper equals the "Đáp án" column of that paper's dap_an.csv;
 *  2. the CSV letter, read through that paper's own option order (OCR text, or the hand
 *     correction in scripts/overrides.json), points at the same option *text* as the app's answer.
 * (2) is what proves that a letter which differs between papers is only a reordering of A/B/C/D.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Letter, Question } from '../src/data/types.ts'
import { CURRENT_DIR, CURRENT_FILES, loadDataset } from './lib/dataset.ts'
import { checkDataset, compareDatasets, splitAddedTeacherSets } from './lib/integrity.ts'
import { LEGACY_FILES, parseSource } from './lib/dataset.ts'

const LETTERS: readonly Letter[] = ['A', 'B', 'C', 'D']
/**
 * When the matching of the paper's options to the app's options is trusted:
 * - clearly better than any matching that would move the answer (MARGIN), with the answer's
 *   option still recognisable (MIN_SCORE; lower scores come from proof-read typo fixes), or
 * - the answer's option text is (near) identical (EXACT) and still ahead of every rival matching.
 */
const MARGIN = 0.15
const MIN_SCORE = 0.4
const EXACT = 0.95
const EXACT_MARGIN = 0.05

function argValue(name: string, fallback: string): string {
  const i = process.argv.indexOf(name)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

/* ───────────── text helpers ───────────── */

function normalize(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** 1 − Levenshtein distance ÷ longer length, on normalised text. Order-sensitive, so
 * "1/6/1946" ≠ "6/1/1946" and "A trước B" ≠ "B trước A"; tolerant to OCR typos. */
function similarity(a: string, b: string): number {
  const x = normalize(a)
  const y = normalize(b)
  if (x === y) return 1
  if (!x.length || !y.length) return 0
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j)
  for (let i = 1; i <= x.length; i++) {
    const cur = [i]
    for (let j = 1; j <= y.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return 1 - prev[y.length] / Math.max(x.length, y.length)
}

function letters(text: string): Letter[] {
  return [...new Set((text.toUpperCase().match(/[A-D]/g) ?? []) as Letter[])].sort()
}

const sameSet = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join()

/* ───────────── source files ───────────── */

/** Minimal RFC 4180 CSV parser (quoted fields, doubled quotes, CRLF). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field || row.length) rows.push([...row, field])
  return rows
}

interface CsvRow {
  answer: string
  confidence: string
  note: string
}

/** Rows keyed by screenshot file name: in some papers (SP26 B5 RE) question numbers skip file numbers. */
function loadCsv(srcDir: string, folder: string): Map<string, CsvRow> {
  const path = join(srcDir, folder, 'dap_an.csv')
  const out = new Map<string, CsvRow>()
  if (!existsSync(path)) return out
  const [header, ...rows] = parseCsv(readFileSync(path, 'utf8').replace(/^﻿/, ''))
  const col = (name: string) => header.findIndex((h) => h.trim() === name)
  const iFile = col('File ảnh')
  const iAns = col('Đáp án')
  const iConf = col('Độ tin cậy')
  const iNote = col('Ghi chú')
  for (const r of rows) {
    const file = r[iFile]?.trim()
    if (file) out.set(file, { answer: r[iAns] ?? '', confidence: r[iConf] ?? '', note: r[iNote] ?? '' })
  }
  return out
}

interface OcrEntry {
  exam: string
  image: string
  options: Partial<Record<Letter, string>>
}

interface Assignment {
  map: Map<Letter, Letter>
  scores: Map<Letter, number>
  total: number
}

/** Every one-to-one mapping of paper letters onto app letters (at most 4! = 24), best first. */
function assign(paper: Letter[], app: Letter[], score: (pl: Letter, al: Letter) => number): Assignment[] {
  const out: Assignment[] = []
  const walk = (i: number, used: Set<Letter>, map: Map<Letter, Letter>, scores: Map<Letter, number>, total: number) => {
    if (i === paper.length) {
      out.push({ map: new Map(map), scores: new Map(scores), total })
      return
    }
    for (const al of app) {
      if (used.has(al)) continue
      const s = score(paper[i], al)
      used.add(al)
      map.set(paper[i], al)
      scores.set(paper[i], s)
      walk(i + 1, used, map, scores, total + s)
      used.delete(al)
    }
    if (paper.length > app.length) walk(i + 1, used, map, scores, total) // OCR found an extra option
  }
  walk(0, new Set(), new Map(), new Map(), 0)
  return out.sort((a, b) => b.total - a.total)
}

/* ───────────── audit ───────────── */

type Verdict = 'ok' | 'reordered' | 'conflict' | 'unverifiable' | 'no-source'

interface SourceAudit {
  q: Question
  exam: string
  number: number
  image: string
  stored: Letter[]
  csv: Letter[]
  csvConfidence: string
  csvNote: string
  /** CSV letters translated into the app's option letters, via option text */
  csvInAppLetters: Letter[] | null
  minScore: number
  verdict: Verdict
  reason: string
}

function auditSource(
  q: Question,
  source: Question['sources'][number],
  csvRows: Map<string, CsvRow> | undefined,
  options: Partial<Record<Letter, string>> | undefined,
): SourceAudit {
  const base = {
    q,
    exam: source.exam,
    number: source.number,
    image: source.image,
    stored: letters(source.answer),
  }
  const row = csvRows?.get(source.image.split('/').pop() ?? '')
  if (!row) {
    return { ...base, csv: [], csvConfidence: '', csvNote: '', csvInAppLetters: null, minScore: 0, verdict: 'no-source', reason: 'không có dòng CSV' }
  }
  const csv = letters(row.answer)
  const common = { ...base, csv, csvConfidence: row.confidence, csvNote: row.note }
  const paperLetters = LETTERS.filter((l) => options?.[l]?.trim())
  if (paperLetters.length < 2) {
    return { ...common, csvInAppLetters: null, minScore: 0, verdict: 'unverifiable', reason: 'OCR không đọc được phương án' }
  }

  // Match the paper's whole option set to the app's option set (best one-to-one assignment by text
  // similarity). Looking at all options together separates near-identical options such as
  // "vừa là mục tiêu, vừa là động lực" / "vừa là cơ sở, vừa là động lực".
  const appLetters = LETTERS.filter((l) => q.options[l] !== undefined)
  // OCR sometimes glues two options together ("… B_ Nguyên tắc …"): every later letter then shifts,
  // so a paper whose option count differs from the app's cannot be checked by content
  if (paperLetters.length !== appLetters.length) {
    return {
      ...common,
      csvInAppLetters: null,
      minScore: 0,
      verdict: 'unverifiable',
      reason: `OCR đọc ${paperLetters.length} phương án, câu có ${appLetters.length} (gộp hoặc sót phương án)`,
    }
  }
  for (const pl of csv) {
    if (!paperLetters.includes(pl)) {
      return { ...common, csvInAppLetters: null, minScore: 0, verdict: 'unverifiable', reason: `đề không có phương án ${pl}` }
    }
  }
  const assignments = assign(paperLetters, appLetters, (pl, al) => similarity(options?.[pl] ?? '', q.options[al] ?? ''))
  const best = assignments[0]
  const mapCsv = (a: Assignment) => [...new Set(csv.map((pl) => a.map.get(pl) as Letter))].sort()
  const bestCsv = mapCsv(best)
  // strongest alternative that would send the CSV answer to different app options
  const rival = assignments.find((a) => !sameSet(mapCsv(a), bestCsv))
  const minScore = Math.min(...csv.map((pl) => best.scores.get(pl) ?? 0))
  const margin = rival ? best.total - rival.total : Number.POSITIVE_INFINITY
  const trusted = (margin >= MARGIN && minScore >= MIN_SCORE) || (minScore >= EXACT && margin >= EXACT_MARGIN)
  if (!trusted) {
    return {
      ...common,
      csvInAppLetters: null,
      minScore,
      verdict: 'unverifiable',
      reason: `ghép nội dung không chắc (độ giống ${minScore.toFixed(2)}, cách phương án ghép kế tiếp ${Number.isFinite(margin) ? margin.toFixed(2) : '∞'})`,
    }
  }
  const translated = bestCsv
  const inApp = [...new Set(translated)].sort()
  if (sameSet(inApp, q.answer)) {
    const verdict: Verdict = sameSet(csv, q.answer) ? 'ok' : 'reordered'
    return { ...common, csvInAppLetters: inApp, minScore, verdict, reason: verdict === 'ok' ? '' : 'chỉ khác thứ tự A/B/C/D' }
  }
  return {
    ...common,
    csvInAppLetters: inApp,
    minScore,
    verdict: 'conflict',
    reason: `đề này chọn nội dung của ${inApp.join(', ')}, app chọn ${q.answer.join(', ')}`,
  }
}

function md(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim()
}

function clip(text: string, max = 110): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function main(): void {
  const srcDir = argValue('--src', '../HCM202_FE_DeThi_DapAn')
  const out = argValue('--out', 'docs/redesign/data-audit.md')
  const data = loadDataset({ kind: 'dir', dir: CURRENT_DIR }, CURRENT_FILES)
  const legacy = loadDataset(parseSource('git:legacy-v1'), LEGACY_FILES)
  const ocr = JSON.parse(readFileSync('.cache/ocr_raw.json', 'utf8')) as OcrEntry[]
  const ocrByFile = new Map(ocr.map((e) => [`${e.exam}/${e.image}`, e.options]))
  const overrides = JSON.parse(readFileSync('scripts/overrides.json', 'utf8')) as Record<
    string,
    { options?: Partial<Record<Letter, string>> }
  >
  const csvCache = new Map<string, Map<string, CsvRow>>()

  const audits: SourceAudit[] = []
  for (const q of data.fe) {
    for (const s of q.sources) {
      const folder = s.image.split('/')[1]
      if (!csvCache.has(folder)) csvCache.set(folder, loadCsv(srcDir, folder))
      // hand corrections are keyed like the pipeline keys them: <folder>#<question number>
      const options = overrides[`${folder}#${s.number}`]?.options ?? ocrByFile.get(`${folder}/${s.image.split('/').pop()}`)
      audits.push(auditSource(q, s, csvCache.get(folder), options))
    }
  }

  const storedVsCsv = audits.filter((a) => a.verdict !== 'no-source' && !sameSet(a.stored, a.csv))
  const conflicts = audits.filter((a) => a.verdict === 'conflict')
  const conflictIds = [...new Set(conflicts.map((a) => a.q.id))]
  const newSuspects = conflictIds.filter((id) => !data.fe.find((q) => q.id === id)?.uncertain)
  const unverifiable = audits.filter((a) => a.verdict === 'unverifiable')
  const count = (v: Verdict) => audits.filter((a) => a.verdict === v).length
  const uncertain = data.fe.filter((q) => q.uncertain)
  // teacher sets added after v1 (new games) are reported, not counted as changes to v1 data
  const { kept, added: addedSets } = splitAddedTeacherSets(legacy, data)
  const fieldDiffs = compareDatasets(legacy, kept)
  const integrity = checkDataset(data)
  const repeated = data.exams.flatMap((e) => {
    const seen = new Map<string, number[]>()
    e.questionIds.forEach((id, i) => seen.set(id, [...(seen.get(id) ?? []), i + 1]))
    return [...seen].filter(([, pos]) => pos.length > 1).map(([id, pos]) => ({ exam: e.code, id, pos }))
  })

  const lines: string[] = []
  const push = (...l: string[]) => lines.push(...l)
  push(
    '# Báo cáo dữ liệu: chuyển đổi và đối chiếu đáp án',
    '',
    '> Sinh tự động bằng `npx tsx scripts/audit-answers.ts`. Không có dữ liệu nào bị sửa bởi script này.',
    '',
    '## 1. Chuyển dữ liệu (bản cũ `legacy-v1` → `src/data` mới)',
    '',
    `- So từng trường của ${kept.fe.length + kept.teacher.questions.length} câu (${kept.fe.length} FE + ${kept.teacher.questions.length} của thầy), thứ tự câu trong 18 đề và ${kept.teacher.sets.length} bộ của thầy, toàn bộ giải thích: **${fieldDiffs.length} khác biệt**.`,
    ...(addedSets.length
      ? [
          `- Bộ của thầy thêm sau bản cũ (trò chơi mới, trích nguyên văn bằng \`scripts/extract_teacher.py\`): ${addedSets.map((id) => `${id} (${data.teacher.sets.find((s) => s.id === id)?.questionIds.length ?? 0} câu)`).join(', ')}.`,
        ]
      : []),
    `- Quy tắc toàn vẹn (id trùng, đáp án trỏ vào phương án có thật, phương án rỗng, câu thuộc đề…): **${integrity.length} lỗi**.`,
    '- Bảng số lượng đầy đủ: chạy `npm run data:verify`.',
    '',
    '### Câu lặp lại trong cùng một đề',
    '',
    'Hai đề gốc in cùng một câu hai lần (đã xem ảnh: hai ảnh giống hệt nhau). Dữ liệu giữ nguyên như đề gốc; app tính đó là một câu, trả lời ở vị trí này thì vị trí kia cũng được tính.',
    '',
    '| Đề | Câu | Vị trí trong đề |',
    '|---|---|---|',
    ...repeated.map((r) => `| ${r.exam} | \`${r.id}\` ${md(clip(data.fe.find((q) => q.id === r.id)?.question ?? ''))} | ${r.pos.join(' và ')} |`),
    '',
    '## 2. Đối chiếu đáp án với nguồn gốc',
    '',
    `Nguồn: \`${srcDir}/<đề>/dap_an.csv\` (đáp án theo đề, có độ tin cậy) và chữ OCR của từng ảnh (\`.cache/ocr_raw.json\`, đã áp bản sửa tay \`scripts/overrides.json\`).`,
    '',
    '| Kết quả cho từng ảnh (1 câu trong 1 đề) | Số ảnh |',
    '|---|---:|',
    `| Khớp: cùng chữ cái, cùng nội dung | ${count('ok')} |`,
    `| Khớp nội dung, chỉ khác thứ tự A/B/C/D giữa các đề | ${count('reordered')} |`,
    `| **Lệch**: CSV của đề chọn nội dung khác đáp án trong app | ${count('conflict')} |`,
    `| Không kiểm tự động được (OCR không rõ) | ${count('unverifiable')} |`,
    `| Không có dòng CSV | ${count('no-source')} |`,
    `| Tổng | ${audits.length} |`,
    '',
    `Chữ cái đáp án lưu cho từng đề so với cột *Đáp án* của CSV: ${storedVsCsv.length ? `**${storedVsCsv.length} chỗ khác**` : 'khớp toàn bộ'}.`,
    '',
    `### 2.1 Câu nghi sai chưa có nhãn "chưa chắc" (${newSuspects.length} câu)`,
    '',
  )
  if (newSuspects.length === 0) push('Không có.', '')
  else {
    push(
      'Đây là các câu cần anh/chị xem lại. App không tự đổi đáp án; quyết định xong thì sửa qua `scripts/overrides.json` / pipeline.',
      '',
      '| Câu | Nội dung | App chọn | Đề lệch (câu số, CSV chọn → tương ứng trong app, độ tin cậy) | Ảnh |',
      '|---|---|---|---|---|',
    )
    for (const id of newSuspects) {
      const q = data.fe.find((x) => x.id === id) as Question
      const bad = conflicts.filter((a) => a.q.id === id)
      push(
        `| \`${id}\` | ${md(clip(q.question))} | ${q.answer.map((l) => `${l}. ${md(clip(q.options[l] ?? '', 50))}`).join('; ')} | ${bad
          .map((a) => `${a.exam} câu ${a.number}: ${a.csv.join(',')} → ${a.csvInAppLetters?.join(',')} (${md(a.csvConfidence)})`)
          .join('<br>')} | ${bad.map((a) => `[ảnh](../../public/${a.image})`).join(' ')} |`,
      )
    }
    push('')
  }

  const knownConflicts = conflictIds.filter((id) => !newSuspects.includes(id))
  push(
    `### 2.2 Câu "chưa chắc" có đề chọn đáp án khác (${knownConflicts.length} câu)`,
    '',
    'Đã gắn nhãn cảnh báo trong app và hiện ghi chú sau khi trả lời; liệt kê để đủ.',
    '',
    '| Câu | App chọn | Đề lệch | Ghi chú trong app |',
    '|---|---|---|---|',
    ...knownConflicts.map((id) => {
      const q = data.fe.find((x) => x.id === id) as Question
      const bad = conflicts.filter((a) => a.q.id === id)
      return `| \`${id}\` | ${q.answer.join(', ')} | ${bad.map((a) => `${a.exam} câu ${a.number}: ${a.csv.join(',')} → ${a.csvInAppLetters?.join(',')}`).join('<br>')} | ${md(q.note)} |`
    }),
    '',
    `### 2.3 Không kiểm tự động được (${unverifiable.length} ảnh)`,
    '',
    'OCR của ảnh không đủ rõ để biết chữ cái của đề trỏ vào phương án nào. Các ảnh này chỉ được đối chiếu chữ cái với CSV (mục 2).',
    '',
    '| Câu | Đề, câu số | Lý do | Chữ cái lưu / CSV |',
    '|---|---|---|---|',
    ...unverifiable.map((a) => `| \`${a.q.id}\` | ${a.exam} câu ${a.number} | ${md(a.reason)} | ${a.stored.join(',')} / ${a.csv.join(',')} |`),
    '',
    `## 3. ${uncertain.length} câu đang gắn nhãn "chưa chắc" trong app`,
    '',
    '| Câu | Nội dung | App chọn | Ghi chú |',
    '|---|---|---|---|',
    ...uncertain.map((q) => `| \`${q.id}\` | ${md(clip(q.question))} | ${q.answer.join(', ')} | ${md(q.note)} |`),
    '',
  )
  const hiddenNotes = [...data.fe, ...data.teacher.questions].filter((q) => q.note.trim() && !q.uncertain)
  push(
    `## ${storedVsCsv.length ? 5 : 4}. Câu có ghi chú nhưng không gắn nhãn "chưa chắc" (${hiddenNotes.length} câu)`,
    '',
    'Pipeline cũ tự bỏ nhãn theo độ tin cậy của đáp án nhưng vẫn giữ ghi chú. App chỉ hiện ghi chú trong khung cảnh báo "chưa chắc", nên người học **không thấy** các ghi chú này.',
    '',
    '| Câu | Nội dung | App chọn | Ghi chú |',
    '|---|---|---|---|',
    ...hiddenNotes.map((q) => `| \`${q.id}\` | ${md(clip(q.question))} | ${q.answer.join(', ')} | ${md(q.note)} |`),
    '',
  )
  if (storedVsCsv.length) {
    push(
      '## 4. Chữ cái lưu cho từng đề khác cột CSV',
      '',
      '| Câu | Đề, câu số | Lưu | CSV | Kết quả theo nội dung |',
      '|---|---|---|---|---|',
      ...storedVsCsv.map((a) => `| \`${a.q.id}\` | ${a.exam} câu ${a.number} | ${a.stored.join(',')} | ${a.csv.join(',')} | ${a.verdict} ${md(a.reason)} |`),
      '',
    )
  }

  writeFileSync(out, lines.join('\n'), 'utf8')
  console.log(
    `audited ${audits.length} screenshots: ok ${count('ok')}, reordered ${count('reordered')}, conflict ${count('conflict')} ` +
      `(${conflictIds.length} questions, ${newSuspects.length} not flagged uncertain), unverifiable ${count('unverifiable')}, ` +
      `no csv ${count('no-source')}; stored≠csv ${storedVsCsv.length} → ${out}`,
  )
}

main()
