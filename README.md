# HCM202 Ôn Thi

App ôn thi trắc nghiệm **Tư tưởng Hồ Chí Minh (HCM202)** từ 18 đề FE (SP24 → FA26), phong cách pixel‑art "digital garden". Web tĩnh (React + Vite + TypeScript), không cần backend, **cài được thành app trên laptop và tablet (PWA)** và chạy offline.

## Cài thành app

Mở link Vercel của app rồi:

| Thiết bị | Cách cài |
| --- | --- |
| **Laptop Windows/macOS** (Chrome, Edge) | Bấm nút **Cài app** trên trang chủ, hoặc biểu tượng cài đặt ở cuối thanh địa chỉ → **Cài đặt**. App có cửa sổ riêng, icon ở Start menu / Dock / taskbar. |
| **iPad** (Safari) | Nút **Chia sẻ** → **Thêm vào MH chính** → **Thêm**. |
| **Tablet Android** (Chrome) | Bấm **Cài app**, hoặc menu **⋮** → **Cài đặt ứng dụng**. |

- Sau lần mở đầu, giao diện + 518 câu hỏi đã có sẵn **offline**. Ảnh gốc được lưu khi xem; muốn lưu hết một lần thì vào **Thống kê → App & dùng offline → Tải toàn bộ ảnh gốc (~34 MB)**.
- Khi có bản mới, app hiện thông báo **Cập nhật**; nếu chưa bấm, app tự cập nhật lúc bạn chuyển sang cửa sổ/tab khác (bài làm dở đã được lưu nên không mất gì, không bao giờ tải lại khi bạn đang nhìn vào bài).
- Tiến độ lưu riêng trên từng thiết bị (localStorage), không đồng bộ giữa laptop và tablet.
- Giữ chuột phải / nhấn giữ icon app để mở nhanh: Ôn câu sai, Thi thử, Thống kê.

## Tính năng

- **518 câu duy nhất** gộp từ 1.040 câu của 18 đề (câu trùng giữa các đề được gộp, kể cả khi thứ tự A/B/C/D khác nhau — đáp án được ánh xạ lại).
- Chế độ ôn: **theo đề** (đúng thứ tự đề gốc), **theo chương** (I–VI), **trộn ngẫu nhiên N câu** (lọc theo chương, bỏ câu chưa chắc), **thi thử hẹn giờ** (mặc định 60 câu / 60 phút, chỉ hiện đáp án khi nộp, hết giờ tự nộp), **ôn câu sai**.
- Chọn đáp án là biết ngay đúng/sai, mèo pixel vui/buồn; nút **xem ảnh gốc** (mỗi đề chứa câu đó một tab).
- Câu **chưa chắc** (20 câu) có nhãn cảnh báo; ghi chú chỉ hiện sau khi trả lời để không lộ đáp án.
- Câu có **đáp án in sẵn trên ảnh đề** (FA26 C1, FA26 C2) chấm theo đáp án in đó, kể cả khi bình luận chọn khác (16 câu, ghi trong `scripts/overrides.json`). Giải thích của các câu này ghi "Lưu ý" khi đáp án in trái với giáo trình. Ô được tick trong ảnh chụp lúc làm bài (SP24, SU24) không phải đáp án; khung ảnh gốc ghi chú điều đó (`src/data/explain/ticked-screenshots.json`).
- Hỗ trợ câu **nhiều đáp án** (10 câu "Choose 2/3 answers") và câu chỉ có 3 lựa chọn.
- Tiến độ, câu sai, điểm, bài làm dở lưu trong **localStorage**; reload giữa bài vẫn tiếp tục được. Trang **thống kê** theo đề, theo chương, lịch sử làm bài.
- Phím tắt: `A` `B` `C` `D` (hoặc `1`–`4`) chọn, `Enter` kiểm tra / câu tiếp, `←` `→` chuyển câu, `I` xem ảnh gốc, `G` mở giải thích, `Esc` đóng ảnh.
- Mỗi câu có phần **Xem giải thích** (hiện sau khi trả lời, và trong danh sách xem lại câu sai). Khi chọn sai, khung **Vì sao sai?** tự mở: giải thích phương án bạn chọn sai ở đâu, rồi chỉ ra đáp án đúng và lý do.
  - `src/data/explain/why.json`: vì sao đáp án đúng là đúng (soạn theo đợt trong `.cache/explain/ex_*.json`).
  - `src/data/explain/option-notes.json`: vì sao từng phương án sai là sai. Soạn theo đợt trong `.cache/option_notes/on_*.json`, gộp bằng `scripts/merge_option_notes.py` (bỏ ghi chú trỏ vào đáp án đúng hoặc id không còn tồn tại).
  - `src/data/explain/answer-basis.json`: dòng **Nguồn đáp án** cuối khung giải thích của mỗi câu FE: đáp án in sẵn trên đề (FA26 C1/C2), hay theo comment trên fuexam (bao nhiêu lượt chọn đáp án đó, gộp mọi đề có câu này), đã đối chiếu giáo trình hay vẫn chưa chắc. Sinh bằng `python -I scripts/answer_basis.py ../HCM202_FE_DeThi_DapAn` (đọc `dap_an.csv` của từng đề và `scripts/overrides.json`); chạy lại khi đáp án thay đổi.
  - `scripts/check_explanations.py` báo câu hoặc phương án còn thiếu giải thích sau khi build lại dữ liệu.
