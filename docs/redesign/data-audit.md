# Báo cáo dữ liệu: chuyển đổi và đối chiếu đáp án

> Sinh tự động bằng `npx tsx scripts/audit-answers.ts`. Không có dữ liệu nào bị sửa bởi script này.

## 1. Chuyển dữ liệu (bản cũ `legacy-v1` → `src/data` mới)

- So từng trường của 713 câu (518 FE + 195 của thầy), thứ tự câu trong 18 đề và 4 bộ của thầy, toàn bộ giải thích: **55 khác biệt**.
- Bộ của thầy thêm sau bản cũ (trò chơi mới, trích nguyên văn bằng `scripts/extract_teacher.py`): thay-5 (51 câu), thay-6 (50 câu), thay-7 (65 câu), thay-8 (20 câu).
- Quy tắc toàn vẹn (id trùng, đáp án trỏ vào phương án có thật, phương án rỗng, câu thuộc đề…): **0 lỗi**.
- Bảng số lượng đầy đủ: chạy `npm run data:verify`.

### Câu lặp lại trong cùng một đề

Hai đề gốc in cùng một câu hai lần (đã xem ảnh: hai ảnh giống hệt nhau). Dữ liệu giữ nguyên như đề gốc; app tính đó là một câu, trả lời ở vị trí này thì vị trí kia cũng được tính.

| Đề | Câu | Vị trí trong đề |
|---|---|---|
| SP24 | `fa24-009` Hồ Chí Minh đã đề ra những nhiệm vụ cấp bách của Nhà nước Việt Nam Dân chủ Cộng hòa vào thời điểm nào? | 12 và 24 |
| SU25 | `fa25-002` Tác phẩm Đời sống mới được Hồ Chí Minh công bố năm nào? | 5 và 8 |

## 2. Đối chiếu đáp án với nguồn gốc

Nguồn: `../HCM202_FE_DeThi_DapAn/<đề>/dap_an.csv` (đáp án theo đề, có độ tin cậy) và chữ OCR của từng ảnh (`.cache/ocr_raw.json`, đã áp bản sửa tay `scripts/overrides.json`).

| Kết quả cho từng ảnh (1 câu trong 1 đề) | Số ảnh |
|---|---:|
| Khớp: cùng chữ cái, cùng nội dung | 946 |
| Khớp nội dung, chỉ khác thứ tự A/B/C/D giữa các đề | 33 |
| **Lệch**: CSV của đề chọn nội dung khác đáp án trong app | 34 |
| Không kiểm tự động được (OCR không rõ) | 27 |
| Không có dòng CSV | 0 |
| Tổng | 1040 |

Chữ cái đáp án lưu cho từng đề so với cột *Đáp án* của CSV: **32 chỗ khác**.

### 2.1 Câu nghi sai chưa có nhãn "chưa chắc" (17 câu)

Đây là các câu cần anh/chị xem lại. App không tự đổi đáp án; quyết định xong thì sửa qua `scripts/overrides.json` / pipeline.

