/**
 * SmartExam — Virtual Physics Laboratory Catalog & Curriculum Architecture (Phase 0)
 *
 * Aligns the Virtual Physics Lab with the Vietnamese 2018 General Education Curriculum
 * (Chương trình GDPT 2018 môn Vật lý — Lớp 10, 11, 12) across all three major textbook series:
 *  - Kết nối tri thức với cuộc sống (KNTT)
 *  - Chân trời sáng tạo (CTST)
 *  - Cánh Diều (CD)
 *
 * One shared simulation library powers all three laboratory areas:
 *  - Area A: Phòng thí nghiệm cốt lõi (Core Curriculum Laboratory)
 *  - Area B: Phòng chuyên đề (Specialized Learning Topics — 9 topics)
 *  - Area C: Phòng khám phá tự do (Free Exploration Laboratory)
 */

export type PhysicsSubjectId =
  | 'mechanics'
  | 'waves'
  | 'electric_fields'
  | 'electric_circuits'
  | 'thermal_physics'
  | 'ideal_gases'
  | 'magnetism';

export type CanonicalPhysicsExperimentId =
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
  | 'exp_20_loop_solenoid_field'
  // Planned Core Curriculum Experiment IDs (Phase 1-3 roadmap: 14 expansion experiments)
  // Note: Gay-Lussac's Law (Isochoric process V = const, p/T = const) is integrated under
  // Option A as an interactive operating mode within exp_17_ideal_gas_equation.
  | 'exp_planned_g10_measurement_uncertainty'
  | 'exp_planned_g10_forces_equilibrium_moments'
  | 'exp_planned_g10_work_power_mechanical_energy'
  | 'exp_planned_g10_momentum_impulse_collisions'
  | 'exp_planned_g10_circular_motion_centripetal'
  | 'exp_planned_g10_hooke_elastic_hydrostatic'
  | 'exp_planned_g11_harmonic_oscillations'
  | 'exp_planned_g11_sound_waves'
  | 'exp_planned_g11_em_waves_spectrum'
  | 'exp_planned_g11_capacitor_charge_discharge'
  | 'exp_planned_g12_faraday_induction'
  | 'exp_planned_g12_ac_rlc_circuit'
  | 'exp_planned_g12_nuclear_decay'
  | 'exp_planned_g12_photoelectric_quantum';

export type LegacyPhysicsExperimentAliasId =
  // Phase 1 shortened Grade 10 IDs (backward-compatible aliases)
  | 'exp_planned_g10_forces_equilibrium'
  | 'exp_planned_g10_work_energy_conservation'
  | 'exp_planned_g10_momentum_collisions'
  | 'exp_planned_g10_circular_motion'
  | 'exp_planned_g10_hooke_elasticity'
  // Historical report / documentation variant IDs
  | 'exp_18_magnetic_field_wire_coil'
  | 'exp_19_lorentz_force'
  | 'exp_20_ampere_force'
  | 'exp_planned_g10_work_energy_power'
  | 'exp_planned_g10_moments_equilibrium'
  | 'exp_planned_g10_hydrostatic_buoyancy_hooke'
  | 'exp_planned_g12_faraday_lenz_induction'
  | 'exp_planned_g12_radioactive_decay_half_life'
  | 'exp_planned_g12_photoelectric_effect';

export type PhysicsExperimentId = CanonicalPhysicsExperimentId;
export type PhysicsExperimentIdOrAlias =
  | CanonicalPhysicsExperimentId
  | LegacyPhysicsExperimentAliasId;

export type CanonicalSpecializedTopicId =
  | 'spec_10_1_physics_careers'
  | 'spec_10_2_earth_and_sky'
  | 'spec_10_3_physics_environment'
  | 'spec_11_1_gravitational_fields'
  | 'spec_11_2_radio_wave_transmission'
  | 'spec_11_3_intro_electronics'
  | 'spec_12_1_ac_applications'
  | 'spec_12_2_medical_physics'
  | 'spec_12_3_intro_quantum';

export type PhysicsGrade = 10 | 11 | 12;

export type LabAreaId = 'core' | 'specialized' | 'free-exploration';

export type ImplementationStatus = 'implemented' | 'partially_implemented' | 'planned';

export type DifficultyLevel = 'introductory' | 'intermediate' | 'advanced';

export type TextbookSeriesId = 'ket_noi_tri_thuc' | 'chan_troi_sang_tao' | 'canh_dieu';

export type CurriculumMappingStatus = 'verified' | 'provisional' | 'pending_review';

export type TextbookReferenceStatus =
  | 'verified'
  | 'pending_page_verification'
  | 'pending_edition_verification';

export type MappingVerificationStatus =
  | 'verified_curriculum_topic'
  | 'pending_textbook_page_verification';

export type SimulationComponentName =
  | 'MechanicsSimulations'
  | 'Grade10ExpansionSimulations'
  | 'Grade11ExpansionSimulations'
  | 'Grade12ExpansionSimulations'
  | 'WavesSimulations'
  | 'ElectricFieldSimulations'
  | 'CircuitLabSimulation'
  | 'ThermalSimulations'
  | 'IdealGasSimulations'
  | 'MagnetismSimulations'
  | null;

export type KnowledgeStrandId =
  // Grade 10 (8 strands)
  | 'g10_measurement'
  | 'g10_kinematics'
  | 'g10_dynamics'
  | 'g10_forces_equilibrium'
  | 'g10_work_energy_power'
  | 'g10_momentum'
  | 'g10_circular_motion'
  | 'g10_deformation_elasticity'
  // Grade 11 (7 strands)
  | 'g11_harmonic_oscillations'
  | 'g11_mechanical_waves_sound'
  | 'g11_electromagnetic_waves'
  | 'g11_wave_interference_standing'
  | 'g11_electric_fields_potential'
  | 'g11_capacitors'
  | 'g11_electric_current_circuits'
  // Grade 12 (7 strands)
  | 'g12_thermal_physics'
  | 'g12_ideal_gases'
  | 'g12_magnetic_fields'
  | 'g12_electromagnetic_induction'
  | 'g12_alternating_current'
  | 'g12_nuclear_physics'
  | 'g12_quantum_physics';

export interface LabAreaMeta {
  id: LabAreaId;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  description: string;
}

export const LAB_AREAS: LabAreaMeta[] = [
  {
    id: 'core',
    titleVi: 'Phòng thí nghiệm cốt lõi',
    titleEn: 'Core Curriculum Laboratory',
    subtitleVi: 'Lớp 10 · Lớp 11 · Lớp 12 (Chương trình GDPT 2018)',
    description:
      'Hệ thống thí nghiệm theo mạch kiến thức cốt lõi Lớp 10, 11, 12; ánh xạ đồng bộ với cả 3 bộ sách giáo khoa Kết nối tri thức, Chân trời sáng tạo và Cánh Diều.',
  },
  {
    id: 'specialized',
    titleVi: 'Phòng chuyên đề',
    titleEn: 'Specialized Learning Topics',
    subtitleVi: '9 Chuyên đề học tập Vật lý (Lớp 10, 11, 12)',
    description:
      'Không gian học tập cho 9 chuyên đề tự chọn bắt buộc theo Chương trình GDPT 2018 (3 chuyên đề/khối lớp), kết nối mô phỏng nền tảng và lộ trình dự án học tập.',
  },
  {
    id: 'free-exploration',
    titleVi: 'Phòng khám phá tự do',
    titleEn: 'Free Exploration Laboratory',
    subtitleVi: '44 Mô phỏng đã kiểm định · So sánh cấu hình thông số',
    description:
      'Môi trường mở cho phép học sinh tự do mở trực tiếp 44 mô phỏng Vật lý đã kiểm định, tùy biến thông số, ghi nhận bản ghi nhanh (snapshots) để so sánh các lần chạy và kiểm nghiệm công thức.',
  },
];

export interface TextbookSeriesMeta {
  id: TextbookSeriesId;
  shortCode: string;
  titleVi: string;
  publisherVi: string;
}

export const TEXTBOOK_SERIES_LIST: TextbookSeriesMeta[] = [
  {
    id: 'ket_noi_tri_thuc',
    shortCode: 'KNTT',
    titleVi: 'Kết nối tri thức với cuộc sống',
    publisherVi: 'NXB Giáo dục Việt Nam',
  },
  {
    id: 'chan_troi_sang_tao',
    shortCode: 'CTST',
    titleVi: 'Chân trời sáng tạo',
    publisherVi: 'NXB Giáo dục Việt Nam',
  },
  {
    id: 'canh_dieu',
    shortCode: 'CD',
    titleVi: 'Cánh Diều',
    publisherVi: 'NXB Đại học Sư phạm / NXB ĐHQG',
  },
];

export interface KnowledgeStrandMeta {
  id: KnowledgeStrandId;
  grade: PhysicsGrade;
  order: number;
  titleVi: string;
  titleEn: string;
  description: string;
  subjectId: PhysicsSubjectId;
}

export const CURRICULUM_KNOWLEDGE_STRANDS: KnowledgeStrandMeta[] = [
  // ================= GRADE 10 =================
  {
    id: 'g10_measurement',
    grade: 10,
    order: 1,
    titleVi: 'Đo lường và sai số trong Vật lý',
    titleEn: 'Measurement and Experimental Uncertainty',
    description: 'Phép đo trực tiếp, phép đo gián tiếp, sai số hệ thống, sai số ngẫu nhiên và cách biểu diễn kết quả đo.',
    subjectId: 'mechanics',
  },
  {
    id: 'g10_kinematics',
    grade: 10,
    order: 2,
    titleVi: 'Động học',
    titleEn: 'Kinematics',
    description: 'Độ dịch chuyển, quãng đường, vận tốc, gia tốc, chuyển động thẳng biến đổi đều và chuyển động ném ngang, ném xiên.',
    subjectId: 'mechanics',
  },
  {
    id: 'g10_dynamics',
    grade: 10,
    order: 3,
    titleVi: 'Động lực học',
    titleEn: 'Dynamics',
    description: 'Ba định luật Newton, lực ma sát, lực căng, chuyển động của vật trên mặt phẳng ngang và mặt phẳng nghiêng.',
    subjectId: 'mechanics',
  },
  {
    id: 'g10_forces_equilibrium',
    grade: 10,
    order: 4,
    titleVi: 'Tổng hợp lực và Cân bằng lực',
    titleEn: 'Forces and Equilibrium',
    description: 'Tổng hợp và phân tích lực đồng quy, lực song song, moment lực và điều kiện cân bằng của vật rắn.',
    subjectId: 'mechanics',
  },
  {
    id: 'g10_work_energy_power',
    grade: 10,
    order: 5,
    titleVi: 'Công, Năng lượng và Công suất',
    titleEn: 'Work, Energy, and Power',
    description: 'Công cơ học, công suất, động năng, thế năng trọng trường và định luật bảo toàn cơ năng.',
    subjectId: 'mechanics',
  },
  {
    id: 'g10_momentum',
    grade: 10,
    order: 6,
    titleVi: 'Động lượng và Va chạm',
    titleEn: 'Momentum',
    description: 'Động lượng, xung lượng của lực, định luật bảo toàn động lượng, va chạm đàn hồi và va chạm mềm.',
    subjectId: 'mechanics',
  },
  {
    id: 'g10_circular_motion',
    grade: 10,
    order: 7,
    titleVi: 'Chuyển động tròn đều',
    titleEn: 'Circular Motion',
    description: 'Tốc độ góc, gia tốc hướng tâm và lực hướng tâm trong chuyển động tròn đều.',
    subjectId: 'mechanics',
  },
  {
    id: 'g10_deformation_elasticity',
    grade: 10,
    order: 8,
    titleVi: 'Biến dạng của vật rắn và Lực đàn hồi',
    titleEn: 'Deformation and Elasticity',
    description: 'Biến dạng kéo, biến dạng nén, giới hạn đàn hồi và định luật Hooke của lò xo.',
    subjectId: 'mechanics',
  },

  // ================= GRADE 11 =================
  {
    id: 'g11_harmonic_oscillations',
    grade: 11,
    order: 1,
    titleVi: 'Dao động điều hòa',
    titleEn: 'Harmonic Oscillations',
    description: 'Li độ, vận tốc, gia tốc, năng lượng trong dao động điều hòa của con lắc lò xo và con lắc đơn; dao động tắt dần, cưỡng bức và cộng hưởng.',
    subjectId: 'mechanics',
  },
  {
    id: 'g11_mechanical_waves_sound',
    grade: 11,
    order: 2,
    titleVi: 'Sóng cơ và Sóng âm',
    titleEn: 'Mechanical Waves and Sound',
    description: 'Các đặc trưng của sóng cơ (biên độ, chu kỳ, tần số, bước sóng, tốc độ truyền sóng), sóng dọc, sóng ngang và sóng âm.',
    subjectId: 'waves',
  },
  {
    id: 'g11_electromagnetic_waves',
    grade: 11,
    order: 3,
    titleVi: 'Sóng điện từ',
    titleEn: 'Electromagnetic Waves',
    description: 'Sự lan truyền sóng điện từ trong chân không và thang sóng điện từ (vô tuyến, hồng ngoại, ánh sáng nhìn thấy, tử ngoại, tia X, tia gamma).',
    subjectId: 'waves',
  },
  {
    id: 'g11_wave_interference_standing',
    grade: 11,
    order: 4,
    titleVi: 'Giao thoa sóng và Sóng dừng',
    titleEn: 'Wave Interference and Standing Waves',
    description: 'Giao thoa sóng mặt nước từ hai nguồn kết hợp, giao thoa ánh sáng Young và sóng dừng trên dây đàn hồi.',
    subjectId: 'waves',
  },
  {
    id: 'g11_electric_fields_potential',
    grade: 11,
    order: 5,
    titleVi: 'Điện trường và Điện thế',
    titleEn: 'Electric Fields and Electric Potential',
    description: 'Định luật Coulomb, cường độ điện trường, đường sức điện, nguyên lý chồng chất điện trường, công của lực điện và điện thế.',
    subjectId: 'electric_fields',
  },
  {
    id: 'g11_capacitors',
    grade: 11,
    order: 6,
    titleVi: 'Tụ điện',
    titleEn: 'Capacitors',
    description: 'Điện dung của tụ điện, ghép tụ điện nối tiếp/song song và năng lượng điện trường trong tụ điện.',
    subjectId: 'electric_fields',
  },
  {
    id: 'g11_electric_current_circuits',
    grade: 11,
    order: 7,
    titleVi: 'Dòng điện và Mạch điện một chiều',
    titleEn: 'Electric Current and Circuits',
    description: 'Cường độ dòng điện, điện trở, định luật Ohm, nguồn điện, suất điện động, điện trở trong và năng lượng/công suất điện.',
    subjectId: 'electric_circuits',
  },

  // ================= GRADE 12 =================
  {
    id: 'g12_thermal_physics',
    grade: 12,
    order: 1,
    titleVi: 'Vật lý nhiệt',
    titleEn: 'Thermal Physics',
    description: 'Cấu trúc chất, nội năng, định luật I nhiệt động lực học, truyền nhiệt, cân bằng nhiệt, nhiệt dung riêng, nhiệt nóng chảy riêng và nhiệt hóa hơi riêng.',
    subjectId: 'thermal_physics',
  },
  {
    id: 'g12_ideal_gases',
    grade: 12,
    order: 2,
    titleVi: 'Khí lý tưởng và Thuyết động học phân tử',
    titleEn: 'Ideal Gases and Molecular Kinetic Theory',
    description: 'Mô hình động học phân tử chất khí, định luật Boyle (đẳng nhiệt), định luật Charles (đẳng áp), quá trình đẳng tích (Gay-Lussac) và phương trình trạng thái PV = nRT.',
    subjectId: 'ideal_gases',
  },
  {
    id: 'g12_magnetic_fields',
    grade: 12,
    order: 3,
    titleVi: 'Từ trường',
    titleEn: 'Magnetic Fields',
    description: 'Từ trường của nam châm và dòng điện (dây thẳng dài, vòng dây tròn, ống dây Solenoid), lực từ tác dụng lên đoạn dây dẫn mang dòng điện và lực Lorentz.',
    subjectId: 'magnetism',
  },
  {
    id: 'g12_electromagnetic_induction',
    grade: 12,
    order: 4,
    titleVi: 'Cảm ứng điện từ',
    titleEn: 'Electromagnetic Induction',
    description: 'Từ thông, hiện tượng cảm ứng điện từ, định luật Lenz và định luật Faraday về suất điện động cảm ứng.',
    subjectId: 'magnetism',
  },
  {
    id: 'g12_alternating_current',
    grade: 12,
    order: 5,
    titleVi: 'Dòng điện xoay chiều',
    titleEn: 'Alternating Current',
    description: 'Đại lượng đặc trưng của dòng điện xoay chiều (giá trị tức thời, hiệu dụng, cực đại), máy phát điện xoay chiều và máy biến áp.',
    subjectId: 'electric_circuits',
  },
  {
    id: 'g12_nuclear_physics',
    grade: 12,
    order: 6,
    titleVi: 'Vật lý hạt nhân và Phóng xạ',
    titleEn: 'Nuclear Physics and Radioactivity',
    description: 'Cấu tạo hạt nhân, độ hụt khối, năng lượng liên kết hạt nhân, phản ứng phân hạch, nhiệt hạch và định luật phóng xạ.',
    subjectId: 'thermal_physics',
  },
  {
    id: 'g12_quantum_physics',
    grade: 12,
    order: 7,
    titleVi: 'Vật lý lượng tử',
    titleEn: 'Quantum Physics',
    description: 'Thuyết lượng tử năng lượng Planck, photon, hiện tượng quang điện và lưỡng tính sóng - hạt.',
    subjectId: 'waves',
  },
];

export interface FormulaSpec {
  label: string;
  formula: string;
  meaning: string;
}

export interface ExperimentVariablesSpec {
  independent: string[];
  dependent: string[];
  controlled: string[];
}

export interface TextbookMapping {
  textbookSeries: TextbookSeriesId;
  grade: PhysicsGrade;
  chapterOrTopic: string;
  lessonTitle: string;
  learningObjectives: string[];
  curriculumMappingStatus: CurriculumMappingStatus;
  textbookReferenceStatus: TextbookReferenceStatus;
  verificationStatus: MappingVerificationStatus;
}

export interface PhysicsExperimentMeta {
  // Stable core identifiers
  id: PhysicsExperimentId;
  slug: string;
  number: number;
  subjectId: PhysicsSubjectId;

  // Standardized Titles & Descriptions (with backward-compatible aliases)
  title: string;
  titleVi: string;
  titleEn: string;
  description: string;
  shortDescription: string;

  // Curriculum Classification (Phase 0 Model)
  grade: PhysicsGrade;
  area: LabAreaId;
  supportedAreas: LabAreaId[];
  knowledgeStrand: KnowledgeStrandId;
  topicId: string;
  curriculumVersion: 'GDPT-2018';
  learningObjectives: string[];
  physicsConcepts: string[];

  // Formulas, Variables, Equipment & Difficulty
  formulas: FormulaSpec[];
  keyFormulas: FormulaSpec[];
  variables: ExperimentVariablesSpec;
  requiredEquipment: string[];
  difficulty: DifficultyLevel;

  // Implementation & Pedagogical Notes
  simulationComponent: SimulationComponentName;
  implementationStatus: ImplementationStatus;
  theorySummary: string[];
  assumptions: string[];
  textbookMappings: TextbookMapping[];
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
      'Khảo sát trọn vẹn Cơ học Vật lý 10 & Dao động điều hòa Vật lý 11 (Đo lường & Sai số, Động học, Động lực học Newton, Tổng hợp lực & Moment, Công & Bảo toàn cơ năng, Động lượng & Va chạm, Chuyển động tròn đều, Định luật Hooke, Con lắc lò xo & Con lắc đơn).',
    accentColor: '#0284C7',
    badgeText: '12 thí nghiệm đã kiểm định',
    experimentCount: 12,
  },
  {
    id: 'waves',
    order: 2,
    titleVi: 'Sóng & Lượng tử',
    titleEn: 'Waves & Quantum Light',
    description:
      'Mô phỏng sóng âm, cộng hưởng âm học, thang sóng điện từ, giao thoa sóng mặt nước, giao thoa khe Young, sóng dừng trên dây đàn hồi và hiện tượng quang điện ngoài — lượng tử ánh sáng.',
    accentColor: '#0D9488',
    badgeText: '5 thí nghiệm đã kiểm định',
    experimentCount: 5,
  },
  {
    id: 'electric_fields',
    order: 3,
    titleVi: 'Điện trường',
    titleEn: 'Electric Fields',
    description:
      'Tương tác tĩnh điện theo định luật Coulomb, nguyên lý chồng chất điện trường, tụ điện phẳng, ghép tụ điện và quá trình nạp - xả mạch RC.',
    accentColor: '#4F46E5',
    badgeText: '3 thí nghiệm đã kiểm định',
    experimentCount: 3,
  },
  {
    id: 'electric_circuits',
    order: 4,
    titleVi: 'Mạch điện DC & AC',
    titleEn: 'DC & AC Electric Circuits',
    description:
      'Phòng thí nghiệm mạch điện một chiều (DC) tương tác và mạch điện xoay chiều (AC) RLC nối tiếp, giản đồ vectơ pha Fresnel, cộng hưởng điện và công suất xoay chiều.',
    accentColor: '#D97706',
    badgeText: '2 phòng lab mạch DC & AC',
    experimentCount: 2,
  },
  {
    id: 'thermal_physics',
    order: 5,
    titleVi: 'Vật lý nhiệt & Hạt nhân',
    titleEn: 'Thermal & Nuclear Physics',
    description:
      'Cân bằng nhiệt, sự nở vì nhiệt, chuyển thể rắn - lỏng - khí, cấu trúc hạt nhân, độ hụt khối, năng lượng liên kết và định luật phóng xạ.',
    accentColor: '#E11D48',
    badgeText: '4 thí nghiệm đã kiểm định',
    experimentCount: 4,
  },
  {
    id: 'ideal_gases',
    order: 6,
    titleVi: 'Khí lý tưởng',
    titleEn: 'Ideal Gases',
    description:
      'Mô hình động học phân tử chất khí, định luật Boyle (đẳng nhiệt), định luật Charles (đẳng áp), quá trình đẳng tích (Gay-Lussac) và phương trình trạng thái PV = nRT.',
    accentColor: '#059669',
    badgeText: '4 thí nghiệm đã kiểm định',
    experimentCount: 4,
  },
  {
    id: 'magnetism',
    order: 7,
    titleVi: 'Từ trường & Cảm ứng điện từ',
    titleEn: 'Magnetism & Electromagnetic Induction',
    description:
      'Từ trường của nam châm thẳng, dây dẫn thẳng dài, vòng dây tròn, ống dây Solenoid, hiện tượng cảm ứng điện từ, định luật Faraday & định luật Lenz và máy phát điện xoay chiều.',
    accentColor: '#7C3AED',
    badgeText: '4 thí nghiệm đã kiểm định',
    experimentCount: 4,
  },
];

/**
 * Sanitizes unverified chapter/lesson strings so that no invented chapter numbers,
 * lesson numbers, page numbers, or edition details appear before physical textbook verification.
 */
function sanitizeUnverifiedTextbookLabel(text: string): string {
  return text
    .replace(/Chương\s+[IVXLCDM0-9]+\s*:\s*/gi, 'Mạch nội dung: ')
    .replace(/Chủ đề\s+[0-9]+\s*:\s*/gi, 'Mạch nội dung: ')
    .replace(/Chuyên đề\s+[0-9.]+\s*:\s*/gi, 'Chuyên đề: ')
    .replace(/\s*—\s*Chuyên đề\s+[0-9]+/gi, '')
    .replace(/Bài\s+[0-9–-]+\s*:\s*/gi, '')
    .replace(/\s*·\s*/g, ' — ')
    .trim();
}

/**
 * Helper to create textbook mappings across all 3 textbook series for a shared experiment.
 * Assigning a textbook series does NOT automatically mark curriculumMappingStatus or
 * textbookReferenceStatus as 'verified'.
 */
function buildTriSeriesMappings(
  grade: PhysicsGrade,
  kntt: { chapter: string; lesson: string },
  ctst: { chapter: string; lesson: string },
  cd: { chapter: string; lesson: string },
  objectives: string[],
  status: MappingVerificationStatus = 'pending_textbook_page_verification',
  curriculumMappingStatus: CurriculumMappingStatus = 'provisional',
  textbookReferenceStatus: TextbookReferenceStatus = 'pending_page_verification'
): TextbookMapping[] {
  return [
    {
      textbookSeries: 'ket_noi_tri_thuc',
      grade,
      chapterOrTopic: sanitizeUnverifiedTextbookLabel(kntt.chapter),
      lessonTitle: sanitizeUnverifiedTextbookLabel(kntt.lesson),
      learningObjectives: objectives,
      curriculumMappingStatus,
      textbookReferenceStatus,
      verificationStatus: status,
    },
    {
      textbookSeries: 'chan_troi_sang_tao',
      grade,
      chapterOrTopic: sanitizeUnverifiedTextbookLabel(ctst.chapter),
      lessonTitle: sanitizeUnverifiedTextbookLabel(ctst.lesson),
      learningObjectives: objectives,
      curriculumMappingStatus,
      textbookReferenceStatus,
      verificationStatus: status,
    },
    {
      textbookSeries: 'canh_dieu',
      grade,
      chapterOrTopic: sanitizeUnverifiedTextbookLabel(cd.chapter),
      lessonTitle: sanitizeUnverifiedTextbookLabel(cd.lesson),
      learningObjectives: objectives,
      curriculumMappingStatus,
      textbookReferenceStatus,
      verificationStatus: status,
    },
  ];
}