- **Đề của thầy**: 381 câu: 7 trò chơi ôn tập thầy làm cộng 1 đề PT (Giải Mã Bức Tranh – Chương I + tiểu sử, Người đi tìm hình của nước – mốc năm Chương II, Sứ Mệnh Thời Đại – Chương III, Lá Thư Từ Hương Cảng – Chương IV phần Đảng, Giải Mã Mê Cung – Chương IV phần Nhà nước, kèm 19 câu phần Đảng thầy để trong mã game, Trúc Xanh – Chương V, trò này không kèm giải thích, Ghép Hình Đoàn Kết – Chương V, 65 câu trắc nghiệm, không kèm giải thích, bỏ phần đuổi hình bắt chữ, và Đề PT 20 câu – Chương II–V, đề gốc không kèm đáp án nên đáp án + giải thích được soạn tay theo giáo trình trong `scripts/teacher_pt.json`, giữ nguyên thứ tự A–D của đề), làm theo từng trò hoặc trộn tất cả. Câu của thầy tách riêng khỏi ngân hàng đề FE (không lẫn vào trộn ngẫu nhiên / thi thử), nhưng câu sai vẫn vào danh sách ôn câu sai.
  - Dữ liệu: `src/data/bank/teacher.json` + `src/data/explain/why-teacher.json`, sinh bằng `npx tsx scripts/export-legacy.ts --to .cache/data`, rồi `python -I scripts/extract_teacher.py .cache/data thay-5=<game.html> thay-6=<game.html> thay-7=<assets/index-*.js> thay-8=scripts/teacher_pt.json …` (chỉ trích lại các bộ được nêu, các bộ khác giữ nguyên), rồi `npm run data:migrate -- --from .cache/data`. Trong mã trò chơi đáp án đúng luôn đứng đầu, script xáo A/B/C/D theo id nên ổn định giữa các lần build.
  - Câu "mốc năm" được chuyển thành trắc nghiệm với 3 năm nhiễu lân cận; 2 câu thử thách cuối (bản đồ thiếu Hoàng Sa, Trường Sa; "con rắn độc" tập trung ở thuộc địa) vốn là câu tự luận / bắn mục tiêu nên phương án nhiễu do script tự soạn.