| Câu | Nội dung | App chọn | Đề lệch (câu số, CSV chọn → tương ứng trong app, độ tin cậy) | Ảnh |
|---|---|---|---|---|
| `fa24-034` | Chọn phương án trả lời đúng với một trong những giai đoạn hình thành và phát triển tư tưởng Hồ Chí Minh? | C. Từ năm 1911 - 1920: Thời kỳ hình thành tư tưởng y… | FA24 câu 34: B → B (Chắc chắn (nhiều người cùng chọn))<br>FA26 C2 câu 13: B → B (Chắc chắn (nhiều người cùng chọn))<br>SP24 câu 28: B → B (Chắc chắn (nhiều người cùng chọn))<br>SU25 câu 37: B → B (Chắc chắn (nhiều người cùng chọn))<br>SU26 B5 câu 4: B → B (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA24-FE/hcm202-fa24-fe_034.webp) [ảnh](../../public/q/HCM202-FA26-C2-FE/hcm202-fa26-c2-fe_013.webp) [ảnh](../../public/q/HCM202-SP24-FE/hcm202-sp24-fe_028.webp) [ảnh](../../public/q/HCM202-SU25-FE/hcm202-su25-fe_037.webp) [ảnh](../../public/q/HCM202-SU26-B5-FE/hcm202-su26-b5-fe_004.webp) |
| `fa25-044` | Theo Hồ Chí Minh, nguyên tắc hiệp thương dân chủ đòi hỏi tất cả mọi vấn đề của Mặt trận đều phải được đem ra … | C. Chuyên quyền độc đoán | FA25 câu 44: A → A (Khá chắc (khớp đáp án câu giống hệt ở đề khác))<br>FA26 C1 câu 27: A → A (Chắc chắn (nhiều người cùng chọn))<br>SP25 câu 48: A → A (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA25-FE/hcm202-fa25-fe_044.webp) [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_027.webp) [ảnh](../../public/q/HCM202-SP25-FE/hcm202-sp25-fe_048.webp) |
| `fa26-c1-003` | Trong mục tiêu về chủ nghĩa xã hội, theo Hồ Chí Minh mục tiêu kinh tế phải gắn bó với: | D. Mục tiêu xã hội | FA26 C1 câu 3: C → C (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_003.webp) |
| `fa26-c1-009` | Chế độ xã hội dưới sự lãnh đạo của Đảng Cộng sản và giai cấp công nhân, đánh đổ đế quốc và phong kiến, trên n… | B. Chế độ dân chủ nhân dân | FA26 C1 câu 9: A → A (CHƯA CHẮC: mình tự chọn theo giáo trình (xem ghi chú))<br>SP24 B5 câu 49: A → A (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_009.webp) [ảnh](../../public/q/HCM202-SP24-B5-FE/hcm202-sp24-b5-fe_049.webp) |
| `fa26-c1-014` | Theo Hồ Chí Minh, nhà nước do dân thể hiện ở chỗ nào? | A. Do nhân dân quyết định | FA26 C1 câu 14: D → D (CHƯA CHẮC: mình tự chọn theo giáo trình (xem ghi chú))<br>SP24 câu 36: D → D (CHƯA CHẮC: mình tự chọn theo giáo trình (xem ghi chú)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_014.webp) [ảnh](../../public/q/HCM202-SP24-FE/hcm202-sp24-fe_036.webp) |
| `fa26-c1-028` | Luật cải cách ruộng đất quy định nội dung nào? | A. Nghiêm cấm việc tiến hành bắt giữ và giết hại nhâ… | FA26 C1 câu 28: B → B (Chắc chắn (nhiều người cùng chọn))<br>SP24 câu 15: B → B (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_028.webp) [ảnh](../../public/q/HCM202-SP24-FE/hcm202-sp24-fe_015.webp) |
| `fa26-c1-029` | Luận điểm “Công cuộc giải phóng anh em chỉ có thể thực hiện bằng sự nỗ lực của bản thân anh em” là của: | C. V.I. Lênin | FA26 C1 câu 29: D → D (Chắc chắn (nhiều người cùng chọn))<br>SU25 B5 câu 48: D → D (Khá chắc (khớp đáp án câu giống hệt ở đề khác)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_029.webp) [ảnh](../../public/q/HCM202-SU25-B5-FE/hcm202-su25-b5-fe_048.webp) |
| `fa26-c1-033` | Hồ Chí Minh căn dặn: “Đối với kẻ địch, người ... phải luôn luôn ..., giữ vững lập trường, quyết không được vì… | B. Cán bộ/tỉnh táo/cảnh giác | FA26 C1 câu 33: A → A (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_033.webp) |
| `fa26-c1-036` | Trong bài nói tại lớp chỉnh huấn đầu tiên của Trung ương vào ngày 11-5-1952, Chủ tịch Hồ Chí Minh KHÔNG đề cậ… | D. Không nắm vững chính sách trường kỳ kháng chiến | FA26 C1 câu 36: A → A (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_036.webp) |
| `fa26-c1-039` | Theo Hồ Chí Minh: “Cách mệnh Pháp cũng như cách mệnh Mỹ, nghĩa là cách mệnh ..., cách mệnh ..., tiếng là cộng… | D. Tư bản/không đến nơi đến chốn/4 lần rồi. | FA26 C1 câu 39: B → B (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_039.webp) |
| `fa26-c1-045` | Quốc hội khóa I nước Việt Nam Dân chủ Cộng hòa đã họp phiên đầu tiên để lập ra các tổ chức và bộ máy, chức vụ… | C. 3/2/1946 | FA26 C1 câu 45: D → D (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_045.webp) |
| `fa26-c1-048` | “Cũng như sông thì có nguồn mới có nước, không có nguồn thì sông cạn. Cây phải có gốc, không có gốc thì cây h… | B. Đạo đức cách mạng | FA26 C1 câu 48: A → A (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_048.webp) |
| `fa26-c1-050` | Theo Hồ Chí Minh, văn hóa phải sửa đổi được những thói xấu nào? | B. Lười biếng; C. Phù hoa, xa xỉ; D. Tâm lý tiểu nông | FA26 C1 câu 50: A,B,C → A,B,C (Chắc chắn (nhiều người cùng chọn))<br>SP26 B5 RE câu 29: A,B,C → A,B,C (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_050.webp) [ảnh](../../public/q/HCM202-SP26-B5-FE-RE/hcm202-sp26-b5-fe-re_55.webp) |
| `fa26-c1-055` | “Đến ngày thắng lợi, nhân dân ta sẽ xây dựng lại đất nước ta đàng hoàng hơn, to đẹp hơn!”. Điều khẳng định tr… | D. Di chúc | FA26 C1 câu 55: C → C (Chắc chắn (nhiều người cùng chọn))<br>SP26 B5 câu 54: C → C (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_055.webp) [ảnh](../../public/q/HCM202-SP26-B5-FE/hcm202-sp26-b5-fe_054.webp) |
| `fa26-c1-057` | “Chính tâm, tu thân; tề gia, trị quốc, bình thiên hạ”. Hồ Chí Minh kế thừa tinh thần tu dưỡng đạo đức trên đâ… | B. Mạnh Tử | FA26 C1 câu 57: A → A (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C1-FE/hcm202-fa26-c1-fe_057.webp) |
| `fa26-c2-038` | Trong tư tưởng Hồ Chí Minh, nền tảng của khối đại đoàn kết dân tộc là gì? | A. Liên minh công-nông | FA26 C2 câu 38: B → B (Khá chắc (đa số chọn))<br>SU25 B5 câu 50: B → B (Khá chắc (đa số chọn))<br>SU25 câu 48: B → B (Chắc chắn (nhiều người cùng chọn))<br>SU26 C1 câu 42: B → B (Chắc chắn (nhiều người cùng chọn)) | [ảnh](../../public/q/HCM202-FA26-C2-FE/hcm202-fa26-c2-fe_038.webp) [ảnh](../../public/q/HCM202-SU25-B5-FE/hcm202-su25-b5-fe_050.webp) [ảnh](../../public/q/HCM202-SU25-FE/hcm202-su25-fe_048.webp) [ảnh](../../public/q/HCM202-SU26-C1FE/hcm202-su26-fe_042.webp) |
| `fa26-re-057` | Theo tư tưởng Hồ Chí Minh, con người mới xã hội chủ nghĩa là con người như thế nào? | C. Kế thừa những giá trị tốt đẹp của con người truyề… | FA26 RE câu 57: B → B (Khá chắc (khớp đáp án câu giống hệt ở đề khác)) | [ảnh](../../public/q/HCM202-FA26-FE-RE/hcm202-fa26-fe-re_057.webp) |

