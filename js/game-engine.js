/* ==========================================================================
   js/game-engine.js
   6개 학습 영역 게임 진행, 단계별 힌트 순차/선택 표시, 탭·드래그 양방향 조작,
   한 손가락 글자판 연동, 시각·음성 칭찬 피드백, 날짜별 기록 누적 저장
   ========================================================================== */

(function (global) {
  'use strict';

  const Storage = global.ClothingStorage;
  const A11y = global.A11yManager;

  const LAST_DRAWN_KEY = 'clothing_edu_last_drawn_v1';

  const GameEngine = {
    gameData: null,
    sessionQuestionsByDomain: {},
    activeDomainId: null,
    activeQuestionIdx: 0,
    completedQuestionIds: new Set(),

    // Current question runtime state
    qState: {
      usedHint: false,
      hintOpen: false,
      currentHintIdx: 0,
      hintStepReached: 0,
      wrongCount: 0,
      solved: false,
      // For sequence activity (dual tap + drag)
      shuffledItems: [],
      placedSlots: [],
      tapSelectedItemId: null,
      // For interactive touch simulation
      simStep: 0,
      simDemoRunning: false
    },
    _simDemoTimer: null,

    init() {
      this.gameData = Storage.loadGameData();
      this.drawFreshQuestionsForAllDomains();
      A11y.init();
      this.initStudentBar();
      this.bindGlobalEvents();
      this.refreshTodayStats();
      this.renderHomeGrid();
    },

    shuffleArray(list) {
      const arr = list.slice();
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },

    loadLastDrawnMap() {
      try {
        const raw = global.localStorage.getItem(LAST_DRAWN_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch (_) {
        return {};
      }
    },

    saveLastDrawnMap(map) {
      try {
        global.localStorage.setItem(LAST_DRAWN_KEY, JSON.stringify(map));
      } catch (_) {}
    },

    /**
     * 새로고침/재도전 시 이전 문제와 겹치지 않도록 미출제 문항을 우선 랜덤 추첨
     */
    drawQuestionsForDomain(domain, lastMap) {
      const pool = Array.isArray(domain.questions) ? domain.questions : [];
      if (pool.length === 0) return [];

      const count = Math.min(pool.length, Number(domain.sessionCount) || Number(this.gameData.questionsPerSession) || 3);
      const prevIds = Array.isArray(lastMap[domain.id]) ? lastMap[domain.id] : [];
      const prevSet = new Set(prevIds);

      // 5영역처럼 실습 모듈(수건 개기·양말 접기)이 있는 경우 실제 수업 실습을 위해 우선 포함하되 순서와 나머지 문제는 매회 랜덤 변경
      const prioritySims = pool.filter((q) => q.type === 'interactive' && (q.simId === 'towel-fold' || q.simId === 'sock-fold'));
      const priorityIds = new Set(prioritySims.map((q) => q.id));
      const restPool = pool.filter((q) => !priorityIds.has(q.id));

      const unseen = this.shuffleArray(restPool.filter((q) => !prevSet.has(q.id)));
      const seen = this.shuffleArray(restPool.filter((q) => prevSet.has(q.id)));

      let picked = prioritySims.slice(0, count);
      const needMore = count - picked.length;
      if (needMore > 0) {
        const extraUnseen = unseen.slice(0, needMore);
        picked = picked.concat(extraUnseen);
        if (picked.length < count) {
          picked = picked.concat(seen.slice(0, count - picked.length));
        }
      }

      picked = this.shuffleArray(picked);
      // 첫 문항이 직전 세션의 첫 문항과 같지 않도록 보정
      if (picked.length > 1 && prevIds.length > 0 && picked[0].id === prevIds[0]) {
        [picked[0], picked[1]] = [picked[1], picked[0]];
      }

      lastMap[domain.id] = picked.map((q) => q.id);
      return picked;
    },

    drawFreshQuestionsForAllDomains() {
      const lastMap = this.loadLastDrawnMap();
      this.sessionQuestionsByDomain = {};
      (this.gameData.domains || []).forEach((domain) => {
        this.sessionQuestionsByDomain[domain.id] = this.drawQuestionsForDomain(domain, lastMap);
      });
      this.saveLastDrawnMap(lastMap);
    },

    getSessionQuestions(domain) {
      if (!domain) return [];
      const drawn = this.sessionQuestionsByDomain[domain.id];
      if (Array.isArray(drawn) && drawn.length > 0) {
        return drawn;
      }
      return Array.isArray(domain.questions) ? domain.questions : [];
    },

    initStudentBar() {
      const nameInput = document.getElementById('studentNameInput');
      if (nameInput) {
        nameInput.value = Storage.loadStudentName();
        nameInput.addEventListener('input', () => {
          Storage.saveStudentName(nameInput.value);
        });
      }

      const btnNameKb = document.getElementById('btnNameKeyboard');
      if (btnNameKb && nameInput) {
        btnNameKb.addEventListener('click', () => {
          A11y.openKeyboard(nameInput, ['민수', '지민', '서연', '준호', '하은'], '학생 이름 입력 (한 손가락 글자판)');
        });
      }

      const todayBadge = document.getElementById('todayDateBadge');
      if (todayBadge) {
        todayBadge.textContent = Storage.getTodayDateStr();
      }
    },

    bindGlobalEvents() {
      const btnBackHome = document.getElementById('btnBackHome');
      if (btnBackHome) {
        btnBackHome.addEventListener('click', () => {
          if (!A11y.isTouchAllowed('nav-home', 250)) return;
          this.showHome();
        });
      }

      const btnShuffleAll = document.getElementById('btnShuffleAllQuestions');
      if (btnShuffleAll) {
        btnShuffleAll.addEventListener('click', () => {
          if (!A11y.isTouchAllowed('shuffle-all', 300)) return;
          this.drawFreshQuestionsForAllDomains();
          this.renderHomeGrid();
          A11y.showToast('🎲 6개 영역에 새로운 문제를 랜덤으로 뽑았어요!');
          A11y.speak('새로운 문제를 뽑았습니다.');
        });
      }

      // Student Daily Records Modal
      const openModalBtn = document.getElementById('btnOpenStudentRecords');
      const closeModalBtn = document.getElementById('btnCloseStudentRecords');
      const closeModalBottom = document.getElementById('btnCloseStudentRecordsBottom');
      const dateInput = document.getElementById('studentRecordDateInput');
      const todayBtn = document.getElementById('btnStudentRecordToday');

      if (openModalBtn) {
        openModalBtn.addEventListener('click', () => this.openStudentRecordsModal());
      }
      if (closeModalBtn) {
        closeModalBtn.addEventListener('click', () => this.closeStudentRecordsModal());
      }
      if (closeModalBottom) {
        closeModalBottom.addEventListener('click', () => this.closeStudentRecordsModal());
      }
      if (dateInput) {
        dateInput.addEventListener('change', () => this.renderStudentRecordsForDate(dateInput.value));
      }
      if (todayBtn && dateInput) {
        todayBtn.addEventListener('click', () => {
          const today = Storage.getTodayDateStr();
          dateInput.value = today;
          this.renderStudentRecordsForDate(today);
        });
      }

      const hintBackdrop = document.getElementById('hintModalBackdrop');
      if (hintBackdrop) {
        hintBackdrop.addEventListener('click', (e) => {
          if (e.target === hintBackdrop) {
            A11y.stopSpeaking();
            this.qState.hintOpen = false;
            this.renderHintPanel();
          }
        });
      }

      // Sync automatically when teacher saves changes in another tab
      global.addEventListener('storage', (e) => {
        if (e.key === Storage.KEYS.CUSTOM_DATA) {
          this.gameData = Storage.loadGameData();
          this.drawFreshQuestionsForAllDomains();
          A11y.showToast('선생님이 수정한 학습 내용이 반영되었어요!');
          if (!this.activeDomainId) {
            this.renderHomeGrid();
          } else {
            this.loadQuestion(0);
          }
        } else if (e.key === Storage.KEYS.RECORDS) {
          this.refreshTodayStats();
        }
      });
    },

    getStudentName() {
      const input = document.getElementById('studentNameInput');
      const name = input ? input.value.trim() : Storage.loadStudentName();
      return name || '학생';
    },

    refreshTodayStats() {
      const today = Storage.getTodayDateStr();
      const records = Storage.getRecordsByDate(today);
      const solvedCount = records.length;
      const starCount = records.filter((r) => r.isCorrect === true).length;

      // Sync completedQuestionIds from today's correct answers
      records.forEach((r) => {
        if (r.isCorrect === true && r.questionId) {
          this.completedQuestionIds.add(r.questionId);
        }
      });

      const solvedEl = document.getElementById('todaySolvedCount');
      const starEl = document.getElementById('todayStarCount');
      const summaryEl = document.getElementById('homeTodaySummary');
      if (solvedEl) solvedEl.textContent = String(solvedCount);
      if (starEl) starEl.textContent = String(starCount);
      if (summaryEl) {
        summaryEl.textContent = `📆 ${today} · 오늘 ${solvedCount}회 연습 · 별 ${starCount}개`;
      }
    },

    hideOverlays() {
      const fb = document.getElementById('feedbackOverlay');
      if (fb) {
        fb.classList.remove('show', 'success', 'retry');
        fb.innerHTML = '';
      }
      const hintBackdrop = document.getElementById('hintModalBackdrop');
      if (hintBackdrop) {
        hintBackdrop.classList.remove('open');
      }
    },

    /* ==================== 홈: 6개 학습 영역 카드 (3×2 1화면 완성) ==================== */
    showHome() {
      this.stopSimDemo();
      A11y.stopSpeaking();
      this.hideOverlays();
      this.activeDomainId = null;
      A11y.closeKeyboard(false);

      document.getElementById('homeSection').style.display = 'flex';
      document.getElementById('activitySection').classList.remove('active');
      const backBtn = document.getElementById('btnBackHome');
      const brandGrp = document.getElementById('homeBrandGroup');
      const activeTitle = document.getElementById('activeDomainTitle');
      const dots = document.getElementById('questionDots');
      if (backBtn) backBtn.style.display = 'none';
      if (brandGrp) brandGrp.style.display = 'flex';
      if (activeTitle) activeTitle.style.display = 'none';
      if (dots) dots.style.display = 'none';

      const completeWrap = document.getElementById('domainCompleteWrap');
      if (completeWrap) {
        completeWrap.style.display = 'none';
        completeWrap.innerHTML = '';
      }
      this.refreshTodayStats();
      this.renderHomeGrid();
    },

    renderHomeGrid() {
      const grid = document.getElementById('domainGrid');
      const titleEl = document.getElementById('appMainTitle');
      if (titleEl && this.gameData.appTitle) {
        titleEl.textContent = this.gameData.appTitle;
      }
      if (!grid) return;

      grid.innerHTML = '';

      this.gameData.domains.forEach((domain, idx) => {
        const sessionQs = this.getSessionQuestions(domain);
        const totalQ = sessionQs.length;
        const doneQ = sessionQs.filter((q) => this.completedQuestionIds.has(q.id)).length;
        const pct = totalQ > 0 ? Math.round((doneQ / totalQ) * 100) : 0;

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'domain-card';
        card.style.setProperty('--domain-color', domain.color || '#2563eb');
        card.innerHTML =
          `<div class="domain-card-top">` +
          `  <span class="domain-num">${idx + 1}영역</span>` +
          `  <span class="badge ${doneQ === totalQ && totalQ > 0 ? 'badge-green' : 'badge-blue'}">` +
          `    ${doneQ === totalQ && totalQ > 0 ? '⭐ 완료!' : `${doneQ}/${totalQ} 문항`}` +
          `  </span>` +
          `</div>` +
          Storage.renderSafeImage(domain.thumbnail, domain.title, 'domain-thumb') +
          `<h3>${Storage.escapeHtml(domain.title)}</h3>` +
          `<p>${Storage.escapeHtml(domain.description || '')}</p>` +
          `<div class="domain-progress-wrap">` +
          `  <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>` +
          `  <span class="domain-start-pill">시작 ▶</span>` +
          `</div>`;

        card.addEventListener('click', () => {
          if (!A11y.isTouchAllowed('open-domain', 300)) return;
          this.startDomain(domain.id);
        });

        grid.appendChild(card);
      });
    },

    /* ==================== 학습 영역 진입 및 문항 렌더링 ==================== */
    getActiveDomain() {
      return this.gameData.domains.find((d) => d.id === this.activeDomainId) || null;
    },

    startDomain(domainId) {
      const domain = this.gameData.domains.find((d) => d.id === domainId);
      if (!domain || !domain.questions || domain.questions.length === 0) {
        A11y.showToast('이 영역에 등록된 문항이 아직 없어요. 교사용 화면에서 문항을 추가해 주세요.');
        return;
      }

      this.activeDomainId = domainId;
      this.activeQuestionIdx = 0;

      document.getElementById('homeSection').style.display = 'none';
      document.getElementById('activitySection').classList.add('active');
      document.getElementById('questionBoard').style.display = 'flex';

      const backBtn = document.getElementById('btnBackHome');
      const brandGrp = document.getElementById('homeBrandGroup');
      const activeTitle = document.getElementById('activeDomainTitle');
      const dots = document.getElementById('questionDots');
      if (backBtn) backBtn.style.display = 'inline-flex';
      if (brandGrp) brandGrp.style.display = 'none';
      if (activeTitle) activeTitle.style.display = 'flex';
      if (dots) dots.style.display = 'flex';

      const completeWrap = document.getElementById('domainCompleteWrap');
      if (completeWrap) {
        completeWrap.style.display = 'none';
        completeWrap.innerHTML = '';
      }

      this.loadQuestion(0);
    },

    loadQuestion(qIdx) {
      const domain = this.getActiveDomain();
      if (!domain) return;
      const sessionQs = this.getSessionQuestions(domain);
      if (qIdx >= sessionQs.length) {
        this.showDomainComplete();
        return;
      }

      this.stopSimDemo();
      this.hideOverlays();
      this.activeQuestionIdx = qIdx;
      const q = sessionQs[qIdx];

      this.qState = {
        usedHint: false,
        hintOpen: false,
        currentHintIdx: 0,
        hintStepReached: 0,
        wrongCount: 0,
        solved: false,
        shuffledItems: [],
        placedSlots: [],
        tapSelectedItemId: null,
        simStep: 0,
        simDemoRunning: false
      };

      if (q.type === 'sequence' && Array.isArray(q.options)) {
        this.qState.placedSlots = new Array(q.options.length).fill(null);
        this.qState.shuffledItems = this.shuffleSequenceItems(q.options);
      }

      A11y.closeKeyboard(false);
      this.renderActivityTopbar();
      this.renderActiveQuestion();
      A11y.speak(q.title);
    },

    shuffleSequenceItems(options) {
      const arr = options.map((opt, idx) => ({ ...opt, _correctIndex: idx }));
      if (arr.length <= 1) return arr;
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      // Avoid already-sorted order on initial shuffle
      const alreadySorted = arr.every((item, idx) => item._correctIndex === idx);
      if (alreadySorted) {
        [arr[0], arr[arr.length - 1]] = [arr[arr.length - 1], arr[0]];
      }
      return arr;
    },

    renderActivityTopbar() {
      const domain = this.getActiveDomain();
      if (!domain) return;

      const titleEl = document.getElementById('activeDomainTitle');
      if (titleEl) {
        titleEl.innerHTML =
          `<span class="domain-num" style="background:${Storage.escapeHtml(domain.color || '#2563eb')}">${domain.order || ''}영역</span>` +
          `<span>${Storage.escapeHtml(domain.title)}</span>`;
      }

      const dotsEl = document.getElementById('questionDots');
      if (dotsEl) {
        const sessionQs = this.getSessionQuestions(domain);
        dotsEl.innerHTML = '';
        sessionQs.forEach((q, idx) => {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'q-dot';
          if (idx === this.activeQuestionIdx) dot.classList.add('current');
          else if (this.completedQuestionIds.has(q.id)) dot.classList.add('completed');
          dot.textContent = String(idx + 1);
          dot.title = `${idx + 1}번 문항으로 이동`;
          dot.addEventListener('click', () => {
            if (!A11y.isTouchAllowed('jump-q', 250)) return;
            document.getElementById('questionBoard').style.display = 'flex';
            document.getElementById('domainCompleteWrap').style.display = 'none';
            this.loadQuestion(idx);
          });
          dotsEl.appendChild(dot);
        });
      }
    },

    renderWordVisualHtml(word, thumbClass, swatchClass) {
      const dict = global.WORD_VISUAL_MAP || {};
      const entry = dict[word];
      if (entry && entry.color) {
        return `<span class="${thumbClass}" aria-hidden="true"><span class="${swatchClass}" style="background:${entry.color};"></span></span>`;
      }
      if (entry && entry.image) {
        const safeImg = Storage.escapeHtml(entry.image);
        const fallbackIcon = (entry && entry.icon) || '🖼️';
        return `<span class="${thumbClass}" aria-hidden="true"><img src="${safeImg}" alt="" onerror="this.style.display='none';this.parentElement.textContent='${fallbackIcon}'" /></span>`;
      }
      return `<span class="${thumbClass}" aria-hidden="true">${(entry && entry.icon) || '💬'}</span>`;
    },

    getQuestionVisualBadgeHtml(domain, q) {
      const title = String((q && q.title) || '');
      const rules = [
        [/겨울|눈이|차가운|추운/, '❄️'],
        [/여름|무더운|쨍쨍/, '☀️'],
        [/봄·가을|선선|환절기/, '🌸'],
        [/체육|운동장|달리기/, '⚽'],
        [/등교|교실|교복/, '🏫'],
        [/신발끈|리본/, '🎀'],
        [/신발|뒤축|왼발|오른발/, '👟'],
        [/세탁기|빨래|세제|주머니/, '🧺'],
        [/얼룩/, '💧'],
        [/수건/, '🧻'],
        [/양말/, '🧦'],
        [/옷걸이|외투/, '🧥'],
        [/서랍|개고|개어|개는|정리/, '🗄️'],
        [/단추/, '🟡'],
        [/지퍼/, '🤐'],
        [/색깔|파란|초록/, '🎨'],
        [/겉면|안쪽|상표|뒤집/, '🏷️']
      ];
      for (let i = 0; i < rules.length; i++) {
        if (rules[i][0].test(title)) {
          return `<div class="question-visual-badge" aria-hidden="true">${rules[i][1]}</div>`;
        }
      }
      const thumb = domain && domain.thumbnail ? Storage.escapeHtml(domain.thumbnail) : '';
      if (thumb) {
        return `<div class="question-visual-badge" aria-hidden="true"><img src="${thumb}" alt="" /></div>`;
      }
      return '<div class="question-visual-badge" aria-hidden="true">👕</div>';
    },

    renderActiveQuestion() {
      const domain = this.getActiveDomain();
      if (!domain) return;
      const q = this.getSessionQuestions(domain)[this.activeQuestionIdx];
      const board = document.getElementById('questionBoard');
      if (!q || !board) return;

      const hasHints = Array.isArray(q.hints) && q.hints.length > 0;
      const hasHero = Boolean(q.image && q.image.trim());
      const badgeHtml = this.getQuestionVisualBadgeHtml(domain, q);

      const heroHtml = hasHero
        ? `<div class="question-hero-panel">${Storage.renderSafeImage(q.image, q.title, 'question-hero-img')}</div>`
        : '';

      board.innerHTML =
        `<div class="question-header">` +
        `  <div class="question-prompt-box">` +
        badgeHtml +
        `    <div class="question-prompt-texts">` +
        `      <h2 class="question-title">${Storage.escapeHtml(q.title)}</h2>` +
        (q.guide ? `<p class="question-guide">${Storage.escapeHtml(q.guide)}</p>` : '') +
        `    </div>` +
        `  </div>` +
        `  <div class="question-tools">` +
        `    <button type="button" id="btnReadQuestion" class="btn btn-soft">🔊 문제 듣기</button>` +
        (hasHints
          ? `<button type="button" id="btnToggleHints" class="btn btn-warning">💡 힌트 보기 (${q.hints.length}단계)</button>`
          : '') +
        `  </div>` +
        `</div>` +
        `<div class="question-body-fit ${hasHero ? 'with-hero-split' : ''}">` +
        heroHtml +
        `  <div id="activityInteractiveArea" class="activity-interactive-area"></div>` +
        `</div>`;

      // Bind read & hint toggle
      const readBtn = document.getElementById('btnReadQuestion');
      if (readBtn) {
        readBtn.addEventListener('click', () => {
          A11y.speak(`${q.title} ${q.guide || ''}`);
        });
      }

      const hintBtn = document.getElementById('btnToggleHints');
      if (hintBtn) {
        hintBtn.addEventListener('click', () => {
          if (!A11y.isTouchAllowed('toggle-hint', 250)) return;
          if (!this.qState.hintOpen) {
            this.openHintStep(this.qState.currentHintIdx);
          } else {
            // If already open and more steps exist, advance to next step or close if at end
            if (this.qState.currentHintIdx < q.hints.length - 1) {
              this.openHintStep(this.qState.currentHintIdx + 1);
            } else {
              this.qState.hintOpen = false;
              this.renderHintPanel();
            }
          }
        });
      }

      // Render activity body by type
      if (q.type === 'choice') {
        this.renderChoiceActivity(q);
      } else if (q.type === 'sequence') {
        this.renderSequenceActivity(q);
      } else if (q.type === 'input') {
        this.renderInputActivity(q);
      } else if (q.type === 'interactive') {
        this.renderInteractiveActivity(q);
      }

      this.renderHintPanel();
    },

    /* ==================== 유형 1: 대형 카드 선택 (Choice) ==================== */
    renderChoiceActivity(q) {
      const container = document.getElementById('activityInteractiveArea');
      if (!container) return;

      const grid = document.createElement('div');
      grid.className = 'choice-grid';

      const shuffledOptions = this.shuffleArray(q.options || []);
      shuffledOptions.forEach((opt) => {
        const card = document.createElement('div');
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.className = 'choice-card';
        card.innerHTML =
          `<button type="button" class="card-speak-btn" title="이 보기 읽어주기" aria-label="${Storage.escapeHtml(opt.text)} 읽어주기">🔊</button>` +
          Storage.renderSafeImage(opt.image || 'assets/images/ui/fallback-card.svg', opt.text, 'choice-img-box') +
          `<div class="choice-label">${Storage.escapeHtml(opt.text)}</div>`;

        const speakBtn = card.querySelector('.card-speak-btn');
        if (speakBtn) {
          speakBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            A11y.speak(opt.text);
          });
        }

        const selectChoice = () => {
          if (!A11y.isTouchAllowed('choice-click', 350)) return;
          grid.querySelectorAll('.choice-card').forEach((c) => c.classList.remove('selected', 'correct', 'wrong'));
          card.classList.add('selected');

          if (opt.isCorrect) {
            card.classList.add('correct');
            this.handleAnswerResult(q, true, opt.text);
          } else {
            card.classList.add('wrong');
            this.handleAnswerResult(q, false, opt.text);
          }
        };

        card.addEventListener('click', selectChoice);
        card.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            selectChoice();
          }
        });

        grid.appendChild(card);
      });

      container.innerHTML = '';
      container.appendChild(grid);
    },

    /* ==================== 유형 2: 직관형 순서 맞추기 (1터치 자동 번호 배치 + 드래그 병행) ==================== */
    renderSequenceActivity(q) {
      const container = document.getElementById('activityInteractiveArea');
      if (!container) return;

      const options = q.options || [];
      const placed = this.qState.placedSlots;
      const allFilled = placed.length === options.length && placed.every(Boolean);
      const firstEmptyIdx = placed.findIndex((s) => !s);

      container.innerHTML =
        `<div class="seq-layout">` +
        `  <div id="seqSlots" class="sequence-slots" aria-label="선택한 순서 표시"></div>` +
        `  <div id="seqBank" class="seq-bank" aria-label="순서대로 누를 큰 그림 카드"></div>` +
        `  <div class="seq-actions">` +
        `    <button type="button" id="btnResetSeq" class="btn btn-secondary">🔄 다시 고르기</button>` +
        `    <button type="button" id="btnCheckSeq" class="btn ${allFilled ? 'btn-success btn-ready-pulse' : 'btn-primary'}">✅ 순서 확인하기</button>` +
        `  </div>` +
        `</div>`;

      const slotsEl = document.getElementById('seqSlots');
      const bankEl = document.getElementById('seqBank');

      // 1) 상단 컴팩트 순서 바 (1 -> 2 -> 3)
      for (let i = 0; i < options.length; i++) {
        if (i > 0) {
          const arrow = document.createElement('div');
          arrow.className = 'seq-slot-arrow';
          arrow.setAttribute('aria-hidden', 'true');
          arrow.textContent = '➔';
          slotsEl.appendChild(arrow);
        }

        const slotItem = placed[i];
        const slot = document.createElement('div');
        slot.className = 'seq-slot';
        slot.setAttribute('role', 'button');
        slot.setAttribute('tabindex', '0');
        slot.setAttribute('aria-label', `${i + 1}번째 순서 칸`);

        if (slotItem) {
          slot.classList.add('filled');
          slot.innerHTML =
            `<span class="seq-slot-badge">${i + 1}</span>` +
            Storage.renderSafeImage(slotItem.image || 'assets/images/ui/fallback-card.svg', slotItem.text, 'seq-slot-thumb') +
            `<div class="seq-slot-text">${Storage.escapeHtml(slotItem.text)}</div>` +
            `<span class="seq-slot-remove" title="빼내기">✕</span>`;
        } else {
          if (i === firstEmptyIdx) {
            slot.classList.add('next-target');
          }
          slot.innerHTML =
            `<span class="seq-slot-badge">${i + 1}</span>` +
            `<div class="seq-slot-placeholder">${i === firstEmptyIdx ? `${i + 1}번째 그림을 아래에서 누르세요` : `${i + 1}번째`}</div>`;
        }

        // 채워진 슬롯을 누르면 바로 취소(빼내기)
        const handleSlotClick = () => {
          if (!A11y.isTouchAllowed('seq-slot', 220)) return;
          if (this.qState.placedSlots[i]) {
            this.qState.placedSlots[i] = null;
            this.renderSequenceActivity(q);
          }
        };

        slot.addEventListener('click', handleSlotClick);
        slot.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            handleSlotClick();
          }
        });

        // 드래그 앤 드롭도 함께 지원
        slot.addEventListener('dragover', (ev) => {
          ev.preventDefault();
          slot.classList.add('drop-ready');
        });
        slot.addEventListener('dragleave', () => {
          slot.classList.remove('drop-ready');
        });
        slot.addEventListener('drop', (ev) => {
          ev.preventDefault();
          slot.classList.remove('drop-ready');
          const draggedId = ev.dataTransfer.getData('text/plain');
          const found = this.qState.shuffledItems.find((it) => it.id === draggedId);
          if (found) {
            this.qState.placedSlots = this.qState.placedSlots.map((p) => (p && p.id === found.id ? null : p));
            this.qState.placedSlots[i] = found;
            this.renderSequenceActivity(q);
          }
        });

        slotsEl.appendChild(slot);
      }

      // 2) 중앙 대형 그림 카드 (한 번 누르면 자동으로 1 -> 2 -> 3 번호가 붙어 직관적!)
      this.qState.shuffledItems.forEach((item) => {
        const placedIdx = placed.findIndex((p) => p && p.id === item.id);
        const isPlaced = placedIdx >= 0;

        const card = document.createElement('div');
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.className = `seq-item ${isPlaced ? 'placed' : ''}`;
        card.draggable = true;

        card.innerHTML =
          (isPlaced ? `<span class="seq-order-badge">${placedIdx + 1}번째</span>` : '') +
          `<button type="button" class="card-speak-btn" title="이 그림 읽어주기" aria-label="${Storage.escapeHtml(item.text)} 읽어주기">🔊</button>` +
          Storage.renderSafeImage(item.image || 'assets/images/ui/fallback-card.svg', item.text, 'seq-item-img') +
          `<div class="seq-item-text">${Storage.escapeHtml(item.text)}</div>`;

        const speakBtn = card.querySelector('.card-speak-btn');
        if (speakBtn) {
          speakBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            A11y.speak(item.text);
          });
        }

        const handleCardActivate = () => {
          if (!A11y.isTouchAllowed('seq-item', 220)) return;
          if (isPlaced) {
            // 이미 번호가 붙은 카드를 다시 누르면 취소!
            this.qState.placedSlots[placedIdx] = null;
            this.renderSequenceActivity(q);
          } else {
            // 빈 첫 번째 칸에 자동으로 쏙! (1터치 직관 조작)
            const emptyIdx = this.qState.placedSlots.findIndex((s) => !s);
            if (emptyIdx >= 0) {
              this.qState.placedSlots[emptyIdx] = item;
              this.playSimSound('click');
              A11y.speak(`${emptyIdx + 1}번째, ${item.text}`);
              this.renderSequenceActivity(q);
            }
          }
        };

        card.addEventListener('click', handleCardActivate);
        card.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            handleCardActivate();
          }
        });

        card.addEventListener('dragstart', (ev) => {
          ev.dataTransfer.setData('text/plain', item.id);
        });

        bankEl.appendChild(card);
      });

      // Reset & Check buttons
      document.getElementById('btnResetSeq').addEventListener('click', () => {
        if (!A11y.isTouchAllowed('seq-reset', 250)) return;
        this.qState.placedSlots = new Array(options.length).fill(null);
        this.qState.tapSelectedItemId = null;
        this.renderSequenceActivity(q);
      });

      document.getElementById('btnCheckSeq').addEventListener('click', () => {
        if (!A11y.isTouchAllowed('seq-check', 350)) return;
        if (this.qState.placedSlots.some((s) => !s)) {
          A11y.showToast('순서대로 그림을 모두 눌러 번호를 채운 뒤 확인해 보세요!');
          A11y.speak('순서대로 그림을 모두 눌러 주세요.');
          return;
        }

        const isCorrect = this.qState.placedSlots.every((item, idx) => item.id === options[idx].id);
        const slotNodes = slotsEl.querySelectorAll('.seq-slot');
        this.qState.placedSlots.forEach((item, idx) => {
          if (slotNodes[idx]) {
            slotNodes[idx].classList.add(item.id === options[idx].id ? 'slot-correct' : 'slot-wrong');
          }
        });

        const answerSummary = this.qState.placedSlots.map((it, idx) => `${idx + 1})${it.text}`).join(' → ');
        this.handleAnswerResult(q, isCorrect, answerSummary);
      });
    },

    /* ==================== 유형 3: 한 손가락 글자판 입력 (Input) ==================== */
    renderInputActivity(q) {
      const container = document.getElementById('activityInteractiveArea');
      if (!container) return;

      const chips = Array.isArray(q.quickChips) ? q.quickChips : [];
      const placeholder = q.placeholder || '한 손가락 글자판으로 입력해 보세요';

      container.innerHTML =
        `<div class="input-activity-box">` +
        `  <div class="input-row">` +
        `    <input type="text" id="studentAnswerInput" class="student-answer-input" placeholder="${Storage.escapeHtml(placeholder)}" aria-label="정답 입력 칸" />` +
        `    <button type="button" id="btnOpenInputKeyboard" class="btn btn-soft btn-lg">⌨️ 한 손가락 글자판</button>` +
        `  </div>` +
        (chips.length > 0
          ? `<div><div style="font-weight:700; font-size:0.92rem; color:#475569; margin-bottom:8px;">⭐ 빠른 단어 버튼 (한 번 누르면 바로 입력돼요):</div><div id="quickChipBar" class="quick-chip-bar"></div></div>`
          : '') +
        `  <div style="display:flex; justify-content:center; margin-top:6px;">` +
        `    <button type="button" id="btnSubmitInputAnswer" class="btn btn-primary btn-lg">✅ 정답 확인하기</button>` +
        `  </div>` +
        `</div>`;

      const inputEl = document.getElementById('studentAnswerInput');
      const kbBtn = document.getElementById('btnOpenInputKeyboard');
      const submitBtn = document.getElementById('btnSubmitInputAnswer');

      if (kbBtn && inputEl) {
        kbBtn.addEventListener('click', () => {
          A11y.openKeyboard(inputEl, chips, '한 손가락 글자판 — 정답 입력');
        });
      }

      const chipBar = document.getElementById('quickChipBar');
      if (chipBar && inputEl) {
        chips.forEach((word) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'quick-word-chip';
          btn.innerHTML =
            this.renderWordVisualHtml(word, 'aac-chip-visual', 'aac-color-swatch') +
            `<span>${Storage.escapeHtml(word)}</span>`;
          btn.addEventListener('click', () => {
            if (!A11y.isTouchAllowed('quick-chip', 250)) return;
            inputEl.value = word;
            A11y.speak(word);
          });
          chipBar.appendChild(btn);
        });
      }

      if (submitBtn && inputEl) {
        submitBtn.addEventListener('click', () => {
          if (!A11y.isTouchAllowed('submit-input', 350)) return;
          const userVal = inputEl.value.trim();
          if (!userVal) {
            A11y.showToast('단어를 입력하거나 빠른 단어 버튼을 눌러 보세요!');
            A11y.speak('단어를 입력해 주세요.');
            return;
          }

          const accepted = Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers.filter((a) => String(a).trim()) : [];
          let isCorrect = true;
          if (accepted.length > 0) {
            const normUser = userVal.replace(/\s+/g, '').toLowerCase();
            isCorrect = accepted.some((ans) => {
              const normAns = String(ans).replace(/\s+/g, '').toLowerCase();
              return normUser === normAns || normUser.includes(normAns) || normAns.includes(normUser);
            });
          }

          A11y.closeKeyboard(false);
          this.handleAnswerResult(q, isCorrect, userVal);
        });
      }
    },

    /* ==================== 유형 4: 정교한 연속 애니메이션 직접 터치 체험 (Interactive) ==================== */
    _simRafId: null,
    _simAudioCtx: null,
    _simState: null,

    stopSimDemo() {
      if (this._simDemoTimer) {
        clearTimeout(this._simDemoTimer);
        this._simDemoTimer = null;
      }
      if (this._simRafId) {
        cancelAnimationFrame(this._simRafId);
        this._simRafId = null;
      }
      if (this.qState) {
        this.qState.simDemoRunning = false;
      }
    },

    stopAllAudioAndDemo() {
      const wasDemo = Boolean(this.qState && this.qState.simDemoRunning);
      this.stopSimDemo();
      if (wasDemo) {
        const demoBtn = document.getElementById('btnSimAutoDemo');
        if (demoBtn) demoBtn.textContent = '▶️ 시범';
      }
      if (this._simAudioCtx && this._simAudioCtx.state === 'running') {
        try {
          this._simAudioCtx.suspend();
        } catch (_) {}
      }
    },

    /**
     * Web Audio API 기반 촉각 효과음 (외부 음원 파일 없이 단추·지퍼·옷접기·물거품·찍찍이 소리 생성)
     */
    playSimSound(kind) {
      if (!A11y || !A11y.settings || !A11y.settings.tts) return;
      if (document.hidden) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        if (!this._simAudioCtx) {
          this._simAudioCtx = new AudioCtx();
        }
        const ctx = this._simAudioCtx;
        if (ctx.state === 'suspended') {
          ctx.resume();
        }
        const now = ctx.currentTime;

        const playTone = (freqStart, freqEnd, dur, type, vol, delay) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type || 'sine';
          osc.frequency.setValueAtTime(freqStart, now + (delay || 0));
          if (freqEnd && freqEnd !== freqStart) {
            osc.frequency.exponentialRampToValueAtTime(freqEnd, now + (delay || 0) + dur);
          }
          gain.gain.setValueAtTime(0.001, now + (delay || 0));
          gain.gain.linearRampToValueAtTime(vol || 0.12, now + (delay || 0) + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + (delay || 0) + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + (delay || 0));
          osc.stop(now + (delay || 0) + dur + 0.02);
        };

        if (kind === 'click') {
          playTone(620, 920, 0.09, 'triangle', 0.14, 0);
          playTone(980, 1280, 0.08, 'sine', 0.1, 0.06);
        } else if (kind === 'swoosh') {
          playTone(260, 520, 0.22, 'sine', 0.1, 0);
        } else if (kind === 'zip') {
          for (let i = 0; i < 6; i++) {
            playTone(420 + i * 95, 480 + i * 95, 0.055, 'sawtooth', 0.055, i * 0.055);
          }
        } else if (kind === 'bubble') {
          playTone(340, 680, 0.12, 'sine', 0.11, 0);
          playTone(460, 880, 0.14, 'sine', 0.11, 0.11);
          playTone(580, 1040, 0.15, 'sine', 0.1, 0.22);
        } else if (kind === 'velcro') {
          for (let i = 0; i < 4; i++) {
            playTone(320 + i * 60, 210, 0.06, 'square', 0.045, i * 0.05);
          }
        } else if (kind === 'success') {
          playTone(523.25, 523.25, 0.18, 'triangle', 0.14, 0);
          playTone(659.25, 659.25, 0.18, 'triangle', 0.14, 0.13);
          playTone(783.99, 783.99, 0.22, 'triangle', 0.15, 0.26);
          playTone(1046.5, 1046.5, 0.38, 'sine', 0.16, 0.4);
        }
      } catch (err) {
        // Ignore WebAudio restrictions cleanly
      }
    },

    buildSimHotspot(id, cx, cy, label, arrowSvg, extraClass) {
      const cls = extraClass ? `sim-hotspot ${extraClass}` : 'sim-hotspot';
      const pillW = Math.max(164, label.length * 14 + 34);
      const pillX = Math.max(12, Math.min(680 - pillW - 12, cx - pillW / 2));
      const pillY = cy > 305 ? cy - 86 : cy + 48;
      return (
        `<g id="${id}" class="${cls}" data-sim-action="next" role="button" tabindex="0" aria-label="${Storage.escapeHtml(label)}" style="opacity:0; pointer-events:none;">` +
        `  <circle cx="${cx}" cy="${cy}" r="42" fill="rgba(250,204,21,0.28)" stroke="#ea580c" stroke-width="5" stroke-dasharray="10 6" class="sim-pulse-ring"/>` +
        `  <circle cx="${cx}" cy="${cy}" r="22" fill="#ea580c" stroke="#ffffff" stroke-width="3"/>` +
        `  <text x="${cx}" y="${cy + 7}" font-size="22" text-anchor="middle" fill="#ffffff">👆</text>` +
        (arrowSvg || '') +
        `  <rect x="${pillX}" y="${pillY}" width="${pillW}" height="34" rx="17" fill="#1e3a8a" stroke="#ffffff" stroke-width="2.5"/>` +
        `  <text x="${pillX + pillW / 2}" y="${pillY + 22}" font-size="15" font-weight="bold" fill="#ffffff" text-anchor="middle">${Storage.escapeHtml(label)}</text>` +
        `</g>`
      );
    },

    setHotspotVisible(svgEl, id, visible) {
      const el = svgEl.querySelector(`#${id}`);
      if (!el) return;
      el.style.opacity = visible ? '1' : '0';
      el.style.pointerEvents = visible ? 'auto' : 'none';
    },

    getInteractiveSimSpec(simId) {
      const self = this;

      const specs = {
        /* ==============================================================
           1. 티셔츠 직접 개기 (실제 4단계 연속 접기 애니메이션)
           ============================================================== */
        'tshirt-fold': {
          name: '티셔츠 직접 개기',
          soundPerStep: ['swoosh', 'swoosh', 'swoosh', 'success'],
          steps: [
            { short: '1. 펴기', action: '✋ 구겨진 티셔츠를 눌러 반듯하게 펴기', doneMsg: '쓱쓱! 주름을 펴서 반듯하게 놓았어요!' },
            { short: '2. 왼팔 접기', action: '👉 왼쪽 소매를 눌러 안쪽으로 접기', doneMsg: '왼쪽 소매가 안쪽으로 깔끔하게 접혔어요!' },
            { short: '3. 오른팔 접기', action: '👈 오른쪽 소매를 눌러 안쪽으로 접기', doneMsg: '오른쪽 소매도 접어 네모 기둥이 되었어요!' },
            { short: '4. 반 접기', action: '👆 아래쪽을 눌러 위로 반 접어 완성하기', doneMsg: '완벽해요! 서랍에 넣기 좋게 반듯하게 개었어요!' }
          ],
          buildSvg() {
            return (
              `<svg id="activeSimSvg" class="sim-svg" viewBox="0 0 680 420" xmlns="http://www.w3.org/2000/svg">` +
              `  <defs>` +
              `    <linearGradient id="matBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fefce8"/><stop offset="100%" stop-color="#fef3c7"/></linearGradient>` +
              `    <linearGradient id="teeBodyG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#60a5fa"/><stop offset="50%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#2563eb"/></linearGradient>` +
              `    <linearGradient id="teeFoldDark" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563eb"/><stop offset="100%" stop-color="#1d4ed8"/></linearGradient>` +
              `    <filter id="teeShadow" x="-10%" y="-10%" width="125%" height="125%"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#1e3a8a" flood-opacity="0.22"/></filter>` +
              `  </defs>` +
              `  <!-- Wooden table & stitched folding mat -->` +
              `  <rect width="680" height="420" rx="22" fill="#e2e8f0"/>` +
              `  <rect x="26" y="22" width="628" height="376" rx="20" fill="url(#matBg)" stroke="#d97706" stroke-width="3.5"/>` +
              `  <rect x="40" y="36" width="600" height="348" rx="14" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="10 8" opacity="0.55"/>` +
              `  <!-- Main T-shirt Root (rotates flat on step 1) -->` +
              `  <g id="teeRoot" class="sim-part" filter="url(#teeShadow)" style="transform-origin:340px 210px; transform:rotate(-5deg) scale(1.02);">` +
              `    <!-- Upper Torso (always base) -->` +
              `    <path d="M244 64 L294 48 Q340 82 386 48 L436 64 L436 218 L244 218 Z" fill="url(#teeBodyG)" stroke="#1e3a8a" stroke-width="4" stroke-linejoin="round"/>` +
              `    <!-- Ribbed Crew Collar -->` +
              `    <path d="M292 50 Q340 88 388 50" fill="none" stroke="#1e40af" stroke-width="11" stroke-linecap="round"/>` +
              `    <path d="M294 50 Q340 84 386 50" fill="none" stroke="#93c5fd" stroke-width="4" stroke-linecap="round"/>` +
              `    <path d="M298 50 Q340 67 382 50 Q340 76 298 50 Z" fill="#1e3a8a" opacity="0.72"/>` +
              `    <!-- Chest Emblem (stays cleanly centered) -->` +
              `    <circle cx="340" cy="144" r="34" fill="#ffffff" stroke="#1e3a8a" stroke-width="3"/>` +
              `    <polygon points="340,119 348,136 367,138 353,150 357,168 340,159 323,168 327,150 313,138 332,136" fill="#facc15" stroke="#b45309" stroke-width="2.2" stroke-linejoin="round"/>` +
              `    <!-- Lower Torso (folds UP along y=218 at step 4!) -->` +
              `    <g id="teeBottomHalf" class="sim-part" style="transform-origin:340px 218px; transform:scaleY(1);">` +
              `      <path d="M244 216 L436 216 L436 356 Q340 364 244 356 Z" fill="url(#teeBodyG)" stroke="#1e3a8a" stroke-width="4" stroke-linejoin="round"/>` +
              `      <path d="M248 344 Q340 352 432 344" fill="none" stroke="#93c5fd" stroke-width="2.5" stroke-dasharray="6 4"/>` +
              `    </g>` +
              `    <!-- Left Sleeve + Side Strip (folds INWARD around x=244 at step 2!) -->` +
              `    <g id="teeLeftSleeve" class="sim-part" style="transform-origin:244px 160px; transform:scaleX(1);">` +
              `      <path d="M246 64 L132 134 L172 198 L246 156 Z" fill="url(#teeBodyG)" stroke="#1e3a8a" stroke-width="4" stroke-linejoin="round"/>` +
              `      <line x1="140" y1="140" x2="176" y2="192" stroke="#93c5fd" stroke-width="2.5" stroke-dasharray="5 4"/>` +
              `    </g>` +
              `    <!-- Folded Left Sleeve Crease Highlight (appears on step >= 2) -->` +
              `    <path id="teeLeftFoldShade" class="sim-part" d="M244 66 L326 112 L302 184 L244 156 Z" fill="url(#teeFoldDark)" stroke="#1e3a8a" stroke-width="3.5" opacity="0"/>` +
              `    <!-- Right Sleeve (folds INWARD around x=436 at step 3!) -->` +
              `    <g id="teeRightSleeve" class="sim-part" style="transform-origin:436px 160px; transform:scaleX(1);">` +
              `      <path d="M434 64 L548 134 L508 198 L434 156 Z" fill="url(#teeBodyG)" stroke="#1e3a8a" stroke-width="4" stroke-linejoin="round"/>` +
              `      <line x1="540" y1="140" x2="504" y2="192" stroke="#93c5fd" stroke-width="2.5" stroke-dasharray="5 4"/>` +
              `    </g>` +
              `    <!-- Folded Right Sleeve Crease Highlight (appears on step >= 3) -->` +
              `    <path id="teeRightFoldShade" class="sim-part" d="M436 66 L354 112 L378 184 L436 156 Z" fill="url(#teeFoldDark)" stroke="#1e3a8a" stroke-width="3.5" opacity="0"/>` +
              `    <!-- Wrinkle Lines (fade away smoothly on step >= 1) -->` +
              `    <g id="teeWrinkles" class="sim-part" opacity="0.85">` +
              `      <path d="M268 185 Q305 204 274 242 M408 195 Q376 232 414 274 M276 296 Q340 318 402 292 M186 142 Q208 156 196 172" fill="none" stroke="#1e3a8a" stroke-width="4" stroke-linecap="round"/>` +
              `    </g>` +
              `    <!-- Final Crisp Folded Shirt Overlay (fades in gently on step 4 for neat collar-up square look) -->` +
              `    <g id="teeFoldedFinish" class="sim-part" opacity="0">` +
              `      <rect x="236" y="106" width="208" height="178" rx="22" fill="url(#teeBodyG)" stroke="#1e3a8a" stroke-width="5"/>` +
              `      <path d="M294 106 Q340 142 386 106" fill="none" stroke="#dbeafe" stroke-width="8" stroke-linecap="round"/>` +
              `      <rect x="244" y="252" width="192" height="24" rx="10" fill="#1d4ed8" opacity="0.35"/>` +
              `      <circle cx="340" cy="196" r="32" fill="#ffffff" stroke="#1e3a8a" stroke-width="3"/>` +
              `      <polygon points="340,172 348,188 366,190 352,202 356,219 340,210 324,219 328,202 314,190 332,188" fill="#facc15" stroke="#b45309" stroke-width="2.2"/>` +
              `    </g>` +
              `  </g>` +
              `  <!-- Dashed Fold Guides -->` +
              `  <line id="teeGuideL" class="sim-part-fast" x1="244" y1="54" x2="244" y2="365" stroke="#ea580c" stroke-width="4.5" stroke-dasharray="10 7" opacity="0"/>` +
              `  <line id="teeGuideR" class="sim-part-fast" x1="436" y1="54" x2="436" y2="365" stroke="#ea580c" stroke-width="4.5" stroke-dasharray="10 7" opacity="0"/>` +
              `  <line id="teeGuideB" class="sim-part-fast" x1="214" y1="218" x2="466" y2="218" stroke="#ea580c" stroke-width="5" stroke-dasharray="10 7" opacity="0"/>` +
              `  <!-- Interactive Hotspots for each step -->` +
              self.buildSimHotspot('hsTee0', 340, 224, '1. 반듯하게 펴기', '<path d="M274 224 L236 224 M406 224 L444 224" stroke="#ea580c" stroke-width="6" stroke-linecap="round"/>') +
              self.buildSimHotspot('hsTee1', 184, 146, '2. 왼쪽 소매 접기', '<path d="M214 114 Q264 84 294 120" fill="none" stroke="#ea580c" stroke-width="8" stroke-linecap="round" class="sim-float-arrow"/><polygon points="304,132 280,122 298,108" fill="#ea580c"/>') +
              self.buildSimHotspot('hsTee2', 496, 146, '3. 오른쪽 소매 접기', '<path d="M466 114 Q416 84 386 120" fill="none" stroke="#ea580c" stroke-width="8" stroke-linecap="round" class="sim-float-arrow"/><polygon points="376,132 400,122 382,108" fill="#ea580c"/>') +
              self.buildSimHotspot('hsTee3', 340, 294, '4. 아래에서 위로 반 접기', '<line x1="340" y1="244" x2="340" y2="162" stroke="#ea580c" stroke-width="9" stroke-linecap="round" class="sim-float-arrow"/><polygon points="340,142 322,172 358,172" fill="#ea580c"/>') +
              `  <!-- Celebration Finish Overlay -->` +
              `  <g id="teeCompleteBadge" class="sim-part" opacity="0">` +
              `    <text x="158" y="140" font-size="42" fill="#f59e0b" class="sim-sparkle">✦</text>` +
              `    <text x="500" y="146" font-size="42" fill="#16a34a" class="sim-sparkle">✦</text>` +
              `    <rect x="216" y="330" width="248" height="44" rx="22" fill="#15803d"/>` +
              `    <text x="340" y="359" font-size="20" font-weight="bold" fill="#ffffff" text-anchor="middle">✨ 티셔츠 개기 완성!</text>` +
              `  </g>` +
              `</svg>`
            );
          },
          applyStep(svgEl, step) {
            const root = svgEl.querySelector('#teeRoot');
            const wrinkles = svgEl.querySelector('#teeWrinkles');
            const leftSl = svgEl.querySelector('#teeLeftSleeve');
            const leftSh = svgEl.querySelector('#teeLeftFoldShade');
            const rightSl = svgEl.querySelector('#teeRightSleeve');
            const rightSh = svgEl.querySelector('#teeRightFoldShade');
            const bottom = svgEl.querySelector('#teeBottomHalf');
            const finish = svgEl.querySelector('#teeFoldedFinish');
            const badge = svgEl.querySelector('#teeCompleteBadge');

            root.style.transform = step === 0 ? 'rotate(-5deg) scale(1.02)' : step >= 4 ? 'translateY(14px) scale(1)' : 'rotate(0deg) scale(1)';
            wrinkles.style.opacity = step === 0 ? '0.85' : '0';

            leftSl.style.transform = step >= 2 ? 'scaleX(-0.92)' : 'scaleX(1)';
            leftSl.style.opacity = step >= 4 ? '0' : '1';
            leftSh.style.opacity = step >= 2 && step < 4 ? '0.85' : '0';

            rightSl.style.transform = step >= 3 ? 'scaleX(-0.92)' : 'scaleX(1)';
            rightSl.style.opacity = step >= 4 ? '0' : '1';
            rightSh.style.opacity = step >= 3 && step < 4 ? '0.85' : '0';

            bottom.style.transform = step >= 4 ? 'scaleY(-0.88)' : 'scaleY(1)';
            bottom.style.opacity = step >= 4 ? '0' : '1';
            finish.style.opacity = step >= 4 ? '1' : '0';
            badge.style.opacity = step >= 4 ? '1' : '0';

            svgEl.querySelector('#teeGuideL').style.opacity = step === 1 ? '1' : '0';
            svgEl.querySelector('#teeGuideR').style.opacity = step === 2 ? '1' : '0';
            svgEl.querySelector('#teeGuideB').style.opacity = step === 3 ? '1' : '0';

            self.setHotspotVisible(svgEl, 'hsTee0', step === 0);
            self.setHotspotVisible(svgEl, 'hsTee1', step === 1);
            self.setHotspotVisible(svgEl, 'hsTee2', step === 2);
            self.setHotspotVisible(svgEl, 'hsTee3', step === 3);
          }
        },

        /* ==============================================================
           1-B. 수건 직접 개기 (사진 ①~⑥ 그대로: 가로 반 → 세로 반 → 1/3 접기 → 주머니 벌리기 → 끼워 넣기)
           ============================================================== */
        'towel-fold': {
          name: '수건 직접 개기',
          soundPerStep: ['swoosh', 'swoosh', 'swoosh', 'click', 'success'],
          steps: [
            { short: '1. 가로 반 접기', action: '👈 펼친 수건을 가로로 반 접어 정사각형 만들기', doneMsg: '①→② 가로로 반 접어 반듯한 정사각형이 되었어요!' },
            { short: '2. 세로 반 접기', action: '👇 정사각형 수건을 위에서 아래로 반 접기', doneMsg: '②→③ 세로로 반 접어 길쭉한 모양이 되었어요!' },
            { short: '3. 왼쪽 1/3 접기', action: '👉 왼쪽 끝을 가운데 쪽으로 1/3 접어 올리기', doneMsg: '③→④ 왼쪽 1/3을 가운데로 깔끔하게 접었어요!' },
            { short: '4. 주머니 벌리기', action: '👐 왼쪽 접힌 부분의 주머니 틈을 손으로 벌리기', doneMsg: '④→⑤ 오른쪽 끝이 들어갈 주머니 입구를 활짝 열었어요!' },
            { short: '5. 주머니에 끼우기', action: '✨ 오른쪽 끝을 벌린 주머니 속에 쏙 밀어 넣기', doneMsg: '⑤→⑥ 완성! 주머니에 쏙 들어가 절대 풀리지 않아요!' }
          ],
          buildSvg() {
            const moonEmblem = (cx, cy) =>
              `<g transform="translate(${cx},${cy})">` +
              `  <path d="M-8 -10 A13 13 0 1 0 10 8 A10 10 0 1 1 -8 -10 Z" fill="#fef08a" opacity="0.92"/>` +
              `  <circle cx="10" cy="-10" r="2.6" fill="#fef08a"/>` +
              `  <circle cx="16" cy="-2" r="2" fill="#fef08a"/>` +
              `  <line x1="-18" y1="16" x2="20" y2="16" stroke="#fef08a" stroke-width="2" stroke-dasharray="4 3" opacity="0.75"/>` +
              `</g>`;

            return (
              `<svg id="activeSimSvg" class="sim-svg" viewBox="0 0 680 420" xmlns="http://www.w3.org/2000/svg">` +
              `  <defs>` +
              `    <linearGradient id="woodDesk" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#fde68a"/></linearGradient>` +
              `    <linearGradient id="twDeep" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e5163"/><stop offset="55%" stop-color="#153e4d"/><stop offset="100%" stop-color="#0f2d38"/></linearGradient>` +
              `    <linearGradient id="twLightEdge" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#286478"/><stop offset="100%" stop-color="#194859"/></linearGradient>` +
              `    <filter id="twShadow" x="-10%" y="-10%" width="125%" height="125%"><feDropShadow dx="0" dy="8" stdDeviation="6" flood-color="#0f2d38" flood-opacity="0.28"/></filter>` +
              `  </defs>` +
              `  <!-- Warm Wooden Desk Backdrop matching reference photo -->` +
              `  <rect width="680" height="420" rx="22" fill="url(#woodDesk)" stroke="#d97706" stroke-width="3.5"/>` +
              `  <line x1="20" y1="90" x2="660" y2="90" stroke="#f59e0b" stroke-width="1.5" opacity="0.2"/>` +
              `  <line x1="20" y1="330" x2="660" y2="330" stroke="#f59e0b" stroke-width="1.5" opacity="0.2"/>` +
              `  <!-- Photo Step Badge in Top-Left -->` +
              `  <rect x="20" y="18" width="126" height="36" rx="18" fill="#1e3a8a"/>` +
              `  <text id="twPhotoStepLbl" x="83" y="42" font-size="16" font-weight="700" fill="#ffffff" text-anchor="middle">① 펼친 상태</text>` +

              `  <!-- STAGE 0 (① Wide horizontal towel -> folds right-to-left horizontally) -->` +
              `  <g id="twStage0" class="sim-part" filter="url(#twShadow)" opacity="1">` +
              `    <rect x="74" y="96" width="266" height="228" rx="10" fill="url(#twDeep)" stroke="#0a222b" stroke-width="4"/>` +
              `    <g id="twStage0Right" class="sim-part" style="transform-origin:340px 210px; transform:scaleX(1);">` +
              `      <rect x="340" y="96" width="266" height="228" rx="10" fill="url(#twDeep)" stroke="#0a222b" stroke-width="4"/>` +
              `      <line x1="354" y1="312" x2="594" y2="312" stroke="#3b7a8c" stroke-width="3" stroke-dasharray="7 5" opacity="0.7"/>` +
              `    </g>` +
              `    <line x1="86" y1="312" x2="328" y2="312" stroke="#3b7a8c" stroke-width="3" stroke-dasharray="7 5" opacity="0.7"/>` +
              moonEmblem(128, 276) +
              `    <line x1="340" y1="84" x2="340" y2="338" stroke="#f59e0b" stroke-width="5" stroke-dasharray="10 7"/>` +
              `  </g>` +

              `  <!-- STAGE 1 (② Square towel -> folds top-to-bottom vertically) -->` +
              `  <g id="twStage1" class="sim-part" filter="url(#twShadow)" opacity="0">` +
              `    <rect x="192" y="210" width="296" height="148" rx="10" fill="url(#twDeep)" stroke="#0a222b" stroke-width="4"/>` +
              `    <g id="twStage1Top" class="sim-part" style="transform-origin:340px 210px; transform:scaleY(1);">` +
              `      <rect x="192" y="62" width="296" height="148" rx="10" fill="url(#twDeep)" stroke="#0a222b" stroke-width="4"/>` +
              `    </g>` +
              `    <line x1="204" y1="346" x2="476" y2="346" stroke="#3b7a8c" stroke-width="3" stroke-dasharray="7 5" opacity="0.7"/>` +
              moonEmblem(428, 304) +
              `    <line x1="176" y1="210" x2="504" y2="210" stroke="#f59e0b" stroke-width="5" stroke-dasharray="10 7"/>` +
              `  </g>` +

              `  <!-- STAGE 2 (③ Long horizontal rectangle -> left 1/3 folds inward!) -->` +
              `  <g id="twStage2" class="sim-part" filter="url(#twShadow)" opacity="0">` +
              `    <rect x="266" y="130" width="298" height="164" rx="14" fill="url(#twDeep)" stroke="#0a222b" stroke-width="4.5"/>` +
              `    <g id="twStage2LeftThird" class="sim-part" style="transform-origin:266px 212px; transform:scaleX(1);">` +
              `      <rect x="116" y="130" width="150" height="164" rx="14" fill="url(#twDeep)" stroke="#0a222b" stroke-width="4.5"/>` +
              `    </g>` +
              `    <line x1="128" y1="280" x2="552" y2="280" stroke="#3b7a8c" stroke-width="3" stroke-dasharray="7 5" opacity="0.7"/>` +
              moonEmblem(486, 218) +
              `    <line x1="266" y1="116" x2="266" y2="308" stroke="#f59e0b" stroke-width="5" stroke-dasharray="10 7"/>` +
              `  </g>` +

              `  <!-- STAGE 3 (④ Left 1/3 folded onto middle, showing thick seam ready to open pocket) -->` +
              `  <g id="twStage3" class="sim-part" filter="url(#twShadow)" opacity="0">` +
              `    <!-- Right remaining section -->` +
              `    <rect x="160" y="136" width="398" height="162" rx="18" fill="url(#twDeep)" stroke="#0a222b" stroke-width="4.5"/>` +
              `    <line x1="172" y1="284" x2="546" y2="284" stroke="#3b7a8c" stroke-width="3" stroke-dasharray="7 5" opacity="0.7"/>` +
              moonEmblem(472, 206) +
              `    <!-- Folded left 1/3 layered flap on top -->` +
              `    <rect x="152" y="114" width="218" height="174" rx="22" fill="url(#twLightEdge)" stroke="#0a222b" stroke-width="4.5"/>` +
              `    <!-- Visible layered pocket edge on right border of folded flap -->` +
              `    <path d="M352 118 L352 284" stroke="#081a22" stroke-width="6"/>` +
              `    <path d="M362 122 L362 280" stroke="#3b7a8c" stroke-width="4"/>` +
              `  </g>` +

              `  <!-- STAGE 4 (⑤ Left pocket mouth opened wide by fingers, right end ready to tuck inside!) -->` +
              `  <g id="twStage4" class="sim-part" filter="url(#twShadow)" opacity="0">` +
              `    <!-- Right end flap that slides leftward into the pocket! -->` +
              `    <g id="twStage4RightTuck" class="sim-part" style="transform:translateX(0px);">` +
              `      <rect x="330" y="148" width="234" height="156" rx="18" fill="url(#twDeep)" stroke="#0a222b" stroke-width="4.5"/>` +
              moonEmblem(486, 224) +
              `    </g>` +
              `    <!-- Left folded body -->` +
              `    <path d="M168 124 L318 106 L342 292 L162 284 Q142 204 168 124 Z" fill="url(#twLightEdge)" stroke="#0a222b" stroke-width="4.5"/>` +
              `    <!-- 3D Opened Pocket Cavity Mouth (matching photo 5!) -->` +
              `    <ellipse cx="316" cy="200" rx="44" ry="86" fill="#081a22" stroke="#286478" stroke-width="7"/>` +
              `    <ellipse cx="318" cy="200" rx="26" ry="64" fill="#041016" stroke="#3b7a8c" stroke-width="3" stroke-dasharray="6 4"/>` +
              `    <!-- Helpful Hand Opening Pocket Edge (like green-sleeve hand in photo 5!) -->` +
              `    <g>` +
              `      <path d="M88 184 L174 148 Q208 134 226 146 L264 134 Q276 138 272 152 L222 172 L152 216 Z" fill="#fed7aa" stroke="#9a3412" stroke-width="3.5" stroke-linejoin="round"/>` +
              `      <rect x="54" y="168" width="54" height="72" rx="12" fill="#16a34a" stroke="#14532d" stroke-width="3.5" transform="rotate(-20 81 204)"/>` +
              `    </g>` +
              `    <rect x="240" y="70" width="152" height="32" rx="16" fill="#d97706"/>` +
              `    <text x="316" y="91" font-size="14" font-weight="700" fill="#ffffff" text-anchor="middle">👇 열린 주머니 입구</text>` +
              `  </g>` +

              `  <!-- STAGE 5 (⑥ Finished Vertical Never-Unraveling Hotel Towel Packet matching photo 6!) -->` +
              `  <g id="twStage5" class="sim-part" filter="url(#twShadow)" opacity="0" style="transform-origin:340px 206px; transform:scale(0.84);">` +
              `    <rect x="242" y="64" width="196" height="278" rx="26" fill="url(#twDeep)" stroke="#0a222b" stroke-width="5"/>` +
              `    <!-- Tucked pocket overlap seam along right side -->` +
              `    <path d="M386 66 L386 340" stroke="#081a22" stroke-width="6"/>` +
              `    <path d="M376 72 L376 334" stroke="#3b7a8c" stroke-width="3" stroke-dasharray="7 5" opacity="0.75"/>` +
              `    <!-- Right folded edge layers -->` +
              `    <path d="M402 82 Q428 82 432 108 L432 298 Q428 324 402 324" fill="none" stroke="#286478" stroke-width="5" opacity="0.8"/>` +
              `    <!-- Subtle pocket tucked check -->` +
              `    <circle cx="314" cy="204" r="24" fill="#16a34a" stroke="#ffffff" stroke-width="3"/>` +
              `    <text x="314" y="213" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">✓</text>` +
              `  </g>` +

              `  <!-- 5 Interactive Hotspots -->` +
              self.buildSimHotspot('hsTw0', 474, 210, '1. 가로로 반 접기', '<path d="M454 152 Q340 94 226 152" fill="none" stroke="#ea580c" stroke-width="9" stroke-linecap="round" class="sim-float-arrow"/><polygon points="210,162 236,158 226,138" fill="#ea580c"/>') +
              self.buildSimHotspot('hsTw1', 340, 134, '2. 세로로 반 접기', '<line x1="340" y1="176" x2="340" y2="256" stroke="#ea580c" stroke-width="9" stroke-linecap="round" class="sim-float-arrow"/><polygon points="340,276 322,246 358,246" fill="#ea580c"/>') +
              self.buildSimHotspot('hsTw2', 184, 212, '3. 왼쪽 1/3 접기', '<path d="M214 158 Q286 112 346 158" fill="none" stroke="#ea580c" stroke-width="9" stroke-linecap="round" class="sim-float-arrow"/><polygon points="360,170 334,162 348,144" fill="#ea580c"/>') +
              self.buildSimHotspot('hsTw3', 354, 200, '4. 왼쪽 주머니 벌리기', '<path d="M354 152 L354 118 M354 248 L354 282" stroke="#ea580c" stroke-width="7" stroke-linecap="round"/>') +
              self.buildSimHotspot('hsTw4', 474, 224, '5. 주머니에 쏙 끼우기', '<path d="M440 182 Q382 138 330 186" fill="none" stroke="#ea580c" stroke-width="10" stroke-linecap="round" class="sim-float-x"/><polygon points="316,200 326,172 344,188" fill="#ea580c"/>') +

              `  <g id="twCompleteBadge" class="sim-part" opacity="0">` +
              `    <text x="150" y="152" font-size="42" fill="#f59e0b" class="sim-sparkle">✦</text>` +
              `    <text x="514" y="152" font-size="42" fill="#16a34a" class="sim-sparkle">✦</text>` +
              `    <rect x="196" y="356" width="288" height="44" rx="22" fill="#15803d"/>` +
              `    <text x="340" y="385" font-size="19" font-weight="700" fill="#ffffff" text-anchor="middle">✨ 풀리지 않는 수건 개기 완성!</text>` +
              `  </g>` +
              `</svg>`
            );
          },
          applyStep(svgEl, step) {
            const labels = ['① 펼친 상태', '② 정사각형', '③ 길쭉하게 반', '④ 1/3 접기', '⑤ 주머니 열기', '⑥ 완성!'];
            const badgeLbl = svgEl.querySelector('#twPhotoStepLbl');
            if (badgeLbl) badgeLbl.textContent = labels[Math.min(step, 5)];

            // Reset or animate sub-parts cleanly
            const s0Right = svgEl.querySelector('#twStage0Right');
            const s1Top = svgEl.querySelector('#twStage1Top');
            const s2Left = svgEl.querySelector('#twStage2LeftThird');
            const s4Right = svgEl.querySelector('#twStage4RightTuck');
            const s5 = svgEl.querySelector('#twStage5');

            for (let i = 0; i <= 5; i++) {
              const g = svgEl.querySelector(`#twStage${i}`);
              if (g) g.style.opacity = i === step ? '1' : '0';
            }

            s0Right.style.transform = step >= 1 ? 'scaleX(-0.96)' : 'scaleX(1)';
            s1Top.style.transform = step >= 2 ? 'scaleY(-0.96)' : 'scaleY(1)';
            s2Left.style.transform = step >= 3 ? 'scaleX(-0.96)' : 'scaleX(1)';
            s4Right.style.transform = step >= 5 ? 'translateX(-150px) scaleX(0.6)' : 'translateX(0px)';
            s5.style.transform = step >= 5 ? 'scale(1)' : 'scale(0.84)';

            for (let i = 0; i < 5; i++) {
              self.setHotspotVisible(svgEl, `hsTw${i}`, step === i);
            }
            svgEl.querySelector('#twCompleteBadge').style.opacity = step >= 5 ? '1' : '0';
          }
        },

        /* ==============================================================
           1-C. 양말 직접 접기 (3단계 실생활 짝 포개기 → 반 접기 → 목 감싸기 애니메이션)
           ============================================================== */
        'sock-fold': {
          name: '양말 직접 접기',
          soundPerStep: ['swoosh', 'swoosh', 'success'],
          steps: [
            { short: '1. 두 짝 포개기', action: '🧦 오른쪽 양말을 눌러 두 짝을 똑같이 포개기', doneMsg: '발뒤꿈치와 발끝이 똑같이 맞도록 두 짝을 포갰어요!' },
            { short: '2. 반으로 접기', action: '👆 발끝을 발목 고무줄 쪽으로 반 접기', doneMsg: '길쭉한 양말이 반으로 쏙 접혔어요!' },
            { short: '3. 목 뒤집어 감싸기', action: '🔄 바깥 양말 목을 뒤집어 주머니처럼 쏙 감싸기', doneMsg: '완벽해요! 짝이 절대 풀리지 않는 예쁜 양말 완성!' }
          ],
          buildSvg() {
            const sockBody =
              `<path d="M236 62 L322 62 L322 204 Q322 246 364 262 L398 274 Q420 286 408 314 Q394 338 356 326 L268 296 Q230 280 234 226 Z" fill="#ffffff" stroke="#1e3a8a" stroke-width="5" stroke-linejoin="round"/>` +
              `<rect x="239" y="78" width="80" height="14" fill="#3b82f6"/>` +
              `<rect x="239" y="100" width="80" height="14" fill="#f59e0b"/>` +
              `<path d="M234 228 Q268 226 270 270 Q238 268 234 228 Z" fill="#93c5fd" stroke="#1e3a8a" stroke-width="3.5"/>` +
              `<path d="M372 266 L398 274 Q420 286 408 314 Q396 334 366 326 Q382 294 372 266 Z" fill="#93c5fd" stroke="#1e3a8a" stroke-width="3.5"/>`;

            return (
              `<svg id="activeSimSvg" class="sim-svg" viewBox="0 0 680 420" xmlns="http://www.w3.org/2000/svg">` +
              `  <defs>` +
              `    <linearGradient id="skMat" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#eef2ff"/><stop offset="100%" stop-color="#e0e7ff"/></linearGradient>` +
              `    <filter id="skShadow" x="-10%" y="-10%" width="125%" height="125%"><feDropShadow dx="0" dy="8" stdDeviation="6" flood-color="#312e81" flood-opacity="0.2"/></filter>` +
              `  </defs>` +
              `  <rect width="680" height="420" rx="22" fill="#e2e8f0"/>` +
              `  <rect x="24" y="20" width="632" height="380" rx="20" fill="url(#skMat)" stroke="#4f46e5" stroke-width="3.5"/>` +
              `  <!-- Pair of Socks (Step 0 -> Step 1 stack -> Step 2 half fold) -->` +
              `  <g id="sockPairStage" class="sim-part" filter="url(#skShadow)">` +
              `    <!-- Left Base Sock -->` +
              `    <g id="sockLeft" class="sim-part" style="transform:translateX(-92px);">` +
              sockBody +
              `    </g>` +
              `    <!-- Right Sock (glides smoothly onto Left Sock at step 1!) -->` +
              `    <g id="sockRight" class="sim-part" style="transform:translateX(126px);">` +
              sockBody +
              `    </g>` +
              `  </g>` +
              `  <!-- Folded-in-Half Sock Stage (shown cleanly on step 2 before cuff tuck) -->` +
              `  <g id="sockHalfStage" class="sim-part" filter="url(#skShadow)" opacity="0" style="transform-origin:340px 210px; transform:scaleY(0.75);">` +
              `    <!-- Cuff top half -->` +
              `    <rect x="266" y="76" width="148" height="164" rx="26" fill="#ffffff" stroke="#1e3a8a" stroke-width="5"/>` +
              `    <rect x="269" y="96" width="142" height="18" fill="#3b82f6"/>` +
              `    <rect x="269" y="122" width="142" height="18" fill="#f59e0b"/>` +
              `    <!-- Folded-up toe tucked against ankle -->` +
              `    <path d="M276 168 L404 168 L404 252 Q404 294 340 294 Q276 294 276 252 Z" fill="#dbeafe" stroke="#1e3a8a" stroke-width="4.5"/>` +
              `    <path d="M294 256 Q340 282 386 256" fill="none" stroke="#1e3a8a" stroke-width="3.5" stroke-dasharray="7 5"/>` +
              `  </g>` +
              `  <!-- Final Neatly Cuffed & Tucked Sock Packet (step 3!) -->` +
              `  <g id="sockFinishBundle" class="sim-part" filter="url(#skShadow)" opacity="0" style="transform-origin:340px 206px; transform:scale(0.8);">` +
              `    <rect x="244" y="114" width="192" height="186" rx="48" fill="#ffffff" stroke="#1e3a8a" stroke-width="5.5"/>` +
              `    <!-- Turned-out Ribbed Cuff Mouth hugging the bundle tightly -->` +
              `    <path d="M244 186 Q340 216 436 186 L436 156 Q436 114 388 114 L292 114 Q244 114 244 156 Z" fill="#dbeafe" stroke="#1e3a8a" stroke-width="4.5"/>` +
              `    <path d="M254 154 Q340 176 426 154" fill="none" stroke="#3b82f6" stroke-width="11" stroke-linecap="round"/>` +
              `    <path d="M254 174 Q340 196 426 174" fill="none" stroke="#f59e0b" stroke-width="10" stroke-linecap="round"/>` +
              `    <circle cx="340" cy="248" r="24" fill="#16a34a"/>` +
              `    <text x="340" y="257" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">✓</text>` +
              `  </g>` +
              `  <!-- Horizontal Fold Line Guide (step 1) -->` +
              `  <line id="sockGuideH" class="sim-part-fast" x1="210" y1="212" x2="470" y2="212" stroke="#ea580c" stroke-width="5" stroke-dasharray="10 7" opacity="0"/>` +
              self.buildSimHotspot('hsSk0', 446, 198, '1. 두 짝 포개기', '<path d="M404 166 L296 166" stroke="#ea580c" stroke-width="9" stroke-linecap="round" class="sim-float-x"/><polygon points="276,166 304,150 304,182" fill="#ea580c"/>') +
              self.buildSimHotspot('hsSk1', 354, 286, '2. 위로 반 접기', '<line x1="354" y1="242" x2="354" y2="152" stroke="#ea580c" stroke-width="9" stroke-linecap="round" class="sim-float-arrow"/><polygon points="354,132 336,162 372,162" fill="#ea580c"/>') +
              self.buildSimHotspot('hsSk2', 340, 124, '3. 목 뒤집어 쏙 감싸기', '<path d="M428 118 Q466 178 416 232" fill="none" stroke="#2563eb" stroke-width="9" stroke-linecap="round" class="sim-float-arrow"/><polygon points="402,244 414,218 430,234" fill="#2563eb"/>') +
              `  <g id="sockCompleteBadge" class="sim-part" opacity="0">` +
              `    <text x="148" y="150" font-size="42" fill="#f59e0b" class="sim-sparkle">✦</text>` +
              `    <text x="512" y="150" font-size="42" fill="#16a34a" class="sim-sparkle">✦</text>` +
              `    <rect x="216" y="336" width="248" height="44" rx="22" fill="#15803d"/>` +
              `    <text x="340" y="365" font-size="20" font-weight="700" fill="#ffffff" text-anchor="middle">🧦 양말 접기 완성!</text>` +
              `  </g>` +
              `</svg>`
            );
          },
          applyStep(svgEl, step) {
            const pairStage = svgEl.querySelector('#sockPairStage');
            const leftS = svgEl.querySelector('#sockLeft');
            const rightS = svgEl.querySelector('#sockRight');
            const halfStage = svgEl.querySelector('#sockHalfStage');
            const finish = svgEl.querySelector('#sockFinishBundle');

            if (step === 0) {
              pairStage.style.opacity = '1';
              leftS.style.transform = 'translateX(-92px)';
              rightS.style.transform = 'translateX(126px)';
              halfStage.style.opacity = '0';
              halfStage.style.transform = 'scaleY(0.75)';
              finish.style.opacity = '0';
              finish.style.transform = 'scale(0.8)';
            } else if (step === 1) {
              pairStage.style.opacity = '1';
              leftS.style.transform = 'translateX(18px)';
              rightS.style.transform = 'translateX(30px) translateY(-8px)';
              halfStage.style.opacity = '0';
              halfStage.style.transform = 'scaleY(0.75)';
              finish.style.opacity = '0';
              finish.style.transform = 'scale(0.8)';
            } else if (step === 2) {
              pairStage.style.opacity = '0';
              halfStage.style.opacity = '1';
              halfStage.style.transform = 'scaleY(1)';
              finish.style.opacity = '0';
              finish.style.transform = 'scale(0.8)';
            } else {
              pairStage.style.opacity = '0';
              halfStage.style.opacity = '0';
              finish.style.opacity = '1';
              finish.style.transform = 'scale(1)';
            }

            svgEl.querySelector('#sockGuideH').style.opacity = step === 1 ? '1' : '0';
            self.setHotspotVisible(svgEl, 'hsSk0', step === 0);
            self.setHotspotVisible(svgEl, 'hsSk1', step === 1);
            self.setHotspotVisible(svgEl, 'hsSk2', step === 2);
            svgEl.querySelector('#sockCompleteBadge').style.opacity = step >= 3 ? '1' : '0';
          }
        },

        /* ==============================================================
           2. 셔츠 단추 직접 끼우기 (3D 단추 통과 & 옷깃 여밈 애니메이션)
           ============================================================== */
        'button-up': {
          name: '셔츠 단추 끼우기',
          soundPerStep: ['click', 'click', 'success'],
          steps: [
            { short: '1번 단추', action: '🤏 1번째(맨 위) 단추를 눌러 구멍 속으로 끼우기', doneMsg: '딸깍! 1번째 단추가 구멍을 통과했어요!' },
            { short: '2번 단추', action: '🤏 2번째(가운데) 단추를 눌러 구멍 속으로 끼우기', doneMsg: '딸깍! 2번째 단추도 바르게 채웠어요!' },
            { short: '3번 단추', action: '🤏 3번째(맨 아래) 단추를 눌러 셔츠 완성하기', doneMsg: '아주 잘했어요! 셔츠 앞단추를 모두 채웠어요!' }
          ],
          buildSvg() {
            const ys = [122, 214, 306];
            let holes = '';
            let buttons = '';
            let hotspots = '';

            ys.forEach((y, i) => {
              // Stitched vertical buttonhole on left placket
              holes +=
                `<g>` +
                `  <rect x="282" y="${y - 26}" width="32" height="52" rx="16" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2.5" stroke-dasharray="5 3"/>` +
                `  <rect x="292" y="${y - 19}" width="12" height="38" rx="6" fill="#0f172a"/>` +
                `</g>`;

              // Realistic 3D button that slides smoothly from right (418) into buttonhole (298)
              buttons +=
                `<g id="btnUnit${i}" class="sim-part" style="transform-origin:418px ${y}px; transform:translateX(0px);">` +
                `  <circle cx="418" cy="${y}" r="28" fill="url(#btnGold3d)" stroke="#92400e" stroke-width="4"/>` +
                `  <circle cx="418" cy="${y}" r="20" fill="none" stroke="#b45309" stroke-width="2"/>` +
                `  <circle cx="411" cy="${y - 6}" r="3.6" fill="#78350f"/><circle cx="425" cy="${y - 6}" r="3.6" fill="#78350f"/>` +
                `  <circle cx="411" cy="${y + 6}" r="3.6" fill="#78350f"/><circle cx="425" cy="${y + 6}" r="3.6" fill="#78350f"/>` +
                `  <line x1="411" y1="${y - 6}" x2="425" y2="${y + 6}" stroke="#fef9c3" stroke-width="2.6"/>` +
                `  <line x1="425" y1="${y - 6}" x2="411" y2="${y + 6}" stroke="#fef9c3" stroke-width="2.6"/>` +
                `</g>` +
                `<g id="btnCheck${i}" class="sim-part-fast" opacity="0">` +
                `  <circle cx="242" cy="${y}" r="18" fill="#16a34a" stroke="#ffffff" stroke-width="3"/>` +
                `  <text x="242" y="${y + 7}" font-size="20" font-weight="bold" fill="#ffffff" text-anchor="middle">✓</text>` +
                `</g>`;

              hotspots += self.buildSimHotspot(
                `hsBtn${i}`,
                418,
                y,
                `${i + 1}번 단추 끼우기`,
                `<g class="sim-float-x"><line x1="382" y1="${y}" x2="328" y2="${y}" stroke="#dc2626" stroke-width="9" stroke-linecap="round"/><polygon points="310,${y} 336,${y - 14} 336,${y + 14}" fill="#dc2626"/></g>`
              );
            });

            return (
              `<svg id="activeSimSvg" class="sim-svg" viewBox="0 0 680 420" xmlns="http://www.w3.org/2000/svg">` +
              `  <defs>` +
              `    <linearGradient id="shirtL" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#93c5fd"/><stop offset="100%" stop-color="#60a5fa"/></linearGradient>` +
              `    <linearGradient id="shirtR" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/></linearGradient>` +
              `    <radialGradient id="btnGold3d" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="60%" stop-color="#facc15"/><stop offset="100%" stop-color="#ca8a04"/></radialGradient>` +
              `    <filter id="btnSh" x="-10%" y="-10%" width="125%" height="125%"><feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#0369a1" flood-opacity="0.22"/></filter>` +
              `  </defs>` +
              `  <rect width="680" height="420" rx="22" fill="#f0f9ff"/>` +
              `  <!-- Inner undershirt backdrop visible in the center gap -->` +
              `  <rect x="260" y="34" width="160" height="352" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>` +
              `  <!-- Left Shirt Panel + Stitched Placket -->` +
              `  <g filter="url(#btnSh)">` +
              `    <path d="M64 34 L330 34 L330 386 L64 386 Z" fill="url(#shirtL)" stroke="#1e40af" stroke-width="4.5"/>` +
              `    <rect x="268" y="34" width="62" height="352" fill="#bae6fd" stroke="#1e40af" stroke-width="3"/>` +
              `    <polygon points="160,34 328,34 264,96 138,68" fill="#e0f2fe" stroke="#1e40af" stroke-width="4" stroke-linejoin="round"/>` +
              holes +
              `  </g>` +
              `  <!-- Right Shirt Panel (gradually pulls closed leftward as buttons fasten!) -->` +
              `  <g id="btnRightFlap" class="sim-part" filter="url(#btnSh)" style="transform:translateX(0px);">` +
              `    <path d="M376 34 L616 34 L616 386 L376 386 Z" fill="url(#shirtR)" stroke="#1e40af" stroke-width="4.5"/>` +
              `    <rect x="376" y="34" width="60" height="352" fill="#7dd3fc" stroke="#1e40af" stroke-width="3"/>` +
              `    <polygon points="520,34 378,34 442,96 544,68" fill="#e0f2fe" stroke="#1e40af" stroke-width="4" stroke-linejoin="round"/>` +
              `    <!-- Chest pocket detail -->` +
              `    <path d="M472 152 L556 152 L556 226 L514 246 L472 226 Z" fill="#0ea5e9" stroke="#0369a1" stroke-width="3.5"/>` +
              `    <line x1="478" y1="164" x2="550" y2="164" stroke="#bae6fd" stroke-width="2.5" stroke-dasharray="5 4"/>` +
              `  </g>` +
              buttons +
              hotspots +
              `  <!-- Complete Banner -->` +
              `  <g id="btnCompleteBadge" class="sim-part" opacity="0">` +
              `    <text x="112" y="138" font-size="40" fill="#f59e0b" class="sim-sparkle">✦</text>` +
              `    <text x="556" y="138" font-size="40" fill="#16a34a" class="sim-sparkle">✦</text>` +
              `    <rect x="216" y="356" width="248" height="44" rx="22" fill="#15803d"/>` +
              `    <text x="340" y="385" font-size="20" font-weight="bold" fill="#ffffff" text-anchor="middle">✨ 셔츠 단추 끼우기 완성!</text>` +
              `  </g>` +
              `</svg>`
            );
          },
          applyStep(svgEl, step) {
            const rightFlap = svgEl.querySelector('#btnRightFlap');
            const flapShift = step === 0 ? 0 : step === 1 ? -18 : step === 2 ? -34 : -48;
            rightFlap.style.transform = `translateX(${flapShift}px)`;

            for (let i = 0; i < 3; i++) {
              const btn = svgEl.querySelector(`#btnUnit${i}`);
              const chk = svgEl.querySelector(`#btnCheck${i}`);
              if (i < step) {
                btn.style.transform = 'translateX(-120px) scale(0.95)';
                chk.style.opacity = '1';
              } else {
                btn.style.transform = `translateX(${flapShift}px)`;
                chk.style.opacity = '0';
              }
              self.setHotspotVisible(svgEl, `hsBtn${i}`, i === step);
            }
            svgEl.querySelector('#btnCompleteBadge').style.opacity = step >= 3 ? '1' : '0';
          }
        },

        /* ==============================================================
           3. 지퍼 점퍼 직접 올리기 (60fps 실시간 맞물림 + 드래그/1터치 양방향!)
           ============================================================== */
        'zipper-up': {
          name: '지퍼 점퍼 올리기',
          soundPerStep: ['click', 'zip', 'success'],
          steps: [
            { short: '1. 핀 끼우기', action: '📌 아래 지퍼 핀을 눌러 상자에 끝까지 끼우기', doneMsg: '딸깍! 아래 핀이 단단하게 고정되었어요!' },
            { short: '2. 반 올리기', action: '⬆️ 지퍼 손잡이를 위로 끌어올리거나 터치하기 (절반)', doneMsg: '지이이익~ 지퍼가 절반까지 부드럽게 올라갔어요!' },
            { short: '3. 끝까지 올리기', action: '⬆️ 지퍼 손잡이를 목까지 끝까지 올려 완성하기', doneMsg: '완벽해요! 점퍼 지퍼를 목까지 깔끔하게 올렸어요!' }
          ],
          buildSvg() {
            return (
              `<svg id="activeSimSvg" class="sim-svg" viewBox="0 0 680 420" xmlns="http://www.w3.org/2000/svg">` +
              `  <defs>` +
              `    <linearGradient id="jkL" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#34d399"/><stop offset="100%" stop-color="#059669"/></linearGradient>` +
              `    <linearGradient id="jkR" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#10b981"/><stop offset="100%" stop-color="#047857"/></linearGradient>` +
              `    <linearGradient id="sliderGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient>` +
              `  </defs>` +
              `  <rect width="680" height="420" rx="22" fill="#ecfdf5"/>` +
              `  <!-- Inner grey T-shirt visible when jacket is open -->` +
              `  <rect x="220" y="66" width="240" height="296" fill="#f1f5f9"/>` +
              `  <path d="M290 66 Q340 100 390 66" fill="none" stroke="#94a3b8" stroke-width="5"/>` +
              `  <!-- Stand Collar -->` +
              `  <rect x="234" y="34" width="212" height="40" rx="14" fill="#047857" stroke="#064e3b" stroke-width="4"/>` +
              `  <!-- Dynamic Left & Right Jacket Panels (geometry updated continuously at 60fps!) -->` +
              `  <path id="zipLeftPanel" d="M98 72 L292 72 L302 356 L98 356 Z" fill="url(#jkL)" stroke="#064e3b" stroke-width="4.5" stroke-linejoin="round"/>` +
              `  <path id="zipRightPanel" d="M388 72 L582 72 L582 356 L378 356 Z" fill="url(#jkR)" stroke="#064e3b" stroke-width="4.5" stroke-linejoin="round"/>` +
              `  <!-- Side Pockets -->` +
              `  <line x1="146" y1="248" x2="206" y2="292" stroke="#064e3b" stroke-width="7" stroke-linecap="round"/>` +
              `  <line x1="534" y1="248" x2="474" y2="292" stroke="#064e3b" stroke-width="7" stroke-linecap="round"/>` +
              `  <!-- Open Zipper Teeth Edges -->` +
              `  <line id="zipOpenL" x1="292" y1="74" x2="302" y2="352" stroke="#fde047" stroke-width="8" stroke-dasharray="6 5"/>` +
              `  <line id="zipOpenR" x1="388" y1="74" x2="378" y2="352" stroke="#fde047" stroke-width="8" stroke-dasharray="6 5"/>` +
              `  <!-- Closed Interlocking Zipper Track -->` +
              `  <rect id="zipClosedBg" x="331" y="330" width="18" height="0" fill="#064e3b"/>` +
              `  <line id="zipClosedTeeth" x1="340" y1="330" x2="340" y2="330" stroke="#fde047" stroke-width="10" stroke-dasharray="6 5"/>` +
              `  <!-- Bottom Retaining Box (left) & Insertion Pin (right) -->` +
              `  <rect id="zipBox" x="292" y="324" width="24" height="32" rx="5" fill="url(#sliderGold)" stroke="#78350f" stroke-width="3.5"/>` +
              `  <g id="zipPin" class="sim-part" style="transform:translate(48px,-10px);">` +
              `    <rect x="336" y="326" width="14" height="30" rx="4" fill="#fde047" stroke="#78350f" stroke-width="3.5"/>` +
              `  </g>` +
              `  <!-- Draggable / Tappable Zipper Slider Handle -->` +
              `  <g id="zipSliderGroup" class="sim-hotspot sim-draggable" style="opacity:0; pointer-events:none;" transform="translate(340, 326)">` +
              `    <circle cx="0" cy="0" r="44" fill="rgba(250,204,21,0.28)" stroke="#ea580c" stroke-width="5" stroke-dasharray="9 6" class="sim-pulse-ring" id="zipSliderPulse"/>` +
              `    <rect x="-18" y="-18" width="36" height="34" rx="8" fill="url(#sliderGold)" stroke="#78350f" stroke-width="4"/>` +
              `    <rect x="-8" y="14" width="16" height="32" rx="8" fill="#fde047" stroke="#78350f" stroke-width="3.5"/>` +
              `    <circle cx="0" cy="36" r="3.2" fill="#78350f"/>` +
              `    <!-- Upward Arrow Guide -->` +
              `    <g id="zipUpArrow" class="sim-float-arrow">` +
              `      <line x1="0" y1="-28" x2="0" y2="-84" stroke="#dc2626" stroke-width="9" stroke-linecap="round"/>` +
              `      <polygon points="0,-102 -17,-74 17,-74" fill="#dc2626"/>` +
              `    </g>` +
              `  </g>` +
              self.buildSimHotspot('hsZipPin', 340, 336, '1. 아래 핀 끝까지 끼우기', '<path d="M388 312 L352 332" stroke="#dc2626" stroke-width="7" stroke-linecap="round"/>') +
              `  <!-- Complete Banner -->` +
              `  <g id="zipCompleteBadge" class="sim-part" opacity="0">` +
              `    <text x="148" y="138" font-size="40" fill="#f59e0b" class="sim-sparkle">✦</text>` +
              `    <text x="512" y="138" font-size="40" fill="#16a34a" class="sim-sparkle">✦</text>` +
              `    <rect x="216" y="366" width="248" height="44" rx="22" fill="#15803d"/>` +
              `    <text x="340" y="395" font-size="20" font-weight="bold" fill="#ffffff" text-anchor="middle">✨ 지퍼 올리기 완성!</text>` +
              `  </g>` +
              `</svg>`
            );
          },
          setZipGeometry(svgEl, pinned, progress) {
            const p = Math.max(0, Math.min(1, progress));
            const topY = 74;
            const botY = 342;
            const sliderY = botY - p * (botY - topY - 14);
            const topGap = pinned ? (1 - p) * 58 : 66;
            const botGap = pinned ? 8 : 38;

            const lTopX = 340 - topGap;
            const rTopX = 340 + topGap;
            const lMidX = 340 - botGap;
            const rMidX = 340 + botGap;

            svgEl.querySelector('#zipLeftPanel').setAttribute('d', `M98 72 L${lTopX} 72 L${lMidX} ${sliderY} L${lMidX} 356 L98 356 Z`);
            svgEl.querySelector('#zipRightPanel').setAttribute('d', `M${rTopX} 72 L582 72 L582 356 L${rMidX} 356 L${rMidX} ${sliderY} Z`);

            const openL = svgEl.querySelector('#zipOpenL');
            const openR = svgEl.querySelector('#zipOpenR');
            openL.setAttribute('x1', lTopX);
            openL.setAttribute('y1', 74);
            openL.setAttribute('x2', lMidX);
            openL.setAttribute('y2', sliderY);
            openR.setAttribute('x1', rTopX);
            openR.setAttribute('y1', 74);
            openR.setAttribute('x2', rMidX);
            openR.setAttribute('y2', sliderY);
            openL.style.opacity = p >= 0.98 ? '0' : '1';
            openR.style.opacity = p >= 0.98 ? '0' : '1';

            const box = svgEl.querySelector('#zipBox');
            box.setAttribute('x', pinned ? 328 : 292);
            const pin = svgEl.querySelector('#zipPin');
            pin.style.transform = pinned ? 'translate(0px,0px)' : 'translate(48px,-10px)';

            const closedH = pinned ? Math.max(0, botY - sliderY + 8) : 0;
            const closedBg = svgEl.querySelector('#zipClosedBg');
            closedBg.setAttribute('y', sliderY);
            closedBg.setAttribute('height', closedH);

            const closedTeeth = svgEl.querySelector('#zipClosedTeeth');
            closedTeeth.setAttribute('y1', sliderY);
            closedTeeth.setAttribute('y2', pinned ? botY + 8 : sliderY);

            const sliderGrp = svgEl.querySelector('#zipSliderGroup');
            sliderGrp.setAttribute('transform', `translate(340, ${sliderY})`);
            sliderGrp.style.opacity = pinned ? '1' : '0';
            sliderGrp.style.pointerEvents = pinned && p < 0.98 ? 'auto' : 'none';
            svgEl.querySelector('#zipSliderPulse').style.opacity = pinned && p < 0.98 ? '1' : '0';
            svgEl.querySelector('#zipUpArrow').style.opacity = pinned && p < 0.98 ? '1' : '0';
          },
          bindCustomInteractions(svgEl, q, spec) {
            // Allow BOTH direct pointer drag upward on the zipper slider AND simple 1-tap!
            const sliderGrp = svgEl.querySelector('#zipSliderGroup');
            if (!sliderGrp) return;
            let dragging = false;
            let movedPx = 0;
            let startClientY = 0;
            let startProg = 0;

            sliderGrp.addEventListener('pointerdown', (ev) => {
              if (self.qState.simStep < 1 || self.qState.simStep >= 3) return;
              ev.stopPropagation();
              self.stopSimDemo();
              dragging = true;
              movedPx = 0;
              startClientY = ev.clientY;
              startProg = self._simState ? self._simState.zipProgress : 0;
              if (sliderGrp.setPointerCapture) {
                try { sliderGrp.setPointerCapture(ev.pointerId); } catch (_) {}
              }
            });

            sliderGrp.addEventListener('pointermove', (ev) => {
              if (!dragging) return;
              const dy = startClientY - ev.clientY;
              movedPx = Math.max(movedPx, Math.abs(dy));
              if (movedPx < 8) return;
              const rect = svgEl.getBoundingClientRect();
              const trackPx = Math.max(120, rect.height * 0.62);
              const nextProg = Math.max(startProg, Math.min(1, startProg + dy / trackPx));
              if (self._simState) self._simState.zipProgress = nextProg;
              spec.setZipGeometry(svgEl, true, nextProg);
            });

            const finishDrag = () => {
              if (!dragging) return;
              dragging = false;
              const curP = self._simState ? self._simState.zipProgress : 0;
              if (movedPx < 14) {
                // Treat as clean 1-tap!
                if (!A11y.isTouchAllowed('sim-step', 320)) return;
                self.advanceInteractiveStep(q, spec);
              } else if (curP >= 0.88 && self.qState.simStep < 3) {
                self.qState.simStep = 2;
                self.advanceInteractiveStep(q, spec);
              } else if (curP >= 0.42 && self.qState.simStep === 1) {
                self.advanceInteractiveStep(q, spec);
              } else {
                // Snap cleanly to current step target
                spec.applyStep(svgEl, self.qState.simStep);
              }
            };

            sliderGrp.addEventListener('pointerup', finishDrag);
            sliderGrp.addEventListener('pointercancel', finishDrag);
          },
          applyStep(svgEl, step) {
            self.setHotspotVisible(svgEl, 'hsZipPin', step === 0);
            svgEl.querySelector('#zipCompleteBadge').style.opacity = step >= 3 ? '1' : '0';

            const targetProg = step <= 1 ? 0 : step === 2 ? 0.52 : 1;
            const pinned = step >= 1;
            const startProg = self._simState ? self._simState.zipProgress : 0;

            if (!pinned || Math.abs(targetProg - startProg) < 0.01) {
              if (self._simState) self._simState.zipProgress = targetProg;
              this.setZipGeometry(svgEl, pinned, targetProg);
              return;
            }

            // Smooth 60fps continuous zipper glide!
            if (self._simRafId) cancelAnimationFrame(self._simRafId);
            const t0 = performance.now();
            const dur = 680;
            const tick = (now) => {
              const t = Math.min(1, (now - t0) / dur);
              const eased = 1 - Math.pow(1 - t, 3);
              const cur = startProg + (targetProg - startProg) * eased;
              if (self._simState) self._simState.zipProgress = cur;
              this.setZipGeometry(svgEl, true, cur);
              if (t < 1) {
                self._simRafId = requestAnimationFrame(tick);
              } else {
                self._simRafId = null;
              }
            };
            self._simRafId = requestAnimationFrame(tick);
          }
        },

        /* ==============================================================
           4. 세탁기 빨래 직접 조작 (투입 궤적·세제 따르기·문 닫힘·물 차오름·회전)
           ============================================================== */
        'laundry-machine': {
          name: '세탁기 빨래 조작',
          soundPerStep: ['swoosh', 'bubble', 'click', 'success'],
          steps: [
            { short: '1. 빨래 넣기', action: '👕 빨래 바구니를 눌러 세탁기 통에 넣기', doneMsg: '분류한 옷들이 세탁기 통 안으로 쏙 들어갔어요!' },
            { short: '2. 세제 넣기', action: '🧴 세제 통을 눌러 세제 투입구에 붓기', doneMsg: '보글보글~ 알맞은 양의 액체 세제를 넣었어요!' },
            { short: '3. 문 닫기', action: '🚪 열린 세탁기 유리문을 눌러 꼭 닫기', doneMsg: '딸깍! 세탁기 문이 안전하게 잠겼어요!' },
            { short: '4. 시작 버튼', action: '▶️ 초록색 시작 버튼을 눌러 빨래 시작하기', doneMsg: '물이 차오르며 표준 코스 세탁이 시작되었어요!' }
          ],
          buildSvg() {
            return (
              `<svg id="activeSimSvg" class="sim-svg" viewBox="0 0 680 420" xmlns="http://www.w3.org/2000/svg">` +
              `  <defs>` +
              `    <linearGradient id="wmBody" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#e2e8f0"/></linearGradient>` +
              `    <linearGradient id="wmRim" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#cbd5e1"/><stop offset="50%" stop-color="#64748b"/><stop offset="100%" stop-color="#94a3b8"/></linearGradient>` +
              `    <clipPath id="drumClip"><circle cx="348" cy="252" r="66"/></clipPath>` +
              `  </defs>` +
              `  <rect width="680" height="420" rx="22" fill="#e0f2fe"/>` +
              `  <!-- Floor line -->` +
              `  <rect x="0" y="362" width="680" height="58" fill="#cbd5e1"/>` +
              `  <!-- Washer Cabinet -->` +
              `  <rect x="206" y="30" width="284" height="338" rx="22" fill="url(#wmBody)" stroke="#334155" stroke-width="5"/>` +
              `  <line x1="206" y1="116" x2="490" y2="116" stroke="#475569" stroke-width="4"/>` +
              `  <!-- Pull-out Detergent Drawer -->` +
              `  <g id="washerDrawer" class="sim-part" style="transform:translateX(0px);">` +
              `    <rect x="224" y="48" width="84" height="46" rx="10" fill="#e0f2fe" stroke="#0284c7" stroke-width="3.5"/>` +
              `    <rect id="washerSudsFill" class="sim-part" x="230" y="64" width="72" height="24" rx="6" fill="#38bdf8" opacity="0"/>` +
              `    <text x="266" y="76" font-size="14" font-weight="bold" fill="#0369a1" text-anchor="middle">세제통</text>` +
              `  </g>` +
              `  <!-- Digital LED Screen -->` +
              `  <rect x="322" y="48" width="104" height="46" rx="10" fill="#0f172a" stroke="#475569" stroke-width="3"/>` +
              `  <text id="washerLedText" x="374" y="77" font-size="15" font-weight="bold" fill="#38bdf8" text-anchor="middle">대기 중</text>` +
              `  <!-- Start Button -->` +
              `  <circle cx="458" cy="72" r="22" fill="#22c55e" stroke="#14532d" stroke-width="4"/>` +
              `  <polygon points="452,62 468,72 452,82" fill="#ffffff"/>` +
              `  <!-- Stainless Inner Drum -->` +
              `  <circle cx="348" cy="252" r="84" fill="url(#wmRim)" stroke="#334155" stroke-width="5"/>` +
              `  <circle cx="348" cy="252" r="66" fill="#1e293b"/>` +
              `  <!-- Drum Clipped Contents (Tumbling clothes + Rising Water + Bubbles) -->` +
              `  <g clip-path="url(#drumClip)">` +
              `    <g id="washerDrumSpin">` +
              `      <!-- Stainless drum paddles -->` +
              `      <rect x="342" y="186" width="12" height="24" rx="4" fill="#64748b"/>` +
              `      <rect x="342" y="294" width="12" height="24" rx="4" fill="#64748b"/>` +
              `      <rect x="282" y="246" width="24" height="12" rx="4" fill="#64748b"/>` +
              `      <!-- Clothes inside drum (fade in when bundle enters!) -->` +
              `      <g id="washerClothesInside" class="sim-part" opacity="0">` +
              `        <circle cx="326" cy="268" r="24" fill="#3b82f6" stroke="#1e3a8a" stroke-width="3"/>` +
              `        <circle cx="368" cy="264" r="22" fill="#fb923c" stroke="#9a3412" stroke-width="3"/>` +
              `        <circle cx="348" cy="236" r="20" fill="#ffffff" stroke="#64748b" stroke-width="3"/>` +
              `      </g>` +
              `    </g>` +
              `    <!-- Rising Blue Water Wave -->` +
              `    <g id="washerWater" class="sim-water-level" style="transform:scaleY(0); opacity:0;">` +
              `      <path d="M276 232 Q312 216 348 232 Q384 248 420 232 L420 326 L276 326 Z" fill="#38bdf8" opacity="0.62"/>` +
              `      <circle cx="318" cy="240" r="8" fill="#ffffff" class="sim-bubble-rise"/>` +
              `      <circle cx="352" cy="226" r="10" fill="#ffffff" class="sim-bubble-rise" style="animation-delay:0.4s;"/>` +
              `      <circle cx="380" cy="248" r="7" fill="#ffffff" class="sim-bubble-rise" style="animation-delay:0.8s;"/>` +
              `    </g>` +
              `  </g>` +
              `  <!-- Hinged Circular Glass Door (swings smoothly shut from scaleX(0.28) to scaleX(1)!) -->` +
              `  <g id="washerDoor" class="sim-part" style="transform-origin:264px 252px; transform:scaleX(0.28);">` +
              `    <circle cx="348" cy="252" r="84" fill="rgba(186,230,253,0.28)" stroke="#475569" stroke-width="10"/>` +
              `    <path d="M306 212 Q336 196 364 206" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.7"/>` +
              `    <rect x="414" y="232" width="14" height="40" rx="6" fill="#334155"/>` +
              `  </g>` +
              `  <!-- Left Woven Laundry Basket + Moving Garment Bundle -->` +
              `  <g>` +
              `    <path d="M32 272 L176 272 L160 364 L48 364 Z" fill="#fde68a" stroke="#92400e" stroke-width="4.5" stroke-linejoin="round"/>` +
              `    <line x1="42" y1="302" x2="166" y2="302" stroke="#d97706" stroke-width="3"/>` +
              `    <line x1="46" y1="332" x2="162" y2="332" stroke="#d97706" stroke-width="3"/>` +
              `    <text x="104" y="352" font-size="15" font-weight="bold" fill="#78350f" text-anchor="middle">빨래 바구니</text>` +
              `  </g>` +
              `  <g id="laundryBundle" class="sim-part" style="transform:translate(0px,0px) scale(1);">` +
              `    <path d="M48 272 Q76 214 106 232 Q134 214 160 272 Z" fill="#3b82f6" stroke="#1e3a8a" stroke-width="3.5"/>` +
              `    <path d="M78 272 Q108 228 148 272 Z" fill="#fb923c" stroke="#9a3412" stroke-width="3"/>` +
              `  </g>` +
              `  <!-- Right Detergent Bottle + Animated Pouring Stream -->` +
              `  <path id="detergentStream" class="sim-part-fast" d="M312 106 Q284 96 268 78" fill="none" stroke="#38bdf8" stroke-width="10" stroke-linecap="round" opacity="0"/>` +
              `  <g id="detergentBottle" class="sim-part" style="transform-origin:580px 280px; transform:translate(0px,0px) rotate(0deg);">` +
              `    <rect x="540" y="218" width="84" height="146" rx="20" fill="#2563eb" stroke="#1e3a8a" stroke-width="4.5"/>` +
              `    <path d="M624 248 Q646 248 646 284 Q646 318 624 318" fill="none" stroke="#1e3a8a" stroke-width="10" stroke-linecap="round"/>` +
              `    <rect x="562" y="192" width="40" height="28" rx="8" fill="#facc15" stroke="#92400e" stroke-width="3.5"/>` +
              `    <rect x="554" y="264" width="56" height="44" rx="10" fill="#ffffff"/>` +
              `    <text x="582" y="292" font-size="18" font-weight="bold" fill="#1e3a8a" text-anchor="middle">세제</text>` +
              `  </g>` +
              self.buildSimHotspot('hsWm0', 104, 248, '1. 빨래 넣기', '<path d="M154 226 Q216 184 268 224" fill="none" stroke="#ea580c" stroke-width="8" stroke-linecap="round" class="sim-float-arrow"/><polygon points="282,234 256,228 272,212" fill="#ea580c"/>') +
              self.buildSimHotspot('hsWm1', 582, 260, '2. 세제 붓기', '<path d="M542 192 Q450 86 324 80" fill="none" stroke="#0284c7" stroke-width="8" stroke-linecap="round" class="sim-float-arrow"/>') +
              self.buildSimHotspot('hsWm2', 348, 252, '3. 세탁기 문 닫기', '') +
              self.buildSimHotspot('hsWm3', 458, 72, '4. 시작 버튼 ▶', '') +
              `  <g id="wmCompleteBadge" class="sim-part" opacity="0">` +
              `    <rect x="214" y="368" width="268" height="44" rx="22" fill="#15803d"/>` +
              `    <text x="348" y="397" font-size="20" font-weight="bold" fill="#ffffff" text-anchor="middle">✨ 세탁기 가동 시작 완성!</text>` +
              `  </g>` +
              `</svg>`
            );
          },
          applyStep(svgEl, step) {
            const bundle = svgEl.querySelector('#laundryBundle');
            const inside = svgEl.querySelector('#washerClothesInside');
            const drawer = svgEl.querySelector('#washerDrawer');
            const suds = svgEl.querySelector('#washerSudsFill');
            const bottle = svgEl.querySelector('#detergentBottle');
            const stream = svgEl.querySelector('#detergentStream');
            const door = svgEl.querySelector('#washerDoor');
            const water = svgEl.querySelector('#washerWater');
            const drum = svgEl.querySelector('#washerDrumSpin');
            const led = svgEl.querySelector('#washerLedText');

            // Step 1: laundry arcs into drum
            bundle.style.transform = step >= 1 ? 'translate(238px,-10px) scale(0.55)' : 'translate(0px,0px) scale(1)';
            bundle.style.opacity = step >= 1 ? '0' : '1';
            inside.style.opacity = step >= 1 ? '1' : '0';

            // Step 2: detergent tilts & pours into open drawer
            drawer.style.transform = step === 2 ? 'translateX(-14px)' : 'translateX(0px)';
            suds.style.opacity = step >= 2 ? '1' : '0';
            bottle.style.transform = step === 2 ? 'translate(-235px,-155px) rotate(-52deg)' : 'translate(0px,0px) rotate(0deg)';
            stream.style.opacity = step === 2 ? '1' : '0';

            // Step 3: hinged glass door swings shut
            door.style.transform = step >= 3 ? 'scaleX(1)' : 'scaleX(0.28)';

            // Step 4: water rises + continuous 360 tumble
            water.style.transform = step >= 4 ? 'scaleY(1)' : 'scaleY(0)';
            water.style.opacity = step >= 4 ? '1' : '0';
            drum.classList.toggle('sim-spin-drum', step >= 4);

            const ledMsgs = ['1. 빨래 대기', '2. 세제 투입', '3. 문 열림', '4. 준비 완료', '표준 42분 ▶'];
            led.textContent = ledMsgs[Math.min(step, 4)];
            led.setAttribute('fill', step >= 4 ? '#4ade80' : '#38bdf8');

            self.setHotspotVisible(svgEl, 'hsWm0', step === 0);
            self.setHotspotVisible(svgEl, 'hsWm1', step === 1);
            self.setHotspotVisible(svgEl, 'hsWm2', step === 2);
            self.setHotspotVisible(svgEl, 'hsWm3', step === 3);
            svgEl.querySelector('#wmCompleteBadge').style.opacity = step >= 4 ? '1' : '0';
          }
        },

        /* ==============================================================
           5. 신발 바르게 신기 3단계 (짝 교차 슬라이드 → 구둣주걱 발 넣기 → 찍찍이 스윙)
           ============================================================== */
        'shoe-wear': {
          name: '신발 바르게 신기',
          soundPerStep: ['swoosh', 'swoosh', 'velcro'],
          steps: [
            { short: '1. 왼·오 맞추기', action: '🔄 반대로 놓인 신발을 눌러 왼발·오른발 바르게 맞추기', doneMsg: '짝 맞추기 완료! 안쪽 곡선이 마주 보게 놓았어요!' },
            { short: '2. 뒤축 받쳐 신기', action: '🦶 구둣주걱으로 뒤축을 받치고 발을 쏙 넣기', doneMsg: '뒤축이 구겨지지 않고 발이 편하게 들어갔어요!' },
            { short: '3. 찍찍이 붙이기', action: '✨ 노란 찍찍이(벨크로)를 눌러 꼭 붙이기', doneMsg: '찍! 찍찍이까지 단단히 붙여 안전하게 신었어요!' }
          ],
          buildSvg() {
            return (
              `<svg id="activeSimSvg" class="sim-svg" viewBox="0 0 680 420" xmlns="http://www.w3.org/2000/svg">` +
              `  <defs>` +
              `    <linearGradient id="shoeBlu" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/></linearGradient>` +
              `    <linearGradient id="sockG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#e2e8f0"/></linearGradient>` +
              `  </defs>` +
              `  <rect width="680" height="420" rx="22" fill="#fffbeb"/>` +
              `  <!-- SCENE A (Step 0): Anatomically accurate Top-down pair that smoothly swaps into right order -->` +
              `  <g id="shoeSceneA" class="sim-part" opacity="1">` +
              `    <!-- True Left Shoe (big toe & concave arch on RIGHT/inner side; starts on RIGHT at +206px, glides to LEFT at 0!) -->` +
              `    <g id="pairLeftShoe" class="sim-part" style="transform:translateX(206px);">` +
              `      <path d="M260 58 C286 66 292 98 288 128 C282 164 262 184 264 214 C266 242 276 262 272 284 C266 314 216 316 206 286 C194 248 182 200 186 154 C190 98 224 50 260 58 Z" fill="#ffffff" stroke="#1e3a8a" stroke-width="4.5" stroke-linejoin="round"/>` +
              `      <path d="M258 66 C278 74 282 102 278 130 C272 162 256 182 258 212 C260 238 268 258 264 278 C258 304 222 306 213 280 C202 246 192 202 195 156 C199 106 228 60 258 66 Z" fill="url(#shoeBlu)" stroke="#1e3a8a" stroke-width="3.5" stroke-linejoin="round"/>` +
              `      <path d="M204 116 C214 76 236 62 258 66 C274 72 280 90 279 110 Q244 98 204 116 Z" fill="#f8fafc" stroke="#1e3a8a" stroke-width="3"/>` +
              `      <line x1="218" y1="132" x2="262" y2="146" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>` +
              `      <line x1="262" y1="132" x2="218" y2="146" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>` +
              `      <line x1="217" y1="156" x2="258" y2="170" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>` +
              `      <line x1="258" y1="156" x2="217" y2="170" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>` +
              `      <path d="M214 194 C236 186 254 190 257 212 C260 240 262 270 242 284 C222 292 210 266 209 232 C208 210 208 200 214 194 Z" fill="#1e3a8a"/>` +
              `      <path d="M220 202 C236 196 248 200 250 216 C252 240 254 264 239 276 C224 282 216 262 215 234 C214 216 216 206 220 202 Z" fill="#eff6ff"/>` +
              `      <circle cx="235" cy="238" r="18" fill="#16a34a"/>` +
              `      <text x="235" y="244" font-size="16" font-weight="700" fill="#ffffff" text-anchor="middle">왼</text>` +
              `    </g>` +
              `    <!-- True Right Shoe (exact horizontal mirror across x=340; starts on LEFT at -206px, glides to RIGHT at 0!) -->` +
              `    <g id="pairRightShoe" class="sim-part" style="transform:translateX(-206px);">` +
              `      <path d="M420 58 C394 66 388 98 392 128 C398 164 418 184 416 214 C414 242 404 262 408 284 C414 314 464 316 474 286 C486 248 498 200 494 154 C490 98 456 50 420 58 Z" fill="#ffffff" stroke="#1e3a8a" stroke-width="4.5" stroke-linejoin="round"/>` +
              `      <path d="M422 66 C402 74 398 102 402 130 C408 162 424 182 422 212 C420 238 412 258 416 278 C422 304 458 306 467 280 C478 246 488 202 485 156 C481 106 452 60 422 66 Z" fill="url(#shoeBlu)" stroke="#1e3a8a" stroke-width="3.5" stroke-linejoin="round"/>` +
              `      <path d="M476 116 C466 76 444 62 422 66 C406 72 400 90 401 110 Q436 98 476 116 Z" fill="#f8fafc" stroke="#1e3a8a" stroke-width="3"/>` +
              `      <line x1="462" y1="132" x2="418" y2="146" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>` +
              `      <line x1="418" y1="132" x2="462" y2="146" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>` +
              `      <line x1="463" y1="156" x2="422" y2="170" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>` +
              `      <line x1="422" y1="156" x2="463" y2="170" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>` +
              `      <path d="M466 194 C444 186 426 190 423 212 C420 240 418 270 438 284 C458 292 470 266 471 232 C472 210 472 200 466 194 Z" fill="#1e3a8a"/>` +
              `      <path d="M460 202 C444 196 432 200 430 216 C428 240 426 264 441 276 C456 282 464 262 465 234 C466 216 464 206 460 202 Z" fill="#eff6ff"/>` +
              `      <circle cx="445" cy="238" r="18" fill="#ea580c"/>` +
              `      <text x="445" y="244" font-size="16" font-weight="700" fill="#ffffff" text-anchor="middle">오</text>` +
              `    </g>` +
              `    <text id="pairStatusLbl" x="340" y="366" font-size="19" font-weight="700" fill="#dc2626" text-anchor="middle">⚠️ 짝이 반대로 놓였어요! 눌러서 바르게 바꾸세요</text>` +
              `  </g>` +
              `  <!-- SCENE B (Steps 1, 2, 3): Detailed Side Profile Sneaker + Shoehorn + Foot + Velcro Straps -->` +
              `  <g id="shoeSceneB" class="sim-part" opacity="0" style="pointer-events:none;">` +
              `    <!-- Animated Socked Foot gliding smoothly into shoe! -->` +
              `    <g id="shoeFoot" class="sim-part" style="transform:translate(-34px,-118px) rotate(-14deg);">` +
              `      <path d="M214 48 L292 48 L292 178 Q294 218 368 228 L422 234 Q444 242 436 266 L216 266 Q196 254 206 200 Z" fill="url(#sockG)" stroke="#475569" stroke-width="4" stroke-linejoin="round"/>` +
              `      <!-- Sock stripes -->` +
              `      <line x1="216" y1="86" x2="290" y2="86" stroke="#2563eb" stroke-width="7"/>` +
              `      <line x1="216" y1="102" x2="290" y2="102" stroke="#2563eb" stroke-width="7"/>` +
              `    </g>` +
              `    <!-- Green Shoehorn protecting the heel counter -->` +
              `    <g id="shoeHorn" class="sim-part" style="transform:translate(-20px,-74px); opacity:0.95;">` +
              `      <path d="M188 106 Q198 186 192 266" fill="none" stroke="#16a34a" stroke-width="18" stroke-linecap="round"/>` +
              `      <circle cx="188" cy="96" r="10" fill="#15803d"/>` +
              `      <text x="148" y="138" font-size="14" font-weight="bold" fill="#15803d" text-anchor="middle">구둣주걱</text>` +
              `    </g>` +
              `    <!-- Detailed Sneaker Side Silhouette -->` +
              `    <path d="M156 242 L226 168 L322 174 L406 232 L528 248 Q556 260 548 298 L148 298 Q138 270 156 242 Z" fill="url(#shoeBlu)" stroke="#0369a1" stroke-width="5" stroke-linejoin="round"/>` +
              `    <!-- Reinforced Heel Counter Panel -->` +
              `    <path d="M156 242 L226 168 L244 210 L226 298 L148 298 Q138 270 156 242 Z" fill="#0284c7" stroke="#0369a1" stroke-width="3.5"/>` +
              `    <!-- Sculpted White Midsole & Tread -->` +
              `    <rect x="142" y="294" width="414" height="32" rx="14" fill="#ffffff" stroke="#0369a1" stroke-width="4.5"/>` +
              `    <path d="M156 326 L542 326" stroke="#334155" stroke-width="7" stroke-dasharray="16 8"/>` +
              `    <!-- Two Animated Velcro Straps (sweep down cleanly on step 3!) -->` +
              `    <g id="velcroStrap1" class="sim-part" style="transform-origin:314px 194px; transform:rotate(-44deg);">` +
              `      <rect x="304" y="180" width="112" height="28" rx="12" fill="#facc15" stroke="#b45309" stroke-width="4"/>` +
              `      <line x1="382" y1="186" x2="382" y2="202" stroke="#b45309" stroke-width="3"/>` +
              `    </g>` +
              `    <g id="velcroStrap2" class="sim-part" style="transform-origin:356px 220px; transform:rotate(-38deg);">` +
              `      <rect x="346" y="206" width="110" height="28" rx="12" fill="#facc15" stroke="#b45309" stroke-width="4"/>` +
              `      <line x1="422" y1="212" x2="422" y2="228" stroke="#b45309" stroke-width="3"/>` +
              `    </g>` +
              `  </g>` +
              self.buildSimHotspot('hsShoe0', 340, 196, '1. 왼·오 바르게 바꾸기', '<text x="340" y="138" font-size="34" fill="#ea580c" text-anchor="middle">⇄</text>') +
              self.buildSimHotspot('hsShoe1', 194, 186, '2. 뒤축 받치고 발 넣기', '<line x1="252" y1="126" x2="252" y2="188" stroke="#16a34a" stroke-width="9" stroke-linecap="round" class="sim-float-arrow"/><polygon points="252,204 236,178 268,178" fill="#16a34a"/>') +
              self.buildSimHotspot('hsShoe2', 392, 184, '3. 찍찍이 꼭 붙이기', '<path d="M428 134 Q456 172 426 210" fill="none" stroke="#ea580c" stroke-width="8" stroke-linecap="round" class="sim-float-arrow"/>') +
              `  <g id="shoeCompleteBadge" class="sim-part" opacity="0">` +
              `    <text x="114" y="140" font-size="40" fill="#f59e0b" class="sim-sparkle">✦</text>` +
              `    <text x="556" y="140" font-size="40" fill="#16a34a" class="sim-sparkle">✦</text>` +
              `    <rect x="208" y="358" width="264" height="44" rx="22" fill="#15803d"/>` +
              `    <text x="340" y="387" font-size="20" font-weight="bold" fill="#ffffff" text-anchor="middle">✨ 신발 바르게 신기 완성!</text>` +
              `  </g>` +
              `</svg>`
            );
          },
          applyStep(svgEl, step) {
            const sceneA = svgEl.querySelector('#shoeSceneA');
            const sceneB = svgEl.querySelector('#shoeSceneB');
            const pairL = svgEl.querySelector('#pairLeftShoe');
            const pairR = svgEl.querySelector('#pairRightShoe');
            const pairLbl = svgEl.querySelector('#pairStatusLbl');
            const foot = svgEl.querySelector('#shoeFoot');
            const horn = svgEl.querySelector('#shoeHorn');
            const v1 = svgEl.querySelector('#velcroStrap1');
            const v2 = svgEl.querySelector('#velcroStrap2');

            if (step === 0) {
              sceneA.style.opacity = '1';
              sceneB.style.opacity = '0';
              pairL.style.transform = 'translateX(206px)';
              pairR.style.transform = 'translateX(-206px)';
              pairLbl.textContent = '⚠️ 짝이 반대로 놓였어요! 눌러서 바르게 바꾸세요';
              pairLbl.setAttribute('fill', '#dc2626');
              foot.style.transform = 'translate(-34px,-118px) rotate(-14deg)';
              horn.style.transform = 'translate(-20px,-74px)';
              horn.style.opacity = '0.95';
              v1.style.transform = 'rotate(-44deg)';
              v2.style.transform = 'rotate(-38deg)';
            } else if (step === 1) {
              // First visibly slide the pair together, then smoothly crossfade to side shoe + hotspot!
              pairL.style.transform = 'translateX(0px)';
              pairR.style.transform = 'translateX(0px)';
              pairLbl.textContent = '✅ 안쪽 곡선이 마주 보게 바르게 놓았어요!';
              pairLbl.setAttribute('fill', '#15803d');
              self.setHotspotVisible(svgEl, 'hsShoe0', false);
              self.setHotspotVisible(svgEl, 'hsShoe1', false);
              self.setHotspotVisible(svgEl, 'hsShoe2', false);
              foot.style.transform = 'translate(-34px,-118px) rotate(-14deg)';
              horn.style.transform = 'translate(0px,0px)';
              horn.style.opacity = '1';
              v1.style.transform = 'rotate(-44deg)';
              v2.style.transform = 'rotate(-38deg)';
              setTimeout(() => {
                if (self.qState.simStep === 1 && document.body.contains(svgEl)) {
                  sceneA.style.opacity = '0';
                  sceneB.style.opacity = '1';
                  self.setHotspotVisible(svgEl, 'hsShoe1', true);
                }
              }, 720);
              svgEl.querySelector('#shoeCompleteBadge').style.opacity = '0';
              return;
            } else if (step === 2) {
              sceneA.style.opacity = '0';
              sceneB.style.opacity = '1';
              foot.style.transform = 'translate(0px,0px) rotate(0deg)';
              horn.style.transform = 'translate(-18px,-92px)';
              horn.style.opacity = '0.25';
              v1.style.transform = 'rotate(-44deg)';
              v2.style.transform = 'rotate(-38deg)';
            } else {
              sceneA.style.opacity = '0';
              sceneB.style.opacity = '1';
              foot.style.transform = 'translate(0px,0px) rotate(0deg)';
              horn.style.opacity = '0';
              v1.style.transform = 'rotate(20deg)';
              v2.style.transform = 'rotate(20deg)';
            }

            self.setHotspotVisible(svgEl, 'hsShoe0', step === 0);
            self.setHotspotVisible(svgEl, 'hsShoe1', step === 1);
            self.setHotspotVisible(svgEl, 'hsShoe2', step === 2);
            svgEl.querySelector('#shoeCompleteBadge').style.opacity = step >= 3 ? '1' : '0';
          }
        },

        /* ==============================================================
           6. 신발끈 묶기 4단계 (LaceMaster 스타일 stroke-dashoffset 연속 끈 그리기)
           ============================================================== */
        'shoelace-tie': {
          name: '신발끈 묶기 4단계',
          soundPerStep: ['swoosh', 'swoosh', 'swoosh', 'success'],
          steps: [
            { short: '1. X자 교차', action: '❌ 빨간·노란 끈을 눌러 X자로 교차해 한 번 묶기', doneMsg: '1단계 완료! 양쪽 끈을 X자로 교차해 첫 매듭을 묶었어요!' },
            { short: '2. 고리 만들기', action: '🐰 빨간 끈을 눌러 동그란 토끼 귀 고리 만들기', doneMsg: '2단계 완료! 왼쪽 빨간 끈으로 토끼 귀 고리를 만들었어요!' },
            { short: '3. 반대 끈 감기', action: '🔄 노란 끈을 눌러 고리 바깥을 감아 구멍에 넣기', doneMsg: '3단계 완료! 노란 끈으로 감아 새 리본 고리를 꺼냈어요!' },
            { short: '4. 양쪽 당기기', action: '🎀 양쪽 리본 고리를 당겨 단단한 매듭 완성하기', doneMsg: '4단계 완성! 풀리지 않게 예쁜 신발끈 리본을 묶었어요!' }
          ],
          buildSvg() {
            return (
              `<svg id="activeSimSvg" class="sim-svg" viewBox="0 0 680 420" xmlns="http://www.w3.org/2000/svg">` +
              `  <defs>` +
              `    <linearGradient id="vampG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#dbeafe"/><stop offset="100%" stop-color="#93c5fd"/></linearGradient>` +
              `    <filter id="laceSh" x="-10%" y="-10%" width="125%" height="125%"><feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#1e293b" flood-opacity="0.22"/></filter>` +
              `  </defs>` +
              `  <rect width="680" height="420" rx="22" fill="#f0fdf4"/>` +
              `  <!-- Detailed Top-Down Sneaker Front Vamp & Eyestay -->` +
              `  <rect x="192" y="28" width="296" height="332" rx="84" fill="url(#vampG)" stroke="#1e3a8a" stroke-width="5.5"/>` +
              `  <!-- White Rubber Toe Cap -->` +
              `  <path d="M214 318 Q340 374 466 318 L458 336 Q340 384 222 336 Z" fill="#ffffff" stroke="#1e3a8a" stroke-width="4"/>` +
              `  <!-- Padded Tongue -->` +
              `  <rect x="252" y="54" width="176" height="256" rx="44" fill="#eff6ff" stroke="#60a5fa" stroke-width="3.5"/>` +
              `  <!-- Stitched Eyestay Flaps -->` +
              `  <path d="M216 116 L266 116 L266 306 L216 296 Z" fill="#bfdbfe" stroke="#1e3a8a" stroke-width="3.5" stroke-linejoin="round"/>` +
              `  <path d="M464 116 L414 116 L414 306 L464 296 Z" fill="#bfdbfe" stroke="#1e3a8a" stroke-width="3.5" stroke-linejoin="round"/>` +
              `  <!-- 6 Metallic Grommet Eyelets -->` +
              `  <g fill="#0f172a" stroke="#ffffff" stroke-width="3.5">` +
              `    <circle cx="248" cy="156" r="11"/><circle cx="432" cy="156" r="11"/>` +
              `    <circle cx="248" cy="222" r="11"/><circle cx="432" cy="222" r="11"/>` +
              `    <circle cx="248" cy="284" r="11"/><circle cx="432" cy="284" r="11"/>` +
              `  </g>` +
              `  <!-- Lower Pre-laced Crisscross Laces -->` +
              `  <g stroke-linecap="round" filter="url(#laceSh)">` +
              `    <line x1="248" y1="284" x2="432" y2="222" stroke="#dc2626" stroke-width="13"/>` +
              `    <line x1="432" y1="284" x2="248" y2="222" stroke="#d97706" stroke-width="13"/>` +
              `    <line x1="248" y1="222" x2="432" y2="156" stroke="#dc2626" stroke-width="13" opacity="0.45"/>` +
              `    <line x1="432" y1="222" x2="248" y2="156" stroke="#d97706" stroke-width="13" opacity="0.45"/>` +
              `  </g>` +
              `  <!-- STEP 0: Loose Untied Laces -->` +
              `  <g id="laceStep0" class="sim-part" filter="url(#laceSh)" opacity="1">` +
              `    <path d="M248 156 Q192 132 146 84" fill="none" stroke="#dc2626" stroke-width="16" stroke-linecap="round"/>` +
              `    <path d="M248 156 Q192 132 146 84" fill="none" stroke="#fca5a5" stroke-width="4" stroke-dasharray="7 7"/>` +
              `    <line x1="146" y1="84" x2="132" y2="70" stroke="#ffffff" stroke-width="12" stroke-linecap="round"/>` +
              `    <path d="M432 156 Q488 132 534 84" fill="none" stroke="#d97706" stroke-width="16" stroke-linecap="round"/>` +
              `    <path d="M432 156 Q488 132 534 84" fill="none" stroke="#fde047" stroke-width="4" stroke-dasharray="7 7"/>` +
              `    <line x1="534" y1="84" x2="548" y2="70" stroke="#ffffff" stroke-width="12" stroke-linecap="round"/>` +
              `  </g>` +
              `  <!-- STEP 1: X-Cross & Overhand Base Knot (continuous stroke-dashoffset draw!) -->` +
              `  <g id="laceStep1" class="sim-part" filter="url(#laceSh)" opacity="0">` +
              `    <path id="laceX1" class="sim-lace-draw" d="M248 156 L340 184 L488 112" fill="none" stroke="#d97706" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>` +
              `    <path id="laceX2" class="sim-lace-draw" d="M432 156 L340 184 L192 112" fill="none" stroke="#dc2626" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>` +
              `    <ellipse cx="340" cy="184" rx="25" ry="15" fill="#f59e0b" stroke="#92400e" stroke-width="4"/>` +
              `  </g>` +
              `  <!-- STEP 2: Left Red Rabbit-Ear Loop -->` +
              `  <g id="laceStep2" class="sim-part" filter="url(#laceSh)" opacity="0">` +
              `    <path id="laceRedLoop" class="sim-lace-draw" d="M332 182 C232 152 212 62 276 52 C332 44 338 136 336 180" fill="none" stroke="#dc2626" stroke-width="16" stroke-linecap="round"/>` +
              `    <path d="M348 184 Q438 178 504 134" fill="none" stroke="#d97706" stroke-width="16" stroke-linecap="round"/>` +
              `    <ellipse cx="340" cy="184" rx="25" ry="15" fill="#f59e0b" stroke="#92400e" stroke-width="4"/>` +
              `  </g>` +
              `  <!-- STEP 3: Yellow Lace Wrapping Around Red Loop & Emerging Second Loop -->` +
              `  <g id="laceStep3" class="sim-part" filter="url(#laceSh)" opacity="0">` +
              `    <path d="M332 182 C232 152 212 62 276 52 C332 44 338 136 336 180" fill="none" stroke="#dc2626" stroke-width="16" stroke-linecap="round"/>` +
              `    <path id="laceYellowWrap" class="sim-lace-draw" d="M348 184 C432 172 442 108 352 122 C298 130 308 174 374 182 C434 190 456 138 398 132" fill="none" stroke="#d97706" stroke-width="16" stroke-linecap="round"/>` +
              `    <ellipse cx="340" cy="184" rx="24" ry="15" fill="#fbbf24" stroke="#92400e" stroke-width="4"/>` +
              `  </g>` +
              `  <!-- STEP 4: Final Symmetrical Bow (smoothly pulls wide & tight!) -->` +
              `  <g id="laceStep4" class="sim-part" filter="url(#laceSh)" style="transform-origin:340px 180px; transform:scaleX(0.72); opacity:0;">` +
              `    <path d="M330 174 C196 106 184 206 266 216 C310 220 328 192 332 182" fill="none" stroke="#dc2626" stroke-width="17" stroke-linecap="round"/>` +
              `    <path d="M330 174 C196 106 184 206 266 216 C310 220 328 192 332 182" fill="none" stroke="#fca5a5" stroke-width="4" stroke-dasharray="7 7"/>` +
              `    <path d="M350 174 C484 106 496 206 414 216 C370 220 352 192 348 182" fill="none" stroke="#d97706" stroke-width="17" stroke-linecap="round"/>` +
              `    <path d="M350 174 C484 106 496 206 414 216 C370 220 352 192 348 182" fill="none" stroke="#fde047" stroke-width="4" stroke-dasharray="7 7"/>` +
              `    <!-- Hanging tails with white aglet tips -->` +
              `    <path d="M330 188 L278 274" stroke="#dc2626" stroke-width="13" stroke-linecap="round"/>` +
              `    <line x1="278" y1="274" x2="268" y2="290" stroke="#ffffff" stroke-width="10" stroke-linecap="round"/>` +
              `    <path d="M350 188 L402 274" stroke="#d97706" stroke-width="13" stroke-linecap="round"/>` +
              `    <line x1="402" y1="274" x2="412" y2="290" stroke="#ffffff" stroke-width="10" stroke-linecap="round"/>` +
              `    <circle cx="340" cy="180" r="22" fill="#fbbf24" stroke="#92400e" stroke-width="4.5"/>` +
              `  </g>` +
              `  <!-- Step Hotspots -->` +
              self.buildSimHotspot('hsLace0', 340, 166, '1단계: X자 교차 묶기', '<text x="340" y="114" font-size="34" font-weight="bold" fill="#dc2626" text-anchor="middle">✕</text>') +
              self.buildSimHotspot('hsLace1', 238, 126, '2단계: 토끼 귀 고리', '<text x="238" y="76" font-size="30" text-anchor="middle">🐰</text>') +
              self.buildSimHotspot('hsLace2', 442, 152, '3단계: 반대 끈 감기', '<path d="M446 98 Q384 58 336 92" fill="none" stroke="#2563eb" stroke-width="8" stroke-linecap="round" class="sim-float-arrow"/><polygon points="322,102 336,80 348,98" fill="#2563eb"/>') +
              self.buildSimHotspot('hsLace3', 340, 180, '4단계: 양쪽 당기기', '<line x1="230" y1="176" x2="152" y2="176" stroke="#16a34a" stroke-width="10" stroke-linecap="round"/><polygon points="132,176 160,160 160,192" fill="#16a34a"/><line x1="450" y1="176" x2="528" y2="176" stroke="#16a34a" stroke-width="10" stroke-linecap="round"/><polygon points="548,176 520,160 520,192" fill="#16a34a"/>') +
              `  <g id="laceCompleteBadge" class="sim-part" opacity="0">` +
              `    <text x="128" y="136" font-size="42" fill="#f59e0b" class="sim-sparkle">✦</text>` +
              `    <text x="536" y="136" font-size="42" fill="#16a34a" class="sim-sparkle">✦</text>` +
              `    <rect x="200" y="366" width="280" height="44" rx="22" fill="#15803d"/>` +
              `    <text x="340" y="395" font-size="20" font-weight="bold" fill="#ffffff" text-anchor="middle">🎀 신발끈 리본 묶기 완성!</text>` +
              `  </g>` +
              `</svg>`
            );
          },
          applyStep(svgEl, step) {
            for (let i = 0; i <= 4; i++) {
              const g = svgEl.querySelector(`#laceStep${i}`);
              if (g) g.style.opacity = i === step ? '1' : '0';
            }

            // Trigger continuous stroke-dashoffset drawing animations!
            const x1 = svgEl.querySelector('#laceX1');
            const x2 = svgEl.querySelector('#laceX2');
            const redLoop = svgEl.querySelector('#laceRedLoop');
            const yelWrap = svgEl.querySelector('#laceYellowWrap');
            const bow = svgEl.querySelector('#laceStep4');

            x1.classList.toggle('drawn', step >= 1);
            x2.classList.toggle('drawn', step >= 1);
            redLoop.classList.toggle('drawn', step >= 2);
            yelWrap.classList.toggle('drawn', step >= 3);

            if (step === 4) {
              bow.style.transform = 'scaleX(0.72)';
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  bow.style.transform = 'scaleX(1.04)';
                });
              });
            } else {
              bow.style.transform = 'scaleX(0.72)';
            }

            self.setHotspotVisible(svgEl, 'hsLace0', step === 0);
            self.setHotspotVisible(svgEl, 'hsLace1', step === 1);
            self.setHotspotVisible(svgEl, 'hsLace2', step === 2);
            self.setHotspotVisible(svgEl, 'hsLace3', step === 3);
            svgEl.querySelector('#laceCompleteBadge').style.opacity = step >= 4 ? '1' : '0';
          }
        }
      };

      return specs[simId] || specs['tshirt-fold'];
    },

    /**
     * Persistent SVG Mount + In-Place Continuous Transition Updates
     * (단계가 바뀔 때 SVG를 통째로 갈아끼우지 않고, 같은 SVG 안에서 부드럽게 움직입니다!)
     */
    renderInteractiveActivity(q) {
      const container = document.getElementById('activityInteractiveArea');
      if (!container) return;

      const spec = this.getInteractiveSimSpec(q.simId);
      this._simState = { zipProgress: 0, mountedSimId: q.simId };

      container.innerHTML =
        `<div class="sim-split-layout">` +
        `  <div id="simStageCard" class="sim-stage-card">${spec.buildSvg()}</div>` +
        `  <div class="sim-side-panel">` +
        `    <div id="simStepper" class="sim-step-list"></div>` +
        `    <div class="sim-guide-card">` +
        `      <div id="simInstructionText" class="sim-instruction-text"></div>` +
        `      <div id="simLiveFeedback" class="sim-live-feedback neutral">반짝이는 주황색 부분이나 아래 파란 버튼을 눌러 보세요!</div>` +
        `    </div>` +
        `    <div class="sim-action-stack">` +
        `      <button type="button" id="btnSimDoStep" class="btn sim-primary-tap-btn"></button>` +
        `      <div class="sim-sub-controls">` +
        `        <button type="button" id="btnSimAutoDemo" class="btn btn-soft">▶️ 시범</button>` +
        `        <button type="button" id="btnSimPrev" class="btn btn-secondary">◀ 이전</button>` +
        `        <button type="button" id="btnSimRestart" class="btn btn-secondary">🔄 다시</button>` +
        `      </div>` +
        `    </div>` +
        `  </div>` +
        `</div>`;

      const stageCard = document.getElementById('simStageCard');
      const svgEl = document.getElementById('activeSimSvg');

      // Bind hotspot taps once on the persistent SVG
      if (svgEl) {
        svgEl.querySelectorAll('[data-sim-action="next"]').forEach((hs) => {
          const trigger = (ev) => {
            ev.stopPropagation();
            if (!A11y.isTouchAllowed('sim-step', 320)) return;
            this.stopSimDemo();
            this.advanceInteractiveStep(q, spec);
          };
          hs.addEventListener('click', trigger);
          hs.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              trigger(ev);
            }
          });
        });

        if (typeof spec.bindCustomInteractions === 'function') {
          spec.bindCustomInteractions(svgEl, q, spec);
        }
      }

      if (stageCard) {
        stageCard.addEventListener('click', () => {
          if (this.qState.simStep >= spec.steps.length || this.qState.simDemoRunning) return;
          if (!A11y.isTouchAllowed('sim-miss', 650)) return;
          A11y.showToast('주황색으로 반짝이는 동그라미나 아래 파란 버튼을 눌러 보세요!');
        });
      }

      document.getElementById('btnSimDoStep').addEventListener('click', () => {
        if (!A11y.isTouchAllowed('sim-step', 320)) return;
        this.stopSimDemo();
        if (this.qState.simStep >= spec.steps.length) {
          this.qState.simStep = 0;
          this.updateInteractiveStage(q, spec, '처음부터 다시 연습해 볼까요?');
        } else {
          this.advanceInteractiveStep(q, spec);
        }
      });

      document.getElementById('btnSimPrev').addEventListener('click', () => {
        if (!A11y.isTouchAllowed('sim-prev', 250)) return;
        this.stopSimDemo();
        if (this.qState.simStep > 0) {
          this.qState.simStep -= 1;
          this.updateInteractiveStage(q, spec, '이전 단계로 돌아왔어요. 천천히 다시 해 보세요!');
        }
      });

      document.getElementById('btnSimRestart').addEventListener('click', () => {
        if (!A11y.isTouchAllowed('sim-restart', 250)) return;
        this.stopSimDemo();
        this.qState.simStep = 0;
        this.updateInteractiveStage(q, spec, '처음 단계로 되돌렸어요!');
      });

      document.getElementById('btnSimAutoDemo').addEventListener('click', () => {
        if (!A11y.isTouchAllowed('sim-demo', 300)) return;
        if (this.qState.simDemoRunning) {
          this.stopSimDemo();
          this.updateInteractiveStage(q, spec, '자동 시범을 멈췄어요. 이제 직접 눌러 보세요!');
        } else {
          this.runSimAutoDemo(q, spec);
        }
      });

      this.updateInteractiveStage(q, spec, null);
    },

    updateInteractiveStage(q, spec, liveMsg) {
      const totalSteps = spec.steps.length;
      const curStep = Math.max(0, Math.min(this.qState.simStep, totalSteps));
      const isDone = curStep >= totalSteps;
      const curInfo = !isDone ? spec.steps[curStep] : null;

      // Update vertical step checklist
      const stepper = document.getElementById('simStepper');
      if (stepper) {
        stepper.innerHTML = spec.steps
          .map((st, i) => {
            const cls = i < curStep ? 'done' : i === curStep ? 'current' : '';
            const icon = i < curStep ? '✅' : i === curStep ? '👉' : '○';
            return `<div class="sim-step-item ${cls}"><span>${icon}</span><span>${Storage.escapeHtml(st.short)}</span></div>`;
          })
          .join('');
      }

      // Update instruction text
      const instr = document.getElementById('simInstructionText');
      if (instr) {
        instr.textContent = isDone
          ? `🎉 ${spec.name} ${totalSteps}단계를 모두 완성했어요!`
          : `${curStep + 1}단계: ${curInfo.action}`;
      }

      // Update demo button label
      const demoBtn = document.getElementById('btnSimAutoDemo');
      if (demoBtn) {
        demoBtn.textContent = this.qState.simDemoRunning ? '⏹ 멈춤' : '▶️ 시범';
      }

      // Update bottom control buttons
      const prevBtn = document.getElementById('btnSimPrev');
      if (prevBtn) prevBtn.disabled = curStep === 0;

      const primaryBtn = document.getElementById('btnSimDoStep');
      if (primaryBtn) {
        primaryBtn.classList.toggle('completed', isDone);
        primaryBtn.textContent = isDone ? '🏆 체험 완료! 다시 연습하기' : curInfo.action;
      }

      // Update live feedback strip
      const liveEl = document.getElementById('simLiveFeedback');
      if (liveEl && liveMsg) {
        liveEl.className = `sim-live-feedback ${curStep > 0 ? '' : 'neutral'}`;
        liveEl.textContent = liveMsg;
      }

      // Apply continuous SVG transition in place!
      const svgEl = document.getElementById('activeSimSvg');
      if (svgEl) {
        spec.applyStep(svgEl, curStep);
      }
    },

    advanceInteractiveStep(q, spec) {
      const total = spec.steps.length;
      if (this.qState.simStep >= total) return;

      const stepIdx = this.qState.simStep;
      const completedStepInfo = spec.steps[stepIdx];
      const soundKind = (spec.soundPerStep && spec.soundPerStep[stepIdx]) || 'click';
      this.playSimSound(soundKind);

      this.qState.simStep += 1;
      this.updateInteractiveStage(q, spec, `✨ ${completedStepInfo.doneMsg}`);

      if (this.qState.simStep < total) {
        A11y.speak(`${completedStepInfo.doneMsg} 다음은 ${spec.steps[this.qState.simStep].action}`);
      } else {
        const summary = `${spec.name} ${total}단계 직접 터치 체험 완료`;
        this.handleAnswerResult(q, true, summary);
      }
    },

    runSimAutoDemo(q, spec) {
      this.stopSimDemo();
      this.qState.simDemoRunning = true;
      this.qState.simStep = 0;
      this.updateInteractiveStage(q, spec, '🎬 자동 시범을 천천히 보여 드릴게요! 눈으로 따라 보세요.');
      A11y.speak(`${spec.name} 자동 시범을 시작합니다.`);

      const stepForward = () => {
        if (!this.qState.simDemoRunning) return;
        if (this.qState.simStep < spec.steps.length) {
          const idx = this.qState.simStep;
          const info = spec.steps[idx];
          this.playSimSound((spec.soundPerStep && spec.soundPerStep[idx]) || 'click');
          this.qState.simStep += 1;
          this.updateInteractiveStage(q, spec, `🎬 시범 ${idx + 1}단계: ${info.doneMsg}`);
          A11y.speak(info.doneMsg);
          this._simDemoTimer = setTimeout(stepForward, 1900);
        } else {
          this._simDemoTimer = setTimeout(() => {
            if (!this.qState.simDemoRunning) return;
            this.qState.simDemoRunning = false;
            this.qState.simStep = 0;
            this.updateInteractiveStage(q, spec, '👍 시범이 끝났어요! 이제 직접 터치해서 해 보세요.');
            A11y.speak('이제 직접 터치해서 해 보세요!');
          }, 1800);
        }
      };

      this._simDemoTimer = setTimeout(stepForward, 1300);
    },

    /* ==================== 단계별 힌트 순차 / 선택 표시 ==================== */
    openHintStep(stepIndex) {
      const domain = this.getActiveDomain();
      if (!domain) return;
      const q = this.getSessionQuestions(domain)[this.activeQuestionIdx];
      if (!q) return;
      const hints = Array.isArray(q.hints) ? q.hints : [];
      if (hints.length === 0) return;

      const safeIdx = Math.max(0, Math.min(stepIndex, hints.length - 1));
      this.qState.usedHint = true;
      this.qState.hintOpen = true;
      this.qState.currentHintIdx = safeIdx;
      this.qState.hintStepReached = Math.max(this.qState.hintStepReached, safeIdx + 1);

      this.renderHintPanel();
      const cur = hints[safeIdx];
      A11y.speak(`${cur.title}. ${cur.text}`);
    },

    renderHintPanel() {
      const domain = this.getActiveDomain();
      if (!domain) return;
      const q = this.getSessionQuestions(domain)[this.activeQuestionIdx];
      const backdrop = document.getElementById('hintModalBackdrop');
      const panel = document.getElementById('hintPanel');
      if (!q || !panel || !backdrop) return;

      const hints = Array.isArray(q.hints) ? q.hints : [];
      if (!this.qState.hintOpen || hints.length === 0) {
        backdrop.classList.remove('open');
        panel.innerHTML = '';
        return;
      }

      const idx = Math.max(0, Math.min(this.qState.currentHintIdx, hints.length - 1));
      const hint = hints[idx];

      backdrop.classList.add('open');
      panel.innerHTML =
        `<div class="hint-modal-header">` +
        `  <div class="hint-panel-title">💡 단계별 힌트 (${idx + 1} / ${hints.length}단계)</div>` +
        `  <div style="display:flex; gap:8px;">` +
        `    <button type="button" id="btnSpeakHint" class="btn btn-soft btn-sm">🔊 듣기</button>` +
        `    <button type="button" id="btnCloseHint" class="btn btn-secondary btn-sm">닫기 ✕</button>` +
        `  </div>` +
        `</div>` +
        `<div class="hint-modal-body">` +
        `  <div id="hintStepTabs" class="hint-step-tabs"></div>` +
        `  <div class="hint-content-card">` +
        `    <div>${Storage.renderSafeImage(hint.image || 'assets/images/ui/hint-bulb.svg', hint.title || `${idx + 1}단계 힌트`, 'hint-img-wrap')}</div>` +
        `    <div class="hint-text-box">` +
        `      <h4>${Storage.escapeHtml(hint.title || `${idx + 1}단계 힌트`)}</h4>` +
        `      <p>${Storage.escapeHtml(hint.text || '')}</p>` +
        `    </div>` +
        `  </div>` +
        `</div>` +
        `<div class="hint-nav-row">` +
        `  <button type="button" id="btnPrevHint" class="btn btn-secondary btn-sm" ${idx === 0 ? 'disabled' : ''}>◀ 이전 단계</button>` +
        `  <span style="font-weight:700; color:#92400e;">그림을 보고 다시 도전해 보세요!</span>` +
        `  <button type="button" id="btnNextHint" class="btn btn-warning btn-sm" ${idx >= hints.length - 1 ? 'disabled' : ''}>다음 힌트 ▶</button>` +
        `</div>`;

      const tabsEl = document.getElementById('hintStepTabs');
      hints.forEach((h, i) => {
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = `hint-step-tab ${i === idx ? 'active' : ''}`;
        tab.textContent = `${i + 1}단계`;
        tab.addEventListener('click', () => {
          if (!A11y.isTouchAllowed('hint-tab', 200)) return;
          this.openHintStep(i);
        });
        tabsEl.appendChild(tab);
      });

      document.getElementById('btnSpeakHint').addEventListener('click', () => {
        A11y.speak(`${hint.title}. ${hint.text}`);
      });
      document.getElementById('btnCloseHint').addEventListener('click', () => {
        A11y.stopSpeaking();
        this.qState.hintOpen = false;
        this.renderHintPanel();
      });
      document.getElementById('btnPrevHint').addEventListener('click', () => {
        if (idx > 0) this.openHintStep(idx - 1);
      });
      document.getElementById('btnNextHint').addEventListener('click', () => {
        if (idx < hints.length - 1) this.openHintStep(idx + 1);
      });
    },

    /* ==================== 정답·오답 플로팅 피드백 및 날짜별 기록 저장 ==================== */
    handleAnswerResult(q, isCorrect, answerText) {
      const domain = this.getActiveDomain();
      if (!domain) return;

      if (!isCorrect) {
        this.qState.wrongCount += 1;
      } else {
        this.qState.solved = true;
        this.completedQuestionIds.add(q.id);
      }

      // Save daily record (cumulative append)
      Storage.addRecord({
        date: Storage.getTodayDateStr(),
        studentName: this.getStudentName(),
        domainId: domain.id,
        domainTitle: domain.title,
        questionId: q.id,
        questionTitle: q.title,
        activityType: q.type,
        answer: answerText,
        isCorrect: isCorrect,
        usedHint: this.qState.usedHint,
        hintStepReached: this.qState.hintStepReached,
        memo: ''
      });

      this.refreshTodayStats();
      this.renderActivityTopbar();

      const overlay = document.getElementById('feedbackOverlay');
      if (!overlay) return;

      if (isCorrect) {
        const isLast = this.activeQuestionIdx >= this.getSessionQuestions(domain).length - 1;
        const praise = q.praiseText || '참 잘했어요! 스스로 멋지게 해결했어요.';
        overlay.className = 'feedback-overlay success show';
        overlay.innerHTML =
          `<div class="feedback-left">` +
          `  <div class="feedback-mascot">${Storage.renderSafeImage('assets/images/ui/mascot-cheer.svg', '칭찬 마스코트', '')}</div>` +
          `  <div class="feedback-text">` +
          `    <h4>🎉 정답이에요! 참 잘했어요!</h4>` +
          `    <p>${Storage.escapeHtml(praise)}</p>` +
          `  </div>` +
          `</div>` +
          `<div class="feedback-actions">` +
          `  <button type="button" id="btnNextQuestion" class="btn btn-success btn-lg">` +
          `    ${isLast ? '🏆 활동 마치기 →' : '다음 문제로 →'}` +
          `  </button>` +
          `</div>`;

        document.getElementById('btnNextQuestion').addEventListener('click', () => {
          if (!A11y.isTouchAllowed('next-q', 300)) return;
          this.loadQuestion(this.activeQuestionIdx + 1);
        });

        A11y.speak(`정답이에요! ${praise}`);
      } else {
        const hints = Array.isArray(q.hints) ? q.hints : [];
        const suggestedStep = hints.length > 0 ? Math.min(this.qState.wrongCount - 1, hints.length - 1) : 0;

        overlay.className = 'feedback-overlay retry show';
        overlay.innerHTML =
          `<div class="feedback-left">` +
          `  <div class="feedback-mascot">${Storage.renderSafeImage('assets/images/ui/hint-bulb.svg', '힌트 전구', '')}</div>` +
          `  <div class="feedback-text">` +
          `    <h4>괜찮아요! 천천히 다시 해 볼까요?</h4>` +
          `    <p>${hints.length > 0 ? '힌트 그림을 보고 다시 골라 보세요!' : '그림을 잘 보고 다시 골라 보세요.'}</p>` +
          `  </div>` +
          `</div>` +
          `<div class="feedback-actions">` +
          (hints.length > 0
            ? `<button type="button" id="btnShowAutoHint" class="btn btn-warning">💡 ${suggestedStep + 1}단계 힌트</button>`
            : '') +
          `  <button type="button" id="btnDismissRetry" class="btn btn-secondary btn-sm">다시 하기</button>` +
          `</div>`;

        document.getElementById('btnDismissRetry').addEventListener('click', () => {
          overlay.classList.remove('show');
        });

        if (hints.length > 0) {
          this.openHintStep(suggestedStep);
          const autoBtn = document.getElementById('btnShowAutoHint');
          if (autoBtn) {
            autoBtn.addEventListener('click', () => this.openHintStep(suggestedStep));
          }
        } else {
          A11y.speak('괜찮아요. 천천히 다시 한 번 해 볼까요?');
        }
      }
    },

    /* ==================== 영역 완료 & 학습 소감 메모 (1화면 완성) ==================== */
    showDomainComplete() {
      const domain = this.getActiveDomain();
      if (!domain) return;

      this.hideOverlays();
      document.getElementById('questionBoard').style.display = 'none';
      const wrap = document.getElementById('domainCompleteWrap');
      wrap.style.display = 'flex';

      wrap.innerHTML =
        `<div class="domain-complete-card">` +
        `  <div class="domain-complete-top">` +
        Storage.renderSafeImage('assets/images/ui/mascot-cheer.svg', '완료 트로피', '') +
        `    <div style="text-align:left;">` +
        `      <h3>🏆 "${Storage.escapeHtml(domain.title)}" 완료!</h3>` +
        `      <p style="margin:4px 0 0; font-weight:700; color:#334155;">오늘 연습한 내용이 날짜별 기록에 저장되었어요.</p>` +
        `    </div>` +
        `  </div>` +
        `  <div class="memo-box">` +
        `    <label for="reflectionMemoInput">✍️ 오늘의 한마디 남기기 (선택)</label>` +
        `    <textarea id="reflectionMemoInput" class="memo-textarea" placeholder="예: 신발끈 묶기가 재미있었어요!"></textarea>` +
        `    <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">` +
        `      <button type="button" id="btnMemoKeyboard" class="btn btn-soft btn-sm">⌨️ 한 손가락 글자판</button>` +
        `      <button type="button" id="btnSaveReflectionMemo" class="btn btn-success btn-sm">💾 한마디 저장</button>` +
        `    </div>` +
        `  </div>` +
        `  <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:12px; margin-top:12px;">` +
        `    <button type="button" id="btnReplayDomain" class="btn btn-secondary">🎲 새 문제로 다시 하기</button>` +
        `    <button type="button" id="btnFinishGoHome" class="btn btn-primary btn-lg">🏠 다른 활동 고르기</button>` +
        `  </div>` +
        `</div>`;

      const memoInput = document.getElementById('reflectionMemoInput');
      document.getElementById('btnMemoKeyboard').addEventListener('click', () => {
        A11y.openKeyboard(
          memoInput,
          ['재미있어요', '잘했어요', '스스로 해 볼게요', '힌트가 도움됐어요', '조금 어려워요', '다시 연습할게요'],
          '오늘의 학습 한마디 입력'
        );
      });

      document.getElementById('btnSaveReflectionMemo').addEventListener('click', () => {
        const text = memoInput.value.trim();
        if (!text) {
          A11y.showToast('저장할 한마디를 입력해 주세요!');
          return;
        }
        Storage.addRecord({
          date: Storage.getTodayDateStr(),
          studentName: this.getStudentName(),
          domainId: domain.id,
          domainTitle: domain.title,
          questionId: `${domain.id}-memo`,
          questionTitle: '영역 완료 후 학생 한마디 메모',
          activityType: 'memo',
          answer: text,
          isCorrect: null,
          usedHint: false,
          hintStepReached: 0,
          memo: text
        });
        this.refreshTodayStats();
        A11y.closeKeyboard(false);
        A11y.showToast('오늘의 학습 한마디가 날짜별 기록에 저장되었어요! 👍');
        memoInput.value = '';
      });

      document.getElementById('btnReplayDomain').addEventListener('click', () => {
        const lastMap = this.loadLastDrawnMap();
        this.sessionQuestionsByDomain[domain.id] = this.drawQuestionsForDomain(domain, lastMap);
        this.saveLastDrawnMap(lastMap);
        A11y.showToast('🎲 이 영역의 새로운 문제를 뽑았어요!');
        this.startDomain(domain.id);
      });
      document.getElementById('btnFinishGoHome').addEventListener('click', () => {
        this.showHome();
      });

      A11y.speak(`축하해요! ${domain.title} 활동을 모두 마쳤어요!`);
    },

    /* ==================== 학생용 날짜별 기록 요약 모달 ==================== */
    openStudentRecordsModal() {
      A11y.stopSpeaking();
      const modal = document.getElementById('studentRecordsModal');
      const dateInput = document.getElementById('studentRecordDateInput');
      const today = Storage.getTodayDateStr();
      if (dateInput) {
        dateInput.value = dateInput.value || today;
      }
      this.renderStudentDateChips();
      this.renderStudentRecordsForDate(dateInput ? dateInput.value : today);
      if (modal) modal.classList.add('open');
    },

    closeStudentRecordsModal() {
      const modal = document.getElementById('studentRecordsModal');
      if (modal) modal.classList.remove('open');
    },

    renderStudentDateChips() {
      const chipsWrap = document.getElementById('studentDateChips');
      const dateInput = document.getElementById('studentRecordDateInput');
      if (!chipsWrap) return;

      const dates = Storage.getAvailableDates();
      const selected = dateInput ? dateInput.value : Storage.getTodayDateStr();
      chipsWrap.innerHTML = '';

      if (dates.length === 0) {
        chipsWrap.innerHTML = '<span style="font-size:0.9rem; color:#64748b;">아직 저장된 날짜 기록이 없어요.</span>';
        return;
      }

      dates.forEach((d) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `date-chip-btn ${d === selected ? 'active' : ''}`;
        btn.textContent = d;
        btn.addEventListener('click', () => {
          if (dateInput) dateInput.value = d;
          this.renderStudentDateChips();
          this.renderStudentRecordsForDate(d);
        });
        chipsWrap.appendChild(btn);
      });
    },

    renderStudentRecordsForDate(dateStr) {
      const summaryEl = document.getElementById('studentRecordSummary');
      const listEl = document.getElementById('studentRecordList');
      if (!listEl) return;

      const records = Storage.getRecordsByDate(dateStr);
      const correctCount = records.filter((r) => r.isCorrect === true).length;

      if (summaryEl) {
        summaryEl.textContent = `${dateStr} 기록: 총 ${records.length}건 (정답 ${correctCount}건)`;
      }

      if (records.length === 0) {
        listEl.innerHTML = '<div class="empty-state">선택한 날짜에 입력한 기록이 없어요.</div>';
        return;
      }

      listEl.innerHTML = records
        .map((r) => {
          const badge =
            r.isCorrect === true
              ? '<span class="badge badge-green">⭐ 정답</span>'
              : r.isCorrect === false
              ? '<span class="badge badge-amber">🔁 재도전</span>'
              : '<span class="badge badge-purple">✍️ 한마디</span>';
          const hintBadge = r.usedHint
            ? `<span class="badge badge-amber">💡 힌트 ${r.hintStepReached || 1}단계</span>`
            : '';
          return (
            `<div class="summary-record-item">` +
            `  <div class="summary-record-head">` +
            `    <div><strong>[${Storage.escapeHtml(r.timeStr)}]</strong> ${Storage.escapeHtml(r.domainTitle)}</div>` +
            `    <div style="display:flex; gap:6px;">${badge}${hintBadge}</div>` +
            `  </div>` +
            `  <div style="font-size:0.94rem; color:#334155; margin-bottom:4px;">문항: ${Storage.escapeHtml(r.questionTitle)}</div>` +
            `  <div style="font-size:0.95rem; font-weight:700; color:#1e3a8a;">입력/선택: ${Storage.escapeHtml(r.answer)}</div>` +
            `</div>`
          );
        })
        .join('');
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    GameEngine.init();
  });

  global.GameEngine = GameEngine;
})(window);