- **Học theo phần**: đề, chương và bộ của thầy dài hơn 20 câu được chia thành các phần tối đa 20 câu (`src/features/quiz/parts.ts`). Trong một phần, hết lượt mà còn câu sai hoặc bỏ trống thì có vòng mới chỉ gồm các câu đó, lặp tới khi đúng hết mới tính là hoàn thành phần (`rounds.ts`); điểm tính theo lần làm đầu. Nút chính của mỗi chương / bộ đi theo phần đầu tiên chưa hoàn thành (`partProgress.ts`), lượt làm cả bộ vẫn mở được bằng liên kết bên dưới.
- **Đồng bộ thiết bị** (trang *Đồng bộ*): máy A bấm *Tạo mã đồng bộ* được mã 8 ký tự (vd `K7Q2-MX9P`), máy B nhập mã đó. Tiến độ hai máy được gộp (câu làm ở cả hai nơi lấy lần trả lời mới hơn, lịch sử bài làm cộng lại), rồi tự đồng bộ khi làm bài, khi mở lại app và mỗi phút. Không cần tài khoản; ai có mã đều xem và sửa được tiến độ đó. Mã hết hạn nếu một năm không đồng bộ.
- **Âm thanh** chiptune tự tổng hợp bằng Web Audio API (không dùng file): tiếng đúng / sai khi chọn đáp án và nhạc khi hết chương / hết bài (vui, bình thường hoặc buồn theo điểm). Nút loa trên header để tắt/bật.
- Dark mode (theo hệ thống + nút chuyển), dùng tốt trên điện thoại.

## Chạy

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # xuất ra dist/ (kèm sw.js + manifest.webmanifest)
npm run preview  # chạy thử bản build, có service worker (http://localhost:4173)
npm test         # Vitest: chấm điểm, điểm thành thạo, đồng hồ, lưu tiến độ, toàn vẹn dữ liệu
```

## Deploy

- **Vercel** (đang dùng): import repo, Vercel tự nhận Vite (`vercel.json`, đã cấu hình header để `sw.js` luôn được kiểm tra bản mới). PWA cần HTTPS — Vercel có sẵn.
- **Đồng bộ thiết bị** cần một kho Redis: trên Vercel vào *Storage → Upstash for Redis* (gói miễn phí), nối vào project để Vercel tự thêm biến `KV_REST_API_URL` và `KV_REST_API_TOKEN` (hoặc tự đặt `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`), rồi deploy lại. API nằm ở `api/sync.ts` (Vercel Function, gọi REST của Upstash bằng `fetch`, không cần thư viện). Chưa có kho thì trang Đồng bộ báo "Máy chủ đồng bộ chưa được bật". Khi chạy `npm run dev`, `/api/sync` dùng kho trong bộ nhớ (mất khi tắt dev server) để thử trên máy.
- **GitHub Pages** (tùy chọn): bật *Settings → Pages → Source: GitHub Actions*, rồi chạy tay workflow `.github/workflows/deploy.yml` ở tab Actions.

Web dùng hash routing (`#/quiz?...`) và `base: './'` nên chạy được ở mọi đường dẫn con, không cần cấu hình rewrite.

## Cấu trúc

```
src/
  data/            bank/, explain/, exams.json, manifest.json (sinh bằng script), catalog.ts, types.ts
  features/
    home/          trang chủ: hero, chế độ, 18 đề, 6 chương
    quiz/          làm bài, thi thử, kết quả, logic phiên (session.ts)
    setup/         cấu hình trộn N câu / thi thử
    stats/         thống kê theo đề, chương, lịch sử
    progress/      store localStorage (useSyncExternalStore)
    theme/         dark mode
    pwa/           service worker, nút cài app, báo cập nhật, tải ảnh offline
    sound/         âm thanh đúng/sai/hết bài (Web Audio)
  components/      Panel, Cat/Sprite, ImageModal, ProgressBar, icons
  styles/global.css  token màu (chỉ 4 màu), font, toàn bộ style pixel
public/
  q/<đề>/          ảnh gốc từng câu
  art/             asset mèo, cảnh, dải đất, icon pixel (đã cắt từ sheet)
scripts/           pipeline dữ liệu (Python)
```