### 2.2 Câu "chưa chắc" có đề chọn đáp án khác (2 câu)

Đã gắn nhãn cảnh báo trong app và hiện ghi chú sau khi trả lời; liệt kê để đủ.

| Câu | App chọn | Đề lệch | Ghi chú trong app |
|---|---|---|---|
| `fa24-021` | A | SP24 B5 câu 13: B → B | Các đề ghi đáp án khác nhau (A, B); chọn A. |
| `sp24-023` | A | SU25 câu 17: C → C | Các đề ghi đáp án khác nhau; chọn A. |

### 2.3 Không kiểm tự động được (27 ảnh)

OCR của ảnh không đủ rõ để biết chữ cái của đề trỏ vào phương án nào. Các ảnh này chỉ được đối chiếu chữ cái với CSV (mục 2).

| Câu | Đề, câu số | Lý do | Chữ cái lưu / CSV |
|---|---|---|---|
| `fa24-re-009` | SP26 B5 câu 59 | OCR đọc 3 phương án, câu có 4 (gộp hoặc sót phương án) | A / A |
| `fa24-re-049` | SP24 câu 2 | ghép nội dung không chắc (độ giống 0.45, cách phương án ghép kế tiếp 0.04) | B / B |
| `fa24-re-049` | SU26 C1 câu 34 | ghép nội dung không chắc (độ giống 1.00, cách phương án ghép kế tiếp 0.00) | B / B |
| `fa24-re-055` | FA24 RE câu 55 | ghép nội dung không chắc (độ giống 0.99, cách phương án ghép kế tiếp 0.04) | A / A |
| `fa24-re-055` | FA26 C2 câu 19 | ghép nội dung không chắc (độ giống 1.00, cách phương án ghép kế tiếp 0.05) | A / A |
| `fa24-re-055` | SP24 câu 27 | ghép nội dung không chắc (độ giống 1.00, cách phương án ghép kế tiếp 0.05) | A / A |
| `fa24-re-055` | SU26 B5 câu 10 | ghép nội dung không chắc (độ giống 1.00, cách phương án ghép kế tiếp 0.05) | A / A |
| `fa25-022` | SU24 câu 18 | OCR đọc 3 phương án, câu có 4 (gộp hoặc sót phương án) | C / C |
| `fa25-051` | SU24 câu 15 | OCR đọc 3 phương án, câu có 4 (gộp hoặc sót phương án) | A / A |
| `fa26-c1-012` | FA26 C1 câu 12 | ghép nội dung không chắc (độ giống 1.00, cách phương án ghép kế tiếp 0.04) | A / A |
| `fa26-c1-012` | SP24 câu 5 | ghép nội dung không chắc (độ giống 1.00, cách phương án ghép kế tiếp 0.04) | A / A |
| `fa26-c1-012` | SP26 B5 câu 33 | ghép nội dung không chắc (độ giống 0.99, cách phương án ghép kế tiếp 0.04) | A / A |
| `fa26-c1-012` | SU25 B5 câu 28 | ghép nội dung không chắc (độ giống 1.00, cách phương án ghép kế tiếp 0.04) | A / A |
| `fa26-c1-024` | SP26 B5 câu 25 | OCR đọc 3 phương án, câu có 4 (gộp hoặc sót phương án) | B / B |
| `fa26-c1-060` | FA26 C1 câu 60 | ghép nội dung không chắc (độ giống 1.00, cách phương án ghép kế tiếp 0.03) | C / C |
| `fa26-c2-024` | SU24 câu 4 | OCR đọc 3 phương án, câu có 4 (gộp hoặc sót phương án) | A / A |
| `fa26-c2-042` | FA26 C2 câu 42 | ghép nội dung không chắc (độ giống 0.25, cách phương án ghép kế tiếp 0.29) | A / A |
| `fa26-c2-058` | FA26 C2 câu 58 | ghép nội dung không chắc (độ giống 0.99, cách phương án ghép kế tiếp 0.04) | A / A |
| `fa26-c2-058` | SP25 câu 13 | ghép nội dung không chắc (độ giống 1.00, cách phương án ghép kế tiếp 0.05) | A / A |
| `fa26-c2-058` | SU25 B5 câu 3 | ghép nội dung không chắc (độ giống 0.99, cách phương án ghép kế tiếp 0.05) | A / A |
| `fa26-c2-058` | SU25 câu 12 | ghép nội dung không chắc (độ giống 1.00, cách phương án ghép kế tiếp 0.05) | A / A |
| `fa26-c2-058` | SU26 B5 câu 40 | ghép nội dung không chắc (độ giống 0.99, cách phương án ghép kế tiếp 0.05) | A / A |
| `sp24-008` | SP24 câu 8 | ghép nội dung không chắc (độ giống 0.96, cách phương án ghép kế tiếp 0.04) | A / A |
| `sp24-008` | SU26 B5 câu 7 | ghép nội dung không chắc (độ giống 0.92, cách phương án ghép kế tiếp 0.08) | A / A |
| `su24-033` | SU24 câu 33 | OCR đọc 3 phương án, câu có 4 (gộp hoặc sót phương án) | A / A |
| `su24-035` | SU24 câu 35 | ghép nội dung không chắc (độ giống 0.98, cách phương án ghép kế tiếp 0.02) | D / D |
| `su24-052` | SU24 câu 52 | OCR đọc 3 phương án, câu có 4 (gộp hoặc sót phương án) | A / A |

