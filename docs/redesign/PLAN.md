# Kế hoạch làm lại giao diện HCM202 Ôn thi

> Bước 0: khảo sát và kế hoạch. Chưa có dòng code nào của bản mới. Chờ duyệt.
> Ngày khảo sát: 2026-12-05. Nguồn cũ: chính repo này ở commit `36211c0` (không có thư mục `./old`).

---

## 1. Hiện trạng (bản pixel‑art đang chạy trên Vercel)

### 1.1 Công nghệ
React 19 + Vite 8 + TypeScript 7, CSS thuần (`src/styles/global.css`, 34 KB), `vite-plugin-pwa`, `pixelarticons`. Hash routing (`#/quiz?...`), `base: './'`. Không có test. Dữ liệu sinh bằng pipeline Python (`scripts/`).

### 1.2 Dữ liệu (đã đo bằng script, không phải số trong README)

| Hạng mục | Số lượng | Ghi chú |
|---|---|---|
| Đề FE | **18** | SP24 → FA26 |
| Lượt câu trong các đề | **1.040** | 16 đề × 60, SP24 RE 49, SP26 B5 RE 31 |
| Câu FE duy nhất (sau gộp trùng) | **518** | README ghi 602 là số cũ, đã lỗi thời |
| Câu 3 lựa chọn | 54 | còn lại 464 câu 4 lựa chọn |
| Câu nhiều đáp án | 9 | 4 câu chọn 2, 5 câu chọn 3 |
| Câu "chưa chắc" (`uncertain`) | 21 | có `note`, chỉ hiện sau khi trả lời |
| Ảnh gốc (`public/q/`) | 1.040 ảnh, ~34 MB | mỗi `source` một ảnh |
| Câu theo chương I–VI | 19 / 75 / 112 / 106 / 88 / 118 | |
| Đề của thầy | 195 câu, 4 bộ (52/29/59/55) + bộ "Tất cả" | không có ảnh, không lẫn vào trộn/thi thử |
| Giải thích đáp án đúng | 518 FE + 169 thầy | lazy‑load |
| Ghi chú vì sao phương án sai | 518 câu | lazy‑load |

Kiểm tra nhanh: không có id trùng, mọi đáp án đều trỏ vào phương án có thật, không có phương án rỗng.
46 câu có chữ cái đáp án trong một đề khác với đáp án chuẩn; đa số do thứ tự A/B/C/D khác nhau giữa các đề (đã ánh xạ lại khi gộp). Sẽ được kiểm lại ở mục 4.3.

**Cấu trúc một câu** (`src/data/types.ts`):
```ts
Question { id, exams[], question, options{A..D}, answer: Letter[], uncertain, note,
           image, sources[{ exam, number, image, answer }], chapter }
Exam     { id, code, questionIds[] }          // giữ đúng thứ tự đề gốc
TeacherSet { id, title, subtitle, questionIds[] }
```

### 1.3 Lưu tiến độ (localStorage)

| Key | Nội dung |
|---|---|
| `hcm202:progress:v1` | `{ stats: {id → {attempts, correct, lastCorrect, lastAt}}, wrong: id[], sessions: SessionRecord[] (≤200), active: {key → SavedSession} }` |
| `hcm202:theme` | `'light' \| 'dark'` |
| `hcm202:sound` | `{ sfx: boolean }` |

`SavedSession` lưu `questionIds`, `answers`, `index`, `startedAt`, `deadline` (thi thử) nên tải lại trang vẫn làm tiếp, đồng hồ vẫn chạy theo giờ thật.

### 1.4 Màn hình và tính năng (phải giữ đủ)

