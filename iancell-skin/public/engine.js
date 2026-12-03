/* 이안셀 피부진단 — 설문 기반 진단 로직
 * 브라우저(window.SkinEngine)와 Node(require) 양쪽에서 같은 파일을 씁니다.
 * 점수는 "관리 필요도"(0~100)이며, 측정값이 아니라 설문 응답으로 추정한 값입니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SkinEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const AXES = [
    { id: 'dry', label: '수분·장벽' },
    { id: 'oil', label: '유분·모공' },
    { id: 'acne', label: '트러블' },
    { id: 'red', label: '붉은기·민감' },
    { id: 'pig', label: '색소·톤' },
    { id: 'aging', label: '탄력·주름' },
  ];

  const STAGES = [
    { id: 'calm', name: '진정·장벽', short: '진정' },
    { id: 'hydrate', name: '수분 채우기', short: '수분' },
    { id: 'acne', name: '트러블·모공', short: '트러블' },
    { id: 'tone', name: '색소·톤', short: '톤' },
    { id: 'firm', name: '탄력·주름', short: '탄력' },
    { id: 'keep', name: '유지', short: '유지' },
  ];

  const CONCERNS = [
    { id: 'whitehead', label: '좁쌀·화이트헤드', axis: 'acne' },
    { id: 'inflam', label: '붉은 염증 트러블', axis: 'acne' },
    { id: 'blackhead', label: '블랙헤드·피지', axis: 'oil' },
    { id: 'pore', label: '넓은 모공', axis: 'oil' },
    { id: 'redness', label: '홍조·붉은기', axis: 'red' },
    { id: 'sensitive', label: '따가움·가려움', axis: 'red' },
    { id: 'dryness', label: '건조·각질·당김', axis: 'dry' },
    { id: 'pigment', label: '기미·잡티·자국', axis: 'pig' },
    { id: 'dull', label: '칙칙한 피부톤', axis: 'pig' },
    { id: 'aging', label: '잔주름·탄력 저하', axis: 'aging' },
  ];

  const STAGE_GUIDE = {
    calm: {
      headline: '지금은 더하는 것보다 덜어내는 것이 먼저예요.',
      why: '피부가 예민해져 있거나 장벽이 약해진 신호가 보여요. 이 상태에서 기능성 제품을 올리면 좋아지기보다 자극이 쌓이기 쉬워요.',
      stop: ['각질 제거·필링·스크럽', '여러 기능성 제품 겹쳐 바르기', '뜨거운 물 세안, 세게 문지르기'],
      act: ['순한 약산성 세안제로 하루 1~2회만 세안하기', '진정·장벽 보습 위주로 단계 줄이기(3단계 이내)', '2~4주 동안 새 제품을 한꺼번에 들이지 않기'],
      good: ['판테놀', '세라마이드', '병풀(시카) 추출물', '마데카소사이드', '스쿠알란'],
      caution: ['고농도 산(AHA·BHA)', '레티놀', '알코올·향료가 많은 제품'],
      am: '진정·장벽 세럼',
      pm: '진정·장벽 세럼',
    },
    hydrate: {
      headline: '속 수분을 채우고 지키는 단계예요.',
      why: '당김과 각질은 수분이 부족하다는 신호예요. 수분이 받쳐줘야 다음 단계 관리가 자극 없이 들어가요.',
      stop: ['세정력 강한 폼으로 뽀득하게 씻기', '토너만 바르고 끝내기', '잦은 각질 제거'],
      act: ['세안 직후 3분 안에 보습 시작하기', '수분(에센스) 위에 크림으로 덮어 마무리하기', '실내가 건조하면 가습 챙기기'],
      good: ['히알루론산', '글리세린', '세라마이드', '베타글루칸', '판테놀'],
      caution: ['세정력 강한 계면활성제', '알코올 함량이 높은 토너'],
      am: '수분 에센스·세럼',
      pm: '수분 에센스·세럼',
    },
    acne: {
      headline: '막힌 모공을 정리하고 피지 균형을 잡는 단계예요.',
      why: '트러블은 과한 피지와 쌓인 각질이 모공을 막으면서 시작돼요. 짜거나 말리는 것보다 막히지 않는 환경을 만드는 게 빨라요.',
      stop: ['손으로 짜거나 뜯기', '무거운 오일·밤 제형 겹쳐 바르기', '트러블 부위를 세게 문질러 씻기'],
      act: ['저녁에 선크림·메이크업 꼼꼼히 지우기', 'BHA는 주 2~3회, 저녁에만 쓰기', '가볍고 논코메도제닉한 보습으로 유수분 맞추기'],
      good: ['살리실산(BHA)', '나이아신아마이드', '아젤라익애씨드', '티트리', '징크 PCA'],
      caution: ['코코넛오일·시어버터 등 무거운 오일', '과한 스크럽', '알코올로 말리는 제품'],
      am: '나이아신아마이드 세럼',
      pm: 'BHA(주 2~3회) 또는 진정 세럼',
    },
    tone: {
      headline: '자외선을 막고 톤을 고르게 가꾸는 단계예요.',
      why: '잡티와 칙칙함은 자외선과 염증 뒤에 남은 색소가 쌓인 결과예요. 미백 제품보다 자외선 차단이 효과의 절반 이상을 좌우해요.',
      stop: ['선크림 없이 외출하기', '트러블을 짜서 자국 만들기', '미백 제품 여러 개 겹쳐 쓰기'],
      act: ['자외선차단제를 매일, 충분한 양으로 바르기', '아침에 비타민C, 저녁에 나이아신아마이드처럼 나눠 쓰기', '최소 8주는 꾸준히 지켜보기'],
      good: ['비타민C(아스코빅애씨드·유도체)', '나이아신아마이드', '트라넥삼산', '알부틴', '감초 추출물'],
      caution: ['자외선 차단 없이 쓰는 산·레티놀', '자극이 느껴지는 고농도 비타민C'],
      am: '비타민C 세럼',
      pm: '나이아신아마이드·트라넥삼산 세럼',
    },
    firm: {
      headline: '탄력과 결을 가꾸는 단계예요.',
      why: '바탕이 안정되어 있어서 탄력 관리 성분을 쓰기 좋은 상태예요. 천천히, 낮은 농도부터 올리는 게 요령이에요.',
      stop: ['레티놀을 처음부터 매일 쓰기', '자외선 차단 건너뛰기', '수면 부족 방치하기'],
      act: ['레티놀은 저농도로 주 2회부터 시작해 서서히 늘리기', '펩타이드·보습으로 건조하지 않게 받쳐주기', '자외선차단제 매일 바르기'],
      good: ['레티놀·레티날', '펩타이드', '아데노신', '나이아신아마이드', '세라마이드'],
      caution: ['레티놀과 고농도 산을 같은 날 쓰기', '임신·수유 중 레티놀'],
      am: '펩타이드·항산화 세럼',
      pm: '레티놀(주 2회부터) 또는 펩타이드 세럼',
    },
    keep: {
      headline: '지금 상태를 지키는 단계예요.',
      why: '큰 문제 신호가 없어요. 새로운 것을 더하기보다 지금의 루틴을 꾸준히 이어가는 게 가장 좋은 관리예요.',
      stop: ['유행하는 제품을 한꺼번에 바꾸기', '필요 없는 단계 늘리기'],
      act: ['세안–보습–자외선 차단 기본 3가지 지키기', '계절이 바뀔 때 보습 제형만 조절하기', '새 제품은 한 번에 하나씩 들이기'],
      good: ['세라마이드', '히알루론산', '나이아신아마이드', '항산화 성분'],
      caution: ['필요 이상의 각질 제거'],
      am: '항산화·수분 세럼',
      pm: '수분·보습 세럼',
    },
  };

  const has = (arr, v) => Array.isArray(arr) && arr.indexOf(v) !== -1;
  const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

  function normalize(a) {
    a = a || {};
    return {
      name: String(a.name || '').trim().slice(0, 20),
      age: String(a.age || '30'),
      tight: num(a.tight, 2),
      oil: num(a.oil, 0),
      pore: num(a.pore, 0),
      react: num(a.react, 0),
      concerns: Array.isArray(a.concerns) ? a.concerns : [],
      main: a.main || null,
      acneFreq: num(a.acneFreq, 0),
      acneZones: Array.isArray(a.acneZones) ? a.acneZones : [],
      cleanse: num(a.cleanse, 2),
      exfol: num(a.exfol, 0),
      actives: Array.isArray(a.actives) ? a.actives : [],
      spf: num(a.spf, 0),
      moist: num(a.moist, 1),
      sleep: num(a.sleep, 1),
      stress: num(a.stress, 1),
      env: Array.isArray(a.env) ? a.env : [],
      flags: Array.isArray(a.flags) ? a.flags : [],
      products: String(a.products || '').trim().slice(0, 400),
    };
  }

  function scores(a) {
    const c = a.concerns;
    const ageN = { '10': 0, '20': 1, '30': 2, '40': 3, '50': 4 }[a.age] ?? 2;
    const retAcid = has(a.actives, 'retinol') && has(a.actives, 'acid');
    const harsh = has(a.actives, 'scrub') || has(a.actives, 'device');

    let dry = [45, 25, 5, 0][a.tight] + (has(c, 'dryness') ? 25 : 0) + (a.moist === 0 ? 10 : 0) +
      (has(a.env, 'dryair') ? 8 : 0) + (a.exfol >= 2 ? 8 : 0) + (a.cleanse >= 3 ? 6 : 0) + (ageN >= 3 ? 6 : 0);
    let oil = [0, 0, 8, 30][a.tight] + a.oil * 20 + a.pore * 8 +
      (has(c, 'blackhead') ? 12 : 0) + (has(c, 'pore') ? 12 : 0);
    let acne = a.acneFreq * 22 + (has(c, 'whitehead') ? 14 : 0) + (has(c, 'inflam') ? 18 : 0) +
      (has(a.env, 'mask') ? 5 : 0) + (has(a.actives, 'heavy') && a.oil >= 1 ? 5 : 0);
    let red = a.react * 22 + (has(c, 'redness') ? 22 : 0) + (has(c, 'sensitive') ? 22 : 0) +
      (a.exfol >= 2 ? 10 : 0) + (harsh ? 8 : 0) + (has(a.flags, 'procedure') ? 10 : 0) + (retAcid ? 8 : 0);
    let pig = (has(c, 'pigment') ? 35 : 0) + (has(c, 'dull') ? 25 : 0) + a.spf * 14 +
      (has(a.env, 'outdoor') ? 10 : 0) + [0, 0, 5, 12, 12][ageN] + (acne >= 50 ? 8 : 0);
    let aging = (has(c, 'aging') ? 35 : 0) + [0, 5, 18, 32, 42][ageN] + a.spf * 7 +
      (a.sleep === 0 ? 8 : 0) + (dry >= 50 ? 8 : 0);

    const s = { dry, oil, acne, red, pig, aging };
    const main = CONCERNS.find((x) => x.id === a.main);
    if (main) s[main.axis] += 10;
    for (const k in s) s[k] = clamp(s[k]);
    return s;
  }

  function skinType(a, s) {
    let base;
    if (s.oil >= 55 && s.dry >= 45) base = '수분 부족 지성';
    else if (s.oil >= 55) base = '지성';
    else if (a.oil >= 1 && s.dry >= 50) base = '복합성';
    else if (s.dry >= 50) base = '건성';
    else if (s.oil >= 30 || a.oil === 1) base = '복합성';
    else base = '중성';
    return { base, sensitive: s.red >= 45, label: base + (s.red >= 45 ? ' · 민감' : '') };
  }

  function overcare(a, s) {
    const hits = [];
    if (a.exfol >= 2) hits.push('잦은 각질 제거');
    if (has(a.actives, 'scrub')) hits.push('스크럽·필링패드');
    if (has(a.actives, 'device')) hits.push('클렌징 기기·때수건');
    if (a.cleanse >= 3) hits.push('하루 3회 이상 세안');
    if (has(a.actives, 'retinol') && has(a.actives, 'acid')) hits.push('레티놀과 산 성분 함께 사용');
    return { hits, active: hits.length > 0 && (s.red >= 40 || s.dry >= 50) };
  }

  function stageNeeds(a, s, oc) {
    return {
      calm: Math.max(s.red, oc.active ? 60 : 0, has(a.flags, 'procedure') ? 55 : 0),
      hydrate: s.dry,
      acne: Math.max(s.acne, has(a.concerns, 'pore') || has(a.concerns, 'blackhead') ? s.oil * 0.85 : 0),
      tone: s.pig,
      firm: s.aging,
      keep: 0,
    };
  }

  function pickStage(needs) {
    const order = ['calm', 'hydrate', 'acne', 'tone', 'firm'];
    return order.find((id) => needs[id] >= 50) || 'keep';
  }

  function concernNotes(a, s, oc) {
    const out = [];
    const add = (id, cause, tips) => {
      const meta = CONCERNS.find((x) => x.id === id);
      out.push({ id, label: meta.label, cause, tips: tips.filter(Boolean) });
    };
    const c = a.concerns;
    const zoneChin = has(a.acneZones, 'chin');
    const zoneForehead = has(a.acneZones, 'forehead');

    if (has(c, 'whitehead')) add('whitehead',
      '모공 입구에 각질과 피지가 뭉쳐 막힌 상태예요. 피부가 건조해 각질이 두꺼워지거나, 무거운 보습제가 모공을 덮을 때 잘 생겨요.',
      [has(a.actives, 'heavy') && '오일·밤 제형을 쉬고 가벼운 로션·젤로 바꿔 보세요.',
        s.dry >= 45 && '속이 건조하면 각질이 더 쌓여요. 수분 보습을 먼저 채워 주세요.',
        zoneForehead && '이마 쪽이라면 헤어 제품과 앞머리가 닿는 것도 원인이 될 수 있어요.',
        '손으로 짜지 말고, 저녁에 BHA를 주 2~3회만 써 보세요.']);
    if (has(c, 'inflam')) add('inflam',
      '막힌 모공 안에서 염증이 생긴 상태예요. 피지 분비, 수면·스트레스, 호르몬 변화에 영향을 많이 받아요.',
      [zoneChin && '턱·입가에 반복되면 호르몬 주기나 마스크 마찰의 영향일 수 있어요.',
        (a.sleep === 0 || a.stress === 2) && '수면 부족과 스트레스가 피지 분비를 늘려요. 생활 리듬도 함께 챙겨 주세요.',
        '염증 부위는 문지르지 말고, 진정 위주로 관리해 주세요.',
        a.acneFreq >= 3 && '넓게 계속된다면 화장품만으로는 한계가 있어요. 피부과 진료를 함께 권해요.']);
    if (has(c, 'blackhead')) add('blackhead',
      '모공 속 피지가 공기와 닿아 산화되면서 검게 보이는 거예요. 짜내면 모공이 더 넓어지기 쉬워요.',
      ['코팩·압출을 줄이고, BHA로 서서히 녹여내는 쪽이 좋아요.',
        '선크림과 메이크업은 저녁에 꼼꼼히 지워 주세요.']);
    if (has(c, 'pore')) add('pore',
      '모공은 피지 분비가 많거나 탄력이 떨어질 때 도드라져 보여요. 크기 자체를 없애기보다 덜 보이게 관리하는 게 현실적이에요.',
      [s.oil >= 50 && '피지 조절이 먼저예요. 나이아신아마이드가 도움이 돼요.',
        s.aging >= 50 && '세로로 늘어진 모공은 탄력 문제예요. 자외선 차단과 탄력 관리가 필요해요.',
        '뜨거운 스팀이나 강한 압출은 피해 주세요.']);
    if (has(c, 'redness')) add('redness',
      '피부 장벽이 약해졌거나 자극이 쌓여 혈관이 쉽게 반응하는 상태예요.',
      [oc.hits.length > 0 && `지금 루틴의 ${oc.hits.join(', ')}이(가) 자극을 키우고 있을 수 있어요.`,
        '뜨거운 물, 사우나, 급격한 온도 변화를 줄여 주세요.',
        '진정·장벽 성분 위주로 단계를 단순하게 가져가세요.']);
    if (has(c, 'sensitive')) add('sensitive',
      '장벽이 얇아져 외부 자극이 쉽게 들어오는 상태예요. 제품이 문제라기보다 피부가 받아들일 여유가 없는 경우가 많아요.',
      [oc.hits.length > 0 && `${oc.hits.join(', ')}을(를) 먼저 쉬어 주세요.`,
        '제품 수를 줄이고, 새 제품은 귀 뒤나 턱선에 먼저 테스트해 보세요.',
        '진물, 심한 가려움, 부기가 있다면 피부과 진료를 받아 주세요.']);
    if (has(c, 'dryness')) add('dryness',
      '수분을 붙잡아 두는 장벽 지질이 부족해 수분이 빠르게 날아가는 상태예요.',
      [a.moist === 0 && '토너만으로는 수분이 금방 날아가요. 크림으로 덮어 주세요.',
        a.cleanse >= 3 && '세안 횟수를 하루 2회 이하로 줄여 주세요.',
        has(a.env, 'dryair') && '냉난방 환경에서는 낮에도 보습을 덧발라 주세요.',
        '세안 직후 물기가 남아 있을 때 바로 보습을 시작하세요.']);
    if (has(c, 'pigment')) add('pigment',
      '자외선과 염증 뒤에 멜라닌이 남아 쌓인 거예요. 트러블 자국도 같은 원리로 생겨요.',
      [a.spf > 0 && '자외선차단제를 매일 바르지 않으면 어떤 미백 관리도 효과가 덜해요.',
        s.acne >= 50 && '새 트러블을 줄이는 것이 자국 관리의 시작이에요.',
        '기미처럼 경계가 넓고 대칭으로 퍼진 색소는 피부과 상담이 더 정확해요.']);
    if (has(c, 'dull')) add('dull',
      '묵은 각질, 수분 부족, 자외선으로 인한 색소가 겹쳐 빛 반사가 고르지 않은 상태예요.',
      [s.dry >= 45 && '수분이 채워지면 톤이 먼저 맑아 보여요.',
        a.spf > 0 && '자외선 차단을 매일로 바꿔 주세요.',
        a.sleep === 0 && '수면이 부족하면 혈색이 떨어져 더 칙칙해 보여요.']);
    if (has(c, 'aging')) add('aging',
      '자외선과 건조가 쌓이면서 콜라겐이 줄고 피부 결이 접히는 거예요. 자외선이 가장 큰 원인이에요.',
      [a.spf > 0 && '자외선차단제가 가장 확실한 탄력 관리예요.',
        s.dry >= 45 && '건조로 생긴 잔주름은 보습만으로도 완화돼요.',
        has(a.flags, 'pregnant') ? '임신·수유 중에는 레티놀 대신 펩타이드·보습 위주로 관리하세요.' : '레티놀은 저농도로 주 2회부터 천천히 시작하세요.']);

    out.sort((x, y) => (y.id === a.main) - (x.id === a.main));
    return out.slice(0, 4);
  }

  function routineChecks(a, s, oc) {
    const list = [];
    const push = (level, title, text) => list.push({ level, title, text });
    if (a.exfol >= 3) push('warn', '각질 제거가 너무 잦아요', '거의 매일 하는 각질 제거는 장벽을 얇게 만들어요. 주 1회 이하로 줄여 주세요.');
    else if (a.exfol === 2 && (s.red >= 40 || s.dry >= 50)) push('warn', '각질 제거를 줄여 주세요', '지금 피부 상태에서는 주 2~3회도 부담이 될 수 있어요. 당분간 쉬어 주세요.');
    if (a.cleanse >= 3) push('warn', '세안 횟수가 많아요', '하루 3회 이상 세안은 필요한 유분까지 씻어내요. 아침·저녁 2회면 충분해요.');
    if (has(a.actives, 'retinol') && has(a.actives, 'acid')) push('warn', '레티놀과 산 성분을 함께 쓰고 있어요', '같은 날 겹치면 자극이 커져요. 요일을 나눠 쓰거나 하나만 남겨 주세요.');
    if (has(a.flags, 'pregnant') && has(a.actives, 'retinol')) push('warn', '임신·수유 중 레티놀', '임신·수유 중에는 레티놀 계열 사용을 쉬는 것이 일반적인 권고예요. 담당 의료진과 상의해 주세요.');
    if (has(a.actives, 'scrub') || has(a.actives, 'device')) push('warn', '물리적 자극이 있어요', '스크럽·클렌징 기기·때수건은 미세한 상처를 남겨요. 예민하거나 트러블이 있을 땐 쉬어 주세요.');
    if (a.spf === 2) push('warn', '자외선 차단이 빠져 있어요', '색소·탄력 관리의 기본이에요. 실내에 있는 날에도 아침에 한 번은 발라 주세요.');
    else if (a.spf === 1) push('info', '자외선 차단을 매일로', '외출하지 않는 날에도 창을 통과하는 자외선이 있어요. 매일 바르는 습관을 권해요.');
    if (a.moist === 0) push('info', '보습 마무리가 필요해요', '토너만으로는 수분이 날아가요. 로션이나 크림으로 덮어 주세요.');
    if (has(a.actives, 'heavy') && s.acne >= 45) push('info', '무거운 제형 점검', '오일·밤은 트러블이 있을 때 모공을 막을 수 있어요. 가벼운 제형으로 바꿔 보세요.');
    if (has(a.flags, 'procedure')) push('info', '시술 후 회복 기간이에요', '최근 시술을 받았다면 시술받은 곳의 안내를 우선으로 따르고, 기능성 제품은 회복 후에 다시 시작하세요.');
    if (has(a.flags, 'derm')) push('info', '처방 약을 쓰고 있어요', '피부과 약을 쓰는 동안에는 담당 의사의 지시가 먼저예요. 이 리포트는 보조 정보로만 참고해 주세요.');
    if (list.length === 0) push('ok', '지금 루틴에 큰 문제는 없어요', '기본을 잘 지키고 있어요. 지금처럼 꾸준히 이어가세요.');
    return list;
  }

  function routine(a, s, type, stageId) {
    const g = STAGE_GUIDE[stageId];
    const oily = type.base === '지성' || type.base === '수분 부족 지성';
    const dryish = type.base === '건성';
    const gentle = type.sensitive || stageId === 'calm';
    const cream = oily ? '가벼운 젤·로션 타입 보습제' : dryish ? '세라마이드 크림을 넉넉히' : '로션 또는 크림';
    const pmActive = stageId === 'firm' && has(a.flags, 'pregnant') ? '펩타이드 세럼(레티놀 제외)' : g.pm;
    return {
      am: [
        gentle || dryish ? '물세안 또는 약산성 세안제 소량' : '약산성 젤 세안제',
        '수분 토너·에센스',
        g.am,
        cream,
        '자외선차단제 (SPF 30 이상, 손가락 두 마디 분량)',
      ],
      pm: [
        '선크림·메이크업을 지우는 1차 세안 후 약산성 세안제',
        '수분 토너·에센스',
        pmActive,
        dryish || s.dry >= 50 ? '크림으로 넉넉히 덮기' : cream,
      ],
    };
  }

  function lifestyle(a) {
    const tips = [];
    if (a.sleep === 0) tips.push('수면이 6시간보다 적으면 피부 회복이 더뎌져요. 30분만 앞당겨 보세요.');
    if (a.stress === 2) tips.push('스트레스는 피지와 염증을 늘려요. 짧은 산책이나 스트레칭이 도움이 돼요.');
    if (has(a.env, 'dryair')) tips.push('냉난방이 강한 곳에서는 가습기나 미스트 대신 크림 덧바름이 효과적이에요.');
    if (has(a.env, 'outdoor')) tips.push('야외 활동이 길면 자외선차단제를 2~3시간마다 덧발라 주세요.');
    if (has(a.env, 'mask')) tips.push('마스크를 오래 쓰는 날은 중간에 땀과 습기를 닦고 교체해 주세요.');
    if (has(a.env, 'makeup')) tips.push('메이크업을 매일 한다면 저녁 세안을 미루지 않는 것이 가장 중요해요.');
    tips.push('베개 커버와 수건은 자주 바꿔 주세요.');
    return tips.slice(0, 4);
  }

  function seeDoctor(a) {
    return a.acneFreq >= 3 && has(a.concerns, 'inflam');
  }

  function analyze(raw) {
    const a = normalize(raw);
    const s = scores(a);
    const type = skinType(a, s);
    const oc = overcare(a, s);
    const needs = stageNeeds(a, s, oc);
    const stageId = pickStage(needs);
    const stageIndex = STAGES.findIndex((x) => x.id === stageId);
    const guide = STAGE_GUIDE[stageId];
    const caution = guide.caution.slice();
    if (has(a.flags, 'pregnant') && caution.indexOf('임신·수유 중 레티놀') === -1) caution.push('임신·수유 중 레티놀');
    const top = AXES.map((x) => ({ id: x.id, label: x.label, score: s[x.id] })).sort((x, y) => y.score - x.score);
    return {
      answers: a,
      scores: AXES.map((x) => ({ id: x.id, label: x.label, score: s[x.id] })),
      top: top.slice(0, 2),
      type,
      stage: { id: stageId, index: stageIndex, name: STAGES[stageIndex].name, ...guide, caution },
      stages: STAGES.map((st, i) => ({ ...st, state: i < stageIndex ? 'done' : i === stageIndex ? 'now' : 'next' })),
      concerns: concernNotes(a, s, oc),
      checks: routineChecks(a, s, oc),
      routine: routine(a, s, type, stageId),
      lifestyle: lifestyle(a),
      seeDoctor: seeDoctor(a),
    };
  }

  return { analyze, AXES, STAGES, CONCERNS };
});
