/* ==========================================================================
   js/data-default.js
   6개 학습 영역별 풍부한 문제 은행(각 7문항, 총 42문항),
   신발 신고 벗기 3단계 & 신발끈 묶기 4단계 기본 힌트,
   assets/images/ 자체 제작 고해상도 이미지 경로 매핑
   ========================================================================== */

(function (global) {
  'use strict';

  const SAMPLE_IMAGE_CATALOG = [
    { group: '옷 (clothes)', label: '티셔츠 겉면 (바른쪽)', path: 'assets/images/clothes/tshirt-front.svg' },
    { group: '옷 (clothes)', label: '옷 겉면 강조 카드', path: 'assets/images/clothes/outside-star.svg' },
    { group: '옷 (clothes)', label: '티셔츠 안쪽 (상표·박음질)', path: 'assets/images/clothes/tshirt-inside.svg' },
    { group: '옷 (clothes)', label: '목 상표·라벨 단독', path: 'assets/images/clothes/tag-label.svg' },
    { group: '옷 (clothes)', label: '박음질 시접·실밥 단독', path: 'assets/images/clothes/seam-stitch.svg' },
    { group: '옷 (clothes)', label: '파란 단추 셔츠', path: 'assets/images/clothes/shirt-blue.svg' },
    { group: '옷 (clothes)', label: '초록 지퍼 점퍼', path: 'assets/images/clothes/jacket-zipper.svg' },
    { group: '옷 (clothes)', label: '겨울 패딩', path: 'assets/images/clothes/winter-coat.svg' },
    { group: '옷 (clothes)', label: '겨울 목도리 단독', path: 'assets/images/clothes/scarf.svg' },
    { group: '옷 (clothes)', label: '여름옷 세트 (반팔+반바지)', path: 'assets/images/clothes/summer-shorts.svg' },
    { group: '옷 (clothes)', label: '여름 반팔 티셔츠 단독', path: 'assets/images/clothes/short-sleeve.svg' },
    { group: '옷 (clothes)', label: '여름 반바지 단독', path: 'assets/images/clothes/shorts-only.svg' },
    { group: '옷 (clothes)', label: '긴바지 단독', path: 'assets/images/clothes/long-pants.svg' },
    { group: '옷 (clothes)', label: '학교 체육복', path: 'assets/images/clothes/gym-uniform.svg' },
    { group: '옷 (clothes)', label: '단정한 교복', path: 'assets/images/clothes/school-uniform.svg' },
    { group: '옷 (clothes)', label: '얼룩 묻은 티셔츠', path: 'assets/images/clothes/stained-shirt.svg' },
    { group: '옷 (clothes)', label: '잘 갠 옷 더미', path: 'assets/images/clothes/folded-clothes.svg' },
    { group: '옷 (clothes)', label: '옷걸이에 건 외투', path: 'assets/images/clothes/hanger-coat.svg' },
    { group: '옷 (clothes)', label: '나무 옷걸이 단독', path: 'assets/images/clothes/hanger-only.svg' },
    { group: '옷 (clothes)', label: '반듯하게 갠 수건', path: 'assets/images/clothes/towel-folded.svg' },
    { group: '옷 (clothes)', label: '양말 한 켤레·접은 양말', path: 'assets/images/clothes/socks-pair.svg' },

    { group: '동작 (actions)', label: '단추 끼우기', path: 'assets/images/actions/button-up.svg' },
    { group: '동작 (actions)', label: '열린 셔츠 팔 넣기', path: 'assets/images/actions/shirt-wear-open.svg' },
    { group: '동작 (actions)', label: '지퍼 올리기', path: 'assets/images/actions/zip-up.svg' },
    { group: '동작 (actions)', label: '지퍼 아래로 내리기', path: 'assets/images/actions/zip-down.svg' },
    { group: '동작 (actions)', label: '지퍼 잠근 채 억지로 벗기', path: 'assets/images/actions/zip-locked-wrong.svg' },
    { group: '동작 (actions)', label: '단추 잡아당겨 뜯어짐', path: 'assets/images/actions/button-rip-wrong.svg' },
    { group: '동작 (actions)', label: '가위로 지퍼 자르기', path: 'assets/images/actions/zip-scissors-wrong.svg' },
    { group: '동작 (actions)', label: '더워서 땀 흘리며 지침', path: 'assets/images/actions/hot-sweat.svg' },
    { group: '동작 (actions)', label: '바람 통해 시원함', path: 'assets/images/actions/cool-breeze.svg' },
    { group: '동작 (actions)', label: '빨래 색깔 분류', path: 'assets/images/actions/laundry-sort.svg' },
    { group: '동작 (actions)', label: '흰 옷에 빨간 물듦', path: 'assets/images/actions/laundry-dye-wrong.svg' },
    { group: '동작 (actions)', label: '주머니 휴지·동전 확인', path: 'assets/images/actions/pocket-check.svg' },
    { group: '동작 (actions)', label: '휴지 가루 잔뜩 묻은 옷', path: 'assets/images/actions/pocket-mess-wrong.svg' },
    { group: '동작 (actions)', label: '빨래 바구니(빨래통) 단독', path: 'assets/images/actions/laundry-basket.svg' },
    { group: '동작 (actions)', label: '세탁기와 세제', path: 'assets/images/actions/washing-machine.svg' },
    { group: '동작 (actions)', label: '액체 세제통 단독', path: 'assets/images/actions/detergent-only.svg' },
    { group: '동작 (actions)', label: '세제 과다 거품 넘침', path: 'assets/images/actions/detergent-overflow.svg' },
    { group: '동작 (actions)', label: '세탁기 시작 버튼', path: 'assets/images/actions/washer-start.svg' },
    { group: '동작 (actions)', label: '건조대에 빨래 말리기', path: 'assets/images/actions/dry-laundry.svg' },
    { group: '동작 (actions)', label: '젖은 옷 서랍에 넣기', path: 'assets/images/actions/wet-drawer-wrong.svg' },
    { group: '동작 (actions)', label: '바닥에 뭉쳐 던진 옷', path: 'assets/images/actions/clothes-messy-floor.svg' },
    { group: '동작 (actions)', label: '흩어진 양말', path: 'assets/images/actions/socks-scattered.svg' },
    { group: '동작 (actions)', label: '티셔츠 개기 순서', path: 'assets/images/actions/fold-step.svg' },
    { group: '동작 (actions)', label: '티셔츠 양팔 접기', path: 'assets/images/actions/tshirt-sleeves-folded.svg' },
    { group: '동작 (actions)', label: '수건 개기·양말 접기 순서', path: 'assets/images/actions/fold-towel-socks.svg' },
    { group: '동작 (actions)', label: '옷장·서랍 정리', path: 'assets/images/actions/organize-closet.svg' },

    { group: '신발 (shoes)', label: '왼발·오른발 올바른 짝', path: 'assets/images/shoes/shoes-pair-correct.svg' },
    { group: '신발 (shoes)', label: '왼발 신발 단독', path: 'assets/images/shoes/shoe-left-only.svg' },
    { group: '신발 (shoes)', label: '오른발 신발 단독', path: 'assets/images/shoes/shoe-right-only.svg' },
    { group: '신발 (shoes)', label: '왼발·오른발 반대로 놓임', path: 'assets/images/shoes/shoes-pair-wrong.svg' },
    { group: '신발 (shoes)', label: '뒤축 보호하며 신기', path: 'assets/images/shoes/shoe-heel-care.svg' },
    { group: '신발 (shoes)', label: '뒤축 구겨 신기', path: 'assets/images/shoes/shoe-heel-crushed.svg' },
    { group: '신발 (shoes)', label: '구둣주걱 단독', path: 'assets/images/shoes/shoehorn-only.svg' },
    { group: '신발 (shoes)', label: '풀린 신발끈 밟아 넘어짐', path: 'assets/images/shoes/shoelace-trip.svg' },
    { group: '신발 (shoes)', label: '끈 잘 묶고 빨리 달리기', path: 'assets/images/shoes/shoe-run-fast.svg' },
    { group: '신발 (shoes)', label: '찍찍이(벨크로) 운동화', path: 'assets/images/shoes/shoe-velcro.svg' },
    { group: '신발 (shoes)', label: '신발끈 1단계: X자 교차', path: 'assets/images/shoes/shoelace-step1.svg' },
    { group: '신발 (shoes)', label: '신발끈 2단계: 고리 만들기', path: 'assets/images/shoes/shoelace-step2.svg' },
    { group: '신발 (shoes)', label: '신발끈 3단계: 반대 끈 감기', path: 'assets/images/shoes/shoelace-step3.svg' },
    { group: '신발 (shoes)', label: '신발끈 4단계: 양쪽 당기기', path: 'assets/images/shoes/shoelace-step4.svg' },

    { group: 'UI 아이콘 (ui)', label: '칭찬 별 마스코트', path: 'assets/images/ui/mascot-cheer.svg' },
    { group: 'UI 아이콘 (ui)', label: '웃는 기분(재미있어요)', path: 'assets/images/ui/emotion-happy.svg' },
    { group: 'UI 아이콘 (ui)', label: '봄 날씨', path: 'assets/images/ui/season-spring.svg' },
    { group: 'UI 아이콘 (ui)', label: '여름 날씨', path: 'assets/images/ui/season-summer.svg' },
    { group: 'UI 아이콘 (ui)', label: '가을 날씨', path: 'assets/images/ui/season-autumn.svg' },
    { group: 'UI 아이콘 (ui)', label: '겨울 날씨', path: 'assets/images/ui/season-winter.svg' },
    { group: 'UI 아이콘 (ui)', label: '힌트 전구', path: 'assets/images/ui/hint-bulb.svg' },
    { group: 'UI 아이콘 (ui)', label: '대체 기본 카드', path: 'assets/images/ui/fallback-card.svg' }
  ];

  const INTERACTIVE_SIM_CATALOG = [
    { id: 'tshirt-fold', label: '👕 티셔츠 직접 개기 (4단계 터치 애니메이션)' },
    { id: 'towel-fold', label: '🧻 수건 직접 개기 (5단계 주머니 끼워 넣기 실습 애니메이션)' },
    { id: 'sock-fold', label: '🧦 양말 직접 접기 (3단계 짝 맞추고 목 감싸기 애니메이션)' },
    { id: 'button-up', label: '🔵 셔츠 단추 직접 끼우기 (3개 단추 터치 체험)' },
    { id: 'zipper-up', label: '🧥 지퍼 점퍼 직접 올리기 (핀 끼우기 → 위로 올리기)' },
    { id: 'laundry-machine', label: '🧺 세탁기 빨래 직접 조작하기 (빨래 넣기 → 세제 → 문 닫기 → 시작)' },
    { id: 'shoe-wear', label: '👟 신발 바르게 신기 체험 (왼·오 짝 맞추기 → 뒤축 보호 → 찍찍이)' },
    { id: 'shoelace-tie', label: '🎀 신발끈 묶기 4단계 체험 (X자 교차 → 고리 → 감기 → 리본 완성)' }
  ];

  /**
   * 비문해(글자를 모르는) 학생을 위한 AAC 그림-글자 사전
   * 모든 빠른 단어 칩과 한 손가락 글자판 단어 버튼에 그림(SVG/색상 원/아이콘)을 함께 표시
   */
  const WORD_VISUAL_MAP = {
    '티셔츠': { image: 'assets/images/clothes/tshirt-front.svg', icon: '👕' },
    '바지': { image: 'assets/images/clothes/long-pants.svg', icon: '👖' },
    '셔츠': { image: 'assets/images/clothes/shirt-blue.svg', icon: '👔' },
    '점퍼': { image: 'assets/images/clothes/jacket-zipper.svg', icon: '🧥' },
    '교복': { image: 'assets/images/clothes/school-uniform.svg', icon: '🏫' },
    '체육복': { image: 'assets/images/clothes/gym-uniform.svg', icon: '⚽' },
    '겉면': { image: 'assets/images/clothes/outside-star.svg', icon: '⭐' },
    '안쪽': { image: 'assets/images/clothes/tshirt-inside.svg', icon: '🔄' },
    '상표': { image: 'assets/images/clothes/tag-label.svg', icon: '🏷️' },
    '박음질': { image: 'assets/images/clothes/seam-stitch.svg', icon: '🧵' },
    '단추': { image: 'assets/images/actions/button-up.svg', icon: '🟡' },
    '지퍼': { image: 'assets/images/actions/zip-up.svg', icon: '🤐' },
    '봄': { image: 'assets/images/ui/season-spring.svg', icon: '🌸' },
    '여름': { image: 'assets/images/ui/season-summer.svg', icon: '☀️' },
    '가을': { image: 'assets/images/ui/season-autumn.svg', icon: '🍁' },
    '겨울': { image: 'assets/images/ui/season-winter.svg', icon: '❄️' },
    '반팔': { image: 'assets/images/clothes/short-sleeve.svg', icon: '👕' },
    '반바지': { image: 'assets/images/clothes/shorts-only.svg', icon: '🩳' },
    '여름옷': { image: 'assets/images/clothes/summer-shorts.svg', icon: '☀️' },
    '패딩': { image: 'assets/images/clothes/winter-coat.svg', icon: '🧥' },
    '목도리': { image: 'assets/images/clothes/scarf.svg', icon: '🧣' },
    '외투': { image: 'assets/images/clothes/hanger-coat.svg', icon: '🧥' },
    '얼룩': { image: 'assets/images/clothes/stained-shirt.svg', icon: '💧' },
    '빨래': { image: 'assets/images/actions/laundry-sort.svg', icon: '🧺' },
    '빨래통': { image: 'assets/images/actions/laundry-basket.svg', icon: '🧺' },
    '세제': { image: 'assets/images/actions/detergent-only.svg', icon: '🧴' },
    '세탁기': { image: 'assets/images/actions/washing-machine.svg', icon: '🫧' },
    '서랍': { image: 'assets/images/clothes/folded-clothes.svg', icon: '🗄️' },
    '옷장': { image: 'assets/images/actions/organize-closet.svg', icon: '🚪' },
    '옷걸이': { image: 'assets/images/clothes/hanger-only.svg', icon: '🪝' },
    '수건': { image: 'assets/images/clothes/towel-folded.svg', icon: '🧻' },
    '양말': { image: 'assets/images/clothes/socks-pair.svg', icon: '🧦' },
    '왼발': { image: 'assets/images/shoes/shoe-left-only.svg', icon: '🦶' },
    '오른발': { image: 'assets/images/shoes/shoe-right-only.svg', icon: '🦶' },
    '뒤축': { image: 'assets/images/shoes/shoe-heel-care.svg', icon: '👟' },
    '구둣주걱': { image: 'assets/images/shoes/shoehorn-only.svg', icon: '🥄' },
    '찍찍이': { image: 'assets/images/shoes/shoe-velcro.svg', icon: '👟' },
    '신발끈': { image: 'assets/images/shoes/shoelace-step4.svg', icon: '🎀' },
    '파란색': { color: '#2563eb', icon: '🔵' },
    '초록색': { color: '#16a34a', icon: '🟢' },
    '주황색': { color: '#f97316', icon: '🟠' },
    '빨간색': { color: '#dc2626', icon: '🔴' },
    '노란색': { color: '#eab308', icon: '🟡' },
    '재미있어요': { image: 'assets/images/ui/emotion-happy.svg', icon: '😄' },
    '잘했어요': { image: 'assets/images/ui/mascot-cheer.svg', icon: '👍' },
    '스스로 해 볼게요': { icon: '💪' },
    '힌트가 도움됐어요': { image: 'assets/images/ui/hint-bulb.svg', icon: '💡' },
    '조금 어려워요': { icon: '🤔' },
    '도움이 필요해요': { icon: '🙋' },
    '연습할게요': { icon: '✨' },
    '다시 연습할게요': { icon: '🔁' }
  };

  // 신발 신고 벗기 3단계 기본 힌트 (영역 6 내장)
  const SHOE_WEAR_HINTS = [
    {
      step: 1,
      title: '왼발·오른발 확인하기',
      text: '신발 두 짝을 나란히 놓아 보세요. 엄지발가락 앞코와 안쪽 오목한 곡선이 서로 마주 보면 바른 짝이에요.',
      image: 'assets/images/shoes/shoes-pair-correct.svg'
    },
    {
      step: 2,
      title: '뒤축 보호하며 신고 벗기',
      text: '신발 뒤축을 밟아 구기지 말고 손가락이나 구둣주걱으로 뒤축을 받치며 발을 넣어요. 벗을 때도 손으로 뒤축을 잡고 벗어요.',
      image: 'assets/images/shoes/shoe-heel-care.svg'
    },
    {
      step: 3,
      title: '찍찍이·지퍼·끈 마무리하기',
      text: '발이 편하게 들어갔으면 찍찍이(벨크로)를 꼭 붙이거나 지퍼를 올리고, 신발끈은 풀리지 않게 단단히 묶어요.',
      image: 'assets/images/shoes/shoe-velcro.svg'
    }
  ];

  // 신발끈 묶기 4단계 기본 힌트 (영역 6 내장)
  const SHOELACE_HINTS = [
    {
      step: 1,
      title: 'X자 교차하기',
      text: '양손에 신발끈을 하나씩 잡고 X자 모양으로 교차한 뒤, 한쪽 끈을 아래로 통과시켜 한 번 묶어 주세요.',
      image: 'assets/images/shoes/shoelace-step1.svg'
    },
    {
      step: 2,
      title: '고리 만들기 (토끼 귀)',
      text: '한쪽 신발끈을 반으로 접어서 동그란 토끼 귀 모양 고리를 만들고 엄지와 검지로 꼭 잡아 주세요.',
      image: 'assets/images/shoes/shoelace-step2.svg'
    },
    {
      step: 3,
      title: '반대 끈 감기',
      text: '반대쪽 끈으로 토끼 귀 고리 바깥쪽을 한 바퀴 감아 돌린 뒤, 가운데 생긴 구멍으로 밀어 넣어 새 고리를 만들어요.',
      image: 'assets/images/shoes/shoelace-step3.svg'
    },
    {
      step: 4,
      title: '양쪽 당기기',
      text: '양쪽 리본 고리를 두 손으로 잡고 바깥쪽으로 천천히 당겨 단단하게 매듭을 완성해요.',
      image: 'assets/images/shoes/shoelace-step4.svg'
    }
  ];

  const DEFAULT_GAME_DATA = {
    version: 3,
    questionsPerSession: 3,
    appTitle: '의생활 및 정리 기술 익히기',
    domains: [
      /* ==============================================================
         1영역: 옷 종류 및 색깔, 겉과 속 구분하기 (7문항 풀)
         ============================================================== */
      {
        id: 'domain-1',
        order: 1,
        title: '옷 종류 및 색깔, 겉과 속 구분하기',
        shortTitle: '1. 옷 종류·색깔·겉과 속',
        description: '상표·박음질 단서로 겉과 속을 구분하고, 옷 이름과 색깔을 익혀요.',
        color: '#2563eb',
        thumbnail: 'assets/images/clothes/tshirt-front.svg',
        questions: [
          {
            id: 'q1-1',
            type: 'choice',
            title: '티셔츠를 바르게 입으려면 어느 쪽이 겉면일까요?',
            guide: '목 뒤 상표(라벨)와 박음질 시접이 보이지 않고 그림이 선명한 쪽을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '별 그림이 깔끔하게 보이는 쪽 (겉면)', image: 'assets/images/clothes/tshirt-front.svg', isCorrect: true },
              { id: 'o2', text: '상표와 박음질 선이 보이는 쪽 (안쪽)', image: 'assets/images/clothes/tshirt-inside.svg', isCorrect: false }
            ],
            praiseText: '정확해요! 상표와 박음질이 안으로 들어가고 그림이 선명한 쪽이 겉면이에요.',
            hints: [
              { step: 1, title: '목 뒤 상표 확인하기', text: '목 부분이나 옆선에 하얀 세탁 상표(라벨)가 보이면 옷이 뒤집힌 안쪽이에요.', image: 'assets/images/clothes/tshirt-inside.svg' },
              { step: 2, title: '바른 겉면 찾기', text: '박음질 시접이 숨겨져 있고 앞면 별 무늬가 또렷한 쪽이 바른 겉면이에요.', image: 'assets/images/clothes/tshirt-front.svg' }
            ]
          },
          {
            id: 'q1-2',
            type: 'choice',
            title: '단추가 달린 파란색 긴팔 셔츠는 어느 것일까요?',
            guide: '옷의 종류(셔츠)와 색깔(파란색)을 함께 살펴보고 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '파란색 단추 셔츠', image: 'assets/images/clothes/shirt-blue.svg', isCorrect: true },
              { id: 'o2', text: '초록색 지퍼 점퍼', image: 'assets/images/clothes/jacket-zipper.svg', isCorrect: false },
              { id: 'o3', text: '주황색 여름 반팔·반바지', image: 'assets/images/clothes/summer-shorts.svg', isCorrect: false }
            ],
            praiseText: '잘 찾았어요! 옷깃과 단추가 있고 파란빛을 띠는 옷이 파란색 셔츠예요.',
            hints: [
              { step: 1, title: '색깔 먼저 보기', text: '세 가지 옷 중에서 파란색(하늘색) 계통의 옷을 찾아보세요.', image: 'assets/images/clothes/shirt-blue.svg' },
              { step: 2, title: '단추 모양 확인하기', text: '앞부분에 동그란 단추가 일렬로 달려 있는 옷이 셔츠예요.', image: 'assets/images/actions/button-up.svg' }
            ]
          },
          {
            id: 'q1-3',
            type: 'input',
            title: '옷이 뒤집혔을 때 안쪽에서 볼 수 있는 단서는 무엇일까요?',
            guide: '한 손가락 글자판이나 아래 빠른 단어 버튼을 눌러 입력해 보세요.',
            image: 'assets/images/clothes/tshirt-inside.svg',
            acceptedAnswers: ['상표', '라벨', '박음질', '시접', '안쪽'],
            quickChips: ['상표', '박음질', '안쪽', '겉면', '티셔츠'],
            placeholder: '예: 상표 또는 박음질',
            praiseText: '아주 멋져요! 상표와 박음질은 옷의 안쪽을 알려 주는 중요한 단서예요.',
            hints: [
              { step: 1, title: '빨간 점선 동그라미 보기', text: '그림 속 목 부분에 표시된 하얀 네모가 바로 "상표"예요.', image: 'assets/images/clothes/tshirt-inside.svg' },
              { step: 2, title: '빠른 단어 누르기', text: '입력 칸 아래의 "상표" 또는 "박음질" 버튼을 한 번만 눌러도 입력돼요.', image: 'assets/images/ui/hint-bulb.svg' }
            ]
          },
          {
            id: 'q1-4',
            type: 'choice',
            title: '앞면에 지퍼가 달린 초록색 점퍼는 어느 것일까요?',
            guide: '옷의 색깔(초록색)과 앞면의 지퍼 모양을 잘 살펴보세요.',
            image: '',
            options: [
              { id: 'o1', text: '초록색 지퍼 점퍼', image: 'assets/images/clothes/jacket-zipper.svg', isCorrect: true },
              { id: 'o2', text: '파란색 단추 셔츠', image: 'assets/images/clothes/shirt-blue.svg', isCorrect: false },
              { id: 'o3', text: '남색 겨울 패딩', image: 'assets/images/clothes/winter-coat.svg', isCorrect: false }
            ],
            praiseText: '정답이에요! 가운데 지퍼가 있고 초록색을 띠는 겉옷이 초록색 점퍼예요.',
            hints: [
              { step: 1, title: '초록색 옷 찾기', text: '세 가지 그림 중 산뜻한 초록색 옷을 찾아보세요.', image: 'assets/images/clothes/jacket-zipper.svg' }
            ]
          },
          {
            id: 'q1-5',
            type: 'choice',
            title: '티셔츠를 들었더니 목 뒤 상표와 시접이 겉으로 나와 있어요. 어떻게 입어야 할까요?',
            guide: '옷이 뒤집혀 있을 때 바르게 입는 행동을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '옷을 바르게 뒤집어서 겉면이 나오게 입기', image: 'assets/images/clothes/tshirt-front.svg', isCorrect: true },
              { id: 'o2', text: '상표가 밖으로 나온 채 그대로 입기', image: 'assets/images/clothes/tshirt-inside.svg', isCorrect: false }
            ],
            praiseText: '아주 잘했어요! 상표가 보이면 먼저 바르게 뒤집어 겉면이 나오게 입어야 해요.',
            hints: [
              { step: 1, title: '겉면과 안쪽 구분', text: '상표와 박음질 시접은 몸 안쪽으로 들어가야 단정하고 편해요.', image: 'assets/images/clothes/tshirt-front.svg' }
            ]
          },
          {
            id: 'q1-6',
            type: 'choice',
            title: '빨간 넥타이와 노란 명찰이 달린 단정한 교복은 어느 것일까요?',
            guide: '옷의 종류와 특징(넥타이·명찰)을 보고 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '단정한 남색 교복', image: 'assets/images/clothes/school-uniform.svg', isCorrect: true },
              { id: 'o2', text: '초록색 학교 체육복', image: 'assets/images/clothes/gym-uniform.svg', isCorrect: false },
              { id: 'o3', text: '보라색 외투', image: 'assets/images/clothes/hanger-coat.svg', isCorrect: false }
            ],
            praiseText: '정확해요! 흰 셔츠와 넥타이, 명찰이 달린 옷이 학교 교복이에요.',
            hints: [
              { step: 1, title: '넥타이 찾기', text: '가슴 가운데 빨간 넥타이가 그려진 옷을 찾아보세요.', image: 'assets/images/clothes/school-uniform.svg' }
            ]
          },
          {
            id: 'q1-7',
            type: 'input',
            title: '왼쪽 그림 속 단추가 달린 셔츠는 무슨 색깔일까요?',
            guide: '색깔 이름을 한 손가락 글자판이나 빠른 단어 버튼으로 입력해 보세요.',
            image: 'assets/images/clothes/shirt-blue.svg',
            acceptedAnswers: ['파란색', '파랑', '하늘색', '파란'],
            quickChips: ['파란색', '초록색', '주황색', '빨간색', '노란색'],
            placeholder: '예: 파란색',
            praiseText: '정답이에요! 시원한 파란색(하늘색) 긴팔 셔츠예요.',
            hints: [
              { step: 1, title: '옷 색깔 관찰하기', text: '하늘과 바다처럼 시원한 "파란색"이에요. 아래 빠른 단어 버튼을 눌러 보세요.', image: 'assets/images/clothes/shirt-blue.svg' }
            ]
          }
        ]
      },

      /* ==============================================================
         2영역: 옷 종류별 입고 벗기(단추, 지퍼 등) (7문항 풀)
         ============================================================== */
      {
        id: 'domain-2',
        order: 2,
        title: '옷 종류별 입고 벗기(단추, 지퍼 등)',
        shortTitle: '2. 입고 벗기(단추·지퍼)',
        description: '단추 끼우기·풀기, 지퍼 올리기·내리기, 옷 입고 벗는 순서를 익혀요.',
        color: '#0f766e',
        thumbnail: 'assets/images/actions/button-up.svg',
        questions: [
          {
            id: 'q2-1',
            type: 'interactive',
            simId: 'button-up',
            title: '셔츠의 단추를 하나씩 직접 터치해서 구멍에 끼워 보세요!',
            guide: '반짝이는 단추나 오른쪽 파란 버튼을 누르면 단추가 구멍 안으로 쏙 들어가요.',
            image: '',
            options: [],
            praiseText: '참 잘했어요! 위에서 아래로 3개의 단추를 모두 바르게 끼웠어요.',
            hints: [
              { step: 1, title: '단추와 구멍 짝 맞추기', text: '맨 위 단추부터 같은 높이에 있는 단추 구멍을 확인하세요.', image: 'assets/images/clothes/shirt-blue.svg' },
              { step: 2, title: '반짝이는 단추 터치하기', text: '화살표가 가리키는 단추를 한 번 누르면 구멍 속으로 쏙 끼워져요.', image: 'assets/images/actions/button-up.svg' }
            ]
          },
          {
            id: 'q2-2',
            type: 'interactive',
            simId: 'zipper-up',
            title: '지퍼 점퍼의 아래 핀을 끼우고 지퍼를 위로 직접 올려 보세요!',
            guide: '핀을 먼저 끼운 뒤 지퍼 손잡이를 위로 끌어올리거나 터치해 보세요.',
            image: '',
            options: [],
            praiseText: '완벽해요! 아래 핀을 끝까지 끼운 다음 위로 올리면 지퍼가 잘 올라가요.',
            hints: [
              { step: 1, title: '아래 핀 끝까지 끼우기', text: '가장 먼저 지퍼 맨 아래의 핀을 반대쪽 상자에 끝까지 끼워 주세요.', image: 'assets/images/clothes/jacket-zipper.svg' },
              { step: 2, title: '손잡이 잡고 위로 쭉 올리기', text: '아래 핀이 고정되면 지퍼 손잡이를 위로 천천히 끝까지 올려요.', image: 'assets/images/actions/zip-up.svg' }
            ]
          },
          {
            id: 'q2-3',
            type: 'choice',
            title: '지퍼가 달린 점퍼를 벗을 때 가장 먼저 해야 할 일은 무엇일까요?',
            guide: '옷이 망가지지 않고 편하게 벗는 순서를 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '지퍼를 맨 아래까지 내려서 완전히 분리하기', image: 'assets/images/actions/zip-down.svg', isCorrect: true },
              { id: 'o2', text: '지퍼를 잠근 채로 머리 위로 억지로 벗기', image: 'assets/images/actions/zip-locked-wrong.svg', isCorrect: false }
            ],
            praiseText: '맞아요! 지퍼를 맨 아래까지 내려 완전히 연 다음 양팔을 천천히 빼서 벗어요.',
            hints: [
              { step: 1, title: '점퍼 지퍼 내리기', text: '점퍼는 앞이 열리는 옷이에요. 먼저 지퍼를 맨 아래까지 쭉 내려 주세요.', image: 'assets/images/actions/zip-down.svg' }
            ]
          },
          {
            id: 'q2-4',
            type: 'choice',
            title: '단추가 채워진 셔츠를 벗을 때 바른 행동은 무엇일까요?',
            guide: '단추가 떨어지지 않게 조심해서 벗는 방법을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '단추를 하나씩 모두 푼 뒤에 양팔을 빼서 벗기', image: 'assets/images/actions/shirt-wear-open.svg', isCorrect: true },
              { id: 'o2', text: '단추를 잠근 채로 양쪽을 힘껏 잡아당겨 뜯기', image: 'assets/images/actions/button-rip-wrong.svg', isCorrect: false }
            ],
            praiseText: '잘했어요! 셔츠를 벗을 때는 꼭 단추를 차근차근 모두 푼 뒤 벗어야 해요.',
            hints: [
              { step: 1, title: '단추 풀기 확인', text: '단추를 억지로 당기면 실이 끊어져 단추가 떨어질 수 있어요.', image: 'assets/images/actions/shirt-wear-open.svg' }
            ]
          },
          {
            id: 'q2-5',
            type: 'choice',
            title: '점퍼 지퍼를 올리려는데 자꾸 벌어지고 안 올라가요. 무엇을 확인해야 할까요?',
            guide: '지퍼가 잘 맞물리기 위한 핵심 포인트를 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '맨 아래 지퍼 핀이 상자에 끝까지 들어갔는지 확인하기', image: 'assets/images/actions/zip-up.svg', isCorrect: true },
              { id: 'o2', text: '지퍼 손잡이를 가위로 잘라 내기', image: 'assets/images/actions/zip-scissors-wrong.svg', isCorrect: false }
            ],
            praiseText: '정확해요! 아래 핀이 끝까지 쏙 들어가야 양쪽 지퍼 이빨이 잘 맞물려 올라가요.',
            hints: [
              { step: 1, title: '아래 핀 점검하기', text: '지퍼를 맨 아래로 다시 내린 뒤 핀을 끝까지 꾹 끼워 넣어 보세요.', image: 'assets/images/actions/zip-up.svg' }
            ]
          },
          {
            id: 'q2-6',
            type: 'sequence',
            title: '셔츠를 바르게 입고 단추를 채우는 순서를 맞춰 보세요!',
            guide: '먼저 할 그림부터 차례대로 1 → 2 → 3 눌러 보세요!',
            image: '',
            options: [
              { id: 's1', text: '양팔을 소매에 넣고 셔츠 걸치기', image: 'assets/images/actions/shirt-wear-open.svg' },
              { id: 's2', text: '구멍을 벌려 단추를 차례로 끼우기', image: 'assets/images/actions/button-up.svg' },
              { id: 's3', text: '단추를 모두 채워 단정하게 완성하기', image: 'assets/images/clothes/shirt-blue.svg' }
            ],
            praiseText: '완벽해요! 셔츠 걸치기 → 단추 끼우기 → 단정하게 완성하기 순서로 바르게 입었어요.',
            hints: [
              { step: 1, title: '열린 셔츠에 팔 먼저 넣기', text: '가장 먼저 앞이 열린 셔츠에 양팔을 넣어 몸에 걸쳐요.', image: 'assets/images/actions/shirt-wear-open.svg' },
              { step: 2, title: '단추 끼우고 완성하기', text: '구멍에 단추를 차례로 끼우면 단정한 파란 셔츠가 완성돼요.', image: 'assets/images/actions/button-up.svg' }
            ]
          },
          {
            id: 'q2-7',
            type: 'input',
            title: '점퍼 앞면을 여닫을 때 아래 핀을 끼우고 위로 올리는 장치의 이름은?',
            guide: '한 손가락 글자판이나 빠른 단어 버튼을 눌러 입력해 보세요.',
            image: 'assets/images/actions/zip-up.svg',
            acceptedAnswers: ['지퍼', '자크'],
            quickChips: ['지퍼', '단추', '찍찍이', '신발끈', '옷걸이'],
            placeholder: '예: 지퍼',
            praiseText: '정답이에요! 아래 핀을 끼우고 손잡이를 위로 올리는 장치가 바로 지퍼예요.',
            hints: [
              { step: 1, title: '그림 속 노란 이빨 보기', text: '점퍼 가운데를 스르륵 올리고 내리는 "지퍼"를 눌러 보세요.', image: 'assets/images/actions/zip-up.svg' }
            ]
          }
        ]
      },

      /* ==============================================================
         3영역: 계절과 상황에 맞는 옷 찾아 입기 (7문항 풀)
         ============================================================== */
      {
        id: 'domain-3',
        order: 3,
        title: '계절과 상황에 맞는 옷 찾아 입기',
        shortTitle: '3. 계절·상황별 옷 입기',
        description: '봄·여름·가을·겨울 날씨와 등교·체육·외출 상황에 알맞은 옷을 골라요.',
        color: '#d97706',
        thumbnail: 'assets/images/clothes/winter-coat.svg',
        questions: [
          {
            id: 'q3-1',
            type: 'choice',
            title: '눈이 내리고 바람이 차가운 겨울 아침, 외출할 때 입어야 할 옷은?',
            guide: '추운 날씨에 체온을 지켜 주는 따뜻한 옷을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '두꺼운 겨울 패딩과 목도리', image: 'assets/images/clothes/winter-coat.svg', isCorrect: true },
              { id: 'o2', text: '시원한 여름 반팔과 반바지', image: 'assets/images/clothes/summer-shorts.svg', isCorrect: false }
            ],
            praiseText: '훌륭해요! 추운 겨울에는 두꺼운 패딩과 목도리로 몸을 따뜻하게 보호해야 해요.',
            hints: [
              { step: 1, title: '날씨 그림 보기', text: '눈송이(❄)가 그려져 있고 따뜻한 목도리가 있는 옷을 찾아보세요.', image: 'assets/images/clothes/winter-coat.svg' }
            ]
          },
          {
            id: 'q3-2',
            type: 'choice',
            title: '학교 운동장에서 달리기와 공놀이를 하는 체육 시간! 어떤 옷이 알맞을까요?',
            guide: '몸을 크게 움직이기 편하고 땀이 잘 마르는 옷을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '활동하기 편한 학교 체육복', image: 'assets/images/clothes/gym-uniform.svg', isCorrect: true },
              { id: 'o2', text: '넥타이를 맨 단정한 교복', image: 'assets/images/clothes/school-uniform.svg', isCorrect: false },
              { id: 'o3', text: '무거운 겨울 패딩', image: 'assets/images/clothes/winter-coat.svg', isCorrect: false }
            ],
            praiseText: '정답이에요! 체육 시간에는 신축성이 좋고 움직이기 편한 체육복을 입어요.',
            hints: [
              { step: 1, title: '운동할 때 편한 옷 찾기', text: '축구공 옆에 있는 초록색 체육복이 운동하기에 가장 편해요.', image: 'assets/images/clothes/gym-uniform.svg' }
            ]
          },
          {
            id: 'q3-3',
            type: 'input',
            title: '해가 쨍쨍하고 무더운 여름날에는 어떤 옷을 입으면 좋을까요?',
            guide: '한 손가락 글자판으로 입력하거나 빠른 단어 버튼을 눌러 보세요.',
            image: 'assets/images/clothes/summer-shorts.svg',
            acceptedAnswers: ['반팔', '반바지', '여름옷', '반팔티', '시원한 옷'],
            quickChips: ['반팔', '반바지', '여름옷', '패딩', '체육복'],
            placeholder: '예: 반팔 또는 반바지',
            praiseText: '잘했어요! 더운 여름에는 바람이 잘 통하는 반팔과 반바지를 입으면 시원해요.',
            hints: [
              { step: 1, title: '여름 그림 관찰하기', text: '해가 떠 있는 그림 속 옷은 소매가 짧은 "반팔"과 "반바지"예요.', image: 'assets/images/clothes/summer-shorts.svg' }
            ]
          },
          {
            id: 'q3-4',
            type: 'choice',
            title: '아침에 학교로 등교해 교실에서 수업을 들을 때 알맞은 옷차림은?',
            guide: '학교 생활에 단정하고 어울리는 옷을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '단정하게 차려입은 교복', image: 'assets/images/clothes/school-uniform.svg', isCorrect: true },
              { id: 'o2', text: '음식물 얼룩이 묻은 티셔츠', image: 'assets/images/clothes/stained-shirt.svg', isCorrect: false },
              { id: 'o3', text: '집에서 입는 여름 반바지', image: 'assets/images/clothes/summer-shorts.svg', isCorrect: false }
            ],
            praiseText: '멋져요! 등교할 때는 깨끗하고 단정한 교복을 바르게 차려입어요.',
            hints: [
              { step: 1, title: '등교 복장 떠올리기', text: '얼룩이 없는 깨끗한 남색 교복을 찾아보세요.', image: 'assets/images/clothes/school-uniform.svg' }
            ]
          },
          {
            id: 'q3-5',
            type: 'choice',
            title: '아침저녁으로 바람이 선선한 봄·가을 날씨에 가볍게 걸치기 좋은 옷은?',
            guide: '너무 덥지도 춥지도 않은 환절기에 입기 좋은 겉옷을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '가벼운 긴팔 지퍼 점퍼', image: 'assets/images/clothes/jacket-zipper.svg', isCorrect: true },
              { id: 'o2', text: '아주 두꺼운 한겨울 패딩과 목도리', image: 'assets/images/clothes/winter-coat.svg', isCorrect: false },
              { id: 'o3', text: '시원한 여름 반팔·반바지', image: 'assets/images/clothes/summer-shorts.svg', isCorrect: false }
            ],
            praiseText: '정확해요! 봄·가을에는 입고 벗기 편한 가벼운 지퍼 점퍼나 셔츠가 좋아요.',
            hints: [
              { step: 1, title: '환절기 겉옷 찾기', text: '두꺼운 겨울 패딩보다 얇고 가벼운 초록색 지퍼 점퍼가 딱 좋아요.', image: 'assets/images/clothes/jacket-zipper.svg' }
            ]
          },
          {
            id: 'q3-6',
            type: 'choice',
            title: '무더운 여름날 두꺼운 겨울 패딩을 입으면 어떤 일이 생길까요?',
            guide: '계절에 맞지 않는 옷을 입었을 때의 불편함을 생각해 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '땀이 너무 많이 나고 더워서 금방 지쳐요', image: 'assets/images/actions/hot-sweat.svg', isCorrect: true },
              { id: 'o2', text: '바람이 잘 통해 아주 시원해요', image: 'assets/images/actions/cool-breeze.svg', isCorrect: false }
            ],
            praiseText: '맞아요! 날씨에 맞지 않게 너무 두꺼운 옷을 입으면 땀이 나고 건강에도 좋지 않아요.',
            hints: [
              { step: 1, title: '여름 날씨 생각하기', text: '더운 여름에 두꺼운 패딩을 입으면 땀이 뚝뚝 나고 너무 더워요.', image: 'assets/images/actions/hot-sweat.svg' }
            ]
          },
          {
            id: 'q3-7',
            type: 'input',
            title: '눈이 내리는 추운 겨울철, 외출할 때 몸을 따뜻하게 감싸 주는 겉옷은?',
            guide: '한 손가락 글자판이나 아래 빠른 단어 버튼을 눌러 입력해 보세요.',
            image: 'assets/images/clothes/winter-coat.svg',
            acceptedAnswers: ['패딩', '겨울옷', '목도리', '코트', '외투'],
            quickChips: ['패딩', '목도리', '외투', '반팔', '반바지'],
            placeholder: '예: 패딩 또는 목도리',
            praiseText: '아주 잘했어요! 추운 겨울에는 두꺼운 패딩과 목도리로 감기를 예방해요.',
            hints: [
              { step: 1, title: '겨울 겉옷 이름 보기', text: '눈송이 옆의 두꺼운 파란 겉옷 이름은 "패딩"이에요.', image: 'assets/images/clothes/winter-coat.svg' }
            ]
          }
        ]
      },

      /* ==============================================================
         4영역: 옷 상태 확인하고 관리하기(빨래 과정 포함) (7문항 풀)
         ============================================================== */
      {
        id: 'domain-4',
        order: 4,
        title: '옷 상태 확인하고 관리하기(빨래 과정 포함)',
        shortTitle: '4. 옷 상태 확인·빨래',
        description: '얼룩·구겨짐을 확인하고, 빨래 분류부터 세제·세탁기 조작까지 익혀요.',
        color: '#0284c7',
        thumbnail: 'assets/images/actions/washing-machine.svg',
        questions: [
          {
            id: 'q4-1',
            type: 'choice',
            title: '흰 티셔츠 앞면에 음식물 얼룩이 묻었어요. 어떻게 해야 할까요?',
            guide: '옷을 깨끗하게 관리하는 바른 행동을 골라 보세요.',
            image: 'assets/images/clothes/stained-shirt.svg',
            options: [
              { id: 'o1', text: '얼룩을 확인하고 빨래통에 넣어 세탁하기', image: 'assets/images/actions/washing-machine.svg', isCorrect: true },
              { id: 'o2', text: '얼룩이 묻은 채로 그대로 옷장에 걸어 두기', image: 'assets/images/clothes/hanger-coat.svg', isCorrect: false }
            ],
            praiseText: '잘했어요! 얼룩을 오래 두면 잘 지워지지 않으므로 빨래통에 넣고 세탁해야 해요.',
            hints: [
              { step: 1, title: '옷 상태 살피기', text: '옷에 얼룩이나 냄새가 나면 깨끗한 옷과 섞지 말고 세탁해서 관리해요.', image: 'assets/images/clothes/stained-shirt.svg' }
            ]
          },
          {
            id: 'q4-2',
            type: 'choice',
            title: '빨래를 세탁기에 넣기 전에 흰 옷과 진한 색깔 옷을 나누는 이유는?',
            guide: '두 보기를 잘 살펴보고 알맞은 이유를 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '진한 색깔 옷의 물이 흰 옷에 빠지지 않게 하려고', image: 'assets/images/actions/laundry-sort.svg', isCorrect: true },
              { id: 'o2', text: '흰 옷을 빨간 물로 얼룩지게 물들이려고', image: 'assets/images/actions/laundry-dye-wrong.svg', isCorrect: false }
            ],
            praiseText: '정확해요! 흰 빨래와 색깔 빨래를 나누어 세탁해야 물듦을 막을 수 있어요.',
            hints: [
              { step: 1, title: '바구니 두 개 보기', text: '빨간색·파란색 옷을 흰 옷과 함께 빨면 흰 옷이 분홍색으로 물들 수 있어요.', image: 'assets/images/actions/laundry-sort.svg' }
            ]
          },
          {
            id: 'q4-3',
            type: 'interactive',
            simId: 'laundry-machine',
            title: '세탁기로 빨래하는 과정을 직접 터치하며 조작해 보세요!',
            guide: '빨래 넣기 → 세제 붓기 → 문 닫기 → 시작 버튼 순서대로 눌러 보세요.',
            image: '',
            options: [],
            praiseText: '대단해요! 빨래 넣기 → 세제 → 문 닫기 → 시작 버튼 순서로 세탁기를 완벽히 조작했어요.',
            hints: [
              { step: 1, title: '빨래와 세제 준비', text: '분류한 빨래를 세탁기 통에 먼저 넣고, 위쪽 세제통에 세제를 알맞게 넣어요.', image: 'assets/images/actions/laundry-sort.svg' },
              { step: 2, title: '문 닫고 시작 누르기', text: '세탁기 문을 꼭 닫은 다음 초록색 시작 버튼을 누르면 세탁이 시작돼요.', image: 'assets/images/actions/washing-machine.svg' }
            ]
          },
          {
            id: 'q4-4',
            type: 'choice',
            title: '옷을 세탁기에 넣기 전에 바지나 점퍼 주머니를 꼭 확인하는 이유는?',
            guide: '세탁 전 꼭 해야 할 준비 습관을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '주머니 속 휴지나 동전을 미리 빼내려고', image: 'assets/images/actions/pocket-check.svg', isCorrect: true },
              { id: 'o2', text: '옷에 하얀 휴지 가루가 잔뜩 묻게 하려고', image: 'assets/images/actions/pocket-mess-wrong.svg', isCorrect: false }
            ],
            praiseText: '아주 잘했어요! 휴지가 들어가면 옷에 하얀 먼지가 묻고, 동전은 세탁기를 고장 낼 수 있어요.',
            hints: [
              { step: 1, title: '주머니 속 물건 꺼내기', text: '휴지, 동전, 열쇠 같은 물건은 세탁 전에 꼭 꺼내 두어야 해요.', image: 'assets/images/actions/pocket-check.svg' }
            ]
          },
          {
            id: 'q4-5',
            type: 'choice',
            title: '세탁기에 세제를 넣을 때 알맞은 양은 어느 정도일까요?',
            guide: '세제를 올바르게 사용하는 방법을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '빨래 양에 맞춰 적정량만 알맞게 넣기', image: 'assets/images/actions/detergent-only.svg', isCorrect: true },
              { id: 'o2', text: '거품이 넘칠 만큼 세제 한 통을 전부 붓기', image: 'assets/images/actions/detergent-overflow.svg', isCorrect: false }
            ],
            praiseText: '정답이에요! 세제를 너무 많이 넣으면 거품이 넘치고 헹굼이 잘 안 되어 피부에 자극이 돼요.',
            hints: [
              { step: 1, title: '적정량 확인', text: '세제 뚜껑 눈금을 보고 빨래 양에 맞게 적당히 넣는 것이 좋아요.', image: 'assets/images/actions/detergent-only.svg' }
            ]
          },
          {
            id: 'q4-6',
            type: 'sequence',
            title: '빨래 준비부터 세탁기 시작까지 올바른 순서를 맞춰 보세요!',
            guide: '먼저 할 그림부터 차례대로 1 → 2 → 3 눌러 보세요!',
            image: '',
            options: [
              { id: 's1', text: '주머니 비우고 흰 옷·색깔 옷 나누기', image: 'assets/images/actions/laundry-sort.svg' },
              { id: 's2', text: '세탁기에 빨래와 세제 알맞게 넣기', image: 'assets/images/actions/washing-machine.svg' },
              { id: 's3', text: '세탁기 문을 닫고 시작 버튼 누르기', image: 'assets/images/actions/washer-start.svg' }
            ],
            praiseText: '훌륭해요! 분류 → 넣기·세제 → 문 닫고 시작 순서로 빨래 과정을 정확히 익혔어요.',
            hints: [
              { step: 1, title: '넣기 전에 먼저 분류', text: '가장 먼저 주머니를 확인하고 흰 빨래와 색깔 빨래를 나누어요.', image: 'assets/images/actions/laundry-sort.svg' }
            ]
          },
          {
            id: 'q4-7',
            type: 'input',
            title: '얼룩이나 땀이 묻은 옷을 물과 세제로 깨끗하게 빨아 주는 기계 이름은?',
            guide: '한 손가락 글자판이나 빠른 단어 버튼을 눌러 입력해 보세요.',
            image: 'assets/images/actions/washing-machine.svg',
            acceptedAnswers: ['세탁기', '드럼세탁기'],
            quickChips: ['세탁기', '세제', '빨래통', '옷장', '서랍'],
            placeholder: '예: 세탁기',
            praiseText: '정답이에요! 옷을 깨끗하게 빨아 주는 기계는 바로 세탁기예요.',
            hints: [
              { step: 1, title: '왼쪽 그림 이름 찾기', text: '둥근 문 안에서 물과 거품이 돌아가는 기계는 "세탁기"예요.', image: 'assets/images/actions/washing-machine.svg' }
            ]
          }
        ]
      },

      /* ==============================================================
         5영역: 빨래하고 말린 옷 개고 정리하기 (수건 개기·양말 접기 실습 포함 10문항 풀)
         ============================================================== */
      {
        id: 'domain-5',
        order: 5,
        sessionCount: 4,
        title: '빨래하고 말린 옷·수건·양말 개고 정리하기',
        shortTitle: '5. 옷·수건·양말 개고 정리',
        description: '티셔츠·수건·양말을 직접 개고 옷장·서랍·옷걸이에 깔끔하게 정리해요.',
        color: '#7c3aed',
        thumbnail: 'assets/images/clothes/towel-folded.svg',
        questions: [
          {
            id: 'q5-1',
            type: 'interactive',
            simId: 'tshirt-fold',
            title: '다 마른 티셔츠를 직접 터치해서 깔끔하게 개어 보세요!',
            guide: '반짝이는 옷 부분을 한 번씩 누르면 티셔츠가 실제로 접혀요.',
            image: '',
            options: [],
            praiseText: '멋져요! 반듯하게 펴기 → 왼쪽 팔 → 오른쪽 팔 → 반 접기로 완벽하게 개었어요!',
            hints: [
              { step: 1, title: '먼저 넓게 펴기', text: '구겨진 옷을 그대로 접지 않고 먼저 바닥에 반듯하게 펴 주세요.', image: 'assets/images/clothes/tshirt-front.svg' },
              { step: 2, title: '양팔 접고 반 접기', text: '왼쪽 팔과 오른쪽 팔을 안쪽으로 접은 뒤, 아래에서 위로 반 접어 완성해요.', image: 'assets/images/actions/fold-step.svg' }
            ]
          },
          {
            id: 'q5-8',
            type: 'interactive',
            simId: 'towel-fold',
            title: '풀리지 않는 수건 개기 5단계를 직접 터치하며 따라 해 보세요!',
            guide: '가로 반 접기 → 세로 반 접기 → 왼쪽 1/3 접기 → 주머니 벌리기 → 오른쪽 끝 끼워 넣기!',
            image: '',
            options: [],
            praiseText: '정말 멋져요! 주머니 속에 쏙 끼워 넣어 절대 풀리지 않는 호텔식 수건 개기를 완성했어요!',
            hints: [
              { step: 1, title: '가로 반 접기 → 정사각형', text: '길게 펼친 수건을 좌우로 반 접어 네모난 정사각형 모양으로 만들어요.', image: 'assets/images/actions/fold-towel-socks.svg' },
              { step: 2, title: '세로 반 접기 → 길쭉한 직사각형', text: '정사각형 수건을 위아래로 한 번 더 반 접어 길쭉하게 만들어요.', image: 'assets/images/actions/fold-towel-socks.svg' },
              { step: 3, title: '왼쪽 1/3 접고 주머니 벌려 끼우기', text: '왼쪽 1/3을 가운데로 접은 뒤, 접힌 왼쪽 주머니 틈을 벌려 오른쪽 끝을 쏙 밀어 넣어요.', image: 'assets/images/clothes/towel-folded.svg' }
            ]
          },
          {
            id: 'q5-9',
            type: 'interactive',
            simId: 'sock-fold',
            title: '양말 한 켤레를 짝 맞춰 포개고 목을 감싸 직접 접어 보세요!',
            guide: '실제 양말 두 짝을 들고 화면과 똑같이 포개기 → 반 접기 → 목 감싸기를 해 보세요!',
            image: '',
            options: [],
            praiseText: '최고예요! 두 짝을 포개고 반 접어 목을 뒤집어 감싸면 짝을 절대 잃어버리지 않아요!',
            hints: [
              { step: 1, title: '발뒤꿈치 맞춰 포개기', text: '같은 짝 양말 두 개를 발뒤꿈치와 발끝이 똑같게 포개어 놓아요.', image: 'assets/images/clothes/socks-pair.svg' },
              { step: 2, title: '반 접고 목 고무줄 뒤집어 감싸기', text: '발끝을 위로 반 접은 뒤, 바깥쪽 양말 목(고무줄)을 뒤집어 주머니처럼 쏙 감싸요.', image: 'assets/images/actions/fold-towel-socks.svg' }
            ]
          },
          {
            id: 'q5-2',
            type: 'choice',
            title: '구겨지기 쉬운 교복 재킷이나 외투는 어디에 정리하는 것이 가장 좋을까요?',
            guide: '옷의 모양이 망가지지 않는 정리 장소를 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '옷걸이에 걸어 옷장에 정리하기', image: 'assets/images/clothes/hanger-coat.svg', isCorrect: true },
              { id: 'o2', text: '바닥에 돌돌 뭉쳐서 던져 두기', image: 'assets/images/actions/clothes-messy-floor.svg', isCorrect: false }
            ],
            praiseText: '정답이에요! 외투와 교복은 옷걸이에 걸어 보관하면 구겨지지 않고 오래 입을 수 있어요.',
            hints: [
              { step: 1, title: '옷장 왼쪽 살펴보기', text: '티셔츠는 개어서 서랍에, 외투와 교복은 옷걸이에 걸어 옷장에 정리해요.', image: 'assets/images/actions/organize-closet.svg' }
            ]
          },
          {
            id: 'q5-3',
            type: 'input',
            title: '잘 갠 티셔츠와 속옷은 주로 어디에 차곡차곡 넣을까요?',
            guide: '한 손가락 글자판으로 입력하거나 빠른 단어 버튼을 눌러 보세요.',
            image: 'assets/images/clothes/folded-clothes.svg',
            acceptedAnswers: ['서랍', '서랍장', '옷장', '수납함'],
            quickChips: ['서랍', '옷장', '옷걸이', '빨래통'],
            placeholder: '예: 서랍 또는 옷장',
            praiseText: '아주 잘했어요! 잘 갠 옷은 서랍이나 옷장 칸에 종류별로 정리하면 찾기 쉬워요.',
            hints: [
              { step: 1, title: '정리 장소 확인하기', text: '옷장 오른쪽 아래에 손잡이가 달린 칸을 "서랍"이라고 해요.', image: 'assets/images/actions/organize-closet.svg' }
            ]
          },
          {
            id: 'q5-4',
            type: 'choice',
            title: '세탁이 막 끝난 젖은 빨래는 개기 전에 먼저 무엇을 해야 할까요?',
            guide: '냄새나 곰팡이가 생기지 않도록 하는 바른 순서를 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '건조대나 옷걸이에 널어 뽀송하게 말리기', image: 'assets/images/actions/dry-laundry.svg', isCorrect: true },
              { id: 'o2', text: '물기가 축축한 채로 바로 서랍에 넣기', image: 'assets/images/actions/wet-drawer-wrong.svg', isCorrect: false }
            ],
            praiseText: '정확해요! 젖은 옷을 그대로 두면 냄새가 나므로 꼭 완전히 말린 뒤에 개어 정리해요.',
            hints: [
              { step: 1, title: '건조대에 널어 말리기', text: '빨래를 건조대에 널어 바싹 마른 다음에 개어야 보송보송하게 입을 수 있어요.', image: 'assets/images/actions/dry-laundry.svg' }
            ]
          },
          {
            id: 'q5-5',
            type: 'choice',
            title: '잘 갠 옷을 종류별로 서랍과 옷장에 정리해 두면 어떤 점이 좋을까요?',
            guide: '옷을 정리하는 좋은 습관의 장점을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '입을 옷을 구김 없이 금방 찾을 수 있어요', image: 'assets/images/actions/organize-closet.svg', isCorrect: true },
              { id: 'o2', text: '옷이 뒤엉켜 어디 있는지 찾기 어려워져요', image: 'assets/images/actions/clothes-messy-floor.svg', isCorrect: false }
            ],
            praiseText: '멋져요! 제자리에 깔끔하게 정리해 두면 아침에 입을 옷을 빠르고 쉽게 찾을 수 있어요.',
            hints: [
              { step: 1, title: '정돈된 옷장 보기', text: '종류별로 정리된 옷장은 한눈에 봐도 깔끔하고 찾기 편해요.', image: 'assets/images/actions/organize-closet.svg' }
            ]
          },
          {
            id: 'q5-6',
            type: 'sequence',
            title: '다 마른 티셔츠를 개어 정리하는 올바른 순서를 맞춰 보세요!',
            guide: '먼저 할 그림부터 차례대로 1 → 2 → 3 눌러 보세요!',
            image: '',
            options: [
              { id: 's1', text: '바닥에 티셔츠를 주름 없이 반듯하게 펴기', image: 'assets/images/clothes/tshirt-front.svg' },
              { id: 's2', text: '왼쪽·오른쪽 양쪽 소매를 안으로 접기', image: 'assets/images/actions/tshirt-sleeves-folded.svg' },
              { id: 's3', text: '반으로 접어 네모 모양으로 서랍에 넣기', image: 'assets/images/clothes/folded-clothes.svg' }
            ],
            praiseText: '완벽해요! 펴기 → 양팔 접기 → 반 접어 넣기 순서로 옷을 깔끔하게 정리했어요.',
            hints: [
              { step: 1, title: '먼저 반듯하게 펴기', text: '가장 먼저 옷을 넓게 펼친 다음 양쪽 소매를 접고, 마지막에 반으로 접어요.', image: 'assets/images/actions/fold-step.svg' }
            ]
          },
          {
            id: 'q5-7',
            type: 'input',
            title: '교복이나 외투가 구겨지지 않게 옷장에 걸어 두는 도구의 이름은?',
            guide: '한 손가락 글자판이나 빠른 단어 버튼을 눌러 입력해 보세요.',
            image: 'assets/images/clothes/hanger-coat.svg',
            acceptedAnswers: ['옷걸이', '행거'],
            quickChips: ['옷걸이', '서랍', '수건', '양말', '옷장'],
            placeholder: '예: 옷걸이',
            praiseText: '정답이에요! 외투와 교복은 옷걸이에 어깨선을 맞춰 걸어 두면 구겨지지 않아요.',
            hints: [
              { step: 1, title: '옷 위 삼각형 도구 보기', text: '외투 어깨를 받쳐 봉에 거는 도구는 "옷걸이"예요.', image: 'assets/images/clothes/hanger-coat.svg' }
            ]
          },
          {
            id: 'q5-10',
            type: 'choice',
            title: '양말 두 짝이 서랍 속에서 흩어지지 않게 정리하는 가장 좋은 방법은?',
            guide: '그림을 보고 양말을 깔끔하게 정리하는 방법을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '같은 짝끼리 포개어 접고 목을 감싸 정리하기', image: 'assets/images/clothes/socks-pair.svg', isCorrect: true },
              { id: 'o2', text: '양말을 한 짝씩 아무 데나 흩어 던져 두기', image: 'assets/images/actions/socks-scattered.svg', isCorrect: false }
            ],
            praiseText: '정확해요! 같은 짝끼리 포개어 목을 감싸 두면 아침에 짝을 바로 찾을 수 있어요.',
            hints: [
              { step: 1, title: '접은 양말 그림 보기', text: '두 짝을 하나로 감싸 두면 서랍 속에서 짝이 섞이지 않아요.', image: 'assets/images/clothes/socks-pair.svg' }
            ]
          }
        ]
      },

      /* ==============================================================
         6영역: 신발 신고 벗기 및 신발끈 묶기 (7문항 풀)
         ============================================================== */
      {
        id: 'domain-6',
        order: 6,
        title: '신발 신고 벗기 및 신발끈 묶기',
        shortTitle: '6. 신발 신고 벗기·끈 묶기',
        description: '왼발·오른발 구분, 뒤축 보호, 찍찍이 마무리와 신발끈 묶기 4단계를 익혀요.',
        color: '#dc2626',
        thumbnail: 'assets/images/shoes/shoelace-step4.svg',
        questions: [
          {
            id: 'q6-1',
            type: 'choice',
            title: '왼발과 오른발 신발이 바르게 놓인 그림을 골라 보세요.',
            guide: '엄지발가락 앞코와 안쪽 오목한 곡선이 서로 마주 보는지 확인해 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '안쪽 곡선이 마주 보고 왼·오가 바른 짝', image: 'assets/images/shoes/shoes-pair-correct.svg', isCorrect: true },
              { id: 'o2', text: '바깥쪽으로 휘어져 짝이 반대로 놓인 신발', image: 'assets/images/shoes/shoes-pair-wrong.svg', isCorrect: false }
            ],
            praiseText: '정확해요! 신발 안쪽 곡선이 마주 보면 왼발과 오른발이 바르게 놓인 거예요.',
            hints: SHOE_WEAR_HINTS
          },
          {
            id: 'q6-2',
            type: 'interactive',
            simId: 'shoe-wear',
            title: '신발을 바르게 신는 3단계를 직접 터치하며 연습해 보세요!',
            guide: '왼·오 짝 맞추기 → 뒤축 받쳐 신기 → 찍찍이 마무리 순서로 눌러 보세요.',
            image: '',
            options: [],
            praiseText: '최고예요! 왼발·오른발 확인 → 뒤축 보호 → 찍찍이 마무리 3단계를 직접 완성했어요.',
            hints: SHOE_WEAR_HINTS
          },
          {
            id: 'q6-3',
            type: 'interactive',
            simId: 'shoelace-tie',
            title: '신발끈 묶기 4단계를 직접 터치하며 리본 매듭을 완성해 보세요!',
            guide: '빨간 끈과 노란 끈의 움직임을 보며 4단계를 차례로 눌러 보세요.',
            image: '',
            options: [],
            praiseText: '정말 대단해요! X자 교차 → 고리 만들기 → 반대 끈 감기 → 양쪽 당기기 4단계를 완성했어요!',
            hints: SHOELACE_HINTS
          },
          {
            id: 'q6-4',
            type: 'choice',
            title: '신발을 신거나 벗을 때 뒤축(발뒤꿈치 부분)을 보호하는 바른 행동은?',
            guide: '신발이 망가지지 않고 안전하게 걷기 위한 습관을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '찍찍이·끈을 풀고 손·구둣주걱으로 뒤축을 받쳐 신기', image: 'assets/images/shoes/shoe-heel-care.svg', isCorrect: true },
              { id: 'o2', text: '뒤축을 발로 꾹 밟아 구겨 신고 다니기', image: 'assets/images/shoes/shoe-heel-crushed.svg', isCorrect: false }
            ],
            praiseText: '참 잘했어요! 뒤축을 구겨 신으면 넘어지기 쉽고 신발도 망가져요. 꼭 받쳐 신어요.',
            hints: SHOE_WEAR_HINTS
          },
          {
            id: 'q6-5',
            type: 'choice',
            title: '신발끈 묶기 1단계(X자 교차) 바로 다음에 해야 할 2단계 동작은?',
            guide: '신발끈 4단계 순서를 떠올리며 그림을 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '한쪽 끈을 접어 동그란 토끼 귀 고리 만들기', image: 'assets/images/shoes/shoelace-step2.svg', isCorrect: true },
              { id: 'o2', text: '양쪽 리본 고리를 잡아당겨 마무리하기', image: 'assets/images/shoes/shoelace-step4.svg', isCorrect: false }
            ],
            praiseText: '정확해요! 1단계 X자 교차 다음은 2단계 "토끼 귀 고리 만들기"예요.',
            hints: SHOELACE_HINTS
          },
          {
            id: 'q6-6',
            type: 'choice',
            title: '신발끈이 길게 풀린 채로 복도나 계단을 걸으면 어떻게 될까요?',
            guide: '신발끈을 단단히 묶어야 하는 안전 이유를 골라 보세요.',
            image: '',
            options: [
              { id: 'o1', text: '풀린 끈을 밟아 넘어져서 크게 다칠 수 있어요', image: 'assets/images/shoes/shoelace-trip.svg', isCorrect: true },
              { id: 'o2', text: '신발이 더 편해지고 빨리 달릴 수 있어요', image: 'assets/images/shoes/shoe-run-fast.svg', isCorrect: false }
            ],
            praiseText: '맞아요! 신발끈이 풀리면 발에 걸려 넘어질 수 있으니 멈춰 서서 바로 묶어야 해요.',
            hints: [
              { step: 1, title: '풀린 끈의 위험 확인하기', text: '길게 늘어진 신발끈을 반대쪽 발이 밟으면 중심을 잃고 넘어져 다칠 수 있어요.', image: 'assets/images/shoes/shoelace-trip.svg' },
              { step: 2, title: '안전하게 멈춰 서서 묶기', text: '끈이 풀린 것을 발견하면 바로 안전한 곳에 서서 4단계 리본 매듭으로 단단히 묶어요.', image: 'assets/images/shoes/shoelace-step4.svg' }
            ]
          },
          {
            id: 'q6-7',
            type: 'input',
            title: '신발을 신을 때 구겨지지 않도록 손이나 구둣주걱으로 보호해야 하는 뒷부분은?',
            guide: '한 손가락 글자판이나 빠른 단어 버튼을 눌러 입력해 보세요.',
            image: 'assets/images/shoes/shoe-heel-care.svg',
            acceptedAnswers: ['뒤축', '구둣주걱', '뒤꿈치', '신발뒤축'],
            quickChips: ['뒤축', '구둣주걱', '찍찍이', '신발끈', '왼발'],
            placeholder: '예: 뒤축 또는 구둣주걱',
            praiseText: '아주 잘했어요! 신발 "뒤축"을 손이나 "구둣주걱"으로 받쳐 신으면 안전하고 오래 신을 수 있어요.',
            hints: SHOE_WEAR_HINTS
          }
        ]
      }
    ]
  };

  global.SAMPLE_IMAGE_CATALOG = SAMPLE_IMAGE_CATALOG;
  global.INTERACTIVE_SIM_CATALOG = INTERACTIVE_SIM_CATALOG;
  global.WORD_VISUAL_MAP = WORD_VISUAL_MAP;
  global.DEFAULT_SHOE_WEAR_HINTS = SHOE_WEAR_HINTS;
  global.DEFAULT_SHOELACE_HINTS = SHOELACE_HINTS;
  global.DEFAULT_GAME_DATA = DEFAULT_GAME_DATA;
})(window);