| Màn | Tính năng |
|---|---|
| **Trang chủ** `#/` | Tóm tắt tiến độ (đã làm/518, % đúng, câu sai chờ ôn), "Làm tiếp" bài dở gần nhất, nút Thi thử 60 phút, nút **Cài app**; mục Đề của thầy; 3 chế độ (Trộn, Thi thử, Câu sai); lưới 18 đề có tiến độ đúng/sai; 6 chương có tiến độ |
| **Cấu hình** `#/setup?mode=random` | Trộn N câu (10/20/30/50/100 hoặc tự nhập), lọc chương, bỏ câu chưa chắc, báo số câu phù hợp |
| **Cấu hình** `#/setup?mode=mock` | Thi thử: nguồn = ngẫu nhiên toàn ngân hàng hoặc một đề (đảo thứ tự), số câu, số phút (mặc định 60/60) |
| **Làm bài** `#/quiz?mode=exam\|chapter\|random\|mock\|wrong\|teacher` | Hỏi tiếp tục/làm lại khi có bài dở; chấm ngay ở chế độ ôn; câu nhiều đáp án có nút Kiểm tra; cảnh báo câu chưa chắc; phản hồi đúng/sai + câu sai tự vào danh sách; **Giải thích** + **Vì sao sai?** tự mở; **Ảnh gốc** (tab theo từng đề); lưới điều hướng câu; Kết thúc sớm; thi thử: đồng hồ, đỏ khi < 5 phút, hết giờ tự nộp, xác nhận nộp; phím `A–D`/`1–4`, `Enter`, `←` `→`, `I`, `G`, `Esc` |
| **Kết quả** (pha của `#/quiz`) | Số câu đúng, điểm hệ 10, %, đã làm, thời gian, nhận xét theo mức điểm; danh sách câu sai/bỏ trống kèm đáp án, giải thích, ảnh gốc; Ôn câu sai, Làm lại |
| **Thống kê** `#/stats` | 4 thẻ (đã làm, tỉ lệ đúng, câu sai, thi thử tốt nhất); bảng theo đề (kèm thi thử tốt nhất của đề), theo chương, lịch sử 25 lần; **Xóa dữ liệu** có xác nhận; thẻ **App & offline**: cài app, tải toàn bộ ảnh gốc, đếm ảnh đã lưu |
| **Toàn cục** | Âm thanh chiptune Web Audio (bật/tắt), giao diện sáng/tối, toast **Có bản mới → Cập nhật** (không tự reload giữa bài), toast "sẵn sàng offline", link "Bỏ qua điều hướng" |

### 1.5 PWA
`registerType: 'prompt'`; precache app shell + JS (ngân hàng câu nằm trong bundle) + art; ảnh gốc `q/**` cache khi xem (CacheFirst, `hcm202-question-images`, 1.200 mục) hoặc tải hết từ trang Thống kê; `navigateFallbackDenylist` cho `/q/` và file có đuôi; font Google cache runtime; 3 shortcut trong manifest trỏ tới `#/quiz?mode=wrong`, `#/setup?mode=mock`, `#/stats`; `vercel.json` đặt `sw.js` và manifest không cache.

> Ứng dụng đã cài trên máy người dùng giữ các shortcut và scope cũ, nên **các URL hash cũ phải còn chạy**.

---

## 2. Quyết định cần anh/chị duyệt

| # | Câu hỏi | Đề xuất |
|---|---|---|
| D1 | Không có `./old`. Mã cũ nằm ở đâu khi làm bản mới? | Gắn tag `legacy-v1` vào `36211c0`, làm trên nhánh `redesign`. Script chuyển dữ liệu đọc bản cũ bằng `git show legacy-v1:src/data/...` nên luôn so với đúng bản gốc, không phải chép 1 MB JSON thành hai bản. Không tạo `./old`. |
| D2 | Định dạng dữ liệu mới | **Giữ nguyên schema** `Question/Exam/TeacherSet`. Lý do: pipeline Python vẫn sinh ra được, và đối chiếu từng trường là phép so sánh bằng nhau tuyệt đối. Script chỉ tách file theo vai trò (xem 4.2) và sinh `manifest` có checksum. |
| D3 | Công thức điểm thành thạo, cấp đảo | Như mục 3. Chỉ tính 518 câu FE; Đề của thầy có thanh tiến độ riêng, không cộng vào điểm. |
| D4 | Giao diện tối | Giữ (là tính năng cũ), làm bản tối xanh rêu đậm cùng bộ token. Mặc định theo hệ thống như cũ. |
| D5 | Font | **Space Grotesk** cho tiêu đề, số, nhãn; **Be Vietnam Pro** cho thân câu hỏi dài (dấu tiếng Việt chồng tầng rõ hơn ở cỡ 17–18 px). Cả hai tự host bằng `@fontsource` để chạy offline. |
| D6 | Mèo pixel, nhạc chiptune | Bỏ mèo pixel (đảo 3D thay vai trò nhân vật). **Giữ âm thanh** đúng/sai/hết bài và nút bật/tắt. |
| D7 | Deploy | Không push, không deploy cho tới khi anh/chị đồng ý (push nhánh lên GitHub sẽ kích hoạt Vercel preview, nên cũng chờ). |

