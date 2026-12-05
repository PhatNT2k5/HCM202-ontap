#!/usr/bin/env bash
# Rebuild the question bank from the exam folder.
# Needs a Python env with: tesseract (+ vie.traineddata), pillow, numpy, rapidfuzz.
#   PY=/path/to/python TESS=/path/to/tesseract TESSDATA=/path/to/tessdata ./scripts/build_all.sh
#
# The Python stages work on the legacy flat layout in a staging dir ($HCM_DATA_DIR);
# scripts/migrate-data.ts then copies the result into src/data and rewrites the manifest.
set -euo pipefail

SRC="${SRC:-../HCM202_FE_DeThi_DapAn}"
SLIDES="${SLIDES:-../HCM202_updated SP24}"
PY="${PY:-python}"
TESS="${TESS:-tesseract}"
OCR_JSON="${OCR_JSON:-.cache/ocr_raw.json}"
export HCM_DATA_DIR="${HCM_DATA_DIR:-.cache/data}"

mkdir -p .cache public/q
# start from the current bank: explanations and teacher sets are not rebuilt by the pipeline
npx tsx scripts/export-legacy.ts --to "$HCM_DATA_DIR"
if [[ ! -f "$OCR_JSON" ]]; then
  "$PY" -I scripts/ocr_extract.py "$SRC" "$OCR_JSON" --tesseract "$TESS" --tessdata "$TESSDATA"
fi
"$PY" -I scripts/build_data.py "$SRC" "$OCR_JSON" "$HCM_DATA_DIR" --overrides scripts/overrides.json --fixes scripts/question_fixes.json
"$PY" -I scripts/classify_chapters.py "$SLIDES" "$HCM_DATA_DIR/questions.json" --overrides scripts/chapter_overrides.json
"$PY" -I scripts/merge_option_notes.py
"$PY" -I scripts/check_explanations.py
npx tsx scripts/migrate-data.ts --from "$HCM_DATA_DIR"

for d in "$SRC"/HCM202-*/; do
  name="$(basename "$d")"
  mkdir -p "public/q/$name"
  cp -u "$d"anh_cau_hoi/* "public/q/$name/"
done
echo "data rebuilt; review the diff with: npm run data:verify -- --against git:HEAD"