## Dữ liệu & pipeline

Ngân hàng câu hỏi nằm trong `src/data/`:

| File | Nội dung |
|---|---|
| `bank/fe.json` | 518 câu FE (câu hỏi, phương án, đáp án, nguồn ảnh, chương) |
| `bank/teacher.json` | 381 câu + 8 bộ "Đề của thầy" |
| `exams.json` | 18 đề, giữ đúng thứ tự câu của đề gốc (SP24 và SU25 có một câu in hai lần, giữ nguyên) |
| `explain/*.json` | giải thích đáp án đúng, ghi chú vì sao phương án sai (tải lười) |
| `manifest.json` | số lượng + SHA‑256 từng câu; `npm test` báo lỗi nếu dữ liệu bị sửa tay |

Kiểm tra và đối chiếu (chỉ đọc, không sửa dữ liệu):

```bash
npm run data:verify   # so từng trường với bản v1 (tag legacy-v1), in bảng số lượng
npm run data:audit    # đối chiếu đáp án với dap_an.csv + chữ OCR từng đề → docs/redesign/data-audit.md
```

Dữ liệu được sinh từ thư mục `HCM202_FE_DeThi_DapAn` (ảnh câu hỏi + `dap_an.csv`). Các bước Python làm việc trên bố cục phẳng cũ trong thư mục tạm `.cache/data`, cuối cùng `scripts/migrate-data.ts` chép sang `src/data` và ghi lại `manifest.json`:

1. `scripts/ocr_extract.py` — OCR ảnh bằng Tesseract (`vie`, tessdata_best), tự cắt bỏ cột checkbox của ảnh FAP cũ (theo vạch đỏ), thử nhiều chế độ phân trang, tách câu hỏi + lựa chọn. Kết quả cache ở `.cache/ocr_raw.json`.
2. `scripts/build_data.py` — ghép với đáp án CSV, lọc rác giao diện, sửa dấu theo ngữ cảnh (bigram của chính kho câu), gộp câu trùng (so khớp mờ câu hỏi + tập lựa chọn), bầu đáp án theo độ tin cậy, áp `scripts/overrides.json` (các câu sửa tay).
3. `scripts/classify_chapters.py` — gán chương I–VI bằng TF‑IDF so với slide bài giảng + từ khóa. Sửa tay chương ở `scripts/chapter_overrides.json` (`{"<id>": 3}`).

Chạy lại toàn bộ (cần Python có `pillow numpy rapidfuzz` và Tesseract + `vie.traineddata`):

```bash
PY=python TESS=tesseract TESSDATA=/path/to/tessdata npm run data
```

Nếu đã có `.cache/ocr_raw.json` thì bước OCR được bỏ qua. Sau khi chạy, xem khác biệt bằng `npm run data:verify -- --against git:HEAD`.

> Lưu ý: chữ được OCR từ ảnh nên vẫn có thể sai chính tả nhỏ; luôn có nút xem ảnh gốc. Đáp án tổng hợp từ cộng đồng (fuexam) — câu chưa chắc đã được gắn nhãn.

## Thiết kế

- Mục tiêu: mặt đọc yên tĩnh để tập trung vào câu hỏi. Màu chỉ dùng khi có nghĩa: xanh dương cho thao tác và lựa chọn, xanh lá là đúng, đỏ là sai, vàng là đáp án chưa chắc. Có sẵn giao diện sáng và tối.
- Font: **Be Vietnam Pro** cho toàn bộ nội dung (thiết kế riêng cho tiếng Việt, dấu rõ). **VT323** chỉ dùng cho các con số và mã đề, ăn khớp với mèo pixel.
- Mèo pixel là điểm nhấn duy nhất: phản ứng khi trả lời đúng/sai và khi xem kết quả. Ảnh dùng `image-rendering: pixelated`.
- Icon: asset tự vẽ + [pixelarticons](https://pixelarticons.com/).
