import { ExamCategory } from "@/types";

export type ExamCategoryGroup = "LOAI_DE" | "KI_THI" | "KHAC";

export const EXAM_CATEGORIES: {
  value: ExamCategory;
  label: string;
  shortLabel: string;
  group: ExamCategoryGroup;
  color: string;
  bg: string;
  border: string;
  description: string;
}[] = [
  {
    value: "ON_TAP",
    label: "Đề ôn tập",
    shortLabel: "Ôn tập",
    group: "LOAI_DE",
    color: "text-teal-700",
    bg: "bg-teal-50",
    border: "border-teal-200",
    description: "Đề ôn tập củng cố kiến thức theo giai đoạn",
  },
  {
    value: "THI_THU",
    label: "Đề thi thử",
    shortLabel: "Thi thử",
    group: "LOAI_DE",
    color: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
    description: "Đề thi thử các trường chuyên & Sở GD",
  },
  {
    value: "DE_CUONG",
    label: "Đề cương",
    shortLabel: "Đề cương",
    group: "LOAI_DE",
    color: "text-rose-700",
    bg: "bg-rose-50",
    border: "border-rose-200",
    description: "Đề cương ôn tập tổng hợp kiến thức & bài tập",
  },
  {
    value: "THPTQG",
    label: "Đề luyện THPTQG",
    shortLabel: "THPTQG",
    group: "KI_THI",
    color: "text-indigo-700",
    bg: "bg-indigo-50",
    border: "border-indigo-200",
    description: "Cấu trúc chuẩn Bộ GD&ĐT mới nhất",
  },
  {
    value: "KTGK",
    label: "Kiểm tra giữa kỳ",
    shortLabel: "KTGK",
    group: "KI_THI",
    color: "text-sky-700",
    bg: "bg-sky-50",
    border: "border-sky-200",
    description: "Đề kiểm tra giữa học kỳ I & II",
  },
  {
    value: "KTCK",
    label: "Kiểm tra cuối kỳ",
    shortLabel: "KTCK",
    group: "KI_THI",
    color: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    description: "Đề kiểm tra học kỳ tổng hợp",
  },
  {
    value: "CHUYEN_DE",
    label: "Ôn tập chuyên đề",
    shortLabel: "Chuyên đề",
    group: "KI_THI",
    color: "text-violet-700",
    bg: "bg-violet-50",
    border: "border-violet-200",
    description: "Luyện tập chuyên sâu từng dạng bài",
  },
  {
    value: "KHAC",
    label: "Khác",
    shortLabel: "Khác",
    group: "KHAC",
    color: "text-slate-700",
    bg: "bg-slate-100",
    border: "border-slate-200",
    description: "Đề tự tạo và tài liệu mở rộng",
  },
];

export const EXAM_CATEGORY_GROUPS: {
  id: ExamCategoryGroup;
  label: string;
  items: (typeof EXAM_CATEGORIES)[number][];
}[] = [
  {
    id: "LOAI_DE",
    label: "Loại đề",
    items: EXAM_CATEGORIES.filter((c) => c.group === "LOAI_DE"),
  },
  {
    id: "KI_THI",
    label: "Kì thi",
    items: EXAM_CATEGORIES.filter((c) => c.group === "KI_THI"),
  },
];

/** Kiểm tra xem 1 đề có phải đề luyện tạm từ Sổ tay lỗi sai không (không tính vào Kho đề & Quản lý đề) */
export function isMistakeDrillExam(exam: {
  id: string;
  title?: string;
  tags?: string[];
}): boolean {
  return (
    exam.id.startsWith("mistake-drill-") ||
    (exam.tags || []).includes("Sổ tay lỗi sai") ||
    (exam.title || "").trim().toLowerCase().startsWith("ôn tập sổ tay lỗi sai")
  );
}

export const CATEGORY_MAP = Object.fromEntries(
  EXAM_CATEGORIES.map((c) => [c.value, c])
) as Record<ExamCategory, (typeof EXAM_CATEGORIES)[number]>;

export const THPTQG_2027_SUBJECTS = [
  "Toán",
  "Ngữ Văn",
  "Vật Lý",
  "Tin Học",
] as const;

