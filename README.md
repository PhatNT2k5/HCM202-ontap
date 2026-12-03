# HCM202 Ôn Thi

App ôn thi trắc nghiệm **Tư tưởng Hồ Chí Minh (HCM202)** từ 18 đề FE (SP24 → FA26), phong cách pixel‑art "digital garden". Web tĩnh (React + Vite + TypeScript), không cần backend, **cài được thành app trên laptop và tablet (PWA)** và chạy offline.

## Cài thành app

Mở link Vercel của app rồi:

| Thiết bị | Cách cài |
| --- | --- |
| **Laptop Windows/macOS** (Chrome, Edge) | Bấm nút **Cài app** trên trang chủ, hoặc biểu tượng cài đặt ở cuối thanh địa chỉ → **Cài đặt**. App có cửa sổ riêng, icon ở Start menu / Dock / taskbar. |
| **iPad** (Safari) | Nút **Chia sẻ** → **Thêm vào MH chính** → **Thêm**. |
| **Tablet Android** (Chrome) | Bấm **Cài app**, hoặc menu **⋮** → **Cài đặt ứng dụng**. |

- Sau lần mở đầu, giao diện + 602 câu hỏi đã có sẵn **offline**. Ảnh gốc được lưu khi xem; muốn lưu hết một lần thì vào **Thống kê → App & dùng offline → Tải toàn bộ ảnh gốc (~34 MB)**.
- Khi có bản mới, app hiện thông báo **Cập nhật** (không tự tải lại giữa lúc đang thi).
- Tiến độ lưu riêng trên từng thiết bị (localStorage), không đồng bộ giữa laptop và tablet.
- Giữ chuột phải / nhấn giữ icon app để mở nhanh: Ôn câu sai, Thi thử, Thống kê.

## Tính năng

- **602 câu duy nhất** gộp từ 1.040 câu của 18 đề (câu trùng giữa các đề được gộp, kể cả khi thứ tự A/B/C/D khác nhau — đáp án được ánh xạ lại).
- Chế độ ôn: **theo đề** (đúng thứ tự đề gốc), **theo chương** (I–VI), **trộn ngẫu nhiên N câu** (lọc theo chương, bỏ câu chưa chắc), **thi thử hẹn giờ** (mặc định 60 câu / 60 phút, chỉ hiện đáp án khi nộp, hết giờ tự nộp), **ôn câu sai**.
- Chọn đáp án là biết ngay đúng/sai, mèo pixel vui/buồn; nút **xem ảnh gốc** (mỗi đề chứa câu đó một tab).
- Câu **chưa chắc** (20 câu) có nhãn cảnh báo; ghi chú chỉ hiện sau khi trả lời để không lộ đáp án.
- Hỗ trợ câu **nhiều đáp án** (10 câu "Choose 2/3 answers") và câu chỉ có 3 lựa chọn.
- Tiến độ, câu sai, điểm, bài làm dở lưu trong **localStorage**; reload giữa bài vẫn tiếp tục được. Trang **thống kê** theo đề, theo chương, lịch sử làm bài.
- Phím tắt: `A` `B` `C` `D` (hoặc `1`–`4`) chọn, `Enter` kiểm tra / câu tiếp, `←` `→` chuyển câu, `I` xem ảnh gốc, `G` mở giải thích, `Esc` đóng ảnh.
- Mỗi câu có phần **Xem giải thích** (hiện sau khi trả lời, và trong danh sách xem lại câu sai). Khi chọn sai, khung **Vì sao sai?** tự mở: giải thích phương án bạn chọn sai ở đâu, rồi chỉ ra đáp án đúng và lý do.
  - `src/data/explanations.json`: vì sao đáp án đúng là đúng (soạn theo đợt trong `.cache/explain/ex_*.json`).
  - `src/data/option_notes.json`: vì sao từng phương án sai là sai. Soạn theo đợt trong `.cache/option_notes/on_*.json`, gộp bằng `scripts/merge_option_notes.py` (bỏ ghi chú trỏ vào đáp án đúng hoặc id không còn tồn tại).
  - `scripts/check_explanations.py` báo câu hoặc phương án còn thiếu giải thích sau khi build lại dữ liệu.
