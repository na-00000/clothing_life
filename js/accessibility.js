/* ==========================================================================
   js/accessibility.js
   1. 휠체어 착석 학생용 화면 축소 모드 (100% / 80% / 65%, 하단/중앙 정렬)
   2. 뇌성마비 학생용 한 손가락 입력 글자판 (실시간 한글 자모 조합기 + 가나다 + 빠른 단어 칩)
   3. 터치 오조작 방지 (디바운스) 및 음성 읽어주기(TTS) 지원
   ========================================================================== */

(function (global) {
  'use strict';

  /* ---- 한글 자모 조합기 (두벌식 오토마타) ---- */
  const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];
  const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  const DOUBLE_VOWELS = {
    'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ',
    'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ',
    'ㅡㅣ': 'ㅢ'
  };

  const DOUBLE_FINALS = {
    'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ',
    'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ', 'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ',
    'ㅂㅅ': 'ㅄ'
  };

  const SPLIT_FINALS = {
    'ㄳ': ['ㄱ', 'ㅅ'], 'ㄵ': ['ㄴ', 'ㅈ'], 'ㄶ': ['ㄴ', 'ㅎ'],
    'ㄺ': ['ㄹ', 'ㄱ'], 'ㄻ': ['ㄹ', 'ㅁ'], 'ㄼ': ['ㄹ', 'ㅂ'], 'ㄽ': ['ㄹ', 'ㅅ'], 'ㄾ': ['ㄹ', 'ㅌ'], 'ㄿ': ['ㄹ', 'ㅍ'], 'ㅀ': ['ㄹ', 'ㅎ'],
    'ㅄ': ['ㅂ', 'ㅅ']
  };

  function makeHangul(choIdx, jungIdx, jongIdx) {
    return String.fromCharCode(0xac00 + choIdx * 21 * 28 + jungIdx * 28 + (jongIdx || 0));
  }

  function decomposeHangul(ch) {
    const code = ch.charCodeAt(0);
    if (code < 0xac00 || code > 0xd7a3) return null;
    const offset = code - 0xac00;
    const choIdx = Math.floor(offset / (21 * 28));
    const jungIdx = Math.floor((offset % (21 * 28)) / 28);
    const jongIdx = offset % 28;
    return { choIdx, jungIdx, jongIdx };
  }

  function appendJamo(currentText, jamo) {
    const text = String(currentText || '');
    const isConsonant = CHO.includes(jamo);
    const isVowel = JUNG.includes(jamo);

    if (!isConsonant && !isVowel) {
      return text + jamo;
    }
    if (text.length === 0) {
      return jamo;
    }

    const prefix = text.slice(0, -1);
    const last = text.slice(-1);

    // 1. 마지막 글자가 단독 초성(자음)이고 모음이 들어올 때 → 완성형 음절 생성
    if (CHO.includes(last) && isVowel) {
      return prefix + makeHangul(CHO.indexOf(last), JUNG.indexOf(jamo), 0);
    }

    // 2. 마지막 글자가 완성형 한글일 때
    const dec = decomposeHangul(last);
    if (dec) {
      if (isVowel) {
        // 종성이 없으면 복합 모음 합치기 시도
        if (dec.jongIdx === 0) {
          const combined = DOUBLE_VOWELS[JUNG[dec.jungIdx] + jamo];
          if (combined) {
            return prefix + makeHangul(dec.choIdx, JUNG.indexOf(combined), 0);
          }
          return text + jamo;
        }
        // 종성이 있으면 종성을 다음 음절의 초성으로 이동
        const jongChar = JONG[dec.jongIdx];
        if (SPLIT_FINALS[jongChar]) {
          const [firstFinal, secondFinal] = SPLIT_FINALS[jongChar];
          const prevChar = makeHangul(dec.choIdx, dec.jungIdx, JONG.indexOf(firstFinal));
          const nextChar = makeHangul(CHO.indexOf(secondFinal), JUNG.indexOf(jamo), 0);
          return prefix + prevChar + nextChar;
        }
        const prevChar = makeHangul(dec.choIdx, dec.jungIdx, 0);
        const nextChar = makeHangul(CHO.indexOf(jongChar), JUNG.indexOf(jamo), 0);
        return prefix + prevChar + nextChar;
      }

      if (isConsonant) {
        // 종성이 없고 받침 가능한 자음이면 종성 결합
        if (dec.jongIdx === 0) {
          const jIdx = JONG.indexOf(jamo);
          if (jIdx > 0) {
            return prefix + makeHangul(dec.choIdx, dec.jungIdx, jIdx);
          }
          return text + jamo;
        }
        // 기존 종성과 복합 종성 결합 가능할 때
        const combinedFinal = DOUBLE_FINALS[JONG[dec.jongIdx] + jamo];
        if (combinedFinal) {
          return prefix + makeHangul(dec.choIdx, dec.jungIdx, JONG.indexOf(combinedFinal));
        }
        return text + jamo;
      }
    }

    return text + jamo;
  }

  function backspaceText(currentText) {
    const text = String(currentText || '');
    if (!text.length) return '';
    return text.slice(0, -1);
  }

  /* ---- 기본 빠른 단어 칩 & 가나다 글자판 데이터 ---- */
  const DEFAULT_QUICK_WORDS = [
    '티셔츠', '바지', '셔츠', '점퍼', '교복', '체육복',
    '겉면', '안쪽', '상표', '박음질', '단추', '지퍼',
    '봄', '여름', '가을', '겨울', '반팔', '반바지', '패딩',
    '얼룩', '빨래', '세제', '세탁기', '서랍', '옷장', '옷걸이',
    '왼발', '오른발', '뒤축', '찍찍이', '신발끈',
    '재미있어요', '잘했어요', '도움이 필요해요', '연습할게요'
  ];

  const BASIC_CONSONANTS = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const DOUBLE_CONSONANTS = ['ㄲ', 'ㄸ', 'ㅃ', 'ㅆ', 'ㅉ'];
  const BASIC_VOWELS = ['ㅏ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ', 'ㅣ', 'ㅐ', 'ㅔ'];

  const GANADA_SYLLABLES = [
    '가', '나', '다', '라', '마', '바', '사', '아', '자', '차', '카', '타', '파', '하',
    '고', '노', '도', '로', '모', '보', '소', '오', '조', '초', '코', '토', '포', '호',
    '구', '누', '두', '루', '무', '부', '수', '우', '주', '추', '쿠', '투', '푸', '후',
    '기', '니', '디', '리', '미', '비', '시', '이', '지', '치', '키', '티', '피', '히',
    '옷', '신', '발', '끈', '빨', '래', '잘', '했', '어', '요'
  ];

  const NUMBER_SYMBOLS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '!', '?', '.', ',', '~', '♥'];

  /* ---- A11yManager 상태 및 메서드 ---- */
  const A11yManager = {
    settings: {
      scale: 100,
      align: 'bottom',
      touchGuard: true,
      tts: true,
      voiceURI: ''
    },
    availableKoVoices: [],
    selectedVoice: null,
    lastTouchTime: {},
    activeTargetInput: null,
    activeContextChips: [],
    currentKbTab: 'chips',
    kbOverlayEl: null,

    init() {
      if (global.ClothingStorage) {
        this.settings = global.ClothingStorage.loadA11ySettings();
      }
      this.initVoices();
      this.bindTabVisibilityAudioStop();
      this.applyVisualSettings();
      this.bindToolbarEvents();
      this.ensureKeyboardDom();
    },

    /* ---- 다른 탭·창 전환 및 페이지 이탈 시 즉시 음성/효과음 정지 ---- */
    stopSpeaking() {
      if ('speechSynthesis' in global) {
        try {
          global.speechSynthesis.cancel();
        } catch (_) {}
      }
      if (global.GameEngine && typeof global.GameEngine.stopAllAudioAndDemo === 'function') {
        global.GameEngine.stopAllAudioAndDemo();
      }
    },

    bindTabVisibilityAudioStop() {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopSpeaking();
        }
      });

      global.addEventListener('blur', () => {
        this.stopSpeaking();
      });

      global.addEventListener('pagehide', () => {
        this.stopSpeaking();
      });

      global.addEventListener('beforeunload', () => {
        this.stopSpeaking();
      });
    },

    /* ---- 자연스러운 한국어 남자아이 음성 탐색 및 선택 ---- */
    isMaleKoreanVoice(voice) {
      if (!voice) return false;
      const hay = `${voice.name || ''} ${voice.voiceURI || ''}`.toLowerCase();
      return /injoon|hyunsu|bongjin|gookmin|인준|현수|봉진|국민|male|boy|남성|남자|ko-kr-x-kod|ko-kr-x-koc/.test(hay);
    },

    isFemaleKoreanVoice(voice) {
      if (!voice) return false;
      const hay = `${voice.name || ''} ${voice.voiceURI || ''}`.toLowerCase();
      return /heami|sunhi|jimin|seohyeon|soonbok|yujin|선희|혜미|지민|서현|순복|유진|female|woman|여성|여자|ko-kr-x-ism|ko-kr-x-kob/.test(hay);
    },

    scoreKoreanBoyVoice(voice) {
      if (!voice) return -999;
      const hay = `${voice.name || ''} ${voice.voiceURI || ''}`.toLowerCase();
      let score = 0;
      if (this.isMaleKoreanVoice(voice)) score += 120;
      if (/natural|neural|online/.test(hay)) score += 60;
      if (/injoon|현수|hyunsu|인준/.test(hay)) score += 30;
      if (/google/.test(hay)) score += 20;
      if (this.isFemaleKoreanVoice(voice)) score -= 25;
      if (voice.localService) score += 5;
      return score;
    },

    initVoices() {
      if (!('speechSynthesis' in global)) return;
      const loadList = () => {
        const all = global.speechSynthesis.getVoices() || [];
        const ko = all.filter((v) => String(v.lang || '').toLowerCase().startsWith('ko'));
        ko.sort((a, b) => this.scoreKoreanBoyVoice(b) - this.scoreKoreanBoyVoice(a));
        this.availableKoVoices = ko;

        if (this.settings.voiceURI) {
          this.selectedVoice = ko.find((v) => v.voiceURI === this.settings.voiceURI) || ko[0] || null;
        } else {
          this.selectedVoice = ko[0] || null;
        }
        this.populateVoiceDropdown();
      };

      loadList();
      if (typeof global.speechSynthesis.addEventListener === 'function') {
        global.speechSynthesis.addEventListener('voiceschanged', loadList);
      } else {
        global.speechSynthesis.onvoiceschanged = loadList;
      }
    },

    populateVoiceDropdown() {
      const sel = document.getElementById('ttsVoiceSelect');
      if (!sel) return;
      const current = this.settings.voiceURI || '';
      const best = this.availableKoVoices[0];
      const autoHint = best
        ? `👦 자동 (${this.isMaleKoreanVoice(best) ? '남자아이 추천: ' : ''}${best.name.replace(/Microsoft |Online \(Natural\) - Korean \(Korea\)/g, '').trim()})`
        : '👦 자동 (자연스러운 남자아이 추천)';

      let html = `<option value="">${autoHint}</option>`;
      this.availableKoVoices.forEach((v) => {
        const tag = this.isMaleKoreanVoice(v) ? '👦 ' : '🗣️ ';
        const cleanName = v.name.replace(/ - Korean \(Korea\)/g, '');
        const isSel = current && current === v.voiceURI ? ' selected' : '';
        html += `<option value="${v.voiceURI.replace(/"/g, '&quot;')}"${isSel}>${tag}${cleanName}</option>`;
      });
      sel.innerHTML = html;
    },

    cleanTextForKoreanTTS(rawText) {
      return String(rawText || '')
        // 자연스러운 한국어 구어체 변환
        .replace(/[①②③④⑤⑥]/g, '')
        .replace(/1\/3/g, '삼분의 일')
        .replace(/1\/2/g, '이분의 일')
        .replace(/왼·오/g, '왼발과 오른발')
        .replace(/→/g, ', 다음은 ')
        .replace(/·/g, ', ')
        .replace(/[~〜]/g, ' ')
        // 이모지·장식 기호 제거하여 부자연스러운 기호 읽기 방지
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}✓✕◀▶●○✦⭐]/gu, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();
    },

    /* ---- 터치 오조작 방지 (뇌병변 학생 중복 떨림 터치 방지) ---- */
    isTouchAllowed(actionKey, cooldownMs) {
      if (!this.settings.touchGuard) return true;
      const key = actionKey || '__global__';
      const delay = typeof cooldownMs === 'number' ? cooldownMs : 350;
      const now = Date.now();
      const prev = this.lastTouchTime[key] || 0;
      if (now - prev < delay) {
        return false;
      }
      this.lastTouchTime[key] = now;
      return true;
    },

    /* ---- 자연스러운 한국어 남자아이 음성 읽어주기 (TTS) ---- */
    speak(text) {
      if (!this.settings.tts || !text) return;
      if (document.hidden) return;
      if (!('speechSynthesis' in global)) return;
      const clean = this.cleanTextForKoreanTTS(text);
      if (!clean) return;

      try {
        global.speechSynthesis.cancel();
        if (!this.selectedVoice && this.availableKoVoices.length === 0) {
          this.initVoices();
        }

        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = 'ko-KR';

        const chosen = this.selectedVoice;
        if (chosen) {
          utter.voice = chosen;
          if (this.isMaleKoreanVoice(chosen)) {
            // 자연스러운 한국어 남성 신경망 음성을 명랑한 남자아이(중학생) 톤으로 보정
            utter.rate = 0.96;
            utter.pitch = 1.18;
          } else {
            // 기기에 남성 음성이 없을 경우 부드러운 소년 중성 톤으로 자연 보정
            utter.rate = 0.96;
            utter.pitch = 0.88;
          }
        } else {
          utter.rate = 0.96;
          utter.pitch = 0.92;
        }

        global.speechSynthesis.speak(utter);
      } catch (err) {
        console.warn('[A11yManager] TTS 오류:', err);
      }
    },

    /* ---- 휠체어 착석 학생용 화면 축소 모드 ---- */
    setScale(scaleVal) {
      const next = [100, 80, 65].includes(Number(scaleVal)) ? Number(scaleVal) : 100;
      this.settings.scale = next;
      if (global.ClothingStorage) {
        global.ClothingStorage.saveA11ySettings(this.settings);
      }
      this.applyVisualSettings();
      this.showToast(
        next === 100
          ? '화면 크기를 기본(100%)으로 복원했어요.'
          : `휠체어 화면 축소 모드(${next}%, ${this.settings.align === 'bottom' ? '하단' : '중앙'} 정렬)를 적용했어요.`
      );
    },

    setAlign(alignVal) {
      this.settings.align = alignVal === 'center' ? 'center' : 'bottom';
      if (global.ClothingStorage) {
        global.ClothingStorage.saveA11ySettings(this.settings);
      }
      this.applyVisualSettings();
    },

    toggleTouchGuard() {
      this.settings.touchGuard = !this.settings.touchGuard;
      if (global.ClothingStorage) {
        global.ClothingStorage.saveA11ySettings(this.settings);
      }
      this.applyVisualSettings();
      this.showToast(this.settings.touchGuard ? '터치 오조작 방지(중복 터치 보호)를 켰어요.' : '터치 오조작 방지를 껐어요.');
    },

    toggleTTS() {
      this.settings.tts = !this.settings.tts;
      if (!this.settings.tts) {
        this.stopSpeaking();
      }
      if (global.ClothingStorage) {
        global.ClothingStorage.saveA11ySettings(this.settings);
      }
      this.applyVisualSettings();
      this.showToast(this.settings.tts ? '음성 읽어주기를 켰어요.' : '음성 읽어주기를 껐어요.');
      if (this.settings.tts) {
        this.speak('음성 읽어주기가 켜졌습니다.');
      }
    },

    applyVisualSettings() {
      const body = document.body;
      body.classList.remove('a11y-scaled-mode', 'a11y-scale-80', 'a11y-scale-65', 'a11y-align-bottom', 'a11y-align-center');

      if (this.settings.scale === 80 || this.settings.scale === 65) {
        body.classList.add('a11y-scaled-mode');
        body.classList.add(this.settings.scale === 80 ? 'a11y-scale-80' : 'a11y-scale-65');
        body.classList.add(this.settings.align === 'center' ? 'a11y-align-center' : 'a11y-align-bottom');
      }

      // Sync toolbar button active states
      document.querySelectorAll('[data-a11y-scale]').forEach((btn) => {
        const val = Number(btn.getAttribute('data-a11y-scale'));
        btn.classList.toggle('active', val === this.settings.scale);
        btn.setAttribute('aria-pressed', String(val === this.settings.scale));
      });

      document.querySelectorAll('[data-a11y-align]').forEach((btn) => {
        const val = btn.getAttribute('data-a11y-align');
        btn.classList.toggle('active', val === this.settings.align);
        btn.setAttribute('aria-pressed', String(val === this.settings.align));
      });

      const guardBtn = document.getElementById('btnToggleTouchGuard');
      if (guardBtn) {
        guardBtn.classList.toggle('active-amber', this.settings.touchGuard);
        guardBtn.setAttribute('aria-pressed', String(this.settings.touchGuard));
        guardBtn.textContent = this.settings.touchGuard ? '🛡️ 오조작 방지 켜짐' : '🛡️ 오조작 방지 꺼짐';
      }

      const ttsBtn = document.getElementById('btnToggleTTS');
      if (ttsBtn) {
        ttsBtn.classList.toggle('active', this.settings.tts);
        ttsBtn.setAttribute('aria-pressed', String(this.settings.tts));
        ttsBtn.textContent = this.settings.tts ? '🔊 소리' : '🔇 끄기';
      }

      const bannerText = document.getElementById('wheelchairBannerText');
      if (bannerText) {
        bannerText.textContent = `♿ 휠체어 화면 축소 모드 (${this.settings.scale}% · ${this.settings.align === 'bottom' ? '하단 배치' : '중앙 배치'})`;
      }
    },

    bindToolbarEvents() {
      document.querySelectorAll('[data-a11y-scale]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!this.isTouchAllowed('a11y-scale', 250)) return;
          this.setScale(Number(btn.getAttribute('data-a11y-scale')));
        });
      });

      document.querySelectorAll('[data-a11y-align]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!this.isTouchAllowed('a11y-align', 250)) return;
          this.setAlign(btn.getAttribute('data-a11y-align'));
        });
      });

      const restoreBtn = document.getElementById('btnWheelchairRestore');
      if (restoreBtn) {
        restoreBtn.addEventListener('click', () => this.setScale(100));
      }

      const guardBtn = document.getElementById('btnToggleTouchGuard');
      if (guardBtn) {
        guardBtn.addEventListener('click', () => this.toggleTouchGuard());
      }

      const ttsBtn = document.getElementById('btnToggleTTS');
      if (ttsBtn) {
        ttsBtn.addEventListener('click', () => this.toggleTTS());
      }

      const drawerBtn = document.getElementById('btnToggleA11yDrawer');
      const drawerPanel = document.getElementById('a11yDrawerPanel');
      const closeDrawerBtn = document.getElementById('btnCloseA11yDrawer');
      if (drawerBtn && drawerPanel) {
        drawerBtn.addEventListener('click', () => {
          const isOpen = drawerPanel.classList.toggle('open');
          drawerBtn.classList.toggle('active', isOpen);
          drawerBtn.setAttribute('aria-expanded', String(isOpen));
        });
      }
      if (closeDrawerBtn && drawerPanel && drawerBtn) {
        closeDrawerBtn.addEventListener('click', () => {
          drawerPanel.classList.remove('open');
          drawerBtn.classList.remove('active');
          drawerBtn.setAttribute('aria-expanded', 'false');
        });
      }

      const voiceSelect = document.getElementById('ttsVoiceSelect');
      if (voiceSelect) {
        voiceSelect.addEventListener('change', () => {
          this.settings.voiceURI = voiceSelect.value || '';
          if (this.settings.voiceURI) {
            this.selectedVoice = this.availableKoVoices.find((v) => v.voiceURI === this.settings.voiceURI) || this.availableKoVoices[0] || null;
          } else {
            this.selectedVoice = this.availableKoVoices[0] || null;
          }
          if (global.ClothingStorage) {
            global.ClothingStorage.saveA11ySettings(this.settings);
          }
          this.speak('안녕! 나랑 같이 옷 입기와 정리를 재미있게 연습해 보자!');
        });
      }

      const testVoiceBtn = document.getElementById('btnTestVoice');
      if (testVoiceBtn) {
        testVoiceBtn.addEventListener('click', () => {
          if (!this.settings.tts) {
            this.toggleTTS();
          }
          this.speak('안녕! 나랑 같이 옷 입기와 수건 개기를 재미있게 연습해 보자!');
        });
      }

      const openKbGlobalBtn = document.getElementById('btnOpenGlobalKeyboard');
      if (openKbGlobalBtn) {
        openKbGlobalBtn.addEventListener('click', () => {
          const candidates = [
            document.querySelector('#studentAnswerInput'),
            document.querySelector('#reflectionMemoInput'),
            document.querySelector('#studentNameInput')
          ];
          const visibleTarget = candidates.find((el) => el && el.offsetParent !== null) || candidates[2];
          this.openKeyboard(visibleTarget, [], '한 손가락 입력 글자판');
        });
      }
    },

    /* ---- 뇌성마비 학생용 한 손가락 입력 글자판 ---- */
    ensureKeyboardDom() {
      if (this.kbOverlayEl && document.body.contains(this.kbOverlayEl)) {
        return;
      }

      let overlay = document.getElementById('cpKeyboardOverlay');
      if (!overlay) {
        overlay = document.createElement('section');
        overlay.id = 'cpKeyboardOverlay';
        overlay.className = 'cp-keyboard-overlay';
        overlay.setAttribute('aria-label', '한 손가락 입력 글자판');
        overlay.innerHTML =
          '<div class="cp-kb-header">' +
          '  <div class="cp-kb-title">⌨️ <span id="cpKbTitle">한 손가락 입력 글자판</span></div>' +
          '  <button type="button" class="btn btn-secondary btn-sm" id="cpKbCloseBtn">닫기 ✕</button>' +
          '</div>' +
          '<div class="cp-kb-preview-bar">' +
          '  <input type="text" id="cpKbPreviewInput" class="cp-kb-preview-input" placeholder="아래 큰 버튼을 한 손가락으로 눌러 보세요" aria-label="입력 미리보기" />' +
          '</div>' +
          '<div class="cp-kb-tabs" role="tablist">' +
          '  <button type="button" class="cp-kb-tab active" data-kb-tab="chips">⭐ 빠른 단어</button>' +
          '  <button type="button" class="cp-kb-tab" data-kb-tab="jamo">🔤 자모 조합</button>' +
          '  <button type="button" class="cp-kb-tab" data-kb-tab="ganada">가나다 글자</button>' +
          '  <button type="button" class="cp-kb-tab" data-kb-tab="nums">123 숫자·기호</button>' +
          '</div>' +
          '<div id="cpKbBody" class="cp-kb-body"></div>' +
          '<div class="cp-kb-controls">' +
          '  <button type="button" class="btn btn-secondary" id="cpKbSpaceBtn">␣ 띄어쓰기</button>' +
          '  <button type="button" class="btn btn-warning" id="cpKbBackBtn">⌫ 한 글자 지우기</button>' +
          '  <button type="button" class="btn btn-danger" id="cpKbClearBtn">🗑 모두 지우기</button>' +
          '  <button type="button" class="btn btn-success" id="cpKbApplyBtn">✅ 입력 완료</button>' +
          '</div>';
        document.body.appendChild(overlay);
      }

      this.kbOverlayEl = overlay;

      // Tab events
      overlay.querySelectorAll('[data-kb-tab]').forEach((tabBtn) => {
        tabBtn.addEventListener('click', () => {
          if (!this.isTouchAllowed('kb-tab', 200)) return;
          this.currentKbTab = tabBtn.getAttribute('data-kb-tab');
          this.renderKeyboardKeys();
        });
      });

      document.getElementById('cpKbCloseBtn').addEventListener('click', () => this.closeKeyboard(false));
      document.getElementById('cpKbApplyBtn').addEventListener('click', () => this.closeKeyboard(true));

      document.getElementById('cpKbSpaceBtn').addEventListener('click', () => {
        if (!this.isTouchAllowed('kb-key', 260)) return;
        const preview = document.getElementById('cpKbPreviewInput');
        preview.value = preview.value + ' ';
        this.syncPreviewToTarget();
      });

      document.getElementById('cpKbBackBtn').addEventListener('click', () => {
        if (!this.isTouchAllowed('kb-key', 240)) return;
        const preview = document.getElementById('cpKbPreviewInput');
        preview.value = backspaceText(preview.value);
        this.syncPreviewToTarget();
      });

      document.getElementById('cpKbClearBtn').addEventListener('click', () => {
        if (!this.isTouchAllowed('kb-clear', 300)) return;
        const preview = document.getElementById('cpKbPreviewInput');
        preview.value = '';
        this.syncPreviewToTarget();
      });

      document.getElementById('cpKbPreviewInput').addEventListener('input', () => {
        this.syncPreviewToTarget();
      });
    },

    openKeyboard(targetInput, contextChips, titleText) {
      this.ensureKeyboardDom();
      this.activeTargetInput = targetInput || null;
      this.activeContextChips = Array.isArray(contextChips) ? contextChips.filter(Boolean) : [];

      const titleEl = document.getElementById('cpKbTitle');
      if (titleEl) {
        titleEl.textContent = titleText || '뇌성마비 학생 한 손가락 입력 글자판';
      }

      const preview = document.getElementById('cpKbPreviewInput');
      if (preview) {
        preview.value = this.activeTargetInput ? this.activeTargetInput.value || '' : '';
      }

      this.currentKbTab = this.activeContextChips.length > 0 ? 'chips' : this.currentKbTab;
      this.renderKeyboardKeys();
      this.kbOverlayEl.classList.add('open');
    },

    closeKeyboard(applyValue) {
      if (applyValue) {
        this.syncPreviewToTarget();
      }
      if (this.kbOverlayEl) {
        this.kbOverlayEl.classList.remove('open');
      }
    },

    syncPreviewToTarget() {
      const preview = document.getElementById('cpKbPreviewInput');
      if (!this.activeTargetInput || !preview) return;
      this.activeTargetInput.value = preview.value;
      this.activeTargetInput.dispatchEvent(new Event('input', { bubbles: true }));
      this.activeTargetInput.dispatchEvent(new Event('change', { bubbles: true }));
    },

    renderKeyboardKeys() {
      const body = document.getElementById('cpKbBody');
      if (!body) return;

      this.kbOverlayEl.querySelectorAll('[data-kb-tab]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-kb-tab') === this.currentKbTab);
      });

      body.innerHTML = '';

      const handleKeyPress = (val, mode) => {
        if (!this.isTouchAllowed('kb-press', 260)) return;
        const preview = document.getElementById('cpKbPreviewInput');
        if (!preview) return;

        if (mode === 'chip') {
          const cur = preview.value.trim();
          preview.value = cur ? `${cur} ${val}` : val;
          this.speak(val);
        } else if (mode === 'jamo') {
          preview.value = appendJamo(preview.value, val);
        } else {
          preview.value = preview.value + val;
          this.speak(val);
        }
        this.syncPreviewToTarget();
      };

      const makeChipInnerHtml = (word) => {
        const dict = global.WORD_VISUAL_MAP || {};
        const entry = dict[word];
        const safeWord = global.ClothingStorage ? global.ClothingStorage.escapeHtml(word) : word;
        if (entry && entry.color) {
          return `<span class="cp-chip-thumb"><span class="cp-chip-swatch" style="background:${entry.color};"></span></span><span>${safeWord}</span>`;
        }
        if (entry && entry.image) {
          return `<span class="cp-chip-thumb"><img src="${entry.image}" alt="" onerror="this.style.display='none';this.parentElement.textContent='${entry.icon || '🖼️'}'" /></span><span>${safeWord}</span>`;
        }
        return `<span class="cp-chip-thumb" aria-hidden="true">${(entry && entry.icon) || '💬'}</span><span>${safeWord}</span>`;
      };

      const makeGrid = (items, gridClass, keyClass, mode) => {
        const grid = document.createElement('div');
        grid.className = `cp-key-grid ${gridClass}`;
        items.forEach((item) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `cp-key ${keyClass}`;
          if (mode === 'chip') {
            btn.innerHTML = makeChipInnerHtml(item);
          } else {
            btn.textContent = item;
          }
          btn.addEventListener('click', () => handleKeyPress(item, mode));
          grid.appendChild(btn);
        });
        return grid;
      };

      if (this.currentKbTab === 'chips') {
        if (this.activeContextChips.length > 0) {
          const lbl1 = document.createElement('div');
          lbl1.className = 'cp-key-section-label';
          lbl1.textContent = '✨ 이 문제 추천 단어 (한 번 누르면 바로 입력)';
          body.appendChild(lbl1);
          body.appendChild(makeGrid(this.activeContextChips, 'chip-grid', 'key-chip', 'chip'));
        }
        const lbl2 = document.createElement('div');
        lbl2.className = 'cp-key-section-label';
        lbl2.textContent = '👕 의생활·정리 자주 쓰는 단어';
        body.appendChild(lbl2);
        const merged = DEFAULT_QUICK_WORDS.filter((w) => !this.activeContextChips.includes(w));
        body.appendChild(makeGrid(merged, 'chip-grid', 'key-chip', 'chip'));
      } else if (this.currentKbTab === 'jamo') {
        const lblC = document.createElement('div');
        lblC.className = 'cp-key-section-label';
        lblC.textContent = '자음 (파란색) — 자음과 모음을 차례로 누르면 글자가 합쳐져요';
        body.appendChild(lblC);
        body.appendChild(makeGrid(BASIC_CONSONANTS.concat(DOUBLE_CONSONANTS), 'jamo-grid', 'key-consonant', 'jamo'));

        const lblV = document.createElement('div');
        lblV.className = 'cp-key-section-label';
        lblV.textContent = '모음 (초록색)';
        body.appendChild(lblV);
        body.appendChild(makeGrid(BASIC_VOWELS, 'jamo-grid', 'key-vowel', 'jamo'));
      } else if (this.currentKbTab === 'ganada') {
        const lblG = document.createElement('div');
        lblG.className = 'cp-key-section-label';
        lblG.textContent = '가나다 완성 글자 (한 손가락 1터치 입력)';
        body.appendChild(lblG);
        body.appendChild(makeGrid(GANADA_SYLLABLES, 'syllable-grid', 'key-consonant', 'direct'));
      } else {
        const lblN = document.createElement('div');
        lblN.className = 'cp-key-section-label';
        lblN.textContent = '숫자와 기호';
        body.appendChild(lblN);
        body.appendChild(makeGrid(NUMBER_SYMBOLS, 'syllable-grid', '', 'direct'));
      }
    },

    showToast(msg) {
      let toast = document.getElementById('appToastBanner');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'appToastBanner';
        toast.className = 'toast-banner';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        document.body.appendChild(toast);
      }
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        toast.classList.remove('show');
      }, 2400);
    }
  };

  global.A11yManager = A11yManager;
})(window);