// ============================================================================
// THE 20 VERIFIED, IMPLEMENTED EXPERIMENTS (SHARED SIMULATION LIBRARY)
// ============================================================================
export const PHYSICS_EXPERIMENTS: PhysicsExperimentMeta[] = [
  // -------------------------------------------------------------------------
  // 1. MECHANICS (Grade 10 — 5 Verified Experiments)
  // -------------------------------------------------------------------------
  {
    id: 'exp_1_linear_motion',
    slug: 'chuyen-dong-thang-deu-va-bien-doi-deu',
    number: 1,
    subjectId: 'mechanics',
    title: 'Chuyển động thẳng đều và biến đổi đều',
    titleVi: 'Chuyển động thẳng đều và biến đổi đều',
    titleEn: 'Uniform and Uniformly Accelerated Motion',
    description:
      'Khảo sát tọa độ x(t), độ dịch chuyển Δx, quãng đường thực đi được s, vận tốc v(t) và gia tốc a của vật chuyển động trên quỹ đạo thẳng cùng 3 đồ thị động học thời gian thực.',
    shortDescription:
      'Khảo sát tọa độ x(t), độ dịch chuyển Δx, quãng đường thực đi được s, vận tốc v(t) và gia tốc a của vật chuyển động trên quỹ đạo thẳng cùng 3 đồ thị động học thời gian thực.',
    grade: 10,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g10_kinematics',
    topicId: 'topic_g10_linear_kinematics',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Phân biệt được quãng đường đi được (s) và độ dịch chuyển (Δx) khi vật đổi chiều chuyển động.',
      'Vận dụng được các công thức v = v₀ + at, x = x₀ + v₀t + ½at² và v² - v₀² = 2a·Δx.',
      'Đọc và phân tích được đồ thị độ dịch chuyển - thời gian (x-t) và vận tốc - thời gian (v-t).',
    ],
    physicsConcepts: [
      'Độ dịch chuyển (Displacement)',
      'Quãng đường đi được (Distance)',
      'Vận tốc tức thời (Instantaneous velocity)',
      'Gia tốc (Acceleration)',
      'Đồ thị động học x-t, v-t, a-t',
    ],
    formulas: [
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
    variables: {
      independent: ['Thời gian t (s)', 'Tọa độ đầu x₀ (m)', 'Vận tốc đầu v₀ (m/s)', 'Gia tốc a (m/s²)'],
      dependent: ['Tọa độ tức thời x(t) (m)', 'Độ dịch chuyển Δx (m)', 'Quãng đường đi được s (m)', 'Vận tốc tức thời v(t) (m/s)'],
      controlled: ['Quỹ đạo thẳng một chiều Ox'],
    },
    requiredEquipment: ['Xe lăn trên đệm khí / đường ray thẳng Ox', 'Cổng quang điện & đồng hồ đo thời gian hiện số', 'Bộ cảm biến tọa độ & vận tốc'],
    difficulty: 'introductory',
    simulationComponent: 'MechanicsSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Khi a = 0: Vật chuyển động thẳng đều với vận tốc không đổi v = v₀, đồ thị x-t là đường thẳng xiên góc.',
      'Khi a · v > 0: Vật chuyển động thẳng nhanh dần đều, độ lớn vận tốc tăng tuyến tính theo thời gian.',
      'Khi a · v < 0: Vật chuyển động thẳng chậm dần đều; nếu vật dừng lại tại t_dừng = -v₀/a rồi đổi chiều thì quãng đường s lớn hơn |Δx|.',
    ],
    assumptions: ['Vật được coi là chất điểm chuyển động dọc theo trục tọa độ Ox một chiều.'],
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chương II: Động học', lesson: 'Chuyển động thẳng đều & Chuyển động thẳng biến đổi đều' },
      { chapter: 'Chương 2: Mô tả chuyển động', lesson: 'Chuyển động thẳng & Chuyển động biến đổi' },
      { chapter: 'Chủ đề 1: Mô tả chuyển động', lesson: 'Vận tốc, đồ thị độ dịch chuyển - thời gian & Gia tốc' },
      [
        'Rút ra được công thức vận tốc và độ dịch chuyển từ đồ thị v-t.',
        'So sánh quãng đường đi được và độ dịch chuyển trong chuyển động thẳng có đổi chiều.',
      ]
    ),
    tags: ['Động học', 'Đồ thị x-t, v-t, a-t', 'Vật lý 10', 'Quãng đường & Độ dịch chuyển'],
  },
  {
    id: 'exp_2_inclined_plane',
    slug: 'chuyen-dong-tren-mat-phang-nghieng',
    number: 2,
    subjectId: 'mechanics',
    title: 'Chuyển động trên mặt phẳng nghiêng',
    titleVi: 'Chuyển động trên mặt phẳng nghiêng',
    titleEn: 'Inclined Plane Dynamics',
    description:
      'Phân tích trọng lực thành P_∥ và P_⊥, khảo sát góc giới hạn θ_gh = arctan(μ_s), lực ma sát nghỉ cực đại, ma sát trượt và gia tốc trên mặt phẳng nghiêng.',
    shortDescription:
      'Phân tích trọng lực thành P_∥ và P_⊥, khảo sát góc giới hạn θ_gh = arctan(μ_s), lực ma sát nghỉ cực đại, ma sát trượt và gia tốc trên mặt phẳng nghiêng.',
    grade: 10,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g10_dynamics',
    topicId: 'topic_g10_inclined_plane_friction',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Phân tích được trọng lực P⃗ thành hai thành phần vuông góc P_⊥ = mg·cosθ và song song mặt nghiêng P_∥ = mg·sinθ.',
      'Giải thích được điều kiện đứng yên (tanθ ≤ μ_s) và xác định góc giới hạn tự trượt θ_gh = arctan(μ_s).',
      'Tính được gia tốc trượt a = g(sinθ - μ_k·cosθ) khi vật trượt xuống mặt phẳng nghiêng.',
    ],
    physicsConcepts: [
      'Phân tích lực trên mặt phẳng nghiêng',
      'Lực ma sát nghỉ cực đại',
      'Lực ma sát trượt',
      'Góc giới hạn trượt θ_gh',
    ],
    formulas: [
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
        label: 'Gia tốc trượt & Góc giới hạn',
        formula: 'a = g(sinθ - μ_k·cosθ) ,  tanθ_gh = μ_s',
        meaning: 'Gia tốc của vật khi góc nghiêng θ > θ_gh',
      },
    ],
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
    variables: {
      independent: ['Góc nghiêng θ (°)', 'Khối lượng m (kg)', 'Hệ số ma sát nghỉ μ_s', 'Hệ số ma sát trượt μ_k'],
      dependent: ['Lực ma sát thực tế F_ms (N)', 'Hợp lực F_hl (N)', 'Gia tốc trượt a (m/s²)', 'Vận tốc v(t) & Quãng đường s(t)'],
      controlled: ['Gia tốc trọng trường g (m/s²)'],
    },
    requiredEquipment: ['Mặt phẳng nghiêng có thước đo độ', 'Khối vật nặng', 'Lực kế & cảm biến chuyển động'],
    difficulty: 'intermediate',
    simulationComponent: 'MechanicsSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Vật đứng yên trên mặt phẳng nghiêng khi thành phần kéo xuống P_∥ ≤ F_ms_nghỉ_max = μ_s · mg cosθ (tức tanθ ≤ μ_s); khi đó F_ms_nghỉ = P_∥.',
      'Khi góc nghiêng vượt góc giới hạn (θ > arctan(μ_s)), vật bắt đầu trượt xuống với gia tốc a = g(sinθ - μ_k cosθ).',
    ],
    assumptions: ['Mặt phẳng nghiêng cố định, bỏ qua sức cản không khí.'],
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chương III: Động lực học', lesson: 'Tổng hợp và phân tích lực · Lực ma sát' },
      { chapter: 'Chương 3: Ba định luật Newton và một số lực trong thực tiễn', lesson: 'Lực ma sát & Chuyển động trên mặt phẳng nghiêng' },
      { chapter: 'Chủ đề 2: Lực và chuyển động', lesson: 'Lực ma sát và ứng dụng định luật II Newton' },
      [
        'Biểu diễn được các lực tác dụng lên vật trên mặt phẳng nghiêng.',
        'Vận dụng định luật II Newton để tính gia tốc trượt và lực ma sát.',
      ]
    ),
    tags: ['Động lực học', 'Phân tích lực', 'Ma sát', 'Mặt phẳng nghiêng', 'Vật lý 10'],
  },
  {
    id: 'exp_3_horizontal_projectile',
    slug: 'chuyen-dong-nem-ngang',
    number: 3,
    subjectId: 'mechanics',
    title: 'Chuyển động ném ngang',
    titleVi: 'Chuyển động ném ngang',
    titleEn: 'Horizontal Projectile Motion',
    description:
      'Khảo sát quỹ đạo parabol của vật bị ném ngang từ độ cao h với vận tốc đầu v₀, phân tích hai chuyển động thành phần độc lập Ox và Oy.',
    shortDescription:
      'Khảo sát quỹ đạo parabol của vật bị ném ngang từ độ cao h với vận tốc đầu v₀, phân tích hai chuyển động thành phần độc lập Ox và Oy.',
    grade: 10,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g10_kinematics',
    topicId: 'topic_g10_projectile_motion',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Phân tích được chuyển động ném ngang thành hai chuyển động thành phần vuông góc: thẳng đều theo Ox và rơi tự do theo Oy.',
      'Chứng minh được thời gian rơi T = √(2h/g) chỉ phụ thuộc độ cao h, không phụ thuộc vận tốc ném ngang v₀.',
      'Tính được tầm bay xa L = v₀√(2h/g) và vận tốc chạm đất v = √(v₀² + 2gh).',
    ],
    physicsConcepts: [
      'Chuyển động ném ngang',
      'Tính độc lập của các chuyển động thành phần',
      'Quỹ đạo Parabol',
      'Tầm bay xa',
    ],
    formulas: [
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
    variables: {
      independent: ['Vận tốc ném ngang ban đầu v₀ (m/s)', 'Độ cao ban đầu h (m)', 'Gia tốc rơi tự do g (m/s²)'],
      dependent: ['Thời gian rơi T (s)', 'Tầm bay xa L (m)', 'Vận tốc chạm đất v (m/s)'],
      controlled: ['Góc ném ban đầu α = 0° (phương ngang)'],
    },
    requiredEquipment: ['Máng phóng bi ngang', 'Thước đo độ cao h và tầm xa L', 'Camera hoạt nghiệm'],
    difficulty: 'introductory',
    simulationComponent: 'MechanicsSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Theo phương ngang Ox: Vật không chịu lực tác dụng nên chuyển động thẳng đều với v_x = v₀.',
      'Theo phương thẳng đứng Oy: Vật rơi tự do dưới tác dụng của trọng lực với v_y = gt.',
      'Thời gian chạm đất T = √(2h/g) hoàn toàn độc lập với vận tốc ném ngang v₀.',
    ],
    assumptions: ['Bỏ qua sức cản không khí, gia tốc rơi tự do g không đổi.'],
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chương II: Động học', lesson: 'Chuyển động ném (Ném ngang)' },
      { chapter: 'Chương 2: Mô tả chuyển động', lesson: 'Chuyển động ném ngang' },
      { chapter: 'Chủ đề 1: Mô tả chuyển động', lesson: 'Chuyển động ném ngang và ném xiên' },
      [
        'Xác định được tầm xa và thời gian rơi của vật ném ngang.',
        'Giải thích tính độc lập giữa chuyển động theo phương ngang và phương thẳng đứng.',
      ]
    ),
    tags: ['Ném ngang', 'Quỹ đạo Parabol', 'Vật lý 10', 'Động học'],
  },
  {
    id: 'exp_4_oblique_projectile',
    slug: 'chuyen-dong-nem-xien',
    number: 4,
    subjectId: 'mechanics',
    title: 'Chuyển động ném xiên',
    titleVi: 'Chuyển động ném xiên',
    titleEn: 'Oblique Projectile Motion',
    description:
      'Mô phỏng chuyển động ném xiên với góc bắn α và độ cao ban đầu h₀, tự động xác định độ cao cực đại H_max, tầm xa L và bảng đối chiếu các góc bắn 30° - 45° - 60°.',
    shortDescription:
      'Mô phỏng chuyển động ném xiên với góc bắn α và độ cao ban đầu h₀, tự động xác định độ cao cực đại H_max, tầm xa L và bảng đối chiếu các góc bắn 30° - 45° - 60°.',
    grade: 10,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g10_kinematics',
    topicId: 'topic_g10_projectile_motion',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Viết được công thức các thành phần vận tốc v₀ₓ = v₀·cosα và v₀ᵧ = v₀·sinα.',
      'Tính được độ cao cực đại H_max và tầm bay xa L của chuyển động ném xiên.',
      'Khảo sát sự phụ thuộc của tầm bay xa vào góc bắn α (hai góc phụ nhau có cùng tầm xa khi h₀ = 0; góc 45° đạt tầm xa lớn nhất).',
    ],
    physicsConcepts: [
      'Chuyển động ném xiên',
      'Độ cao cực đại H_max',
      'Tầm bay xa cực đại ở góc 45°',
      'Hai góc bắn phụ nhau (α và 90° - α)',
    ],
    formulas: [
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
    variables: {
      independent: ['Vận tốc đầu v₀ (m/s)', 'Góc bắn α (°)', 'Độ cao ban đầu h₀ (m)', 'Gia tốc trọng trường g (m/s²)'],
      dependent: ['Độ cao cực đại H_max (m)', 'Thời gian bay T (s)', 'Tầm bay xa L (m)'],
      controlled: ['Môi trường chân không / bỏ qua lực cản không khí'],
    },
    requiredEquipment: ['Súng phóng bi điều chỉnh góc bắn α', 'Thước đo độ cao và tầm xa', 'Cảm biến thời gian bay'],
    difficulty: 'intermediate',
    simulationComponent: 'MechanicsSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Khi ném từ mặt đất (h₀ = 0), hai góc bắn phụ nhau (α và 90° - α) cho cùng một tầm bay xa L.',
      'Góc bắn α = 45° cho tầm bay xa lớn nhất L_max = v₀²/g khi ném từ mặt đất.',
    ],
    assumptions: ['Bỏ qua lực cản môi trường, trọng trường đều.'],
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chương II: Động học', lesson: 'Chuyển động ném (Ném xiên)' },
      { chapter: 'Chương 2: Mô tả chuyển động', lesson: 'Chuyển động ném xiên' },
      { chapter: 'Chủ đề 1: Mô tả chuyển động', lesson: 'Chuyển động ném ngang và ném xiên' },
      [
        'Phân tích chuyển động ném xiên và xác định góc bắn cho tầm bay xa cực đại.',
        'Vận dụng công thức tầm bay xa và độ cao cực đại trong bài toán thực tiễn.',
      ]
    ),
    tags: ['Ném xiên', 'So sánh góc bắn', 'Động học 2 chiều', 'Vật lý 10'],
  },
  {
    id: 'exp_5_newton_laws',
    slug: 'cac-dinh-luat-newton-va-dong-luc-hoc',
    number: 5,
    subjectId: 'mechanics',
    title: 'Các định luật Newton và Động lực học',
    titleVi: 'Các định luật Newton và Động lực học',
    titleEn: "Newton's Laws and Dynamics",
    description:
      'Trực quan hóa cả 3 Định luật Newton: Quán tính (ĐL I), mối liên hệ a = F_hl/m với lực kéo xiên góc và ma sát (ĐL II), và cặp lực - phản lực giữa hai xe đẩy (ĐL III).',
    shortDescription:
      'Trực quan hóa cả 3 Định luật Newton: Quán tính (ĐL I), mối liên hệ a = F_hl/m với lực kéo xiên góc và ma sát (ĐL II), và cặp lực - phản lực giữa hai xe đẩy (ĐL III).',
    grade: 10,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g10_dynamics',
    topicId: 'topic_g10_newton_laws',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Phát biểu và minh họa được Định luật I Newton về quán tính khi hợp lực bằng 0.',
      'Vận dụng được Định luật II Newton (a⃗ = F⃗_hl / m) cho vật chịu lực kéo xiên góc và lực ma sát.',
      'Kiểm nghiệm được Định luật III Newton (F⃗_AB = -F⃗_BA) qua tỉ số gia tốc của hai vật tương tác |a_A|/|a_B| = m_B/m_A.',
    ],
    physicsConcepts: [
      'Quán tính (Inertia)',
      'Định luật I, II, III Newton',
      'Hợp lực và Gia tốc',
      'Cặp lực và phản lực trực đối',
    ],
    formulas: [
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
    variables: {
      independent: ['Khối lượng m_A, m_B (kg)', 'Lực kéo F (N)', 'Góc kéo θ (°)', 'Hệ số ma sát μ', 'Vận tốc đầu v₀ (m/s)'],
      dependent: ['Phản lực N (N)', 'Lực ma sát F_ms (N)', 'Gia tốc a (m/s²)', 'Vận tốc v(t) & Tọa độ x(t)'],
      controlled: ['Mặt phẳng ngang, gia tốc trọng trường g'],
    },
    requiredEquipment: ['Hai xe lăn động lực học', 'Lực kế lò xo / cảm biến lực', 'Đường ray đệm khí ngang'],
    difficulty: 'intermediate',
    simulationComponent: 'MechanicsSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Định luật I: Nếu không chịu lực nào tác dụng hoặc hợp lực bằng 0, vật đang đứng yên sẽ tiếp tục đứng yên, đang chuyển động sẽ chuyển động thẳng đều.',
      'Định luật II: Hợp lực theo phương ngang F_hl = F·cosθ - F_ms gây ra gia tốc a = F_hl / m.',
      'Định luật III: Trong mọi trường hợp, khi vật A tác dụng lên vật B một lực F⃗_AB thì vật B cũng tác dụng lại vật A phản lực F⃗_BA = -F⃗_AB.',
    ],
    assumptions: ['Chuyển động tịnh tiến trên mặt phẳng ngang.'],
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chương III: Động lực học', lesson: 'Ba định luật Newton về chuyển động' },
      { chapter: 'Chương 3: Ba định luật Newton và một số lực trong thực tiễn', lesson: 'Định luật 1, Định luật 2 và Định luật 3 Newton' },
      { chapter: 'Chủ đề 2: Lực và chuyển động', lesson: 'Ba định luật Newton' },
      [
        'Giải thích hiện tượng quán tính và mối liên hệ giữa gia tốc với hợp lực, khối lượng.',
        'Phân biệt cặp lực cân bằng và cặp lực - phản lực theo Định luật III Newton.',
      ]
    ),
    tags: ['Ba định luật Newton', 'Hợp lực', 'Lực & Phản lực', 'Vật lý 10'],
  },

  // -------------------------------------------------------------------------
  // 2. WAVES (Grade 11 — 2 Verified Experiments)
  // -------------------------------------------------------------------------
  {
    id: 'exp_6_wave_interference',
    slug: 'giao-thoa-song-co-hai-nguon-ket-hop',
    number: 6,
    subjectId: 'waves',
    title: 'Giao thoa sóng cơ hai nguồn kết hợp',
    titleVi: 'Giao thoa sóng cơ hai nguồn kết hợp',
    titleEn: 'Two-Source Wave Interference',
    description:
      'Mô phỏng vân giao thoa cực đại và cực tiểu từ hai nguồn kết hợp S₁, S₂ cùng pha; di chuyển đầu dò M để đo hiệu đường đi Δd, độ lệch pha Δφ và biên độ tổng hợp.',
    shortDescription:
      'Mô phỏng vân giao thoa cực đại và cực tiểu từ hai nguồn kết hợp S₁, S₂ cùng pha; di chuyển đầu dò M để đo hiệu đường đi Δd, độ lệch pha Δφ và biên độ tổng hợp.',
    grade: 11,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g11_wave_interference_standing',
    topicId: 'topic_g11_wave_interference',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Giải thích được hiện tượng giao thoa của hai sóng mặt nước từ hai nguồn kết hợp cùng pha.',
      'Vận dụng được điều kiện cực đại giao thoa (Δd = kλ) và cực tiểu giao thoa (Δd = (k + ½)λ).',
      'Xác định được biên độ tổng hợp tại điểm M bất kỳ và số đường cực đại trên đoạn nối hai nguồn S₁S₂.',
    ],
    physicsConcepts: [
      'Hai nguồn sóng kết hợp',
      'Hiệu đường đi Δd = d₂ - d₁',
      'Vân cực đại và cực tiểu giao thoa',
      'Biên độ sóng tổng hợp',
    ],
    formulas: [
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
    variables: {
      independent: ['Khoảng cách hai nguồn d (cm)', 'Tần số f (Hz)', 'Tốc độ truyền sóng v (cm/s)', 'Biên độ nguồn A (cm)', 'Tọa độ điểm khảo sát M(x, y)'],
      dependent: ['Bước sóng λ (cm)', 'Hiệu đường đi Δd (cm)', 'Biên độ tổng hợp A_M (cm)', 'Số đường cực đại giao thoa'],
      controlled: ['Độ lệch pha ban đầu giữa hai nguồn Δφ₀ = 0 (hai nguồn cùng pha)'],
    },
    requiredEquipment: ['Khay nước tạo sóng (Ripple tank)', 'Cần rung tạo hai nguồn sóng kết hợp S₁, S₂', 'Đầu dò biên độ sóng tại điểm M'],
    difficulty: 'intermediate',
    simulationComponent: 'WavesSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Hai nguồn kết hợp cùng pha tạo ra hệ vân giao thoa gồm đường trung trực là cực đại bậc 0 (Δd = 0) và các đường hypebol đối xứng.',
      'Tại các điểm có hiệu đường đi bằng số nguyên lần bước sóng (Δd = kλ), hai sóng tăng cường lẫn nhau (A_max = 2A).',
      'Tại các điểm có hiệu đường đi bằng số bán nguyên lần bước sóng (Δd = (k + 0.5)λ), hai sóng triệt tiêu nhau (A_min = 0).',
    ],
    assumptions: ['Hai nguồn S₁, S₂ dao động cùng tần số, cùng biên độ A và cùng pha ban đầu, môi trường không hấp thụ năng lượng sóng.'],
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chương II: Sóng', lesson: 'Bài 12: Giao thoa sóng' },
      { chapter: 'Chương 2: Sóng', lesson: 'Bài 8: Giao thoa sóng' },
      { chapter: 'Chủ đề 2: Sóng', lesson: 'Giao thoa sóng cơ và sóng ánh sáng' },
      [
        'Mô tả và giải thích được các vân cực đại, cực tiểu giao thoa sóng mặt nước.',
        'Vận dụng điều kiện Δd = kλ và Δd = (k + 0.5)λ để giải bài toán giao thoa.',
      ]
    ),
    tags: ['Giao thoa sóng', 'Cực đại - Cực tiểu', 'Vật lý 11', 'Sóng cơ'],
  },
  {
    id: 'exp_7_standing_waves',
    slug: 'song-dung-tren-day-hai-dau-co-dinh',
    number: 7,
    subjectId: 'waves',
    title: 'Sóng dừng trên dây hai đầu cố định',
    titleVi: 'Sóng dừng trên dây hai đầu cố định',
    titleEn: 'Standing Waves on a Vibrating String',
    description:
      'Khảo sát sự hình thành nút sóng và bụng sóng trên dây đàn hồi hai đầu cố định khi thay đổi chiều dài dây L, lực căng T, mật độ khối lượng μ và bậc họa âm n.',
    shortDescription:
      'Khảo sát sự hình thành nút sóng và bụng sóng trên dây đàn hồi hai đầu cố định khi thay đổi chiều dài dây L, lực căng T, mật độ khối lượng μ và bậc họa âm n.',
    grade: 11,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g11_wave_interference_standing',
    topicId: 'topic_g11_standing_waves',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Giải thích được sự tạo thành sóng dừng do giao thoa của sóng tới và sóng phản xạ.',
      'Xác định được vị trí các nút sóng (N) và bụng sóng (B) trên dây hai đầu cố định.',
      'Vận dụng được điều kiện sóng dừng L = n·(λ/2) và công thức tần số họa âm f_n = n·v/(2L).',
    ],
    physicsConcepts: [
      'Sóng dừng (Standing waves)',
      'Nút sóng (Nodes) và Bụng sóng (Antinodes)',
      'Tần số cơ bản và các bậc họa âm',
      'Tốc độ truyền sóng trên dây đàn hồi',
    ],
    formulas: [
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
    variables: {
      independent: ['Bậc họa âm n (1..6)', 'Chiều dài dây L (m)', 'Lực căng dây T (N)', 'Mật độ khối lượng dài μ (kg/m)'],
      dependent: ['Tốc độ truyền sóng v (m/s)', 'Bước sóng λ_n (m)', 'Tần số họa âm f_n (Hz)', 'Số nút sóng (n+1) & Số bụng sóng (n)'],
      controlled: ['Điều kiện biên hai đầu dây cố định'],
    },
    requiredEquipment: ['Dây đàn hồi căng ngang', 'Máy phát tần số & bộ rung điện từ', 'Gia trọng tạo lực căng T'],
    difficulty: 'intermediate',
    simulationComponent: 'WavesSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Sóng dừng là sự giao thoa của sóng tới và sóng phản xạ truyền cùng phương, tạo thành các nút (đứng yên) và các bụng (dao động với biên độ cực đại).',
      'Với dây hai đầu cố định ở họa âm bậc n: Có n bó sóng (n bụng sóng) và (n + 1) nút sóng tính cả hai đầu dây.',
    ],
    assumptions: ['Hai đầu dây cố định tuyệt đối, biên độ dao động nhỏ.'],
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chương II: Sóng', lesson: 'Bài 13: Sóng dừng' },
      { chapter: 'Chương 2: Sóng', lesson: 'Bài 9: Sóng dừng' },
      { chapter: 'Chủ đề 2: Sóng', lesson: 'Sóng dừng và thực hành đo tốc độ truyền sóng' },
      [
        'Xác định được vị trí các nút và bụng sóng trên dây có hai đầu cố định.',
        'Tính được bước sóng, tốc độ truyền sóng và tần số các họa âm.',
      ]
    ),
    tags: ['Sóng dừng', 'Nút sóng & Bụng sóng', 'Họa âm', 'Vật lý 11'],
  },

  // -------------------------------------------------------------------------
  // 3. ELECTRIC FIELDS (Grade 11 — 2 Verified Experiments)
  // -------------------------------------------------------------------------
  {
    id: 'exp_8_coulomb_two_charges',
    slug: 'tuong-tac-giua-hai-dien-tich-diem-dinh-luat-coulomb',
    number: 8,
    subjectId: 'electric_fields',
    title: 'Tương tác giữa hai điện tích điểm (Định luật Coulomb)',
    titleVi: 'Tương tác giữa hai điện tích điểm (Định luật Coulomb)',
    titleEn: 'Interaction Between Two Point Charges',
    description:
      'Điều chỉnh độ lớn, dấu của hai điện tích điểm q₁, q₂, khoảng cách r và hằng số điện môi ε để quan sát vectơ lực hút/đẩy Coulomb và hệ đường sức điện trường.',
    shortDescription:
      'Điều chỉnh độ lớn, dấu của hai điện tích điểm q₁, q₂, khoảng cách r và hằng số điện môi ε để quan sát vectơ lực hút/đẩy Coulomb và hệ đường sức điện trường.',
    grade: 11,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g11_electric_fields_potential',
    topicId: 'topic_g11_coulomb_law',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Phát biểu và vận dụng được Định luật Coulomb F = k·|q₁q₂| / (ε·r²) cho hai điện tích điểm.',
      'Xác định được phương, chiều và độ lớn của lực tương tác tĩnh điện (cùng dấu đẩy nhau, trái dấu hút nhau).',
      'Tính được cường độ điện trường do từng điện tích gây ra tại vị trí điện tích kia và tại trung điểm.',
    ],
    physicsConcepts: [
      'Điện tích điểm (Point charge)',
      'Định luật Coulomb',
      'Hằng số điện môi ε',
      'Cường độ điện trường E = k|Q|/(εr²)',
    ],
    formulas: [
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
    variables: {
      independent: ['Điện tích q₁ (μC)', 'Điện tích q₂ (μC)', 'Khoảng cách r (m)', 'Hằng số điện môi ε'],
      dependent: ['Lực tương tác Coulomb F (N)', 'Điện trường E₁ tại q₂ (kV/m)', 'Điện trường E₂ tại q₁ (kV/m)', 'Điện trường tại trung điểm (kV/m)'],
      controlled: ['Hằng số tĩnh điện k = 9×10⁹ N·m²/C²'],
    },
    requiredEquipment: ['Cân xoắn Coulomb ảo', 'Hai quả cầu tích điện nhỏ q₁, q₂', 'Thước đo khoảng cách & cảm biến lực tĩnh điện'],
    difficulty: 'introductory',
    simulationComponent: 'ElectricFieldSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Hai điện tích cùng dấu (q₁·q₂ > 0) đẩy nhau; hai điện tích trái dấu (q₁·q₂ < 0) hút nhau với lực tỉ lệ nghịch với bình phương khoảng cách r².',
      'Đường sức điện xuất phát từ điện tích dương (hoặc ở vô cực) và kết thúc ở điện tích âm (hoặc ở vô cực).',
    ],
    assumptions: ['Các điện tích có kích thước rất nhỏ so với khoảng cách r, đặt trong chân không (ε = 1) hoặc điện môi đồng tính.'],
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chương III: Điện trường', lesson: 'Bài 16: Định luật Coulomb về tương tác tĩnh điện' },
      { chapter: 'Chương 3: Điện trường', lesson: 'Bài 11: Định luật Coulomb về tương tác tĩnh điện' },
      { chapter: 'Chủ đề 3: Điện trường', lesson: 'Lực tương tác giữa các điện tích — Định luật Coulomb' },
      [
        'Vận dụng được biểu thức định luật Coulomb để tính lực tương tác giữa hai điện tích điểm.',
        'Giải thích ảnh hưởng của môi trường cách điện (hằng số điện môi ε) đến độ lớn lực điện.',
      ]
    ),
    tags: ['Định luật Coulomb', 'Lực tĩnh điện', 'Vật lý 11', 'Điện trường'],
  },
  {
    id: 'exp_9_multiple_charges',
    slug: 'dien-truong-tong-hop-cua-he-nhieu-dien-tich-diem',
    number: 9,
    subjectId: 'electric_fields',
    title: 'Điện trường tổng hợp của hệ nhiều điện tích điểm',
    titleVi: 'Điện trường tổng hợp của hệ nhiều điện tích điểm',
    titleEn: 'Electric Field of Multiple Point Charges',
    description:
      'Thêm, xóa, điều chỉnh tọa độ nhiều điện tích điểm trên mặt phẳng Oxy; di chuyển điện tích thử q_test để khảo sát nguyên lý chồng chất điện trường E⃗ = ∑E⃗ᵢ, lực điện F⃗ = q_test·E⃗ và điện thế V.',
    shortDescription:
      'Thêm, xóa, điều chỉnh tọa độ nhiều điện tích điểm trên mặt phẳng Oxy; di chuyển điện tích thử q_test để khảo sát nguyên lý chồng chất điện trường E⃗ = ∑E⃗ᵢ, lực điện F⃗ = q_test·E⃗ và điện thế V.',
    grade: 11,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g11_electric_fields_potential',
    topicId: 'topic_g11_electric_field_superposition',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Vận dụng được nguyên lý chồng chất điện trường E⃗ = E⃗₁ + E⃗₂ + ... tại một điểm trong không gian.',
      'Phân biệt được chiều của vectơ lực điện F⃗ = q_test·E⃗ khi điện tích thử q_test > 0 và khi q_test < 0.',
      'Tính được điện thế tổng hợp V = ∑(k·qᵢ/rᵢ) tại điểm khảo sát.',
    ],
    physicsConcepts: [
      'Nguyên lý chồng chất điện trường',
      'Vectơ cường độ điện trường E⃗',
      'Điện tích thử q_test và lực điện F⃗ = q·E⃗',
      'Điện thế V',
    ],
    formulas: [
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
    variables: {
      independent: ['Độ lớn & dấu các điện tích nguồn qᵢ (μC)', 'Tọa độ (xᵢ, yᵢ) (m)', 'Tọa độ điểm đo M(x, y)', 'Điện tích thử q_test (μC)'],
      dependent: ['Vectơ cường độ điện trường tổng hợp E⃗ (kV/m)', 'Điện thế tổng hợp V (kV)', 'Vectơ lực điện F⃗ (N)'],
      controlled: ['Môi trường chân không ε = 1'],
    },
    requiredEquipment: ['Mặt phẳng tọa độ tĩnh điện Oxy', 'Bộ nguồn tạo điện tích điểm q₁..q₆', 'Đầu dò điện tích thử q_test & tĩnh điện kế'],
    difficulty: 'intermediate',
    simulationComponent: 'ElectricFieldSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Tại mỗi điểm trong không gian, các điện trường thành phần do từng điện tích điểm gây ra tồn tại độc lập và tổng hợp theo quy tắc hình bình hành.',
      'Độ lớn và hướng của E⃗ tại một điểm là thuộc tính của bản thân điện trường, không phụ thuộc vào giá trị của điện tích thử q_test đặt vào đó.',
    ],
    assumptions: ['Hệ điện tích đứng yên trong chân không (tĩnh điện học).'],
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chương III: Điện trường', lesson: 'Bài 17: Khái niệm điện trường & Bài 19: Thế năng điện, Điện thế' },
      { chapter: 'Chương 3: Điện trường', lesson: 'Bài 12: Điện trường & Bài 13: Điện thế và thế năng điện' },
      { chapter: 'Chủ đề 3: Điện trường', lesson: 'Khái niệm điện trường · Điện thế và hiệu điện thế' },
      [
        'Xác định được vectơ cường độ điện trường tổng hợp của hệ từ hai điện tích điểm trở lên.',
        'Liên hệ được cường độ điện trường, lực điện và điện thế tại một điểm.',
      ]
    ),
    tags: ['Chồng chất điện trường', 'Điện tích thử', 'Đường sức điện', 'Điện thế', 'Vật lý 11'],
  },

  // -------------------------------------------------------------------------
  // 4. ELECTRIC CIRCUITS (Grade 11 — 1 Comprehensive Lab)
  // -------------------------------------------------------------------------
  {
    id: 'exp_10_dc_circuit_lab',
    slug: 'phong-thi-nghiem-mach-dien-mot-chieu-dc',
    number: 10,
    subjectId: 'electric_circuits',
    title: 'Phòng thí nghiệm Mạch điện một chiều (DC Circuit Lab)',
    titleVi: 'Phòng thí nghiệm Mạch điện một chiều (DC Circuit Lab)',
    titleEn: 'Interactive DC Circuit Laboratory',
    description:
      'Xây dựng và khảo sát mạch điện DC nối tiếp, song song và hỗn hợp R₁ nt (R₂ // R₃) với nguồn điện (E, r), bóng đèn, điện trở, công tắc, ampe kế, vôn kế và kiểm chứng KVL/KCL.',
    shortDescription:
      'Xây dựng và khảo sát mạch điện DC nối tiếp, song song và hỗn hợp R₁ nt (R₂ // R₃) với nguồn điện (E, r), bóng đèn, điện trở, công tắc, ampe kế, vôn kế và kiểm chứng KVL/KCL.',
    grade: 11,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g11_electric_current_circuits',
    topicId: 'topic_g11_dc_circuits_ohm',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Tính được điện trở tương đương R_tđ của đoạn mạch nối tiếp, song song và hỗn hợp.',
      'Vận dụng được Định luật Ohm cho toàn mạch I = E / (R_tđ + r) và giải thích sự giảm hiệu điện thế hai cực nguồn U_AB = E - I·r.',
      'Đo và kiểm nghiệm định luật bảo toàn dòng điện tại nút (KCL) và hiệu điện thế trên các đoạn mạch (KVL); đánh giá độ sáng bóng đèn theo công suất P = UI.',
    ],
    physicsConcepts: [
      'Định luật Ohm cho đoạn mạch và toàn mạch',
      'Suất điện động E và điện trở trong r',
      'Ghép điện trở nối tiếp, song song, hỗn hợp',
      'Công suất tiêu thụ điện P = U·I = I²R',
    ],
    formulas: [
      {
        label: 'Định luật Ohm toàn mạch & đoạn mạch',
        formula: 'I = E / (R_tđ + r) ,  U_AB = E - I·r = I · R_tđ',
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
    variables: {
      independent: ['Sơ đồ mạch (Nối tiếp / Song song / Hỗn hợp)', 'Suất điện động E (V)', 'Điện trở trong r (Ω)', 'Điện trở các nhánh Rᵢ (Ω)', 'Trạng thái khóa K'],
      dependent: ['Điện trở tương đương R_tđ (Ω)', 'Dòng điện mạch chính I (A)', 'Hiệu điện thế U_AB & Uᵢ (V)', 'Công suất Pᵢ (W) & Độ sáng đèn'],
      controlled: ['Điện trở của dây dẫn và ampe kế lý tưởng bằng 0'],
    },
    requiredEquipment: ['Nguồn điện DC điều chỉnh được E và r', 'Bộ bóng đèn dây tóc & điện trở mẫu', 'Ampe kế hiện số, Vôn kế hiện số và Khóa K'],
    difficulty: 'intermediate',
    simulationComponent: 'CircuitLabSimulation',
    implementationStatus: 'implemented',
    theorySummary: [
      'Đoạn mạch mắc nối tiếp: Cường độ dòng điện chạy qua mọi linh kiện đều bằng nhau (I = I₁ = I₂), hiệu điện thế tổng bằng tổng các hiệu điện thế thành phần (U = U₁ + U₂).',
      'Đoạn mạch mắc song song: Hiệu điện thế hai đầu các nhánh bằng nhau (U = U₁ = U₂), cường độ dòng điện mạch chính bằng tổng dòng các nhánh (I = I₁ + I₂).',
      'Khi khóa K mở, mạch hở (I = 0 A), bóng đèn tắt và vôn kế mắc hai cực nguồn chỉ đúng suất điện động E của nguồn.',
    ],
    assumptions: [
      'Bộ giải hỗ trợ 3 cấu hình chuẩn SGK: Mạch nối tiếp (R₁ nt R₂...), Mạch song song (R₁ // R₂...) và Mạch hỗn hợp R₁ nt (R₂ // R₃...).',
      'Ampe kế lý tưởng (R_A ≈ 0), Vôn kế lý tưởng (R_V → ∞), dây nối có điện trở không đáng kể.',
    ],
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chương IV: Dòng điện, Mạch điện', lesson: 'Bài 23: Điện trở, Định luật Ohm · Bài 24: Nguồn điện · Bài 25: Năng lượng và công suất điện' },
      { chapter: 'Chương 4: Dòng điện không đổi', lesson: 'Bài 17: Điện trở · Bài 18: Nguồn điện · Bài 19: Năng lượng điện và công suất điện' },
      { chapter: 'Chủ đề 4: Dòng điện, mạch điện', lesson: 'Định luật Ohm · Nguồn điện và Năng lượng điện' },
      [
        'Lắp ráp và tính toán được dòng điện, hiệu điện thế, công suất trong mạch điện một chiều.',
        'Xác định ảnh hưởng của điện trở trong r đến hiệu điện thế hai cực nguồn.',
      ]
    ),
    tags: ['Định luật Ohm', 'Mạch nối tiếp & song song', 'Ampe kế & Vôn kế', 'Vật lý 11'],
  },

  // -------------------------------------------------------------------------
  // 5. THERMAL PHYSICS (Grade 12 — 3 Verified Experiments)
  // -------------------------------------------------------------------------
  {
    id: 'exp_11_thermal_equilibrium',
    slug: 'truyen-nhiet-va-can-bang-nhiet',
    number: 11,
    subjectId: 'thermal_physics',
    title: 'Truyền nhiệt và Cân bằng nhiệt',
    titleVi: 'Truyền nhiệt và Cân bằng nhiệt',
    titleEn: 'Heat Transfer and Thermal Equilibrium',
    description:
      'Cho hai vật có khối lượng m₁, m₂, nhiệt dung riêng c₁, c₂ và nhiệt độ ban đầu T₁, T₂ tiếp xúc nhiệt; quan sát dòng nhiệt truyền từ vật nóng sang vật lạnh và đồ thị hội tụ về nhiệt độ cân bằng T_cb.',
    shortDescription:
      'Cho hai vật có khối lượng m₁, m₂, nhiệt dung riêng c₁, c₂ và nhiệt độ ban đầu T₁, T₂ tiếp xúc nhiệt; quan sát dòng nhiệt truyền từ vật nóng sang vật lạnh và đồ thị hội tụ về nhiệt độ cân bằng T_cb.',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_thermal_physics',
    topicId: 'topic_g12_calorimetry_equilibrium',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Nêu được chiều truyền nhiệt năng tự nhiên giữa hai vật có nhiệt độ khác nhau và khái niệm cân bằng nhiệt.',
      'Vận dụng được công thức nhiệt lượng Q = m·c·ΔT và phương trình cân bằng nhiệt Q_tỏa = Q_thu.',
      'Xác định được nhiệt độ cân bằng T_cb của hệ hai vật trong bình nhiệt lượng kế cô lập.',
    ],
    physicsConcepts: [
      'Truyền nhiệt và Cân bằng nhiệt',
      'Nhiệt dung riêng c (J/kg·K)',
      'Phương trình cân bằng nhiệt Q_tỏa = Q_thu',
    ],
    formulas: [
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
    variables: {
      independent: ['Khối lượng m₁, m₂ (kg)', 'Nhiệt dung riêng c₁, c₂ (J/kg·K)', 'Nhiệt độ đầu T₁, T₂ (°C)'],
      dependent: ['Nhiệt độ cân bằng T_cb (°C)', 'Nhiệt lượng trao đổi Q (kJ)', 'Đồ thị T₁(t) và T₂(t)'],
      controlled: ['Hệ bình nhiệt lượng kế cô lập nhiệt với môi trường ngoài'],
    },
    requiredEquipment: ['Bình nhiệt lượng kế cách nhiệt', 'Hai mẫu chất (Nhôm, Đồng, Thép, Nước)', 'Hai nhiệt kế điện tử hiện số'],
    difficulty: 'introductory',
    simulationComponent: 'ThermalSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Nhiệt năng tự truyền từ vật có nhiệt độ cao hơn sang vật có nhiệt độ thấp hơn cho đến khi hai vật đạt cùng nhiệt độ cân bằng T_cb.',
      'Trong hệ cô lập không thất thoát nhiệt ra môi trường ngoài, tổng nhiệt lượng do vật nóng tỏa ra bằng tổng nhiệt lượng do vật lạnh thu vào.',
    ],
    assumptions: ['Hệ bình nhiệt lượng kế cô lập nhiệt với môi trường xung quanh, không có sự chuyển thể trong khoảng nhiệt độ khảo sát.'],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương I: Vật lí nhiệt', lesson: 'Bài 2: Nội năng, Định luật I nhiệt động lực học · Bài 3: Nhiệt độ, Thang nhiệt độ · Bài 4: Nhiệt dung riêng' },
      { chapter: 'Chương 1: Vật lí nhiệt', lesson: 'Bài 2: Thang nhiệt độ · Bài 3: Nội năng · Bài 4: Nhiệt dung riêng, Nhiệt nóng chảy riêng, Nhiệt hóa hơi riêng' },
      { chapter: 'Chủ đề 1: Vật lí nhiệt', lesson: 'Sự truyền nhiệt, cân bằng nhiệt và Nhiệt dung riêng' },
      [
        'Thiết lập và giải được phương trình cân bằng nhiệt để tìm nhiệt độ cân bằng hoặc nhiệt dung riêng.',
      ]
    ),
    tags: ['Cân bằng nhiệt', 'Nhiệt lượng Q = mcΔT', 'Vật lý 12', 'Vật lý nhiệt'],
  },
  {
    id: 'exp_12_thermal_expansion',
    slug: 'su-no-vi-nhiet-cua-vat-ran',
    number: 12,
    subjectId: 'thermal_physics',
    title: 'Sự nở vì nhiệt của vật rắn',
    titleVi: 'Sự nở vì nhiệt của vật rắn',
    titleEn: 'Thermal Expansion of Solids',
    description:
      'Khảo sát độ nở dài ΔL của thanh rắn khi nung nóng theo chiều dài ban đầu L₀, độ tăng nhiệt độ ΔT và hệ số nở dài α; so sánh trực quan giữa Nhôm, Đồng, Thép, Thủy tinh và hợp kim Invar.',
    shortDescription:
      'Khảo sát độ nở dài ΔL của thanh rắn khi nung nóng theo chiều dài ban đầu L₀, độ tăng nhiệt độ ΔT và hệ số nở dài α; so sánh trực quan giữa Nhôm, Đồng, Thép, Thủy tinh và hợp kim Invar.',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_thermal_physics',
    topicId: 'topic_g12_thermal_expansion',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Giải thích được nguyên nhân vi mô của sự nở vì nhiệt dựa trên dao động nhiệt của các hạt cấu tạo chất rắn.',
      'Vận dụng được công thức độ nở dài ΔL = α · L₀ · ΔT để tính toán khe hở nhiệt trong kỹ thuật.',
      'So sánh hệ số nở dài α của các vật liệu khác nhau (Nhôm, Đồng, Thép, Thủy tinh Pyrex, Invar).',
    ],
    physicsConcepts: [
      'Sự nở dài vì nhiệt',
      'Hệ số nở dài α (K⁻¹)',
      'Biến dạng nhiệt tỉ đối ΔL/L₀',
    ],
    formulas: [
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
    variables: {
      independent: ['Vật liệu thanh rắn (hệ số nở dài α)', 'Chiều dài ban đầu L₀ (m)', 'Nhiệt độ sau khi đun T (°C)'],
      dependent: ['Độ biến thiên nhiệt độ ΔT (°C)', 'Độ nở dài ΔL (mm)', 'Chiều dài cuối L (m)'],
      controlled: ['Nhiệt độ ban đầu T₀ = 20°C'],
    },
    requiredEquipment: ['Bộ đo độ nở dài thanh kim loại', 'Đồng hồ so (Micrometer dial gauge)', 'Bộ cấp nhiệt và cảm biến nhiệt độ'],
    difficulty: 'introductory',
    simulationComponent: 'ThermalSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Khi nhiệt độ tăng, dao động nhiệt của các nguyên tử quanh vị trí cân bằng mạnh lên làm khoảng cách trung bình giữa chúng tăng, dẫn tới sự nở vì nhiệt.',
      'Các kim loại khác nhau có hệ số nở dài α khác nhau (Nhôm α ≈ 23×10⁻⁶ K⁻¹ nở nhiều hơn Thép α ≈ 12×10⁻⁶ K⁻¹ và Invar α ≈ 1.2×10⁻⁶ K⁻¹).',
    ],
    assumptions: ['Sự nở dài là đồng đều và đẳng hướng trong giới hạn đàn hồi nhiệt của vật rắn.'],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương I: Vật lí nhiệt', lesson: 'Bài 1: Cấu trúc của chất và sự biến đổi nhiệt', },
      { chapter: 'Chương 1: Vật lí nhiệt', lesson: 'Bài 1: Sự chuyển thể và giãn nở nhiệt của các chất' },
      { chapter: 'Chủ đề 1: Vật lí nhiệt', lesson: 'Mô hình động học phân tử và sự nở vì nhiệt' },
      [
        'Vận dụng công thức độ nở dài để giải thích ứng dụng băng kép và khe hở đường ray, cầu thép.',
      ],
      'pending_textbook_page_verification'
    ),
    tags: ['Sự nở dài', 'So sánh vật liệu', 'Vật lý nhiệt', 'Vật lý 12'],
  },
  {
    id: 'exp_13_phase_changes',
    slug: 'su-chuyen-the-cua-cac-chat-ran-long-khi',
    number: 13,
    subjectId: 'thermal_physics',
    title: 'Sự chuyển thể của các chất (Rắn - Lỏng - Khí)',
    titleVi: 'Sự chuyển thể của các chất (Rắn - Lỏng - Khí)',
    titleEn: 'Changes of State & Latent Heat',
    description:
      'Mô phỏng cấu trúc hạt vi mô và đồ thị nhiệt độ - thời gian T(t) khi đun nóng hoặc làm lạnh 4 chất khác nhau (Nước H₂O, Rượu Êtylic C₂H₅OH, Chì Pb, Nitơ N₂) qua các bậc thang chuyển thể T_nc và T_s.',
    shortDescription:
      'Mô phỏng cấu trúc hạt vi mô và đồ thị nhiệt độ - thời gian T(t) khi đun nóng hoặc làm lạnh 4 chất khác nhau (Nước H₂O, Rượu Êtylic C₂H₅OH, Chì Pb, Nitơ N₂) qua các bậc thang chuyển thể T_nc và T_s.',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_thermal_physics',
    topicId: 'topic_g12_phase_changes_latent_heat',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Giải thích được bằng mô hình động học phân tử các quá trình nóng chảy, đông đặc, hóa hơi (sôi) và ngưng tụ.',
      'Giải thích được vì sao nhiệt độ của chất kết tinh giữ không đổi trong suốt quá trình nóng chảy (ở T_nc) và quá trình sôi (ở T_s).',
      'Vận dụng được công thức nhiệt nóng chảy riêng Q = m·λ và nhiệt hóa hơi riêng Q = m·L cho nhiều chất khác nhau.',
    ],
    physicsConcepts: [
      'Sự chuyển thể Rắn - Lỏng - Khí',
      'Nhiệt nóng chảy riêng λ (J/kg)',
      'Nhiệt hóa hơi riêng L (J/kg)',
      'Đồ thị chuyển thể T(t)',
    ],
    formulas: [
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
    variables: {
      independent: ['Chất khảo sát (H₂O, C₂H₅OH, Pb, N₂)', 'Chế độ (Đun nóng / Làm lạnh)', 'Khối lượng m (kg)', 'Công suất trao đổi nhiệt P (W)', 'Thời gian t (s)'],
      dependent: ['Trạng thái thể (Rắn / Đang nóng chảy / Lỏng / Đang sôi / Khí)', 'Nhiệt độ tức thời T (°C & K)', 'Nhiệt lượng trao đổi Q (kJ)'],
      controlled: ['Áp suất tiêu chuẩn p = 1 atm'],
    },
    requiredEquipment: ['Bình nung / làm lạnh công suất chuẩn P', 'Nhiệt kế điện tử ghi dữ liệu theo thời gian', 'Các mẫu chất tinh khiết ở 1 atm'],
    difficulty: 'intermediate',
    simulationComponent: 'ThermalSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Mỗi chất kết tinh có nhiệt độ nóng chảy T_nc và nhiệt độ sôi T_s đặc trưng riêng (ở 1 atm: Nước 0°C & 100°C; Rượu êtylic -114°C & 78°C; Chì 327.5°C & 1749°C; Nitơ -210°C & -196°C).',
      'Trong suốt quá trình chuyển thể (nóng chảy/đông đặc tại T_nc hoặc sôi/ngưng tụ tại T_s), nhiệt độ của chất giữ không đổi (đoạn nằm ngang trên đồ thị T-t).',
    ],
    assumptions: [
      'Áp suất ngoài giữ không đổi ở 1 atm tiêu chuẩn; mỗi chất sử dụng bộ thông số vật lý riêng (T_nc, T_s, c_rắn, c_lỏng, c_khí, λ, L), công suất trao đổi nhiệt P đều.',
    ],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương I: Vật lí nhiệt', lesson: 'Bài 1: Cấu trúc của chất, Sự chuyển thể · Bài 5: Nhiệt nóng chảy riêng · Bài 6: Nhiệt hóa hơi riêng' },
      { chapter: 'Chương 1: Vật lí nhiệt', lesson: 'Bài 1: Sự chuyển thể của các chất · Bài 4: Nhiệt dung riêng, Nhiệt nóng chảy riêng, Nhiệt hóa hơi riêng' },
      { chapter: 'Chủ đề 1: Vật lí nhiệt', lesson: 'Sự chuyển thể của các chất · Nhiệt nóng chảy riêng và Nhiệt hóa hơi riêng' },
      [
        'Đọc và phân tích được các đoạn nằm ngang và đoạn dốc trên đồ thị chuyển thể T(t).',
        'Tính được nhiệt lượng cần cung cấp trong quá trình đun nóng kết hợp chuyển thể.',
      ]
    ),
    tags: ['Sự chuyển thể', 'Nhiệt nóng chảy & Hóa hơi', 'Mô hình hạt vi mô', 'Vật lý 12'],
  },

  // -------------------------------------------------------------------------
  // 6. IDEAL GASES (Grade 12 — 4 Verified Experiments)
  // -------------------------------------------------------------------------
  {
    id: 'exp_14_kinetic_gas_model',
    slug: 'mo-hinh-dong-hoc-phan-tu-chat-khi',
    number: 14,
    subjectId: 'ideal_gases',
    title: 'Mô hình động học phân tử chất khí',
    titleVi: 'Mô hình động học phân tử chất khí',
    titleEn: 'Molecular Model of an Ideal Gas',
    description:
      'Quan sát chuyển động hỗn loạn không ngừng và va chạm đàn hồi của các phân tử khí (He, N₂, O₂, CO₂) lên thành bình; liên hệ giữa nhiệt độ tuyệt đối T với động năng trung bình Ē_đ và tốc độ căn quân phương v_rms.',
    shortDescription:
      'Quan sát chuyển động hỗn loạn không ngừng và va chạm đàn hồi của các phân tử khí (He, N₂, O₂, CO₂) lên thành bình; liên hệ giữa nhiệt độ tuyệt đối T với động năng trung bình Ē_đ và tốc độ căn quân phương v_rms.',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_ideal_gases',
    topicId: 'topic_g12_kinetic_molecular_theory',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Nêu được các nội dung cơ bản của thuyết động học phân tử chất khí và mô hình khí lý tưởng.',
      'Giải thích được nguyên nhân gây ra áp suất chất khí lên thành bình từ sự va chạm của các phân tử.',
      'Vận dụng được hệ thức động năng tịnh tiến trung bình Ē_đ = (3/2)k_B·T và tốc độ căn quân phương v_rms = √(3RT/M).',
    ],
    physicsConcepts: [
      'Thuyết động học phân tử chất khí',
      'Áp suất khí theo mô hình phân tử p = (2/3)μĒ_đ',
      'Động năng trung bình phân tử Ē_đ = (3/2)k_B·T',
      'Tốc độ căn quân phương v_rms',
    ],
    formulas: [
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
    variables: {
      independent: ['Loại khí (Khối lượng mol M)', 'Nhiệt độ tuyệt đối T (K)', 'Thể tích bình V (L)', 'Số mol khí n (mol)'],
      dependent: ['Tốc độ căn quân phương v_rms (m/s)', 'Động năng trung bình Ē_đ (J)', 'Áp suất p (kPa)'],
      controlled: ['Hằng số Boltzmann k_B và hằng số khí R = 8.314 J/(mol·K)'],
    },
    requiredEquipment: ['Buồng mô phỏng va chạm phân tử có pít-tông', 'Áp kế hiện số', 'Cảm biến nhiệt độ Kelvin'],
    difficulty: 'introductory',
    simulationComponent: 'IdealGasSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Các phân tử khí chuyển động hỗn loạn không ngừng; nhiệt độ tuyệt đối T càng cao thì các phân tử chuyển động càng nhanh.',
      'Khi va chạm vào thành bình, mỗi phân tử truyền xung lượng cho thành bình, tạo nên áp suất chất khí p lên toàn bộ diện tích thành bình.',
    ],
    assumptions: ['Khí lý tưởng: kích thước phân tử không đáng kể, chỉ tương tác khi va chạm đàn hồi.'],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương II: Khí lí tưởng', lesson: 'Bài 8: Mô hình động học phân tử chất khí · Bài 12: Áp suất khí theo mô hình động học phân tử' },
      { chapter: 'Chương 2: Khí lí tưởng', lesson: 'Bài 5: Thuyết động học phân tử chất khí · Bài 8: Áp suất - Động năng của phân tử khí' },
      { chapter: 'Chủ đề 2: Khí lí tưởng', lesson: 'Mô hình động học phân tử chất khí · Áp suất và động năng phân tử khí' },
      [
        'Giải thích được mối liên hệ giữa nhiệt độ tuyệt đối T và động năng trung bình của phân tử khí.',
        'So sánh tốc độ căn quân phương v_rms của các khí có khối lượng mol M khác nhau ở cùng nhiệt độ.',
      ]
    ),
    tags: ['Thuyết động học phân tử', 'Chuyển động nhiệt', 'Vật lý 12', 'Khí lý tưởng'],
  },
  {
    id: 'exp_15_boyle_law',
    slug: 'dinh-luat-boyle-qua-trinh-dang-nhiet',
    number: 15,
    subjectId: 'ideal_gases',
    title: 'Định luật Boyle (Quá trình đẳng nhiệt)',
    titleVi: 'Định luật Boyle (Quá trình đẳng nhiệt)',
    titleEn: "Boyle's Law — Isothermal Process",
    description:
      'Thay đổi thể tích bình chứa bằng pít-tông ở nhiệt độ không đổi T = const; kiểm nghiệm hệ thức p₁V₁ = p₂V₂ và vẽ đường đẳng nhiệt hypebol trên hệ trục p-V.',
    shortDescription:
      'Thay đổi thể tích bình chứa bằng pít-tông ở nhiệt độ không đổi T = const; kiểm nghiệm hệ thức p₁V₁ = p₂V₂ và vẽ đường đẳng nhiệt hypebol trên hệ trục p-V.',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_ideal_gases',
    topicId: 'topic_g12_boyle_isothermal',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Phát biểu và vận dụng được Định luật Boyle cho quá trình đẳng nhiệt: p₁V₁ = p₂V₂ (khi T = const, n = const).',
      'Nhận dạng và vẽ được đường đẳng nhiệt trong hệ tọa độ (p, V) là đường hypebol.',
      'Giải thích được bằng thuyết động học phân tử vì sao khi giảm thể tích ở nhiệt độ không đổi thì áp suất tăng.',
    ],
    physicsConcepts: [
      'Quá trình đẳng nhiệt (Isothermal process)',
      'Định luật Boyle p·V = const',
      'Đường đẳng nhiệt hypebol trên hệ trục p-V',
    ],
    formulas: [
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
    variables: {
      independent: ['Thể tích cột khí V (L)'],
      dependent: ['Áp suất khí p (kPa & atm)', 'Mật độ phân tử khí N/V'],
      controlled: ['Nhiệt độ tuyệt đối T (K) không đổi', 'Số mol khí n (mol) không đổi'],
    },
    requiredEquipment: ['Xi-lanh chứa khí có vạch chia thể tích V', 'Áp kế đo áp suất p', 'Bình điều nhiệt giữ T = const'],
    difficulty: 'introductory',
    simulationComponent: 'IdealGasSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Khi nén pít-tông làm thể tích V giảm ở nhiệt độ không đổi, mật độ phân tử tăng lên khiến tần suất va chạm vào thành bình tăng tỉ lệ thuận, làm áp suất p tăng.',
      'Trên đồ thị p-V, đường đẳng nhiệt ở nhiệt độ T cao hơn nằm phía trên đường đẳng nhiệt ở nhiệt độ T thấp hơn.',
    ],
    assumptions: ['Lượng khí n và nhiệt độ tuyệt đối T được giữ không đổi trong suốt quá trình nén/giãn.'],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương II: Khí lí tưởng', lesson: 'Bài 9: Định luật Boyle' },
      { chapter: 'Chương 2: Khí lí tưởng', lesson: 'Bài 6: Định luật Boyle · Định luật Charles' },
      { chapter: 'Chủ đề 2: Khí lí tưởng', lesson: 'Định luật Boyle (Quá trình đẳng nhiệt)' },
      [
        'Xác định mối quan hệ tỉ lệ nghịch giữa áp suất và thể tích khi nhiệt độ không đổi.',
        'Vận dụng hệ thức p₁V₁ = p₂V₂ giải các bài toán nén/giãn khí đẳng nhiệt.',
      ]
    ),
    tags: ['Định luật Boyle', 'Đẳng nhiệt', 'Đồ thị p-V', 'Vật lý 12'],
  },
  {
    id: 'exp_16_charles_law',
    slug: 'dinh-luat-charles-qua-trinh-dang-ap',
    number: 16,
    subjectId: 'ideal_gases',
    title: 'Định luật Charles (Quá trình đẳng áp)',
    titleVi: 'Định luật Charles (Quá trình đẳng áp)',
    titleEn: "Charles's Law — Isobaric Process",
    description:
      'Đun nóng hoặc làm lạnh khối khí trong bình có pít-tông tự do giữ áp suất p không đổi; kiểm nghiệm thể tích V tỉ lệ thuận với nhiệt độ tuyệt đối T (K) và vẽ đường đẳng áp V(T).',
    shortDescription:
      'Đun nóng hoặc làm lạnh khối khí trong bình có pít-tông tự do giữ áp suất p không đổi; kiểm nghiệm thể tích V tỉ lệ thuận với nhiệt độ tuyệt đối T (K) và vẽ đường đẳng áp V(T).',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_ideal_gases',
    topicId: 'topic_g12_charles_isobaric',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Phát biểu và vận dụng được Định luật Charles cho quá trình đẳng áp: V₁/T₁ = V₂/T₂ (khi p = const, n = const).',
      'Chuyển đổi chính xác nhiệt độ Celsius sang nhiệt độ tuyệt đối Kelvin T(K) = t(°C) + 273.15 khi tính toán.',
      'Biểu diễn được đường đẳng áp trong hệ tọa độ (V, T) là đường thẳng kéo dài đi qua gốc tọa độ tuyệt đối.',
    ],
    physicsConcepts: [
      'Quá trình đẳng áp (Isobaric process)',
      'Định luật Charles V / T = const',
      'Độ không tuyệt đối (0 K = -273.15°C)',
      'Đường đẳng áp V(T)',
    ],
    formulas: [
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
    variables: {
      independent: ['Nhiệt độ tuyệt đối T (K)'],
      dependent: ['Thể tích khối khí V (L)', 'Tốc độ căn quân phương v_rms (m/s)'],
      controlled: ['Áp suất chất khí p (kPa) không đổi', 'Số mol khí n (mol) không đổi'],
    },
    requiredEquipment: ['Xi-lanh có pít-tông dịch chuyển tự do không ma sát', 'Nguồn điều chỉnh nhiệt độ T', 'Thước đo thể tích V'],
    difficulty: 'introductory',
    simulationComponent: 'IdealGasSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Khi tăng nhiệt độ tuyệt đối T, các phân tử chuyển động nhanh hơn; để giữ áp suất p không đổi, pít-tông tự dịch chuyển lên làm thể tích V tăng tỉ lệ thuận với T.',
      'Lưu ý bắt buộc sử dụng nhiệt độ tuyệt đối Kelvin: T(K) = t(°C) + 273.15.',
    ],
    assumptions: ['Pít-tông dịch chuyển không ma sát để duy trì áp suất khí luôn cân bằng với áp suất ngoài p.'],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương II: Khí lí tưởng', lesson: 'Bài 10: Định luật Charles' },
      { chapter: 'Chương 2: Khí lí tưởng', lesson: 'Bài 6: Định luật Boyle · Định luật Charles' },
      { chapter: 'Chủ đề 2: Khí lí tưởng', lesson: 'Định luật Charles (Quá trình đẳng áp)' },
      [
        'Khảo sát thực nghiệm và vận dụng hệ thức V₁/T₁ = V₂/T₂ của Định luật Charles.',
        'Phân tích đồ thị đẳng áp trong hệ tọa độ (V, T) và (V, t°C).',
      ]
    ),
    tags: ['Định luật Charles', 'Đẳng áp', 'Đồ thị V-T', 'Vật lý 12'],
  },
  {
    id: 'exp_17_ideal_gas_equation',
    slug: 'phuong-trinh-trang-thai-khi-ly-tuong-pv-nrt',
    number: 17,
    subjectId: 'ideal_gases',
    title: 'Phương trình trạng thái khí lý tưởng (PV = nRT) & Quá trình đẳng tích',
    titleVi: 'Phương trình trạng thái khí lý tưởng (PV = nRT) & Quá trình đẳng tích',
    titleEn: 'Ideal Gas Equation & Isochoric (Gay-Lussac) Explorer',
    description:
      'Công cụ giải và mô phỏng đồng bộ phương trình Clapeyron - Mendeleev PV = nRT: chọn đại lượng cần tìm (P, V, T, n) và chuyển đổi trực tiếp giữa 3 đồ thị Đẳng nhiệt p(V), Đẳng áp V(T) và Đẳng tích p(T) (Định luật Gay-Lussac).',
    shortDescription:
      'Công cụ giải và mô phỏng đồng bộ phương trình Clapeyron - Mendeleev PV = nRT: chọn đại lượng cần tìm (P, V, T, n) và chuyển đổi trực tiếp giữa 3 đồ thị Đẳng nhiệt p(V), Đẳng áp V(T) và Đẳng tích p(T) (Định luật Gay-Lussac).',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_ideal_gases',
    topicId: 'topic_g12_ideal_gas_equation_gay_lussac',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Thiết lập và vận dụng được phương trình trạng thái khí lý tưởng (p₁V₁)/T₁ = (p₂V₂)/T₂ và phương trình Clapeyron - Mendeleev pV = nRT.',
      'Suy ra và kiểm nghiệm được quá trình đẳng tích (Định luật Gay-Lussac: p/T = const khi V = const) từ phương trình trạng thái.',
      'Chuyển đổi và đọc được các đồ thị trạng thái trong cả 3 hệ tọa độ (p, V), (V, T) và (p, T).',
    ],
    physicsConcepts: [
      'Phương trình trạng thái khí lý tưởng (pV/T = const)',
      'Phương trình Clapeyron - Mendeleev pV = nRT',
      'Quá trình đẳng tích (Định luật Gay-Lussac p/T = const)',
      'Nội năng khí lý tưởng đơn nguyên tử U = (3/2)nRT',
    ],
    formulas: [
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
      {
        label: 'Quá trình đẳng tích (Gay-Lussac)',
        formula: 'p / T = const  ⇔  p₁ / T₁ = p₂ / T₂  (khi V = const)',
        meaning: 'Khi thể tích không đổi, áp suất tỉ lệ thuận với nhiệt độ tuyệt đối T (K)',
      },
    ],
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
      {
        label: 'Quá trình đẳng tích (Gay-Lussac)',
        formula: 'p / T = const  ⇔  p₁ / T₁ = p₂ / T₂  (khi V = const)',
        meaning: 'Khi thể tích không đổi, áp suất tỉ lệ thuận với nhiệt độ tuyệt đối T (K)',
      },
    ],
    variables: {
      independent: ['Ba trong bốn thông số trạng thái (p, V, T, n)', 'Khối lượng mol M (kg/mol)'],
      dependent: ['Thông số trạng thái thứ tư được giải tự động', 'Đồ thị p(V), V(T), p(T)'],
      controlled: ['Hằng số khí lý tưởng R = 8.314 J/(mol·K)'],
    },
    requiredEquipment: ['Buồng khí đa năng điều khiển p, V, T, n', 'Cảm biến áp suất, thể tích và nhiệt độ tuyệt đối'],
    difficulty: 'intermediate',
    simulationComponent: 'IdealGasSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Phương trình PV = nRT tổng hợp cả định luật Boyle (T = const), định luật Charles (p = const) và định luật Gay-Lussac (V = const).',
      'Trong quá trình đẳng tích (V = const), đường biểu diễn p(T) là đường thẳng đi qua gốc tọa độ tuyệt đối (0 K, 0 Pa).',
    ],
    assumptions: ['Khí tuân theo mô hình khí lý tưởng ở điều kiện áp suất vừa phải.'],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương II: Khí lí tưởng', lesson: 'Bài 11: Phương trình trạng thái của khí lí tưởng' },
      { chapter: 'Chương 2: Khí lí tưởng', lesson: 'Bài 7: Phương trình trạng thái của khí lí tưởng' },
      { chapter: 'Chủ đề 2: Khí lí tưởng', lesson: 'Phương trình trạng thái khí lí tưởng' },
      [
        'Vận dụng phương trình trạng thái khí lý tưởng và hệ thức đẳng tích p₁/T₁ = p₂/T₂.',
        'Biểu diễn các đẳng quá trình trên các hệ trục tọa độ (p, V), (V, T), (p, T).',
      ]
    ),
    tags: ['PV = nRT', 'Phương trình trạng thái', 'Định luật Gay-Lussac', 'Đẳng tích', 'Vật lý 12'],
  },

  // -------------------------------------------------------------------------
  // 7. MAGNETISM (Grade 12 — 3 Verified Experiments)
  // -------------------------------------------------------------------------
  {
    id: 'exp_18_bar_magnet',
    slug: 'tu-truong-cua-nam-cham-thang',
    number: 18,
    subjectId: 'magnetism',
    title: 'Từ trường của nam châm thẳng',
    titleVi: 'Từ trường của nam châm thẳng',
    titleEn: 'Magnetic Field of a Bar Magnet',
    description:
      'Xoay thanh nam châm thẳng (cực Bắc N - cực Nam S), quan sát mạng lưới đường sức từ khép kín và di chuyển kim la bàn thử để đo hướng và độ lớn cảm ứng từ B⃗.',
    shortDescription:
      'Xoay thanh nam châm thẳng (cực Bắc N - cực Nam S), quan sát mạng lưới đường sức từ khép kín và di chuyển kim la bàn thử để đo hướng và độ lớn cảm ứng từ B⃗.',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_magnetic_fields',
    topicId: 'topic_g12_bar_magnet_field_lines',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Xác định được chiều của đường sức từ bên ngoài nam châm (ra Bắc N, vào Nam S) và bên trong lòng nam châm (từ Nam S sang Bắc N), tạo thành đường cong khép kín.',
      'Sử dụng kim nam châm thử (la bàn) để xác định hướng của vectơ cảm ứng từ B⃗ tại các vị trí khác nhau quanh nam châm.',
      'Nhận biết được vùng từ trường mạnh (gần hai từ cực, đường sức mau) và vùng từ trường yếu (xa nam châm, đường sức thưa).',
    ],
    physicsConcepts: [
      'Từ trường (Magnetic field)',
      'Đường sức từ khép kín (Ra Bắc vào Nam)',
      'Vectơ cảm ứng từ B⃗',
      'Kim nam châm thử (Magnetic compass)',
    ],
    formulas: [
      {
        label: 'Quy tắc đường sức từ',
        formula: 'Ngoài nam châm: N → S  |  Trong lòng nam châm: S → N',
        meaning: 'Các đường sức từ luôn là những đường cong khép kín',
      },
      {
        label: 'Hướng của kim nam châm thử cân bằng',
        formula: 'Vectơ B⃗ tiếp tuyến với đường sức từ tại mọi điểm',
        meaning: 'Cực Bắc của kim la bàn luôn định hướng theo chiều của vectơ cảm ứng từ B⃗',
      },
    ],
    keyFormulas: [
      {
        label: 'Quy tắc đường sức từ',
        formula: 'Ngoài nam châm: N → S  |  Trong lòng nam châm: S → N',
        meaning: 'Các đường sức từ luôn là những đường cong khép kín',
      },
      {
        label: 'Hướng của kim nam châm thử cân bằng',
        formula: 'Vectơ B⃗ tiếp tuyến với đường sức từ tại mọi điểm',
        meaning: 'Cực Bắc của kim la bàn luôn định hướng theo chiều của vectơ cảm ứng từ B⃗',
      },
    ],
    variables: {
      independent: ['Góc xoay thanh nam châm (°)', 'Mômen từ của nam châm', 'Tọa độ La bàn thử (x, y) (m)'],
      dependent: ['Độ lớn cảm ứng từ |B⃗| (mT)', 'Góc định hướng của kim Bắc la bàn (°)'],
      controlled: ['Kích thước thanh nam châm thẳng 2L = 20 cm'],
    },
    requiredEquipment: ['Thanh nam châm thẳng có đánh dấu cực N - S', 'Kim nam châm thử (La bàn)', 'Cảm biến từ trường Hall (mT)'],
    difficulty: 'introductory',
    simulationComponent: 'MagnetismSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Từ trường là dạng vật chất tồn tại xung quanh nam châm hoặc dòng điện, tác dụng lực từ lên nam châm hay dòng điện khác đặt trong nó.',
      'Các đường sức từ là những đường cong khép kín (ra Bắc vào Nam ở bên ngoài và từ Nam sang Bắc ở bên trong nam châm).',
    ],
    assumptions: ['Mô hình lưỡng cực từ hữu hạn 2D trên mặt phẳng khảo sát, bỏ qua từ trường Trái Đất nền.'],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương III: Từ trường', lesson: 'Bài 14: Từ trường' },
      { chapter: 'Chương 3: Từ trường', lesson: 'Bài 9: Khái niệm từ trường' },
      { chapter: 'Chủ đề 3: Từ trường', lesson: 'Từ trường và đường sức từ' },
      [
        'Mô tả được từ phổ và các tính chất của đường sức từ quanh nam châm thẳng.',
        'Xác định được chiều của vectơ cảm ứng từ B⃗ bằng kim nam châm thử.',
      ]
    ),
    tags: ['Nam châm thẳng', 'Đường sức từ', 'La bàn thử từ trường', 'Vật lý 12'],
  },
  {
    id: 'exp_19_straight_wire_field',
    slug: 'tu-truong-cua-dong-dien-trong-day-dan-thang-dai',
    number: 19,
    subjectId: 'magnetism',
    title: 'Từ trường của dòng điện trong dây dẫn thẳng dài',
    titleVi: 'Từ trường của dòng điện trong dây dẫn thẳng dài',
    titleEn: 'Magnetic Field of a Straight Current-Carrying Wire',
    description:
      'Thay đổi cường độ dòng điện I, đảo chiều dòng điện (⊙ hoặc ⊗), áp dụng quy tắc nắm bàn tay phải và khảo sát sự suy giảm cảm ứng từ B(r) theo khoảng cách r.',
    shortDescription:
      'Thay đổi cường độ dòng điện I, đảo chiều dòng điện (⊙ hoặc ⊗), áp dụng quy tắc nắm bàn tay phải và khảo sát sự suy giảm cảm ứng từ B(r) theo khoảng cách r.',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_magnetic_fields',
    topicId: 'topic_g12_current_magnetic_field',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Xác định được hình dạng đường sức từ của dòng điện thẳng dài là các đường tròn đồng tâm vuông góc với dây dẫn.',
      'Vận dụng được quy tắc nắm bàn tay phải để xác định chiều đường sức từ và chiều vectơ cảm ứng từ B⃗.',
      'Tính được độ lớn cảm ứng từ B = 2×10⁻⁷ · I / r tại điểm cách dây dẫn một khoảng r.',
    ],
    physicsConcepts: [
      'Từ trường của dòng điện thẳng dài',
      'Quy tắc nắm bàn tay phải',
      'Cảm ứng từ B = 2×10⁻⁷·I/r',
    ],
    formulas: [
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
    variables: {
      independent: ['Cường độ dòng điện I (A)', 'Chiều dòng điện (⊙ hoặc ⊗)', 'Khoảng cách đến dây r (cm)'],
      dependent: ['Độ lớn cảm ứng từ B (μT)', 'Chiều đường sức từ (ngược / cùng chiều kim đồng hồ)'],
      controlled: ['Môi trường không khí μ ≈ 1'],
    },
    requiredEquipment: ['Dây dẫn thẳng dài xuyên qua tấm phẳng ngang', 'Nguồn dòng một chiều I (0..50 A)', 'Đầu dò cảm ứng từ Tesla kế'],
    difficulty: 'intermediate',
    simulationComponent: 'MagnetismSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Đường sức từ của dòng điện thẳng dài là các đường tròn đồng tâm có tâm nằm trên dây dẫn và vuông góc với dây dẫn.',
      'Độ lớn cảm ứng từ B tỉ lệ thuận với cường độ dòng điện I và tỉ lệ nghịch với khoảng cách r từ điểm khảo sát đến dây dẫn.',
    ],
    assumptions: ['Dây dẫn thẳng rất dài đặt trong không khí/chân không (μ ≈ 1).'],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương III: Từ trường', lesson: 'Bài 14: Từ trường · Bài 16: Từ trường của một số dạng dòng điện' },
      { chapter: 'Chương 3: Từ trường', lesson: 'Bài 9: Khái niệm từ trường · Bài 10: Lực từ và Cảm ứng từ' },
      { chapter: 'Chủ đề 3: Từ trường', lesson: 'Từ trường của dòng điện trong các dây dẫn có hình dạng đặc biệt' },
      [
        'Vận dụng quy tắc nắm bàn tay phải để xác định chiều đường sức từ của dòng điện thẳng.',
        'Khảo sát sự phụ thuộc của cảm ứng từ B vào dòng điện I và khoảng cách r.',
      ]
    ),
    tags: ['Dòng điện thẳng dài', 'Quy tắc nắm tay phải', 'Vật lý 12', 'Từ trường'],
  },
  {
    id: 'exp_20_loop_solenoid_field',
    slug: 'tu-truong-cua-vong-day-tron-va-ong-day-hinh-tru',
    number: 20,
    subjectId: 'magnetism',
    title: 'Từ trường của dòng điện trong vòng dây tròn và ống dây hình trụ',
    titleVi: 'Từ trường của dòng điện trong vòng dây tròn và ống dây hình trụ',
    titleEn: 'Magnetic Field of a Circular Loop and Solenoid',
    description:
      'Chuyển đổi linh hoạt giữa Khung dây tròn (B = 2π·10⁻⁷·NI/R) và Ống dây hình trụ Solenoid (B = 4π·10⁻⁷·(N/l)I), điều chỉnh số vòng dây N, dòng điện I, bán kính R, chiều dài ống l và khảo sát đồ thị B(x) dọc trục.',
    shortDescription:
      'Chuyển đổi linh hoạt giữa Khung dây tròn (B = 2π·10⁻⁷·NI/R) và Ống dây hình trụ Solenoid (B = 4π·10⁻⁷·(N/l)I), điều chỉnh số vòng dây N, dòng điện I, bán kính R, chiều dài ống l và khảo sát đồ thị B(x) dọc trục.',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_magnetic_fields',
    topicId: 'topic_g12_current_magnetic_field',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Xác định được chiều đường sức từ của vòng dây tròn và ống dây hình trụ mang dòng điện bằng quy tắc nắm bàn tay phải (hoặc quy tắc vào Nam ra Bắc).',
      'Tính được cảm ứng từ tại tâm khung dây tròn B = 2π×10⁻⁷·NI/R và trong lòng ống dây Solenoid B = 4π×10⁻⁷·(N/l)·I.',
      'Phân tích được sự phân bố cảm ứng từ B(x) dọc theo trục của vòng dây tròn và ống dây hữu hạn.',
    ],
    physicsConcepts: [
      'Từ trường của khung dây tròn mang dòng điện',
      'Từ trường đều trong lòng ống dây hình trụ (Solenoid)',
      'Mật độ vòng dây n = N/l',
      'Phân bố cảm ứng từ dọc trục B(x)',
    ],
    formulas: [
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
    variables: {
      independent: ['Chế độ (Khung dây tròn / Ống dây Solenoid)', 'Cường độ dòng điện I (A)', 'Số vòng dây N', 'Bán kính R hoặc Chiều dài ống l (cm)', 'Tọa độ dọc trục x (cm)'],
      dependent: ['Cảm ứng từ tại tâm B₀ (mT)', 'Cảm ứng từ dọc trục B(x) (mT)', 'Vị trí cực Bắc (N) và cực Nam (S)'],
      controlled: ['Độ từ thẩm của chân không μ₀ = 4π×10⁻⁷ T·m/A'],
    },
    requiredEquipment: ['Khung dây tròn nhiều vòng & Ống dây Solenoid', 'Nguồn điện một chiều điều chỉnh được I', 'Cảm biến từ trường trượt dọc trục Ox'],
    difficulty: 'intermediate',
    simulationComponent: 'MagnetismSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Tại tâm vòng dây tròn mang dòng điện, vectơ cảm ứng từ B⃗ vuông góc với mặt phẳng vòng dây và xác định theo quy tắc nắm bàn tay phải (hoặc vào Nam ra Bắc).',
      'Bên trong ống dây hình trụ dài (Solenoid), từ trường gần tâm là từ trường đều có các đường sức từ song song cách đều nhau dọc theo trục ống dây.',
    ],
    assumptions: ['Ống dây đặt trong không khí (lõi không từ tính, μ ≈ 1).'],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương III: Từ trường', lesson: 'Bài 14: Từ trường · Bài 16: Từ trường của một số dạng dòng điện' },
      { chapter: 'Chương 3: Từ trường', lesson: 'Bài 9: Khái niệm từ trường · Bài 10: Lực từ và Cảm ứng từ' },
      { chapter: 'Chủ đề 3: Từ trường', lesson: 'Từ trường của dòng điện trong vòng dây tròn và ống dây' },
      [
        'So sánh đường sức từ của khung dây tròn và ống dây hình trụ mang dòng điện với nam châm.',
        'Vận dụng công thức tính cảm ứng từ của vòng dây tròn và ống dây Solenoid.',
      ]
    ),
    tags: ['Vòng dây tròn', 'Ống dây Solenoid', 'Từ trường đều', 'Vật lý 12'],
  },
  // -------------------------------------------------------------------------
  // PHASE 1 EXPANSION: GRADE 10 CORE CURRICULUM EXPERIMENTS (#21 – #26)
  // -------------------------------------------------------------------------
  {
    id: 'exp_planned_g10_measurement_uncertainty',
    slug: 'do-luong-va-sai-so-phep-do-vat-ly',
    number: 21,
    subjectId: 'mechanics',
    title: 'Thực hành Đo lường và Xử lý sai số phép đo',
    titleVi: 'Thực hành Đo lường và Xử lý sai số phép đo',
    titleEn: 'Measurement, Significant Figures, and Experimental Uncertainty',
    description:
      'Mô phỏng thước kẹp Vernier, panme và đồng hồ hiện số; thực hành tính giá trị trung bình, sai số tuyệt đối ΔA, sai số tỉ đối δA và biểu diễn kết quả đo A = Ā ± ΔA.',
    shortDescription:
      'Mô phỏng thước kẹp Vernier, panme và đồng hồ hiện số; thực hành tính giá trị trung bình, sai số tuyệt đối ΔA, sai số tỉ đối δA và biểu diễn kết quả đo A = Ā ± ΔA.',
    grade: 10,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g10_measurement',
    topicId: 'topic_g10_measurement_errors',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Phân biệt được phép đo trực tiếp và phép đo gián tiếp; sai số hệ thống và sai số ngẫu nhiên.',
      'Tính được sai số tuyệt đối trung bình, sai số dụng cụ và sai số tỉ đối của phép đo.',
    ],
    physicsConcepts: ['Sai số tuyệt đối ΔA', 'Sai số tỉ đối δA', 'Chữ số có nghĩa'],
    formulas: [
      {
        label: 'Biểu diễn kết quả đo & Sai số tỉ đối',
        formula: 'A = Ā ± ΔA ,  δA = (ΔA / Ā) × 100%',
        meaning: 'ΔA = ΔĀ + ΔA_dc là tổng sai số ngẫu nhiên trung bình và sai số dụng cụ',
      },
    ],
    keyFormulas: [
      {
        label: 'Biểu diễn kết quả đo & Sai số tỉ đối',
        formula: 'A = Ā ± ΔA ,  δA = (ΔA / Ā) × 100%',
        meaning: 'ΔA = ΔĀ + ΔA_dc là tổng sai số ngẫu nhiên trung bình và sai số dụng cụ',
      },
    ],
    variables: {
      independent: ['Số lần đo lặp lại n', 'Độ chia nhỏ nhất của dụng cụ đo'],
      dependent: ['Giá trị trung bình Ā', 'Sai số tuyệt đối ΔA', 'Sai số tỉ đối δA (%)'],
      controlled: ['Điều kiện môi trường đo không đổi'],
    },
    requiredEquipment: ['Thước kẹp Vernier', 'Cổng quang điện & đồng hồ đo thời gian hiện số'],
    difficulty: 'introductory',
    simulationComponent: 'Grade10ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Mọi phép đo vật lý đều tồn tại sai số; lặp lại phép đo nhiều lần giúp giảm sai số ngẫu nhiên.',
    ],
    assumptions: ['Sai số dụng cụ thường lấy bằng một nửa hoặc một độ chia nhỏ nhất.'],
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chương I: Mở đầu', lesson: 'Bài 3: Thực hành tính sai số trong phép đo. Ghi kết quả đo' },
      { chapter: 'Chương 1: Mở đầu', lesson: 'Bài 3: Đơn vị và sai số trong Vật lí' },
      { chapter: 'Mở đầu', lesson: 'Sai số trong phép đo và cách biểu diễn kết quả đo' },
      ['Xác định được sai số tuyệt đối và sai số tỉ đối trong các phép đo trực tiếp và gián tiếp.']
    ),
    tags: ['Sai số phép đo', 'Mở đầu Vật lý 10', 'Thước kẹp'],
  },
  {
    id: 'exp_planned_g10_forces_equilibrium_moments',
    slug: 'tong-hop-luc-moment-luc-va-can-bang-vat-ran',
    number: 22,
    subjectId: 'mechanics',
    title: 'Tổng hợp hai lực đồng quy, Moment lực và Cân bằng vật rắn',
    titleVi: 'Tổng hợp hai lực đồng quy, Moment lực và Cân bằng vật rắn',
    titleEn: 'Force Composition, Torque, and Rigid Body Equilibrium',
    description:
      'Kiểm nghiệm quy tắc hình bình hành cho hai lực đồng quy và quy tắc moment lực M = F·d đối với thanh chắn có trục quay cố định.',
    shortDescription:
      'Kiểm nghiệm quy tắc hình bình hành cho hai lực đồng quy và quy tắc moment lực M = F·d đối với thanh chắn có trục quay cố định.',
    grade: 10,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g10_forces_equilibrium',
    topicId: 'topic_g10_torque_equilibrium',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Vận dụng được quy tắc hình bình hành để tìm hợp lực của hai lực đồng quy.',
      'Tính được moment lực M = F·d và vận dụng điều kiện cân bằng của vật có trục quay cố định.',
    ],
    physicsConcepts: ['Quy tắc hình bình hành', 'Moment lực M = F·d', 'Ngẫu lực', 'Cân bằng vật rắn'],
    formulas: [
      {
        label: 'Hợp lực đồng quy & Quy tắc Moment',
        formula: 'F² = F₁² + F₂² + 2F₁F₂cosα ,  ∑M_ngược = ∑M_cùng',
        meaning: 'Điều kiện cân bằng tịnh tiến (∑F⃗ = 0⃗) và cân bằng quay (∑M = 0)',
      },
    ],
    keyFormulas: [
      {
        label: 'Hợp lực đồng quy & Quy tắc Moment',
        formula: 'F² = F₁² + F₂² + 2F₁F₂cosα ,  ∑M_ngược = ∑M_cùng',
        meaning: 'Điều kiện cân bằng tịnh tiến (∑F⃗ = 0⃗) và cân bằng quay (∑M = 0)',
      },
    ],
    variables: {
      independent: ['Độ lớn lực F₁, F₂ (N)', 'Góc hợp bởi hai lực α (°)', 'Cánh tay đòn d₁, d₂ (m)'],
      dependent: ['Độ lớn hợp lực F (N)', 'Moment lực M (N·m)', 'Góc nghiêng thanh cân bằng'],
      controlled: ['Trục quay cố định không ma sát'],
    },
    requiredEquipment: ['Bảng tổng hợp lực với hai lực kế', 'Thanh thước có trục quay cố định và các quả nặng'],
    difficulty: 'intermediate',
    simulationComponent: 'Grade10ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Muốn cho một vật có trục quay cố định ở trạng thái cân bằng, tổng các moment lực có xu hướng làm vật quay theo chiều kim đồng hồ phải bằng tổng các moment lực làm vật quay ngược chiều kim đồng hồ.',
    ],
    assumptions: ['Thanh cứng nhẹ hoặc đồng chất có trọng tâm tại trục quay.'],
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chương III: Động lực học', lesson: 'Bài 21: Moment lực. Cân bằng của vật rắn · Bài 22: Thực hành tổng hợp lực' },
      { chapter: 'Chương 4: Moment lực. Điều kiện cân bằng', lesson: 'Bài 13: Tổng hợp lực · Bài 14: Moment lực và điều kiện cân bằng' },
      { chapter: 'Chủ đề 2: Lực và chuyển động', lesson: 'Tổng hợp và phân tích lực · Moment lực' },
      ['Thực nghiệm tổng hợp hai lực đồng quy và hai lực song song cùng chiều.']
    ),
    tags: ['Moment lực', 'Cân bằng vật rắn', 'Quy tắc hình bình hành', 'Vật lý 10'],
  },
  {
    id: 'exp_planned_g10_work_power_mechanical_energy',
    slug: 'cong-nang-luong-va-dinh-luat-bao-toan-co-nang',
    number: 23,
    subjectId: 'mechanics',
    title: 'Công, Công suất và Định luật Bảo toàn Cơ năng',
    titleVi: 'Công, Công suất và Định luật Bảo toàn Cơ năng',
    titleEn: 'Work, Power, and Conservation of Mechanical Energy',
    description:
      'Khảo sát sự chuyển hóa qua lại giữa động năng W_đ = ½mv² và thế năng trọng trường W_t = mgh trên máng trượt cong và con lắc.',
    shortDescription:
      'Khảo sát sự chuyển hóa qua lại giữa động năng W_đ = ½mv² và thế năng trọng trường W_t = mgh trên máng trượt cong và con lắc.',
    grade: 10,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g10_work_energy_power',
    topicId: 'topic_g10_mechanical_energy',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Tính được công A = F·s·cosα, công suất P = A/t, động năng W_đ và thế năng W_t.',
      'Kiểm nghiệm định luật bảo toàn cơ năng W = W_đ + W_t = const khi bỏ qua ma sát.',
    ],
    physicsConcepts: ['Công cơ học', 'Công suất', 'Động năng', 'Thế năng trọng trường', 'Bảo toàn cơ năng'],
    formulas: [
      {
        label: 'Cơ năng trong trọng trường',
        formula: 'W = W_đ + W_t = ½mv² + mgh = const',
        meaning: 'Khi chỉ chịu tác dụng của lực thế, cơ năng được bảo toàn',
      },
    ],
    keyFormulas: [
      {
        label: 'Cơ năng trong trọng trường',
        formula: 'W = W_đ + W_t = ½mv² + mgh = const',
        meaning: 'Khi chỉ chịu tác dụng của lực thế, cơ năng được bảo toàn',
      },
    ],
    variables: {
      independent: ['Độ cao thả vật h₀ (m)', 'Khối lượng m (kg)', 'Hệ số ma sát trên máng'],
      dependent: ['Động năng W_đ (J)', 'Thế năng W_t (J)', 'Cơ năng toàn phần W (J)'],
      controlled: ['Gia tốc trọng trường g'],
    },
    requiredEquipment: ['Máng trượt parabol / tàu lượn', 'Cảm biến vận tốc và độ cao'],
    difficulty: 'intermediate',
    simulationComponent: 'Grade10ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Trong quá trình vật chuyển động chỉ dưới tác dụng của trọng lực, động năng giảm bao nhiêu thì thế năng tăng bấy nhiêu và ngược lại.',
    ],
    assumptions: ['Mốc thế năng chọn tại mặt đất (h = 0).'],
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chương IV: Năng lượng, Công, Công suất', lesson: 'Bài 25: Động năng, Thế năng · Bài 26: Cơ năng và định luật bảo toàn cơ năng' },
      { chapter: 'Chương 5: Năng lượng', lesson: 'Bài 15: Năng lượng và công · Bài 17: Động năng và thế năng. Bảo toàn cơ năng' },
      { chapter: 'Chủ đề 3: Năng lượng', lesson: 'Công, Công suất, Động năng, Thế năng và Bảo toàn cơ năng' },
      ['Vận dụng định luật bảo toàn cơ năng để giải bài toán chuyển động trong trọng trường.']
    ),
    tags: ['Bảo toàn cơ năng', 'Động năng & Thế năng', 'Công suất', 'Vật lý 10'],
  },
  {
    id: 'exp_planned_g10_momentum_impulse_collisions',
    slug: 'dong-luong-va-va-cham-dan-hoi-va-cham-mem',
    number: 24,
    subjectId: 'mechanics',
    title: 'Định luật Bảo toàn Động lượng: Va chạm đàn hồi và Va chạm mềm',
    titleVi: 'Định luật Bảo toàn Động lượng: Va chạm đàn hồi và Va chạm mềm',
    titleEn: 'Conservation of Momentum: Elastic and Inelastic Collisions',
    description:
      'Mô phỏng va chạm trực diện giữa hai xe lăn có khối lượng m₁, m₂ và hệ số phục hồi e ∈ [0, 1]; kiểm chứng bảo toàn động lượng p⃗₁ + p⃗₂ = p⃗₁′ + p⃗₂′.',
    shortDescription:
      'Mô phỏng va chạm trực diện giữa hai xe lăn có khối lượng m₁, m₂ và hệ số phục hồi e ∈ [0, 1]; kiểm chứng bảo toàn động lượng p⃗₁ + p⃗₂ = p⃗₁′ + p⃗₂′.',
    grade: 10,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g10_momentum',
    topicId: 'topic_g10_momentum_collisions',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Tính được động lượng p⃗ = m·v⃗ và xung lượng của lực F⃗·Δt = Δp⃗.',
      'So sánh sự bảo toàn động lượng và sự biến thiên động năng trong va chạm đàn hồi và va chạm mềm.',
    ],
    physicsConcepts: ['Động lượng p⃗ = mv⃗', 'Xung lượng của lực', 'Va chạm đàn hồi', 'Va chạm mềm'],
    formulas: [
      {
        label: 'Định luật bảo toàn động lượng',
        formula: 'm₁v⃗₁ + m₂v⃗₂ = m₁v⃗₁′ + m₂v⃗₂′',
        meaning: 'Tổng động lượng của hệ cô lập được bảo toàn trước và sau va chạm',
      },
    ],
    keyFormulas: [
      {
        label: 'Định luật bảo toàn động lượng',
        formula: 'm₁v⃗₁ + m₂v⃗₂ = m₁v⃗₁′ + m₂v⃗₂′',
        meaning: 'Tổng động lượng của hệ cô lập được bảo toàn trước và sau va chạm',
      },
    ],
    variables: {
      independent: ['Khối lượng m₁, m₂ (kg)', 'Vận tốc trước va chạm v₁, v₂ (m/s)', 'Loại va chạm (Đàn hồi / Mềm)'],
      dependent: ['Vận tốc sau va chạm v₁′, v₂′ (m/s)', 'Động lượng tổng cộng p (kg·m/s)', 'Động năng tiêu hao ΔW_đ (J)'],
      controlled: ['Đường ray đệm khí nằm ngang không ma sát'],
    },
    requiredEquipment: ['Băng đệm khí nằm ngang', 'Hai xe trượt có lò xo cản hoặc khóa dính', 'Hai cổng quang điện'],
    difficulty: 'intermediate',
    simulationComponent: 'Grade10ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Động lượng luôn được bảo toàn trong mọi loại va chạm của hệ kín, nhưng động năng chỉ bảo toàn trong va chạm tuyệt đối đàn hồi.',
    ],
    assumptions: ['Thời gian va chạm rất ngắn, bỏ qua ma sát với mặt sàn.'],
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chương V: Động lượng', lesson: 'Bài 28: Động lượng · Bài 29: Định luật bảo toàn động lượng · Bài 30: Thực hành xác định động lượng' },
      { chapter: 'Chương 6: Động lượng', lesson: 'Bài 18: Động lượng và định luật bảo toàn động lượng · Bài 19: Các loại va chạm' },
      { chapter: 'Chủ đề 4: Động lượng', lesson: 'Động lượng, định luật bảo toàn động lượng và va chạm' },
      ['Thực nghiệm kiểm chứng định luật bảo toàn động lượng trước và sau va chạm.']
    ),
    tags: ['Động lượng', 'Va chạm đàn hồi & mềm', 'Vật lý 10'],
  },
  {
    id: 'exp_planned_g10_circular_motion_centripetal',
    slug: 'chuyen-dong-tron-deu-va-luc-huong-tam',
    number: 25,
    subjectId: 'mechanics',
    title: 'Động học và Động lực học Chuyển động tròn đều (Lực hướng tâm)',
    titleVi: 'Động học và Động lực học Chuyển động tròn đều (Lực hướng tâm)',
    titleEn: 'Uniform Circular Motion and Centripetal Force',
    description:
      'Khảo sát mối liên hệ giữa tốc độ dài v, tốc độ góc ω, bán kính R, gia tốc hướng tâm a_ht = v²/R và lực hướng tâm F_ht = mω²R.',
    shortDescription:
      'Khảo sát mối liên hệ giữa tốc độ dài v, tốc độ góc ω, bán kính R, gia tốc hướng tâm a_ht = v²/R và lực hướng tâm F_ht = mω²R.',
    grade: 10,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g10_circular_motion',
    topicId: 'topic_g10_circular_motion',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Đổi được đơn vị góc độ và radian; tính được tốc độ góc ω, chu kỳ T, tần số f và tốc độ dài v = ωR.',
      'Xác định được hướng và độ lớn của gia tốc hướng tâm a_ht và lực hướng tâm F_ht.',
    ],
    physicsConcepts: ['Tốc độ góc ω (rad/s)', 'Gia tốc hướng tâm a_ht', 'Lực hướng tâm F_ht = mv²/R'],
    formulas: [
      {
        label: 'Gia tốc & Lực hướng tâm',
        formula: 'a_ht = v² / R = ω²R ,  F_ht = m · v² / R',
        meaning: 'Vectơ gia tốc và lực hướng tâm luôn hướng vào tâm quỹ đạo tròn',
      },
    ],
    keyFormulas: [
      {
        label: 'Gia tốc & Lực hướng tâm',
        formula: 'a_ht = v² / R = ω²R ,  F_ht = m · v² / R',
        meaning: 'Vectơ gia tốc và lực hướng tâm luôn hướng vào tâm quỹ đạo tròn',
      },
    ],
    variables: {
      independent: ['Khối lượng m (kg)', 'Bán kính quỹ đạo R (m)', 'Tốc độ góc ω (rad/s)'],
      dependent: ['Tốc độ dài v (m/s)', 'Gia tốc hướng tâm a_ht (m/s²)', 'Lực hướng tâm F_ht (N)'],
      controlled: ['Quỹ đạo tròn phẳng ngang'],
    },
    requiredEquipment: ['Bàn quay ly tâm có điều tốc', 'Cảm biến lực hướng tâm & đo tốc độ vòng quay'],
    difficulty: 'introductory',
    simulationComponent: 'Grade10ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Lực hướng tâm không phải là một loại lực mới mà là hợp lực của các lực thực tế tác dụng lên vật gây ra gia tốc hướng tâm.',
    ],
    assumptions: ['Vật chuyển động tròn với tốc độ dài không đổi.'],
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chương VI: Chuyển động tròn', lesson: 'Bài 31: Động học của chuyển động tròn đều · Bài 32: Lực hướng tâm và gia tốc hướng tâm' },
      { chapter: 'Chương 7: Chuyển động tròn', lesson: 'Bài 20: Động học chuyển động tròn · Bài 21: Động lực học chuyển động tròn' },
      { chapter: 'Chủ đề 5: Chuyển động tròn', lesson: 'Chuyển động tròn đều và lực hướng tâm' },
      ['Vận dụng biểu thức lực hướng tâm để giải thích xe qua khúc cua và vệ tinh nhân tạo.']
    ),
    tags: ['Chuyển động tròn đều', 'Lực hướng tâm', 'Vật lý 10'],
  },
  {
    id: 'exp_planned_g10_hooke_elastic_hydrostatic',
    slug: 'bien-dang-cua-vat-ran-va-dinh-luat-hooke',
    number: 26,
    subjectId: 'mechanics',
    title: 'Biến dạng của vật rắn và Định luật Hooke của lò xo',
    titleVi: 'Biến dạng của vật rắn và Định luật Hooke của lò xo',
    titleEn: "Deformation of Solids and Hooke's Law",
    description:
      'Treo các quả nặng m vào lò xo có độ cứng k để khảo sát độ biến dạng Δl, vẽ đồ thị F_đh(Δl) và xác định giới hạn đàn hồi.',
    shortDescription:
      'Treo các quả nặng m vào lò xo có độ cứng k để khảo sát độ biến dạng Δl, vẽ đồ thị F_đh(Δl) và xác định giới hạn đàn hồi.',
    grade: 10,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g10_deformation_elasticity',
    topicId: 'topic_g10_hooke_law',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Phân biệt được biến dạng đàn hồi và biến dạng dẻo; nêu được khái niệm giới hạn đàn hồi.',
      'Phát biểu và vận dụng được Định luật Hooke F_đh = k·|Δl|.',
    ],
    physicsConcepts: ['Biến dạng kéo và biến dạng nén', 'Độ cứng lò xo k (N/m)', 'Định luật Hooke'],
    formulas: [
      {
        label: 'Định luật Hooke & Cân bằng tĩnh',
        formula: 'F_đh = k · |Δl| ,  Δl_cb = m · g / k',
        meaning: 'Trong giới hạn đàn hồi, độ lớn lực đàn hồi tỉ lệ thuận với độ biến dạng',
      },
    ],
    keyFormulas: [
      {
        label: 'Định luật Hooke & Cân bằng tĩnh',
        formula: 'F_đh = k · |Δl| ,  Δl_cb = m · g / k',
        meaning: 'Trong giới hạn đàn hồi, độ lớn lực đàn hồi tỉ lệ thuận với độ biến dạng',
      },
    ],
    variables: {
      independent: ['Khối lượng gia trọng treo m (kg)', 'Độ cứng lò xo k (N/m)'],
      dependent: ['Độ giãn lò xo Δl (cm)', 'Lực đàn hồi F_đh (N)', 'Thế năng đàn hồi W_t = ½k(Δl)²'],
      controlled: ['Chiều dài tự nhiên l₀ của lò xo'],
    },
    requiredEquipment: ['Giá treo lò xo có thước thẳng milimét', 'Bộ lò xo có độ cứng k khác nhau', 'Hộp quả nặng chuẩn'],
    difficulty: 'introductory',
    simulationComponent: 'Grade10ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Đồ thị biểu diễn sự phụ thuộc của lực đàn hồi F_đh vào độ biến dạng Δl trong giới hạn đàn hồi là một đoạn thẳng đi qua gốc tọa độ có hệ số góc bằng độ cứng k.',
    ],
    assumptions: ['Khối lượng lò xo không đáng kể, biến dạng nằm trong giới hạn đàn hồi.'],
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chương VII: Biến dạng của vật rắn', lesson: 'Bài 33: Biến dạng của vật rắn' },
      { chapter: 'Chương 8: Biến dạng của vật rắn', lesson: 'Bài 22: Biến dạng của vật rắn. Đặc tính của lò xo · Bài 23: Định luật Hooke' },
      { chapter: 'Chủ đề 6: Biến dạng của vật rắn', lesson: 'Biến dạng cơ và Định luật Hooke' },
      ['Tìm mối liên hệ tuyến tính giữa lực đàn hồi và độ biến dạng của lò xo.']
    ),
    tags: ['Định luật Hooke', 'Lực đàn hồi', 'Độ cứng lò xo', 'Vật lý 10'],
  },
  // ==========================================================================
  // PHASE 2 IMPLEMENTED GRADE 11 CORE CURRICULUM EXPERIMENTS (#27 – #30)
  // ==========================================================================
  {
    id: 'exp_planned_g11_harmonic_oscillations',
    slug: 'dao-dong-dieu-hoa-con-lac-lo-xo-va-con-lac-don',
    number: 27,
    subjectId: 'mechanics',
    title: 'Dao động điều hòa của Con lắc lò xo và Con lắc đơn',
    titleVi: 'Dao động điều hòa của Con lắc lò xo và Con lắc đơn',
    titleEn: 'Simple Harmonic Motion: Spring-Mass System and Simple Pendulum',
    description:
      'Khảo sát phương trình x(t) = A·cos(ωt + φ), v(t) = -Aω·sin(ωt + φ), a(t) = -ω²x(t), sự lệch pha giữa li độ - vận tốc - gia tốc và sự chuyển hóa bảo toàn cơ năng W = W_đ + W_t = ½kA² (kèm chế độ so sánh dao động tắt dần).',
    shortDescription:
      'Khảo sát phương trình x = A·cos(ωt + φ), sự lệch pha giữa x, v, a và sự chuyển hóa động năng - thế năng trong dao động điều hòa.',
    grade: 11,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g11_harmonic_oscillations',
    topicId: 'topic_g11_shm_pendulum_spring',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Viết và đọc được đồ thị li độ x(t), vận tốc v(t), gia tốc a(t) = -ω²x của dao động điều hòa.',
      'Vận dụng được công thức tần số góc và chu kỳ của con lắc lò xo ω = √(k/m), T = 2π√(m/k) và con lắc đơn góc nhỏ ω = √(g/L), T = 2π√(L/g).',
      'Phân tích được sự chuyển hóa tuần hoàn giữa động năng E_k = ½mv² và thế năng E_p = ½kx² cùng định luật bảo toàn cơ năng E = ½kA².',
    ],
    physicsConcepts: [
      'Dao động điều hòa x(t) = Acos(ωt + φ)',
      'Con lắc lò xo T = 2π√(m/k)',
      'Con lắc đơn góc nhỏ T = 2π√(L/g)',
      'Bảo toàn cơ năng dao động E = E_k + E_p = ½kA²',
    ],
    formulas: [
      {
        label: 'Phương trình Động học Dao động điều hòa',
        formula: 'x(t) = A·cos(ωt + φ) ,  v(t) = -Aω·sin(ωt + φ) ,  a(t) = -ω²·x(t)',
        meaning: 'Vận tốc sớm pha π/2 so với li độ; gia tốc ngược pha (lệch pha π) so với li độ và luôn hướng về vị trí cân bằng',
      },
      {
        label: 'Tần số góc & Chu kỳ (Con lắc lò xo & Con lắc đơn)',
        formula: 'ω_lx = √(k / m) ,  T_lx = 2π√(m / k)  |  ω_đơn = √(g / L) ,  T_đơn = 2π√(L / g)',
        meaning: 'Chu kỳ con lắc đơn dao động góc nhỏ (α₀ ≤ 10°) chỉ phụ thuộc chiều dài L và gia tốc rơi tự do g, không phụ thuộc khối lượng m',
      },
      {
        label: 'Động năng, Thế năng & Cơ năng Dao động',
        formula: 'E_p = ½ k x² ,  E_k = ½ m v² ,  E = E_p + E_k = ½ k A² = ½ m ω² A²',
        meaning: 'Khi bỏ qua ma sát, cơ năng được bảo toàn; động năng và thế năng biến thiên tuần hoàn với tần số f_nl = 2f (chu kỳ T/2)',
      },
    ],
    keyFormulas: [
      {
        label: 'Phương trình & Chu kỳ dao động',
        formula: 'x = A·cos(ωt + φ) ,  T_lx = 2π√(m/k) ,  T_đơn = 2π√(L/g)',
        meaning: 'Chu kỳ con lắc đơn chỉ phụ thuộc chiều dài L và g, không phụ thuộc khối lượng m',
      },
      {
        label: 'Bảo toàn cơ năng dao động',
        formula: 'E = E_p(t) + E_k(t) = ½ k x² + ½ m v² = ½ k A² = hằng số',
        meaning: 'Cơ năng tỉ lệ với bình phương biên độ dao động A²',
      },
    ],
    variables: {
      independent: [
        'Hệ dao động (Con lắc lò xo / Con lắc đơn)',
        'Biên độ A (cm)',
        'Độ cứng lò xo k (N/m) hoặc chiều dài dây L (m)',
        'Khối lượng vật nặng m (kg)',
        'Gia tốc trọng trường g (m/s²) & Pha ban đầu φ (rad)',
      ],
      dependent: [
        'Tần số góc ω (rad/s), Chu kỳ T (s), Tần số f (Hz)',
        'Li độ x(t), Vận tốc v(t), Gia tốc a(t), Lực kéo về F_kv(t)',
        'Động năng E_k(t), Thế năng E_p(t) và Cơ năng toàn phần E (J)',
      ],
      controlled: [
        'Giới hạn đàn hồi tuyến tính của lò xo và điều kiện góc lệch nhỏ α₀ ≤ 10° đối với con lắc đơn',
      ],
    },
    requiredEquipment: [
      'Con lắc lò xo ngang/đứng với bộ quả nặng chuẩn m',
      'Con lắc đơn thay đổi được chiều dài dây treo L',
      'Cảm biến vị trí - vận tốc quang học và phần mềm đồ thị thời gian thực',
    ],
    difficulty: 'intermediate',
    simulationComponent: 'Grade11ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Dao động điều hòa là dao động trong đó li độ của vật là một hàm côsin (hay sin) của thời gian: x(t) = A·cos(ωt + φ).',
      'Vận tốc v(t) = x\'(t) = -Aω·sin(ωt + φ) sớm pha π/2 so với li độ và đạt cực đại v_max = ωA tại vị trí cân bằng (x = 0).',
      'Gia tốc a(t) = v\'(t) = -ω²x(t) luôn ngược dấu với li độ, hướng về vị trí cân bằng và đạt độ lớn cực đại a_max = ω²A tại hai vị trí biên (x = ±A).',
      'Động năng E_k và thế năng E_p chuyển hóa lẫn nhau với tần số góc 2ω (tần số 2f, chu kỳ T/2), nhưng tổng cơ năng E = E_k + E_p = ½kA² luôn không đổi khi không có lực cản.',
    ],
    assumptions: [
      'Lò xo nhẹ lý tưởng tuân theo định luật Hooke tuyến tính trong toàn bộ phạm vi biên độ A.',
      'Con lắc đơn dao động với góc lệch cực đại nhỏ (α₀ ≤ 10° hay 0.1745 rad) để xấp xỉ sin(α) ≈ α (rad) đảm bảo dao động điều hòa.',
      'Chế độ chuẩn bỏ qua mọi lực ma sát và sức cản không khí (có nút bật/tắt lực cản b để so sánh dao động tắt dần).',
    ],
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chương I: Dao động', lesson: 'Bài 1–5: Dao động điều hòa, Động năng và thế năng trong dao động điều hòa' },
      { chapter: 'Chương 1: Dao động', lesson: 'Bài 1–4: Mô tả dao động, Phương trình dao động điều hòa, Năng lượng dao động' },
      { chapter: 'Chủ đề 1: Dao động', lesson: 'Dao động điều hòa và Năng lượng trong dao động điều hòa' },
      ['Phân tích được đồ thị li độ, vận tốc, gia tốc và năng lượng của dao động điều hòa.']
    ),
    tags: ['Dao động điều hòa', 'Con lắc lò xo', 'Con lắc đơn', 'Cơ năng dao động', 'Vật lý 11'],
  },
  {
    id: 'exp_planned_g11_sound_waves',
    slug: 'song-co-va-do-toc-do-truyen-am',
    number: 28,
    subjectId: 'waves',
    title: 'Sự truyền sóng cơ, Tốc độ truyền âm và Cộng hưởng sóng dừng âm học',
    titleVi: 'Sự truyền sóng cơ, Tốc độ truyền âm và Cộng hưởng sóng dừng âm học',
    titleEn: 'Mechanical Sound Waves, Speed of Sound, and Standing-Wave Acoustic Resonance',
    description:
      'Khảo sát sự truyền sóng dọc (nén - dãn) của sóng âm trong các môi trường (Không khí theo nhiệt độ v ≈ 331 + 0.6·T_C, Nước, Thép, Chân không), quan hệ v = fλ và điều kiện sóng dừng cộng hưởng trên dây / ống khí hai đầu hở (f_n = nv/2L) và ống khí một đầu kín - một đầu hở (f_n = (2n-1)v/4L).',
    shortDescription:
      'Quan sát sóng dọc, đo tốc độ truyền âm v = fλ theo nhiệt độ/môi trường và khảo sát họa âm cộng hưởng trong ống khí hở - kín.',
    grade: 11,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g11_mechanical_waves_sound',
    topicId: 'topic_g11_sound_waves_measurement',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Phân biệt phương dao động của phần tử môi trường và phương truyền sóng trong sóng dọc và sóng ngang; giải thích vì sao sóng âm không truyền được trong chân không.',
      'Vận dụng được công thức v = f·λ = λ/T và sự phụ thuộc tốc độ truyền âm trong không khí vào nhiệt độ v ≈ 331 + 0.6·T_C (m/s).',
      'So sánh điều kiện cộng hưởng sóng dừng trên dây hai đầu cố định / ống khí hai đầu hở f_n = n·v/(2L) với ống khí một đầu kín - một đầu hở f_n = (2n-1)·v/(4L).',
    ],
    physicsConcepts: [
      'Sóng dọc (biến dạng nén - dãn) & Sóng ngang',
      'Liên hệ Tốc độ - Tần số - Bước sóng v = f·λ',
      'Tốc độ âm trong không khí v ≈ 331 + 0.6·T_C',
      'Cộng hưởng âm học & Họa âm trong ống khí',
    ],
    formulas: [
      {
        label: 'Liên hệ Bước sóng - Tốc độ - Tần số & Phương trình sóng',
        formula: 'v = f · λ = λ / T ,  k = 2π / λ ,  y(x,t) = A·cos(kx - ωt + φ)',
        meaning: 'Bước sóng λ là quãng đường sóng truyền đi được trong một chu kỳ T = 1/f',
      },
      {
        label: 'Tốc độ truyền âm trong không khí theo nhiệt độ',
        formula: 'v_khí ≈ 331 + 0.6 · T_C  (m/s)',
        meaning: 'T_C là nhiệt độ không khí tính theo °C (ở 20°C thì v ≈ 343 m/s; trong chân không v = 0 m/s)',
      },
      {
        label: 'Tần số họa âm cộng hưởng (Hai đầu cố định/hở vs Một đầu kín - một đầu hở)',
        formula: 'f_n(2 đầu) = n · v / (2L)  (n = 1,2,3...)  |  f_n(1 kín 1 hở) = (2n - 1) · v / (4L)',
        meaning: 'Ống hai đầu hở có đủ các họa âm bậc nguyên; ống một đầu kín một đầu hở chỉ cộng hưởng ở các họa âm bậc lẻ (1, 3, 5...)',
      },
    ],
    keyFormulas: [
      {
        label: 'Liên hệ Bước sóng - Tốc độ - Tần số',
        formula: 'v = f · λ = λ / T ,  v_khí ≈ 331 + 0.6·T_C',
        meaning: 'Bước sóng là quãng đường sóng truyền đi được trong một chu kỳ T',
      },
      {
        label: 'Tần số cộng hưởng sóng dừng',
        formula: 'f_n = n·v/(2L) (hai đầu cố định/hở) ,  f_n = (2n-1)·v/(4L) (một đầu kín - một đầu hở)',
        meaning: 'Xác định vị trí các nút sóng (N) và bụng sóng (A) dọc theo chiều dài L',
      },
    ],
    variables: {
      independent: [
        'Tần số nguồn âm f (Hz) & Biên độ dao động A (mm)',
        'Môi trường truyền âm (Không khí, Nước, Thép, Chân không) & Nhiệt độ không khí T_C (°C)',
        'Chiều dài ống cộng hưởng / dây L (m), Điều kiện biên & Bậc mode n',
      ],
      dependent: [
        'Tốc độ truyền âm v (m/s), Chu kỳ T (ms), Bước sóng λ (m), Số sóng k (rad/m)',
        'Tần số cơ bản f₁ (Hz), Tần số cộng hưởng f_n (Hz), Số nút sóng (N) và Số bụng sóng (A)',
      ],
      controlled: ['Áp suất khí quyển tiêu chuẩn và tính đồng nhất của môi trường truyền sóng'],
    },
    requiredEquipment: [
      'Máy phát âm tần kết nối loa phát và micro thu âm',
      'Dao động ký điện tử (Oscilloscope) đo chu kỳ T và biên độ tín hiệu',
      'Ống trụ cộng hưởng âm học có pít-tông thay đổi chiều dài cột khí L',
    ],
    difficulty: 'introductory',
    simulationComponent: 'Grade11ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Sóng âm là những biến dạng cơ học lan truyền trong môi trường đàn hồi (rắn, lỏng, khí) và hoàn toàn không truyền được trong chân không.',
      'Trong chất khí và chất lỏng, sóng âm là sóng dọc gồm các miền nén (áp suất cực đại) và miền dãn (áp suất cực tiểu) xen kẽ cách nhau λ/2.',
      'Trong ống cộng hưởng hai đầu hở (hoặc dây hai đầu cố định), chiều dài L bằng một số nguyên lần nửa bước sóng: L = n·(λ/2) ⇒ f_n = n·v/(2L).',
      'Trong ống cộng hưởng một đầu kín (nút dao động) và một đầu hở (bụng dao động), chiều dài L bằng một số lẻ lần một phần tư bước sóng: L = (2n-1)·(λ/4) ⇒ f_n = (2n-1)·v/(4L).',
    ],
    assumptions: [
      'Môi trường truyền âm đồng tính, đẳng hướng và không hấp thụ mất mát năng lượng dọc ống.',
      'Bỏ qua hiệu chỉnh đầu ống (end correction ΔL ≈ 0.6·r) trong mô hình ống cộng hưởng lý tưởng.',
    ],
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chương II: Sóng', lesson: 'Bài 8: Mô tả sóng · Bài 9: Sóng ngang, sóng dọc · Bài 10: Thực hành đo tần số sóng âm' },
      { chapter: 'Chương 2: Sóng', lesson: 'Bài 5: Sóng và sự truyền sóng · Bài 6: Các đặc trưng vật lí của sóng · Bài 10: Thực hành đo tốc độ truyền âm' },
      { chapter: 'Chủ đề 2: Sóng', lesson: 'Mô tả sóng · Sóng âm và thực hành đo tốc độ truyền âm' },
      ['Xác định được tần số, bước sóng, tốc độ truyền âm và điều kiện cộng hưởng âm học.']
    ),
    tags: ['Sóng âm', 'Dao động ký', 'Sóng dọc', 'Cộng hưởng âm', 'Vật lý 11'],
  },
  {
    id: 'exp_planned_g11_em_waves_spectrum',
    slug: 'thang-song-dien-tu-va-giao-thoa-anh-sang-young',
    number: 29,
    subjectId: 'waves',
    title: 'Sóng điện từ, Thang sóng điện từ, Năng lượng Photon và Giao thoa khe Young',
    titleVi: 'Sóng điện từ, Thang sóng điện từ, Năng lượng Photon và Giao thoa khe Young',
    titleEn: 'Electromagnetic Waves, EM Spectrum, Photon Energy, and Young Double-Slit Interference',
    description:
      'Khảo sát cấu trúc sóng ngang của sóng điện từ (E ⊥ B ⊥ c, đồng pha, E₀ = cB₀), hệ thức c = fλ, năng lượng lượng tử E = hf = hc/λ trên toàn bộ 7 miền thang sóng điện từ và giao thoa ánh sáng đơn sắc khe Young i = λD/a.',
    shortDescription:
      'Khảo sát sóng điện từ (E ⊥ B ⊥ c), 7 vùng thang sóng điện từ, năng lượng photon E = hf và giao thoa khe Young i = λD/a.',
    grade: 11,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g11_electromagnetic_waves',
    topicId: 'topic_g11_em_waves_young_slit',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Mô tả được sóng điện từ là sóng ngang có vectơ cường độ điện trường E, vectơ cảm ứng từ B và vectơ vận tốc truyền sóng c đôi một vuông góc (E ⊥ B ⊥ c) và dao động cùng pha (E₀ = c·B₀).',
      'Phân loại được 7 vùng trong thang sóng điện từ theo thứ tự bước sóng / tần số và tính được năng lượng photon E = hf = hc/λ (theo J và eV).',
      'Vận dụng được công thức khoảng vân giao thoa khe Young i = λD/a trong vùng ánh sáng nhìn thấy (380 nm – 760 nm).',
    ],
    physicsConcepts: [
      'Sóng điện từ ngang (E ⊥ B ⊥ c, E₀ = cB₀)',
      'Thang sóng điện từ 7 miền (Radio → Gamma)',
      'Năng lượng lượng tử Photon E = hf = hc/λ',
      'Giao thoa khe Young i = λD/a',
    ],
    formulas: [
      {
        label: 'Liên hệ Bước sóng - Tần số & Biên độ Điện - Từ trường trong chân không',
        formula: 'c = f · λ ≈ 2.9979×10⁸ m/s ,  E₀ = c · B₀',
        meaning: 'Trong chân không, mọi sóng điện từ đều truyền với tốc độ ánh sáng c; E(x,t) và B(x,t) luôn đồng pha và vuông góc nhau',
      },
      {
        label: 'Năng lượng Photon lượng tử (Planck – Einstein)',
        formula: 'E = h · f = (h · c) / λ   (h = 6.626×10⁻³⁴ J·s , 1 eV = 1.602×10⁻¹⁹ J)',
        meaning: 'Tần số f càng lớn (bước sóng λ càng ngắn từ Radio đến tia Gamma) thì năng lượng mỗi photon càng lớn',
      },
      {
        label: 'Khoảng vân giao thoa ánh sáng đơn sắc khe Young',
        formula: 'i = (λ · D) / a ,  x_sáng(k) = k · i ,  x_tối(k) = (k + 0.5) · i',
        meaning: 'a là khoảng cách hai khe (mm), D là khoảng cách từ hai khe đến màn quan sát (m)',
      },
    ],
    keyFormulas: [
      {
        label: 'Hệ thức Sóng điện từ & Năng lượng Photon',
        formula: 'c = f · λ ,  E₀ = c · B₀ ,  E_photon = h · f = hc / λ',
        meaning: 'Liên hệ giữa tần số, bước sóng, biên độ trường và năng lượng photon',
      },
      {
        label: 'Khoảng vân giao thoa Young',
        formula: 'i = (λ · D) / a ,  x_k = k · i',
        meaning: 'a là khoảng cách hai khe (mm), D là khoảng cách từ hai khe đến màn (m)',
      },
    ],
    variables: {
      independent: [
        'Tần số sóng điện từ f (Hz) hoặc Bước sóng λ (m / nm)',
        'Vùng bức xạ trên thang sóng điện từ (Radio, Vi ba, Hồng ngoại, Khả kiến, Tử ngoại, Tia X, Tia Gamma)',
        'Biên độ điện trường E₀ (V/m), Khoảng cách hai khe a (mm) & Khoảng cách màn D (m)',
      ],
      dependent: [
        'Biên độ cảm ứng từ B₀ = E₀/c (T), Chu kỳ T (s), Số sóng k (rad/m)',
        'Năng lượng photon E (J và eV)',
        'Khoảng vân giao thoa Young i (mm) và vị trí các vân sáng/tối',
      ],
      controlled: ['Truyền sóng trong chân không / không khí với tốc độ c = 2.99792458×10⁸ m/s'],
    },
    requiredEquipment: [
      'Mô hình 3D phân cực sóng điện từ trực giao E - B - c',
      'Bộ phổ kế thang sóng điện từ từ sóng vô tuyến đến tia Gamma',
      'Nguồn laser đơn sắc khả kiến, màn chắn hai khe Young a và màn quan sát D',
    ],
    difficulty: 'intermediate',
    simulationComponent: 'Grade11ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Khác với sóng cơ học, sóng điện từ lan truyền được trong chân không với tốc độ cực đại c ≈ 2.9979×10⁸ m/s.',
      'Sóng điện từ là sóng ngang: tại mọi điểm trong không gian, vectơ cường độ điện trường E và vectơ cảm ứng từ B luôn vuông góc với nhau và vuông góc với phương truyền sóng (tam diện thuận E, B, c), đồng thời dao động cùng pha: E/E₀ = B/B₀.',
      'Thang sóng điện từ sắp xếp theo chiều bước sóng giảm dần (tần số và năng lượng photon E = hf tăng dần): Sóng vô tuyến → Sóng vi ba → Tia hồng ngoại → Ánh sáng nhìn thấy (380–760 nm) → Tia tử ngoại → Tia X → Tia Gamma.',
    ],
    assumptions: [
      'Sóng điện từ phẳng đơn sắc lan truyền trong chân không đồng tính, đẳng hướng.',
      'Trong thí nghiệm giao thoa khe Young, khoảng cách hai khe a rất nhỏ so với khoảng cách tới màn D (a ≪ D).',
    ],
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chương II: Sóng', lesson: 'Bài 11: Sóng điện từ · Bài 12: Giao thoa sóng · Bài 14: Thực hành đo bước sóng ánh sáng' },
      { chapter: 'Chương 2: Sóng', lesson: 'Bài 7: Sóng điện từ · Bài 8: Giao thoa sóng' },
      { chapter: 'Chủ đề 2: Sóng', lesson: 'Sóng điện từ và Giao thoa ánh sáng' },
      ['So sánh các vùng trong thang sóng điện từ và xác định bước sóng ánh sáng bằng giao thoa khe Young.']
    ),
    tags: ['Sóng điện từ', 'Thang sóng điện từ', 'Năng lượng Photon', 'Giao thoa khe Young', 'Vật lý 11'],
  },
  {
    id: 'exp_planned_g11_capacitor_charge_discharge',
    slug: 'tu-dien-nang-luong-tu-dien-va-mach-nap-xa-rc',
    number: 30,
    subjectId: 'electric_fields',
    title: 'Tụ điện phẳng, Ghép tụ điện và Quá trình Nạp - Xả tụ điện trong Mạch RC',
    titleVi: 'Tụ điện phẳng, Ghép tụ điện và Quá trình Nạp - Xả tụ điện trong Mạch RC',
    titleEn: 'Parallel-Plate Capacitor, Capacitor Networks, and RC Circuit Charging/Discharging',
    description:
      'Khảo sát hằng số thời gian τ = RC, quy luật biến thiên hàm mũ của điện áp V_C(t), điện tích Q(t) = C·V_C(t), dòng điện I(t) và năng lượng điện trường E_C(t) = ½C·V_C(t)² trong quá trình nạp và xả tụ điện qua điện trở R.',
    shortDescription:
      'Khảo sát hằng số thời gian τ = RC, đường cong nạp/xả V_C(t), I(t), Q(t) và năng lượng điện trường E_C = ½CV_C².',
    grade: 11,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g11_capacitors',
    topicId: 'topic_g11_capacitors_energy',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Vận dụng được công thức Q = C·V_C, điện dung tụ phẳng C = ε_r·ε₀·S/d và công thức ghép tụ điện nối tiếp, song song.',
      'Phân tích được quá trình nạp tụ V_C(t) = V_s(1 - e^(-t/RC)), I(t) = (V_s/R)e^(-t/RC) và xả tụ V_C(t) = V₀e^(-t/RC), I(t) = -(V₀/R)e^(-t/RC) theo hằng số thời gian τ = RC.',
      'Tính được năng lượng điện trường tích trữ trong tụ điện E_C(t) = ½C·V_C(t)² = Q(t)²/(2C).',
    ],
    physicsConcepts: [
      'Hằng số thời gian mạch RC (τ = R·C)',
      'Đường cong hàm mũ Nạp & Xả tụ điện V_C(t), I(t), Q(t)',
      'Ghép tụ điện nối tiếp & song song',
      'Năng lượng điện trường E_C = ½C·V_C²',
    ],
    formulas: [
      {
        label: 'Hằng số thời gian & Phương trình Nạp tụ điện (V₀ = 0)',
        formula: 'τ = R · C ,  V_C(t) = V_s·(1 - e^(-t/RC)) ,  Q(t) = C·V_C(t) ,  I(t) = (V_s/R)·e^(-t/RC)',
        meaning: 'Sau thời gian t = 1τ, tụ nạp được 63.21% điện áp nguồn; sau t = 5τ tụ đạt 99.33% (coi như nạp đầy)',
      },
      {
        label: 'Phương trình Xả tụ điện qua điện trở R',
        formula: 'V_C(t) = V₀ · e^(-t/RC) ,  Q(t) = C·V₀·e^(-t/RC) ,  I(t) = - (V₀ / R) · e^(-t/RC)',
        meaning: 'Dòng điện xả ngược chiều dòng nạp (dấu trừ) và giảm dần về 0 theo hàm mũ e^(-t/τ)',
      },
      {
        label: 'Năng lượng điện trường & Điện dung tương đương bộ tụ',
        formula: 'E_C(t) = ½ C · V_C(t)² = Q(t)² / (2C)  |  C_∥ = C₁ + C₂ ,  1/C_nt = 1/C₁ + 1/C₂',
        meaning: 'Năng lượng tụ điện tích trữ trong điện trường giữa hai bản tụ',
      },
    ],
    keyFormulas: [
      {
        label: 'Quá trình Nạp & Xả tụ điện RC',
        formula: 'τ = R·C ,  V_nạp(t) = V_s(1 - e^(-t/τ)) ,  V_xả(t) = V₀·e^(-t/τ)',
        meaning: 'Hằng số thời gian τ = RC quyết định tốc độ nạp và phóng điện của tụ',
      },
      {
        label: 'Điện tích & Năng lượng tụ điện',
        formula: 'Q(t) = C · V_C(t) ,  E_C(t) = ½ C · V_C(t)² = Q(t)² / (2C)',
        meaning: 'Năng lượng tụ điện chính là năng lượng điện trường giữa hai bản tụ',
      },
    ],
    variables: {
      independent: [
        'Chế độ mạch (Nạp tụ Charging / Xả tụ Discharging)',
        'Điện áp nguồn một chiều V_s (V) & Điện áp ban đầu trên tụ V₀ (V)',
        'Điện trở hạn dòng R (Ω) & Điện dung tụ điện C (μF)',
        'Cấu hình ghép tụ (Tụ đơn, Song song C₁∥C₂, Nối tiếp C₁ nt C₂)',
      ],
      dependent: [
        'Hằng số thời gian τ = R·C_bộ (s)',
        'Điện áp tức thời V_C(t) (V), Điện tích Q(t) (μC), Dòng điện I(t) (mA)',
        'Năng lượng điện trường tức thời E_C(t) (mJ)',
      ],
      controlled: ['Hiệu điện thế giới hạn định mức của tụ điện và nhiệt độ điện trở R'],
    },
    requiredEquipment: [
      'Bộ tụ điện chuẩn C₁, C₂ và tụ điện phẳng thay đổi khoảng cách bản tụ d',
      'Nguồn điện một chiều ổn áp V_s, điện trở mẫu R và khóa chuyển mạch 2 vị trí (Nạp / Xả)',
      'Cảm biến điện áp - dòng điện kết nối đồ thị theo dõi mốc τ, 2τ, 3τ, 4τ, 5τ',
    ],
    difficulty: 'intermediate',
    simulationComponent: 'Grade11ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Khi đóng khóa K sang vị trí Nạp, dòng điện I(t) có giá trị lớn nhất lúc đầu I₀ = (V_s - V₀)/R rồi giảm dần theo hàm mũ khi điện tích trên bản tụ tăng lên.',
      'Hằng số thời gian τ = R·C là khoảng thời gian để điện áp trên tụ đạt tới 1 - e⁻¹ ≈ 63.21% giá trị xác lập khi nạp, hoặc giảm xuống còn e⁻¹ ≈ 36.79% giá trị ban đầu khi xả.',
      'Sau khoảng thời gian t ≈ 5τ, quá trình quá độ coi như kết thúc (V_C đạt 99.33% V_s khi nạp hoặc giảm còn 0.67% V₀ khi xả).',
    ],
    assumptions: [
      'Tụ điện lý tưởng có điện trở cách điện vô cùng lớn (không có dòng điện rò qua lớp điện môi).',
      'Điện trở dây nối và điện trở trong của nguồn DC không đáng kể so với điện trở R của mạch.',
    ],
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chương III: Điện trường', lesson: 'Bài 21: Tụ điện' },
      { chapter: 'Chương 3: Điện trường', lesson: 'Bài 14: Tụ điện · Bài 15: Năng lượng và ứng dụng của tụ điện' },
      { chapter: 'Chủ đề 3: Điện trường', lesson: 'Tụ điện và năng lượng tụ điện' },
      ['Khảo sát quá trình nạp - xả tụ điện, tính điện dung tương đương, điện tích và năng lượng tụ điện.']
    ),
    tags: ['Tụ điện', 'Mạch RC', 'Hằng số thời gian τ = RC', 'Năng lượng điện trường', 'Vật lý 11'],
  },
  {
    id: 'exp_planned_g12_faraday_induction',
    slug: 'hien-tuong-cam-ung-dien-tu-dinh-luat-faraday-va-lenz',
    number: 31,
    subjectId: 'magnetism',
    title: 'Hiện tượng Cảm ứng điện từ — Định luật Lenz, Định luật Faraday & Máy phát AC',
    titleVi: 'Hiện tượng Cảm ứng điện từ — Định luật Lenz, Định luật Faraday & Máy phát AC',
    titleEn: "Electromagnetic Induction — Faraday's Law, Lenz's Law & AC Generator",
    description:
      'Khảo sát từ thông Φ = BA·cosθ, suất điện động cảm ứng Faraday e_c = -N·ΔΦ/Δt, quy tắc chống lại sự biến thiên từ thông theo Định luật Lenz (khi dịch chuyển nam châm hoặc thay đổi B, A, θ) và nguyên lý khung dây quay đều trong máy phát điện xoay chiều e(t) = NBAω·sin(ωt + φ₀).',
    shortDescription:
      'Khảo sát từ thông Φ = BA·cosθ, suất điện động cảm ứng Faraday e_c = -N·ΔΦ/Δt, chiều dòng điện cảm ứng theo Định luật Lenz và máy phát điện xoay chiều.',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_electromagnetic_induction',
    topicId: 'topic_g12_faraday_lenz_induction',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Tính được từ thông Φ = B·A·cosθ qua một vòng dây và từ thông toàn phần Ψ = N·Φ qua cuộn dây N vòng.',
      'Vận dụng được Định luật Faraday e_c = -N·ΔΦ/Δt và Định luật Lenz (từ trường cảm ứng B⃗_c chống lại sự biến thiên từ thông ΔΦ chứ không nhất thiết ngược chiều từ trường ngoài B⃗).',
      'Phân tích được sự lệch pha π/2 giữa từ thông Φ(t) = BA·cos(ωt) và suất điện động e(t) = NBAω·sin(ωt) trong máy phát điện xoay chiều.',
    ],
    physicsConcepts: [
      'Từ thông Φ = B·A·cosθ (Wb)',
      'Định luật cảm ứng điện từ Faraday e_c = -N·dΦ/dt',
      'Định luật Lenz về chiều dòng điện cảm ứng',
      'Máy phát điện xoay chiều E₀ = N·B·A·ω',
    ],
    formulas: [
      {
        label: 'Từ thông & Định luật Faraday – Lenz',
        formula: 'Φ = B · A · cosθ ,  e_c = - N · (ΔΦ / Δt) ,  i_c = e_c / R',
        meaning: 'Dấu trừ (-) biểu thị Định luật Lenz: dòng điện cảm ứng chống lại sự biến thiên từ thông sinh ra nó',
      },
      {
        label: 'Suất điện động Máy phát điện xoay chiều',
        formula: 'Φ(t) = B·A·cos(ωt + φ₀)  ⇒  e(t) = N·B·A·ω·sin(ωt + φ₀) ,  E_rms = E₀ / √2',
        meaning: 'E₀ = N·B·A·ω là suất điện động cực đại khi khung dây quay đều với tốc độ góc ω',
      },
    ],
    keyFormulas: [
      {
        label: 'Từ thông & Định luật Faraday – Lenz',
        formula: 'Φ = B · A · cosθ ,  e_c = - N · (ΔΦ / Δt) ,  i_c = e_c / R',
        meaning: 'Dấu trừ (-) biểu thị Định luật Lenz: dòng điện cảm ứng chống lại sự biến thiên từ thông sinh ra nó',
      },
      {
        label: 'Suất điện động Máy phát điện xoay chiều',
        formula: 'Φ(t) = B·A·cos(ωt + φ₀)  ⇒  e(t) = N·B·A·ω·sin(ωt + φ₀) ,  E_rms = E₀ / √2',
        meaning: 'E₀ = N·B·A·ω là suất điện động cực đại khi khung dây quay đều với tốc độ góc ω',
      },
    ],
    variables: {
      independent: [
        'Chế độ khảo sát (Biến thiên bậc thang ΔΦ/Δt · Dịch chuyển nam châm v · Máy phát xoay chiều ω)',
        'Số vòng dây N, diện tích vòng dây A (m²), cảm ứng từ B (T), góc hợp bởi pháp tuyến và từ trường θ (°)',
        'Thời gian biến thiên Δt (s), vận tốc nam châm v (m/s) hoặc tần số quay f (Hz)',
      ],
      dependent: [
        'Từ thông Φ₁, Φ₂, độ biến thiên từ thông ΔΦ (Wb) và tốc độ biến thiên ΔΦ/Δt (Wb/s)',
        'Suất điện động cảm ứng e_c (V), cường độ dòng điện cảm ứng i_c (A) và điện lượng dịch chuyển Δq (C)',
        'Chiều từ trường cảm ứng B⃗_c (ngược chiều B⃗ khi |Φ| tăng, cùng chiều B⃗ khi |Φ| giảm)',
      ],
      controlled: ['Điện trở tổng của cuộn dây và mạch ngoài R (Ω)'],
    },
    requiredEquipment: [
      'Cuộn dây dẫn N vòng nối với điện kế nhạy G có vạch số 0 ở giữa',
      'Thanh nam châm vĩnh cửu N-S có giá trượt đo tốc độ dịch chuyển v',
      'Mô hình khung dây quay đều trong từ trường đều kèm dao động ký hiển thị Φ(t) và e(t)',
    ],
    difficulty: 'intermediate',
    simulationComponent: 'Grade12ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Từ thông qua diện tích A đặt trong từ trường đều B⃗ được xác định bởi Φ = B·A·cosθ, trong đó θ là góc tạo bởi vectơ pháp tuyến n̂ và vectơ cảm ứng từ B⃗.',
      'Theo Định luật Lenz, dòng điện cảm ứng xuất hiện trong mạch kín có chiều sao cho từ trường cảm ứng B⃗_c do nó sinh ra có tác dụng chống lại sự biến thiên của từ thông qua mạch: khi |Φ| tăng thì B⃗_c ngược chiều B⃗; khi |Φ| giảm thì B⃗_c cùng chiều B⃗; khi ΔΦ = 0 thì e_c = 0.',
      'Trong máy phát điện xoay chiều, khi khung dây quay đều với tần số góc ω = 2πf, từ thông Φ(t) và suất điện động cảm ứng e(t) biến thiên điều hòa cùng tần số nhưng lệch pha nhau góc π/2.',
    ],
    assumptions: [
      'Từ trường xuyên qua tiết diện khung dây được coi là đều tại mỗi thời điểm khảo sát.',
      'Bỏ qua độ tự cảm riêng của cuộn dây khi khảo sát suất điện động cảm ứng cơ bản theo Định luật Faraday.',
    ],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương III: Từ trường', lesson: 'Bài 16: Từ thông. Hiện tượng cảm ứng điện từ · Bài 17: Máy phát điện xoay chiều' },
      { chapter: 'Chương 3: Từ trường', lesson: 'Bài 12: Hiện tượng cảm ứng điện từ' },
      { chapter: 'Chủ đề 3: Từ trường', lesson: 'Từ thông và Hiện tượng cảm ứng điện từ' },
      ['Xác định được chiều dòng điện cảm ứng theo Định luật Lenz và tính độ lớn suất điện động cảm ứng theo Định luật Faraday.']
    ),
    tags: ['Cảm ứng điện từ', 'Định luật Faraday & Lenz', 'Từ thông', 'Máy phát điện AC', 'Vật lý 12'],
  },
  {
    id: 'exp_planned_g12_ac_rlc_circuit',
    slug: 'dai-luong-dac-trung-dong-dien-xoay-chieu-va-may-bien-ap',
    number: 32,
    subjectId: 'electric_circuits',
    title: 'Dòng điện xoay chiều (AC) & Mạch RLC mắc nối tiếp — Cộng hưởng điện',
    titleVi: 'Dòng điện xoay chiều (AC) & Mạch RLC mắc nối tiếp — Cộng hưởng điện',
    titleEn: 'Alternating Current (AC) & Series RLC Circuit — Electrical Resonance',
    description:
      'Khảo sát các đại lượng đặc trưng của dòng điện xoay chiều (U = U₀/√2, I = I₀/√2), mạch RLC mắc nối tiếp (cảm kháng Z_L = ωL, dung kháng Z_C = 1/(ωC), tổng trở Z, độ lệch pha tanφ = (Z_L - Z_C)/R), giản đồ vectơ Fresnel, cộng hưởng điện f₀ = 1/(2π√(LC)) và hệ số công suất cosφ.',
    shortDescription:
      'Khảo sát giá trị hiệu dụng AC, mạch RLC nối tiếp (Z_L, Z_C, Z, φ), giản đồ pha Fresnel, cộng hưởng điện ω₀ = 1/√(LC) và công suất P = UIcosφ.',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_alternating_current',
    topicId: 'topic_g12_ac_generator_transformer',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Phân biệt được giá trị tức thời u(t), i(t), giá trị cực đại U₀, I₀ và giá trị hiệu dụng U = U₀/√2, I = I₀/√2.',
      'Tính được cảm kháng Z_L = ωL, dung kháng Z_C = 1/(ωC), tổng trở Z = √(R² + (Z_L - Z_C)²) và độ lệch pha φ giữa điện áp và dòng điện.',
      'Khảo sát hiện tượng cộng hưởng điện khi Z_L = Z_C (f₀ = 1/(2π√(LC))), lúc đó Z_min = R, I_max = U/R, cosφ = 1 và P_max = U²/R.',
    ],
    physicsConcepts: [
      'Giá trị hiệu dụng U = U₀/√2, I = I₀/√2',
      'Cảm kháng Z_L = ωL & Dung kháng Z_C = 1/(ωC)',
      'Tổng trở Z & Độ lệch pha tanφ = (Z_L - Z_C)/R',
      'Cộng hưởng điện ω₀ = 1/√(LC) & Hệ số công suất cosφ = R/Z',
    ],
    formulas: [
      {
        label: 'Tổng trở & Định luật Ohm cho đoạn mạch RLC nối tiếp',
        formula: 'Z_L = ωL ,  Z_C = 1/(ωC) ,  Z = √(R² + (Z_L - Z_C)²) ,  I = U / Z',
        meaning: 'Tổng trở Z phụ thuộc vào tần số góc ω = 2πf của dòng điện xoay chiều',
      },
      {
        label: 'Độ lệch pha, Cộng hưởng điện & Công suất tiêu thụ',
        formula: 'tanφ = (Z_L - Z_C)/R ,  ω₀ = 1/√(LC) ,  P = U·I·cosφ = I²·R',
        meaning: 'Khi Z_L = Z_C xảy ra cộng hưởng điện: φ = 0, cosφ = 1, I_max = U/R và P_max = U²/R',
      },
    ],
    keyFormulas: [
      {
        label: 'Tổng trở & Định luật Ohm cho đoạn mạch RLC nối tiếp',
        formula: 'Z_L = ωL ,  Z_C = 1/(ωC) ,  Z = √(R² + (Z_L - Z_C)²) ,  I = U / Z',
        meaning: 'Tổng trở Z phụ thuộc vào tần số góc ω = 2πf của dòng điện xoay chiều',
      },
      {
        label: 'Độ lệch pha, Cộng hưởng điện & Công suất tiêu thụ',
        formula: 'tanφ = (Z_L - Z_C)/R ,  ω₀ = 1/√(LC) ,  P = U·I·cosφ = I²·R',
        meaning: 'Khi Z_L = Z_C xảy ra cộng hưởng điện: φ = 0, cosφ = 1, I_max = U/R và P_max = U²/R',
      },
    ],
    variables: {
      independent: [
        'Điện áp hiệu dụng nguồn xoay chiều U (V) và tần số f (Hz)',
        'Điện trở thuần R (Ω), độ tự cảm cuộn dây thuần cảm L (H) và điện dung tụ điện C (μF)',
      ],
      dependent: [
        'Cảm kháng Z_L (Ω), dung kháng Z_C (Ω), tổng trở Z (Ω) và cường độ hiệu dụng I (A)',
        'Điện áp hiệu dụng thành phần U_R, U_L, U_C (V) và độ lệch pha φ (°)',
        'Hệ số công suất cosφ, công suất tiêu thụ P (W) và công suất biểu kiến S = U·I (VA)',
      ],
      controlled: ['Cuộn cảm coi như thuần cảm (r_dây = 0 Ω) và tụ điện lý tưởng không rò'],
    },
    requiredEquipment: [
      'Nguồn phát tín hiệu xoay chiều điều chỉnh được tần số f và điện áp hiệu dụng U',
      'Hộp điện trở mẫu R, cuộn cảm thuần L và bộ tụ điện C',
      'Dao động ký 2 tia hiển thị đồng thời u(t), i(t), giản đồ pha Fresnel và đường cong cộng hưởng I(f)',
    ],
    difficulty: 'intermediate',
    simulationComponent: 'Grade12ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Trong mạch RLC mắc nối tiếp, dòng điện tức thời i(t) qua cả 3 phần tử là như nhau; điện áp u_R cùng pha với i, u_L sớm pha π/2 so với i, và u_C trễ pha π/2 so với i.',
      'Điện áp hiệu dụng hai đầu mạch thỏa mãn U = √(U_R² + (U_L - U_C)²). Mạch có tính cảm kháng (u sớm pha hơn i) khi Z_L > Z_C, tính dung kháng (u trễ pha hơn i) khi Z_L < Z_C.',
      'Khi tần số dòng điện bằng tần số riêng f₀ = 1/(2π√(LC)), cảm kháng bằng dung kháng (Z_L = Z_C): tổng trở đạt cực tiểu Z_min = R, dòng điện hiệu dụng đạt cực đại I_max = U/R, u cùng pha với i (φ = 0, cosφ = 1).',
    ],
    assumptions: [
      'Các phần tử R, L, C là tuyến tính và lý tưởng (cuộn dây thuần cảm không có điện trở trong).',
    ],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương III: Từ trường', lesson: 'Bài 17: Máy phát điện xoay chiều · Chuyên đề 12.1: Dòng điện xoay chiều' },
      { chapter: 'Chương 3: Từ trường', lesson: 'Bài 13: Đại cương về dòng điện xoay chiều' },
      { chapter: 'Chủ đề 3: Từ trường', lesson: 'Đại cương về dòng điện xoay chiều và Mạch RLC nối tiếp' },
      ['Tính được cảm kháng, dung kháng, tổng trở, độ lệch pha, công suất và khảo sát hiện tượng cộng hưởng điện.']
    ),
    tags: ['Dòng điện xoay chiều', 'Mạch RLC nối tiếp', 'Cộng hưởng điện', 'Hệ số công suất cosφ', 'Vật lý 12'],
  },
  {
    id: 'exp_planned_g12_nuclear_decay',
    slug: 'vat-ly-hat-nhan-nang-luong-lien-ket-va-dinh-luat-phong-xa',
    number: 33,
    subjectId: 'thermal_physics',
    title: 'Cấu trúc Hạt nhân, Độ hụt khối, Năng lượng liên kết & Định luật Phóng xạ',
    titleVi: 'Cấu trúc Hạt nhân, Độ hụt khối, Năng lượng liên kết & Định luật Phóng xạ',
    titleEn: 'Nuclear Structure, Binding Energy & Radioactive Decay Law',
    description:
      'Khảo sát thành phần hạt nhân (Z proton, N = A - Z neutron), tính độ hụt khối Δm, năng lượng liên kết riêng W_lk/A, các phương trình phân rã α, β⁻, β⁺, γ bảo toàn số khối và điện tích, và mô phỏng quy luật phóng xạ hàm mũ N(t) = N₀·2^(-t/T₁/₂) so sánh với thống kê ngẫu nhiên.',
    shortDescription:
      'Tính độ hụt khối Δm, năng lượng liên kết riêng W_lk/A, bảo toàn số nucleon/điện tích trong phân rã α, β, γ và định luật phóng xạ N(t) = N₀·2^(-t/T₁/₂).',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_nuclear_physics',
    topicId: 'topic_g12_nuclear_radioactivity',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Xác định được cấu tạo hạt nhân (số proton Z, số neutron N = A - Z), tính độ hụt khối Δm = Z·m_p + (A - Z)·m_n - m_X và năng lượng liên kết riêng ε = W_lk / A.',
      'Viết đúng phương trình phân rã α, β⁻, β⁺, γ tuân theo định luật bảo toàn số nucleon (số khối A) và bảo toàn điện tích (nguyên tử số Z).',
      'Vận dụng được định luật phóng xạ N(t) = N₀·2^(-t/T₁/₂) = N₀·e^(-λt), độ phóng xạ H(t) = λN(t) và phân biệt kỳ vọng hàm mũ tất định với dao động thống kê ngẫu nhiên.',
    ],
    physicsConcepts: [
      'Độ hụt khối Δm & Năng lượng liên kết W_lk = Δm·c²',
      'Năng lượng liên kết riêng W_lk / A (MeV/nucleon)',
      'Định luật bảo toàn số khối A và điện tích Z trong phân rã α, β⁻, β⁺, γ',
      'Chu kỳ bán rã T₁/₂, hằng số phóng xạ λ = ln2/T₁/₂ & Độ phóng xạ H (Bq)',
    ],
    formulas: [
      {
        label: 'Độ hụt khối & Năng lượng liên kết hạt nhân',
        formula: 'Δm = Z·m_p + (A - Z)·m_n - m_X ,  W_lk = Δm · 931.5 MeV ,  ε = W_lk / A',
        meaning: 'Hạt nhân có năng lượng liên kết riêng ε = W_lk/A càng lớn thì càng bền vững (cực đại ở vùng ⁵⁶Fe ≈ 8.79 MeV/nucleon)',
      },
      {
        label: 'Định luật Phóng xạ & Độ phóng xạ',
        formula: 'N(t) = N₀ · 2^(-t / T₁/₂) = N₀ · e^(-λt) ,  λ = ln2 / T₁/₂ ,  H(t) = λ · N(t)',
        meaning: 'Phóng xạ là quá trình biến đổi hạt nhân tự phát, ngẫu nhiên và tuân theo quy luật thống kê hàm mũ',
      },
    ],
    keyFormulas: [
      {
        label: 'Độ hụt khối & Năng lượng liên kết hạt nhân',
        formula: 'Δm = Z·m_p + (A - Z)·m_n - m_X ,  W_lk = Δm · 931.5 MeV ,  ε = W_lk / A',
        meaning: 'Hạt nhân có năng lượng liên kết riêng ε = W_lk/A càng lớn thì càng bền vững (cực đại ở vùng ⁵⁶Fe ≈ 8.79 MeV/nucleon)',
      },
      {
        label: 'Định luật Phóng xạ & Độ phóng xạ',
        formula: 'N(t) = N₀ · 2^(-t / T₁/₂) = N₀ · e^(-λt) ,  λ = ln2 / T₁/₂ ,  H(t) = λ · N(t)',
        meaning: 'Phóng xạ là quá trình biến đổi hạt nhân tự phát, ngẫu nhiên và tuân theo quy luật thống kê hàm mũ',
      },
    ],
    variables: {
      independent: [
        'Đồng vị hạt nhân chuẩn (¹⁴C, ¹³¹I, ²¹⁰Po, ⁶⁰Co, ²²Na, ⁹⁹ᵐTc, ²³⁸U, ⁴He, ⁵⁶Fe)',
        'Số hạt nhân ban đầu N₀, Thời gian phân rã t và Kích thước mẫu thống kê Monte Carlo M',
      ],
      dependent: [
        'Độ hụt khối Δm (amu), Năng lượng liên kết W_lk (MeV) và Năng lượng liên kết riêng W_lk/A (MeV/nucleon)',
        'Hạt nhân con (Z\', A\'), Số hạt nhân còn lại N(t), Số hạt đã phân rã ΔN(t) và Độ phóng xạ H(t) (Bq)',
      ],
      controlled: ['Hằng số phóng xạ λ = ln2 / T₁/₂ đặc trưng cho từng đồng vị, độc lập với nhiệt độ và áp suất'],
    },
    requiredEquipment: [
      'Mô hình đồng vị phóng xạ ảo an toàn giáo dục (không liên quan vật liệu hay quy trình nguy hiểm)',
      'Ống đếm xung phóng xạ Geiger-Müller mô phỏng thống kê hạt',
      'Bảng tra cứu khối lượng hạt nhân và năng lượng liên kết riêng chuẩn GDPT 2018',
    ],
    difficulty: 'intermediate',
    simulationComponent: 'Grade12ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Khối lượng của một hạt nhân luôn nhỏ hơn tổng khối lượng của các nucleon tạo thành nó một lượng bằng độ hụt khối Δm = Z·m_p + (A - Z)·m_n - m_X. Năng lượng tối thiểu cần để tách hạt nhân thành các nucleon riêng rẽ là năng lượng liên kết W_lk = Δm·c².',
      'Trong mọi quá trình phân rã phóng xạ (α, β⁻, β⁺, γ), tổng số nucleon A và tổng điện tích Z luôn được bảo toàn.',
      'Định luật phóng xạ N(t) = N₀·2^(-t/T₁/₂) mô tả giá trị trung bình thống kê khi số hạt nhân N₀ rất lớn; với một tập hợp số lượng hạt nhỏ, số hạt còn lại tại mỗi thời điểm dao động ngẫu nhiên quanh đường cong lý thuyết.',
    ],
    assumptions: [
      'Mô phỏng thuần túy phục vụ giáo dục vật lý phổ thông với các nguyên tắc an toàn bức xạ (thời gian, khoảng cách, che chắn).',
    ],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chương IV: Vật lí hạt nhân', lesson: 'Bài 21: Cấu trúc hạt nhân · Bài 22: Năng lượng liên kết · Bài 23: Hiện tượng phóng xạ' },
      { chapter: 'Chương 4: Vật lí hạt nhân', lesson: 'Bài 14: Hạt nhân và năng lượng liên kết · Bài 15: Sự phóng xạ' },
      { chapter: 'Chủ đề 4: Vật lí hạt nhân', lesson: 'Cấu tạo hạt nhân, năng lượng liên kết và hiện tượng phóng xạ' },
      ['Vận dụng được hệ thức Einstein E = mc² và định luật phóng xạ trong định tuổi cổ vật và y học hạt nhân.']
    ),
    tags: ['Vật lý hạt nhân', 'Độ hụt khối', 'Năng lượng liên kết', 'Phóng xạ', 'Chu kỳ bán rã', 'Vật lý 12'],
  },
  {
    id: 'exp_planned_g12_photoelectric_quantum',
    slug: 'hien-tuong-quang-dien-ngoai-va-thuyet-luong-tu-anh-sang',
    number: 34,
    subjectId: 'waves',
    title: 'Hiện tượng Quang điện ngoài & Thuyết Lượng tử Ánh sáng Einstein',
    titleVi: 'Hiện tượng Quang điện ngoài & Thuyết Lượng tử Ánh sáng Einstein',
    titleEn: 'Photoelectric Effect & Einstein Photon Quantum Theory',
    description:
      'Chiếu chùm sáng đơn sắc có tần số f (bước sóng λ) vào tế bào quang điện chân không với các kim loại catốt (Cs, K, Na, Ca, Zn, Cu, Pt); khảo sát giới hạn quang điện λ₀ = hc/W₀, phương trình Einstein hf = W₀ + K_max, hiệu điện thế hãm eU_s = K_max và sự phụ thuộc tách biệt của K_max vào tần số f còn dòng quang điện bão hòa I_bh vào cường độ sáng.',
    shortDescription:
      'Khảo sát tế bào quang điện chân không, phương trình Einstein hf = W₀ + K_max, hiệu điện thế hãm U_s và vai trò của tần số f so với cường độ sáng.',
    grade: 12,
    area: 'core',
    supportedAreas: ['core', 'free-exploration'],
    knowledgeStrand: 'g12_quantum_physics',
    topicId: 'topic_g12_photoelectric_effect',
    curriculumVersion: 'GDPT-2018',
    learningObjectives: [
      'Nêu được giả thuyết lượng tử năng lượng Planck và thuyết photon của Einstein (ε = hf = hc/λ).',
      'Giải thích được điều kiện xảy ra hiện tượng quang điện ngoài f ≥ f₀ (hay λ ≤ λ₀ = hc/W₀): khi f < f₀ thì không có quang electron bứt ra dù cường độ sáng lớn đến đâu.',
      'Vận dụng được phương trình Einstein hf = W₀ + K_max = W₀ + eU_s và phân biệt rõ: tần số f quyết định động năng cực đại K_max (và U_s), còn cường độ sáng quyết định dòng quang điện bão hòa I_bh (khi f ≥ f₀).',
    ],
    physicsConcepts: [
      'Lượng tử năng lượng Photon ε = hf = hc/λ',
      'Công thoát W₀ & Giới hạn quang điện λ₀ = hc/W₀',
      'Phương trình quang điện Einstein hf = W₀ + K_max',
      'Hiệu điện thế hãm U_s & Dòng quang điện bão hòa I_bh',
    ],
    formulas: [
      {
        label: 'Phương trình Einstein về Hiện tượng Quang điện ngoài',
        formula: 'ε = h·f = h·c / λ = W₀ + K_max ,  K_max = ½ m_e v_max² = e · U_s',
        meaning: 'Khi f ≥ f₀ = W₀/h, động năng ban đầu cực đại K_max tăng bậc nhất theo tần số f và độc lập với cường độ sáng',
      },
      {
        label: 'Giới hạn quang điện & Dòng quang điện bão hòa',
        formula: 'λ₀ = h·c / W₀ ,  f₀ = W₀ / h ,  I_bh = η · e · (P_sáng / hf)  (khi f ≥ f₀)',
        meaning: 'Khi λ > λ₀ (f < f₀) thì I_bh = 0; khi λ ≤ λ₀ thì I_bh tỉ lệ thuận với công suất (cường độ) chùm sáng kích thích',
      },
    ],
    keyFormulas: [
      {
        label: 'Phương trình Einstein về Hiện tượng Quang điện ngoài',
        formula: 'ε = h·f = h·c / λ = W₀ + K_max ,  K_max = ½ m_e v_max² = e · U_s',
        meaning: 'Khi f ≥ f₀ = W₀/h, động năng ban đầu cực đại K_max tăng bậc nhất theo tần số f và độc lập với cường độ sáng',
      },
      {
        label: 'Giới hạn quang điện & Dòng quang điện bão hòa',
        formula: 'λ₀ = h·c / W₀ ,  f₀ = W₀ / h ,  I_bh = η · e · (P_sáng / hf)  (khi f ≥ f₀)',
        meaning: 'Khi λ > λ₀ (f < f₀) thì I_bh = 0; khi λ ≤ λ₀ thì I_bh tỉ lệ thuận với công suất (cường độ) chùm sáng kích thích',
      },
    ],
    variables: {
      independent: [
        'Bản chất kim loại làm catốt (Cs, K, Na, Ca, Zn, Cu, Pt — công thoát W₀)',
        'Bước sóng ánh sáng kích thích λ (nm) / Tần số f (THz)',
        'Công suất (cường độ) chùm sáng P_opt (mW) và Hiệu điện thế đặt vào Anốt - Catốt U_AK (V)',
      ],
      dependent: [
        'Năng lượng photon ε (eV & J), Giới hạn quang điện λ₀ (nm) và Tần số ngưỡng f₀ (THz)',
        'Động năng cực đại K_max (eV), Vận tốc cực đại v_max (m/s) và Hiệu điện thế hãm U_s (V)',
        'Cường độ dòng quang điện bão hòa I_bh (μA) và dòng quang điện tức thời I(U_AK) (μA)',
      ],
      controlled: ['Hằng số Planck h = 6.626×10⁻³⁴ J·s, điện tích nguyên tố e và môi trường chân không trong tế bào quang điện'],
    },
    requiredEquipment: [
      'Tế bào quang điện chân không có bộ catốt thay đổi được (Cs, K, Na, Ca, Zn, Cu, Pt)',
      'Nguồn sáng đơn sắc điều chỉnh bước sóng λ liên tục từ tử ngoại (UV) qua khả kiến đến hồng ngoại (IR)',
      'Nguồn điện một chiều đổi chiều kết hợp biến trở phân thế đo đặc tuyến I(U_AK) và hiệu điện thế hãm U_s',
    ],
    difficulty: 'advanced',
    simulationComponent: 'Grade12ExpansionSimulations',
    implementationStatus: 'implemented',
    theorySummary: [
      'Theo thuyết lượng tử ánh sáng của Einstein, chùm sáng gồm các hạt photon, mỗi photon mang năng lượng xác định ε = hf = hc/λ. Mỗi lần tương tác, một electron hấp thụ trọn vẹn một photon.',
      'Để bứt khỏi bề mặt kim loại, năng lượng photon phải lớn hơn hoặc bằng công thoát: hf ≥ W₀ (hay λ ≤ λ₀ = hc/W₀). Nếu f < f₀, hiện tượng quang điện không xảy ra dù tăng cường độ sáng lên rất lớn.',
      'Khi f ≥ f₀, động năng ban đầu cực đại K_max = hf - W₀ chỉ phụ thuộc vào tần số ánh sáng f và công thoát W₀, hoàn toàn không phụ thuộc vào cường độ chùm sáng. Ngược lại, cường độ dòng quang điện bão hòa I_bh tỉ lệ thuận với cường độ chùm sáng.',
    ],
    assumptions: [
      'Xét hiệu ứng quang điện đơn photon trong tế bào quang điện chân không lý tưởng.',
    ],
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chuyên đề 12.3: Lượng tử ánh sáng', lesson: 'Thuyết lượng tử năng lượng và Hiện tượng quang điện' },
      { chapter: 'Chuyên đề 12.3: Mở đầu về Vật lí lượng tử', lesson: 'Lưỡng tính sóng - hạt và Hiện tượng quang điện' },
      { chapter: 'Chuyên đề 12.3: Vật lí lượng tử', lesson: 'Photon và hiệu ứng quang điện' },
      ['Giải thích các định luật quang điện bằng thuyết photon của Einstein và vận dụng hệ thức hf = W₀ + K_max.']
    ),
    tags: ['Hiện tượng quang điện', 'Lượng tử ánh sáng', 'Hằng số Planck', 'Hiệu điện thế hãm', 'Vật lý 12'],
  },
];