- **Đề của thầy**: 195 câu trích từ 4 trò chơi ôn tập thầy làm (Giải Mã Bức Tranh – Chương I + tiểu sử, Người đi tìm hình của nước – mốc năm Chương II, Sứ Mệnh Thời Đại – Chương III, Lá Thư Từ Hương Cảng – Chương IV), làm theo từng trò hoặc trộn tất cả. Câu của thầy tách riêng khỏi ngân hàng đề FE (không lẫn vào trộn ngẫu nhiên / thi thử), nhưng câu sai vẫn vào danh sách ôn câu sai.
  - Dữ liệu: `src/data/teacher.json` + `src/data/teacher_explanations.json`, sinh bằng `python -I scripts/extract_teacher.py <game1.html> <game2.html> <game3.html> <game4.html>` từ HTML của 4 trò. Trong mã trò chơi đáp án đúng luôn đứng đầu, script xáo A/B/C/D theo id nên ổn định giữa các lần build.
  - Câu "mốc năm" được chuyển thành trắc nghiệm với 3 năm nhiễu lân cận; 2 câu thử thách cuối (bản đồ thiếu Hoàng Sa, Trường Sa; "con rắn độc" tập trung ở thuộc địa) vốn là câu tự luận / bắn mục tiêu nên phương án nhiễu do script tự soạn.
- **Âm thanh** chiptune tự tổng hợp bằng Web Audio API (không dùng file): tiếng đúng / sai khi chọn đáp án và nhạc khi hết chương / hết bài (vui, bình thường hoặc buồn theo điểm). Nút loa trên header để tắt/bật.
- Dark mode (theo hệ thống + nút chuyển), dùng tốt trên điện thoại.

## Chạy

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # xuất ra dist/ (kèm sw.js + manifest.webmanifest)
npm run preview  # chạy thử bản build, có service worker (http://localhost:4173)
```

## Deploy

- **Vercel** (đang dùng): import repo, Vercel tự nhận Vite (`vercel.json`, đã cấu hình header để `sw.js` luôn được kiểm tra bản mới). PWA cần HTTPS — Vercel có sẵn.
- **GitHub Pages** (tùy chọn): bật *Settings → Pages → Source: GitHub Actions*, rồi chạy tay workflow `.github/workflows/deploy.yml` ở tab Actions.

Web dùng hash routing (`#/quiz?...`) và `base: './'` nên chạy được ở mọi đường dẫn con, không cần cấu hình rewrite.

## Cấu trúc

```
src/
  data/            questions.json, exams.json (sinh tự động), catalog.ts, types.ts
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

Dữ liệu trong `src/data/` được sinh từ thư mục `HCM202_FE_DeThi_DapAn` (ảnh câu hỏi + `dap_an.csv`):

1. `scripts/ocr_extract.py` — OCR ảnh bằng Tesseract (`vie`, tessdata_best), tự cắt bỏ cột checkbox của ảnh FAP cũ (theo vạch đỏ), thử nhiều chế độ phân trang, tách câu hỏi + lựa chọn. Kết quả cache ở `.cache/ocr_raw.json`.
2. `scripts/build_data.py` — ghép với đáp án CSV, lọc rác giao diện, sửa dấu theo ngữ cảnh (bigram của chính kho câu), gộp câu trùng (so khớp mờ câu hỏi + tập lựa chọn), bầu đáp án theo độ tin cậy, áp `scripts/overrides.json` (các câu sửa tay).
3. `scripts/classify_chapters.py` — gán chương I–VI bằng TF‑IDF so với slide bài giảng + từ khóa. Sửa tay chương ở `scripts/chapter_overrides.json` (`{"<id>": 3}`).

Chạy lại toàn bộ (cần Python có `pillow numpy rapidfuzz` và Tesseract + `vie.traineddata`):

```bash
PY=python TESS=tesseract TESSDATA=/path/to/tessdata npm run data
```

Nếu đã có `.cache/ocr_raw.json` thì bước OCR được bỏ qua.

> Lưu ý: chữ được OCR từ ảnh nên vẫn có thể sai chính tả nhỏ; luôn có nút xem ảnh gốc. Đáp án tổng hợp từ cộng đồng (fuexam) — câu chưa chắc đã được gắn nhãn.

## Thiết kế

- Mục tiêu: mặt đọc yên tĩnh để tập trung vào câu hỏi. Màu chỉ dùng khi có nghĩa: xanh dương cho thao tác và lựa chọn, xanh lá là đúng, đỏ là sai, vàng là đáp án chưa chắc. Có sẵn giao diện sáng và tối.
- Font: **Be Vietnam Pro** cho toàn bộ nội dung (thiết kế riêng cho tiếng Việt, dấu rõ). **VT323** chỉ dùng cho các con số và mã đề, ăn khớp với mèo pixel.
- Mèo pixel là điểm nhấn duy nhất: phản ứng khi trả lời đúng/sai và khi xem kết quả. Ảnh dùng `image-rendering: pixelated`.
- Icon: asset tự vẽ + [pixelarticons](https://pixelarticons.com/).