## 3. 20 câu đang gắn nhãn "chưa chắc" trong app

| Câu | Nội dung | App chọn | Ghi chú |
|---|---|---|---|
| `fa24-021` | Theo Hồ Chí Minh, để kiểm soát quyền lực nhà nước trước tiên cần phải làm gì? | A | Các đề ghi đáp án khác nhau (A, B); chọn A. |
| `fa25-009` | Luận điểm “Đoàn kết, đoàn kết, đại đoàn kết; Thành công, thành công, đại thành công” của Chủ tịch Hồ Chí Minh… | C | comment: C×1 |
| `fa25-054` | Để có thể tận dụng thời cơ, vượt qua thách thức, trên cơ sở nhận thức và vận dụng sáng tạo tư tưởng Hồ Chí Mi… | C | comment: C×1 |
| `fa26-re-018` | Theo Hồ Chí Minh, đánh giá cán bộ cần phải như thế nào? | C | giống câu SP24/SP25, comment chia đôi B/C comment: B×4, C×4; comment chia đôi B/C; mình nghiêng C (Sửa đổi lối làm việc: muốn biết đúng cán bộ phải tự biết mình, biết người) comment: C×4, B×4, A×1; comment chia đôi B/C; mình nghiêng C (Sửa đổi lối làm việc: muốn biết đúng cán bộ phải tự biết mình, biết người) |
| `fa26-re-021` | Hồ Chí Minh quan tâm mối quan hệ với Trung Quốc trên tinh thần nào? | C | mình tự trả lời theo giáo trình |
| `fa26-re-024` | Đâu là nguyên tắc đoàn kết quốc tế trong tư tưởng Hồ Chí Minh? | A | mình tự trả lời theo giáo trình |
| `fa26-re-035` | "Tư tưởng Hồ Chí Minh là một hệ thống quan điểm toàn diện và sâu sắc về những vấn đề cơ bản của cách mạng Việ… | B | mình tự trả lời theo giáo trình |
| `fa26-re-038` | Trong tác phẩm Đường cách mệnh (Năm 1927) Hồ Chí Minh khẳng định: Cách mạng “Trước hết phải có ..., để trong … | A | mình tự trả lời theo giáo trình |
| `fa26-re-042` | Cuộc Tổng tuyển cử được tiến hành thắng lợi với chế độ phổ thông đầu phiếu được diễn ra vào thời gian nào? | D | mình tự trả lời theo giáo trình |
| `fa26-re-043` | “Tôi mong rằng Đảng ta sẽ ra sức hoạt động, góp phần đắc lực khôi phục lại khối đoàn kết giữa các đảng anh em… | A | mình tự trả lời theo giáo trình |
| `fa26-re-044` | “Người cách mạng phải có ... làm nền tảng, mới hoàn thành được nhiệm vụ cách mạng vẻ vang”. Đâu là cụm từ còn… | D | mình tự trả lời theo giáo trình |
| `fa26-re-045` | Theo Hồ Chí Minh: Con người có tính xã hội, là con người xã hội, thành viên của một cộng đồng xã hội. Được hi… | A | mình tự trả lời theo giáo trình |
| `fa26-re-046` | Theo Hồ Chí Minh: Con người là động lực của cách mạng, con người là vốn quý nhất, động lực, nhân tố “...” của… | D | mình tự trả lời theo giáo trình |
| `fa26-re-047` | Đâu không phải là nhận định về văn hóa của Hồ Chí Minh? | D | mình tự trả lời theo giáo trình |
| `fa26-re-048` | Cả cuộc đời Hồ Chí Minh chú trọng đến những điều gì trong văn hóa? | D | mình tự trả lời theo giáo trình |
| `fa26-re-049` | Hồ Chí Minh thường xuyên chú trọng quan tâm giáo dục đạo đức, chăm lo rèn luyện đạo đức cho sinh viên. Người … | A | mình tự trả lời theo giáo trình |
| `fa26-re-050` | Xây dựng con người toàn diện thể hiện những khía cạnh nào dưới đây? (Chọn 3 phương án đúng) | A, B, D | mình tự trả lời theo giáo trình |
| `fa26-re-052` | “Suốt đời học tập đạo đức, tác phong của Người, bồi dưỡng phẩm chất cách mạng, không sợ gian khổ, không sợ hy… | B | mình tự trả lời theo giáo trình |
| `sp24-023` | Theo quan điểm của Đảng Cộng sản Việt Nam tại Đại hội đại biểu toàn quốc lần thứ VII, Tư tưởng Hồ Chí Minh là… | A | Các đề ghi đáp án khác nhau; chọn A. |
| `su25-b5-054` | Đâu là sự sáng tạo của Hồ Chí Minh về Chủ nghĩa xã hội ở Việt Nam? | A | comment: A×1 |