// ============================================================================
// PLANNED CORE CURRICULUM EXPERIMENTS (ALL 34 EXPERIMENTS NOW IMPLEMENTED IN PHASE 3)
// ============================================================================
const RAW_PLANNED_CURRICULUM_EXPERIMENTS: PhysicsExperimentMeta[] = [];

export const PLANNED_CURRICULUM_EXPERIMENTS: PhysicsExperimentMeta[] =
  RAW_PLANNED_CURRICULUM_EXPERIMENTS.map(exp => ({
    ...exp,
    textbookMappings: exp.textbookMappings.map(tm => ({
      ...tm,
      curriculumMappingStatus: 'pending_review',
      textbookReferenceStatus: 'pending_edition_verification',
      verificationStatus: 'pending_textbook_page_verification',
    })),
  }));

export const ALL_CATALOG_EXPERIMENTS: PhysicsExperimentMeta[] = [
  ...PHYSICS_EXPERIMENTS,
  ...PLANNED_CURRICULUM_EXPERIMENTS,
];

// ============================================================================
// AREA B: THE 9 OFFICIAL SPECIALIZED LEARNING TOPICS (CHUYÊN ĐỀ HỌC TẬP GDPT 2018)
// ============================================================================
export interface SpecializedTopicMeta {
  id: string;
  code: string;
  grade: PhysicsGrade;
  orderInGrade: 1 | 2 | 3;
  titleVi: string;
  titleEn: string;
  summary: string;
  learningObjectives: string[];
  plannedInteractiveModels: string[];
  plannedLearningProjects: string[];
  relatedVerifiedExperimentIds: PhysicsExperimentId[];
  implementationStatus: ImplementationStatus;
  textbookMappings: TextbookMapping[];
}

