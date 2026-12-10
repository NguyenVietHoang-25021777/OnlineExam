import type { KNTTLessonKnowledge } from './knttLessonKnowledgeTypes';

export const KNTT_G12_LESSON_KNOWLEDGE: readonly KNTTLessonKnowledge[] = [
  // =========================================================================
  // CHƯƠNG I: VẬT LÍ NHIỆT (BÀI 1 – BÀI 7)
  // =========================================================================
  {
    lessonId: 'kntt_g12_main_b01',
    coreConcepts: [
      'Theo mô hình động học phân tử: các chất được cấu tạo từ các hạt riêng biệt (phân tử, nguyên tử) luôn chuyển động nhiệt hỗn loạn không ngừng; nhiệt độ càng cao các phân tử chuyển động càng nhanh.',
      'Giữa các phân tử tồn tại đồng thời lực hút và lực đẩy; khoảng cách và mức độ tương tác phân tử quyết định 3 thể rắn, lỏng, khí.',
      'Trong các quá trình chuyển thể (nóng chảy, sôi) của chất kết tinh tinh khiết, nhiệt độ của chất không đổi dù vẫn tiếp tục thu nhiệt để phá vỡ liên kết phân tử.',
    ],
    importantFormulas: [],
    keyNotes: [
      'Chất rắn kết tinh có nhiệt độ nóng chảy xác định; chất rắn vô định hình (thủy tinh, nhựa) không có nhiệt độ nóng chảy xác định.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b02',
    coreConcepts: [
      'Nội năng $U$ của một vật bằng tổng động năng chuyển động nhiệt và thế năng tương tác của toàn bộ các phân tử cấu tạo nên vật; nội năng phụ thuộc nhiệt độ và thể tích.',
      'Có hai cách làm thay đổi nội năng: thực hiện công (chuyển hóa cơ năng thành nội năng) và truyền nhiệt (nhiệt truyền từ vật nóng sang vật lạnh).',
      'Định luật I của nhiệt động lực học: Độ biến thiên nội năng của hệ bằng tổng công và nhiệt lượng mà hệ nhận được.',
    ],
    importantFormulas: [
      {
        name: 'Định luật I của nhiệt động lực học',
        latex: '\\Delta U = A + Q',
        variables: '$\\Delta U$: độ biến thiên nội năng (J); $A$: công (J); $Q$: nhiệt lượng (J)',
        unit: 'J',
        note: 'Quy ước dấu: $Q > 0$ hệ nhận nhiệt, $Q < 0$ hệ truyền nhiệt; $A > 0$ hệ nhận công, $A < 0$ hệ thực hiện công.',
      },
      {
        name: 'Hiệu suất động cơ nhiệt lí tưởng',
        latex: 'H = \\frac{|A|}{Q_1} = \\frac{Q_1 - Q_2}{Q_1}',
        variables: '$Q_1$: nhiệt lượng nhận từ nguồn nóng; $Q_2$: nhiệt lượng tỏa cho nguồn lạnh',
      },
    ],
    keyNotes: [
      'Trong quá trình đẳng nhiệt của khí lí tưởng ($T = \\text{const}$): $\\Delta U = 0 \\implies Q = -A$.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b03',
    coreConcepts: [
      'Khi hai vật tiếp xúc nhau, năng lượng nhiệt tự truyền từ vật có nhiệt độ cao hơn sang vật có nhiệt độ thấp hơn cho đến khi đạt trạng thái cân bằng nhiệt.',
      'Thang nhiệt độ Celsius chọn $0^\\circ\\text{C}$ là điểm đóng băng và $100^\\circ\\text{C}$ là điểm sôi của nước tinh khiết ở áp suất chuẩn.',
      'Thang nhiệt độ Kelvin (thang nhiệt độ tuyệt đối trong SI) lấy $0\\text{ K}$ là độ không tuyệt đối ($-273{,}15^\\circ\\text{C}$), độ lớn mỗi độ chia bằng đúng $1^\\circ\\text{C}$.',
    ],
    importantFormulas: [
      {
        name: 'Chuyển đổi giữa thang Celsius và thang Kelvin',
        latex: 'T(\\text{K}) = t(^\\circ\\text{C}) + 273 \\qquad (\\text{chính xác: } +273{,}15)',
        variables: '$T$: nhiệt độ tuyệt đối (K); $t$: nhiệt độ Celsius ($^\\circ\\text{C}$)',
        unit: 'K',
      },
      {
        name: 'Độ biến thiên nhiệt độ',
        latex: '\\Delta T(\\text{K}) = \\Delta t(^\\circ\\text{C})',
        variables: 'Độ chênh lệch nhiệt độ có giá trị số bằng nhau trên cả hai thang đo',
      },
    ],
    keyNotes: [
      'Không có vật nào đạt được nhiệt độ nhỏ hơn $0\\text{ K}$ (độ không tuyệt đối).',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b04',
    coreConcepts: [
      'Nhiệt dung riêng $c$ của một chất là nhiệt lượng cần truyền cho $1\\text{ kg}$ chất đó để làm nhiệt độ của nó tăng thêm $1\\text{ K}$ (hoặc $1^\\circ\\text{C}$).',
      'Khi đo nhiệt dung riêng của nước bằng nhiệt lượng kế điện, năng lượng điện cung cấp $\\mathcal{P}t$ làm tăng nhiệt độ của nước và nhiệt lượng kế.',
    ],
    importantFormulas: [
      {
        name: 'Nhiệt lượng thu vào hoặc tỏa ra khi thay đổi nhiệt độ',
        latex: 'Q = m c \\Delta T',
        variables: '$m$: khối lượng (kg); $c$: nhiệt dung riêng ($\\text{J/(kg}\\cdot\\text{K)}$); $\\Delta T = T_2 - T_1$: độ biến thiên nhiệt độ (K)',
        unit: 'J',
      },
      {
        name: 'Xác định nhiệt dung riêng bằng thực nghiệm',
        latex: 'c = \\frac{Q}{m \\Delta T} = \\frac{\\mathcal{P} \\Delta t}{m \\Delta T}',
        variables: '$\\mathcal{P}$: công suất dây đun (W); $\\Delta t$: thời gian đun (s)',
        unit: 'J/(kg·K)',
      },
      {
        name: 'Phương trình cân bằng nhiệt',
        latex: 'Q_{\\text{tỏa}} = Q_{\\text{thu}}',
        variables: 'Tổng nhiệt lượng các vật nóng tỏa ra bằng tổng nhiệt lượng các vật lạnh thu vào trong hệ cô lập nhiệt',
      },
    ],
    keyNotes: [
      'Nước có nhiệt dung riêng rất lớn ($c \\approx 4180 - 4200\\text{ J/(kg}\\cdot\\text{K)}$) nên được dùng làm chất làm mát động cơ và điều hòa khí hậu.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b05',
    coreConcepts: [
      'Nhiệt nóng chảy riêng $\\lambda$ của một chất là nhiệt lượng cần cung cấp để làm nóng chảy hoàn toàn $1\\text{ kg}$ chất đó ở nhiệt độ nóng chảy.',
      'Trong suốt giai đoạn nước đá đang tan ở $0^\\circ\\text{C}$, nhiệt độ hỗn hợp nước – đá giữ không đổi dù vẫn tiếp tục nhận nhiệt.',
    ],
    importantFormulas: [
      {
        name: 'Nhiệt lượng cần thiết để làm nóng chảy hoàn toàn khối lượng $m$',
        latex: 'Q = \\lambda m',
        variables: '$\\lambda$: nhiệt nóng chảy riêng (J/kg); $m$: khối lượng chất nóng chảy (kg)',
        unit: 'J',
      },
      {
        name: 'Đo nhiệt nóng chảy riêng của nước đá bằng dây đun công suất $\\mathcal{P}$',
        latex: '\\lambda = \\frac{\\mathcal{P} (\\tau_M - \\tau_N)}{m}',
        variables: '$\\tau_M - \\tau_N$: thời gian nóng chảy hoàn toàn đọc trên đoạn nằm ngang của đồ thị $T - t$ (s)',
        unit: 'J/kg',
      },
    ],
    keyNotes: [
      'Với nước đá ở áp suất chuẩn: $\\lambda \\approx 3{,}34 \\cdot 10^5\\text{ J/kg}$.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b06',
    coreConcepts: [
      'Nhiệt hóa hơi riêng $L$ của một chất lỏng là nhiệt lượng cần cung cấp để làm hóa hơi hoàn toàn $1\\text{ kg}$ chất lỏng đó ở nhiệt độ sôi xác định.',
      'Sự bay hơi xảy ra ở mọi nhiệt độ trên mặt thoáng và làm lạnh chất lỏng còn lại; sự sôi xảy ra cả trong lòng lẫn trên mặt thoáng ở một nhiệt độ xác định phụ thuộc áp suất.',
    ],
    importantFormulas: [
      {
        name: 'Nhiệt lượng làm hóa hơi khối lượng $m$ ở nhiệt độ sôi',
        latex: 'Q = L m',
        variables: '$L$: nhiệt hóa hơi riêng (J/kg); $m$: khối lượng chất lỏng đã hóa hơi (kg)',
        unit: 'J',
      },
      {
        name: 'Đo nhiệt hóa hơi riêng của nước bằng cân điện tử và ấm đun',
        latex: 'L = \\frac{\\mathcal{P} \\Delta t}{\\Delta m}',
        variables: '$\\Delta m = m_1 - m_2$: khối lượng nước đã hóa hơi trong khoảng thời gian sôi $\\Delta t$ (kg)',
        unit: 'J/kg',
      },
    ],
    keyNotes: [
      'Với nước sôi ở $100^\\circ\\text{C}$, áp suất chuẩn: $L \\approx 2{,}26 \\cdot 10^6\\text{ J/kg}$ — lớn gấp nhiều lần nhiệt nóng chảy riêng.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b07',
    coreConcepts: [
      'Bài toán nhiệt nhiều giai đoạn (làm nóng $\\rightarrow$ nóng chảy $\\rightarrow$ đun sôi $\\rightarrow$ hóa hơi) được giải bằng cách cộng nhiệt lượng của từng giai đoạn tương ứng trên đồ thị $T - t$.',
      'Khi có hiệu suất đun $H$, nhiệt lượng có ích vật thu vào bằng $Q_{\\text{thu}} = H \\cdot Q_{\\text{cấp}} = H \\cdot \\mathcal{P} t$.',
    ],
    importantFormulas: [
      {
        name: 'Tổng nhiệt lượng chuyển nước đá ở $t_1 < 0^\\circ\\text{C}$ thành hơi ở $100^\\circ\\text{C}$',
        latex: 'Q = m c_{\\text{đá}}(0 - t_1) + \\lambda m + m c_{\\text{nước}}(100 - 0) + L m',
        variables: 'Cộng nối tiếp nhiệt lượng làm tăng nhiệt độ và nhiệt lượng chuyển thể',
        unit: 'J',
      },
    ],
  },

  // =========================================================================
  // CHƯƠNG II: KHÍ LÍ TƯỞNG (BÀI 8 – BÀI 13)
  // =========================================================================
  {
    lessonId: 'kntt_g12_main_b08',
    coreConcepts: [
      'Chất khí gồm các phân tử cách xa nhau, chuyển động hỗn loạn không ngừng và va chạm đàn hồi với nhau cũng như với thành bình (tạo nên áp suất chất khí).',
      'Khí lí tưởng là mô hình khí trong đó các phân tử được coi là chất điểm (bỏ qua thể tích riêng) và chỉ tương tác với nhau khi va chạm đàn hồi.',
      'Số mol khí $n$ liên hệ trực tiếp với khối lượng $m$, khối lượng mol $M$ và số phân tử $N$ thông qua hằng số Avogadro $N_A$.',
    ],
    importantFormulas: [
      {
        name: 'Số mol và số phân tử khí',
        latex: 'n = \\frac{m}{M} = \\frac{N}{N_A}',
        variables: '$m$: khối lượng khí (g); $M$: khối lượng mol (g/mol); $N_A = 6{,}02 \\cdot 10^{23}\\text{ mol}^{-1}$',
        unit: 'mol',
      },
    ],
    keyNotes: [
      'Ở điều kiện tiêu chuẩn ($T = 273\\text{ K}, p = 1\\text{ atm}$), $1\\text{ mol}$ khí lí tưởng chiếm thể tích $22{,}4\\text{ lít}$.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b09',
    coreConcepts: [
      'Quá trình đẳng nhiệt là quá trình biến đổi trạng thái của một lượng khí xác định khi nhiệt độ được giữ không đổi.',
      'Định luật Boyle: Ở nhiệt độ không đổi, áp suất của một khối lượng khí xác định tỉ lệ nghịch với thể tích của nó.',
      'Trong hệ tọa độ $(p, V)$, đường đẳng nhiệt là một nhánh đường hypebol; đường đẳng nhiệt nằm cao hơn ứng với nhiệt độ cao hơn.',
    ],
    importantFormulas: [
      {
        name: 'Định luật Boyle (Quá trình đẳng nhiệt)',
        latex: 'p V = \\text{const} \\iff p_1 V_1 = p_2 V_2',
        variables: '$p_1, p_2$: áp suất ở trạng thái 1 và 2 (cùng đơn vị: Pa, atm, mmHg...); $V_1, V_2$: thể tích (cùng đơn vị: m³, lít...)',
      },
    ],
    keyNotes: [
      'Khi vẽ đồ thị $p$ theo $1/V$, đường đẳng nhiệt trở thành đoạn thẳng có đường kéo dài đi qua gốc tọa độ.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b10',
    coreConcepts: [
      'Quá trình đẳng áp là quá trình biến đổi trạng thái của một lượng khí xác định khi áp suất được giữ không đổi.',
      'Định luật Charles: Ở áp suất không đổi, thể tích của một khối lượng khí xác định tỉ lệ thuận với nhiệt độ tuyệt đối (tính theo Kelvin).',
      'Trong hệ tọa độ $(V, T)$, đường đẳng áp là đường thẳng có đường kéo dài đi qua gốc tọa độ $T = 0\\text{ K}$.',
    ],
    importantFormulas: [
      {
        name: 'Định luật Charles (Quá trình đẳng áp)',
        latex: '\\frac{V}{T} = \\text{const} \\iff \\frac{V_1}{T_1} = \\frac{V_2}{T_2}',
        variables: '$V_1, V_2$: thể tích khí; $T_1, T_2$: nhiệt độ tuyệt đối (bắt buộc đổi sang Kelvin: $T = t + 273$)',
      },
    ],
    keyNotes: [
      'Trong hệ tọa độ $(V, T)$, đường đẳng áp có độ dốc càng nhỏ ứng với áp suất càng lớn.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b11',
    coreConcepts: [
      'Trạng thái của một lượng khí lí tưởng được xác định bởi ba thông số trạng thái: áp suất $p$, thể tích $V$ và nhiệt độ tuyệt đối $T$.',
      'Phương trình trạng thái khí lí tưởng tổng quát hóa cả định luật Boyle (đẳng nhiệt), định luật Charles (đẳng áp) và quá trình đẳng tích ($\\frac{p}{T} = \\text{const}$).',
      'Phương trình Clapeyron liên hệ trực tiếp $p, V, T$ với số mol khí $n$ và hằng số khí lí tưởng $R$.',
    ],
    importantFormulas: [
      {
        name: 'Phương trình trạng thái của một lượng khí xác định',
        latex: '\\frac{p V}{T} = \\text{const} \\iff \\frac{p_1 V_1}{T_1} = \\frac{p_2 V_2}{T_2}',
        variables: '$T_1, T_2$: nhiệt độ tuyệt đối (K)',
      },
      {
        name: 'Phương trình Clapeyron (Khí lí tưởng)',
        latex: 'p V = n R T = \\frac{m}{M} R T',
        variables: '$R = 8{,}31\\text{ J/(mol}\\cdot\\text{K)}$ (với $p$: Pa, $V$: m³) hoặc $R = 0{,}082\\text{ atm}\\cdot\\text{L/(mol}\\cdot\\text{K)}$',
      },
      {
        name: 'Hệ quả cho quá trình đẳng tích ($V = \\text{const}$)',
        latex: '\\frac{p_1}{T_1} = \\frac{p_2}{T_2}',
        variables: 'Áp suất tỉ lệ thuận với nhiệt độ tuyệt đối khi thể tích không đổi',
      },
    ],
    keyNotes: [
      'Sai lầm phổ biến nhất là quên đổi nhiệt độ từ $^\\circ\\text{C}$ sang $\\text{K}$ trước khi tính tỉ số.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b12',
    coreConcepts: [
      'Áp suất chất khí tỉ lệ thuận với mật độ phân tử $\\mu = N/V$ và động năng tịnh tiến trung bình của một phân tử khí.',
      'Nhiệt độ tuyệt đối $T$ là thước đo trực tiếp động năng tịnh tiến trung bình của các phân tử khí lí tưởng, không phụ thuộc bản chất phân tử khí.',
      'Nội năng của khí lí tưởng đơn nguyên tử bằng tổng động năng chuyển động nhiệt của các phân tử khí ($U = \\frac{3}{2}nRT$).',
    ],
    importantFormulas: [
      {
        name: 'Áp suất khí theo mô hình động học phân tử',
        latex: 'p = \\frac{1}{3} \\mu m \\overline{v^2} = \\frac{2}{3} \\mu \\overline{E_{\\text{đ}}}',
        variables: '$\\mu = N/V$: mật độ phân tử ($\\text{m}^{-3}$); $m$: khối lượng 1 phân tử (kg); $\\overline{v^2}$: trung bình bình phương tốc độ ($\\text{m}^2/\\text{s}^2$)',
        unit: 'Pa',
      },
      {
        name: 'Động năng tịnh tiến trung bình của phân tử khí',
        latex: '\\overline{E_{\\text{đ}}} = \\frac{3}{2} k T',
        variables: '$k = \\frac{R}{N_A} = 1{,}38 \\cdot 10^{-23}\\text{ J/K}$: hằng số Boltzmann; $T$: nhiệt độ tuyệt đối (K)',
        unit: 'J',
      },
      {
        name: 'Tốc độ căn quân phương của phân tử khí',
        latex: 'v_{\\text{rms}} = \\sqrt{\\overline{v^2}} = \\sqrt{\\frac{3 k T}{m}} = \\sqrt{\\frac{3 R T}{M_{\\text{kg/mol}}}}',
        variables: '$M_{\\text{kg/mol}}$: khối lượng mol đổi sang kg/mol',
        unit: 'm/s',
      },
    ],
    keyNotes: [
      'Ở cùng một nhiệt độ, mọi khí lí tưởng có cùng động năng tịnh tiến trung bình nhưng phân tử nhẹ hơn (như $\\text{H}_2$) chuyển động nhanh hơn.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b13',
    coreConcepts: [
      'Khi giải bài toán đồ thị khí lí tưởng $(p,V), (V,T), (p,T)$: nhận diện từng đẳng quá trình, xác định tọa độ trạng thái đầu–cuối và chuyển đổi đúng hệ trục tọa độ.',
      'Với bài toán bơm khí, thoát khí hoặc ống thủy ngân (cột khí giam), xác định đúng lượng khí không đổi hoặc viết trực tiếp phương trình Clapeyron $pV = nRT$.',
    ],
    importantFormulas: [
      {
        name: 'Liên hệ khối lượng riêng khí lí tưởng theo $p$ và $T$',
        latex: '\\rho = \\frac{p M_{\\text{kg/mol}}}{R T} \\implies \\frac{p_1}{\\rho_1 T_1} = \\frac{p_2}{\\rho_2 T_2}',
        variables: '$\\rho$: khối lượng riêng chất khí (kg/m³)',
        unit: 'kg/m³',
      },
    ],
  },

  // =========================================================================
  // CHƯƠNG III: TỪ TRƯỜNG (BÀI 14 – BÀI 20)
  // =========================================================================
  {
    lessonId: 'kntt_g12_main_b14',
    coreConcepts: [
      'Từ trường là trường lực sinh ra xung quanh nam châm hoặc dòng điện (điện tích chuyển động), có tính chất cơ bản là tác dụng lực từ lên nam châm hoặc dòng điện khác đặt trong nó.',
      'Đường sức từ là các đường cong kín (bên ngoài nam châm đi ra từ cực Bắc N và đi vào cực Nam S), không cắt nhau; chiều đường sức tuân theo quy tắc nắm tay phải.',
      'Từ trường đều có các đường sức từ là những đường thẳng song song, cùng chiều và cách đều nhau.',
    ],
    importantFormulas: [],
    keyNotes: [
      'Quy tắc nắm tay phải cho dòng điện thẳng: ngón cái chỉ chiều dòng điện $I$, bốn ngón khum lại chỉ chiều đường sức từ.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b15',
    coreConcepts: [
      'Lực từ tác dụng lên đoạn dây dẫn mang dòng điện $I$ đặt trong từ trường đều $\\vec{B}$ có điểm đặt tại trung điểm đoạn dây, phương vuông góc mặt phẳng chứa đoạn dây và $\\vec{B}$, chiều xác định bằng quy tắc bàn tay trái.',
      'Cảm ứng từ $\\vec{B}$ đặc trưng cho từ trường về phương diện tác dụng lực, có đơn vị là Tesla (T).',
      'Khi đo cảm ứng từ bằng cân dòng điện, lực từ làm thay đổi số chỉ cân $\\Delta m$, từ đó tính được $B = \\frac{\\Delta m \\cdot g}{I L \\sin\\theta}$.',
    ],
    importantFormulas: [
      {
        name: 'Độ lớn lực từ tác dụng lên đoạn dây dẫn có dòng điện',
        latex: 'F = B I L \\sin\\theta',
        variables: '$B$: cảm ứng từ (T); $I$: cường độ dòng điện (A); $L$: chiều dài đoạn dây trong từ trường (m); $\\theta$: góc giữa chiều dòng điện và $\\vec{B}$',
        unit: 'N',
      },
      {
        name: 'Định nghĩa độ lớn cảm ứng từ',
        latex: 'B = \\frac{F}{I L \\sin\\theta}',
        variables: '$1\\text{ T} = 1\\text{ N/(A}\\cdot\\text{m)}$',
        unit: 'T (Tesla)',
      },
    ],
    keyNotes: [
      'Quy tắc bàn tay trái: đặt bàn tay trái hứng các đường sức từ xuyên vào lòng bàn tay, chiều từ cổ tay đến ngón giữa chỉ chiều dòng điện $I$, ngón cái choãi $90^\\circ$ chỉ chiều lực từ $\\vec{F}$.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b16',
    coreConcepts: [
      'Từ thông $\\Phi$ đặc trưng cho số lượng đường sức từ xuyên qua một diện tích $S$ giới hạn bởi mạch kín.',
      'Hiện tượng cảm ứng điện từ xảy ra mỗi khi từ thông qua mạch kín biến thiên, làm xuất hiện suất điện động cảm ứng và dòng điện cảm ứng trong mạch.',
      'Định luật Lenz: Dòng điện cảm ứng xuất hiện trong mạch kín có chiều sao cho từ trường cảm ứng do nó sinh ra chống lại sự biến thiên của từ thông ban đầu qua mạch.',
      'Định luật Faraday: Độ lớn suất điện động cảm ứng tỉ lệ thuận với tốc độ biến thiên từ thông qua mạch kín.',
    ],
    importantFormulas: [
      {
        name: 'Từ thông qua khung dây $N$ vòng diện tích $S$',
        latex: '\\Phi = N B S \\cos\\alpha',
        variables: '$N$: số vòng dây; $B$: cảm ứng từ (T); $S$: diện tích 1 vòng dây (m²); $\\alpha$: góc giữa pháp tuyến $\\vec{n}$ của khung dây và $\\vec{B}$',
        unit: 'Wb (Vêbe; 1 Wb = 1 T·m²)',
      },
      {
        name: 'Định luật Faraday về cảm ứng điện từ',
        latex: 'e_c = -\\frac{\\Delta \\Phi}{\\Delta t}, \\qquad |e_c| = \\left|\\frac{\\Delta \\Phi}{\\Delta t}\\right|',
        variables: '$\\Delta \\Phi$: độ biến thiên từ thông (Wb); $\\Delta t$: khoảng thời gian biến thiên (s)',
        unit: 'V',
      },
    ],
    keyNotes: [
      'Chú ý góc $\\alpha$ là góc giữa $\\vec{B}$ và vectơ pháp tuyến $\\vec{n}$ (nếu đề cho góc hợp với mặt phẳng khung là $\\beta$ thì $\\alpha = 90^\\circ - \\beta$).',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b17',
    coreConcepts: [
      'Máy phát điện xoay chiều hoạt động dựa trên hiện tượng cảm ứng điện từ khi khung dây quay đều trong từ trường (hoặc nam châm quay trước cuộn dây cố định).',
      'Dòng điện xoay chiều có cường độ biến thiên điều hòa theo thời gian; các giá trị hiệu dụng ($I, U, E$) được định nghĩa dựa trên tác dụng nhiệt tương đương với dòng điện không đổi.',
      'Cần tuân thủ nghiêm ngặt quy tắc an toàn điện: nối đất vỏ kim loại, dùng cầu chì/aptomat, tránh tiếp xúc trực tiếp dây pha $220\\text{ V}$.',
    ],
    importantFormulas: [
      {
        name: 'Suất điện động xoay chiều sinh ra trong khung dây quay đều',
        latex: 'e = E_0 \\cos(\\omega t + \\varphi_0), \\qquad E_0 = \\omega N B S',
        variables: '$E_0$: suất điện động cực đại (V); $\\omega = 2\\pi f$: tốc độ góc quay (rad/s)',
        unit: 'V',
      },
      {
        name: 'Giá trị hiệu dụng và giá trị cực đại',
        latex: 'I = \\frac{I_0}{\\sqrt{2}}, \\qquad U = \\frac{U_0}{\\sqrt{2}}, \\qquad E = \\frac{E_0}{\\sqrt{2}}',
        variables: 'Mạng điện dân dụng Việt Nam: $U = 220\\text{ V}$ ($U_0 \\approx 311\\text{ V}$), $f = 50\\text{ Hz}$',
      },
      {
        name: 'Tần số máy phát điện xoay chiều $p$ cặp cực',
        latex: 'f = n \\cdot p',
        variables: '$n$: tốc độ quay của rôto (vòng/giây); $p$: số cặp cực từ',
        unit: 'Hz',
      },
    ],
    keyNotes: [
      'Số chỉ của ampe kế và vôn kế xoay chiều là các giá trị hiệu dụng $I$ và $U$, không phải giá trị cực đại.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b18',
    coreConcepts: [
      'Hiện tượng cảm ứng điện từ được ứng dụng rộng rãi trong máy biến áp, đàn guitar điện, bếp từ, sạc không dây, phanh điện từ và truyền tải điện năng đi xa.',
      'Máy biến áp làm thay đổi điện áp xoay chiều (không làm đổi tần số) dựa trên hiện tượng cảm ứng điện từ giữa cuộn sơ cấp và cuộn thứ cấp trên lõi thép chung.',
      'Trong đàn guitar điện, dây đàn bằng kim loại dao động làm biến thiên từ thông qua cuộn cảm ứng tạo tín hiệu điện đưa ra loa khuếch đại.',
    ],
    importantFormulas: [
      {
        name: 'Công thức máy biến áp lí tưởng',
        latex: '\\frac{U_1}{U_2} = \\frac{N_1}{N_2} = \\frac{I_2}{I_1}',
        variables: '$U_1, N_1, I_1$: điện áp, số vòng, dòng điện cuộn sơ cấp; $U_2, N_2, I_2$: cuộn thứ cấp',
      },
      {
        name: 'Công suất hao phí trên đường dây truyền tải điện',
        latex: '\\Delta \\mathcal{P} = R \\frac{\\mathcal{P}^2}{U^2}',
        variables: '$R$: điện trở đường dây ($\\Omega$); $\\mathcal{P}$: công suất truyền đi (W); $U$: điện áp đầu đường dây (V)',
        unit: 'W',
      },
    ],
    keyNotes: [
      'Tăng điện áp truyền tải lên $k$ lần giúp giảm công suất hao phí tỏa nhiệt trên đường dây đi $k^2$ lần.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b19',
    coreConcepts: [
      'Theo thuyết điện từ Maxwell: từ trường biến thiên sinh ra điện trường xoáy và điện trường biến thiên sinh ra từ trường biến thiên; hai trường này gắn bó mật thiết tạo thành điện từ trường thống nhất.',
      'Sóng điện từ là sự lan truyền của điện từ trường trong không gian; tại mỗi điểm, ba vectơ $\\vec{E}, \\vec{B}$ và vectơ truyền sóng $\\vec{v}$ luôn đôi một vuông góc tạo thành tam diện thuận.',
      'Trong sóng điện từ, cường độ điện trường $\\vec{E}$ và cảm ứng từ $\\vec{B}$ luôn dao động cùng pha nhau.',
    ],
    importantFormulas: [
      {
        name: 'Quan hệ cùng pha và bước sóng điện từ',
        latex: '\\frac{E}{E_0} = \\frac{B}{B_0}, \\qquad \\lambda = \\frac{c}{f} = c T',
        variables: '$c \\approx 3 \\cdot 10^8\\text{ m/s}$: tốc độ lan truyền sóng điện từ trong chân không',
      },
    ],
    keyNotes: [
      'Quy tắc đinh ốc / bàn tay phải cho tam diện thuận $(\\vec{E}, \\vec{B}, \\vec{v})$: quay từ $\\vec{E}$ sang $\\vec{B}$ theo góc $90^\\circ$ thì chiều tiến của đinh ốc là chiều truyền sóng $\\vec{v}$.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b20',
    coreConcepts: [
      'Tổng hợp các dạng bài toán từ trường trọng tâm: tính lực từ lên thanh dẫn cân bằng hoặc trượt trên ray, tính từ thông và suất điện động cảm ứng khi $B, S, \\alpha$ thay đổi, và viết biểu thức dòng điện xoay chiều.',
      'Khi đoạn dây dẫn chuyển động cắt các đường sức từ vuông góc với tốc độ $v$, suất điện động cảm ứng xuất hiện giữa hai đầu thanh có độ lớn $|e_c| = B L v \\sin\\theta$.',
    ],
    importantFormulas: [
      {
        name: 'Suất điện động cảm ứng trên thanh dẫn chuyển động trong từ trường đều',
        latex: '|e_c| = B L v \\sin\\theta',
        variables: '$L$: chiều dài thanh dẫn (m); $v$: tốc độ thanh (m/s); $\\theta$: góc giữa $\\vec{v}$ và $\\vec{B}$ (với thanh vuông góc cả $\\vec{v}$ và $\\vec{B}$)',
        unit: 'V',
      },
      {
        name: 'Dòng điện cảm ứng trung bình trong mạch kín điện trở $R$',
        latex: 'I_c = \\frac{|e_c|}{R} = \\frac{|\\Delta \\Phi|}{R \\Delta t}',
        variables: '$R$: tổng điện trở của mạch kín ($\\Omega$)',
        unit: 'A',
      },
    ],
  },

  // =========================================================================
  // CHƯƠNG IV: VẬT LÍ HẠT NHÂN (BÀI 21 – BÀI 25)
  // =========================================================================
  {
    lessonId: 'kntt_g12_main_b21',
    coreConcepts: [
      'Thí nghiệm tán xạ hạt $\\alpha$ của Rutherford chứng minh nguyên tử có cấu trúc rỗng với hạt nhân mang điện tích dương tập trung gần như toàn bộ khối lượng ở tâm.',
      'Hạt nhân $^A_Z\\text{X}$ cấu tạo từ các nucleon gồm $Z$ proton (điện tích $+e$) và $N = A - Z$ neutron (không mang điện); $A$ gọi là số khối.',
      'Đồng vị là các hạt nhân có cùng số proton $Z$ (cùng vị trí trong bảng tuần hoàn) nhưng khác số neutron $N$ (khác số khối $A$).',
    ],
    importantFormulas: [
      {
        name: 'Bán kính gần đúng của hạt nhân',
        latex: 'R \\approx 1{,}2 \\cdot 10^{-15} \\cdot A^{1/3}\\text{ (m)}',
        variables: '$A$: số khối (tổng số nucleon trong hạt nhân)',
        unit: 'm (hoặc fm; $1\\text{ fm} = 10^{-15}\\text{ m}$)',
      },
      {
        name: 'Đơn vị khối lượng nguyên tử (amu) & tương đương năng lượng',
        latex: '1\\text{ amu} \\approx 1{,}66054 \\cdot 10^{-27}\\text{ kg} \\approx 931{,}5\\text{ MeV}/c^2',
        variables: 'Hệ thức Einstein: $E = m c^2$',
      },
    ],
    keyNotes: [
      'Khối lượng riêng của mọi hạt nhân đều xấp xỉ như nhau (rất lớn, cỡ $2{,}3 \\cdot 10^{17}\\text{ kg/m}^3$) vì $V \\propto R^3 \\propto A$.',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b22',
    coreConcepts: [
      'Lực hạt nhân (tương tác mạnh) giữ các nucleon liên kết chặt trong hạt nhân; lực này không phụ thuộc điện tích và chỉ tác dụng trong bán kính rất ngắn cỡ $10^{-15}\\text{ m}$.',
      'Khối lượng hạt nhân luôn nhỏ hơn tổng khối lượng các nucleon riêng lẻ cấu tạo nên nó một lượng gọi là độ hụt khối $\\Delta m$.',
      'Năng lượng liên kết riêng $E_{\\text{lkr}} = E_{\\text{lk}}/A$ đặc trưng cho mức độ bền vững của hạt nhân (các hạt nhân có $50 \\le A \\le 70$ như sắt bền vững nhất).',
      'Phản ứng phân hạch (hạt nhân nặng vỡ thành hai hạt nhân trung bình) và phản ứng tổng hợp hạt nhân / nhiệt hạch (hai hạt nhân nhẹ hợp thành hạt nhân nặng hơn) đều tỏa năng lượng cực lớn.',
    ],
    importantFormulas: [
      {
        name: 'Độ hụt khối & năng lượng liên kết',
        latex: '\\Delta m = [Z m_p + (A - Z) m_n] - m_X, \\qquad E_{\\text{lk}} = \\Delta m \\cdot c^2',
        variables: '$m_p, m_n, m_X$: khối lượng proton, neutron và hạt nhân X',
        unit: 'MeV (hoặc J)',
      },
      {
        name: 'Năng lượng liên kết riêng',
        latex: 'E_{\\text{lkr}} = \\frac{E_{\\text{lk}}}{A}',
        variables: '$E_{\\text{lkr}}$ càng lớn thì hạt nhân càng bền vững',
        unit: 'MeV/nucleon',
      },
      {
        name: 'Định luật bảo toàn trong phản ứng hạt nhân & năng lượng phản ứng',
        latex: 'A_1 + A_2 = A_3 + A_4, \\quad Z_1 + Z_2 = Z_3 + Z_4, \\quad \\Delta E = (m_{\\text{trước}} - m_{\\text{sau}}) c^2',
        variables: '$\\Delta E > 0$: phản ứng tỏa năng lượng; $\\Delta E < 0$: phản ứng thu năng lượng',
        unit: 'MeV',
      },
    ],
    keyNotes: [
      'Trong phản ứng hạt nhân luôn bảo toàn: số nucleon ($A$), điện tích ($Z$), năng lượng toàn phần và động lượng (KHÔNG bảo toàn khối lượng nghỉ).',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b23',
    coreConcepts: [
      'Phóng xạ là quá trình phân rã tự phát của một hạt nhân không bền vững, phát ra các tia phóng xạ ($\\alpha, \\beta^-, \\beta^+, \\gamma$) và biến đổi thành hạt nhân khác; quá trình này không phụ thuộc điều kiện bên ngoài (nhiệt độ, áp suất).',
      'Tia $\\alpha$ ($^4_2\\text{He}$) ion hóa mạnh nhất nhưng đâm xuyên kém nhất; tia $\\beta$ ($e^-, e^+$) đâm xuyên trung bình; tia $\\gamma$ (sóng điện từ năng lượng cao) đâm xuyên mạnh nhất và không bị lệch trong điện từ trường.',
      'Chu kì bán rã $T$ là khoảng thời gian để một nửa số hạt nhân phóng xạ ban đầu bị phân rã.',
    ],
    importantFormulas: [
      {
        name: 'Định luật phóng xạ (số hạt nhân & khối lượng còn lại)',
        latex: 'N_t = N_0 \\cdot 2^{-t/T} = N_0 e^{-\\lambda t}, \\qquad m_t = m_0 \\cdot 2^{-t/T}',
        variables: '$N_0, m_0$: số hạt và khối lượng ban đầu; $T$: chu kì bán rã (s); $\\lambda$: hằng số phóng xạ ($\\text{s}^{-1}$)',
      },
      {
        name: 'Hằng số phóng xạ & số hạt đã phân rã',
        latex: '\\lambda = \\frac{\\ln 2}{T}, \\qquad \\Delta N = N_0 - N_t = N_0 (1 - 2^{-t/T})',
        variables: '$\\ln 2 \\approx 0{,}693$',
        unit: '$\\text{s}^{-1}$',
      },
      {
        name: 'Độ phóng xạ $H$',
        latex: 'H_t = \\lambda N_t = H_0 \\cdot 2^{-t/T} = H_0 e^{-\\lambda t}',
        variables: '$H$: số phân rã xảy ra trong 1 giây',
        unit: 'Bq (Becquerel; 1 Ci = $3{,}7 \\cdot 10^{10}$ Bq)',
      },
    ],
    keyNotes: [
      'Ba nguyên tắc an toàn phóng xạ cốt lõi: giảm thời gian tiếp xúc, tăng khoảng cách tới nguồn và dùng vật liệu che chắn phù hợp (chì, bê tông).',
    ],
  },
  {
    lessonId: 'kntt_g12_main_b24',
    coreConcepts: [
      'Nhà máy điện hạt nhân dùng phản ứng phân hạch dây chuyền có điều khiển (nhờ thanh điều khiển hấp thụ neutron và chất làm chậm neutron) để sinh nhiệt chạy tuabin phát điện.',
      'Ứng dụng công nghệ hạt nhân rộng rãi trong y học hạt nhân (chụp PET/CT, xạ trị ung thư), nông nghiệp (tạo giống đột biến, chiếu xạ bảo quản thực phẩm), công nghiệp (kiểm tra khuyết tật mối hàn) và khảo cổ học (định tuổi bằng $^{14}\\text{C}$).',
    ],
    importantFormulas: [
      {
        name: 'Công suất nhiệt và công suất điện nhà máy hạt nhân',
        latex: '\\mathcal{P}_{\\text{điện}} = H \\cdot \\frac{N_{\\text{phân hạch}} \\cdot \\Delta E}{t}',
        variables: '$H$: hiệu suất chuyển hóa nhiệt thành điện; $\\Delta E$: năng lượng tỏa ra của mỗi phản ứng phân hạch (J)',
        unit: 'W',
      },
    ],
  },
  {
    lessonId: 'kntt_g12_main_b25',
    coreConcepts: [
      'Hệ thống hóa các phương pháp giải bài toán hạt nhân: cân bằng phương trình phản ứng hạt nhân theo bảo toàn số khối $A$ và điện tích $Z$, tính năng lượng tỏa/thu theo độ hụt khối hoặc năng lượng liên kết.',
      'Vận dụng định luật phóng xạ để tính lượng chất còn lại, độ phóng xạ, tỉ số hạt nhân con – hạt nhân mẹ và xác định tuổi mẫu cổ vật, khoáng vật.',
    ],
    importantFormulas: [
      {
        name: 'Năng lượng phản ứng theo năng lượng liên kết',
        latex: '\\Delta E = \\sum E_{\\text{lk sau}} - \\sum E_{\\text{lk trước}}',
        variables: 'Hạt nhân sản phẩm bền vững hơn hạt nhân ban đầu thì phản ứng tỏa năng lượng ($\\Delta E > 0$)',
        unit: 'MeV',
      },
      {
        name: 'Tỉ số số hạt nhân con tạo thành và hạt nhân mẹ còn lại',
        latex: '\\frac{N_{\\text{con}}}{N_{\\text{mẹ}}} = 2^{t/T} - 1',
        variables: 'Thường dùng trong bài toán xác định tuổi đá, mẫu khoáng vật hoặc cổ vật',
      },
    ],
  },

  // =========================================================================
  // CHUYÊN ĐỀ HỌC TẬP VẬT LÍ 12 (BÀI 1 – BÀI 12)
  // =========================================================================
  {
    lessonId: 'kntt_g12_spec_b01',
    coreConcepts: [
      'Dòng điện xoay chiều có cường độ và điện áp biến thiên điều hòa theo thời gian với cùng tần số góc $\\omega$.',
      'Với đoạn mạch chỉ chứa điện trở thuần $R$: $u$ và $i$ cùng pha; với cuộn cảm thuần $L$: $u_L$ sớm pha $\\frac{\\pi}{2}$ so với $i$; với tụ điện $C$: $u_C$ trễ pha $\\frac{\\pi}{2}$ so với $i$.',
    ],
    importantFormulas: [
      {
        name: 'Cảm kháng và dung kháng',
        latex: 'Z_L = \\omega L = 2\\pi f L, \\qquad Z_C = \\frac{1}{\\omega C} = \\frac{1}{2\\pi f C}',
        variables: '$L$: độ tự cảm (H); $C$: điện dung (F); $\\omega$: tần số góc (rad/s)',
        unit: '$\\Omega$',
      },
      {
        name: 'Định luật Ohm cho từng phần tử thuần',
        latex: 'I = \\frac{U_R}{R} = \\frac{U_L}{Z_L} = \\frac{U_C}{Z_C}',
        variables: '$U_R, U_L, U_C$: điện áp hiệu dụng hai đầu mỗi phần tử (V)',
        unit: 'A',
      },
    ],
  },
  {
    lessonId: 'kntt_g12_spec_b02',
    coreConcepts: [
      'Trong mạch điện xoay chiều $R, L, C$ mắc nối tiếp, các điện áp tức thời cộng đại số còn điện áp hiệu dụng cộng theo phương pháp giản đồ vectơ Fresnel.',
      'Hiện tượng cộng hưởng điện xảy ra khi $Z_L = Z_C$: tổng trở cực tiểu $Z_{\\min} = R$, cường độ dòng điện đạt cực đại, $u$ cùng pha với $i$ và hệ số công suất $\\cos\\varphi = 1$.',
    ],
    importantFormulas: [
      {
        name: 'Tổng trở & điện áp hiệu dụng mạch RLC nối tiếp',
        latex: 'Z = \\sqrt{R^2 + (Z_L - Z_C)^2}, \\qquad U = \\sqrt{U_R^2 + (U_L - U_C)^2}',
        variables: '$Z$: tổng trở toàn mạch ($\\Omega$); $I = U / Z$',
        unit: '$\\Omega$ và V',
      },
      {
        name: 'Độ lệch pha giữa $u$ và $i$ & công suất tiêu thụ',
        latex: '\\tan\\varphi = \\frac{Z_L - Z_C}{R}, \\qquad \\mathcal{P} = U I \\cos\\varphi = R I^2, \\qquad \\cos\\varphi = \\frac{R}{Z}',
        variables: '$\\cos\\varphi$: hệ số công suất của đoạn mạch',
        unit: 'W',
      },
      {
        name: 'Điều kiện cộng hưởng điện',
        latex: 'Z_L = Z_C \\iff \\omega = \\frac{1}{\\sqrt{LC}} \\iff f = \\frac{1}{2\\pi\\sqrt{LC}}',
        variables: 'Khi cộng hưởng: $\\varphi = 0$, $I_{\\max} = U/R$, $\\mathcal{P}_{\\max} = U^2/R$',
      },
    ],
  },
  {
    lessonId: 'kntt_g12_spec_b03',
    coreConcepts: [
      'Máy biến áp gồm hai cuộn dây có số vòng khác nhau quấn trên lõi thép kĩ thuật ghép từ các lá thép mỏng cách điện nhằm giảm hao phí dòng điện Foucault.',
      'Tỉ số điện áp hiệu dụng hai đầu cuộn sơ cấp và thứ cấp (khi không tải hoặc máy biến áp lí tưởng) bằng tỉ số số vòng dây của hai cuộn.',
    ],
    importantFormulas: [
      {
        name: 'Hệ thức máy biến áp & hiệu suất thực tế',
        latex: '\\frac{U_1}{U_2} = \\frac{N_1}{N_2}, \\qquad H = \\frac{\\mathcal{P}_2}{\\mathcal{P}_1} = \\frac{U_2 I_2 \\cos\\varphi_2}{U_1 I_1 \\cos\\varphi_1}',
        variables: '$N_2 > N_1$: máy tăng áp; $N_2 < N_1$: máy hạ áp',
      },
    ],
  },
  {
    lessonId: 'kntt_g12_spec_b04',
    coreConcepts: [
      'Chỉnh lưu là quá trình biến đổi dòng điện xoay chiều (AC) thành dòng điện một chiều (DC) nhờ tính dẫn điện một chiều của diode bán dẫn.',
      'Mạch chỉnh lưu nửa chu kì dùng 1 diode chỉ cho qua một bán kì; mạch chỉnh lưu cả chu kì (cầu 4 diode) tận dụng cả hai bán kì giúp gợn sóng nhỏ hơn.',
      'Mắc thêm tụ điện lọc song song với tải giúp làm phẳng điện áp một chiều đầu ra.',
    ],
    importantFormulas: [
      {
        name: 'Tần số gợn sóng đầu ra sau chỉnh lưu',
        latex: 'f_{\\text{nửa chu kì}} = f, \\qquad f_{\\text{cầu toàn sóng}} = 2 f',
        variables: '$f$: tần số dòng điện xoay chiều đầu vào (Hz)',
        unit: 'Hz',
      },
    ],
  },
  {
    lessonId: 'kntt_g12_spec_b05',
    coreConcepts: [
      'Tia X (tia Röntgen) là sóng điện từ có bước sóng rất ngắn ($10^{-11}\\text{ m} - 10^{-8}\\text{ m}$), phát ra khi chùm electron năng lượng cao đập vào đối catôt kim loại nặng trong ống tia X.',
      'Tia X có khả năng đâm xuyên mạnh, làm đen kính ảnh, làm phát quang một số chất, ion hóa không khí và có tác dụng sinh lí mạnh.',
    ],
    importantFormulas: [
      {
        name: 'Tần số cực đại và bước sóng ngắn nhất của tia X',
        latex: 'h f_{\\max} = \\frac{h c}{\\lambda_{\\min}} = e U_{AK}',
        variables: '$h = 6{,}626 \\cdot 10^{-34}\\text{ J}\\cdot\\text{s}$: hằng số Planck; $U_{AK}$: hiệu điện thế tăng tốc giữa anôt và catôt (V)',
        unit: 'Hz và m',
      },
    ],
  },
  {
    lessonId: 'kntt_g12_spec_b06',
    coreConcepts: [
      'Chụp X-quang dựa trên sự suy giảm cường độ tia X khác nhau khi đi qua các mô cơ thể (xương có nguyên tử số và mật độ lớn hấp thụ tia X mạnh hơn mô mềm).',
      'Chụp cắt lớp vi tính (CT) quay nguồn phát tia X và hệ cảm biến quanh cơ thể ở nhiều góc độ rồi dùng máy tính tái tạo hình ảnh 2D lát cắt và 3D sắc nét.',
    ],
    importantFormulas: [
      {
        name: 'Định luật suy giảm cường độ chùm tia X qua vật chất',
        latex: 'I = I_0 e^{-\\mu x}',
        variables: '$I_0, I$: cường độ chùm tia X tới và truyền qua; $\\mu$: hệ số suy giảm tuyến tính ($\\text{m}^{-1}$); $x$: bề dày lớp vật chất (m)',
      },
    ],
  },
  {
    lessonId: 'kntt_g12_spec_b07',
    coreConcepts: [
      'Siêu âm là sóng cơ học có tần số trên $20\\text{ kHz}$ (trong y học thường dùng từ $1\\text{ MHz}$ đến $20\\text{ MHz}$), được phát và thu nhờ hiệu ứng áp điện của tinh thể.',
      'Chẩn đoán hình ảnh siêu âm dựa trên sự phản xạ sóng siêu âm tại mặt phân cách giữa các mô có âm trở $Z$ khác nhau và đo thời gian truyền – phản xạ để dựng ảnh.',
      'Gel siêu âm bôi trên da nhằm loại bỏ lớp không khí, tránh phản xạ gần như toàn bộ sóng siêu âm ngay tại bề mặt da.',
    ],
    importantFormulas: [
      {
        name: 'Âm trở của môi trường & độ sâu mặt phản xạ',
        latex: 'Z = \\rho v, \\qquad d = \\frac{v \\cdot \\Delta t}{2}',
        variables: '$\\rho$: khối lượng riêng mô (kg/m³); $v$: tốc độ siêu âm trong mô (m/s); $\\Delta t$: thời gian từ lúc phát đến lúc thu xung phản xạ (s)',
        unit: '$\\text{kg/(m}^2\\cdot\\text{s)}$ và m',
      },
      {
        name: 'Hệ số phản xạ cường độ tại mặt phân cách vuông góc',
        latex: 'R_I = \\left(\\frac{Z_2 - Z_1}{Z_2 + Z_1}\\right)^2',
        variables: '$Z_1, Z_2$: âm trở hai môi trường tiếp giáp',
      },
    ],
  },
  {
    lessonId: 'kntt_g12_spec_b08',
    coreConcepts: [
      'Chụp cộng hưởng từ (MRI) sử dụng từ trường mạnh (thường $1{,}5\\text{ T} - 3\\text{ T}$) và xung sóng vô tuyến (RF) kích thích các hạt nhân hydrogen ($^1\\text{H}$) dồi dào trong mô mềm và nước của cơ thể.',
      'Khi ngừng xung RF, các proton trở về trạng thái ban đầu và phát ra tín hiệu vô tuyến đặc trưng theo thời gian hồi phục của từng loại mô, giúp máy tính dựng ảnh chi tiết.',
      'MRI không sử dụng bức xạ ion hóa như tia X nên an toàn cao cho chụp não, tủy sống, cơ khớp và mạch máu (nhưng chống chỉ định với dị vật kim loại từ tính không tương thích).',
    ],
    importantFormulas: [
      {
        name: 'Tần số cộng hưởng Larmor của proton trong từ trường $B_0$',
        latex: 'f_L = \\gamma B_0',
        variables: '$\\gamma \\approx 42{,}58\\text{ MHz/T}$ (tỉ số từ hồi chuyển của proton $^1\\text{H}$); $B_0$: cảm ứng từ tĩnh (T)',
        unit: 'MHz',
      },
    ],
  },
  {
    lessonId: 'kntt_g12_spec_b09',
    coreConcepts: [
      'Hiện tượng quang điện ngoài là hiện tượng ánh sáng thích hợp làm bật các electron ra khỏi bề mặt kim loại.',
      'Thuyết lượng tử ánh sáng (Planck – Einstein): Ánh sáng gồm các hạt gọi là photon; mỗi photon ứng với ánh sáng đơn sắc tần số $f$ mang năng lượng xác định $\\varepsilon = hf$.',
      'Điều kiện xảy ra quang điện: bước sóng ánh sáng kích thích phải nhỏ hơn hoặc bằng giới hạn quang điện $\\lambda_0$ của kim loại.',
    ],
    importantFormulas: [
      {
        name: 'Năng lượng photon & giới hạn quang điện',
        latex: '\\varepsilon = h f = \\frac{h c}{\\lambda}, \\qquad \\lambda_0 = \\frac{h c}{A}',
        variables: '$h = 6{,}626 \\cdot 10^{-34}\\text{ J}\\cdot\\text{s}$; $c = 3 \\cdot 10^8\\text{ m/s}$; $A$: công thoát electron của kim loại (J)',
        unit: 'J (hoặc eV) và m',
      },
      {
        name: 'Phương trình Einstein về hiện tượng quang điện',
        latex: '\\frac{h c}{\\lambda} = A + \\frac{1}{2} m_e v_{0\\max}^2 = A + e U_h',
        variables: '$v_{0\\max}$: tốc độ ban đầu cực đại của quang electron (m/s); $U_h$: hiệu điện thế hãm (V)',
      },
    ],
    keyNotes: [
      'Điều kiện xảy ra quang điện: $\\lambda \\le \\lambda_0 \\iff f \\ge f_0 \\iff \\varepsilon \\ge A$.',
    ],
  },
  {
    lessonId: 'kntt_g12_spec_b10',
    coreConcepts: [
      'Ánh sáng có lưỡng tính sóng – hạt: thể hiện tính sóng rõ qua giao thoa, nhiễu xạ và thể hiện tính hạt rõ qua hiệu ứng quang điện, tán xạ Compton.',
      'Giả thuyết de Broglie mở rộng lưỡng tính sóng – hạt cho mọi hạt vi mô có động lượng $p$ (như electron, neutron), được kiểm chứng bằng thí nghiệm nhiễu xạ chùm electron qua tinh thể.',
    ],
    importantFormulas: [
      {
        name: 'Bước sóng de Broglie của hạt chuyển động',
        latex: '\\lambda = \\frac{h}{p} = \\frac{h}{m v}',
        variables: '$h$: hằng số Planck; $p = mv$: động lượng của hạt (kg·m/s)',
        unit: 'm',
      },
    ],
    keyNotes: [
      'Kính hiển vi điện tử tận dụng bước sóng de Broglie rất ngắn của chùm electron để đạt độ phân giải vượt xa kính hiển vi quang học.',
    ],
  },
  {
    lessonId: 'kntt_g12_spec_b11',
    coreConcepts: [
      'Nguyên tử chỉ tồn tại ở các trạng thái dừng có năng lượng gián đoạn xác định $E_n$.',
      'Khi nguyên tử chuyển từ mức năng lượng cao $E_m$ xuống mức thấp $E_n$, nó phát ra một photon có năng lượng đúng bằng hiệu $E_m - E_n$ (tạo quang phổ vạch phát xạ).',
      'Ngược lại, nguyên tử chỉ hấp thụ photon có năng lượng đúng bằng hiệu hai mức năng lượng (tạo quang phổ vạch hấp thụ); mỗi nguyên tố hóa học có quang phổ vạch đặc trưng riêng.',
    ],
    importantFormulas: [
      {
        name: 'Điều kiện tần số bức xạ / hấp thụ của nguyên tử',
        latex: '\\varepsilon = h f_{mn} = \\frac{h c}{\\lambda_{mn}} = E_m - E_n \\qquad (E_m > E_n)',
        variables: '$E_m, E_n$: năng lượng hai trạng thái dừng của nguyên tử (J hoặc eV)',
      },
      {
        name: 'Các mức năng lượng nguyên tử Hydrogen',
        latex: 'E_n = -\\frac{13{,}6}{n^2}\\text{ (eV)} \\qquad (n = 1, 2, 3, \\dots)',
        variables: '$n = 1$: trạng thái cơ bản ($-13{,}6\\text{ eV}$); $n \\ge 2$: các trạng thái kích thích',
        unit: 'eV',
      },
    ],
  },
  {
    lessonId: 'kntt_g12_spec_b12',
    coreConcepts: [
      'Trong tinh thể chất rắn, các mức năng lượng rời rạc của nguyên tử tách thành các vùng năng lượng gần như liên tục: vùng hóa trị, vùng dẫn và vùng cấm (độ rộng $E_g$) nằm giữa chúng.',
      'Kim loại có vùng hóa trị và vùng dẫn chồng lấn hoặc vùng dẫn còn trống nên dẫn điện tốt; chất cách điện có vùng cấm rất rộng ($E_g > 3\\text{ eV}$); chất bán dẫn có vùng cấm hẹp ($E_g \\approx 0{,}5 - 2\\text{ eV}$).',
      'Điện trở của chất bán dẫn giảm mạnh khi nhiệt độ tăng hoặc khi chiếu ánh sáng có năng lượng photon $hf \\ge E_g$ (hiện tượng quang dẫn).',
    ],
    importantFormulas: [
      {
        name: 'Điều kiện xảy ra hiện tượng quang dẫn trong bán dẫn',
        latex: '\\varepsilon = \\frac{h c}{\\lambda} \\ge E_g \\implies \\lambda \\le \\frac{h c}{E_g}',
        variables: '$E_g$: độ rộng vùng cấm (năng lượng kích hoạt) của chất bán dẫn (J hoặc eV)',
      },
    ],
    keyNotes: [
      'Mô hình vùng năng lượng giải thích nguyên lí hoạt động của quang điện trở, pin mặt trời, diode và transistor.',
    ],
  },
];