---

## 3. Điểm thành thạo và cấp đảo (công thức hiển thị cho người dùng)

Chỉ dùng dữ liệu đã có trong `stats` nên tiến độ cũ quy đổi ngay, không cần làm lại.

**Điểm một câu** `m(q)` (0–1):
- Chưa làm: `0`
- Đã làm: `0,7 × [lần gần nhất đúng] + 0,3 × (số lần đúng ÷ số lần làm)`

  Ví dụ: sai 2 lần rồi đúng → 0,7 + 0,3 × 1/3 = **0,80**; đúng rồi lần gần nhất sai → 0 + 0,3 × 1/2 = **0,15**.

**Điểm chương** = trung bình `m(q)` của mọi câu FE trong chương × 100.
**Điểm thành thạo** = trung bình `m(q)` của **cả 518 câu** × 100, làm tròn 2 chữ số (hiển thị kiểu `82.01` như ảnh mẫu). Câu chưa làm tính 0 nên điểm phản ánh cả độ phủ lẫn độ đúng.

**Cấp đảo** (5 cấp, theo điểm thành thạo):

| Cấp | Điểm | Tên | Cảnh |
|---|---|---|---|
| 1 | 0–19 | Đảo trọc | Khối đá + đáy nhọn, mặt đất trơ |
| 2 | 20–39 | Đảo nảy mầm | Mặt cỏ phủ, bụi nhỏ |
| 3 | 40–59 | Đảo xanh | Núi đá, vài cây thông |
| 4 | 60–79 | Đảo rừng thưa | Thêm thông, cây tán lớn ở giữa |
| 5 | 80–100 | Rừng đầy đủ | Rừng dày, bụi, hoa, chim |

**Cụm cảnh theo chương**: chương được coi là **hoàn thành** khi điểm chương ≥ 70. Mỗi chương hoàn thành mọc một cụm riêng ở vị trí cố định trên đảo (I: cụm đá cột mốc, II: rặng thông, III: cây tán lớn, IV: ngọn núi đá có cờ, V: vòng bụi cây, VI: vườn hoa). Khi một cụm vừa mở, nó mọc lên bằng animation scale + nảy nhẹ ở lần mở trang chủ kế tiếp (đánh dấu "đã xem" để không lặp).

**Thang dọc 0–100**: con trỏ ở điểm hiện tại, vạch mốc mỗi 10, đường nét đứt **"Mục tiêu 80"** (cấp 5). Ở trang kết quả, thang là điểm bài làm (% đúng) với nét đứt **"Đạt 50"**.

Nút **"Cách tính điểm"** cạnh con số mở một panel ghi đúng công thức trên và điểm từng chương.

**Huy hiệu tròn (panel phải, sáng khi đạt, mờ khi chưa)** đều tính từ dữ liệu thật:
- Thành tích: *Phủ ½ ngân hàng* (≥ 259 câu), *Phủ toàn bộ 518 câu*, *Thuộc một đề* (một đề có mọi câu lần gần nhất đúng), *Thi thử ≥ 8 điểm*, *Sạch câu sai* (từng có câu sai, hiện còn 0), *Học 3 ngày liên tiếp* (theo `lastAt` và `finishedAt`).
- Cần cải thiện: 2 chương điểm thấp nhất (trong các chương đã làm), tối đa 3 câu sai nhiều lần nhất (≥ 2 lần sai), mỗi mục bấm vào để ôn ngay.

**Dải xanh ở đáy**: một thông báo thật theo thứ tự ưu tiên: có bản cập nhật → bài thi thử đang dở → bài ôn đang dở → số câu sai chờ ôn → cụm cảnh sắp mở ("còn 4 điểm nữa chương III hoàn thành") → lời chào khi chưa làm gì.

---

## 4. Dữ liệu: chuyển và đối chiếu

### 4.1 Nguyên tắc
Không gõ tay, không sửa chữ, không đoán đáp án. Mọi thay đổi dữ liệu chỉ đi qua script và được so với bản `legacy-v1`.

### 4.2 Script
- `scripts/migrate-data.ts`: đọc 6 file JSON cũ từ `git show legacy-v1:src/data/<file>`, ghi vào `src/data/` mới:
  `bank/fe.json` (518 câu), `bank/teacher.json` (195 câu + 4 bộ), `exams.json` (18 đề), `explain/why.json`, `explain/why-teacher.json`, `explain/option-notes.json`, và `manifest.json` (số lượng + SHA‑256 của chuỗi chuẩn hoá từng câu).