## 5. Câu có ghi chú nhưng không gắn nhãn "chưa chắc" (6 câu)

Pipeline cũ tự bỏ nhãn theo độ tin cậy của đáp án nhưng vẫn giữ ghi chú. App chỉ hiện ghi chú trong khung cảnh báo "chưa chắc", nên người học **không thấy** các ghi chú này.

| Câu | Nội dung | App chọn | Ghi chú |
|---|---|---|---|
| `fa25-052` | Theo Hồ Chí Minh, tính chất và nhiệm vụ hàng đầu của cách mạng ở thuộc địa là gì? | A | mình tự trả lời theo giáo trình (A = Giải phóng dân tộc) |
| `fa26-re-008` | Theo Hồ Chí Minh, động lực chủ yếu để phát triển đất nước là gì? | A | mình tự trả lời theo giáo trình |
| `fa26-re-010` | Theo Hồ Chí Minh, cách mạng giải phóng dân tộc muốn thắng lợi: | A | mình tự trả lời theo giáo trình |
| `fa26-re-017` | Hồ Chí Minh lưu ý xây dựng nhà nước có hiệu lực pháp lý mạnh mẽ phải xây dựng điều gì? | A | mình tự trả lời theo giáo trình |
| `fa26-re-020` | Khi bàn về vấn đề đại đoàn kết toàn dân tộc, Hồ Chí Minh đi đến kết luận có tính tổng kết: “Đoàn kết, đoàn kế… | A | mình tự trả lời theo giáo trình |
| `fa26-re-056` | Theo quan điểm của Hồ Chí Minh đối với một quốc gia, cần, kiệm, liêm, chính là thước đo sự giàu có về vật chấ… | A | mình tự trả lời theo giáo trình |

