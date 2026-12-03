/* 이안셀 피부진단 — 운영자가 직접 고치는 설정
 * 여기만 수정하면 문구·상담 링크·추천 제품이 바뀝니다.
 */
window.SKIN_CONFIG = {
  brand: '이안셀',

  // 결과 화면의 상담 버튼이 여는 주소 (카카오톡 채널, 예약 페이지 등). 비워 두면 버튼이 숨겨집니다.
  consultUrl: '',
  consultLabel: '이안셀 1:1 상담 받기',

  // 단계별 추천 제품. 실제 제품 정보를 채우면 결과 화면에 나타납니다.
  // 단계 키: calm(진정·장벽) hydrate(수분) acne(트러블·모공) tone(색소·톤) firm(탄력·주름) keep(유지)
  // 예시: calm: [{ name: '제품명', desc: '한 줄 설명', url: 'https://...' }],
  products: {
    calm: [],
    hydrate: [],
    acne: [],
    tone: [],
    firm: [],
    keep: [],
  },
};