- `scripts/verify-data.ts`, chạy cả trong `npm test`:
  1. Số đề = 18, tổng lượt = 1.040, câu FE = 518, câu thầy = 195, số bộ = 4, số câu từng đề và từng chương khớp bản cũ.
  2. Với **từng id**: `question`, `options`, `answer`, `uncertain`, `note`, `chapter`, `sources` bằng nhau tuyệt đối với bản cũ.
  3. Thứ tự `questionIds` của từng đề và từng bộ của thầy giữ nguyên.
  4. Mọi chữ đáp án trỏ vào phương án tồn tại, phương án không rỗng, id không trùng.
- `scripts/audit-answers.ts` (báo cáo, không sửa gì): đối chiếu với nguồn gốc ở `../HCM202_FE_DeThi_DapAn/*/dap_an.csv` và văn bản OCR theo từng đề (`.cache/ocr_raw.json`):
  - `source.answer` của từng lượt câu có khớp cột *Đáp án* trong CSV của đề đó không.
  - Với 46 câu có chữ cái khác nhau giữa các đề: lấy **nội dung** phương án mà mỗi đề chọn (từ OCR) so với nội dung đáp án chuẩn (so mờ). Khớp → chỉ là đổi thứ tự; không khớp → **nghi sai**.
  - Ghi `docs/redesign/data-audit.md`: bảng số liệu cũ/mới, danh sách 21 câu chưa chắc, danh sách câu nghi sai kèm đề, số câu, ảnh, đáp án mỗi nguồn. Anh/chị quyết định từng câu; app không tự đổi.

### 4.3 Kết quả mong đợi khi xong giai đoạn 1
Bảng đối chiếu `0 khác biệt` cho 713 câu và danh sách câu nghi sai gửi anh/chị.

---

## 5. Kiến trúc bản mới

### 5.1 Công nghệ và thư viện thêm vào

| Gói | Mục đích |
|---|---|
| `tailwindcss` v4 + `@tailwindcss/vite` | Style, token khai báo bằng `@theme` |
| `zustand` | Store tiến độ, phiên làm bài, cài đặt |
| `motion` (Framer Motion, tên gói mới) | Chuyển cảnh, huy hiệu, thang điểm |
| `three`, `@react-three/fiber`, `@react-three/drei` | Đảo 3D (chunk lazy riêng) |
| `lucide-react` | Icon nét mảnh giống ảnh mẫu (thay `pixelarticons`) |
| `@fontsource/space-grotesk`, `@fontsource/be-vietnam-pro` | Font tự host, offline |
| `vitest`, `@testing-library/react`, `jsdom` | Test |
| `tsx` (dev) | Chạy script `.ts` di chuyển dữ liệu |

Giữ: React 19, Vite 8, TS, `vite-plugin-pwa`. Bỏ: `pixelarticons`, ảnh mèo/cảnh pixel.

### 5.2 Tương thích tiến độ cũ
- Store Zustand đọc và ghi **đúng key `hcm202:progress:v1` với đúng cấu trúc cũ** (không dùng middleware `persist` mặc định vì nó bọc thành `{state, version}`). Trường mới chỉ **thêm, đều tuỳ chọn**: `SavedSession.flagged?: string[]`, `ProgressState.seenClusters?: number[]`, `ProgressState.retry?: string[]`. Bản cũ đọc được dữ liệu của bản mới và ngược lại, nên quay về bản cũ vẫn an toàn.
- Giữ `hcm202:theme`, `hcm202:sound`.
- Test dùng một bản chụp `progress:v1` thật từ bản cũ làm fixture: tải lên → ghi lại → so khớp.

### 5.3 URL
Giữ mọi URL cũ: `#/`, `#/quiz?mode=…&exam=…&chapter=…&n=…&ch=…&skip=…&min=…&resume=1`, `#/setup?mode=random|mock`, `#/stats`, các anchor `#exams`, `#chapters`, `#teacher`, `#modes` (chuyển sang trang mới tương ứng). Thêm: `#/exams`, `#/chapters`, `#/teacher`, `#/quiz?mode=retry` (làm lại riêng câu sai của bài vừa xong).