const RAW_SPECIALIZED_LEARNING_TOPICS: SpecializedTopicMeta[] = [
  // ================= GRADE 10 SPECIALIZED TOPICS =================
  {
    id: 'spec_10_1_physics_careers',
    code: 'Chuyên đề 10.1',
    grade: 10,
    orderInGrade: 1,
    titleVi: 'Vật lí trong một số ngành nghề',
    titleEn: 'Physics in Selected Careers',
    summary:
      'Giới thiệu lịch sử phát triển Vật lí, phương pháp nghiên cứu thực nghiệm & mô hình hóa, và vai trò của Vật lí trong khoa học kỹ thuật, cơ khí, tự động hóa, hàng không và công nghệ bán dẫn.',
    learningObjectives: [
      'Nêu được đối tượng, phương pháp thực nghiệm và phương pháp mô hình trong nghiên cứu Vật lí.',
      'Phân tích được ứng dụng của cơ học, điện từ học và quang học trong các ngành kỹ thuật hiện đại.',
    ],
    plannedInteractiveModels: [
      'Mô hình quy trình phương pháp thực nghiệm & kiểm định giả thuyết Vật lí',
      'Bản đồ tương tác các lĩnh vực ngành nghề Vật lí kỹ thuật & Công nghệ cao',
    ],
    plannedLearningProjects: [
      'Dự án tìm hiểu lịch sử các cuộc cách mạng công nghiệp gắn với thành tựu Vật lí',
    ],
    relatedVerifiedExperimentIds: [
      'exp_1_linear_motion',
      'exp_5_newton_laws',
      'exp_planned_g10_measurement_uncertainty',
      'exp_planned_g10_forces_equilibrium_moments',
      'exp_planned_g10_momentum_impulse_collisions',
    ],
    implementationStatus: 'implemented',
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chuyên đề học tập Vật lí 10 — Chuyên đề 1', lesson: 'Vật lí trong một số ngành nghề' },
      { chapter: 'Chuyên đề học tập Vật lí 10 — Chuyên đề 1', lesson: 'Vật lí trong một số ngành nghề' },
      { chapter: 'Chuyên đề học tập Vật lí 10 — Chuyên đề 1', lesson: 'Vật lí trong một số ngành nghề' },
      ['Trình bày được vai trò của Vật lí đối với các ngành kỹ thuật và công nghệ.']
    ),
  },
  {
    id: 'spec_10_2_earth_and_sky',
    code: 'Chuyên đề 10.2',
    grade: 10,
    orderInGrade: 2,
    titleVi: 'Trái Đất và bầu trời',
    titleEn: 'Earth and Sky',
    summary:
      'Xác định phương hướng trên bản đồ sao, chuyển động biểu kiến của Mặt Trời và các thiên thể trên thiên cầu, hiện tượng nhật thực, nguyệt thực và thủy triều.',
    learningObjectives: [
      'Xác định được vị trí sao Bắc Cực và các chòm sao trên bản đồ sao quay.',
      'Giải thích được chuyển động nhìn thấy của Mặt Trời, các pha của Mặt Trăng, nhật thực, nguyệt thực và thủy triều.',
    ],
    plannedInteractiveModels: [
      'Mô hình 3D/2D Hệ Mặt Trời - Trái Đất - Mặt Trăng (Các pha Mặt Trăng, Nhật thực & Nguyệt thực)',
      'Bản đồ sao quay tương tác ở vĩ độ Việt Nam',
    ],
    plannedLearningProjects: [
      'Thực hành chế tạo và sử dụng bản đồ sao quay xác định phương hướng ban đêm',
    ],
    relatedVerifiedExperimentIds: ['exp_planned_g10_circular_motion_centripetal', 'exp_3_horizontal_projectile'],
    implementationStatus: 'implemented',
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chuyên đề học tập Vật lí 10 — Chuyên đề 2', lesson: 'Trái Đất và bầu trời' },
      { chapter: 'Chuyên đề học tập Vật lí 10 — Chuyên đề 2', lesson: 'Trái Đất và bầu trời' },
      { chapter: 'Chuyên đề học tập Vật lí 10 — Chuyên đề 2', lesson: 'Trái Đất và bầu trời' },
      ['Giải thích được các hiện tượng thiên văn quan sát từ Trái Đất: nhật thực, nguyệt thực, thủy triều.']
    ),
  },
  {
    id: 'spec_10_3_physics_environment',
    code: 'Chuyên đề 10.3',
    grade: 10,
    orderInGrade: 3,
    titleVi: 'Vật lí với giáo dục về bảo vệ môi trường',
    titleEn: 'Physics and Environmental Protection',
    summary:
      'Sự truyền năng lượng bức xạ Mặt Trời, hiệu ứng nhà kính khí quyển, các nguồn năng lượng tái tạo (điện mặt trời, điện gió, thủy triều) và giảm thiểu ô nhiễm tiếng ồn/nhiệt.',
    learningObjectives: [
      'Phân tích được cơ chế vật lí của hiệu ứng nhà kính và cân bằng bức xạ nhiệt của Trái Đất.',
      'Đánh giá được hiệu suất chuyển đổi năng lượng của pin quang điện, tuabin gió và thủy điện.',
    ],
    plannedInteractiveModels: [
      'Mô phỏng cân bằng bức xạ Trái Đất và tác động của nồng độ CO₂ đến nhiệt độ toàn cầu',
      'Mô hình hiệu suất chuyển đổi năng lượng của Tuabin gió và Pin mặt trời',
    ],
    plannedLearningProjects: [
      'Dự án khảo sát tiêu thụ điện năng và đề xuất giải pháp năng lượng xanh tại trường học',
    ],
    relatedVerifiedExperimentIds: [
      'exp_planned_g10_work_power_mechanical_energy',
      'exp_11_thermal_equilibrium',
    ],
    implementationStatus: 'implemented',
    textbookMappings: buildTriSeriesMappings(
      10,
      { chapter: 'Chuyên đề học tập Vật lí 10 — Chuyên đề 3', lesson: 'Vật lí với giáo dục về bảo vệ môi trường' },
      { chapter: 'Chuyên đề học tập Vật lí 10 — Chuyên đề 3', lesson: 'Vật lí với giáo dục về bảo vệ môi trường' },
      { chapter: 'Chuyên đề học tập Vật lí 10 — Chuyên đề 3', lesson: 'Vật lí với giáo dục về bảo vệ môi trường' },
      ['Trình bày được vai trò của năng lượng tái tạo và các nguyên lý vật lí bảo vệ môi trường.']
    ),
  },

  // ================= GRADE 11 SPECIALIZED TOPICS =================
  {
    id: 'spec_11_1_gravitational_fields',
    code: 'Chuyên đề 11.1',
    grade: 11,
    orderInGrade: 1,
    titleVi: 'Trường hấp dẫn',
    titleEn: 'Gravitational Fields',
    summary:
      'Định luật vạn vật hấp dẫn Newton F = G·m₁m₂/r², cường độ trường hấp dẫn g = GM/r², đường sức trường hấp dẫn, thế hấp dẫn, tốc độ vũ trụ cấp I và chuyển động vệ tinh.',
    learningObjectives: [
      'Vận dụng được định luật vạn vật hấp dẫn F = G·m₁m₂/r² và biểu thức cường độ trường hấp dẫn g = GM/r² (với r ≥ R).',
      'Tính được thế năng hấp dẫn, thế hấp dẫn và tốc độ vũ trụ cấp I v₁ = √(GM/r) của vệ tinh nhân tạo.',
    ],
    plannedInteractiveModels: [
      'Mô phỏng quỹ đạo vệ tinh địa tĩnh, elip Kepler và tốc độ vũ trụ cấp I, cấp II',
      'Bản đồ đường sức trường hấp dẫn và mặt đẳng thế quanh hệ Thiên thể - Vệ tinh',
    ],
    plannedLearningProjects: [
      'So sánh sự tương tự toán học giữa Trường hấp dẫn (F = Gm₁m₂/r²) và Trường tĩnh điện Coulomb (F = k|q₁q₂|/r²)',
    ],
    relatedVerifiedExperimentIds: [
      'exp_8_coulomb_two_charges',
      'exp_9_multiple_charges',
      'exp_planned_g11_harmonic_oscillations',
    ],
    implementationStatus: 'implemented',
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chuyên đề học tập Vật lí 11 — Chuyên đề 1', lesson: 'Trường hấp dẫn' },
      { chapter: 'Chuyên đề học tập Vật lí 11 — Chuyên đề 1', lesson: 'Trường hấp dẫn' },
      { chapter: 'Chuyên đề học tập Vật lí 11 — Chuyên đề 1', lesson: 'Trường hấp dẫn' },
      ['Vận dụng định luật vạn vật hấp dẫn, cường độ trường hấp dẫn và thế hấp dẫn.']
    ),
  },
  {
    id: 'spec_11_2_radio_wave_transmission',
    code: 'Chuyên đề 11.2',
    grade: 11,
    orderInGrade: 2,
    titleVi: 'Truyền thông tin bằng sóng vô tuyến',
    titleEn: 'Information Transmission Using Radio Waves',
    summary:
      'Tín hiệu tương tự (Analog) và tín hiệu số (Digital), nguyên tắc biến điệu biên độ (AM), biến điệu tần số (FM), suy giảm tín hiệu và hệ thống thông tin vệ tinh/cáp quang.',
    learningObjectives: [
      'So sánh được ưu nhược điểm của tín hiệu tương tự và tín hiệu số; biến điệu biên độ (AM) và biến điệu tần số (FM).',
      'Tính được độ suy giảm công suất tín hiệu và tỉ số tín hiệu trên nhiễu (SNR) theo thang đo decibel (dB).',
    ],
    plannedInteractiveModels: [
      'Bộ tạo sóng mang & Biến điệu AM / FM trực quan thời gian thực',
      'Mô phỏng kênh truyền có nhiễu, suy hao dB và giải điều chế tại máy thu',
    ],
    plannedLearningProjects: [
      'Khảo sát các băng tần sóng vô tuyến (VLF, LF, MF, HF, VHF, UHF, SHF) trong thông tin liên lạc',
    ],
    relatedVerifiedExperimentIds: [
      'exp_planned_g11_em_waves_spectrum',
      'exp_planned_g11_sound_waves',
      'exp_6_wave_interference',
      'exp_7_standing_waves',
    ],
    implementationStatus: 'implemented',
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chuyên đề học tập Vật lí 11 — Chuyên đề 2', lesson: 'Truyền thông tin bằng sóng vô tuyến' },
      { chapter: 'Chuyên đề học tập Vật lí 11 — Chuyên đề 2', lesson: 'Truyền thông tin bằng sóng vô tuyến' },
      { chapter: 'Chuyên đề học tập Vật lí 11 — Chuyên đề 2', lesson: 'Truyền thông tin bằng sóng vô tuyến' },
      ['Giải thích được nguyên lý biến điệu AM/FM và truyền dữ liệu bằng sóng điện từ.']
    ),
  },
  {
    id: 'spec_11_3_intro_electronics',
    code: 'Chuyên đề 11.3',
    grade: 11,
    orderInGrade: 3,
    titleVi: 'Mở đầu về điện tử học',
    titleEn: 'Introduction to Electronics',
    summary:
      'Linh kiện điện tử & bán dẫn cơ bản (Điện trở, Tụ điện, Diode tiếp giáp P-N, LED), phân cực thuận/ngược, mạch chỉnh lưu nửa chu kỳ / cầu toàn chu kỳ và mạch cảm biến cầu phân áp LDR/NTC.',
    learningObjectives: [
      'Phân tích được đặc tính phân cực thuận - ngược của Diode bán dẫn (V_F ≈ 0.7 V) và LED, tính toán điện trở hạn dòng R = (V_in - V_F)/I.',
      'Giải thích được nguyên lý mạch chỉnh lưu nửa chu kỳ, chỉnh lưu cầu cả chu kỳ có tụ lọc phẳng và mạch cảm biến ánh sáng / nhiệt độ dùng cầu phân áp.',
    ],
    plannedInteractiveModels: [
      'Phòng thí nghiệm Đặc tuyến Vôn-Ampe Diode/LED, Chỉnh lưu AC-DC và Cầu phân áp Cảm biến',
      'Mô phỏng tính toán điện trở hạn dòng bảo vệ LED và độ gợn sóng sau tụ lọc C',
    ],
    plannedLearningProjects: [
      'Thiết kế mạch nguồn DC chỉnh lưu cầu và mạch bật đèn LED tự động khi trời tối dùng LDR',
    ],
    relatedVerifiedExperimentIds: [
      'exp_10_dc_circuit_lab',
      'exp_planned_g11_capacitor_charge_discharge',
    ],
    implementationStatus: 'implemented',
    textbookMappings: buildTriSeriesMappings(
      11,
      { chapter: 'Chuyên đề học tập Vật lí 11 — Chuyên đề 3', lesson: 'Mở đầu về điện tử học' },
      { chapter: 'Chuyên đề học tập Vật lí 11 — Chuyên đề 3', lesson: 'Mở đầu về điện tử học' },
      { chapter: 'Chuyên đề học tập Vật lí 11 — Chuyên đề 3', lesson: 'Mở đầu về điện tử học' },
      ['Phân tích được hoạt động của Diode, LED, mạch chỉnh lưu và mạch cảm biến điện tử cơ bản.']
    ),
  },

  // ================= GRADE 12 SPECIALIZED TOPICS =================
  {
    id: 'spec_12_1_ac_applications',
    code: 'Chuyên đề 12.1',
    grade: 12,
    orderInGrade: 1,
    titleVi: 'Dòng điện xoay chiều',
    titleEn: 'Alternating-Current Applications',
    summary:
      'Máy biến áp lý tưởng & thực tế (U₂/U₁ = N₂/N₁, I₁/I₂ = N₂/N₁, tổn hao lõi thép và đồng), truyền tải điện năng đi xa (ΔP = P²R / (U·cosφ)²), bài toán nâng cao điện áp giảm hao phí M² lần và hệ số công suất cosφ.',
    learningObjectives: [
      'Vận dụng được hệ thức máy biến áp U₂/U₁ = N₂/N₁, phân biệt máy biến áp lý tưởng (η = 100%) và máy biến áp thực tế có tổn hao công suất.',
      'Tính được công suất hao phí trên đường dây truyền tải ΔP = I²R = P²R / (U·cosφ)² và giải thích tại sao tăng điện áp lên M lần giúp giảm hao phí M² lần.',
    ],
    plannedInteractiveModels: [
      'Phòng thí nghiệm Máy biến áp Tăng áp / Hạ áp (U₂/U₁ = N₂/N₁) & Hiệu suất truyền tải điện năng cao áp',
      'Mô phỏng bài toán giảm tổn hao đường dây ΔP = P²R / (U·cosφ)² khi nâng điện áp từ 22 kV lên 110 kV / 220 kV / 500 kV',
    ],
    plannedLearningProjects: [
      'Khảo sát giải pháp nâng cao hệ số công suất cosφ và thiết kế trạm biến áp truyền tải điện năng đi xa',
    ],
    relatedVerifiedExperimentIds: [
      'exp_planned_g12_ac_rlc_circuit',
      'exp_planned_g12_faraday_induction',
      'exp_10_dc_circuit_lab',
    ],
    implementationStatus: 'implemented',
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chuyên đề học tập Vật lí 12 — Chuyên đề 1', lesson: 'Dòng điện xoay chiều' },
      { chapter: 'Chuyên đề học tập Vật lí 12 — Chuyên đề 1', lesson: 'Dòng điện xoay chiều' },
      { chapter: 'Chuyên đề học tập Vật lí 12 — Chuyên đề 1', lesson: 'Dòng điện xoay chiều' },
      ['Phân tích máy biến áp, mạch điện xoay chiều và bài toán truyền tải điện năng đi xa.']
    ),
  },
  {
    id: 'spec_12_2_medical_physics',
    code: 'Chuyên đề 12.2',
    grade: 12,
    orderInGrade: 2,
    titleVi: 'Một số ứng dụng vật lí trong chẩn đoán y học',
    titleEn: 'Applications of Physics in Medical Diagnostics',
    summary:
      'Cơ sở vật lí giáo dục của kỹ thuật chụp X-quang & CT (quy luật suy giảm экспонен I = I₀e^(-μx), bước sóng cực tiểu λ_min = hc/(eU_AK)), siêu âm chẩn đoán (âm trở Z = ρc, hệ số phản xạ R = ((Z₂-Z₁)/(Z₂+Z₁))², định vị xung - tiếng vọng d = vt/2) và cộng hưởng từ hạt nhân MRI (tần số Larmor f₀ = (γ/2π)B₀, hồi phục T₁/T₂).',
    learningObjectives: [
      'Tính được cường độ chùm tia X truyền qua mô mềm/mô xương theo định luật suy giảm hàm mũ I = I₀e^(-μx) và độ dày nửa giá trị HVL = ln2/μ.',
      'Vận dụng được công thức hệ số phản xạ âm trở R = ((Z₂-Z₁)/(Z₂+Z₁))², chiều sâu phản xạ siêu âm d = vt/2 và tần số cộng hưởng Larmor f₀ = (γ/2π)B₀ trong MRI.',
    ],
    plannedInteractiveModels: [
      'Mô phỏng Ống phát tia X (λ_min = hc/(eU_AK)), Suy giảm tia X qua Mô mềm / Xương (I = I₀e^(-μx)) và Chụp cắt lớp CT đa góc',
      'Mô phỏng Đầu dò Siêu âm Xung - Tiếng vọng (d = vt/2, phản xạ âm trở Z) và Cộng hưởng từ hạt nhân MRI (f₀ = γB₀/2π)',
    ],
    plannedLearningProjects: [
      'So sánh nguyên lý vật lí, độ tương phản mô và nguyên tắc an toàn bức xạ ALARA giữa X-quang, CT, Siêu âm và MRI',
    ],
    relatedVerifiedExperimentIds: [
      'exp_planned_g11_sound_waves',
      'exp_planned_g11_em_waves_spectrum',
      'exp_planned_g12_nuclear_decay',
    ],
    implementationStatus: 'implemented',
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chuyên đề học tập Vật lí 12 — Chuyên đề 2', lesson: 'Một số ứng dụng vật lí trong chẩn đoán y học' },
      { chapter: 'Chuyên đề học tập Vật lí 12 — Chuyên đề 2', lesson: 'Một số ứng dụng vật lí trong chẩn đoán y học' },
      { chapter: 'Chuyên đề học tập Vật lí 12 — Chuyên đề 2', lesson: 'Một số ứng dụng vật lí trong chẩn đoán y học' },
      ['Trình bày được nguyên lý vật lí của X-quang, CT, Siêu âm và MRI trong chẩn đoán y học.']
    ),
  },
  {
    id: 'spec_12_3_intro_quantum',
    code: 'Chuyên đề 12.3',
    grade: 12,
    orderInGrade: 3,
    titleVi: 'Lượng tử ánh sáng',
    titleEn: 'Introduction to Quantum Physics',
    summary:
      'Thuyết lượng tử năng lượng Planck & động lượng photon (E = hf = hc/λ, p = h/λ), lưỡng tính sóng - hạt của vật chất vi mô (bước sóng de Broglie λ_dB = h/(mv) trong miền phi tương đối tính v ≪ c) và các mức năng lượng nguyên tử Bohr (E_n = -13.6/n² eV, vạch quang phổ phát xạ/hấp thụ ΔE = |E_i - E_f|).',
    learningObjectives: [
      'Tính được năng lượng E = hf = hc/λ, động lượng photon p = h/λ và bước sóng de Broglie λ = h/(mv) của hạt vi mô chuyển động với vận tốc v ≪ c.',
      'Giải thích được sự tạo thành vạch quang phổ nguyên tử Hiđrô theo tiên đề Bohr (ΔE = |E_i - E_f| = hf = hc/λ) cho các dãy Lyman, Balmer, Paschen.',
    ],
    plannedInteractiveModels: [
      'Phòng thí nghiệm Lưỡng tính Sóng - Hạt (Photon & Bước sóng de Broglie λ = h/(mv) với kiểm tra điều kiện v ≪ c)',
      'Mô hình Mức năng lượng nguyên tử Hiđrô của Bohr (E_n = -13.6/n² eV) và Phổ vạch phát xạ / hấp thụ Lyman, Balmer, Paschen',
    ],
    plannedLearningProjects: [
      'Khảo sát bước sóng de Broglie của chùm electron trong kính hiển vi điện tử và phổ vạch nguyên tử Hiđrô',
    ],
    relatedVerifiedExperimentIds: [
      'exp_planned_g12_photoelectric_quantum',
      'exp_planned_g11_em_waves_spectrum',
      'exp_6_wave_interference',
    ],
    implementationStatus: 'implemented',
    textbookMappings: buildTriSeriesMappings(
      12,
      { chapter: 'Chuyên đề học tập Vật lí 12 — Chuyên đề 3', lesson: 'Lượng tử ánh sáng' },
      { chapter: 'Chuyên đề học tập Vật lí 12 — Chuyên đề 3', lesson: 'Mở đầu về Vật lí lượng tử' },
      { chapter: 'Chuyên đề học tập Vật lí 12 — Chuyên đề 3', lesson: 'Vật lí lượng tử' },
      ['Vận dụng thuyết photon Einstein, bước sóng de Broglie và tiên đề Bohr về bức xạ/hấp thụ nguyên tử.']
    ),
  },
];

