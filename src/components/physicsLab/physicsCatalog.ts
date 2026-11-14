/**
 * SmartExam — Virtual Physics Laboratory Catalog
 * Defines the 7 subject categories and 20 interactive physics experiments.
 */

export type PhysicsSubjectId =
  | 'mechanics'
  | 'waves'
  | 'electric_fields'
  | 'electric_circuits'
  | 'thermal_physics'
  | 'ideal_gases'
  | 'magnetism';

export type PhysicsExperimentId =
  | 'exp_1_linear_motion'
  | 'exp_2_inclined_plane'
  | 'exp_3_horizontal_projectile'
  | 'exp_4_oblique_projectile'
  | 'exp_5_newton_laws'
  | 'exp_6_wave_interference'
  | 'exp_7_standing_waves'
  | 'exp_8_coulomb_two_charges'
  | 'exp_9_multiple_charges'
  | 'exp_10_dc_circuit_lab'
  | 'exp_11_thermal_equilibrium'
  | 'exp_12_thermal_expansion'
  | 'exp_13_phase_changes'
  | 'exp_14_kinetic_gas_model'
  | 'exp_15_boyle_law'
  | 'exp_16_charles_law'
  | 'exp_17_ideal_gas_equation'
  | 'exp_18_bar_magnet'
  | 'exp_19_straight_wire_field'
  | 'exp_20_loop_solenoid_field';

export interface FormulaSpec {
  label: string;
  formula: string;
  meaning: string;
}

export interface PhysicsExperimentMeta {
  id: PhysicsExperimentId;
  number: number;
  subjectId: PhysicsSubjectId;
  titleVi: string;
  titleEn: string;
  shortDescription: string;
  keyFormulas: FormulaSpec[];
  theorySummary: string[];
  assumptions: string[];
  tags: string[];
}

export interface PhysicsSubjectCategory {
  id: PhysicsSubjectId;
  order: number;
  titleVi: string;
  titleEn: string;
  description: string;
  accentColor: string;
  badgeText: string;
  experimentCount: number;
}

export const PHYSICS_SUBJECT_CATEGORIES: PhysicsSubjectCategory[] = [
  {
    id: 'mechanics',
    order: 1,
    titleVi: 'Cơ học',
    titleEn: 'Mechanics',
    description:
      'Khảo sát động học chất điểm (thẳng đều, biến đổi đều, ném ngang, ném xiên) và động lực học Newton trên mặt phẳng ngang & mặt phẳng nghiêng.',
    accentColor: '#0284C7',
    badgeText: '5 thí nghiệm',
    experimentCount: 5,
  },
  {
    id: 'waves',
    order: 2,
    titleVi: 'Sóng cơ',
    titleEn: 'Waves',
    description:
      'Mô phỏng giao thoa sóng mặt nước từ hai nguồn kết hợp và sóng dừng trên dây đàn hồi với các bậc họa âm.',
    accentColor: '#0D9488',
    badgeText: '2 thí nghiệm',
    experimentCount: 2,
  },
  {
    id: 'electric_fields',
    order: 3,
    titleVi: 'Điện trường',
    titleEn: 'Electric Fields',
    description:
      'Tương tác tĩnh điện theo định luật Coulomb, đường sức điện trường và nguyên lý chồng chất điện trường của hệ nhiều điện tích điểm.',
    accentColor: '#4F46E5',
    badgeText: '2 thí nghiệm',
    experimentCount: 2,
  },
  {
    id: 'electric_circuits',
    order: 4,
    titleVi: 'Mạch điện',
    titleEn: 'Electric Circuits',
    description:
      'Phòng thí nghiệm mạch điện một chiều (DC) tương tác: ghép nối tiếp, song song, hỗn hợp với nguồn điện, bóng đèn, điện trở, khóa K, ampe kế và vôn kế.',
    accentColor: '#D97706',
    badgeText: '1 phòng lab mạch DC',
    experimentCount: 1,
  },
  {
    id: 'thermal_physics',
    order: 5,
    titleVi: 'Vật lý nhiệt',
    titleEn: 'Thermal Physics',
    description:
      'Truyền nhiệt và phương trình cân bằng nhiệt, sự nở dài vì nhiệt của vật rắn và quá trình chuyển thể rắn - lỏng - khí.',
    accentColor: '#E11D48',
    badgeText: '3 thí nghiệm',
    experimentCount: 3,
  },
  {
    id: 'ideal_gases',
    order: 6,
    titleVi: 'Khí lý tưởng',
    titleEn: 'Ideal Gases',
    description:
      'Mô hình động học phân tử chất khí, định luật Boyle (đẳng nhiệt), định luật Charles (đẳng áp) và phương trình trạng thái khí lý tưởng PV = nRT.',
    accentColor: '#059669',
    badgeText: '4 thí nghiệm',
    experimentCount: 4,
  },
  {
    id: 'magnetism',
    order: 7,
    titleVi: 'Từ trường',
    titleEn: 'Magnetism',
    description:
      'Từ trường của nam châm thẳng với kim nam châm thử, từ trường của dòng điện chạy trong dây dẫn thẳng dài, vòng dây tròn và ống dây hình trụ.',
    accentColor: '#7C3AED',
    badgeText: '3 thí nghiệm',
    experimentCount: 3,
  },
];