## 4. Chữ cái lưu cho từng đề khác cột CSV

| Câu | Đề, câu số | Lưu | CSV | Kết quả theo nội dung |
|---|---|---|---|---|
| `fa24-034` | FA24 câu 34 | C | B | conflict đề này chọn nội dung của B, app chọn C |
| `fa24-034` | FA26 C2 câu 13 | C | B | conflict đề này chọn nội dung của B, app chọn C |
| `fa24-034` | SP24 câu 28 | C | B | conflict đề này chọn nội dung của B, app chọn C |
| `fa24-034` | SU25 câu 37 | C | B | conflict đề này chọn nội dung của B, app chọn C |
| `fa24-034` | SU26 B5 câu 4 | C | B | conflict đề này chọn nội dung của B, app chọn C |
| `fa25-044` | FA25 câu 44 | C | A | conflict đề này chọn nội dung của A, app chọn C |
| `fa25-044` | FA26 C1 câu 27 | C | A | conflict đề này chọn nội dung của A, app chọn C |
| `fa25-044` | SP25 câu 48 | C | A | conflict đề này chọn nội dung của A, app chọn C |
| `fa26-c1-003` | FA26 C1 câu 3 | D | C | conflict đề này chọn nội dung của C, app chọn D |
| `fa26-c1-009` | FA26 C1 câu 9 | B | A | conflict đề này chọn nội dung của A, app chọn B |
| `fa26-c1-009` | SP24 B5 câu 49 | B | A | conflict đề này chọn nội dung của A, app chọn B |
| `fa26-c1-014` | FA26 C1 câu 14 | A | D | conflict đề này chọn nội dung của D, app chọn A |
| `fa26-c1-014` | SP24 câu 36 | A | D | conflict đề này chọn nội dung của D, app chọn A |
| `fa26-c1-028` | FA26 C1 câu 28 | A | B | conflict đề này chọn nội dung của B, app chọn A |
| `fa26-c1-028` | SP24 câu 15 | A | B | conflict đề này chọn nội dung của B, app chọn A |
| `fa26-c1-029` | FA26 C1 câu 29 | C | D | conflict đề này chọn nội dung của D, app chọn C |
| `fa26-c1-029` | SU25 B5 câu 48 | C | D | conflict đề này chọn nội dung của D, app chọn C |
| `fa26-c1-033` | FA26 C1 câu 33 | B | A | conflict đề này chọn nội dung của A, app chọn B |
| `fa26-c1-036` | FA26 C1 câu 36 | D | A | conflict đề này chọn nội dung của A, app chọn D |
| `fa26-c1-039` | FA26 C1 câu 39 | D | B | conflict đề này chọn nội dung của B, app chọn D |
| `fa26-c1-045` | FA26 C1 câu 45 | C | D | conflict đề này chọn nội dung của D, app chọn C |
| `fa26-c1-048` | FA26 C1 câu 48 | B | A | conflict đề này chọn nội dung của A, app chọn B |
| `fa26-c1-050` | FA26 C1 câu 50 | B,C,D | A,B,C | conflict đề này chọn nội dung của A, B, C, app chọn B, C, D |
| `fa26-c1-050` | SP26 B5 RE câu 29 | B,C,D | A,B,C | conflict đề này chọn nội dung của A, B, C, app chọn B, C, D |
| `fa26-c1-055` | FA26 C1 câu 55 | D | C | conflict đề này chọn nội dung của C, app chọn D |
| `fa26-c1-055` | SP26 B5 câu 54 | D | C | conflict đề này chọn nội dung của C, app chọn D |
| `fa26-c1-057` | FA26 C1 câu 57 | B | A | conflict đề này chọn nội dung của A, app chọn B |
| `fa26-c2-038` | FA26 C2 câu 38 | A | B | conflict đề này chọn nội dung của B, app chọn A |
| `fa26-c2-038` | SU25 B5 câu 50 | A | B | conflict đề này chọn nội dung của B, app chọn A |
| `fa26-c2-038` | SU25 câu 48 | A | B | conflict đề này chọn nội dung của B, app chọn A |
| `fa26-c2-038` | SU26 C1 câu 42 | A | B | conflict đề này chọn nội dung của B, app chọn A |
| `fa26-re-057` | FA26 RE câu 57 | C | B | conflict đề này chọn nội dung của B, app chọn C |
