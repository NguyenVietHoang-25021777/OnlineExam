import type { KNTTLessonKnowledge } from './knttLessonKnowledgeTypes';

export const KNTT_G11_LESSON_KNOWLEDGE: readonly KNTTLessonKnowledge[] = [
  // =========================================================================
  // CHƯƠNG I: DAO ĐỘNG (BÀI 1 – BÀI 7)
  // =========================================================================
  {
    lessonId: 'kntt_g11_main_b01',
    coreConcepts: [
      'Dao động cơ là chuyển động qua lại của một vật quanh một vị trí xác định gọi là vị trí cân bằng.',
      'Dao động tuần hoàn lặp lại trạng thái chuyển động như cũ sau những khoảng thời gian bằng nhau gọi là chu kì $T$.',
      'Dao động điều hòa là dao động trong đó li độ của vật là một hàm côsin (hoặc sin) theo thời gian; đồ thị $x - t$ có dạng hình sin.',
    ],
    importantFormulas: [
      {
        name: 'Phương trình li độ dao động điều hòa',
        latex: 'x = A \\cos(\\omega t + \\varphi)',
        variables: '$x$: li độ (m hoặc cm); $A > 0$: biên độ; $\\omega > 0$: tần số góc (rad/s); $\\varphi$: pha ban đầu (rad)',
      },
      {
        name: 'Chu kì, tần số và tần số góc',
        latex: 'T = \\frac{1}{f} = \\frac{2\\pi}{\\omega}, \\qquad \\omega = 2\\pi f = \\frac{2\\pi}{T}',
        variables: '$T$: chu kì (s); $f$: tần số (Hz); $\\omega$: tần số góc (rad/s)',
      },
    ],
    keyNotes: [
      'Chiều dài quỹ đạo dao động điều hòa bằng $L = 2A$, và trong một chu kì vật đi được quãng đường $S = 4A$.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b02',
    coreConcepts: [
      'Pha dao động $(\\omega t + \\varphi)$ cho phép xác định cả vị trí lẫn chiều chuyển động của vật tại thời điểm $t$.',
      'Độ lệch pha $\\Delta\\varphi$ giữa hai dao động điều hòa cùng tần số cho biết dao động nào sớm pha, trễ pha, cùng pha hay ngược pha.',
      'Hai dao động cùng pha khi $\\Delta\\varphi = 2k\\pi$, ngược pha khi $\\Delta\\varphi = (2k+1)\\pi$, vuông pha khi $\\Delta\\varphi = (2k+1)\\frac{\\pi}{2}$.',
    ],
    importantFormulas: [
      {
        name: 'Độ lệch pha giữa hai dao động cùng tần số',
        latex: '\\Delta \\varphi = \\varphi_2 - \\varphi_1 = 2\\pi \\frac{\\Delta t}{T}',
        variables: '$\\Delta t$: độ chênh thời gian giữa hai đỉnh cùng trạng thái liền kề (s); $T$: chu kì (s)',
        unit: 'rad',
      },
      {
        name: 'Liên hệ dao động điều hòa và chuyển động tròn đều',
        latex: 'x = A \\cos(\\omega t + \\varphi) \\quad \\text{(hình chiếu trên đường kính)}',
        variables: 'Vật dao động điều hòa tương ứng hình chiếu của chất điểm chuyển động tròn đều bán kính $A$, tốc độ góc $\\omega$',
      },
    ],
    keyNotes: [
      'Trên đồ thị $x - t$, đỉnh nào xuất hiện sớm hơn (trục thời gian $t$ nhỏ hơn) thì dao động đó sớm pha hơn.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b03',
    coreConcepts: [
      'Vận tốc biến thiên điều hòa cùng tần số góc $\\omega$ và sớm pha $\\frac{\\pi}{2}$ so với li độ $x$.',
      'Gia tốc biến thiên điều hòa cùng tần số góc $\\omega$, ngược pha ($\\pi$) với li độ $x$ và luôn hướng về vị trí cân bằng.',
      'Tại vị trí cân bằng ($x = 0$): tốc độ đạt cực đại $v_{\\max} = \\omega A$, gia tốc $a = 0$; tại hai biên ($x = \\pm A$): $v = 0$, độ lớn gia tốc cực đại $a_{\\max} = \\omega^2 A$.',
    ],
    importantFormulas: [
      {
        name: 'Phương trình vận tốc',
        latex: 'v = -\\omega A \\sin(\\omega t + \\varphi) = \\omega A \\cos\\left(\\omega t + \\varphi + \\frac{\\pi}{2}\\right)',
        variables: '$v_{\\max} = \\omega A$: tốc độ cực đại tại vị trí cân bằng',
        unit: 'm/s (hoặc cm/s)',
      },
      {
        name: 'Phương trình gia tốc',
        latex: 'a = -\\omega^2 A \\cos(\\omega t + \\varphi) = -\\omega^2 x',
        variables: '$a_{\\max} = \\omega^2 A$: độ lớn gia tốc cực đại tại hai biên',
        unit: 'm/s² (hoặc cm/s²)',
      },
      {
        name: 'Hệ thức độc lập thời gian',
        latex: 'A^2 = x^2 + \\frac{v^2}{\\omega^2} \\iff v^2 = \\omega^2 (A^2 - x^2)',
        variables: 'Liên hệ trực tiếp giữa $x, v, A, \\omega$ không phụ thuộc thời điểm $t$',
      },
      {
        name: 'Hệ thức độc lập giữa vận tốc và gia tốc',
        latex: '\\left(\\frac{v}{v_{\\max}}\\right)^2 + \\left(\\frac{a}{a_{\\max}}\\right)^2 = 1',
        variables: 'Vì vận tốc và gia tốc vuông pha nhau ($\\Delta\\varphi = \\pi/2$)',
      },
    ],
    keyNotes: [
      'Khi vật đi từ biên về vị trí cân bằng là chuyển động nhanh dần (không đều); đi từ vị trí cân bằng ra biên là chậm dần.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b04',
    coreConcepts: [
      'Phương pháp đọc đồ thị $x - t, v - t, a - t$: xác định biên độ từ đỉnh đồ thị, chu kì $T$ từ khoảng cách giữa hai đỉnh liên tiếp (hoặc hai lần qua $0$ cùng chiều), và pha ban đầu $\\varphi$ từ giá trị và chiều biến thiên tại $t = 0$.',
      'Sử dụng hệ thức độc lập thời gian giúp tìm nhanh $v$, $a$ khi biết li độ $x$ mà không cần tìm thời điểm $t$.',
    ],
    importantFormulas: [
      {
        name: 'Xác định biên độ & tần số góc từ giá trị cực đại',
        latex: '\\omega = \\frac{a_{\\max}}{v_{\\max}}, \\qquad A = \\frac{v_{\\max}^2}{a_{\\max}}',
        variables: '$v_{\\max}$: tốc độ cực đại; $a_{\\max}$: gia tốc cực đại',
      },
      {
        name: 'Pha ban đầu tại $t = 0$',
        latex: '\\cos\\varphi = \\frac{x_0}{A} \\quad (v_0 > 0 \\Rightarrow \\varphi < 0; \\; v_0 < 0 \\Rightarrow \\varphi > 0)',
        variables: '$x_0, v_0$: li độ và vận tốc tại thời điểm ban đầu $t = 0$',
      },
    ],
    keyNotes: [
      'Luôn đồng nhất đơn vị (m với m/s, m/s² hoặc cm với cm/s, cm/s²) trước khi thay vào hệ thức độc lập.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b05',
    coreConcepts: [
      'Trong dao động điều hòa không ma sát, động năng và thế năng chuyển hóa qua lại liên tục cho nhau còn cơ năng toàn phần được bảo toàn và tỉ lệ với bình phương biên độ $A^2$.',
      'Động năng và thế năng biến thiên tuần hoàn với tần số góc $2\\omega$, tần số $2f$ và chu kì $T\' = T/2$.',
      'Con lắc lò xo và con lắc đơn (góc nhỏ) là hai hệ dao động điều hòa tiêu biểu trong chương trình.',
    ],
    importantFormulas: [
      {
        name: 'Động năng và thế năng trong dao động điều hòa',
        latex: 'W_{\\text{đ}} = \\frac{1}{2}m\\omega^2(A^2 - x^2), \\qquad W_t = \\frac{1}{2}m\\omega^2 x^2',
        variables: '$m$: khối lượng vật dao động (kg); $\\omega$: tần số góc (rad/s); $x$: li độ (m)',
        unit: 'J',
      },
      {
        name: 'Cơ năng dao động điều hòa',
        latex: 'W = W_{\\text{đ}} + W_t = \\frac{1}{2}m\\omega^2 A^2 = \\frac{1}{2}kA^2',
        variables: '$k = m\\omega^2$: độ cứng lò xo (N/m); $A$: biên độ (m)',
        unit: 'J',
      },
      {
        name: 'Tần số góc & chu kì con lắc lò xo',
        latex: '\\omega = \\sqrt{\\frac{k}{m}}, \\qquad T = 2\\pi\\sqrt{\\frac{m}{k}}',
        variables: '$k$: độ cứng lò xo (N/m); $m$: khối lượng quả nặng (kg)',
      },
      {
        name: 'Tần số góc & chu kì con lắc đơn (góc nhỏ)',
        latex: '\\omega = \\sqrt{\\frac{g}{l}}, \\qquad T = 2\\pi\\sqrt{\\frac{l}{g}}',
        variables: '$l$: chiều dài dây treo (m); $g$: gia tốc rơi tự do (m/s²)',
      },
    ],
    keyNotes: [
      'Khi $x = \\pm\\frac{A}{\\sqrt{2}}$ thì động năng bằng thế năng ($W_{\\text{đ}} = W_t = \\frac{W}{2}$).',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b06',
    coreConcepts: [
      'Dao động tắt dần có biên độ và năng lượng giảm dần theo thời gian do lực cản hoặc ma sát; lực cản càng lớn dao động tắt càng nhanh.',
      'Dao động cưỡng bức xảy ra dưới tác dụng của ngoại lực tuần hoàn $F = F_0\\cos(\\omega_F t + \\varphi)$; ở giai đoạn ổn định, hệ dao động điều hòa với tần số bằng đúng tần số của ngoại lực.',
      'Hiện tượng cộng hưởng xảy ra khi tần số ngoại lực cưỡng bức bằng tần số riêng của hệ ($f = f_0$), làm biên độ dao động cưỡng bức đạt giá trị cực đại.',
    ],
    importantFormulas: [
      {
        name: 'Điều kiện cộng hưởng cơ',
        latex: 'f_{\\text{ngoại lực}} = f_0 \\iff \\omega_{\\text{ngoại lực}} = \\omega_0 \\iff T_{\\text{ngoại lực}} = T_0',
        variables: '$f_0$: tần số dao động riêng của hệ (Hz)',
      },
    ],
    keyNotes: [
      'Cộng hưởng có lợi trong hộp cộng hưởng đàn guitar, lò vi sóng; nhưng cần tránh trong thiết kế cầu, tòa nhà và bệ máy để không gây gãy đổ.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b07',
    coreConcepts: [
      'Đồ thị động năng – li độ ($W_{\\text{đ}} - x$) là parabol úp ngược; đồ thị thế năng – li độ ($W_t - x$) là parabol ngửa lên; tổng tung độ tại mọi điểm $x$ bằng hằng số cơ năng $W$.',
      'Khi biết tỉ số $W_{\\text{đ}} / W_t = n$ ta xác định ngay li độ $|x| = \\frac{A}{\\sqrt{n+1}}$.',
    ],
    importantFormulas: [
      {
        name: 'Tỉ số động năng – thế năng theo li độ',
        latex: '\\frac{W_t}{W} = \\left(\\frac{x}{A}\\right)^2, \\qquad \\frac{W_{\\text{đ}}}{W} = 1 - \\left(\\frac{x}{A}\\right)^2',
        variables: '$W$: cơ năng toàn phần (J); $A$: biên độ (m)',
      },
      {
        name: 'Tính độ cứng và khối lượng từ năng lượng',
        latex: 'k = \\frac{2W}{A^2}, \\qquad m = \\frac{2W}{v_{\\max}^2}',
        variables: '$W$: cơ năng (J); $A$: biên độ (m); $v_{\\max}$: tốc độ cực đại (m/s)',
      },
    ],
    keyNotes: [
      'Nhớ đổi biên độ $A$ sang mét (m) và khối lượng $m$ sang kilôgam (kg) để cơ năng có đơn vị Jun (J).',
    ],
  },

  // =========================================================================
  // CHƯƠNG II: SÓNG (BÀI 8 – BÀI 15)
  // =========================================================================
  {
    lessonId: 'kntt_g11_main_b08',
    coreConcepts: [
      'Sóng cơ là sự lan truyền dao động cơ học trong môi trường vật chất đàn hồi (rắn, lỏng, khí); khi sóng truyền đi, các phần tử môi trường chỉ dao động tại chỗ còn pha dao động và năng lượng truyền đi.',
      'Biên độ sóng $A$, chu kì $T$, tần số $f$ của sóng trùng với biên độ, chu kì, tần số dao động của nguồn sóng.',
      'Bước sóng $\\lambda$ là quãng đường sóng truyền đi trong một chu kì, đồng thời bằng khoảng cách ngắn nhất giữa hai điểm dao động cùng pha trên cùng một phương truyền sóng.',
    ],
    importantFormulas: [
      {
        name: 'Công thức bước sóng',
        latex: '\\lambda = v \\cdot T = \\frac{v}{f}',
        variables: '$\\lambda$: bước sóng (m); $v$: tốc độ truyền sóng (m/s); $T$: chu kì (s); $f$: tần số (Hz)',
        unit: 'm',
      },
      {
        name: 'Độ lệch pha giữa hai điểm cách nhau $d$ trên phương truyền sóng',
        latex: '\\Delta \\varphi = \\frac{2\\pi d}{\\lambda}',
        variables: '$d$: khoảng cách giữa hai điểm dọc theo tia truyền sóng (m)',
        unit: 'rad',
      },
    ],
    keyNotes: [
      'Tốc độ truyền sóng $v$ phụ thuộc vào bản chất và nhiệt độ của môi trường truyền, không phụ thuộc tần số nguồn.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b09',
    coreConcepts: [
      'Sóng ngang có phương dao động của các phần tử vuông góc với phương truyền sóng (truyền được trong chất rắn và trên bề mặt chất lỏng).',
      'Sóng dọc có phương dao động của các phần tử trùng với phương truyền sóng (truyền được trong cả chất rắn, chất lỏng và chất khí, điển hình là sóng âm trong không khí).',
      'Sóng truyền năng lượng từ nguồn ra xa; cường độ sóng $I$ bằng năng lượng truyền qua một đơn vị diện tích vuông góc phương truyền trong một đơn vị thời gian.',
    ],
    importantFormulas: [
      {
        name: 'Cường độ sóng',
        latex: 'I = \\frac{E}{S \\cdot t} = \\frac{\\mathcal{P}}{S}',
        variables: '$E$: năng lượng sóng (J); $\\mathcal{P}$: công suất nguồn sóng (W); $S$: diện tích mặt vuông góc phương truyền (m²)',
        unit: 'W/m²',
      },
      {
        name: 'Cường độ sóng cầu đẳng hướng ở khoảng cách $r$',
        latex: 'I = \\frac{\\mathcal{P}}{4\\pi r^2}',
        variables: '$r$: khoảng cách từ nguồn điểm đến vị trí xét (m)',
        unit: 'W/m²',
      },
    ],
    keyNotes: [
      'Sóng cơ không truyền được trong chân không vì chân không không có các phần tử vật chất đàn hồi.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b10',
    coreConcepts: [
      'Tần số sóng âm được đo bằng cách thu tín hiệu âm thanh qua micro nối với dao động kí điện tử (hoặc cảm biến âm thanh kết nối máy tính).',
      'Trên màn hình dao động kí, đọc số ô ngang ứng với một (hoặc nhiều) chu kì sóng rồi nhân với hệ số thời gian trên mỗi ô (Time/div) để tìm chu kì $T$.',
    ],
    importantFormulas: [
      {
        name: 'Xác định chu kì và tần số từ dao động kí',
        latex: 'T = n_{\\text{ô}} \\cdot (\\text{Time/div}), \\qquad f = \\frac{1}{T}',
        variables: '$n_{\\text{ô}}$: số ô ngang ứng với 1 chu kì sóng; Time/div: thời gian ứng với 1 ô chia (s/ô hoặc ms/ô)',
        unit: 'Hz',
      },
    ],
    keyNotes: [
      'Đo tổng độ rộng của nhiều chu kì (ví dụ $5T$ hoặc $10T$) rồi chia cho số chu kì giúp giảm sai số đọc vạch chia.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b11',
    coreConcepts: [
      'Sóng điện từ là sóng ngang có thể truyền được trong cả môi trường vật chất lẫn chân không; trong chân không mọi sóng điện từ đều truyền với tốc độ $c = 3 \\cdot 10^8\\text{ m/s}$.',
      'Thang sóng điện từ sắp xếp theo bước sóng giảm dần (tần số tăng dần): Sóng vô tuyến $\\rightarrow$ Tia hồng ngoại $\\rightarrow$ Ánh sáng nhìn thấy ($0{,}38\\,\\mu\\text{m} - 0{,}76\\,\\mu\\text{m}$) $\\rightarrow$ Tia tử ngoại $\\rightarrow$ Tia X $\\rightarrow$ Tia gamma ($\\gamma$).',
      'Các bức xạ khác nhau có tính chất và ứng dụng khác nhau: truyền thông, sưởi ấm, quang học, tiệt trùng, chụp X-quang và xạ trị.',
    ],
    importantFormulas: [
      {
        name: 'Liên hệ bước sóng và tần số sóng điện từ trong chân không',
        latex: '\\lambda = \\frac{c}{f} = c \\cdot T',
        variables: '$c \\approx 3 \\cdot 10^8\\text{ m/s}$: tốc độ ánh sáng trong chân không; $f$: tần số (Hz); $\\lambda$: bước sóng (m)',
        unit: 'm',
      },
    ],
    keyNotes: [
      'Khi sóng điện từ truyền từ chân không vào môi trường chiết suất $n$, tần số $f$ không đổi còn tốc độ và bước sóng giảm $n$ lần ($v = c/n$, $\\lambda\' = \\lambda/n$).',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b12',
    coreConcepts: [
      'Giao thoa sóng là sự tổng hợp của hai hay nhiều sóng kết hợp (cùng tần số và hiệu số pha không đổi theo thời gian) tạo ra các vân cực đại và cực tiểu ổn định trong không gian.',
      'Trong giao thoa sóng cơ từ hai nguồn cùng pha: điểm cực đại có hiệu đường đi bằng số nguyên lần bước sóng, điểm cực tiểu bằng số bán nguyên lần bước sóng.',
      'Thí nghiệm khe Young chứng minh ánh sáng có tính chất sóng; trên màn quan sát xuất hiện các vân sáng và vân tối xen kẽ đều đặn với khoảng vân $i$.',
    ],
    importantFormulas: [
      {
        name: 'Điều kiện cực đại & cực tiểu giao thoa (2 nguồn cùng pha)',
        latex: 'd_2 - d_1 = k\\lambda \\;\\text{(cực đại)}, \\qquad d_2 - d_1 = \\left(k + \\frac{1}{2}\\right)\\lambda \\;\\text{(cực tiểu)}',
        variables: '$d_1, d_2$: khoảng cách từ điểm xét đến hai nguồn (m); $k \\in \\mathbb{Z}$',
      },
      {
        name: 'Khoảng vân giao thoa ánh sáng (khe Young)',
        latex: 'i = \\frac{\\lambda D}{a}',
        variables: '$\\lambda$: bước sóng ánh sáng (m); $D$: khoảng cách từ mặt phẳng hai khe đến màn (m); $a$: khoảng cách giữa hai khe (m)',
        unit: 'm (hoặc mm)',
      },
      {
        name: 'Vị trí vân sáng & vân tối trên màn',
        latex: 'x_s = k i, \\qquad x_t = \\left(k + \\frac{1}{2}\\right)i',
        variables: '$k = 0$: vân sáng trung tâm; $k = \\pm 1, \\pm 2, \\dots$: vân sáng bậc $|k|$',
      },
    ],
    keyNotes: [
      'Đổi đơn vị tiện lợi cho khe Young: $a$ (mm), $D$ (m), $\\lambda$ ($\\mu\\text{m}$) $\\implies i$ ra ngay đơn vị mm.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b13',
    coreConcepts: [
      'Sóng dừng hình thành do sự giao thoa giữa sóng tới và sóng phản xạ truyền ngược chiều trên cùng một phương, tạo ra các nút sóng (đứng yên) và bụng sóng (dao động biên độ cực đại) cố định.',
      'Khoảng cách giữa hai nút liên tiếp hoặc hai bụng liên tiếp bằng $\\frac{\\lambda}{2}$; khoảng cách giữa một nút và một bụng liền kề bằng $\\frac{\\lambda}{4}$.',
      'Khi phản xạ trên vật cản cố định, sóng phản xạ ngược pha với sóng tới tại điểm phản xạ (tạo nút); khi phản xạ trên vật cản tự do, sóng phản xạ cùng pha với sóng tới (tạo bụng).',
    ],
    importantFormulas: [
      {
        name: 'Điều kiện sóng dừng trên dây hai đầu cố định',
        latex: 'L = n \\frac{\\lambda}{2} \\qquad (n = 1, 2, 3, \\dots)',
        variables: '$L$: chiều dài dây (m); $n$: số bó sóng (số bụng sóng); số nút sóng $= n + 1$',
      },
      {
        name: 'Điều kiện sóng dừng trên dây một đầu cố định, một đầu tự do',
        latex: 'L = (2n + 1)\\frac{\\lambda}{4} \\qquad (n = 0, 1, 2, \\dots)',
        variables: '$L$: chiều dài dây/cột khí (m); số nút sóng $=$ số bụng sóng $= n + 1$',
      },
    ],
    keyNotes: [
      'Tần số cơ bản (họa âm bậc 1) trên dây hai đầu cố định là $f_1 = \\frac{v}{2L}$, các tần số sóng dừng tiếp theo là $f_n = n f_1$.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b14',
    coreConcepts: [
      'Khi giải bài tập sóng dừng, xác định rõ điều kiện hai đầu dây (hai đầu cố định hay một đầu tự do) và đếm đúng số bụng, số nút.',
      'Các điểm nằm trong cùng một bó sóng luôn dao động cùng pha; hai điểm nằm ở hai bó liền kề dao động ngược pha nhau.',
    ],
    importantFormulas: [
      {
        name: 'Tần số tạo sóng dừng (hai đầu cố định)',
        latex: 'f_n = n \\frac{v}{2L}, \\qquad \\Delta f = f_{n+1} - f_n = \\frac{v}{2L}',
        variables: '$v$: tốc độ truyền sóng trên dây (m/s); $L$: chiều dài dây (m)',
        unit: 'Hz',
      },
      {
        name: 'Tần số tạo sóng dừng (một đầu cố định, một đầu tự do)',
        latex: 'f_n = (2n + 1)\\frac{v}{4L}',
        variables: '$n = 0, 1, 2, \\dots$; tần số nhỏ nhất $f_{\\min} = \\frac{v}{4L}$',
        unit: 'Hz',
      },
    ],
    keyNotes: [
      'Khoảng cách giữa $m$ nút sóng liên tiếp là $(m - 1)\\frac{\\lambda}{2}$.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b15',
    coreConcepts: [
      'Đo tốc độ truyền âm trong không khí bằng hiện tượng sóng dừng trong ống trụ thủy tinh (ống cộng hưởng) có pít-tông dịch chuyển và loa phát âm tần số $f$ biết trước.',
      'Dịch chuyển pít-tông để tìm các vị trí $l_1, l_2$ mà âm nghe to nhất (cộng hưởng sóng dừng, bụng ở miệng ống, nút ở mặt pít-tông).',
    ],
    importantFormulas: [
      {
        name: 'Bước sóng và tốc độ truyền âm từ hai vị trí cộng hưởng liên tiếp',
        latex: '\\frac{\\lambda}{2} = l_2 - l_1 \\implies v = \\lambda f = 2 f (l_2 - l_1)',
        variables: '$l_1, l_2$: hai vị trí liên tiếp của pít-tông cho âm to nhất (m); $f$: tần số máy phát âm (Hz)',
        unit: 'm/s',
      },
    ],
    keyNotes: [
      'Dùng hiệu $l_2 - l_1$ giúp loại bỏ sai số hiệu chỉnh miệng ống (bụng sóng nằm hơi nhô ra ngoài miệng ống một chút).',
    ],
  },

  // =========================================================================
  // CHƯƠNG III: ĐIỆN TRƯỜNG (BÀI 16 – BÀI 21)
  // =========================================================================
  {
    lessonId: 'kntt_g11_main_b16',
    coreConcepts: [
      'Có hai loại điện tích: dương và âm; điện tích cùng dấu đẩy nhau, trái dấu hút nhau.',
      'Định luật bảo toàn điện tích: Trong một hệ cô lập về điện, tổng đại số các điện tích luôn không đổi.',
      'Định luật Coulomb: Lực tương tác giữa hai điện tích điểm trong chân không có phương nằm trên đường thẳng nối hai điện tích, độ lớn tỉ lệ thuận với tích độ lớn hai điện tích và tỉ lệ nghịch với bình phương khoảng cách giữa chúng.',
    ],
    importantFormulas: [
      {
        name: 'Định luật Coulomb (chân không / điện môi đồng chất)',
        latex: 'F = k \\frac{|q_1 q_2|}{\\varepsilon r^2} = \\frac{|q_1 q_2|}{4\\pi \\varepsilon_0 \\varepsilon r^2}',
        variables: '$k = 9 \\cdot 10^9\\text{ N}\\cdot\\text{m}^2/\\text{C}^2$; $\\varepsilon_0 \\approx 8{,}85 \\cdot 10^{-12}\\text{ C}^2/(\\text{N}\\cdot\\text{m}^2)$; $\\varepsilon$: hằng số điện môi ($\\varepsilon = 1$ trong chân không); $r$: khoảng cách (m)',
        unit: 'N',
      },
      {
        name: 'Điện tích nguyên tố',
        latex: 'e = 1{,}6 \\cdot 10^{-19}\\text{ C}',
        variables: 'Điện tích của electron là $-e$, của proton là $+e$',
        unit: 'C',
      },
    ],
    keyNotes: [
      'Khi đặt hai điện tích trong điện môi có hằng số $\\varepsilon > 1$, lực tương tác Coulomb giảm $\\varepsilon$ lần so với trong chân không.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b17',
    coreConcepts: [
      'Điện trường là dạng vật chất bao quanh điện tích, gắn liền với điện tích và truyền tương tác điện lên các điện tích khác đặt trong nó.',
      'Cường độ điện trường $\\vec{E}$ đặc trưng cho độ mạnh yếu của điện trường về phương diện tác dụng lực; hướng của $\\vec{E}$ hướng ra xa điện tích dương và hướng vào điện tích âm.',
      'Nguyên lí chồng chất điện trường: Cường độ điện trường tổng hợp do nhiều điện tích gây ra tại một điểm bằng tổng vectơ các cường độ điện trường thành phần.',
    ],
    importantFormulas: [
      {
        name: 'Định nghĩa cường độ điện trường & lực điện',
        latex: '\\vec{E} = \\frac{\\vec{F}}{q} \\iff \\vec{F} = q\\vec{E}',
        variables: '$\\vec{F}$: lực điện tác dụng lên điện tích thử $q$ (N); $\\vec{E}$: cường độ điện trường (V/m hoặc N/C)',
        unit: 'V/m (hoặc N/C)',
      },
      {
        name: 'Cường độ điện trường do một điện tích điểm $Q$ gây ra',
        latex: 'E = k \\frac{|Q|}{\\varepsilon r^2}',
        variables: '$Q$: điện tích nguồn (C); $r$: khoảng cách từ $Q$ đến điểm xét (m)',
        unit: 'V/m',
      },
      {
        name: 'Nguyên lí chồng chất điện trường',
        latex: '\\vec{E} = \\vec{E}_1 + \\vec{E}_2 + \\dots + \\vec{E}_n',
        variables: 'Cộng vectơ theo quy tắc hình bình hành',
      },
    ],
    keyNotes: [
      'Đường sức điện không bao giờ cắt nhau; nơi đường sức dày thì điện trường mạnh, nơi thưa thì điện trường yếu.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b18',
    coreConcepts: [
      'Điện trường đều có vectơ cường độ điện trường $\\vec{E}$ giống nhau tại mọi điểm (cùng phương, cùng chiều, cùng độ lớn); các đường sức là những đường thẳng song song cách đều.',
      'Khoảng không gian giữa hai bản kim loại phẳng đặt song song, tích điện trái dấu cùng độ lớn tạo ra điện trường đều.',
      'Điện tích bay vuông góc vào điện trường đều chịu lực điện không đổi vuông góc vận tốc đầu nên có quỹ đạo dạng parabol (tương tự chuyển động ném ngang).',
    ],
    importantFormulas: [
      {
        name: 'Cường độ điện trường đều giữa hai bản phẳng song song',
        latex: 'E = \\frac{U}{d}',
        variables: '$U$: hiệu điện thế giữa hai bản (V); $d$: khoảng cách giữa hai bản (m)',
        unit: 'V/m',
      },
      {
        name: 'Gia tốc và quỹ đạo điện tích bay ngang vào điện trường đều',
        latex: 'a_y = \\frac{|q|E}{m}, \\qquad y = \\frac{|q|E}{2 m v_0^2} x^2',
        variables: '$v_0$: vận tốc ban đầu song song hai bản (m/s); $m$: khối lượng hạt mang điện (kg)',
      },
    ],
    keyNotes: [
      'Điện tích dương chịu lực cùng chiều $\\vec{E}$ (lệch về bản âm); điện tích âm (như electron) chịu lực ngược chiều $\\vec{E}$ (lệch về bản dương).',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b19',
    coreConcepts: [
      'Công của lực điện khi di chuyển điện tích $q$ trong điện trường đều chỉ phụ thuộc vị trí điểm đầu và điểm cuối, không phụ thuộc hình dạng đường đi (lực điện là lực thế).',
      'Thế năng của điện tích $q$ tại điểm $M$ trong điện trường bằng công của lực điện khi đưa điện tích đó từ $M$ ra xa vô cực (hoặc về bản mốc thế năng).',
    ],
    importantFormulas: [
      {
        name: 'Công của lực điện trong điện trường đều',
        latex: 'A_{MN} = q E d',
        variables: '$q$: điện tích dịch chuyển (C); $E$: cường độ điện trường (V/m); $d = \\overline{M\'N\'}$: hình chiếu đại số của $\\overrightarrow{MN}$ lên phương đường sức (m)',
        unit: 'J',
      },
      {
        name: 'Thế năng điện & liên hệ với công lực điện',
        latex: 'W_M = A_{M\\infty}, \\qquad A_{MN} = W_M - W_N',
        variables: '$W_M, W_N$: thế năng điện tại $M$ và $N$ (J)',
        unit: 'J',
      },
    ],
    keyNotes: [
      'Nếu hình chiếu $d$ cùng chiều đường sức thì $d > 0$, ngược chiều đường sức thì $d < 0$; giữ nguyên dấu đại số của cả $q$ và $d$.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b20',
    coreConcepts: [
      'Điện thế $V_M$ tại một điểm trong điện trường đặc trưng cho điện trường về phương diện tạo ra thế năng tại điểm đó (không phụ thuộc độ lớn điện tích thử $q$).',
      'Hiệu điện thế $U_{MN} = V_M - V_N$ đặc trưng cho khả năng sinh công của điện trường khi dịch chuyển đơn vị điện tích từ $M$ đến $N$.',
      'Đi dọc theo chiều đường sức điện thì điện thế luôn giảm dần.',
    ],
    importantFormulas: [
      {
        name: 'Điện thế tại điểm $M$',
        latex: 'V_M = \\frac{W_M}{q} = \\frac{A_{M\\infty}}{q}',
        variables: '$W_M$: thế năng của điện tích $q$ tại $M$ (J)',
        unit: 'V (Vôn)',
      },
      {
        name: 'Hiệu điện thế & liên hệ công lực điện',
        latex: 'U_{MN} = V_M - V_N = \\frac{A_{MN}}{q} \\implies A_{MN} = q U_{MN}',
        variables: '$U_{MN}$: hiệu điện thế giữa hai điểm $M$ và $N$ (V)',
        unit: 'V',
      },
      {
        name: 'Liên hệ hiệu điện thế và cường độ điện trường đều',
        latex: 'U_{MN} = E \\cdot d',
        variables: '$d$: hình chiếu đại số độ dịch chuyển theo chiều đường sức (m)',
      },
    ],
    keyNotes: [
      'Ngoài Jun (J), năng lượng hạt vi mô còn dùng đơn vị electron-vôn: $1\\text{ eV} = 1{,}6 \\cdot 10^{-19}\\text{ J}$.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b21',
    coreConcepts: [
      'Tụ điện là hệ hai vật dẫn đặt gần nhau và ngăn cách bằng lớp điện môi, có chức năng tích và phóng điện tích cũng như tích trữ năng lượng điện trường.',
      'Điện dung $C$ đặc trưng cho khả năng tích điện của tụ điện ở một hiệu điện thế xác định, phụ thuộc vào cấu tạo hình học và lớp điện môi.',
      'Có thể ghép tụ điện nối tiếp (tăng điện áp chịu đựng, giảm điện dung) hoặc ghép song song (tăng điện dung tổng).',
    ],
    importantFormulas: [
      {
        name: 'Điện dung của tụ điện',
        latex: 'C = \\frac{Q}{U} \\iff Q = C U',
        variables: '$Q$: điện tích trên bản dương (C); $U$: hiệu điện thế giữa hai bản (V); $C$: điện dung (F)',
        unit: 'F (Fara); $1\\,\\mu\\text{F} = 10^{-6}\\text{ F},\\; 1\\text{ nF} = 10^{-9}\\text{ F},\\; 1\\text{ pF} = 10^{-12}\\text{ F}$',
      },
      {
        name: 'Ghép tụ nối tiếp & ghép tụ song song',
        latex: '\\frac{1}{C_{\\text{nt}}} = \\frac{1}{C_1} + \\frac{1}{C_2} + \\dots, \\qquad C_{\\text{ss}} = C_1 + C_2 + \\dots',
        variables: 'Nối tiếp: $Q = Q_1 = Q_2$, $U = U_1 + U_2$; Song song: $U = U_1 = U_2$, $Q = Q_1 + Q_2$',
      },
      {
        name: 'Năng lượng điện trường của tụ điện',
        latex: 'W = \\frac{1}{2} Q U = \\frac{1}{2} C U^2 = \\frac{Q^2}{2C}',
        variables: '$W$: năng lượng tích trữ trong tụ điện (J)',
        unit: 'J',
      },
    ],
    keyNotes: [
      'Không đặt hiệu điện thế vượt quá hiệu điện thế giới hạn $U_{\\text{gh}}$ ghi trên vỏ tụ để tránh đánh thủng điện môi.',
    ],
  },

  // =========================================================================
  // CHƯƠNG IV: DÒNG ĐIỆN. MẠCH ĐIỆN (BÀI 22 – BÀI 26)
  // =========================================================================
  {
    lessonId: 'kntt_g11_main_b22',
    coreConcepts: [
      'Dòng điện là dòng dịch chuyển có hướng của các hạt mang điện; chiều quy ước của dòng điện là chiều dịch chuyển của điện tích dương (ngược chiều dịch chuyển của electron tự do trong kim loại).',
      'Cường độ dòng điện đặc trưng cho tác dụng mạnh hay yếu của dòng điện, bằng điện lượng dịch chuyển qua tiết diện thẳng của vật dẫn trong một đơn vị thời gian.',
      'Trong dây dẫn kim loại, vận tốc trôi $v$ của các electron tự do rất nhỏ (cỡ mm/s hoặc nhỏ hơn), dù tín hiệu điện trường lan truyền rất nhanh.',
    ],
    importantFormulas: [
      {
        name: 'Cường độ dòng điện không đổi',
        latex: 'I = \\frac{\\Delta q}{\\Delta t}',
        variables: '$\\Delta q$: điện lượng dịch chuyển qua tiết diện thẳng (C); $\\Delta t$: thời gian (s)',
        unit: 'A (Ampe; 1 A = 1 C/s)',
      },
      {
        name: 'Liên hệ cường độ dòng điện với mật độ hạt tải & vận tốc trôi',
        latex: 'I = S n v e',
        variables: '$S$: tiết diện dây (m²); $n$: mật độ electron tự do ($\\text{m}^{-3}$); $v$: tốc độ dịch chuyển có hướng (m/s); $e = 1{,}6 \\cdot 10^{-19}\\text{ C}$',
        unit: 'A',
      },
    ],
    keyNotes: [
      'Số electron dịch chuyển qua tiết diện dây trong thời gian $t$ là $N = \\frac{\\Delta q}{e} = \\frac{I \\cdot t}{e}$.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b23',
    coreConcepts: [
      'Điện trở đặc trưng cho mức độ cản trở dòng điện của vật dẫn; với vật dẫn kim loại ở nhiệt độ không đổi, đường đặc trưng $I - U$ là đường thẳng qua gốc tọa độ.',
      'Định luật Ohm cho vật dẫn kim loại: Cường độ dòng điện chạy qua vật dẫn tỉ lệ thuận với hiệu điện thế đặt vào hai đầu và tỉ lệ nghịch với điện trở của nó.',
      'Điện trở kim loại tăng khi nhiệt độ tăng; điện trở nhiệt NTC (bán dẫn) giảm khi nhiệt độ tăng còn PTC tăng mạnh theo nhiệt độ.',
    ],
    importantFormulas: [
      {
        name: 'Định luật Ohm cho đoạn mạch chứa điện trở $R$',
        latex: 'I = \\frac{U}{R} \\iff R = \\frac{U}{I}',
        variables: '$U$: hiệu điện thế hai đầu vật dẫn (V); $I$: cường độ dòng điện (A); $R$: điện trở ($\\Omega$)',
        unit: '$\\Omega$ (Ôm)',
      },
      {
        name: 'Điện trở của dây dẫn đồng chất tiết diện đều',
        latex: 'R = \\rho \\frac{l}{S}',
        variables: '$\\rho$: điện trở suất ($\\Omega\\cdot\\text{m}$); $l$: chiều dài dây (m); $S$: tiết diện dây (m²)',
        unit: '$\\Omega$',
      },
      {
        name: 'Ghép điện trở nối tiếp & song song',
        latex: 'R_{\\text{nt}} = R_1 + R_2 + \\dots, \\qquad \\frac{1}{R_{\\text{ss}}} = \\frac{1}{R_1} + \\frac{1}{R_2} + \\dots',
        variables: 'Nối tiếp: cùng $I$; Song song: cùng $U$',
      },
    ],
    keyNotes: [
      'Đèn sợi đốt có đường đặc trưng $I - U$ cong vì khi dòng điện tăng, nhiệt độ dây tóc tăng mạnh làm điện trở tăng.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b24',
    coreConcepts: [
      'Nguồn điện tạo ra và duy trì hiệu điện thế giữa hai cực nhờ lực lạ bên trong nguồn thực hiện công tách các điện tích.',
      'Suất điện động $\\mathscr{E}$ đặc trưng cho khả năng thực hiện công của nguồn điện; nguồn thực tế luôn có điện trở trong $r$.',
      'Khi nguồn phát dòng điện ra mạch ngoài, hiệu điện thế giữa hai cực nguồn nhỏ hơn suất điện động một lượng bằng độ giảm thế trong nguồn $Ir$.',
    ],
    importantFormulas: [
      {
        name: 'Suất điện động của nguồn điện',
        latex: '\\mathscr{E} = \\frac{A_{\\text{lạ}}}{q}',
        variables: '$A_{\\text{lạ}}$: công của lực lạ dịch chuyển điện tích $q$ bên trong nguồn (J)',
        unit: 'V',
      },
      {
        name: 'Hiệu điện thế hai cực nguồn điện',
        latex: 'U = \\mathscr{E} - I r',
        variables: '$\\mathscr{E}$: suất điện động (V); $r$: điện trở trong ($\\Omega$); $I$: cường độ dòng điện qua nguồn (A)',
        unit: 'V',
      },
      {
        name: 'Định luật Ohm cho toàn mạch kín',
        latex: 'I = \\frac{\\mathscr{E}}{R_N + r}',
        variables: '$R_N$: điện trở tương đương của mạch ngoài ($\\Omega$)',
        unit: 'A',
      },
    ],
    keyNotes: [
      'Khi mạch hở ($I = 0$) thì $U = \\mathscr{E}$; khi đoản mạch ($R_N \\approx 0$) dòng điện tăng rất lớn $I_{\\text{đm}} = \\mathscr{E}/r$ gây nguy hiểm cháy nổ.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b25',
    coreConcepts: [
      'Năng lượng điện tiêu thụ của một đoạn mạch bằng công của lực điện thực hiện khi dịch chuyển các điện tích qua đoạn mạch đó.',
      'Công suất tiêu thụ điện đặc trưng cho tốc độ tiêu thụ năng lượng điện của đoạn mạch; trên các dụng cụ điện luôn ghi giá trị định mức $(U_{\\text{đm}}, \\mathcal{P}_{\\text{đm}})$.',
      'Nguồn điện cung cấp năng lượng toàn phần $A_{\\text{ng}} = \\mathscr{E}It$ cho cả mạch ngoài và phần tỏa nhiệt bên trong nguồn.',
    ],
    importantFormulas: [
      {
        name: 'Năng lượng điện & công suất tiêu thụ đoạn mạch',
        latex: 'W = A = U I t, \\qquad \\mathcal{P} = U I',
        variables: '$U$: hiệu điện thế (V); $I$: cường độ dòng điện (A); $t$: thời gian (s)',
        unit: 'J và W',
      },
      {
        name: 'Định luật Joule–Lenz (đoạn mạch chỉ có điện trở thuần $R$)',
        latex: 'Q = R I^2 t = \\frac{U^2}{R} t, \\qquad \\mathcal{P}_R = R I^2 = \\frac{U^2}{R}',
        variables: '$Q$: nhiệt lượng tỏa ra trên điện trở $R$ (J)',
        unit: 'J',
      },
      {
        name: 'Năng lượng, công suất & hiệu suất của nguồn điện',
        latex: 'A_{\\text{ng}} = \\mathscr{E} I t, \\qquad \\mathcal{P}_{\\text{ng}} = \\mathscr{E} I, \\qquad H = \\frac{U}{\\mathscr{E}} = \\frac{R_N}{R_N + r}',
        variables: '$H$: hiệu suất nguồn điện cấp cho mạch ngoài thuần trở $R_N$',
      },
    ],
    keyNotes: [
      '1 số điện trên công tơ điện ứng với $1\\text{ kWh} = 3{,}6 \\cdot 10^6\\text{ J}$.',
    ],
  },
  {
    lessonId: 'kntt_g11_main_b26',
    coreConcepts: [
      'Thí nghiệm mắc pin nối tiếp với biến trở $R$, ampe kế đo $I$ và vôn kế mắc song song hai cực pin đo hiệu điện thế $U$.',
      'Thay đổi giá trị biến trở để ghi nhiều cặp số liệu $(I, U)$, sau đó vẽ đồ thị $U$ theo $I$.',
      'Đồ thị $U = \\mathscr{E} - r I$ là đường thẳng dốc xuống: giao điểm với trục tung $U$ là suất điện động $\\mathscr{E}$, độ lớn hệ số góc là điện trở trong $r$.',
    ],
    importantFormulas: [
      {
        name: 'Xác định $\\mathscr{E}$ và $r$ từ đồ thị $U - I$',
        latex: 'U = \\mathscr{E} - r I \\implies r = -\\frac{\\Delta U}{\\Delta I} = \\frac{U_1 - U_2}{I_2 - I_1}',
        variables: '$(I_1, U_1), (I_2, U_2)$: hai điểm nằm trên đường thẳng khớp tốt nhất của đồ thị $U - I$',
      },
    ],
    keyNotes: [
      'Chỉ đóng công tắc trong thời gian ngắn khi đọc số chỉ để tránh pin nóng lên và sụt suất điện động.',
    ],
  },

  // =========================================================================
  // CHUYÊN ĐỀ HỌC TẬP VẬT LÍ 11 (BÀI 1 – BÀI 9)
  // =========================================================================
  {
    lessonId: 'kntt_g11_spec_b01',
    coreConcepts: [
      'Mọi vật có khối lượng đều tạo ra xung quanh nó một trường hấp dẫn và tác dụng lực hút lên mọi vật khác đặt trong trường đó.',
      'Định luật vạn vật hấp dẫn Newton: Lực hút giữa hai chất điểm tỉ lệ thuận với tích hai khối lượng và tỉ lệ nghịch với bình phương khoảng cách giữa chúng.',
      'Đường sức trường hấp dẫn của vật hình cầu đồng chất là các đường thẳng hướng xuyên tâm vào tâm vật.',
    ],
    importantFormulas: [
      {
        name: 'Định luật vạn vật hấp dẫn Newton',
        latex: 'F_{\\text{hd}} = G \\frac{m_1 m_2}{r^2}',
        variables: '$G = 6{,}67 \\cdot 10^{-11}\\text{ N}\\cdot\\text{m}^2/\\text{kg}^2$: hằng số hấp dẫn; $m_1, m_2$: khối lượng (kg); $r$: khoảng cách hai tâm (m)',
        unit: 'N',
      },
    ],
    keyNotes: [
      'Hằng số hấp dẫn $G$ rất nhỏ nên lực hấp dẫn chỉ đáng kể khi ít nhất một vật có khối lượng rất lớn như hành tinh hay ngôi sao.',
    ],
  },
  {
    lessonId: 'kntt_g11_spec_b02',
    coreConcepts: [
      'Cường độ trường hấp dẫn $\\vec{g}$ tại một điểm bằng lực hấp dẫn tác dụng lên một đơn vị khối lượng đặt tại điểm đó, có độ lớn bằng gia tốc rơi tự do tại điểm đó.',
      'Càng lên cao cách xa bề mặt hành tinh, cường độ trường hấp dẫn càng giảm theo quy luật nghịch đảo bình phương khoảng cách tính từ tâm hành tinh.',
    ],
    importantFormulas: [
      {
        name: 'Cường độ trường hấp dẫn của hành tinh khối lượng $M$',
        latex: 'g = \\frac{F_{\\text{hd}}}{m} = G \\frac{M}{r^2} = G \\frac{M}{(R + h)^2}',
        variables: '$M, R$: khối lượng (kg) và bán kính hành tinh (m); $h$: độ cao so với bề mặt (m)',
        unit: 'N/kg (hoặc m/s²)',
      },
      {
        name: 'Liên hệ $g$ theo độ cao $h$',
        latex: 'g_h = g_0 \\left(\\frac{R}{R + h}\\right)^2',
        variables: '$g_0 = G\\frac{M}{R^2}$: cường độ trường hấp dẫn ngay tại bề mặt hành tinh',
      },
    ],
  },
  {
    lessonId: 'kntt_g11_spec_b03',
    coreConcepts: [
      'Chọn mốc thế năng hấp dẫn bằng 0 ở vô cực thì thế năng hấp dẫn và thế hấp dẫn tại mọi điểm đều mang giá trị âm.',
      'Tốc độ vũ trụ cấp I là tốc độ phóng ngang tối thiểu gần bề mặt hành tinh để vệ tinh chuyển động tròn quanh hành tinh mà không rơi xuống.',
      'Vệ tinh địa tĩnh quay trong mặt phẳng xích đạo cùng chiều và cùng chu kì tự quay $24\\text{ h}$ của Trái Đất.',
    ],
    importantFormulas: [
      {
        name: 'Thế năng hấp dẫn & thế hấp dẫn (mốc ở vô cực)',
        latex: 'W_t = -G \\frac{M m}{r}, \\qquad \\Phi = \\frac{W_t}{m} = -G \\frac{M}{r}',
        variables: '$\\Phi$: thế hấp dẫn (J/kg); $r$: khoảng cách tới tâm hành tinh (m)',
        unit: 'J và J/kg',
      },
      {
        name: 'Tốc độ quỹ đạo tròn & tốc độ vũ trụ cấp I',
        latex: 'v = \\sqrt{\\frac{GM}{r}}, \\qquad v_I = \\sqrt{\\frac{GM}{R}} = \\sqrt{g_0 R}',
        variables: 'Với Trái Đất: $v_I \\approx 7{,}9\\text{ km/s}$; tốc độ thoát li $v_{II} = \\sqrt{2}v_I \\approx 11{,}2\\text{ km/s}$',
        unit: 'm/s',
      },
    ],
  },
  {
    lessonId: 'kntt_g11_spec_b04',
    coreConcepts: [
      'Để truyền tín hiệu âm tần (tần số thấp) đi xa bằng sóng vô tuyến cần thực hiện biến điệu: trộn tín hiệu âm tần vào sóng mang cao tần.',
      'Biến điệu biên độ (AM) làm thay đổi biên độ sóng mang theo tín hiệu âm tần, giữ nguyên tần số sóng mang.',
      'Biến điệu tần số (FM) làm thay đổi tần số sóng mang theo tín hiệu âm tần, giữ nguyên biên độ sóng mang; FM ít nhiễu và chất lượng âm thanh cao hơn AM.',
    ],
    importantFormulas: [
      {
        name: 'Tần số sóng mang & băng thông kênh AM',
        latex: 'B_{\\text{AM}} = 2 f_{\\text{âm max}}',
        variables: '$f_{\\text{âm max}}$: tần số lớn nhất của tín hiệu âm tần cần truyền (Hz)',
        unit: 'Hz',
      },
    ],
  },
  {
    lessonId: 'kntt_g11_spec_b05',
    coreConcepts: [
      'Tín hiệu tương tự (Analog) có biên độ biến thiên liên tục theo thời gian; dễ bị biến dạng cộng dồn bởi nhiễu trên đường truyền dài.',
      'Tín hiệu số (Digital) chỉ nhận các mức rời rạc biểu diễn bằng chuỗi bit nhị phân $0$ và $1$, dễ chống nhiễu, mã hóa, nén và tái tạo chính xác.',
      'Bộ chuyển đổi ADC lấy mẫu và lượng tử hóa tín hiệu tương tự thành số; bộ DAC khôi phục tín hiệu số về dạng tương tự.',
    ],
    importantFormulas: [
      {
        name: 'Số mức lượng tử hóa theo độ phân giải $n$ bit',
        latex: 'M = 2^n',
        variables: '$n$: số bit cho mỗi mẫu đo; $M$: tổng số mức biên độ phân biệt được',
      },
    ],
  },
  {
    lessonId: 'kntt_g11_spec_b06',
    coreConcepts: [
      'Khi truyền trên dây đồng, cáp đồng trục, sợi quang hay không gian tự do, công suất tín hiệu giảm dần theo khoảng cách gọi là sự suy giảm tín hiệu.',
      'Độ suy giảm tín hiệu thường đo theo thang logarit decibel (dB) giúp tính tổng suy giảm của nhiều đoạn nối tiếp bằng phép cộng đơn giản.',
      'Sợi quang hoạt động dựa trên phản xạ toàn phần có hệ số suy giảm cực thấp và băng thông rất lớn.',
    ],
    importantFormulas: [
      {
        name: 'Độ suy giảm tín hiệu theo decibel (dB)',
        latex: 'A_{\\text{dB}} = 10 \\lg\\left(\\frac{\\mathcal{P}_1}{\\mathcal{P}_2}\\right)',
        variables: '$\\mathcal{P}_1, \\mathcal{P}_2$: công suất tín hiệu đầu vào và đầu ra (W)',
        unit: 'dB',
      },
      {
        name: 'Hệ số suy giảm trên một đơn vị chiều dài cáp',
        latex: '\\alpha = \\frac{A_{\\text{dB}}}{L}',
        variables: '$L$: chiều dài đường truyền (km); $\\alpha$: hệ số suy giảm (dB/km)',
        unit: 'dB/km',
      },
    ],
  },
  {
    lessonId: 'kntt_g11_spec_b07',
    coreConcepts: [
      'Cảm biến là linh kiện điện tử chuyển đổi đại lượng vật lí không điện (nhiệt độ, ánh sáng, áp suất, độ ẩm, âm thanh) thành tín hiệu điện.',
      'Quang điện trở (LDR) có điện trở giảm mạnh khi ánh sáng chiếu vào tăng; điện trở nhiệt NTC có điện trở giảm khi nhiệt độ tăng.',
      'Cảm biến thường ghép với một điện trở chuẩn tạo mạch phân áp để biến đổi sự thay đổi điện trở thành tín hiệu điện áp $U_{\\text{ra}}$.',
    ],
    importantFormulas: [
      {
        name: 'Điện áp đầu ra mạch phân áp cảm biến',
        latex: 'U_{\\text{ra}} = U_{\\text{ng}} \\frac{R_2}{R_1 + R_2}',
        variables: '$U_{\\text{ng}}$: điện áp nguồn nuôi (V); $R_1, R_2$: điện trở cảm biến và điện trở nối tiếp ($\\Omega$)',
        unit: 'V',
      },
    ],
  },
  {
    lessonId: 'kntt_g11_spec_b08',
    coreConcepts: [
      'Bộ khuếch đại thuật toán (Op-Amp) có hai đầu vào (đảo $-$ và không đảo $+$), một đầu ra và hệ số khuếch đại điện áp vòng hở rất lớn.',
      'Trong chế độ so sánh điện áp: nếu $V_+ > V_-$ thì đầu ra bão hòa dương ($+V_{\\text{cc}}$); nếu $V_+ < V_-$ thì đầu ra bão hòa âm ($-V_{\\text{cc}}$ hoặc $0\\text{ V}$).',
      'Các thiết bị đầu ra phổ biến gồm LED, còi báo (buzzer), rơ-le điện từ và đồng hồ hiển thị.',
    ],
    importantFormulas: [
      {
        name: 'Hệ số khuếch đại mạch khuếch đại đảo & không đảo',
        latex: 'G_{\\text{đảo}} = -\\frac{R_{\\text{ht}}}{R_{\\text{vào}}}, \\qquad G_{\\text{không đảo}} = 1 + \\frac{R_{\\text{ht}}}{R_1}',
        variables: '$R_{\\text{ht}}$: điện trở hồi tiếp âm ($\\Omega$); $R_{\\text{vào}}, R_1$: điện trở đầu vào ($\\Omega$)',
      },
    ],
  },
  {
    lessonId: 'kntt_g11_spec_b09',
    coreConcepts: [
      'Một mạch điều khiển tự động đơn giản gồm ba khối: khối cảm biến đầu vào (phân áp), khối xử lí/so sánh (Op-Amp hoặc transistor) và khối thiết bị đầu ra (LED, còi, rơ-le).',
      'Rơ-le điện từ giúp tín hiệu dòng nhỏ từ mạch cảm biến đóng ngắt an toàn các tải công suất lớn (quạt, đèn chiếu sáng, máy bơm).',
    ],
    importantFormulas: [
      {
        name: 'Điện trở hạn dòng bảo vệ LED',
        latex: 'R_{\\text{hạn}} = \\frac{U_{\\text{ra}} - U_{\\text{LED}}}{I_{\\text{LED}}}',
        variables: '$U_{\\text{LED}}$: điện áp thuận của LED (thường $1{,}8 - 3\\text{ V}$); $I_{\\text{LED}}$: dòng định mức LED (thường $10 - 20\\text{ mA}$)',
        unit: '$\\Omega$',
      },
    ],
  },
];