### 5.4 Cấu trúc thư mục (theo tính năng)

```
src/
  app/              App.tsx, router.ts (hash), routes.tsx, AppShell (sidebar, breadcrumb, dải thông báo)
  design/           tokens.css (@theme), fonts.ts, components/ (Button, Card, Badge, Ring, VerticalScale,
                    Breadcrumb, Dialog, ProgressBar, IconRail, BottomBar, NoticeStrip)
  data/             bank/fe.json, bank/teacher.json, exams.json, explain/*.json, manifest.json,
                    types.ts, catalog.ts
  features/
    progress/       store.ts (Zustand, key v1), mastery.ts (công thức), achievements.ts, *.test.ts
    home/           HomePage, ScorePanel, InsightsPanel (thành tích / cần cải thiện), ScoreFormulaDialog
    exams/          ExamsPage (18 đề + thi thử từ đề)
    chapters/       ChaptersPage
    teacher/        TeacherPage
    setup/          RandomSetup, MockSetup
    quiz/           session.ts, grading.ts, timer.ts, QuizPage, QuestionCard, OptionButton,
                    QuestionNav, FlagButton, SubmitDialog, Explanation, ImageViewer, *.test.ts
    result/         ResultPage, ReviewList
    stats/          StatsPage, OfflineCard, ResetDialog
    island/         IslandStage (lazy), Island.tsx, parts/ (Ground, Rock, Pine, BroadTree, Base, Bush, Flower),
                    clusters.ts (cụm theo chương), levels.ts, fallback/ (ảnh tĩnh 5 cấp)
    pwa/            pwa.ts, InstallButton, UpdateNotice
    sound/          sound.ts (giữ nguyên logic)
    theme/          theme.ts
  lib/              storage.ts, random.ts, useReducedMotion.ts, usePageVisible.ts
scripts/            pipeline Python cũ (giữ), migrate-data.ts, verify-data.ts, audit-answers.ts
docs/redesign/      PLAN.md, data-audit.md, screenshots/ (1440 và 390 của từng giai đoạn)
public/q/           ảnh gốc (giữ nguyên)
```

---

## 6. Sơ đồ màn hình

```mermaid
flowchart LR
  Home["Tổng quan #/"] --> Exams["Đề thi #/exams"]
  Home --> Chapters["Chương #/chapters"]
  Home --> Teacher["Đề của thầy #/teacher"]
  Home --> Wrong["Ôn câu sai"]
  Home -. "Cách tính điểm" .-> Formula[[Panel công thức]]
  Exams --> QuizExam["Làm bài: theo đề"]
  Exams --> MockSetup["Thi thử #/setup?mode=mock"]
  Chapters --> QuizChapter["Làm bài: theo chương"]
  Chapters --> RandomSetup["Trộn #/setup?mode=random"]
  Teacher --> QuizTeacher["Làm bài: đề của thầy"]
  RandomSetup --> QuizRandom["Làm bài: trộn"]
  MockSetup --> QuizMock["Thi thử (đồng hồ)"]
  Wrong --> QuizWrong["Làm bài: câu sai"]
  QuizExam & QuizChapter & QuizTeacher & QuizRandom & QuizWrong --> Result["Kết quả"]
  QuizMock -- "xác nhận nộp / hết giờ" --> Result
  Result -- "Làm lại câu sai" --> QuizRetry["#/quiz?mode=retry"]
  Result --> QuizWrong
  Home --> Stats["Thống kê #/stats"]
  Stats --> Offline[[App & offline, Xóa dữ liệu]]
```

### 6.1 Trang chủ: desktop ≥ 1024 px (bám ảnh mẫu)

