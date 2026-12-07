/**
 * Milestones for the "Mốc thời gian" page. Every entry is backed by questions in the FE bank or
 * the teacher's sets (answers checked against src/data/bank/*.json), so the page teaches what is tested.
 */

export interface TimelineEvent {
  /** first year of the event; used for sorting and for counting questions that mention it */
  year: number
  /** what is shown in the date column, e.g. "5/6/1911" or "1913 – 1917" */
  when: string
  text: string
  place?: string
}

export interface TimelinePeriod {
  id: string
  /** e.g. "1911 – 1920" */
  range: string
  /** first year that belongs to this period; questions are filed under the last period that starts at or before their year */
  from: number
  title: string
  /** one-line memory hook for the whole period */
  hook: string
  events: TimelineEvent[]
}

export const PERIODS: TimelinePeriod[] = [
  {
    id: 'truoc-1911',
    range: 'Trước 1911',
    from: 0,
    title: 'Hình thành tư tưởng yêu nước',
    hook: 'Quê hương, gia đình và cảnh nước mất nhà tan nuôi lòng yêu nước.',
    events: [
      { year: 1858, when: '1858', text: 'Thực dân Pháp bắt đầu xâm lược Việt Nam.', place: 'Đà Nẵng' },
      {
        year: 1890,
        when: '19/5/1890',
        text: 'Hồ Chí Minh (Nguyễn Sinh Cung) ra đời ở làng Hoàng Trù (làng Chùa), quê ngoại.',
        place: 'Kim Liên, Nam Đàn, Nghệ An',
      },
      { year: 1895, when: '1895 – 1901', text: 'Theo cha vào Huế lần đầu tiên.', place: 'Huế' },
      { year: 1901, when: '1901', text: 'Cụ Nguyễn Sinh Sắc (thân sinh) đỗ Phó bảng.' },
      { year: 1909, when: '1909', text: 'Cụ Nguyễn Sinh Sắc được bổ làm Tri huyện Bình Khê.', place: 'Bình Định' },
      { year: 1910, when: '1910 – 1911', text: 'Dạy học ở trường Dục Thanh.', place: 'Phan Thiết' },
    ],
  },
  {
    id: '1911-1920',
    range: '1911 – 1920',
    from: 1911,
    title: 'Tìm thấy con đường cứu nước, giải phóng dân tộc',
    hook: 'Đi – Mỹ – Anh – Pháp; 1919 đòi quyền, 1920 tìm ra đường (Lênin).',
    events: [
      {
        year: 1911,
        when: '5/6/1911',
        text: 'Lấy tên Văn Ba, làm phụ bếp trên tàu Amiral Latouche-Tréville, rời bến Nhà Rồng ra đi tìm đường cứu nước.',
        place: 'Sài Gòn',
      },
      { year: 1912, when: '1912 – 1913', text: 'Ở Mỹ; đến nơi đặt tượng Nữ thần Tự do, suy ngẫm về bất bình đẳng chủng tộc.', place: 'Mỹ' },
      { year: 1913, when: '1913 – 1917', text: 'Sống và làm việc ở Anh.', place: 'Anh' },
      {
        year: 1917,
        when: '1917',
        text: 'Cách mạng Tháng Mười Nga thành công. Người từ Anh trở lại Pháp, tham gia phong trào công nhân Pháp.',
        place: 'Pháp',
      },
      { year: 1919, when: '1919', text: 'Vào Đảng Xã hội Pháp.', place: 'Pari' },
      {
        year: 1919,
        when: '18/6/1919',
        text: 'Gửi "Yêu sách của nhân dân An Nam" tới Hội nghị Vécxây, ký tên Nguyễn Ái Quốc.',
        place: 'Vécxây, Pháp',
      },
      {
        year: 1920,
        when: '7/1920',
        text: 'Đọc "Sơ thảo lần thứ nhất những luận cương về vấn đề dân tộc và vấn đề thuộc địa" của Lênin: bước ngoặt từ chủ nghĩa yêu nước đến chủ nghĩa Mác – Lênin.',
        place: 'Pari',
      },
      {
        year: 1920,
        when: '12/1920',
        text: 'Đại hội Tua: bỏ phiếu tán thành Quốc tế Cộng sản, tham gia sáng lập Đảng Cộng sản Pháp.',
        place: 'Tua, Pháp',
      },
    ],
  },
  {
    id: '1921-1930',
    range: '1921 – 1930',
    from: 1921,
    title: 'Hình thành cơ bản tư tưởng về cách mạng Việt Nam',
    hook: '21 lập hội, 22 ra báo, 25 "quả trứng" Thanh niên, 27 sách, 29 ba tổ chức, 30 "con chim" Đảng.',
    events: [
      { year: 1921, when: '1921', text: 'Cùng các nhà cách mạng thuộc địa lập Hội Liên hiệp các dân tộc thuộc địa.', place: 'Pháp' },
      { year: 1922, when: '1/4/1922', text: 'Báo Le Paria (Người cùng khổ) ra số đầu, Nguyễn Ái Quốc làm chủ nhiệm kiêm chủ bút.', place: 'Pari' },
      { year: 1922, when: '1922', text: 'Vở kịch "Con rồng tre" vạch trần vua bù nhìn Khải Định.', place: 'Pari' },
      { year: 1923, when: '1923', text: 'Sang Liên Xô; dự Đại hội I Quốc tế Nông dân, được bầu vào Đoàn Chủ tịch.', place: 'Liên Xô' },
      {
        year: 1924,
        when: '1924',
        text: 'Phát biểu tại Đại hội V Quốc tế Cộng sản (ví coi nhẹ cách mạng thuộc địa như "đánh chết rắn đằng đuôi"); cuối năm đến Quảng Châu với tên Lý Thụy.',
        place: 'Liên Xô → Quảng Châu',
      },
      {
        year: 1925,
        when: '1925',
        text: 'Lập Hội Việt Nam Cách mạng Thanh niên, báo Thanh niên. "Bản án chế độ thực dân Pháp" xuất bản ở Pari.',
        place: 'Quảng Châu',
      },
      { year: 1927, when: '1927', text: '"Đường Kách mệnh" ra đời, tập hợp bài giảng ở các lớp huấn luyện cán bộ.', place: 'Quảng Châu' },
      { year: 1928, when: '1928', text: 'Sang Xiêm (Thái Lan) hoạt động trong Việt kiều với tên Thầu Chín.', place: 'Xiêm' },
      {
        year: 1929,
        when: '1929',
        text: 'Ba tổ chức cộng sản ra đời: Đông Dương Cộng sản Đảng (17/6), An Nam Cộng sản Đảng (8/1929), Đông Dương Cộng sản Liên đoàn (9/1929).',
        place: 'Việt Nam',
      },
      {
        year: 1930,
        when: 'Đầu 1930',
        text: 'Chủ trì Hội nghị hợp nhất thành Đảng Cộng sản Việt Nam; Chánh cương vắn tắt, Sách lược vắn tắt. Báo cáo 18/2/1930 ví Hội Thanh niên là "quả trứng", Đảng là "con chim non".',
        place: 'Cửu Long, Hương Cảng',
      },
    ],
  },
  {
    id: '1930-1941',
    range: '1930 – 1941',
    from: 1931,
    title: 'Vượt qua thử thách, kiên trì giữ vững đường lối',
    hook: '31 bị bắt, 34 học Lênin, 35 Đại hội VII, 38 rời Liên Xô, 40 Côn Minh, 41 về nước.',
    events: [
      { year: 1931, when: '1931', text: 'Bị chính quyền Anh bắt giam (vụ án Tống Văn Sơ).', place: 'Hồng Kông' },
      { year: 1934, when: '1934', text: 'Trở lại Liên Xô, học Trường Quốc tế Lênin, làm việc ở Viện nghiên cứu các vấn đề dân tộc và thuộc địa.', place: 'Mátxcơva' },
      { year: 1935, when: '1935', text: 'Dự Đại hội VII Quốc tế Cộng sản với bút danh Lin, đại biểu tư vấn.', place: 'Mátxcơva' },
      { year: 1938, when: '1938', text: 'Xin về nước hoạt động, rời Liên Xô sang Trung Quốc.', place: 'Trung Quốc' },
      { year: 1940, when: '1940', text: 'Đến Côn Minh, cuối năm về gần biên giới Việt – Trung, liên lạc với Trung ương Đảng.', place: 'Côn Minh' },
    ],
  },
  {
    id: '1941-1969',
    range: '1941 – 1969',
    from: 1941,
    title: 'Bổ sung, phát triển và hoàn thiện',
    hook: 'Về nước sau 30 năm (1911 → 1941). 19/5 và 2/9 mỗi ngày gắn hai sự kiện.',
    events: [
      { year: 1941, when: 'Cuối 1/1941', text: 'Sau 30 năm ở nước ngoài, trở về Tổ quốc.', place: 'Pác Bó, Cao Bằng' },
      {
        year: 1941,
        when: '5/1941',
        text: 'Chủ trì Hội nghị Trung ương 8: "quyền lợi dân tộc giải phóng cao hơn hết thảy".',
        place: 'Pác Bó',
      },
      { year: 1941, when: '19/5/1941', text: 'Thành lập Việt Nam Độc lập Đồng minh (Việt Minh), đúng ngày sinh của Người.', place: 'Pác Bó' },
      { year: 1942, when: '8/1942', text: 'Bắt đầu dùng tên Hồ Chí Minh khi sang Trung Quốc tranh thủ sự giúp đỡ.', place: 'Trung Quốc' },
      { year: 1942, when: '1942 – 1943', text: 'Bị chính quyền Tưởng Giới Thạch giam, viết "Nhật ký trong tù".', place: 'Quảng Tây' },
      { year: 1945, when: 'Cuối 8/1945', text: 'Soạn Tuyên ngôn Độc lập tại nhà 48 Hàng Ngang.', place: 'Hà Nội' },
      {
        year: 1945,
        when: '2/9/1945',
        text: 'Đọc Tuyên ngôn Độc lập (mở đầu bằng câu trích Tuyên ngôn Độc lập 1776 của Mỹ), khai sinh nước Việt Nam Dân chủ Cộng hòa; nêu nhiệm vụ cấp bách của Nhà nước.',
        place: 'Ba Đình, Hà Nội',
      },
      { year: 1946, when: '6/1/1946', text: 'Tổng tuyển cử theo chế độ phổ thông đầu phiếu.' },
      { year: 1946, when: '2/3/1946', text: 'Quốc hội khóa I họp phiên đầu, lập bộ máy nhà nước chính thức.' },
      { year: 1946, when: '1946', text: 'Trước khi sang Pháp, dặn cụ Huỳnh Thúc Kháng: "Dĩ bất biến, ứng vạn biến". Thư gửi đồng bào Nam Bộ.' },
      {
        year: 1946,
        when: '19/12/1946',
        text: 'Lời kêu gọi toàn quốc kháng chiến: "thà hy sinh tất cả, chứ nhất định không chịu mất nước". Người là linh hồn kháng chiến 1946 – 1954.',
      },
      { year: 1947, when: '1947', text: 'Tác phẩm "Đời sống mới".' },
      { year: 1949, when: '1949', text: 'Tác phẩm "Cần, kiệm, liêm, chính".' },
      { year: 1951, when: '2/1951', text: 'Đại hội II của Đảng; thành lập Mặt trận Liên Việt.' },
      { year: 1960, when: '1960', text: 'Kỷ niệm 30 năm thành lập Đảng: "Đảng ta là đạo đức, là văn minh".' },
      { year: 1965, when: '1965', text: 'Bắt đầu viết Di chúc.' },
      { year: 1966, when: '17/7/1966', text: 'Lời kêu gọi đồng bào và chiến sĩ cả nước: "Không có gì quý hơn độc lập, tự do".' },
      {
        year: 1969,
        when: '1969',
        text: 'Bài "Nâng cao đạo đức cách mạng, quét sạch chủ nghĩa cá nhân" trên báo Nhân dân (ví chủ nghĩa cá nhân là "bệnh mẹ").',
      },
      { year: 1969, when: '2/9/1969', text: 'Chủ tịch Hồ Chí Minh từ trần.', place: 'Hà Nội' },
    ],
  },
  {
    id: 'sau-1969',
    range: 'Sau 1969',
    from: 1970,
    title: 'Tư tưởng Hồ Chí Minh được tôn vinh',
    hook: 'UNESCO 1987, Đại hội VII 1991.',
    events: [
      { year: 1983, when: '3/1983', text: 'Đại hội V: coi trọng học tập có hệ thống tư tưởng, đạo đức, tác phong của Chủ tịch Hồ Chí Minh.' },
      { year: 1987, when: '1987', text: 'UNESCO (khóa 24) tôn vinh Người là "Anh hùng giải phóng dân tộc, Nhà văn hóa kiệt xuất".' },
      { year: 1991, when: '1991', text: 'Đại hội VII: Đảng lấy chủ nghĩa Mác – Lênin và tư tưởng Hồ Chí Minh làm nền tảng tư tưởng.' },
    ],
  },
]

/** Pairs of dates that are easy to remember together. */
export const DATE_PAIRS: { date: string; items: string[] }[] = [
  { date: '19/5', items: ['1890: Người ra đời', '1941: thành lập Việt Minh'] },
  { date: '2/9', items: ['1945: Tuyên ngôn Độc lập', '1969: Người từ trần'] },
  { date: 'Số 19', items: ['1919: Yêu sách gửi Vécxây', '19/12/1946: toàn quốc kháng chiến'] },
  { date: '30 năm', items: ['1911 → 1941: ở nước ngoài', '1930 → 1960: "Đảng là đạo đức, là văn minh"'] },
]
