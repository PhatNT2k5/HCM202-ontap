/**
 * Loading and writing the question bank in its two on-disk layouts.
 *
 * - "legacy" layout: what the Python pipeline and app v1 (tag legacy-v1) use,
 *   flat files in src/data (questions.json, teacher.json, …).
 * - "current" layout: what the redesigned app imports (src/data/bank/…, src/data/explain/…).
 *
 * Both hold exactly the same records; only the file names differ.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Exam, Letter, Question, TeacherSet } from '../../src/data/types.ts'

export interface Dataset {
  fe: Question[]
  exams: Exam[]
  teacher: { sets: TeacherSet[]; questions: Question[] }
  why: Record<string, string>
  whyTeacher: Record<string, string>
  optionNotes: Record<string, Partial<Record<Letter, string>>>
}

type FileKey = keyof Dataset

export const LEGACY_FILES: Record<FileKey, string> = {
  fe: 'questions.json',
  exams: 'exams.json',
  teacher: 'teacher.json',
  why: 'explanations.json',
  whyTeacher: 'teacher_explanations.json',
  optionNotes: 'option_notes.json',
}

export const CURRENT_FILES: Record<FileKey, string> = {
  fe: 'bank/fe.json',
  exams: 'exams.json',
  teacher: 'bank/teacher.json',
  why: 'explain/why.json',
  whyTeacher: 'explain/why-teacher.json',
  optionNotes: 'explain/option-notes.json',
}

export const CURRENT_DIR = 'src/data'
export const MANIFEST_PATH = 'src/data/manifest.json'

/** A dataset source: a git revision (`git:legacy-v1`) or a directory, in either layout. */
export type Source = { kind: 'git'; ref: string; dir: string } | { kind: 'dir'; dir: string }

export function parseSource(spec: string): Source {
  if (spec.startsWith('git:')) return { kind: 'git', ref: spec.slice(4), dir: 'src/data' }
  return { kind: 'dir', dir: spec }
}

function readText(source: Source, file: string): string {
  if (source.kind === 'git') {
    // `git show` prints the blob exactly as committed: no checkout, no working-tree edits
    return execFileSync('git', ['show', `${source.ref}:${source.dir}/${file}`], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
  }
  return readFileSync(join(source.dir, file), 'utf8')
}

function parse<T>(text: string, label: string): T {
  try {
    return JSON.parse(text.replace(/^﻿/, '')) as T
  } catch (error) {
    throw new Error(`cannot parse ${label}: ${(error as Error).message}`, { cause: error })
  }
}

export function loadDataset(source: Source, files: Record<FileKey, string>): Dataset {
  const read = <K extends FileKey>(key: K): Dataset[K] => {
    const label = `${source.kind === 'git' ? `${source.ref}:` : ''}${source.dir}/${files[key]}`
    return parse<Dataset[K]>(readText(source, files[key]), label)
  }
  return {
    fe: read('fe'),
    exams: read('exams'),
    teacher: read('teacher'),
    why: read('why'),
    whyTeacher: read('whyTeacher'),
    optionNotes: read('optionNotes'),
  }
}

export function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true })
  // same indentation as the Python pipeline, so diffs between rebuilds stay small
  writeFileSync(path, `${JSON.stringify(value, null, 1)}\n`, 'utf8')
}

export function writeDataset(dataset: Dataset, dir: string, files: Record<FileKey, string> = CURRENT_FILES): void {
  for (const key of Object.keys(files) as FileKey[]) {
    writeJson(join(dir, files[key]), dataset[key])
  }
}