```
┌────┬──────────────────────────────────────────────────────────────┬──────────────────────────┐
│ ▲▲ │ Tổng quan                                                      │ ☺ Thành tích              │
│    │ Ôn thi Tư tưởng Hồ Chí Minh                                    │  (●)  (●)  (○)            │
│[⌂] │ (🌱 Cấp 3 · Đảo xanh)                                          │  Phủ½ Thi≥8 Thuộc đề      │
│ ▤  │ 100 ─                                                          │  (○)  (○)  (●)            │
│ ≡  │  90 ─   ĐIỂM THÀNH THẠO                                        │                          │
│ ◷  │  80 ┄┄┄ ◂ 47.32   ⓘ Cách tính      [ ĐẢO 3D LOW-POLY ]        │ ☹ Cần cải thiện           │
│ ↺  │  70 ─                                                          │  (Ch. I 12đ) (Ch. V 30đ)  │
│ ▥  │  …  ─                                                          │  (Câu fa24-021 · sai 3×)  │
│    │   0 ─                                                          │                          │
│ ◐  │ [▤ Ôn theo đề]  [≡ Ôn theo chương]                             │                          │
│ ♪  │                                                                │                          │
├────┴──────────────────────────────────────────────────────────────┴──────────────────────────┤
│ ☺ Bạn có 12 câu sai chờ ôn.                                                       [Ôn ngay →]│
└───────────────────────────────────────────────────────────────────────────────────────────────┘
Sidebar: Tổng quan · Đề thi · Chương · Thi thử · Câu sai (số) · Thống kê | dưới: Giao diện, Âm thanh, Cài app
```

### 6.2 Trang chủ: điện thoại 390 px

```
┌──────────────────────────┐
│ Tổng quan                │
│ Ôn thi Tư tưởng HCM      │
│ (🌱 Cấp 3 · Đảo xanh)    │
│ ĐIỂM THÀNH THẠO  47.32 ⓘ │
│ ▁▁▁▁▁▁▁▁▁▁▁▁▁▁▲▁▁▁▁ 0–100│  ← thang nằm ngang trên mobile
│      [ ĐẢO 3D ]          │
│ [Ôn theo đề][Ôn theo ch.]│
│ ☺ Thành tích (cuộn ngang)│
│ ☹ Cần cải thiện          │
│ ☺ 12 câu sai chờ ôn  →   │  ← dải thông báo
├──────────────────────────┤
│ ⌂   ▤   ≡   ◷   ▥        │  ← thanh dưới
└──────────────────────────┘
```

### 6.3 Làm bài (tĩnh, không 3D)

```
┌────┬──────────────────────────────────────────────────┬───────────────────────┐
│rail│ Đề thi › Đề FA24 › Câu 12/60          ⏱ 41:07    │ Đã làm 18/60          │
│    │ ───────────────────────────── tiến độ            │ [1][2][3]…  lưới câu  │
│    │ Chương IV · Đề FA24, SP24 B5          [⚑ Đánh dấu]│ ✓ đúng ✗ sai ⚑ đánh dấu│
│    │ ⚠ Đáp án câu này chưa chắc chắn                   │ [Kết thúc / Nộp bài]  │
│    │ Câu hỏi cỡ 22–24 px …                             │ Phím tắt ▾            │
│    │ ┌ 1  A  Phương án …                           ┐  │                       │
│    │ ├ 2  B  Phương án …                  ✓ Đúng   ┤  │                       │
│    │ ├ 3  C  Phương án …                  ✗ Bạn chọn┤ │                       │
│    │ └ 4  D  Phương án …                           ┘  │                       │
│    │ ✓/✗ Phản hồi + Vì sao sai? / Xem giải thích       │                       │
│    │ [← Câu trước] [Ảnh gốc]           [Câu tiếp →]   │                       │
└────┴──────────────────────────────────────────────────┴───────────────────────┘
Mobile: lưới câu thành ngăn kéo từ dưới; nút chính cố định đáy, trên thanh điều hướng.
```

Đúng/sai luôn có **biểu tượng + chữ** ("✓ Đúng", "✗ Bạn chọn", "Đáp án đúng") ngoài màu. Ô lưới câu: ✓, ✗, ⚑, chấm "đã chọn".

### 6.4 Kết quả

Trái: thang dọc 0–100 với con trỏ và nét "Đạt 50", điểm rất lớn (`8.3` / 10 và `50/60`), các số phụ (%, thời gian, đã làm). Giữa: đảo 3D đúng cấp hiện tại, cụm mới mở (nếu bài vừa làm giúp một chương vượt 70) mọc lên. Phải: huy hiệu vừa đạt trong bài này. Dưới: **[Làm lại câu sai (n)]**, **[Ôn câu sai]**, **[Làm lại cả bài]**, danh sách xem lại câu sai/bỏ trống (đáp án đúng, bạn chọn, giải thích, ảnh gốc).

---

## 7. Design system

Token khai báo một lần trong `src/design/tokens.css` (Tailwind v4 `@theme`), dùng chung cho cả CSS và canvas 3D (đọc bằng `getComputedStyle`).

