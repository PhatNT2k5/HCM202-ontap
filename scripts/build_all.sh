#!/usr/bin/env bash
# Rebuild src/data from the exam folder.
# Needs a Python env with: tesseract (+ vie.traineddata), pillow, numpy, rapidfuzz.
#   PY=/path/to/python TESS=/path/to/tesseract TESSDATA=/path/to/tessdata ./scripts/build_all.sh
set -euo pipefail

SRC="${SRC:-../HCM202_FE_DeThi_DapAn}"
SLIDES="${SLIDES:-../HCM202_updated SP24}"
PY="${PY:-python}"
TESS="${TESS:-tesseract}"
OCR_JSON="${OCR_JSON:-.cache/ocr_raw.json}"

mkdir -p .cache public/q
if [[ ! -f "$OCR_JSON" ]]; then
  "$PY" -I scripts/ocr_extract.py "$SRC" "$OCR_JSON" --tesseract "$TESS" --tessdata "$TESSDATA"
fi
"$PY" -I scripts/build_data.py "$SRC" "$OCR_JSON" src/data --overrides scripts/overrides.json --fixes scripts/question_fixes.json
"$PY" -I scripts/classify_chapters.py "$SLIDES" src/data/questions.json --overrides scripts/chapter_overrides.json
"$PY" -I scripts/merge_option_notes.py
"$PY" -I scripts/check_explanations.py

for d in "$SRC"/HCM202-*/; do
  name="$(basename "$d")"
  mkdir -p "public/q/$name"
  cp -u "$d"anh_cau_hoi/* "public/q/$name/"
done
echo "data rebuilt"