export const SCHOOL_SUBJECTS = [
  "Sinh Học",
  "Lịch Sử",
  "Tiếng Anh",
  "Hóa Học",
] as const;

export const SUBJECTS: string[] = [
  ...THPTQG_2027_SUBJECTS,
  ...SCHOOL_SUBJECTS,
];

export const AI_CONVERSION_PROMPT = `Bạn là chuyên gia số hóa đề thi chuẩn Chương trình GDPT 2018 & THPTQG Việt Nam.
Hãy chuyển đổi tài liệu / file PDF / Word / ảnh đề thi tôi gửi dưới đây sang ĐÚNG định dạng JSON chuẩn của hệ thống **MyStudy**.

====================================================================
I. QUY TẮC ĐẦU RA BẮT BUỘC
====================================================================
1. CHỈ trả về duy nhất 1 khối JSON hợp lệ (không thêm lời mở đầu, không giải thích ngoài JSON).
2. Giữ nguyên đầy đủ 100% số lượng câu hỏi của đề gốc, đánh số "number" liên tục từ 1 đến hết.
3. "category" bắt buộc là 1 trong 8 giá trị: "THPTQG" | "KTGK" | "KTCK" | "ON_TAP" | "THI_THU" | "DE_CUONG" | "CHUYEN_DE" | "KHAC".
4. "subject" bắt buộc là 1 trong 8 môn sau:
   - 4 môn thi TN THPTQG 2027: "Toán", "Ngữ Văn", "Vật Lý", "Tin Học"
   - 4 môn học trên trường: "Sinh Học", "Lịch Sử", "Tiếng Anh", "Hóa Học".
5. Luôn gán "topic" (tên chuyên đề ngắn gọn, vd: "Hàm số", "Tích phân", "Dao động cơ", "Đọc hiểu", "Ngữ pháp", "Nghị luận xã hội") và "difficulty" ("easy" | "medium" | "hard") cho TỪNG câu để hệ thống phân tích năng lực.
6. BẮT BUỘC TỰ GIẢI & VIẾT "explanation" (lời giải chi tiết, rõ ràng từng bước, dễ hiểu) cho 100% câu hỏi — kể cả khi tài liệu gốc KHÔNG có lời giải hoặc chỉ cho đáp án cuối!
7. QUY TẮC TUYỆT ĐỐI VỚI CÂU CÓ HÌNH VẼ / ĐỒ THỊ / BẢNG BIẾN THIÊN / BẢNG PHỨC TẠP:
   - KHÔNG ĐƯỢC tự vẽ lại Bảng biến thiên (BBT) bằng Markdown, ASCII hay LaTeX!
   - KHÔNG ĐƯỢC tự ý thêm lời mô tả hình vẽ/đồ thị/bảng vào nội dung câu hỏi "content" (ví dụ: không tự viết thêm "Trong hình có đồ thị đi lên từ âm vô cực...").
   - PHẢI GIỮ NGUYÊN VĂN 100% câu hỏi gốc của đề (vd: "Cho hàm số $y = f(x)$ có bảng biến thiên như hình vẽ dưới đây. Giá trị cực đại của hàm số bằng:").
   - Đặt "imageUrl": "" và ghi ngắn gọn vào "imageCaption" (vd: "Ảnh bảng biến thiên câu 5" hoặc "Ảnh đồ thị câu 12") để tôi tự bấm nút tải ảnh thật lên đúng vị trí đó!

====================================================================
II. HỖ TRỢ ĐẦY ĐỦ 4 DẠNG THỨC CÂU HỎI ("type")
====================================================================
1. "multiple_choice" — Trắc nghiệm 4 phương án (A, B, C, D):
   - Bắt buộc có mảng "options": [{ "id": "A", "text": "..." }, { "id": "B", "text": "..." }, { "id": "C", "text": "..." }, { "id": "D", "text": "..." }]
   - Bắt buộc có "correctAnswer": "A" | "B" | "C" | "D".
   - Nếu câu hỏi thuộc bài Đọc hiểu / Đọc điền (đặc biệt môn **Tiếng Anh** hoặc Đọc hiểu Sử/Địa/Lý/Hóa): đặt đoạn văn / tờ rơi / thông báo vào trường "passageTitle" và "passage" ngay trên câu hỏi đó để hệ thống hiển thị khung đoạn văn đẹp mắt phía trên câu hỏi!
   - Nếu nhiều câu liên tiếp dùng chung 1 đoạn văn (ví dụ Câu 21–25 đọc hiểu Tiếng Anh), HÃY ĐIỀN ĐẦY ĐỦ "passageTitle" và "passage" vào MỖI câu trong nhóm đó để khi học sinh xem từng câu riêng lẻ vẫn đọc được đoạn văn ngay bên trên.

2. "true_false" — Trắc nghiệm Đúng / Sai (4 ý a, b, c, d chuẩn THPTQG):
   - Bắt buộc có mảng "statements":
     [
       { "id": "a", "text": "Mệnh đề a...", "isTrue": true },
       { "id": "b", "text": "Mệnh đề b...", "isTrue": false },
       { "id": "c", "text": "Mệnh đề c...", "isTrue": true },
       { "id": "d", "text": "Mệnh đề d...", "isTrue": false }
     ]
   - Trong "explanation", giải thích rõ từng ý a), b), c), d) vì sao Đúng hoặc Sai.

3. "short_answer" — Trả lời ngắn (điền số / giá trị / từ ngắn):
   - Bắt buộc có "correctAnswer" (chuỗi, ví dụ: "12.5" hoặc "-3").
   - Nên kèm "acceptedAnswers" liệt kê các cách viết tương đương (ví dụ: ["12.5", "12,5", "25/2"]).

4. "essay" — Tự luận (đặc biệt cho môn **Ngữ Văn** hoặc bài tự luận các môn khác):
   - Nếu có văn bản ngữ liệu đọc hiểu / trích đoạn tác phẩm, đặt vào "passageTitle" và "passage".
   - "content": Yêu cầu đề bài (ghi rõ số điểm nếu có, vd: "(2,0 điểm) Viết đoạn văn nghị luận...").
   - "rubric": Dàn ý chấm điểm chi tiết theo từng ý & biểu điểm (Mở bài, Thân bài các luận điểm chính, Kết bài, tiêu chí diễn đạt).
   - "explanation": Hướng dẫn làm bài chi tiết / Bài văn mẫu tham khảo chất lượng cao.

====================================================================
III. QUY TẮC ĐỊNH DẠNG LATEX, BẢNG, GẠCH CHÂN & HÌNH ẢNH
====================================================================
1. Công thức LaTeX:
   - Inline math dùng $...$, display math (công thức đứng riêng dòng) dùng $$...$$.
   - BẮT BUỘC escape mọi dấu gạch chéo ngược thành \\\\ trong chuỗi JSON!
     + Đúng: "$\\\\frac{2x-1}{x+1}$", "$\\\\int_0^1 x^2\\\\,dx$", "$\\\\sqrt{3}$", "$\\\\text{Fe} + 2\\\\text{HCl} \\\\rightarrow \\\\text{FeCl}_2 + \\\\text{H}_2$"
     + Sai: "$\\frac{1}{2}$" (lỗi JSON!)
2. Bảng số liệu đơn giản (Markdown Table):
   - Hỗ trợ bảng số liệu đơn giản trong "content", "passage", "explanation" và "rubric" bằng cú pháp Markdown Table (dùng \\n để xuống dòng giữa các hàng):
     "| Thời gian (phút) | $[20;40)$ | $[40;60)$ |\\n|---|---|---|\\n| Số học sinh | $5$ | $15$ |"
   - CHÚ Ý: CHỈ dùng Markdown Table cho bảng số liệu/bảng thống kê/biểu điểm đơn giản. RIÊNG Bảng biến thiên (BBT) hoặc bảng có mũi tên tăng/giảm: TUYỆT ĐỐI KHÔNG VẼ, hãy giữ nguyên câu hỏi gốc và để "imageUrl": "", "imageCaption": "Ảnh bảng biến thiên" để tôi tự tải ảnh lên!
3. Định dạng văn bản đặc biệt (nhất là Tiếng Anh & Ngữ Văn):
   - In đậm: **từ khóa**
   - In nghiêng: *từ nhấn mạnh*
   - Gạch chân (tìm lỗi sai / từ đồng nghĩa / trái nghĩa Tiếng Anh): __từ gạch chân__ (dùng 2 dấu gạch dưới).
   - Chỗ trống điền từ: dùng (1) ________ hoặc ______ .
4. Vị trí chèn ảnh (để tôi tải ảnh thật lên Cloudinary sau):
   - Nếu câu hỏi có hình vẽ / đồ thị / sơ đồ / mạch điện / bản đồ: đặt "imageUrl": "" và ghi mô tả vị trí ảnh vào "imageCaption" (vd: "Hình vẽ đồ thị hàm số y = f'(x) câu 5").
   - Nếu lời giải cần ảnh minh họa: để "explanationImageUrl": "".

====================================================================
IV. CẤU TRÚC JSON MẪU ĐẦY ĐỦ CÁC DẠNG THỨC
====================================================================
{
  "title": "Tên đề thi đầy đủ (vd: Đề luyện THPTQG Toán - Đề số 01)",
  "description": "Mô tả ngắn cấu trúc đề",
  "category": "THPTQG",
  "subject": "Toán",
  "durationMinutes": 90,
  "tags": ["THPTQG", "Hàm số", "Bảng số liệu"],
  "questions": [
    {
      "number": 1,
      "type": "multiple_choice",
      "topic": "Thống kê",
      "difficulty": "easy",
      "content": "Cho bảng phân bố tần số ghép nhóm thời gian tự học mỗi ngày (phút) của học sinh lớp 12A:\\n\\n| Thời gian (phút) | $[20; 40)$ | $[40; 60)$ | $[60; 80)$ |\\n|---|---|---|---|\\n| Số học sinh | $5$ | $15$ | $10$ |\\n\\nNhóm chứa trung vị là:",
      "imageUrl": "",
      "imageCaption": "",
      "options": [
        { "id": "A", "text": "$[20; 40)$" },
        { "id": "B", "text": "$[40; 60)$" },
        { "id": "C", "text": "$[60; 80)$" },
        { "id": "D", "text": "$[80; 100)$" }
      ],
      "correctAnswer": "B",
      "explanation": "Tổng số học sinh $n = 5 + 15 + 10 = 30 \\\\Rightarrow \\\\frac{n}{2} = 15$. Tần số tích lũy đến nhóm $[20;40)$ là $5 < 15$, đến nhóm $[40;60)$ là $20 \\\\ge 15$. Vậy nhóm chứa trung vị là $[40; 60)$.",
      "explanationImageUrl": ""
    },
    {
      "number": 2,
      "type": "true_false",
      "topic": "Hàm số",
      "difficulty": "medium",
      "content": "Cho hàm số $f(x) = x^3 - 3x + 1$. Xét tính đúng sai của các mệnh đề sau:",
      "imageUrl": "",
      "imageCaption": "Đồ thị minh họa (nếu đề có hình)",
      "statements": [
        { "id": "a", "text": "Đạo hàm của hàm số là $f'(x) = 3x^2 - 3$.", "isTrue": true },
        { "id": "b", "text": "Hàm số đồng biến trên khoảng $(-1; 1)$.", "isTrue": false },
        { "id": "c", "text": "Giá trị cực đại của hàm số bằng $3$.", "isTrue": true },
        { "id": "d", "text": "Đồ thị hàm số đi qua điểm $(0; 1)$.", "isTrue": true }
      ],
      "explanation": "- **a) Đúng**: $f'(x) = 3x^2 - 3$.\\n- **b) Sai**: Trên $(-1; 1)$ ta có $f'(x) < 0$ nên hàm số nghịch biến.\\n- **c) Đúng**: $f(-1) = 3$.\\n- **d) Đúng**: $f(0) = 1$.",
      "explanationImageUrl": ""
    },
    {
      "number": 3,
      "type": "short_answer",
      "topic": "Tích phân",
      "difficulty": "medium",
      "content": "Tính tích phân $I = \\\\int_0^2 (3x^2 + 1)\\\\,dx$.",
      "imageUrl": "",
      "correctAnswer": "10",
      "acceptedAnswers": ["10", "10.0"],
      "explanation": "Ta có $I = [x^3 + x]_0^2 = (8 + 2) - 0 = 10$.",
      "explanationImageUrl": ""
    },
    {
      "number": 4,
      "type": "multiple_choice",
      "topic": "Đọc hiểu Tiếng Anh",
      "difficulty": "medium",
      "passageTitle": "Read the following passage and mark the letter A, B, C, or D (Questions 4-5)",
      "passage": "Green living is becoming an essential trend among young people today. By choosing reusable bottles and public transport, students can significantly reduce their __carbon footprint__ and inspire others to protect the environment.",
      "content": "The phrase __carbon footprint__ in the passage is closest in meaning to:",
      "options": [
        { "id": "A", "text": "total greenhouse gas emissions" },
        { "id": "B", "text": "plastic waste in oceans" },
        { "id": "C", "text": "daily electricity bill" },
        { "id": "D", "text": "forest area" }
      ],
      "correctAnswer": "A",
      "explanation": "**carbon footprint** (dấu chân carbon) chỉ tổng lượng khí thải nhà kính gây ra bởi hoạt động của con người $\\\\Rightarrow$ chọn **A**."
    },
    {
      "number": 5,
      "type": "essay",
      "topic": "Nghị luận xã hội",
      "difficulty": "medium",
      "passageTitle": "Ngữ liệu đọc hiểu / Đề bài Ngữ Văn",
      "passage": "“Người ta không thể khám phá những đại dương mới nếu không có dũng khí rời xa bờ.” — André Gide",
      "content": "(4,0 điểm) Từ câu nói trên, hãy viết bài văn nghị luận (khoảng 600 chữ) bàn về bản lĩnh bước ra khỏi vùng an toàn của người trẻ hiện nay.",
      "rubric": "| Tiêu chí | Yêu cầu cần đạt | Điểm |\\n|---|---|---|\\n| Mở bài | Dẫn dắt & nêu đúng vấn đề nghị luận | 0,5 |\\n| Giải thích | Làm rõ khái niệm 'vùng an toàn' và 'dũng khí rời xa bờ' | 0,5 |\\n| Bàn luận & Dẫn chứng | Phân tích ý nghĩa, dẫn chứng thực tế thuyết phục, phản biện | 2,0 |\\n| Bài học & Kết bài | Liên hệ bản thân, thông điệp tích cực, diễn đạt sáng tạo | 1,0 |",
      "explanation": "**Gợi ý triển khai chi tiết:**\\n- **Giải thích:** Vùng an toàn là không gian quen thuộc ít rủi ro nhưng dễ khiến ta trì trệ...\\n- **Luận điểm 1:** Bước ra khỏi vùng an toàn giúp khai phá tiềm năng bản thân...\\n- **Phản biện:** Dũng cảm khác với liều lĩnh thiếu chuẩn bị..."
    }
  ]
}

====================================================================
DƯỚI ĐÂY LÀ TÀI LIỆU ĐỀ THI CỦA TÔI:
[Dán nội dung đề thi của bạn vào đây]`;