| Nhóm | Giá trị đề xuất (sáng) |
|---|---|
| Nền | `--color-canvas #F1FAF4` (mint rất nhạt), `--color-surface #FFFFFF`, `--color-surface-soft #E6F5EC` |
| Chữ | `--color-ink #0E2A1E` (xanh đen), `--color-ink-muted #4A6457`, `--color-ink-faint #8AA095` (chỉ cho chữ phụ lớn) |
| Nhấn | `--gradient-accent: linear-gradient(135deg, #8EE27A, #3FD0B6)` (xanh lá → ngọc), `--color-accent-ink #0B5E46` |
| Ngữ nghĩa | đúng `#127A4A` / nền `#DDF5E6`, sai `#B3261E` / `#FBE7E4`, chưa chắc `#8A5A00` / `#FFF1D1` |
| Sidebar | mục chọn nền `#0E2A1E`, icon trắng |
| Radius | `sm 10`, `md 16`, `lg 24`, `pill 999` |
| Spacing | thang 4 px: `1=4 … 6=24, 8=32, 12=48, 16=64` |
| Đổ bóng | chỉ một mức `0 1px 2px rgb(14 42 30 / .06)`; viền mảnh thay cho bóng |
| Chữ | Space Grotesk 500/700 cho tiêu đề, điểm lớn `clamp(64px, 9vw, 120px)`; Be Vietnam Pro 400/500 cho câu hỏi 20–24 px, phương án 17–18 px |

Tương phản: mọi cặp chữ/nền đạt WCAG AA (4.5:1 chữ thường, 3:1 chữ ≥ 24 px và icon), kiểm bằng script trong test. Bản tối dùng cùng tên token.

---

## 8. Đảo 3D

- Toàn bộ dựng bằng code: `BufferGeometry` với đỉnh được làm nhiễu theo seed cố định, `flatShading`, `MeshStandardMaterial` màu lấy từ token. Không tải file model.
- Thành phần: khối đáy xanh lam nhọn (cone/icosahedron biến dạng), lớp đất, mặt cỏ, núi đá (cone nhiễu), cây thông (2–3 tầng cone), cây tán lớn (thân + cụm icosahedron), bụi, hoa.
- Cảnh: đảo nhấp nhô nhẹ theo sin, `OrbitControls` của drei chỉ cho xoay (tắt zoom/pan), giới hạn góc cực và góc phương vị, ánh sáng hemisphere + directional mềm, không bóng đổ nặng.
- Phát triển: cấp 1–5 quyết định nền tảng; 6 cụm theo chương bật/tắt riêng; cụm mới mở mọc lên bằng spring.
- Hiệu năng: `React.lazy` + `Suspense` (chunk riêng, không có trong màn làm bài), `dpr={[1, 1.75]}`, `frameloop="demand"` khi đứng yên, dừng hẳn khi tab ẩn (`visibilitychange`) hoặc ra khỏi khung nhìn, `prefers-reduced-motion` → không nhấp nhô, không animation mọc cây (hiện ngay).
- Không có WebGL hoặc lỗi context: hiện ảnh tĩnh của đúng cấp (5 ảnh WebP chụp từ chính cảnh 3D ở giai đoạn 4, lưu trong `features/island/fallback/`) kèm alt mô tả.
- Chỉ xuất hiện ở Trang chủ và Kết quả.

---

## 9. Tiếp cận, responsive, PWA

- Bàn phím: mọi thao tác có focus ring rõ; phím tắt cũ giữ nguyên + `F` đánh dấu câu; dialog bẫy focus, `Esc` đóng; `aria-live` cho phản hồi đúng/sai và đồng hồ (thông báo mốc 5 phút, 1 phút).
- Breakpoint: `< 768` thanh dưới + panel phải xuống dưới; `768–1279` rail icon + panel phải xuống dưới; `≥ 1280` bố cục 3 cột như ảnh mẫu.
- PWA: giữ cấu hình workbox, chiến lược cache ảnh, shortcut, `registerType: 'prompt'`; font tự host được precache nên offline đủ dấu; chunk 3D được precache để đảo vẫn chạy offline; màu manifest đổi sang bộ mint.
- Icon app mới theo đảo (sinh bằng script từ ảnh tĩnh cấp 5).

---

## 10. Test