export const PHYSICS_EXPERIMENTS: PhysicsExperimentMeta[] = [
  // =========================================================================
  // 1. MECHANICS (5 Experiments)
  // =========================================================================
  {
    id: 'exp_1_linear_motion',
    number: 1,
    subjectId: 'mechanics',
    titleVi: 'Chuyển động thẳng đều và biến đổi đều',
    titleEn: 'Uniform and Uniformly Accelerated Motion',
    shortDescription:
      'Khảo sát tọa độ x(t), vận tốc v(t) và gia tốc a(t) của vật chuyển động trên quỹ đạo thẳng cùng hệ thống 3 đồ thị động học thời gian thực.',
    keyFormulas: [
      {
        label: 'Phương trình tọa độ',
        formula: 'x(t) = x₀ + v₀t + ½at²',
        meaning: 'Tọa độ của vật tại thời điểm t (m)',
      },
      {
        label: 'Phương trình vận tốc',
        formula: 'v(t) = v₀ + at',
        meaning: 'Vận tốc tức thời tại thời điểm t (m/s)',
      },
      {
        label: 'Hệ thức độc lập thời gian',
        formula: 'v² - v₀² = 2a(x - x₀)',
        meaning: 'Liên hệ giữa vận tốc, gia tốc và độ dịch chuyển',
      },
    ],
    theorySummary: [
      'Khi a = 0: Vật chuyển động thẳng đều với vận tốc không đổi v = v₀, đồ thị x-t là đường thẳng xiên góc.',
      'Khi a · v > 0: Vật chuyển động thẳng nhanh dần đều, độ lớn vận tốc tăng tuyến tính theo thời gian.',
      'Khi a · v < 0: Vật chuyển động thẳng chậm dần đều, đồ thị x-t có dạng parabol.',
    ],
    assumptions: ['Vật được coi là chất điểm chuyển động dọc theo trục tọa độ Ox một chiều.'],
    tags: ['Động học', 'Đồ thị x-t, v-t, a-t', 'Vật lý 10'],
  },
  {
    id: 'exp_2_inclined_plane',
    number: 2,
    subjectId: 'mechanics',
    titleVi: 'Chuyển động trên mặt phẳng nghiêng',
    titleEn: 'Inclined Plane Dynamics',
    shortDescription:
      'Phân tích trọng lực thành P_∥ và P_⊥, khảo sát điều kiện trượt, lực ma sát nghỉ cực đại, ma sát trượt và gia tốc trên mặt phẳng nghiêng.',
    keyFormulas: [
      {
        label: 'Thành phần trọng lực',
        formula: 'P_∥ = mg·sinθ ,  P_⊥ = mg·cosθ',
        meaning: 'Phân tích trọng lực dọc theo và vuông góc mặt nghiêng',
      },
      {
        label: 'Phản lực & Ma sát trượt',
        formula: 'N = mg·cosθ ,  F_ms = μ·mg·cosθ',
        meaning: 'Phản lực pháp tuyến và lực ma sát khi vật trượt',
      },
      {
        label: 'Gia tốc trượt',
        formula: 'a = g(sinθ - μ_k·cosθ)',
        meaning: 'Gia tốc của vật khi tanθ > μ_s',
      },
    ],
    theorySummary: [
      'Vật đứng yên trên mặt phẳng nghiêng khi thành phần kéo xuống P_∥ ≤ F_ms_nghỉ_max = μ_s · mg cosθ (tức tanθ ≤ μ_s).',
      'Khi góc nghiêng vượt góc giới hạn (tanθ > μ_s), vật bắt đầu trượt xuống với gia tốc a = g(sinθ - μ_k cosθ).',
    ],
    assumptions: ['Mặt phẳng nghiêng cố định, bỏ qua sức cản không khí.'],
    tags: ['Động lực học', 'Phân tích lực', 'Ma sát'],
  },
  {
    id: 'exp_3_horizontal_projectile',
    number: 3,
    subjectId: 'mechanics',
    titleVi: 'Chuyển động ném ngang',
    titleEn: 'Horizontal Projectile Motion',
    shortDescription:
      'Khảo sát quỹ đạo parabol của vật bị ném ngang từ độ cao h với vận tốc đầu v₀, phân tích hai chuyển động thành phần độc lập Ox và Oy.',
    keyFormulas: [
      {
        label: 'Phương trình chuyển động',
        formula: 'x = v₀t ,  y = h - ½gt²',
        meaning: 'Tọa độ ngang và độ cao của vật theo thời gian t',
      },
      {
        label: 'Thời gian rơi & Tầm bay xa',
        formula: 'T = √(2h/g) ,  L = v₀√(2h/g)',
        meaning: 'Thời gian chạm đất chỉ phụ thuộc độ cao h',
      },
      {
        label: 'Vận tốc tức thời',
        formula: 'v = √(v₀² + (gt)²)',
        meaning: 'Tổng hợp vectơ vận tốc theo hai phương vuông góc',
      },
    ],
    theorySummary: [
      'Theo phương ngang Ox: Vật không chịu lực tác dụng nên chuyển động thẳng đều với v_x = v₀.',
      'Theo phương thẳng đứng Oy: Vật rơi tự do dưới tác dụng của trọng lực với v_y = gt.',
      'Thời gian chạm đất T = √(2h/g) hoàn toàn độc lập với vận tốc ném ngang v₀.',
    ],
    assumptions: ['Bỏ qua sức cản không khí, gia tốc rơi tự do g không đổi.'],
    tags: ['Ném ngang', 'Quỹ đạo Parabol', 'Vật lý 10'],
  },
  {
    id: 'exp_4_oblique_projectile',
    number: 4,
    subjectId: 'mechanics',
    titleVi: 'Chuyển động ném xiên',
    titleEn: 'Oblique Projectile Motion',
    shortDescription:
      'Mô phỏng chuyển động ném xiên với góc bắn α và độ cao ban đầu h₀, tự động xác định độ cao cực đại H_max, tầm xa L và so sánh nhiều góc bắn.',
    keyFormulas: [
      {
        label: 'Vận tốc ban đầu thành phần',
        formula: 'v₀ₓ = v₀·cosα ,  v₀ᵧ = v₀·sinα',
        meaning: 'Chiếu vectơ vận tốc đầu lên trục Ox và Oy',
      },
      {
        label: 'Độ cao cực đại',
        formula: 'H_max = h₀ + (v₀²·sin²α) / (2g)',
        meaning: 'Đạt được tại thời điểm t_đỉnh = v₀·sinα / g (v_y = 0)',
      },
      {
        label: 'Tầm bay xa (khi h₀ = 0)',
        formula: 'L = (v₀²·sin2α) / g',
        meaning: 'Đạt cực đại khi góc bắn α = 45° (với h₀ = 0)',
      },
    ],
    theorySummary: [
      'Khi ném từ mặt đất (h₀ = 0), hai góc bắn phụ nhau (α và 90° - α) cho cùng một tầm bay xa L.',
      'Góc bắn α = 45° cho tầm bay xa lớn nhất L_max = v₀²/g khi ném từ mặt đất.',
    ],
    assumptions: ['Bỏ qua lực cản môi trường, trọng trường đều.'],
    tags: ['Ném xiên', 'So sánh góc bắn', 'Động học 2 chiều'],
  },
  {
    id: 'exp_5_newton_laws',
    number: 5,
    subjectId: 'mechanics',
    titleVi: 'Các định luật Newton và Động lực học',
    titleEn: "Newton's Laws and Dynamics",
    shortDescription:
      'Trực quan hóa cả 3 Định luật Newton: Quán tính (ĐL I), mối liên hệ a = F_hl/m với lực kéo xiên góc và ma sát (ĐL II), và cặp lực - phản lực (ĐL III).',
    keyFormulas: [
      {
        label: 'Định luật II Newton',
        formula: 'a⃗ = F⃗_hl / m',
        meaning: 'Gia tốc cùng hướng với hợp lực và tỉ lệ nghịch với khối lượng',
      },
      {
        label: 'Phản lực khi lực kéo xiên góc θ',
        formula: 'N = mg - F·sinθ',
        meaning: 'Lực nâng F·sinθ làm giảm áp lực lên mặt sàn',
      },
      {
        label: 'Định luật III Newton',
        formula: 'F⃗_AB = -F⃗_BA',
        meaning: 'Lực và phản lực cùng độ lớn, ngược chiều, đặt vào hai vật khác nhau',
      },
    ],
    theorySummary: [
      'Định luật I: Nếu không chịu lực nào tác dụng hoặc hợp lực bằng 0, vật đang đứng yên sẽ tiếp tục đứng yên, đang chuyển động sẽ chuyển động thẳng đều.',
      'Định luật II: Hợp lực theo phương ngang F_hl = F·cosθ - F_ms gây ra gia tốc a = F_hl / m.',
      'Định luật III: Trong mọi trường hợp, khi vật A tác dụng lên vật B một lực F⃗_AB thì vật B cũng tác dụng lại vật A phản lực F⃗_BA = -F⃗_AB.',
    ],
    assumptions: ['Chuyển động tịnh tiến trên mặt phẳng ngang.'],
    tags: ['Ba định luật Newton', 'Hợp lực', 'Lực & Phản lực'],
  },

  // =========================================================================
  // 2. WAVES (2 Experiments)
  // =========================================================================
  {
    id: 'exp_6_wave_interference',
    number: 6,
    subjectId: 'waves',
    titleVi: 'Giao thoa sóng cơ hai nguồn kết hợp',
    titleEn: 'Two-Source Wave Interference',
    shortDescription:
      'Mô phỏng vân giao thoa cực đại và cực tiểu từ hai nguồn kết hợp S₁, S₂ cùng pha; di chuyển đầu dò M để đo hiệu đường đi Δd, độ lệch pha Δφ và biên độ tổng hợp.',
    keyFormulas: [
      {
        label: 'Bước sóng & Hiệu đường đi',
        formula: 'λ = v / f ,  Δd = d₂ - d₁',
        meaning: 'Hiệu khoảng cách từ điểm M tới hai nguồn sóng S₁, S₂',
      },
      {
        label: 'Biên độ dao động tổng hợp tại M',
        formula: 'A_M = 2A·|cos(π·Δd / λ)|',
        meaning: 'Phụ thuộc vào hiệu đường đi Δd so với bước sóng λ',
      },
      {
        label: 'Điều kiện Cực đại & Cực tiểu',
        formula: 'Δd = kλ (CĐ) ,  Δd = (k + ½)λ (CT)',
        meaning: 'Các họ đường hypebol cực đại và cực tiểu giao thoa',
      },
    ],
    theorySummary: [
      'Hai nguồn kết hợp cùng pha tạo ra hệ vân giao thoa gồm đường trung trực là cực đại bậc 0 (Δd = 0) và các đường hypebol đối xứng.',
      'Tại các điểm có hiệu đường đi bằng số nguyên lần bước sóng (Δd = kλ), hai sóng tăng cường lẫn nhau (A_max = 2A).',
      'Tại các điểm có hiệu đường đi bằng số bán nguyên lần bước sóng (Δd = (k + 0.5)λ), hai sóng triệt tiêu nhau (A_min = 0).',
    ],
    assumptions: ['Hai nguồn S₁, S₂ dao động cùng tần số, cùng biên độ A và cùng pha ban đầu, môi trường không hấp thụ năng lượng sóng.'],
    tags: ['Giao thoa sóng', 'Cực đại - Cực tiểu', 'Vật lý 11'],
  },
  {
    id: 'exp_7_standing_waves',
    number: 7,
    subjectId: 'waves',
    titleVi: 'Sóng dừng trên dây hai đầu cố định',
    titleEn: 'Standing Waves on a Vibrating String',
    shortDescription:
      'Khảo sát sự hình thành nút sóng và bụng sóng trên dây đàn hồi hai đầu cố định khi thay đổi chiều dài dây L, lực căng T, mật độ khối lượng μ và bậc họa âm n.',
    keyFormulas: [
      {
        label: 'Tốc độ truyền sóng trên dây',
        formula: 'v = √(T / μ)',
        meaning: 'Phụ thuộc lực căng dây T (N) và khối lượng trên một đơn vị dài μ (kg/m)',
      },
      {
        label: 'Điều kiện sóng dừng 2 đầu cố định',
        formula: 'L = n · (λ / 2)  ⇒  λ_n = 2L / n',
        meaning: 'Chiều dài dây bằng số nguyên lần nửa bước sóng (n = 1, 2, 3...)',
      },
      {
        label: 'Tần số họa âm bậc n',
        formula: 'f_n = n · v / (2L) = n · f₁',
        meaning: 'Tần số cơ bản f₁ (n = 1) và các họa âm bậc cao',
      },
    ],
    theorySummary: [
      'Sóng dừng là sự giao thoa của sóng tới và sóng phản xạ truyền cùng phương, tạo thành các nút (đứng yên) và các bụng (dao động với biên độ cực đại).',
      'Với dây hai đầu cố định ở họa âm bậc n: Có n bó sóng (n bụng sóng) và (n + 1) nút sóng tính cả hai đầu dây.',
    ],
    assumptions: ['Hai đầu dây cố định tuyệt đối, biên độ dao động nhỏ.'],
    tags: ['Sóng dừng', 'Nút sóng & Bụng sóng', 'Họa âm'],
  },

  // =========================================================================
  // 3. ELECTRIC FIELDS (2 Experiments)
  // =========================================================================
  {
    id: 'exp_8_coulomb_two_charges',
    number: 8,
    subjectId: 'electric_fields',
    titleVi: 'Tương tác giữa hai điện tích điểm (Định luật Coulomb)',
    titleEn: 'Interaction Between Two Point Charges',
    shortDescription:
      'Kéo thả và điều chỉnh độ lớn, dấu của hai điện tích điểm q₁, q₂ và khoảng cách r để quan sát vectơ lực hút/đẩy Coulomb và hệ đường sức điện trường.',
    keyFormulas: [
      {
        label: 'Định luật Coulomb',
        formula: 'F = k · |q₁q₂| / (ε · r²)',
        meaning: 'k = 9×10⁹ N·m²/C², r là khoảng cách giữa hai điện tích (m)',
      },
      {
        label: 'Cường độ điện trường của điện tích điểm',
        formula: 'E = k · |Q| / (ε · r²)',
        meaning: 'Hướng ra xa Q nếu Q > 0 và hướng vào gần Q nếu Q < 0',
      },
    ],
    theorySummary: [
      'Hai điện tích cùng dấu (q₁·q₂ > 0) đẩy nhau; hai điện tích trái dấu (q₁·q₂ < 0) hút nhau với lực tỉ lệ nghịch với bình phương khoảng cách r².',
      'Đường sức điện xuất phát từ điện tích dương (hoặc ở vô cực) và kết thúc ở điện tích âm (hoặc ở vô cực).',
    ],
    assumptions: ['Các điện tích có kích thước rất nhỏ so với khoảng cách r, đặt trong chân không (ε = 1) hoặc điện môi đồng tính.'],
    tags: ['Định luật Coulomb', 'Lực tĩnh điện', 'Vật lý 11'],
  },
  {
    id: 'exp_9_multiple_charges',
    number: 9,
    subjectId: 'electric_fields',
    titleVi: 'Điện trường tổng hợp của hệ nhiều điện tích điểm',
    titleEn: 'Electric Field of Multiple Point Charges',
    shortDescription:
      'Thêm, xóa, kéo thả nhiều điện tích điểm trên mặt phẳng Oxy; di chuyển điện tích thử q_test để khảo sát nguyên lý chồng chất điện trường E⃗ = ∑E⃗ᵢ và điện thế V.',
    keyFormulas: [
      {
        label: 'Nguyên lý chồng chất điện trường',
        formula: 'E⃗(r⃗) = ∑ E⃗ᵢ = ∑ k·qᵢ / rᵢ³ · r⃗ᵢ',
        meaning: 'Vectơ cường độ điện trường tổng hợp bằng tổng vectơ các điện trường thành phần',
      },
      {
        label: 'Lực điện tác dụng lên điện tích thử',
        formula: 'F⃗ = q_test · E⃗',
        meaning: 'Cùng chiều E⃗ nếu q_test > 0, ngược chiều E⃗ nếu q_test < 0',
      },
      {
        label: 'Điện thế tổng hợp',
        formula: 'V = ∑ (k · qᵢ / rᵢ)',
        meaning: 'Đại lượng vô hướng đặc trưng cho điện trường về mặt năng lượng (V)',
      },
    ],
    theorySummary: [
      'Tại mỗi điểm trong không gian, các điện trường thành phần do từng điện tích điểm gây ra tồn tại độc lập và tổng hợp theo quy tắc hình bình hành.',
      'Mật độ đường sức điện và độ dài mũi tên vectơ phản ánh độ lớn cường độ điện trường tại từng vùng không gian.',
    ],
    assumptions: ['Hệ điện tích đứng yên trong chân không (tĩnh điện học).'],
    tags: ['Chồng chất điện trường', 'Điện tích thử', 'Đường sức điện'],
  },

  // =========================================================================
  // 4. ELECTRIC CIRCUITS (1 Comprehensive Lab)
  // =========================================================================
  {
    id: 'exp_10_dc_circuit_lab',
    number: 10,
    subjectId: 'electric_circuits',
    titleVi: 'Phòng thí nghiệm Mạch điện một chiều (DC Circuit Lab)',
    titleEn: 'Interactive DC Circuit Laboratory',
    shortDescription:
      'Xây dựng và khảo sát mạch điện DC nối tiếp, song song và hỗn hợp với nguồn điện, bóng đèn, điện trở, công tắc, ampe kế và vôn kế; độ sáng bóng đèn thay đổi thực tế theo công suất tiêu thụ P = UI.',
    keyFormulas: [
      {
        label: 'Định luật Ohm toàn mạch & đoạn mạch',
        formula: 'I = E / (R_tđ + r) ,  U_AB = I · R_tđ',
        meaning: 'Cường độ dòng điện mạch chính và hiệu điện thế hai đầu mạch ngoài',
      },
      {
        label: 'Điện trở tương đương',
        formula: 'Nối tiếp: R = ∑Rᵢ  |  Song song: 1/R = ∑(1/Rᵢ)',
        meaning: 'Quy tắc tính điện trở tương đương của đoạn mạch',
      },
      {
        label: 'Công suất điện tiêu thụ',
        formula: 'P = U · I = I² · R = U² / R',
        meaning: 'Quyết định trực tiếp độ sáng của bóng đèn dây tóc (W)',
      },
    ],
    theorySummary: [
      'Đoạn mạch mắc nối tiếp: Cường độ dòng điện chạy qua mọi linh kiện đều bằng nhau (I = I₁ = I₂), hiệu điện thế tổng bằng tổng các hiệu điện thế thành phần (U = U₁ + U₂).',
      'Đoạn mạch mắc song song: Hiệu điện thế hai đầu các nhánh bằng nhau (U = U₁ = U₂), cường độ dòng điện mạch chính bằng tổng dòng các nhánh (I = I₁ + I₂).',
      'Khi khóa K mở, mạch hở (I = 0 A), bóng đèn tắt và vôn kế mắc hai cực nguồn chỉ suất điện động E của nguồn.',
    ],
    assumptions: [
      'Bộ giải hỗ trợ 3 cấu hình chuẩn SGK: Mạch nối tiếp (R₁ nt R₂...), Mạch song song (R₁ // R₂...) và Mạch hỗn hợp R₁ nt (R₂ // R₃...).',
      'Ampe kế lý tưởng (R_A ≈ 0), Vôn kế lý tưởng (R_V → ∞), dây nối có điện trở không đáng kể.',
    ],
    tags: ['Định luật Ohm', 'Mạch nối tiếp & song song', 'Ampe kế & Vôn kế'],
  },

  // =========================================================================
  // 5. THERMAL PHYSICS (3 Experiments)
  // =========================================================================
  {
    id: 'exp_11_thermal_equilibrium',
    number: 11,
    subjectId: 'thermal_physics',
    titleVi: 'Truyền nhiệt và Cân bằng nhiệt',
    titleEn: 'Heat Transfer and Thermal Equilibrium',
    shortDescription:
      'Cho hai vật có khối lượng m₁, m₂, nhiệt dung riêng c₁, c₂ và nhiệt độ ban đầu T₁, T₂ tiếp xúc nhiệt; quan sát dòng nhiệt truyền từ vật nóng sang vật lạnh và đồ thị hội tụ về nhiệt độ cân bằng T_cb.',
    keyFormulas: [
      {
        label: 'Nhiệt lượng thu vào / tỏa ra',
        formula: 'Q = m · c · |ΔT|',
        meaning: 'Nhiệt lượng tỉ lệ với khối lượng, nhiệt dung riêng và độ biến thiên nhiệt độ',
      },
      {
        label: 'Phương trình cân bằng nhiệt',
        formula: 'Q_tỏa = Q_thu  ⇒  T_cb = (m₁c₁T₁ + m₂c₂T₂) / (m₁c₁ + m₂c₂)',
        meaning: 'Nhiệt độ cân bằng cuối cùng của hệ cô lập nhiệt',
      },
    ],
    theorySummary: [
      'Nhiệt năng tự truyền từ vật có nhiệt độ cao hơn sang vật có nhiệt độ thấp hơn cho đến khi hai vật đạt cùng nhiệt độ cân bằng T_cb.',
      'Trong hệ cô lập không thất thoát nhiệt ra môi trường ngoài, tổng nhiệt lượng do vật nóng tỏa ra bằng tổng nhiệt lượng do vật lạnh thu vào.',
    ],
    assumptions: ['Hệ bình nhiệt lượng kế cô lập nhiệt với môi trường xung quanh, không có sự chuyển thể trong khoảng nhiệt độ khảo sát.'],
    tags: ['Cân bằng nhiệt', 'Nhiệt lượng Q = mcΔT', 'Vật lý 12'],
  },
  {
    id: 'exp_12_thermal_expansion',
    number: 12,
    subjectId: 'thermal_physics',
    titleVi: 'Sự nở vì nhiệt của vật rắn',
    titleEn: 'Thermal Expansion of Solids',
    shortDescription:
      'Khảo sát độ nở dài ΔL của thanh rắn khi nung nóng theo chiều dài ban đầu L₀, độ tăng nhiệt độ ΔT và hệ số nở dài α; so sánh trực quan giữa Nhôm, Đồng, Thép, Thủy tinh và hợp kim Invar.',
    keyFormulas: [
      {
        label: 'Độ nở dài vì nhiệt',
        formula: 'ΔL = L - L₀ = α · L₀ · ΔT',
        meaning: 'α là hệ số nở dài (K⁻¹), phụ thuộc vào bản chất vật liệu',
      },
      {
        label: 'Chiều dài ở nhiệt độ T',
        formula: 'L = L₀ · (1 + α · ΔT)',
        meaning: 'Chiều dài thanh rắn tăng tuyến tính theo độ tăng nhiệt độ ΔT',
      },
    ],
    theorySummary: [
      'Khi nhiệt độ tăng, dao động nhiệt của các nguyên tử quanh vị trí cân bằng mạnh lên làm khoảng cách trung bình giữa chúng tăng, dẫn tới sự nở vì nhiệt.',
      'Các kim loại khác nhau có hệ số nở dài α khác nhau (Nhôm α ≈ 23×10⁻⁶ K⁻¹ nở nhiều hơn Thép α ≈ 12×10⁻⁶ K⁻¹ và Invar α ≈ 1.2×10⁻⁶ K⁻¹).',
    ],
    assumptions: ['Sự nở dài là đồng đều và đẳng hướng trong giới hạn đàn hồi nhiệt của vật rắn.'],
    tags: ['Sự nở dài', 'So sánh vật liệu', 'Vật lý nhiệt'],
  },
  {
    id: 'exp_13_phase_changes',
    number: 13,
    subjectId: 'thermal_physics',
    titleVi: 'Sự chuyển thể của các chất (Rắn - Lỏng - Khí)',
    titleEn: 'Changes of State & Latent Heat',
    shortDescription:
      'Mô phỏng cấu trúc hạt vi mô và đồ thị nhiệt độ - thời gian T(t) khi đun nóng hoặc làm lạnh nhiều chất khác nhau (Nước H₂O, Rượu Êtylic C₂H₅OH, Chì Pb, Nitơ N₂) qua các bậc thang chuyển thể T_nc và T_s.',
    keyFormulas: [
      {
        label: 'Nhiệt lượng nóng chảy / đông đặc ở T_nc',
        formula: 'Q_nc = m · λ',
        meaning: 'λ là nhiệt nóng chảy riêng phụ thuộc bản chất của chất (J/kg)',
      },
      {
        label: 'Nhiệt lượng hóa hơi / ngưng tụ ở T_s',
        formula: 'Q_hh = m · L',
        meaning: 'L là nhiệt hóa hơi riêng ở nhiệt độ sôi T_s (J/kg)',
      },
    ],
    theorySummary: [
      'Mỗi chất kết tinh có nhiệt độ nóng chảy T_nc và nhiệt độ sôi T_s đặc trưng riêng (ở 1 atm: Nước 0°C & 100°C; Rượu êtylic -114°C & 78°C; Chì 327.5°C & 1749°C; Nitơ -210°C & -196°C).',
      'Trong suốt quá trình chuyển thể (nóng chảy/đông đặc tại T_nc hoặc sôi/ngưng tụ tại T_s), nhiệt độ của chất giữ không đổi (đoạn nằm ngang trên đồ thị T-t).',
    ],
    assumptions: [
      'Áp suất ngoài giữ không đổi ở 1 atm tiêu chuẩn; mỗi chất sử dụng bộ thông số vật lý riêng (T_nc, T_s, c_rắn, c_lỏng, c_khí, λ, L), công suất trao đổi nhiệt P đều.',
    ],
    tags: ['Sự chuyển thể', 'Nhiệt nóng chảy & Hóa hơi', 'Mô hình hạt vi mô'],
  },

  // =========================================================================
  // 6. IDEAL GASES (4 Experiments)
  // =========================================================================
  {
    id: 'exp_14_kinetic_gas_model',
    number: 14,
    subjectId: 'ideal_gases',
    titleVi: 'Mô hình động học phân tử chất khí',
    titleEn: 'Molecular Model of an Ideal Gas',
    shortDescription:
      'Quan sát chuyển động hỗn loạn không ngừng và va chạm đàn hồi của các phân tử khí lên thành bình; liên hệ giữa nhiệt độ tuyệt đối T với động năng trung bình E_đ và tốc độ căn quân phương v_rms.',
    keyFormulas: [
      {
        label: 'Động năng tịnh tiến trung bình phân tử',
        formula: 'Ē_đ = (3/2) · k_B · T',
        meaning: 'Tỉ lệ thuận với nhiệt độ tuyệt đối T (K), k_B = 1.38×10⁻²³ J/K',
      },
      {
        label: 'Tốc độ căn quân phương (RMS)',
        formula: 'v_rms = √(3RT / M)',
        meaning: 'Tốc độ trung bình hiệu dụng của phân tử khí (m/s)',
      },
      {
        label: 'Áp suất khí theo thuyết động học',
        formula: 'p = (2/3) · μ_hạt · Ē_đ = nRT / V',
        meaning: 'Áp suất sinh ra do va chạm của các phân tử lên thành bình',
      },
    ],
    theorySummary: [
      'Các phân tử khí chuyển động hỗn loạn không ngừng; nhiệt độ tuyệt đối T càng cao thì các phân tử chuyển động càng nhanh.',
      'Khi va chạm vào thành bình, mỗi phân tử truyền xung lượng cho thành bình, tạo nên áp suất chất khí p lên toàn bộ diện tích thành bình.',
    ],
    assumptions: ['Khí lý tưởng: kích thước phân tử không đáng kể, chỉ tương tác khi va chạm đàn hồi.'],
    tags: ['Thuyết động học phân tử', 'Chuyển động nhiệt', 'Vật lý 12'],
  },
  {
    id: 'exp_15_boyle_law',
    number: 15,
    subjectId: 'ideal_gases',
    titleVi: 'Định luật Boyle (Quá trình đẳng nhiệt)',
    titleEn: "Boyle's Law — Isothermal Process",
    shortDescription:
      'Thay đổi thể tích bình chứa bằng pít-tông ở nhiệt độ không đổi T = const; kiểm nghiệm hệ thức p₁V₁ = p₂V₂ và vẽ đường đẳng nhiệt hypebol trên hệ trục p-V.',
    keyFormulas: [
      {
        label: 'Định luật Boyle',
        formula: 'p · V = const  ⇔  p₁V₁ = p₂V₂',
        meaning: 'Ở nhiệt độ không đổi (T = const), áp suất tỉ lệ nghịch với thể tích',
      },
      {
        label: 'Phương trình đường đẳng nhiệt',
        formula: 'p(V) = nRT / V',
        meaning: 'Đường cong hypebol trong hệ tọa độ (p, V)',
      },
    ],
    theorySummary: [
      'Khi nén pít-tông làm thể tích V giảm ở nhiệt độ không đổi, mật độ phân tử tăng lên khiến tần suất va chạm vào thành bình tăng tỉ lệ thuận, làm áp suất p tăng.',
      'Trên đồ thị p-V, đường đẳng nhiệt ở nhiệt độ T cao hơn nằm phía trên đường đẳng nhiệt ở nhiệt độ T thấp hơn.',
    ],
    assumptions: ['Lượng khí n và nhiệt độ tuyệt đối T được giữ không đổi trong suốt quá trình nén/giãn.'],
    tags: ['Định luật Boyle', 'Đẳng nhiệt', 'Đồ thị p-V'],
  },
  {
    id: 'exp_16_charles_law',
    number: 16,
    subjectId: 'ideal_gases',
    titleVi: 'Định luật Charles (Quá trình đẳng áp)',
    titleEn: "Charles's Law — Isobaric Process",
    shortDescription:
      'Đun nóng hoặc làm lạnh khối khí trong bình có pít-tông tự do giữ áp suất p không đổi; kiểm nghiệm thể tích V tỉ lệ thuận với nhiệt độ tuyệt đối T (K).',
    keyFormulas: [
      {
        label: 'Định luật Charles',
        formula: 'V / T = const  ⇔  V₁ / T₁ = V₂ / T₂',
        meaning: 'Ở áp suất không đổi (p = const), thể tích tỉ lệ thuận với nhiệt độ tuyệt đối T (K)',
      },
      {
        label: 'Đường đẳng áp',
        formula: 'V(T) = (nR / p) · T',
        meaning: 'Đường thẳng kéo dài đi qua gốc tọa độ tuyệt đối (0 K, 0 L)',
      },
    ],
    theorySummary: [
      'Khi tăng nhiệt độ tuyệt đối T, các phân tử chuyển động nhanh hơn; để giữ áp suất p không đổi, pít-tông tự dịch chuyển lên làm thể tích V tăng tỉ lệ thuận với T.',
      'Lưu ý bắt buộc sử dụng nhiệt độ tuyệt đối Kelvin: T(K) = t(°C) + 273.15.',
    ],
    assumptions: ['Pít-tông dịch chuyển không ma sát để duy trì áp suất khí luôn cân bằng với áp suất ngoài p.'],
    tags: ['Định luật Charles', 'Đẳng áp', 'Đồ thị V-T'],
  },
  {
    id: 'exp_17_ideal_gas_equation',
    number: 17,
    subjectId: 'ideal_gases',
    titleVi: 'Phương trình trạng thái khí lý tưởng (PV = nRT)',
    titleEn: 'Ideal Gas Equation Explorer',
    shortDescription:
      'Công cụ giải và mô phỏng đồng bộ phương trình Clapeyron - Mendeleev PV = nRT: chọn đại lượng cần tìm (P, V, T hoặc số mol n) và điều chỉnh 3 thông số còn lại.',
    keyFormulas: [
      {
        label: 'Phương trình Clapeyron - Mendeleev',
        formula: 'p · V = n · R · T',
        meaning: 'R = 8.314 J/(mol·K) khi p tính bằng Pa (hoặc kPa) và V tính bằng m³ (hoặc L)',
      },
      {
        label: 'Phương trình trạng thái khí lý tưởng',
        formula: '(p₁V₁) / T₁ = (p₂V₂) / T₂ = nR',
        meaning: 'Liên hệ ba thông số trạng thái (p, V, T) của một lượng khí xác định',
      },
    ],
    theorySummary: [
      'Phương trình PV = nRT tổng hợp cả định luật Boyle (T = const), định luật Charles (p = const) và định luật Gay-Lussac (V = const).',
      'Khi p đo bằng kPa và V đo bằng Lít (dm³), tích p·V có đơn vị tương đương Joule (J), hoàn toàn khớp với n·R·T.',
    ],
    assumptions: ['Khí tuân theo mô hình khí lý tưởng ở điều kiện áp suất vừa phải.'],
    tags: ['PV = nRT', 'Phương trình trạng thái', 'Giải toán Khí lý tưởng'],
  },

  // =========================================================================
  // 7. MAGNETISM (3 Experiments)
  // =========================================================================
  {
    id: 'exp_18_bar_magnet',
    number: 18,
    subjectId: 'magnetism',
    titleVi: 'Từ trường của nam châm thẳng',
    titleEn: 'Magnetic Field of a Bar Magnet',
    shortDescription:
      'Kéo và xoay thanh nam châm thẳng (cực Bắc N - cực Nam S), quan sát mạng lưới đường sức từ khép kín và di chuyển kim nam châm thử để đo hướng và độ lớn cảm ứng từ B⃗.',
    keyFormulas: [
      {
        label: 'Quy tắc đường sức từ',
        formula: 'Đi ra từ cực Bắc (N) → Đi vào cực Nam (S)',
        meaning: 'Bên ngoài nam châm, đường sức từ là các đường cong đi ra cực N, vào cực S',
      },
      {
        label: 'Hướng của kim nam châm thử cân bằng',
        formula: 'Vectơ B⃗ tiếp tuyến với đường sức từ tại mọi điểm',
        meaning: 'Cực Bắc của kim la bàn luôn định hướng theo chiều của vectơ cảm ứng từ B⃗',
      },
    ],
    theorySummary: [
      'Từ trường là dạng vật chất tồn tại xung quanh nam châm hoặc dòng điện, tác dụng lực từ lên nam châm hay dòng điện khác đặt trong nó.',
      'Các đường sức từ là những đường cong khép kín (ra Bắc vào Nam), nơi từ trường mạnh thì đường sức từ mau (dày), nơi từ trường yếu thì đường sức từ thưa.',
    ],
    assumptions: ['Mô hình lưỡng cực từ 2D trên mặt phẳng khảo sát, bỏ qua từ trường Trái Đất nền.'],
    tags: ['Nam châm thẳng', 'Đường sức từ', 'La bàn thử từ trường'],
  },
  {
    id: 'exp_19_straight_wire_field',
    number: 19,
    subjectId: 'magnetism',
    titleVi: 'Từ trường của dòng điện trong dây dẫn thẳng dài',
    titleEn: 'Magnetic Field of a Straight Current-Carrying Wire',
    shortDescription:
      'Thay đổi cường độ dòng điện I, đảo chiều dòng điện (⊙ hoặc ⊗), áp dụng quy tắc nắm bàn tay phải và khảo sát sự suy giảm cảm ứng từ B(r) theo khoảng cách r.',
    keyFormulas: [
      {
        label: 'Độ lớn cảm ứng từ tại khoảng cách r',
        formula: 'B = 2×10⁻⁷ · (I / r)',
        meaning: 'B tính bằng Tesla (T), I tính bằng Ampe (A), r tính bằng mét (m)',
      },
      {
        label: 'Quy tắc nắm bàn tay phải',
        formula: 'Ngón cái chỉ chiều I  ⇒  Các ngón kia khum theo chiều B⃗',
        meaning: 'Các đường sức từ là những đường tròn đồng tâm nằm trong mặt phẳng vuông góc dây dẫn',
      },
    ],
    theorySummary: [
      'Đường sức từ của dòng điện thẳng dài là các đường tròn đồng tâm có tâm nằm trên dây dẫn và vuông góc với dây dẫn.',
      'Độ lớn cảm ứng từ B tỉ lệ thuận với cường độ dòng điện I và tỉ lệ nghịch với khoảng cách r từ điểm khảo sát đến dây dẫn.',
    ],
    assumptions: ['Dây dẫn thẳng rất dài đặt trong không khí/chân không (μ ≈ 1).'],
    tags: ['Dòng điện thẳng dài', 'Quy tắc nắm tay phải', 'Vật lý 12'],
  },
  {
    id: 'exp_20_loop_solenoid_field',
    number: 20,
    subjectId: 'magnetism',
    titleVi: 'Từ trường của dòng điện trong vòng dây tròn và ống dây hình trụ',
    titleEn: 'Magnetic Field of a Circular Loop and Solenoid',
    shortDescription:
      'Chuyển đổi linh hoạt giữa Khung dây tròn (B = 2π·10⁻⁷·NI/R) và Ống dây hình trụ Solenoid (B = 4π·10⁻⁷·(N/l)I), điều chỉnh số vòng dây N, dòng điện I, bán kính R hoặc chiều dài ống l.',
    keyFormulas: [
      {
        label: 'Cảm ứng từ tại tâm vòng dây tròn',
        formula: 'B_tâm = 2π×10⁻⁷ · (N · I) / R',
        meaning: 'N là số vòng dây, R là bán kính khung dây tròn (m)',
      },
      {
        label: 'Cảm ứng từ trong lòng ống dây hình trụ (Solenoid)',
        formula: 'B = 4π×10⁻⁷ · (N / l) · I = 4π×10⁻⁷ · n · I',
        meaning: 'n = N/l là mật độ vòng dây trên một mét chiều dài ống dây (vòng/m)',
      },
    ],
    theorySummary: [
      'Tại tâm vòng dây tròn mang dòng điện, vectơ cảm ứng từ B⃗ vuông góc với mặt phẳng vòng dây và xác định theo quy tắc nắm bàn tay phải (hoặc vào Nam ra Bắc).',
      'Bên trong ống dây hình trụ dài (Solenoid), từ trường là từ trường đều có các đường sức từ song song cách đều nhau dọc theo trục ống dây.',
    ],
    assumptions: ['Ống dây có chiều dài lớn hơn đáng kể so với bán kính tiết diện để từ trường trong lòng ống gần đều.'],
    tags: ['Vòng dây tròn', 'Ống dây Solenoid', 'Từ trường đều'],
  },
];