export const SPECIALIZED_LEARNING_TOPICS: SpecializedTopicMeta[] =
  RAW_SPECIALIZED_LEARNING_TOPICS.map(topic => ({
    ...topic,
    textbookMappings: topic.textbookMappings.map(tm => ({
      ...tm,
      curriculumMappingStatus:
        topic.implementationStatus === 'implemented' ? 'provisional' : 'pending_review',
      textbookReferenceStatus:
        topic.implementationStatus === 'implemented'
          ? 'pending_page_verification'
          : 'pending_edition_verification',
      verificationStatus: 'pending_textbook_page_verification',
    })),
  }));

export const CATALOG_INVENTORY_SUMMARY = {
  implementedCount: PHYSICS_EXPERIMENTS.length, // 34
  plannedCount: PLANNED_CURRICULUM_EXPERIMENTS.length, // 0
  totalCount: ALL_CATALOG_EXPERIMENTS.length, // 34
  specializedTopicsCount: SPECIALIZED_LEARNING_TOPICS.length, // 9
  specializedImplementedCount: SPECIALIZED_LEARNING_TOPICS.filter(
    t => t.implementationStatus === 'implemented'
  ).length, // 9
  specializedPlannedCount: SPECIALIZED_LEARNING_TOPICS.filter(
    t => t.implementationStatus === 'planned'
  ).length, // 0
  knowledgeStrandsCount: CURRICULUM_KNOWLEDGE_STRANDS.length, // 22
  byGrade: {
    10: {
      implemented: PHYSICS_EXPERIMENTS.filter(e => e.grade === 10).length, // 11
      planned: PLANNED_CURRICULUM_EXPERIMENTS.filter(e => e.grade === 10).length, // 0
      total: ALL_CATALOG_EXPERIMENTS.filter(e => e.grade === 10).length, // 11
    },
    11: {
      implemented: PHYSICS_EXPERIMENTS.filter(e => e.grade === 11).length, // 9
      planned: PLANNED_CURRICULUM_EXPERIMENTS.filter(e => e.grade === 11).length, // 0
      total: ALL_CATALOG_EXPERIMENTS.filter(e => e.grade === 11).length, // 9
    },
    12: {
      implemented: PHYSICS_EXPERIMENTS.filter(e => e.grade === 12).length, // 14
      planned: PLANNED_CURRICULUM_EXPERIMENTS.filter(e => e.grade === 12).length, // 0
      total: ALL_CATALOG_EXPERIMENTS.filter(e => e.grade === 12).length, // 14
    },
  },
  canonicalGrade10ExpansionIds: [
    'exp_planned_g10_measurement_uncertainty',
    'exp_planned_g10_forces_equilibrium_moments',
    'exp_planned_g10_work_power_mechanical_energy',
    'exp_planned_g10_momentum_impulse_collisions',
    'exp_planned_g10_circular_motion_centripetal',
    'exp_planned_g10_hooke_elastic_hydrostatic',
  ] as const,
  canonicalGrade11ExpansionIds: [
    'exp_planned_g11_harmonic_oscillations',
    'exp_planned_g11_sound_waves',
    'exp_planned_g11_em_waves_spectrum',
    'exp_planned_g11_capacitor_charge_discharge',
  ] as const,
  canonicalGrade12ExpansionIds: [
    'exp_planned_g12_faraday_induction',
    'exp_planned_g12_ac_rlc_circuit',
    'exp_planned_g12_nuclear_decay',
    'exp_planned_g12_photoelectric_quantum',
  ] as const,
  canonicalPlannedGrade11Ids: [] as const,
  canonicalPlannedGrade12Ids: [] as const,
  canonicalSpecializedTopicIds: {
    grade10Implemented: [
      'spec_10_1_physics_careers',
      'spec_10_2_earth_and_sky',
      'spec_10_3_physics_environment',
    ] as const,
    grade11Implemented: [
      'spec_11_1_gravitational_fields',
      'spec_11_2_radio_wave_transmission',
      'spec_11_3_intro_electronics',
    ] as const,
    grade12Implemented: [
      'spec_12_1_ac_applications',
      'spec_12_2_medical_physics',
      'spec_12_3_intro_quantum',
    ] as const,
    grade11Planned: [] as const,
    grade12Planned: [] as const,
  },
  gayLussacArchitecture: 'option_a_integrated_mode_in_exp_17' as const,
  // Phase 3.4 KNTT Curriculum & Target 53-Entry Architecture
  knttTextbooksCount: 6,
  knttTotalLessonsCount: 116,
  knttMainLessonsCount: 85,
  knttSpecializedLessonsCount: 31,
  reservedNewExperimentsCount: 10,
  targetCoreExperimentsCount: 44,
  targetCanonicalCatalogCount: 53,
  knttSubjectCategoriesCount: 14,
};