| Nhóm | Nội dung |
|---|---|
| Chấm điểm | `isCorrect` câu 1/2/3 đáp án, chọn thiếu, chọn thừa; tổng điểm, điểm hệ 10, bỏ trống tính sai |
| Thành thạo | `m(q)` các trường hợp mẫu ở mục 3, điểm chương, cấp đảo ở biên 19/20…79/80, chương hoàn thành ở 69,99/70 |
| Đồng hồ | `formatClock`, đếm ngược theo `deadline` (fake timers), tự nộp đúng một lần khi hết giờ, tải lại giữa chừng thời gian còn lại đúng |
| Lưu tiến độ | Đọc fixture `progress:v1` thật của bản cũ, ghi lại giữ nguyên cấu trúc; trường mới tuỳ chọn; id không còn tồn tại bị loại khỏi `wrong`; localStorage lỗi/đầy không làm sập app |
| Phiên làm bài | Tiếp tục/làm lại, thi thử không chấm trước khi nộp, `retry` chỉ chứa câu sai của bài |
| Toàn vẹn dữ liệu | `verify-data` (mục 4.2) chạy trong `npm test` |
| Giao diện | Test Testing Library cho phím 1–4/Enter, hộp xác nhận nộp bài, nhãn chữ đúng/sai |

---

## 11. Các giai đoạn

Mỗi giai đoạn kết thúc bằng: `npm run build` + `npm test` xanh → chụp màn hình 1440 px và 390 px vào `docs/redesign/screenshots/<giai-đoạn>/` → so với ảnh mẫu, tự sửa chỗ lệch → commit (conventional commits) trên nhánh `redesign` → báo ngắn gọn.

| GĐ | Nội dung | Xong khi |
|---|---|---|
| **1. Dữ liệu & logic** | Tag `legacy-v1`, nhánh `redesign`; cài Vitest + tsx; `migrate-data`, `verify-data`, `audit-answers` + `data-audit.md`; store Zustand đọc key v1; `grading`, `mastery`, `achievements`, `session`, `timer` + test | 0 khác biệt dữ liệu, danh sách câu nghi sai gửi anh/chị, test xanh. App cũ vẫn chạy trên logic mới (chưa đổi giao diện) |
| **2. Design system & layout** | Tailwind v4, token, font, component nền; AppShell: rail/thanh dưới, breadcrumb, panel phải, dải thông báo; Trang chủ với thang điểm + huy hiệu (đảo là khung giữ chỗ ảnh tĩnh tạm) | Trang chủ khớp bố cục ảnh mẫu ở 1440/390 |
| **3. Màn ôn/thi** | Đề, Chương, Thầy, Setup, Làm bài (đánh dấu câu, phím), Thi thử (đồng hồ, xác nhận, reload), Kết quả (làm lại câu sai), Thống kê, Ảnh gốc, Giải thích | Mọi tính năng ở mục 1.4 chạy, kiểm tay từng chế độ trên trình duyệt |
| **4. Đảo 3D** | Dựng đảo, 5 cấp, 6 cụm, animation, kéo xoay, ảnh tĩnh thay thế, gắn vào Trang chủ và Kết quả | Đảo đổi đúng theo tiến độ thật; tắt WebGL thấy ảnh tĩnh |
| **5. Tối ưu & PWA** | Lazy chunk, dpr, dừng khi ẩn, reduced‑motion, precache font + 3D, manifest/icon mới, Lighthouse, kiểm offline bằng DevTools | Offline ôn được đủ, Lighthouse PWA/a11y đạt, bundle trang làm bài không chứa three.js |

Sau giai đoạn 5: hỏi anh/chị trước khi push/deploy.

---

## 12. Rủi ro đã thấy

- **Tiến độ cũ chỉ có `lastCorrect` và tỉ lệ đúng**, không có chuỗi lần đúng liên tiếp, nên công thức thành thạo dựa trên hai đại lượng đó.
- **Ứng dụng PWA đã cài** sẽ nhận bản mới qua toast "Cập nhật"; vì giữ cùng scope, key và URL nên không mất dữ liệu.
- **Câu dài (dài nhất 496 ký tự, trung vị 88; phương án dài nhất 218)** sẽ phá bố cục điểm lớn kiểu ảnh mẫu nếu đặt cạnh nhau; màn làm bài vì vậy dùng bố cục đọc riêng, không đặt 3D.
- **README ghi 602 câu, manifest ghi 518**: sẽ sửa README theo số đo thật.
