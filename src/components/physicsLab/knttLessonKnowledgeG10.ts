import type { KNTTLessonKnowledge } from './knttLessonKnowledgeTypes';

export const KNTT_G10_LESSON_KNOWLEDGE: readonly KNTTLessonKnowledge[] = [
  // =========================================================================
  // CHƯƠNG I: MỞ ĐẦU (BÀI 1 – BÀI 3)
  // =========================================================================
  {
    lessonId: 'kntt_g10_main_b01',
    coreConcepts: [
      'Đối tượng khảo sát của Vật lí bao gồm các dạng vận động của vật chất và năng lượng trong tự nhiên.',
      'Mục tiêu của môn học là khám phá quy luật tổng quát về cấu trúc, chuyển động và tương tác của thế giới vật chất.',
      'Hai phương pháp cốt lõi khi nghiên cứu là phương pháp thực nghiệm (quan sát, đặt giả thuyết, thí nghiệm kiểm chứng) và phương pháp mô hình (vật chất, lí thuyết, toán học).',
      'Kiến thức Vật lí là nền tảng cho nhiều lĩnh vực kĩ thuật hiện đại như cơ khí, điện tử, viễn thông, năng lượng và y sinh.',
    ],
    importantFormulas: [],
    keyNotes: [
      'Trong tiến trình thực nghiệm, bước thí nghiệm kiểm tra dự đoán quyết định việc chấp nhận hay điều chỉnh giả thuyết.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b02',
    coreConcepts: [
      'Khi làm việc trong phòng thực hành cần nhận diện đúng các kí hiệu cảnh báo: điện áp cao, tia laser, chất dễ cháy, chất phóng xạ, chất ăn mòn và nhiệt độ cao.',
      'Trước khi cấp nguồn điện cho mạch thí nghiệm phải kiểm tra sơ đồ nối dây, dải đo của dụng cụ và ngắt nguồn ngay khi điều chỉnh mạch.',
      'Không tự ý chạm tay ướt vào thiết bị điện, không chiếu trực tiếp nguồn sáng mạnh hoặc tia laser vào mắt.',
      'Tuân thủ vệ sinh dụng cụ, tắt thiết bị và sắp xếp gọn gàng sau khi hoàn thành phép đo.',
    ],
    importantFormulas: [],
    keyNotes: [
      'Biển báo tam giác viền đen nền vàng là cảnh báo nguy hiểm; hình tròn viền đỏ gạch chéo là biển cấm.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b03',
    coreConcepts: [
      'Phép đo trực tiếp đọc giá trị ngay trên thang chia dụng cụ; phép đo gián tiếp tính đại lượng cần tìm thông qua công thức liên hệ từ các phép đo trực tiếp.',
      'Sai số hệ thống xuất phát từ đặc điểm cấu tạo dụng cụ hoặc hiệu chỉnh điểm 0, thường lấy sai số dụng cụ bằng một nửa hoặc một độ chia nhỏ nhất.',
      'Sai số ngẫu nhiên do thao tác và yếu tố môi trường; giảm thiểu bằng cách lặp lại phép đo nhiều lần rồi lấy giá trị trung bình.',
      'Sai số tỉ đối cho biết mức độ chính xác của phép đo: sai số tỉ đối càng nhỏ thì phép đo càng chính xác.',
    ],
    importantFormulas: [
      {
        name: 'Giá trị trung bình sau $n$ lần đo',
        latex: '\\overline{A} = \\frac{A_1 + A_2 + \\dots + A_n}{n}',
        variables: '$A_1, A_2, \\dots, A_n$: kết quả từng lần đo; $n$: số lần đo',
      },
      {
        name: 'Sai số tuyệt đối trung bình',
        latex: '\\overline{\\Delta A} = \\frac{|\\overline{A} - A_1| + |\\overline{A} - A_2| + \\dots + |\\overline{A} - A_n|}{n}',
        variables: '$\\Delta A_i = |\\overline{A} - A_i|$: sai số tuyệt đối của lần đo thứ $i$',
      },
      {
        name: 'Sai số tuyệt đối của phép đo',
        latex: '\\Delta A = \\overline{\\Delta A} + \\Delta A_{\\text{dc}}',
        variables: '$\\Delta A_{\\text{dc}}$: sai số dụng cụ',
      },
      {
        name: 'Sai số tỉ đối',
        latex: '\\delta A = \\frac{\\Delta A}{\\overline{A}} \\cdot 100\\%',
        variables: '$\\delta A$: sai số tỉ đối (tính theo phần trăm)',
        unit: '%',
      },
      {
        name: 'Cách ghi kết quả đo & quy tắc đo gián tiếp',
        latex: 'A = \\overline{A} \\pm \\Delta A',
        variables: 'Với tổng/hiệu $F = X \\pm Y$: $\\Delta F = \\Delta X + \\Delta Y$; với tích/thương $F = X^m Y^n$: $\\delta F = |m|\\delta X + |n|\\delta Y$',
        note: 'Sai số tuyệt đối $\\Delta A$ thường làm tròn đến 1 hoặc tối đa 2 chữ số có nghĩa.',
      },
    ],
    keyNotes: [
      'Chữ số cuối cùng của $\\overline{A}$ phải cùng bậc thập phân với chữ số cuối cùng của $\\Delta A$.',
    ],
  },

  // =========================================================================
  // CHƯƠNG II: ĐỘNG HỌC (BÀI 4 – BÀI 12)
  // =========================================================================
  {
    lessonId: 'kntt_g10_main_b04',
    coreConcepts: [
      'Để xác định vị trí một vật tại mỗi thời điểm cần chọn hệ quy chiếu gồm vật làm mốc, hệ trục tọa độ gắn với vật mốc và đồng hồ đo thời gian.',
      'Quãng đường đi được $s$ là đại lượng vô hướng, luôn không âm và tăng dần trong suốt quá trình vật chuyển động.',
      'Độ dịch chuyển $\\vec{d}$ là đại lượng vectơ nối từ vị trí ban đầu đến vị trí cuối, cho biết cả độ lớn lẫn hướng thay đổi vị trí.',
      'Khi vật chuyển động thẳng và không đổi chiều thì độ lớn độ dịch chuyển bằng quãng đường đi được ($d = s$).',
    ],
    importantFormulas: [
      {
        name: 'Độ dịch chuyển trên trục tọa độ $Ox$',
        latex: 'd = x_2 - x_1 = \\Delta x',
        variables: '$x_1, x_2$: tọa độ đầu và tọa độ sau (m)',
        unit: 'm',
      },
      {
        name: 'Tổng hợp hai độ dịch chuyển',
        latex: '\\vec{d} = \\vec{d}_1 + \\vec{d}_2',
        variables: '$\\vec{d}_1, \\vec{d}_2$: các độ dịch chuyển thành phần',
        note: 'Nếu $\\vec{d}_1 \\perp \\vec{d}_2$ thì $d = \\sqrt{d_1^2 + d_2^2}$.',
      },
    ],
    keyNotes: [
      'Nếu vật đi rồi quay trở về đúng điểm xuất phát thì độ dịch chuyển bằng 0 nhưng quãng đường khác 0.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b05',
    coreConcepts: [
      'Tốc độ trung bình đặc trưng cho mức độ nhanh chậm của chuyển động dựa trên quãng đường đi được trong một đơn vị thời gian.',
      'Vận tốc trung bình là đại lượng vectơ đặc trưng cho tốc độ và hướng thay đổi vị trí, cùng hướng với vectơ độ dịch chuyển.',
      'Tốc độ tức thời và vận tốc tức thời mô tả chuyển động tại một thời điểm xác định (khi khoảng thời gian xét rất nhỏ).',
      'Khi vật chuyển động trong hệ quy chiếu đang di chuyển (như thuyền trên sông), vận tốc tuyệt đối bằng tổng vectơ của vận tốc tương đối và vận tốc kéo theo.',
    ],
    importantFormulas: [
      {
        name: 'Tốc độ trung bình',
        latex: 'v = \\frac{s}{t}',
        variables: '$s$: quãng đường đi được (m); $t$: thời gian chuyển động (s)',
        unit: 'm/s',
      },
      {
        name: 'Vận tốc trung bình',
        latex: '\\vec{v} = \\frac{\\vec{d}}{t} = \\frac{\\Delta \\vec{d}}{\\Delta t}',
        variables: '$\\vec{d}$: độ dịch chuyển (m); $\\Delta t$: khoảng thời gian (s)',
        unit: 'm/s',
      },
      {
        name: 'Công thức cộng vận tốc',
        latex: '\\vec{v}_{1,3} = \\vec{v}_{1,2} + \\vec{v}_{2,3}',
        variables: '$\\vec{v}_{1,3}$: vận tốc của vật 1 so với vật mốc 3; $\\vec{v}_{1,2}$: vận tốc tương đối; $\\vec{v}_{2,3}$: vận tốc kéo theo',
        unit: 'm/s',
      },
    ],
    keyNotes: [
      'Quy đổi nhanh: $1\\text{ m/s} = 3{,}6\\text{ km/h}$ và $1\\text{ km/h} = \\frac{1}{3{,}6}\\text{ m/s}$.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b06',
    coreConcepts: [
      'Có thể đo tốc độ trung bình bằng đồng hồ bấm giây và thước mét, hoặc đo chính xác hơn bằng cổng quang điện kết nối đồng hồ đo thời gian hiện số.',
      'Để đo tốc độ tức thời gần đúng khi vật đi qua cổng quang điện, dùng tấm chắn sáng có bề rộng nhỏ $d$ và đo thời gian chắn sáng $\\Delta t$.',
      'Thực hiện phép đo lặp lại từ 3 đến 5 lần ở cùng điều kiện thí nghiệm để giảm sai số ngẫu nhiên.',
    ],
    importantFormulas: [
      {
        name: 'Tốc độ trung bình trên đoạn đường $s$',
        latex: 'v_{\\text{tb}} = \\frac{s}{t}',
        variables: '$s$: khoảng cách giữa hai cổng quang điện (m); $t$: thời gian đi giữa hai cổng (s)',
        unit: 'm/s',
      },
      {
        name: 'Tốc độ tức thời qua cổng quang điện',
        latex: 'v = \\frac{d_{\\text{tấm chắn}}}{\\Delta t}',
        variables: '$d_{\\text{tấm chắn}}$: bề rộng tấm chắn sáng (m); $\\Delta t$: thời gian che chùm tia hồng ngoại (s)',
        unit: 'm/s',
      },
      {
        name: 'Sai số tỉ đối của phép đo tốc độ',
        latex: '\\delta v = \\delta s + \\delta t = \\frac{\\Delta s}{\\overline{s}} + \\frac{\\Delta t}{\\overline{t}}',
        variables: '$\\Delta s, \\Delta t$: sai số tuyệt đối của quãng đường và thời gian',
      },
    ],
    keyNotes: [
      'Chế độ MODE A↔B dùng đo thời gian giữa hai cổng quang; chế độ MODE A dùng đo thời gian vật chắn sáng tại một cổng.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b07',
    coreConcepts: [
      'Đồ thị độ dịch chuyển – thời gian ($d - t$) biểu diễn sự thay đổi độ dịch chuyển của vật theo thời gian.',
      'Trong chuyển động thẳng đều, đồ thị $d - t$ là một đoạn thẳng xiên góc có độ dốc không đổi.',
      'Hệ số góc (độ dốc) của đồ thị $d - t$ bằng giá trị đại số của vận tốc: dốc lên ứng với $v > 0$, nằm ngang ứng với vật đứng yên ($v = 0$), dốc xuống ứng với $v < 0$.',
    ],
    importantFormulas: [
      {
        name: 'Phương trình độ dịch chuyển thẳng đều',
        latex: 'd = v \\cdot t',
        variables: '$v$: vận tốc không đổi (m/s); $t$: thời gian (s)',
        unit: 'm',
      },
      {
        name: 'Vận tốc từ độ dốc đồ thị $d - t$',
        latex: 'v = \\frac{\\Delta d}{\\Delta t} = \\frac{d_2 - d_1}{t_2 - t_1}',
        variables: '$(t_1, d_1)$ và $(t_2, d_2)$: tọa độ hai điểm bất kì trên đoạn thẳng đồ thị',
        unit: 'm/s',
      },
    ],
    keyNotes: [
      'Đường biểu diễn càng dốc (góc nghiêng so với trục $Ot$ càng lớn) thì tốc độ chuyển động càng lớn.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b08',
    coreConcepts: [
      'Chuyển động có vận tốc thay đổi theo thời gian (về độ lớn, hướng hoặc cả hai) là chuyển động biến đổi.',
      'Gia tốc là đại lượng vectơ đặc trưng cho tốc độ biến thiên của vận tốc theo thời gian.',
      'Trong chuyển động thẳng: khi $\\vec{a}$ cùng chiều $\\vec{v}$ ($a \\cdot v > 0$) vật chuyển động nhanh dần; khi $\\vec{a}$ ngược chiều $\\vec{v}$ ($a \\cdot v < 0$) vật chuyển động chậm dần.',
    ],
    importantFormulas: [
      {
        name: 'Gia tốc trung bình',
        latex: '\\vec{a} = \\frac{\\Delta \\vec{v}}{\\Delta t} = \\frac{\\vec{v}_2 - \\vec{v}_1}{t_2 - t_1}',
        variables: '$\\Delta \\vec{v}$: độ biến thiên vận tốc (m/s); $\\Delta t$: khoảng thời gian (s)',
        unit: 'm/s²',
      },
      {
        name: 'Giá trị đại số gia tốc trên đường thẳng',
        latex: 'a = \\frac{v - v_0}{t - t_0}',
        variables: '$v_0, v$: vận tốc ở thời điểm $t_0$ và $t$ (m/s)',
        unit: 'm/s²',
      },
    ],
    keyNotes: [
      'Dấu âm của gia tốc không đồng nghĩa với chuyển động chậm dần; cần so sánh dấu của tích $a \\cdot v$.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b09',
    coreConcepts: [
      'Chuyển động thẳng biến đổi đều có quỹ đạo thẳng và vectơ gia tốc không đổi theo thời gian.',
      'Đồ thị vận tốc – thời gian ($v - t$) là một đường thẳng có độ dốc bằng gia tốc $a$.',
      'Diện tích hình phẳng giới hạn bởi đồ thị $v - t$ và trục thời gian cho biết độ dịch chuyển $d$ của vật trong khoảng thời gian xét.',
    ],
    importantFormulas: [
      {
        name: 'Vận tốc theo thời gian',
        latex: 'v = v_0 + a t',
        variables: '$v_0$: vận tốc đầu (m/s); $a$: gia tốc (m/s²); $t$: thời gian (s)',
        unit: 'm/s',
      },
      {
        name: 'Độ dịch chuyển theo thời gian',
        latex: 'd = v_0 t + \\frac{1}{2} a t^2',
        variables: '$d$: độ dịch chuyển (m); $v_0$: vận tốc đầu (m/s); $a$: gia tốc (m/s²)',
        unit: 'm',
      },
      {
        name: 'Hệ thức độc lập thời gian',
        latex: 'v^2 - v_0^2 = 2 a d',
        variables: '$v_0, v$: vận tốc đầu và sau (m/s); $a$: gia tốc (m/s²); $d$: độ dịch chuyển (m)',
      },
      {
        name: 'Vận tốc trung bình trong chuyển động thẳng biến đổi đều',
        latex: 'v_{\\text{tb}} = \\frac{v_0 + v}{2}',
        variables: '$v_0, v$: vận tốc đầu và cuối khoảng thời gian xét',
        unit: 'm/s',
      },
    ],
    keyNotes: [
      'Nếu vật không đổi chiều chuyển động trong suốt thời gian $t$ thì quãng đường $s = |d|$.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b10',
    coreConcepts: [
      'Sự rơi tự do là chuyển động rơi chỉ chịu tác dụng của trọng lực (bỏ qua lực cản không khí).',
      'Rơi tự do có quỹ đạo thẳng đứng, chiều từ trên xuống và là chuyển động thẳng nhanh dần đều với vận tốc đầu $v_0 = 0$.',
      'Tại cùng một nơi gần mặt đất, mọi vật rơi tự do đều có cùng gia tốc $g$ (thường lấy $g \\approx 9{,}8\\text{ m/s}^2$ hoặc $10\\text{ m/s}^2$).',
    ],
    importantFormulas: [
      {
        name: 'Vận tốc rơi tự do sau thời gian $t$',
        latex: 'v = g t',
        variables: '$g$: gia tốc rơi tự do (m/s²); $t$: thời gian rơi (s)',
        unit: 'm/s',
      },
      {
        name: 'Quãng đường rơi sau thời gian $t$',
        latex: 's = h = \\frac{1}{2} g t^2',
        variables: '$s$: quãng đường rơi (m); $g$: gia tốc rơi tự do (m/s²)',
        unit: 'm',
      },
      {
        name: 'Liên hệ vận tốc và độ cao rơi',
        latex: 'v = \\sqrt{2 g h} \\quad \\text{và} \\quad t = \\sqrt{\\frac{2h}{g}}',
        variables: '$h$: độ cao thả rơi (m)',
      },
    ],
    keyNotes: [
      'Gia tốc rơi tự do $g$ thay đổi nhẹ theo vĩ độ địa lí và độ cao so với mặt biển.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b11',
    coreConcepts: [
      'Thí nghiệm đo $g$ sử dụng trụ thép rơi qua cổng quang điện kết nối đồng hồ đo thời gian hiện số, thả từ nam châm điện để đảm bảo $v_0 = 0$.',
      'Thay đổi độ cao $s$ nhiều mức khác nhau, đo thời gian rơi $t$ tương ứng và vẽ đồ thị $s$ theo $t^2$.',
      'Đồ thị $s - t^2$ là đường thẳng đi qua gốc tọa độ có hệ số góc $k = \\frac{g}{2}$, từ đó suy ra $g = 2k$.',
    ],
    importantFormulas: [
      {
        name: 'Tính gia tốc rơi tự do từ phép đo $s$ và $t$',
        latex: 'g = \\frac{2s}{t^2}',
        variables: '$s$: quãng đường rơi (m); $t$: thời gian rơi (s)',
        unit: 'm/s²',
      },
      {
        name: 'Sai số tỉ đối của phép đo $g$',
        latex: '\\delta g = \\delta s + 2\\delta t = \\frac{\\Delta s}{\\overline{s}} + 2\\frac{\\Delta t}{\\overline{t}}',
        variables: '$\\Delta s, \\Delta t$: sai số tuyệt đối của quãng đường và thời gian',
      },
    ],
    keyNotes: [
      'Vì $t$ có số mũ 2 nên sai số phép đo thời gian ảnh hưởng gấp đôi đến sai số của $g$.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b12',
    coreConcepts: [
      'Chuyển động ném ngang gồm hai thành phần độc lập: chuyển động thẳng đều theo phương ngang $Ox$ và rơi tự do theo phương thẳng đứng $Oy$.',
      'Thời gian rơi của vật ném ngang chỉ phụ thuộc vào độ cao thả $H$ và gia tốc $g$, hoàn toàn không phụ thuộc vào vận tốc ném ngang $v_0$.',
      'Chuyển động ném xiên góc $\\alpha$ so với phương ngang có quỹ đạo parabol; trên mặt đất phẳng, tầm xa lớn nhất đạt được khi $\\alpha = 45^\\circ$.',
    ],
    importantFormulas: [
      {
        name: 'Phương trình tọa độ & quỹ đạo ném ngang',
        latex: 'x = v_0 t, \\quad y = \\frac{1}{2}gt^2 \\implies y = \\frac{g}{2v_0^2}x^2',
        variables: '$v_0$: vận tốc ném ngang (m/s); $g$: gia tốc rơi tự do (m/s²)',
      },
      {
        name: 'Thời gian rơi & tầm xa ném ngang',
        latex: 't = \\sqrt{\\frac{2H}{g}}, \\qquad L = v_0 \\sqrt{\\frac{2H}{g}}',
        variables: '$H$: độ cao ban đầu (m); $L$: tầm bay xa theo phương ngang (m)',
        unit: 'm',
      },
      {
        name: 'Tầm cao & tầm xa ném xiên (từ mặt đất)',
        latex: 'H_{\\max} = \\frac{v_0^2 \\sin^2\\alpha}{2g}, \\qquad L = \\frac{v_0^2 \\sin 2\\alpha}{g}',
        variables: '$v_0$: vận tốc ném ban đầu (m/s); $\\alpha$: góc ném hợp với phương ngang',
        unit: 'm',
      },
      {
        name: 'Thời gian chuyển động ném xiên (từ mặt đất)',
        latex: 'T = \\frac{2 v_0 \\sin\\alpha}{g}',
        variables: '$T$: tổng thời gian bay cho đến khi chạm đất (s)',
        unit: 's',
      },
    ],
    keyNotes: [
      'Tại đỉnh cao nhất của quỹ đạo ném xiên, thành phần vận tốc đứng $v_y = 0$ nhưng vận tốc toàn phần vẫn khác 0 ($v = v_0\\cos\\alpha$).',
    ],
  },

  // =========================================================================
  // CHƯƠNG III: ĐỘNG LỰC HỌC (BÀI 13 – BÀI 22)
  // =========================================================================
  {
    lessonId: 'kntt_g10_main_b13',
    coreConcepts: [
      'Tổng hợp lực là phép thay thế nhiều lực tác dụng đồng thời lên một vật bằng một lực duy nhất có tác dụng tương đương, tuân theo quy tắc hình bình hành.',
      'Phân tích lực là phép thay thế một lực thành hai lực thành phần dọc theo hai phương vuông góc (hoặc cho trước) để thuận tiện tính toán.',
      'Một vật ở trạng thái cân bằng khi hợp lực tác dụng lên vật bằng vectơ không.',
    ],
    importantFormulas: [
      {
        name: 'Hợp lực của hai lực đồng quy',
        latex: '\\vec{F} = \\vec{F}_1 + \\vec{F}_2, \\qquad F = \\sqrt{F_1^2 + F_2^2 + 2 F_1 F_2 \\cos\\theta}',
        variables: '$\\theta$: góc hợp bởi hai vectơ lực $\\vec{F}_1$ và $\\vec{F}_2$',
        unit: 'N',
      },
      {
        name: 'Điều kiện cân bằng chất điểm',
        latex: '\\vec{F}_{\\text{hl}} = \\sum \\vec{F}_i = \\vec{0}',
        variables: 'Độ lớn hợp lực thỏa mãn $|F_1 - F_2| \\le F \\le F_1 + F_2$',
      },
      {
        name: 'Phân tích lực theo hai trục vuông góc $Ox, Oy$',
        latex: 'F_x = F \\cos\\alpha, \\qquad F_y = F \\sin\\alpha',
        variables: '$\\alpha$: góc giữa vectơ $\\vec{F}$ và trục $Ox$',
        unit: 'N',
      },
    ],
    keyNotes: [
      'Hai lực cân bằng là hai lực cùng đặt lên một vật, cùng giá, cùng độ lớn và ngược chiều.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b14',
    coreConcepts: [
      'Định luật 1 Newton (Định luật quán tính): Nếu không có lực tác dụng hoặc hợp lực bằng không thì vật đang đứng yên tiếp tục đứng yên, vật đang chuyển động tiếp tục chuyển động thẳng đều.',
      'Quán tính là tính chất bảo toàn trạng thái đứng yên hoặc chuyển động thẳng đều của mọi vật.',
      'Lực không phải là nguyên nhân duy trì chuyển động, mà là nguyên nhân làm thay đổi vận tốc của vật.',
    ],
    importantFormulas: [
      {
        name: 'Biểu thức định luật 1 Newton',
        latex: '\\sum \\vec{F} = \\vec{0} \\iff \\vec{v} = \\overrightarrow{\\text{const}}',
        variables: '$\\sum \\vec{F}$: hợp lực tác dụng lên vật (N); $\\vec{v}$: vectơ vận tốc (m/s)',
      },
    ],
    keyNotes: [
      'Định luật 1 Newton giải thích các hiện tượng quen thuộc như người ngả về sau khi xe tăng tốc đột ngột hay vẩy khô nước trên tay.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b15',
    coreConcepts: [
      'Định luật 2 Newton: Gia tốc của một vật cùng hướng với hợp lực tác dụng lên nó; độ lớn gia tốc tỉ lệ thuận với độ lớn hợp lực và tỉ lệ nghịch với khối lượng của vật.',
      'Khối lượng $m$ là đại lượng vô hướng, dương, không đổi đối với một vật và là thước đo mức quán tính của vật.',
      'Vật có khối lượng càng lớn thì càng khó làm thay đổi vận tốc của nó.',
    ],
    importantFormulas: [
      {
        name: 'Định luật 2 Newton',
        latex: '\\vec{a} = \\frac{\\vec{F}}{m} \\iff \\vec{F} = m\\vec{a}',
        variables: '$\\vec{F}$: hợp lực (N); $m$: khối lượng (kg); $\\vec{a}$: gia tốc (m/s²)',
        unit: 'N (1 N = 1 kg·m/s²)',
      },
    ],
    keyNotes: [
      'Trong các bài toán nhiều lực, luôn viết dạng vectơ $\\sum \\vec{F} = m\\vec{a}$ rồi chiếu lên các trục tọa độ phù hợp.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b16',
    coreConcepts: [
      'Định luật 3 Newton: Khi vật A tác dụng lực lên vật B thì vật B cũng tác dụng trở lại vật A một lực cùng giá, cùng độ lớn nhưng ngược chiều.',
      'Cặp lực và phản lực luôn xuất hiện và mất đi đồng thời, cùng bản chất vật lí.',
      'Lực và phản lực đặt vào hai vật khác nhau nên KHÔNG bao giờ triệt tiêu lẫn nhau.',
    ],
    importantFormulas: [
      {
        name: 'Định luật 3 Newton',
        latex: '\\vec{F}_{AB} = -\\vec{F}_{BA}',
        variables: '$\\vec{F}_{AB}$: lực vật A tác dụng lên vật B; $\\vec{F}_{BA}$: phản lực vật B tác dụng lên vật A',
        unit: 'N',
      },
    ],
    keyNotes: [
      'Phân biệt cặp lực cân bằng (đặt lên CÙNG một vật) với cặp lực – phản lực (đặt lên HAI vật khác nhau).',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b17',
    coreConcepts: [
      'Trọng lực là lực hút của Trái Đất tác dụng lên vật, có phương thẳng đứng, chiều hướng xuống tâm Trái Đất và đặt tại trọng tâm của vật.',
      'Trọng lượng là độ lớn của trọng lực tác dụng lên vật, đo bằng lực kế khi vật đứng yên.',
      'Lực căng dây xuất hiện khi dây bị kéo căng, có phương dọc theo sợi dây và chiều hướng vào phần giữa của dây.',
    ],
    importantFormulas: [
      {
        name: 'Trọng lực & trọng lượng',
        latex: '\\vec{P} = m\\vec{g}, \\qquad P = mg',
        variables: '$m$: khối lượng vật (kg); $g$: gia tốc rơi tự do (m/s²)',
        unit: 'N',
      },
      {
        name: 'Cân bằng vật treo trên dây nhẹ',
        latex: 'T = P = mg',
        variables: '$T$: độ lớn lực căng dây (N) khi vật đứng yên hoặc chuyển động thẳng đều',
        unit: 'N',
      },
    ],
    keyNotes: [
      'Với dây nhẹ không dãn vắt qua ròng rọc bỏ qua ma sát, độ lớn lực căng tại mọi điểm dọc dây bằng nhau.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b18',
    coreConcepts: [
      'Lực ma sát nghỉ xuất hiện ở mặt tiếp xúc khi vật có xu hướng trượt nhưng vẫn đứng yên, cân bằng với ngoại lực kéo cho tới giá trị cực đại.',
      'Lực ma sát trượt xuất hiện khi vật trượt trên bề mặt khác, ngược chiều vận tốc tương đối và có độ lớn tỉ lệ với áp lực vuông góc $N$.',
      'Hệ số ma sát trượt $\\mu$ phụ thuộc vào bản chất và tình trạng hai bề mặt tiếp xúc, không phụ thuộc diện tích tiếp xúc hay tốc độ trượt.',
    ],
    importantFormulas: [
      {
        name: 'Lực ma sát trượt',
        latex: 'F_{\\text{mst}} = \\mu N',
        variables: '$\\mu$: hệ số ma sát trượt (không thứ nguyên); $N$: độ lớn áp lực vuông góc lên mặt tiếp xúc (N)',
        unit: 'N',
      },
      {
        name: 'Giới hạn lực ma sát nghỉ',
        latex: 'F_{\\text{msn}} \\le F_{\\text{msn max}} = \\mu_n N',
        variables: '$\\mu_n$: hệ số ma sát nghỉ (thường $\\mu_n \\ge \\mu$)',
        unit: 'N',
      },
    ],
    keyNotes: [
      'Trên mặt phẳng nghiêng góc $\\alpha$ khi không có lực kéo nghiêng, áp lực $N = mg\\cos\\alpha$ chứ không phải $mg$.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b19',
    coreConcepts: [
      'Vật chuyển động trong chất lưu (không khí, nước) chịu lực cản ngược chiều chuyển động; độ lớn lực cản tăng theo tốc độ và phụ thuộc hình dạng khí động học của vật.',
      'Lực đẩy Archimedes là một dạng lực nâng thẳng đứng hướng lên do chất lưu tác dụng lên vật nhúng trong nó, có độ lớn bằng trọng lượng phần chất lưu bị chiếm chỗ.',
      'Cánh máy bay có thiết kế bất đối xứng tạo chênh lệch áp suất giữa mặt trên và mặt dưới sinh ra lực nâng khí động học.',
    ],
    importantFormulas: [
      {
        name: 'Lực đẩy Archimedes',
        latex: 'F_A = \\rho g V',
        variables: '$\\rho$: khối lượng riêng chất lưu (kg/m³); $g$: gia tốc rơi tự do (m/s²); $V$: thể tích phần chất lưu bị vật chiếm chỗ (m³)',
        unit: 'N',
      },
      {
        name: 'Điều kiện nổi – lơ lửng – chìm',
        latex: 'F_A > P \\text{ (nổi)}, \\quad F_A = P \\text{ (lơ lửng)}, \\quad F_A < P \\text{ (chìm)}',
        variables: '$P$: trọng lượng vật (N)',
      },
    ],
    keyNotes: [
      'Khi vật rơi trong không khí đủ lâu, lực cản tăng đến khi cân bằng với trọng lực thì vật chuyển sang rơi đều với vận tốc giới hạn.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b20',
    coreConcepts: [
      'Quy trình giải bài toán động lực học: (1) Chọn vật khảo sát và vẽ đủ các lực tác dụng; (2) Chọn hệ trục $Oxy$ với $Ox$ theo hướng chuyển động; (3) Viết $\\sum \\vec{F} = m\\vec{a}$ rồi chiếu lên $Ox, Oy$; (4) Kết hợp công thức động học để giải.',
      'Với hệ nhiều vật nối dây, có thể giải riêng từng vật để tìm lực căng dây hoặc giải hệ toàn bộ để tìm nhanh gia tốc chung.',
      'Luôn kiểm tra đơn vị SI và xét tính hợp lí của dấu gia tốc thu được.',
    ],
    importantFormulas: [
      {
        name: 'Vật kéo trên mặt phẳng ngang có ma sát',
        latex: 'a = \\frac{F\\cos\\alpha - \\mu(mg - F\\sin\\alpha)}{m}',
        variables: '$F$: lực kéo hợp với phương ngang góc $\\alpha$; $\\mu$: hệ số ma sát trượt',
        unit: 'm/s²',
      },
      {
        name: 'Vật trượt xuống mặt phẳng nghiêng góc $\\alpha$',
        latex: 'a = g(\\sin\\alpha - \\mu\\cos\\alpha)',
        variables: '$\\alpha$: góc nghiêng của dốc; $\\mu$: hệ số ma sát trượt',
        unit: 'm/s²',
      },
    ],
    keyNotes: [
      'Nếu kết quả tính trên mặt phẳng nghiêng cho $\\sin\\alpha \\le \\mu\\cos\\alpha$ thì vật thả không vận tốc đầu sẽ đứng yên ($a = 0$).',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b21',
    coreConcepts: [
      'Moment lực đặc trưng cho tác dụng làm quay của lực quanh một trục cố định.',
      'Cánh tay đòn $d$ là khoảng cách vuông góc từ trục quay đến giá của lực (không phải khoảng cách từ trục đến điểm đặt lực).',
      'Ngẫu lực gồm hai lực song song, ngược chiều, cùng độ lớn tác dụng vào cùng một vật rắn; ngẫu lực chỉ làm vật quay chứ không gây chuyển động tịnh tiến.',
      'Vật rắn cân bằng tổng quát khi thỏa đồng thời hai điều kiện: tổng các lực bằng không và tổng moment làm quay theo chiều kim đồng hồ bằng tổng moment ngược chiều kim đồng hồ.',
    ],
    importantFormulas: [
      {
        name: 'Moment lực đối với một trục quay',
        latex: 'M = F \\cdot d',
        variables: '$F$: độ lớn lực (N); $d$: cánh tay đòn vuông góc từ trục quay đến giá của lực (m)',
        unit: 'N·m',
      },
      {
        name: 'Moment ngẫu lực',
        latex: 'M = F \\cdot d_{\\text{ngẫu}}',
        variables: '$F$: độ lớn mỗi lực (N); $d_{\\text{ngẫu}}$: khoảng cách giữa hai giá của hai lực (m)',
        unit: 'N·m',
      },
      {
        name: 'Quy tắc moment lực (điều kiện cân bằng quay)',
        latex: '\\sum M_{\\text{thuận}} = \\sum M_{\\text{ngược}}',
        variables: 'Tổng moment có xu hướng quay cùng chiều kim đồng hồ bằng tổng moment quay ngược chiều',
      },
    ],
    keyNotes: [
      'Lực có giá đi qua trục quay có cánh tay đòn $d = 0$ nên không có tác dụng làm quay ($M = 0$).',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b22',
    coreConcepts: [
      'Thí nghiệm kiểm chứng quy tắc tổng hợp hai lực đồng quy dùng bảng từ, hai lực kế và vòng nhẫn kéo giữ tại một điểm mốc cố định.',
      'Thí nghiệm tổng hợp hai lực song song cùng chiều sử dụng thanh nhẹ, lực kế và các quả nặng để xác định giá và độ lớn hợp lực.',
      'Hợp lực của hai lực song song cùng chiều có độ lớn bằng tổng hai lực và có giá chia trong khoảng cách giữa hai giá theo tỉ lệ nghịch với độ lớn lực.',
    ],
    importantFormulas: [
      {
        name: 'Tổng hợp hai lực song song cùng chiều',
        latex: 'F = F_1 + F_2, \\qquad \\frac{F_1}{F_2} = \\frac{d_2}{d_1}',
        variables: '$d_1, d_2$: khoảng cách từ giá hợp lực đến giá của $\\vec{F}_1$ và $\\vec{F}_2$',
      },
    ],
    keyNotes: [
      'Cần đặt mặt lực kế song song mặt bảng thí nghiệm để tránh ma sát phụ lên kim chỉ thị.',
    ],
  },

  // =========================================================================
  // CHƯƠNG IV: NĂNG LƯỢNG, CÔNG, CÔNG SUẤT (BÀI 23 – BÀI 27)
  // =========================================================================
  {
    lessonId: 'kntt_g10_main_b23',
    coreConcepts: [
      'Năng lượng có thể truyền từ vật này sang vật khác hoặc chuyển hóa giữa các dạng khác nhau, nhưng tổng năng lượng trong một hệ kín luôn bảo toàn.',
      'Thực hiện công là một hình thức truyền năng lượng cho vật khi lực tác dụng làm vật dịch chuyển theo phương không vuông góc với lực.',
      'Công là đại lượng vô hướng, có thể dương (công phát động, $\\alpha < 90^\\circ$), âm (công cản, $\\alpha > 90^\\circ$) hoặc bằng 0 ($\\alpha = 90^\\circ$).',
    ],
    importantFormulas: [
      {
        name: 'Công của một lực không đổi',
        latex: 'A = F \\cdot d \\cdot \\cos\\alpha',
        variables: '$F$: độ lớn lực (N); $d$: độ lớn độ dịch chuyển (m); $\\alpha$: góc giữa $\\vec{F}$ và $\\vec{d}$',
        unit: 'J (1 J = 1 N·m)',
      },
    ],
    keyNotes: [
      'Lực vuông góc với phương chuyển động (như phản lực mặt đường phẳng hay lực hướng tâm) luôn sinh công bằng 0.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b24',
    coreConcepts: [
      'Công suất đặc trưng cho tốc độ thực hiện công (tốc độ truyền năng lượng) của lực hay thiết bị.',
      'Công suất lớn nghĩa là máy thực hiện được nhiều công hơn trong cùng một giây, hoặc thực hiện cùng một công trong thời gian ngắn hơn.',
      'Với lực không đổi cùng hướng chuyển động, công suất tức thời bằng tích độ lớn lực và tốc độ tức thời.',
    ],
    importantFormulas: [
      {
        name: 'Công suất trung bình',
        latex: '\\mathcal{P} = \\frac{A}{t}',
        variables: '$A$: công thực hiện (J); $t$: thời gian thực hiện công (s)',
        unit: 'W (1 W = 1 J/s)',
      },
      {
        name: 'Liên hệ công suất, lực và vận tốc',
        latex: '\\mathcal{P} = F \\cdot v \\cdot \\cos\\alpha',
        variables: '$F$: độ lớn lực (N); $v$: tốc độ của vật (m/s)',
        unit: 'W',
        note: 'Khi $\\vec{F}$ cùng hướng $\\vec{v}$: $\\mathcal{P} = F \\cdot v$.',
      },
    ],
    keyNotes: [
      'Đơn vị thông dụng: $1\\text{ kW} = 1000\\text{ W}$, $1\\text{ HP} \\approx 746\\text{ W}$, $1\\text{ kWh} = 3{,}6 \\cdot 10^6\\text{ J}$.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b25',
    coreConcepts: [
      'Động năng là năng lượng vật có được do đang chuyển động, luôn không âm và phụ thuộc vào hệ quy chiếu.',
      'Thế năng trọng trường là năng lượng tương tác giữa vật và Trái Đất, phụ thuộc vào vị trí độ cao $h$ so với mốc thế năng được chọn.',
      'Công của hợp lực tác dụng lên vật bằng độ biến thiên động năng của vật (Định lí động năng).',
    ],
    importantFormulas: [
      {
        name: 'Động năng',
        latex: 'W_{\\text{đ}} = \\frac{1}{2} m v^2',
        variables: '$m$: khối lượng (kg); $v$: tốc độ (m/s)',
        unit: 'J',
      },
      {
        name: 'Thế năng trọng trường',
        latex: 'W_t = m g h',
        variables: '$m$: khối lượng (kg); $g$: gia tốc rơi tự do (m/s²); $h$: độ cao so với mốc thế năng (m)',
        unit: 'J',
      },
      {
        name: 'Định lí biến thiên động năng',
        latex: 'A_{\\text{hl}} = W_{\\text{đ}2} - W_{\\text{đ}1} = \\frac{1}{2}mv_2^2 - \\frac{1}{2}mv_1^2',
        variables: '$A_{\\text{hl}}$: tổng công của các lực tác dụng lên vật (J)',
      },
    ],
    keyNotes: [
      'Thế năng trọng trường có thể dương, âm hoặc bằng 0 tùy cách chọn mốc tính độ cao $h = 0$.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b26',
    coreConcepts: [
      'Cơ năng của vật chuyển động trong trọng trường bằng tổng động năng và thế năng trọng trường.',
      'Định luật bảo toàn cơ năng: Khi vật chuyển động chỉ chịu tác dụng của trọng lực (bỏ qua ma sát và lực cản), cơ năng của vật được bảo toàn.',
      'Trong quá trình bảo toàn cơ năng, động năng tăng bao nhiêu thì thế năng giảm bấy nhiêu và ngược lại.',
    ],
    importantFormulas: [
      {
        name: 'Cơ năng của vật trong trọng trường',
        latex: 'W = W_{\\text{đ}} + W_t = \\frac{1}{2}mv^2 + mgh',
        variables: '$W$: cơ năng toàn phần (J)',
        unit: 'J',
      },
      {
        name: 'Định luật bảo toàn cơ năng',
        latex: '\\frac{1}{2}mv_1^2 + mgh_1 = \\frac{1}{2}mv_2^2 + mgh_2',
        variables: 'Áp dụng khi không có ma sát, lực cản hoặc ngoại lực không thế sinh công',
      },
      {
        name: 'Độ biến thiên cơ năng khi có lực cản / ma sát',
        latex: 'W_2 - W_1 = A_{\\text{không thế}}',
        variables: '$A_{\\text{không thế}}$: công của lực ma sát, lực cản, lực kéo ngoài (J)',
      },
    ],
    keyNotes: [
      'Nếu vật trượt có ma sát thì cơ năng giảm dần và độ giảm cơ năng bằng độ lớn công của lực ma sát chuyển thành nhiệt.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b27',
    coreConcepts: [
      'Trong thực tế, mọi động cơ hay quá trình chuyển hóa năng lượng đều có một phần năng lượng hao phí (chủ yếu tỏa nhiệt do ma sát, điện trở).',
      'Hiệu suất $H$ là tỉ số giữa năng lượng (hoặc công suất) có ích và năng lượng (hoặc công suất) toàn phần cung cấp.',
      'Vì luôn có năng lượng hao phí nên hiệu suất của các thiết bị thực tế luôn nhỏ hơn $100\\%$.',
    ],
    importantFormulas: [
      {
        name: 'Hiệu suất chuyển hóa năng lượng',
        latex: 'H = \\frac{W_{\\text{ci}}}{W_{\\text{tp}}} \\cdot 100\\% = \\frac{\\mathcal{P}_{\\text{ci}}}{\\mathcal{P}_{\\text{tp}}} \\cdot 100\\%',
        variables: '$W_{\\text{ci}}, \\mathcal{P}_{\\text{ci}}$: năng lượng và công suất có ích; $W_{\\text{tp}}, \\mathcal{P}_{\\text{tp}}$: năng lượng và công suất toàn phần',
        unit: '%',
      },
      {
        name: 'Liên hệ năng lượng hao phí',
        latex: 'W_{\\text{tp}} = W_{\\text{ci}} + W_{\\text{hp}}',
        variables: '$W_{\\text{hp}}$: năng lượng hao phí (J)',
      },
    ],
    keyNotes: [
      'Nâng cao hiệu suất giúp tiết kiệm nhiên liệu và giảm phát thải nhiệt, khí thải ra môi trường.',
    ],
  },

  // =========================================================================
  // CHƯƠNG V: ĐỘNG LƯỢNG (BÀI 28 – BÀI 30)
  // =========================================================================
  {
    lessonId: 'kntt_g10_main_b28',
    coreConcepts: [
      'Động lượng là đại lượng vectơ đặc trưng cho khả năng truyền chuyển động của vật khi tương tác, cùng hướng với vectơ vận tốc.',
      'Xung lượng của lực trong khoảng thời gian $\\Delta t$ bằng tích $\\vec{F}\\Delta t$.',
      'Dạng tổng quát của định luật 2 Newton cho thấy lực tác dụng bằng tốc độ biến thiên động lượng theo thời gian.',
    ],
    importantFormulas: [
      {
        name: 'Động lượng của một vật',
        latex: '\\vec{p} = m\\vec{v}',
        variables: '$m$: khối lượng (kg); $\\vec{v}$: vectơ vận tốc (m/s)',
        unit: 'kg·m/s (hoặc N·s)',
      },
      {
        name: 'Liên hệ xung lượng của lực và độ biến thiên động lượng',
        latex: '\\vec{F}\\Delta t = \\Delta \\vec{p} = \\vec{p}_2 - \\vec{p}_1',
        variables: '$\\vec{F}$: lực tác dụng không đổi (N); $\\Delta t$: thời gian tác dụng lực (s)',
      },
    ],
    keyNotes: [
      'Túi khí ô tô và đệm nhảy cao kéo dài thời gian va chạm $\\Delta t$ để giảm mạnh lực tác dụng $F = \\Delta p / \\Delta t$.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b29',
    coreConcepts: [
      'Hệ kín (hệ cô lập) là hệ không có ngoại lực tác dụng hoặc các ngoại lực cân bằng nhau.',
      'Định luật bảo toàn động lượng: Tổng vectơ động lượng của một hệ kín luôn được bảo toàn theo thời gian.',
      'Trong va chạm đàn hồi, cả động lượng và động năng đều bảo toàn; trong va chạm mềm (hai vật dính vào nhau), động lượng bảo toàn nhưng một phần động năng chuyển thành nhiệt và biến dạng.',
    ],
    importantFormulas: [
      {
        name: 'Định luật bảo toàn động lượng (hệ 2 vật)',
        latex: 'm_1\\vec{v}_1 + m_2\\vec{v}_2 = m_1\\vec{v}_1\' + m_2\\vec{v}_2\'',
        variables: '$\\vec{v}_1, \\vec{v}_2$: vận tốc trước tương tác; $\\vec{v}_1\', \\vec{v}_2\'$: vận tốc sau tương tác',
      },
      {
        name: 'Vận tốc sau va chạm mềm (cùng phương)',
        latex: '\\vec{v} = \\frac{m_1\\vec{v}_1 + m_2\\vec{v}_2}{m_1 + m_2}',
        variables: '$\\vec{v}$: vận tốc chung của hai vật sau khi dính nhau',
        unit: 'm/s',
      },
      {
        name: 'Chuyển động bằng phản lực (từ trạng thái đứng yên)',
        latex: 'm_1\\vec{v}_1 + m_2\\vec{v}_2 = \\vec{0} \\implies \\vec{v}_2 = -\\frac{m_1}{m_2}\\vec{v}_1',
        variables: 'Ứng dụng trong tên lửa, súng giật lùi và đẩy khí',
      },
    ],
    keyNotes: [
      'Động lượng là đại lượng vectơ nên bắt buộc chọn chiều dương và giữ đúng dấu vận tốc khi chiếu lên trục.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b30',
    coreConcepts: [
      'Thí nghiệm kiểm chứng bảo toàn động lượng sử dụng đệm khí (hoặc băng trượt ma sát nhỏ), hai xe trượt gắn tấm chắn sáng và hai cổng quang điện.',
      'Khảo sát cả hai trường hợp: va chạm mềm (gắn chốt dính) và va chạm đàn hồi (gắn lò xo bật nảy).',
      'So sánh tổng động lượng trước va chạm $p_{\\text{trước}}$ và sau va chạm $p_{\\text{sau}}$ trong giới hạn sai số thực nghiệm.',
    ],
    importantFormulas: [
      {
        name: 'Kiểm chứng bảo toàn động lượng 1 chiều',
        latex: 'm_1 v_1 + m_2 v_2 \\approx m_1 v_1\' + m_2 v_2\'',
        variables: '$v = \\frac{d_{\\text{tấm chắn}}}{\\Delta t}$: tốc độ đo qua cổng quang điện (m/s)',
      },
    ],
    keyNotes: [
      'Cần chỉnh băng trượt nằm thật ngang để loại bỏ thành phần trọng lực làm thay đổi động lượng của hệ.',
    ],
  },

  // =========================================================================
  // CHƯƠNG VI: CHUYỂN ĐỘNG TRÒN (BÀI 31 – BÀI 32)
  // =========================================================================
  {
    lessonId: 'kntt_g10_main_b31',
    coreConcepts: [
      'Chuyển động tròn đều có quỹ đạo là đường tròn và tốc độ dài không đổi theo thời gian (nhưng hướng vận tốc luôn thay đổi theo tiếp tuyến).',
      'Đơn vị đo góc trong hệ SI là radian: $1\\text{ rad}$ là góc ở tâm chắn cung có chiều dài bằng bán kính ($2\\pi\\text{ rad} = 360^\\circ$).',
      'Tốc độ góc $\\omega$ bằng độ dịch chuyển góc chia cho thời gian và không đổi trong chuyển động tròn đều.',
    ],
    importantFormulas: [
      {
        name: 'Liên hệ cung tròn và góc quay (rad)',
        latex: 's = r \\cdot \\theta',
        variables: '$s$: chiều dài cung (m); $r$: bán kính quỹ đạo (m); $\\theta$: góc quay (rad)',
      },
      {
        name: 'Tốc độ góc, chu kì và tần số',
        latex: '\\omega = \\frac{\\Delta \\theta}{\\Delta t} = \\frac{2\\pi}{T} = 2\\pi f',
        variables: '$\\omega$: tốc độ góc (rad/s); $T$: chu kì (s); $f$: tần số (Hz hoặc vòng/s)',
        unit: 'rad/s',
      },
      {
        name: 'Liên hệ tốc độ dài và tốc độ góc',
        latex: 'v = \\omega r = \\frac{2\\pi r}{T}',
        variables: '$v$: tốc độ dài (m/s); $r$: bán kính đường tròn (m)',
        unit: 'm/s',
      },
    ],
    keyNotes: [
      'Chu kì $T$ là thời gian quay hết 1 vòng; tần số $f = 1/T$ là số vòng quay được trong 1 giây.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b32',
    coreConcepts: [
      'Trong chuyển động tròn đều, dù tốc độ không đổi nhưng hướng vận tốc liên tục đổi nên luôn có gia tốc hướng tâm $\\vec{a}_{\\text{ht}}$ hướng vào tâm quỹ đạo.',
      'Lực hướng tâm không phải một loại lực mới mà là hợp lực (hoặc thành phần lực) hướng vào tâm, đóng vai trò giữ vật chuyển động theo quỹ đạo tròn.',
      'Ví dụ thực tế: lực ma sát nghỉ giữ xe khi vào cua phẳng, lực hấp dẫn giữ vệ tinh quay quanh Trái Đất.',
    ],
    importantFormulas: [
      {
        name: 'Gia tốc hướng tâm',
        latex: 'a_{\\text{ht}} = \\frac{v^2}{r} = \\omega^2 r',
        variables: '$v$: tốc độ dài (m/s); $\\omega$: tốc độ góc (rad/s); $r$: bán kính quỹ đạo (m)',
        unit: 'm/s²',
      },
      {
        name: 'Lực hướng tâm',
        latex: 'F_{\\text{ht}} = m a_{\\text{ht}} = \\frac{m v^2}{r} = m \\omega^2 r',
        variables: '$m$: khối lượng vật (kg)',
        unit: 'N',
      },
    ],
    keyNotes: [
      'Khi vào cua đường vòng phẳng có hệ số ma sát nghỉ $\\mu_n$, tốc độ an toàn cực đại là $v_{\\max} = \\sqrt{\\mu_n g r}$.',
    ],
  },

  // =========================================================================
  // CHƯƠNG VII: BIẾN DẠNG VẬT RẮN & ÁP SUẤT CHẤT LỎNG (BÀI 33 – BÀI 34)
  // =========================================================================
  {
    lessonId: 'kntt_g10_main_b33',
    coreConcepts: [
      'Vật rắn chịu biến dạng kéo (dài ra) hoặc biến dạng nén (ngắn lại) khi chịu cặp lực ngược chiều dọc trục.',
      'Nếu vật lấy lại hoàn toàn hình dạng, kích thước ban đầu sau khi thôi tác dụng lực thì đó là biến dạng đàn hồi.',
      'Định luật Hooke: Trong giới hạn đàn hồi, độ lớn lực đàn hồi của lò xo tỉ lệ thuận với độ biến dạng của nó.',
    ],
    importantFormulas: [
      {
        name: 'Định luật Hooke',
        latex: 'F_{\\text{đh}} = k |\\Delta l| = k |l - l_0|',
        variables: '$k$: độ cứng lò xo (N/m); $l_0$: chiều dài tự nhiên (m); $l$: chiều dài khi biến dạng (m)',
        unit: 'N',
      },
      {
        name: 'Lò xo treo thẳng đứng cân bằng với vật nặng $m$',
        latex: 'k \\Delta l_0 = m g \\implies \\Delta l_0 = \\frac{mg}{k}',
        variables: '$\\Delta l_0$: độ giãn của lò xo tại vị trí cân bằng (m)',
      },
    ],
    keyNotes: [
      'Vượt quá giới hạn đàn hồi, lò xo bị biến dạng dẻo (không trở về $l_0$) và không còn tuân theo định luật Hooke.',
    ],
  },
  {
    lessonId: 'kntt_g10_main_b34',
    coreConcepts: [
      'Khối lượng riêng của một chất bằng khối lượng của một đơn vị thể tích chất đó.',
      'Áp suất bằng độ lớn áp lực tác dụng vuông góc lên một đơn vị diện tích mặt bị ép.',
      'Áp suất trong lòng chất lỏng đứng yên tăng tuyến tính theo độ sâu $h$ và truyền nguyên vẹn theo mọi hướng (nguyên lí Pascal).',
    ],
    importantFormulas: [
      {
        name: 'Khối lượng riêng',
        latex: '\\rho = \\frac{m}{V}',
        variables: '$m$: khối lượng (kg); $V$: thể tích (m³)',
        unit: 'kg/m³',
      },
      {
        name: 'Áp suất',
        latex: 'p = \\frac{F_n}{S}',
        variables: '$F_n$: áp lực vuông góc (N); $S$: diện tích bị ép (m²)',
        unit: 'Pa (1 Pa = 1 N/m²)',
      },
      {
        name: 'Áp suất chất lỏng ở độ sâu $h$ & độ chênh lệch áp suất',
        latex: 'p = p_0 + \\rho g h, \\qquad \\Delta p = \\rho g \\Delta h',
        variables: '$p_0$: áp suất khí quyển trên mặt thoáng (Pa); $\\rho$: khối lượng riêng chất lỏng (kg/m³); $h$: độ sâu (m)',
        unit: 'Pa',
      },
    ],
    keyNotes: [
      'Áp suất khí quyển tiêu chuẩn: $p_0 \\approx 1{,}013 \\cdot 10^5\\text{ Pa} = 1\\text{ atm} = 760\\text{ mmHg}$.',
    ],
  },

  // =========================================================================
  // CHUYÊN ĐỀ HỌC TẬP VẬT LÍ 10 (BÀI 1 – BÀI 10)
  // =========================================================================
  {
    lessonId: 'kntt_g10_spec_b01',
    coreConcepts: [
      'Vật lí học phát triển qua ba giai đoạn lớn: thời kì tiền Vật lí (triết học tự nhiên), Vật lí cổ điển (từ Galileo, Newton đến điện từ học Maxwell) và Vật lí hiện đại (từ thuyết tương đối và cơ học lượng tử đầu thế kỉ XX).',
      'Phương pháp thực nghiệm do Galileo khởi xướng đã đưa Vật lí trở thành khoa học chính xác gắn với đo đạc và kiểm chứng.',
      'Các cuộc cách mạng công nghiệp đều gắn chặt với đột phá của Vật lí như máy hơi nước, điện khí hóa, bán dẫn và công nghệ thông tin.',
    ],
    importantFormulas: [],
    keyNotes: [
      'Vật lí cổ điển mô tả chính xác thế giới vĩ mô chuyển động chậm ($v \\ll c$), còn Vật lí hiện đại mở rộng sang vi mô và tốc độ gần ánh sáng.',
    ],
  },
  {
    lessonId: 'kntt_g10_spec_b02',
    coreConcepts: [
      'Các lĩnh vực nghiên cứu mũi nhọn của Vật lí hiện đại gồm: Vật lí hạt nhân và hạt cơ bản, Vật lí vật chất ngưng tụ (vật liệu mới, bán dẫn, siêu dẫn), Quang học lượng tử – Laser, Thiên văn học – Vũ trụ học và Vật lí tính toán.',
      'Mỗi lĩnh vực kết hợp chặt chẽ giữa mô phỏng số, thí nghiệm độ chính xác cao và công nghệ chế tạo.',
    ],
    importantFormulas: [],
  },
  {
    lessonId: 'kntt_g10_spec_b03',
    coreConcepts: [
      'Vật lí ứng dụng sâu rộng trong kĩ thuật điện tử – bán dẫn, công nghệ thông tin, kĩ thuật cơ khí – hàng không, y học (chẩn đoán hình ảnh, xạ trị), nông nghiệp công nghệ cao và năng lượng.',
      'Hiểu biết Vật lí giúp định hướng nghề nghiệp khối STEM và phát triển tư duy giải quyết vấn đề định lượng.',
    ],
    importantFormulas: [],
  },
  {
    lessonId: 'kntt_g10_spec_b04',
    coreConcepts: [
      'Có thể xác định 4 phương chính (Đông, Tây, Nam, Bắc) bằng vị trí mọc – lặn của Mặt Trời, bóng cọc lúc giữa trưa, la bàn từ hoặc sao trên bầu trời đêm.',
      'Ở bán cầu Bắc, sao Bắc Cực (Polaris) nằm rất gần thiên cực Bắc nên luôn chỉ hướng Bắc địa lí.',
      'Góc nâng (độ cao góc) của sao Bắc Cực so với đường chân trời xấp xỉ bằng vĩ độ địa lí $\\varphi$ của nơi quan sát.',
    ],
    importantFormulas: [
      {
        name: 'Liên hệ độ cao góc sao Bắc Cực và vĩ độ địa lí',
        latex: 'h_{\\text{Polaris}} \\approx \\varphi',
        variables: '$h_{\\text{Polaris}}$: góc nâng của sao Bắc Cực so với chân trời (độ); $\\varphi$: vĩ độ Bắc của người quan sát (độ)',
        unit: 'độ (°)',
      },
    ],
    keyNotes: [
      'Có thể tìm nhanh sao Bắc Cực nhờ chòm sao Đại Hùng (Gấu Lớn) hoặc chòm sao Thiên Hậu (hình chữ W).',
    ],
  },
  {
    lessonId: 'kntt_g10_spec_b05',
    coreConcepts: [
      'Do Trái Đất tự quay quanh trục từ Tây sang Đông trong 24 giờ nên ta quan sát thấy Mặt Trời, Mặt Trăng và các ngôi sao mọc ở hướng Đông, lặn ở hướng Tây.',
      'Trái Đất quay quanh Mặt Trời theo quỹ đạo elip trong 1 năm tạo ra chuyển động biểu kiến của Mặt Trời trên đường hoàng đạo và sự thay đổi bốn mùa.',
      'Các hành tinh trong Hệ Mặt Trời (Sao Kim, Sao Hỏa, Sao Mộc...) có chuyển động tương đối phức tạp trên nền sao cố định do cùng quay quanh Mặt Trời với chu kì khác nhau.',
    ],
    importantFormulas: [
      {
        name: 'Tốc độ góc tự quay biểu kiến của bầu trời',
        latex: '\\omega_{\\text{Trái Đất}} = \\frac{360^\\circ}{24\\text{ h}} = 15^\\circ/\\text{h}',
        variables: 'Mỗi giờ bầu trời biểu kiến quay được góc $15^\\circ$ từ Đông sang Tây',
      },
    ],
  },
  {
    lessonId: 'kntt_g10_spec_b06',
    coreConcepts: [
      'Nhật thực xảy ra vào ngày không trăng khi Mặt Trăng nằm thẳng hàng giữa Mặt Trời và Trái Đất, che khuất ánh sáng Mặt Trời chiếu xuống một vùng trên Trái Đất.',
      'Nguyệt thực xảy ra vào ngày trăng tròn khi Trái Đất nằm giữa Mặt Trời và Mặt Trăng, làm Mặt Trăng đi vào vùng bóng tối của Trái Đất.',
      'Thủy triều sinh ra chủ yếu do lực hấp dẫn chênh lệch của Mặt Trăng (và phần phụ của Mặt Trời) tác dụng lên các vùng nước khác nhau trên Trái Đất.',
    ],
    importantFormulas: [
      {
        name: 'Chu kì thủy triều bán nhật triều trung bình',
        latex: 'T_{\\text{triều}} \\approx 12\\text{ h } 25\\text{ min}',
        variables: 'Mỗi ngày đêm ở nhiều vùng biển có hai lần triều lên và hai lần triều xuống',
      },
    ],
    keyNotes: [
      'Triều cường xảy ra vào ngày trăng non và trăng tròn khi Mặt Trời, Trái Đất, Mặt Trăng thẳng hàng.',
    ],
  },
  {
    lessonId: 'kntt_g10_spec_b07',
    coreConcepts: [
      'Tài nguyên thiên nhiên có giới hạn trong khi nhu cầu năng lượng và sản xuất ngày càng tăng, gây suy thoái đất, nước, không khí và biến đổi khí hậu.',
      'Bảo vệ môi trường là điều kiện thiết yếu để bảo vệ sức khỏe con người, đa dạng sinh học và đảm bảo phát triển bền vững.',
    ],
    importantFormulas: [],
  },
  {
    lessonId: 'kntt_g10_spec_b08',
    coreConcepts: [
      'Cơ cấu nguồn năng lượng của Việt Nam gồm nhiệt điện than – khí, thủy điện và tỷ trọng ngày càng tăng của điện gió, điện mặt trời.',
      'Khai thác quá mức nhiên liệu hóa thạch làm tăng phát thải khí nhà kính ($\\text{CO}_2$), bụi mịn và tác động tới an ninh năng lượng lâu dài.',
      'Tiết kiệm điện năng và chuyển dịch sang năng lượng sạch là định hướng chiến lược của ngành năng lượng Việt Nam.',
    ],
    importantFormulas: [],
  },
  {
    lessonId: 'kntt_g10_spec_b09',
    coreConcepts: [
      'Các tác nhân ô nhiễm môi trường chính gồm khí thải nhà kính ($\\text{CO}_2, \\text{CH}_4$), khí độc gây mưa axit ($\\text{SO}_2, \\text{NO}_x$), bụi mịn ($\\text{PM}_{2.5}, \\text{PM}_{10}$), rác thải nhựa và chất thải phóng xạ.',
      'Hiệu ứng nhà kính gia tăng làm nhiệt độ trung bình toàn cầu tăng lên, kéo theo băng tan và nước biển dâng.',
    ],
    importantFormulas: [],
  },
  {
    lessonId: 'kntt_g10_spec_b10',
    coreConcepts: [
      'Năng lượng tái tạo có nguồn bổ sung liên tục từ tự nhiên: năng lượng Mặt Trời (pin quang điện), năng lượng gió (tuabin gió), thủy năng, địa nhiệt và sinh khối.',
      'Công nghệ thu năng lượng tái tạo dựa trên biến đổi trực tiếp quang năng thành điện năng (hiệu ứng quang điện trong chất bán dẫn) hoặc cơ năng dòng khí/nước thành điện năng qua máy phát.',
    ],
    importantFormulas: [
      {
        name: 'Công suất điện thu từ pin mặt trời',
        latex: '\\mathcal{P}_{\\text{điện}} = H \\cdot I \\cdot S',
        variables: '$H$: hiệu suất tấm pin; $I$: cường độ bức xạ Mặt Trời ($\\text{W/m}^2$); $S$: diện tích bề mặt pin ($\\text{m}^2$)',
        unit: 'W',
      },
      {
        name: 'Công suất lí thuyết dòng gió qua cánh tuabin',
        latex: '\\mathcal{P}_{\\text{gió}} = \\frac{1}{2} \\rho S v^3',
        variables: '$\\rho$: khối lượng riêng không khí (kg/m³); $S$: diện tích quét cánh quạt (m²); $v$: tốc độ gió (m/s)',
        unit: 'W',
      },
    ],
    keyNotes: [
      'Công suất gió tỉ lệ với lập phương tốc độ gió ($v^3$) nên vị trí đặt tuabin có tốc độ gió ổn định rất quan trọng.',
    ],
  },
];