// ============================================================================
// AUTHORITATIVE FROZEN CANONICAL ID REGISTRY & BACKWARD-COMPATIBLE ALIAS RESOLVER
// ============================================================================
export const AUTHORITATIVE_CANONICAL_EXPERIMENT_IDS: readonly CanonicalPhysicsExperimentId[] = [
  // Grade 10 Original Core (#1–#5)
  'exp_1_linear_motion',
  'exp_2_inclined_plane',
  'exp_3_horizontal_projectile',
  'exp_4_oblique_projectile',
  'exp_5_newton_laws',
  // Grade 11 Original Core (#6–#10)
  'exp_6_wave_interference',
  'exp_7_standing_waves',
  'exp_8_coulomb_two_charges',
  'exp_9_multiple_charges',
  'exp_10_dc_circuit_lab',
  // Grade 12 Original Core (#11–#20)
  'exp_11_thermal_equilibrium',
  'exp_12_thermal_expansion',
  'exp_13_phase_changes',
  'exp_14_kinetic_gas_model',
  'exp_15_boyle_law',
  'exp_16_charles_law',
  'exp_17_ideal_gas_equation',
  'exp_18_bar_magnet',
  'exp_19_straight_wire_field',
  'exp_20_loop_solenoid_field',
  // Grade 10 Expansion (#21–#26)
  'exp_planned_g10_measurement_uncertainty',
  'exp_planned_g10_forces_equilibrium_moments',
  'exp_planned_g10_work_power_mechanical_energy',
  'exp_planned_g10_momentum_impulse_collisions',
  'exp_planned_g10_circular_motion_centripetal',
  'exp_planned_g10_hooke_elastic_hydrostatic',
  // Grade 11 Expansion (#27–#30)
  'exp_planned_g11_harmonic_oscillations',
  'exp_planned_g11_sound_waves',
  'exp_planned_g11_em_waves_spectrum',
  'exp_planned_g11_capacitor_charge_discharge',
  // Grade 12 Expansion (#31–#34)
  'exp_planned_g12_faraday_induction',
  'exp_planned_g12_ac_rlc_circuit',
  'exp_planned_g12_nuclear_decay',
  'exp_planned_g12_photoelectric_quantum',
] as const;