export const AI_TOPIC_CONVERSION_PROMPT = `Bạn là chuyên gia số hóa tài liệu học tập phân ban theo CHỦ ĐỀ (chương / chuyên đề) sang ngân hàng câu hỏi JSON cho hệ thống **MyStudy** (để bốc đề luyện tập tự động).

QUY TẮC BẮT BUỘC:
1. CHỈ trả về duy nhất 1 khối JSON hợp lệ (không giải thích thừa bên ngoài).
2. Điền đúng tên chủ đề vào "name", môn học vào "subject" (1 trong 8 môn: 4 môn thi TN THPTQG 2027 là "Toán", "Ngữ Văn", "Vật Lý", "Tin Học"; 4 môn trên trường là "Sinh Học", "Lịch Sử", "Tiếng Anh", "Hóa Học") và mô tả ngắn vào "description".
3. Hỗ trợ đầy đủ 4 dạng thức câu hỏi ("type"):
   - "multiple_choice": Trắc nghiệm 4 phương án A, B, C, D ("options" + "correctAnswer").
   - "true_false": Trắc nghiệm Đúng/Sai 4 ý a, b, c, d ("statements": [{ "id": "a", "text": "...", "isTrue": true }, ...]).
   - "short_answer": Trả lời ngắn ("correctAnswer" + "acceptedAnswers").
   - "essay": Tự luận (Ngữ Văn / tự luận phân ban — có "passageTitle", "passage", "rubric" dàn ý biểu điểm, "explanation").
4. Với bài Đọc hiểu Tiếng Anh / Ngữ liệu Ngữ Văn: điền đoạn văn vào "passageTitle" và "passage" trên từng câu hỏi thuộc đoạn đó. Dùng __từ gạch chân__ nếu cần gạch chân từ.
5. Hỗ trợ LaTeX ($...$, $$...$$ — nhớ escape dấu \\ thành \\\\ trong JSON), Bảng số liệu đơn giản Markdown (|...|\\n|---|\\n|...|), và vị trí ảnh ("imageUrl": "", "imageCaption": "...", "explanationImageUrl": "").
6. BẮT BUỘC tự giải và viết "explanation" chi tiết từng bước cho MỌI câu hỏi (kể cả khi tài liệu gốc chưa có lời giải).
7. QUY TẮC VỚI HÌNH VẼ & BẢNG BIẾN THIÊN:
   - TUYỆT ĐỐI KHÔNG vẽ Bảng biến thiên (BBT).
   - KHÔNG tự ý mô tả hình vẽ/đồ thị/bảng vào nội dung "content" — PHẢI GIỮ NGUYÊN VĂN câu hỏi gốc của tài liệu, rồi để "imageUrl": "" và ghi chú ngắn trong "imageCaption" (vd: "Ảnh bảng biến thiên" hoặc "Ảnh hình vẽ") để tôi tự tải ảnh lên.
8. Gán "difficulty" ("easy" | "medium" | "hard") và "topic" (tên chuyên đề con hoặc trùng "name") cho từng câu để hệ thống lọc độ khó khi bốc đề tự động!

CẤU TRÚC JSON NGÂN HÀNG CHỦ ĐỀ:
{
  "name": "Chương 1: Ứng dụng đạo hàm & Khảo sát hàm số",
  "subject": "Toán",
  "description": "Tài liệu phân ban Tự nhiên — gồm Trắc nghiệm, Đúng/Sai và Trả lời ngắn",
  "questions": [
    {
      "number": 1,
      "type": "multiple_choice",
      "topic": "Cực trị hàm số",
      "difficulty": "easy",
      "content": "Cho hàm số $y = x^3 - 3x + 2$. Số điểm cực trị của hàm số là:",
      "imageUrl": "",
      "imageCaption": "",
      "options": [
        { "id": "A", "text": "$0$" },
        { "id": "B", "text": "$1$" },
        { "id": "C", "text": "$2$" },
        { "id": "D", "text": "$3$" }
      ],
      "correctAnswer": "C",
      "explanation": "$y' = 3x^2 - 3 = 0 \\\\Leftrightarrow x = \\\\pm 1$ (hai nghiệm đơn) $\\\\Rightarrow$ có $2$ điểm cực trị.",
      "explanationImageUrl": ""
    },
    {
      "number": 2,
      "type": "short_answer",
      "topic": "Giá trị lớn nhất - nhỏ nhất",
      "difficulty": "medium",
      "content": "Tìm giá trị lớn nhất của hàm số $y = -x^2 + 4x + 1$ trên đoạn $[0; 3]$.",
      "correctAnswer": "5",
      "acceptedAnswers": ["5", "5.0"],
      "explanation": "Đỉnh parabol tại $x = 2 \\\\in [0; 3]$, giá trị $y(2) = -4 + 8 + 1 = 5$."
    }
  ]
}

DƯỚI ĐÂY LÀ TÀI LIỆU CHỦ ĐỀ CỦA TÔI:
[Dán tài liệu / câu hỏi theo chủ đề vào đây]`;