export const AUTHORITATIVE_SPECIALIZED_TOPIC_IDS: readonly CanonicalSpecializedTopicId[] = [
  'spec_10_1_physics_careers',
  'spec_10_2_earth_and_sky',
  'spec_10_3_physics_environment',
  'spec_11_1_gravitational_fields',
  'spec_11_2_radio_wave_transmission',
  'spec_11_3_intro_electronics',
  'spec_12_1_ac_applications',
  'spec_12_2_medical_physics',
  'spec_12_3_intro_quantum',
] as const;

/**
 * Maps Phase 1 shortened Grade 10 IDs and historical report-typo IDs
 * to their single authoritative frozen canonical experiment ID (#1–#34).
 */
export const EXPERIMENT_ID_COMPATIBILITY_ALIASES: Readonly<
  Record<LegacyPhysicsExperimentAliasId, CanonicalPhysicsExperimentId>
> = {
  // Phase 1 shortened Grade 10 IDs -> Restored frozen canonical IDs (#22–#26)
  exp_planned_g10_forces_equilibrium: 'exp_planned_g10_forces_equilibrium_moments',
  exp_planned_g10_work_energy_conservation: 'exp_planned_g10_work_power_mechanical_energy',
  exp_planned_g10_momentum_collisions: 'exp_planned_g10_momentum_impulse_collisions',
  exp_planned_g10_circular_motion: 'exp_planned_g10_circular_motion_centripetal',
  exp_planned_g10_hooke_elasticity: 'exp_planned_g10_hooke_elastic_hydrostatic',
  // Phase 3.1 report markdown table variant typos -> Authoritative frozen canonical IDs
  exp_18_magnetic_field_wire_coil: 'exp_18_bar_magnet',
  exp_19_lorentz_force: 'exp_19_straight_wire_field',
  exp_20_ampere_force: 'exp_20_loop_solenoid_field',
  exp_planned_g10_work_energy_power: 'exp_planned_g10_work_power_mechanical_energy',
  exp_planned_g10_moments_equilibrium: 'exp_planned_g10_forces_equilibrium_moments',
  exp_planned_g10_hydrostatic_buoyancy_hooke: 'exp_planned_g10_hooke_elastic_hydrostatic',
  // Phase 1.1 legacy alias variants for Grade 12
  exp_planned_g12_faraday_lenz_induction: 'exp_planned_g12_faraday_induction',
  exp_planned_g12_radioactive_decay_half_life: 'exp_planned_g12_nuclear_decay',
  exp_planned_g12_photoelectric_effect: 'exp_planned_g12_photoelectric_quantum',
} as const;

const CANONICAL_EXPERIMENT_ID_SET = new Set<string>(AUTHORITATIVE_CANONICAL_EXPERIMENT_IDS);

/**
 * Resolves either a canonical experiment ID or a legacy/report alias ID
 * to its single authoritative frozen canonical experiment ID (#1–#34).
 */
export function resolveCanonicalExperimentId(
  idOrAlias: string | null | undefined
): CanonicalPhysicsExperimentId | null {
  if (!idOrAlias) return null;
  if (CANONICAL_EXPERIMENT_ID_SET.has(idOrAlias)) {
    return idOrAlias as CanonicalPhysicsExperimentId;
  }
  if (idOrAlias in EXPERIMENT_ID_COMPATIBILITY_ALIASES) {
    return EXPERIMENT_ID_COMPATIBILITY_ALIASES[idOrAlias as LegacyPhysicsExperimentAliasId];
  }
  return null;
}

/**
 * Finds the unique catalog experiment matching either a canonical ID or a compatibility alias (#1–#34).
 */
export function findExperimentByIdOrAlias(
  idOrAlias: string | null | undefined
): PhysicsExperimentMeta | undefined {
  const canonicalId = resolveCanonicalExperimentId(idOrAlias);
  if (!canonicalId) return undefined;
  return PHYSICS_EXPERIMENTS.find(exp => exp.id === canonicalId);
}

// ============================================================================
// PHASE 3.4: KNTT 116-LESSON CURRICULUM ARCHITECTURE & 53-ENTRY TARGET REGISTRY
// ============================================================================
import {
  APPROVED_NEW_EXPERIMENT_IDS,
  RESERVED_NEW_EXPERIMENTS,
  CANONICAL_ENTRY_TAXONOMY_MAP,
  type ReservedNewPhysicsExperimentId,
  type KNTTSubjectCategoryId,
} from './knttCurriculumData';

export * from './knttCurriculumData';

export type TargetCorePhysicsExperimentId =
  | CanonicalPhysicsExperimentId
  | ReservedNewPhysicsExperimentId;

export type TargetCanonicalCatalogEntryId =
  | TargetCorePhysicsExperimentId
  | CanonicalSpecializedTopicId;

/**
 * Target Canonical Core Experiment Registry: 44 entries (34 existing implemented + 10 approved reserved #35–#44).
 */
export const TARGET_44_CORE_EXPERIMENT_IDS: readonly TargetCorePhysicsExperimentId[] = [
  ...AUTHORITATIVE_CANONICAL_EXPERIMENT_IDS,
  ...APPROVED_NEW_EXPERIMENT_IDS,
] as const;

/**
 * Target Canonical Catalog Entry Registry: 53 entries (44 core experiments + 9 specialized topics).
 */
export const TARGET_53_CANONICAL_CATALOG_IDS: readonly TargetCanonicalCatalogEntryId[] = [
  ...TARGET_44_CORE_EXPERIMENT_IDS,
  ...AUTHORITATIVE_SPECIALIZED_TOPIC_IDS,
] as const;

/**
 * Combined array of all 44 Core Experiment Metadata records (38 implemented + 6 reserved planned after Phase 3.5).
 */
export const ALL_44_CORE_EXPERIMENTS: readonly PhysicsExperimentMeta[] = [
  ...PHYSICS_EXPERIMENTS,
  ...RESERVED_NEW_EXPERIMENTS,
];

/**
 * All currently implemented Core Experiments across #1–#44 (38 experiments: #1–#38).
 */
export const IMPLEMENTED_CORE_EXPERIMENTS: readonly PhysicsExperimentMeta[] =
  ALL_44_CORE_EXPERIMENTS.filter(exp => exp.implementationStatus === 'implemented');

/**
 * Remaining planned Core Experiments (#39–#44, 6 experiments).
 */
export const REMAINING_PLANNED_CORE_EXPERIMENTS: readonly PhysicsExperimentMeta[] =
  ALL_44_CORE_EXPERIMENTS.filter(exp => exp.implementationStatus === 'planned');

const TARGET_44_EXPERIMENT_ID_SET = new Set<string>(TARGET_44_CORE_EXPERIMENT_IDS);
const TARGET_53_CATALOG_ID_SET = new Set<string>(TARGET_53_CANONICAL_CATALOG_IDS);

/**
 * Resolves any canonical ID (#1–#34), reserved new ID (#35–#44), specialized topic ID, or legacy alias
 * to its authoritative canonical entry ID in the 53-entry target catalog.
 */
export function resolveTargetCatalogEntryId(
  idOrAlias: string | null | undefined
): TargetCanonicalCatalogEntryId | null {
  if (!idOrAlias) return null;
  if (TARGET_53_CATALOG_ID_SET.has(idOrAlias)) {
    return idOrAlias as TargetCanonicalCatalogEntryId;
  }
  if (idOrAlias in EXPERIMENT_ID_COMPATIBILITY_ALIASES) {
    return EXPERIMENT_ID_COMPATIBILITY_ALIASES[idOrAlias as LegacyPhysicsExperimentAliasId];
  }
  return null;
}

/**
 * Resolves any core experiment ID (#1–#34), reserved new experiment ID (#35–#44), or compatibility alias
 * to its PhysicsExperimentMeta record across ALL_44_CORE_EXPERIMENTS.
 */
export function findExperimentOrReservedById(
  idOrAlias: string | null | undefined
): PhysicsExperimentMeta | undefined {
  if (!idOrAlias) return undefined;
  const resolved = resolveCanonicalExperimentId(idOrAlias) ?? (TARGET_44_EXPERIMENT_ID_SET.has(idOrAlias) ? idOrAlias : null);
  if (!resolved) return undefined;
  return ALL_44_CORE_EXPERIMENTS.find(exp => exp.id === resolved);
}

// ============================================================================
// CENTRALIZED CATALOG DISCOVERY, SEARCH & FILTER ENGINE
// ============================================================================
export interface CatalogFilterCriteria {
  query?: string;
  area?: LabAreaId | 'all';
  grade?: PhysicsGrade | 'all';
  knowledgeStrand?: KnowledgeStrandId | 'all';
  textbookSeries?: TextbookSeriesId | 'all';
  implementationStatus?: ImplementationStatus | 'all';
  difficulty?: DifficultyLevel | 'all';
  subjectId?: PhysicsSubjectId | 'all';
  knttCategoryId?: KNTTSubjectCategoryId | 'all';
  includeSecondaryCategoryMatches?: boolean;
}

export function filterCatalogExperiments(
  experiments: readonly PhysicsExperimentMeta[],
  criteria: CatalogFilterCriteria
): PhysicsExperimentMeta[] {
  const q = (criteria.query ?? '').trim().toLowerCase();
  const resolvedQueryCanonicalId = q ? resolveTargetCatalogEntryId(q) : null;

  return experiments.filter(exp => {
    if (criteria.area && criteria.area !== 'all') {
      if (!exp.supportedAreas.includes(criteria.area) && exp.area !== criteria.area) {
        return false;
      }
      // Free exploration strictly shows verified, implemented simulations only
      if (criteria.area === 'free-exploration' && exp.implementationStatus !== 'implemented') {
        return false;
      }
    }

    if (criteria.grade && criteria.grade !== 'all' && exp.grade !== criteria.grade) {
      return false;
    }

    if (
      criteria.knowledgeStrand &&
      criteria.knowledgeStrand !== 'all' &&
      exp.knowledgeStrand !== criteria.knowledgeStrand
    ) {
      return false;
    }

    if (
      criteria.subjectId &&
      criteria.subjectId !== 'all' &&
      exp.subjectId !== criteria.subjectId
    ) {
      return false;
    }

    if (criteria.knttCategoryId && criteria.knttCategoryId !== 'all') {
      const tax = CANONICAL_ENTRY_TAXONOMY_MAP[exp.id];
      if (!tax) return false;
      const isPrimary = tax.primaryCategory === criteria.knttCategoryId;
      const isSecondary =
        Boolean(criteria.includeSecondaryCategoryMatches) &&
        tax.secondaryCategories.includes(criteria.knttCategoryId);
      if (!isPrimary && !isSecondary) {
        return false;
      }
    }

    if (
      criteria.implementationStatus &&
      criteria.implementationStatus !== 'all' &&
      exp.implementationStatus !== criteria.implementationStatus
    ) {
      return false;
    }

    if (
      criteria.difficulty &&
      criteria.difficulty !== 'all' &&
      exp.difficulty !== criteria.difficulty
    ) {
      return false;
    }

    if (criteria.textbookSeries && criteria.textbookSeries !== 'all') {
      const hasSeries = exp.textbookMappings.some(
        m => m.textbookSeries === criteria.textbookSeries
      );
      if (!hasSeries) return false;
    }

    if (!q) return true;

    const matchesIdOrAlias =
      exp.id.toLowerCase().includes(q) ||
      (resolvedQueryCanonicalId !== null && exp.id === resolvedQueryCanonicalId);

    const matchesTitle =
      exp.title.toLowerCase().includes(q) ||
      exp.titleVi.toLowerCase().includes(q) ||
      exp.titleEn.toLowerCase().includes(q) ||
      exp.slug.toLowerCase().includes(q);

    const matchesDesc =
      exp.description.toLowerCase().includes(q) ||
      exp.shortDescription.toLowerCase().includes(q);

    const matchesConcept = exp.physicsConcepts.some(c => c.toLowerCase().includes(q));
    const matchesFormula = exp.formulas.some(
      f => f.formula.toLowerCase().includes(q) || f.label.toLowerCase().includes(q)
    );
    const matchesTag = exp.tags.some(t => t.toLowerCase().includes(q));
    const matchesTextbook = exp.textbookMappings.some(
      m =>
        m.lessonTitle.toLowerCase().includes(q) ||
        m.chapterOrTopic.toLowerCase().includes(q)
    );

    return (
      matchesIdOrAlias ||
      matchesTitle ||
      matchesDesc ||
      matchesConcept ||
      matchesFormula ||
      matchesTag ||
      matchesTextbook
    );
  });
}

