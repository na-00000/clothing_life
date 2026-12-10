/* ==========================================================================
   js/teacher-app.js
   교사용 문항/선택지/단계별 힌트 추가·수정·삭제, 이미지 파일 경로 입력·실시간 미리보기,
   기본값 복원, 날짜 선택 후 당일 학생 기록(시간순·영역별) 조회 및 CSV/JSON 내보내기
   ========================================================================== */

(function (global) {
  'use strict';

  const Storage = global.ClothingStorage;

  const TeacherApp = {
    gameData: null,
    selectedDomainId: null,
    selectedQuestionId: null,
    draftQuestion: null,

    init() {
      this.gameData = Storage.loadGameData();
      if (this.gameData.domains.length > 0) {
        this.selectedDomainId = this.gameData.domains[0].id;
        const firstQ = this.gameData.domains[0].questions[0];
        this.selectedQuestionId = firstQ ? firstQ.id : null;
      }

      this.bindTabEvents();
      this.bindEditorEvents();
      this.bindRecordEvents();
      this.bindAssetCheckEvents();

      this.populateSampleImageDropdown(document.getElementById('domainThumbSelect'));
      this.populateSampleImageDropdown(document.getElementById('qImageSelect'));
      this.populateInteractiveSimDropdown(document.getElementById('qSimSelect'));

      this.renderDomainList();
      this.renderDomainMeta();
      this.renderQuestionList();
      this.loadSelectedQuestionIntoForm();

      this.initRecordsTab();
      this.renderAssetChecker();

      // Sync records if student plays in another tab simultaneously
      global.addEventListener('storage', (e) => {
        if (e.key === Storage.KEYS.RECORDS) {
          this.renderTeacherDateChips();
          this.renderRecordsView();
        }
      });
    },

    showToast(msg) {
      const toast = document.getElementById('appToastBanner');
      if (!toast) return;
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
    },

    /* ==================== 상단 탭 전환 ==================== */
    bindTabEvents() {
      document.querySelectorAll('[data-teacher-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetId = btn.getAttribute('data-teacher-tab');
          document.querySelectorAll('[data-teacher-tab]').forEach((b) => {
            const active = b === btn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-selected', String(active));
          });
          document.querySelectorAll('.teacher-panel').forEach((panel) => {
            panel.classList.toggle('active', panel.id === targetId);
          });

          if (targetId === 'panelRecords') {
            this.renderTeacherDateChips();
            this.renderRecordsView();
          } else if (targetId === 'panelAssets') {
            this.renderAssetChecker();
          }
        });
      });
    },

    /* ==================== 샘플 이미지 드롭다운 및 실시간 미리보기 ==================== */
    populateSampleImageDropdown(selectEl, currentVal) {
      if (!selectEl) return;
      const catalog = Array.isArray(global.SAMPLE_IMAGE_CATALOG) ? global.SAMPLE_IMAGE_CATALOG : [];
      let html = '<option value="">-- 내장 고해상도 샘플 이미지에서 빠르게 선택 --</option>';
      const grouped = {};
      catalog.forEach((item) => {
        if (!grouped[item.group]) grouped[item.group] = [];
        grouped[item.group].push(item);
      });
      Object.keys(grouped).forEach((grp) => {
        html += `<optgroup label="${Storage.escapeHtml(grp)}">`;
        grouped[grp].forEach((item) => {
          const sel = currentVal && currentVal === item.path ? ' selected' : '';
          html += `<option value="${Storage.escapeHtml(item.path)}"${sel}>${Storage.escapeHtml(item.label)} (${Storage.escapeHtml(item.path)})</option>`;
        });
        html += '</optgroup>';
      });
      selectEl.innerHTML = html;
    },

    populateInteractiveSimDropdown(selectEl, currentVal) {
      if (!selectEl) return;
      const sims = Array.isArray(global.INTERACTIVE_SIM_CATALOG) ? global.INTERACTIVE_SIM_CATALOG : [];
      selectEl.innerHTML = sims
        .map((s) => {
          const sel = currentVal && currentVal === s.id ? ' selected' : '';
          return `<option value="${Storage.escapeHtml(s.id)}"${sel}>${Storage.escapeHtml(s.label)}</option>`;
        })
        .join('');
    },

    renderPreviewBox(previewEl, pathStr, altLabel) {
      if (!previewEl) return;
      previewEl.innerHTML = Storage.renderSafeImage(pathStr, altLabel || '미리보기', '');
    },

    /* ==================== 영역 & 문항 선택 ==================== */
    getSelectedDomain() {
      return this.gameData.domains.find((d) => d.id === this.selectedDomainId) || null;
    },

    renderDomainList() {
      const list = document.getElementById('teacherDomainList');
      if (!list) return;
      list.innerHTML = '';

      this.gameData.domains.forEach((d, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `domain-nav-item ${d.id === this.selectedDomainId ? 'active' : ''}`;
        btn.innerHTML =
          `<span>${idx + 1}. ${Storage.escapeHtml(d.title)}</span>` +
          `<span class="badge badge-blue">${d.questions.length}문항</span>`;
        btn.addEventListener('click', () => {
          this.selectedDomainId = d.id;
          this.selectedQuestionId = d.questions[0] ? d.questions[0].id : null;
          this.renderDomainList();
          this.renderDomainMeta();
          this.renderQuestionList();
          this.loadSelectedQuestionIntoForm();
        });
        list.appendChild(btn);
      });

      this.populateRecordDomainFilter();
    },

    renderDomainMeta() {
      const domain = this.getSelectedDomain();
      if (!domain) return;
      document.getElementById('domainTitleInput').value = domain.title || '';
      document.getElementById('domainColorInput').value = domain.color || '#2563eb';
      document.getElementById('domainDescInput').value = domain.description || '';
      document.getElementById('domainThumbInput').value = domain.thumbnail || '';
      this.populateSampleImageDropdown(document.getElementById('domainThumbSelect'), domain.thumbnail || '');
      this.renderPreviewBox(document.getElementById('domainThumbPreview'), domain.thumbnail || '', domain.title);
    },

    renderQuestionList() {
      const domain = this.getSelectedDomain();
      const list = document.getElementById('teacherQuestionList');
      if (!domain || !list) return;

      const typeNames = { choice: '객관식', sequence: '순서 맞추기', input: '글자판 입력', interactive: '직접 터치 체험' };
      list.innerHTML = '';

      if (domain.questions.length === 0) {
        list.innerHTML = '<div class="empty-state" style="padding:18px;">등록된 문항이 없습니다. 위 버튼으로 추가하세요.</div>';
        return;
      }

      domain.questions.forEach((q, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `question-nav-item ${q.id === this.selectedQuestionId ? 'active' : ''}`;
        const hintCnt = Array.isArray(q.hints) ? q.hints.length : 0;
        btn.innerHTML =
          `<strong>${idx + 1}번. ${Storage.escapeHtml(q.title || '(제목 없음)')}</strong>` +
          `<span>${typeNames[q.type] || q.type} · 힌트 ${hintCnt}단계</span>`;
        btn.addEventListener('click', () => {
          this.selectedQuestionId = q.id;
          this.renderQuestionList();
          this.loadSelectedQuestionIntoForm();
        });
        list.appendChild(btn);
      });
    },

    loadSelectedQuestionIntoForm() {
      const domain = this.getSelectedDomain();
      const card = document.getElementById('questionEditorCard');
      if (!domain || !card) return;

      const found = domain.questions.find((q) => q.id === this.selectedQuestionId);
      if (!found) {
        this.draftQuestion = null;
        document.getElementById('questionEditorHeading').textContent = '문항을 선택하거나 새로 추가해 주세요';
        document.getElementById('questionIdBadge').textContent = '-';
        document.getElementById('optionsEditorList').innerHTML = '';
        document.getElementById('hintsEditorList').innerHTML = '';
        return;
      }

      this.draftQuestion = Storage.deepClone(found);
      if (!Array.isArray(this.draftQuestion.options)) this.draftQuestion.options = [];
      if (!Array.isArray(this.draftQuestion.hints)) this.draftQuestion.hints = [];

      const q = this.draftQuestion;
      document.getElementById('questionEditorHeading').textContent = '✏️ 문항 상세 편집';
      document.getElementById('questionIdBadge').textContent = q.id;

      document.getElementById('qTypeSelect').value = q.type || 'choice';
      document.getElementById('qPraiseInput').value = q.praiseText || '';
      document.getElementById('qTitleInput').value = q.title || '';
      document.getElementById('qGuideInput').value = q.guide || '';
      document.getElementById('qImageInput').value = q.image || '';
      this.populateSampleImageDropdown(document.getElementById('qImageSelect'), q.image || '');
      this.renderPreviewBox(document.getElementById('qImagePreview'), q.image || '', q.title || '문항 대표 이미지');

      // Input & Interactive type fields
      document.getElementById('qAcceptedAnswersInput').value = Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers.join(', ') : '';
      document.getElementById('qQuickChipsInput').value = Array.isArray(q.quickChips) ? q.quickChips.join(', ') : '';
      document.getElementById('qPlaceholderInput').value = q.placeholder || '';
      const simSel = document.getElementById('qSimSelect');
      if (simSel) {
        simSel.value = q.simId || 'tshirt-fold';
      }

      this.toggleTypeSpecificSections();
      this.renderOptionsEditor();
      this.renderHintsEditor();
    },

    toggleTypeSpecificSections() {
      if (!this.draftQuestion) return;
      const type = this.draftQuestion.type;
      const optSection = document.getElementById('optionsSection');
      const inpSection = document.getElementById('inputTypeSection');
      const intSection = document.getElementById('interactiveTypeSection');
      const optTitle = document.getElementById('optionsSectionTitle');

      if (type === 'input') {
        optSection.style.display = 'none';
        inpSection.style.display = 'block';
        if (intSection) intSection.style.display = 'none';
      } else if (type === 'interactive') {
        optSection.style.display = 'none';
        inpSection.style.display = 'none';
        if (intSection) intSection.style.display = 'block';
      } else {
        optSection.style.display = 'block';
        inpSection.style.display = 'none';
        if (intSection) intSection.style.display = 'none';
        optTitle.textContent =
          type === 'sequence'
            ? '🧩 순서 맞추기 항목 편집 (위에서 아래 순서가 정답 순서입니다)'
            : '📋 선택지 편집 (정답 항목에 체크해 주세요)';
      }
    },

    /* ==================== 선택지 / 순서 항목 동적 편집기 ==================== */
    renderOptionsEditor() {
      const container = document.getElementById('optionsEditorList');
      if (!container || !this.draftQuestion) return;

      const q = this.draftQuestion;
      const isSeq = q.type === 'sequence';
      container.innerHTML = '';

      if (q.options.length === 0) {
        container.innerHTML = '<div class="empty-state" style="padding:18px;">항목이 없습니다. "+ 항목 추가" 버튼을 눌러 주세요.</div>';
        return;
      }

      q.options.forEach((opt, idx) => {
        const card = document.createElement('div');
        card.className = `subitem-card ${!isSeq && opt.isCorrect ? 'is-correct-card' : ''}`;

        const headControls = isSeq
          ? `<div style="display:flex; gap:6px;">` +
            `  <button type="button" class="btn btn-secondary btn-sm" data-opt-up="${idx}" ${idx === 0 ? 'disabled' : ''}>▲ 위로</button>` +
            `  <button type="button" class="btn btn-secondary btn-sm" data-opt-down="${idx}" ${idx === q.options.length - 1 ? 'disabled' : ''}>▼ 아래로</button>` +
            `  <button type="button" class="btn btn-danger btn-sm" data-opt-del="${idx}">삭제</button>` +
            `</div>`
          : `<div style="display:flex; align-items:center; gap:10px;">` +
            `  <label style="display:inline-flex; align-items:center; gap:6px; font-weight:700; color:#15803d; cursor:pointer;">` +
            `    <input type="checkbox" data-opt-correct="${idx}" ${opt.isCorrect ? 'checked' : ''} style="width:20px; height:20px;" /> 정답` +
            `  </label>` +
            `  <button type="button" class="btn btn-danger btn-sm" data-opt-del="${idx}">삭제</button>` +
            `</div>`;

        card.innerHTML =
          `<div class="subitem-card-head">` +
          `  <strong>${isSeq ? `${idx + 1}번째 정답 순서` : `선택지 ${idx + 1}`}</strong>` +
          headControls +
          `</div>` +
          `<div class="form-group">` +
          `  <label>문구</label>` +
          `  <input type="text" class="form-control" data-opt-text="${idx}" value="${Storage.escapeHtml(opt.text || '')}" placeholder="선택지 내용을 입력하세요" />` +
          `</div>` +
          `<div class="form-group" style="margin-bottom:0;">` +
          `  <label>이미지 경로 (<code>assets/images/...</code>)</label>` +
          `  <div class="img-path-editor">` +
          `    <div class="img-path-inputs">` +
          `      <input type="text" class="form-control" data-opt-img="${idx}" value="${Storage.escapeHtml(opt.image || '')}" placeholder="예: assets/images/clothes/tshirt-front.svg" />` +
          `      <select class="form-control" data-opt-img-sel="${idx}"></select>` +
          `    </div>` +
          `    <div class="img-preview-box" data-opt-preview="${idx}"></div>` +
          `  </div>` +
          `</div>`;

        container.appendChild(card);

        // Populate sample dropdown & preview
        const selEl = card.querySelector(`[data-opt-img-sel="${idx}"]`);
        const prevEl = card.querySelector(`[data-opt-preview="${idx}"]`);
        this.populateSampleImageDropdown(selEl, opt.image || '');
        this.renderPreviewBox(prevEl, opt.image || '', opt.text || `항목 ${idx + 1}`);

        // Bind input listeners
        card.querySelector(`[data-opt-text="${idx}"]`).addEventListener('input', (e) => {
          q.options[idx].text = e.target.value;
        });

        const imgInput = card.querySelector(`[data-opt-img="${idx}"]`);
        imgInput.addEventListener('input', (e) => {
          q.options[idx].image = e.target.value.trim();
          this.renderPreviewBox(prevEl, q.options[idx].image, q.options[idx].text);
        });

        selEl.addEventListener('change', (e) => {
          if (!e.target.value) return;
          q.options[idx].image = e.target.value;
          imgInput.value = e.target.value;
          this.renderPreviewBox(prevEl, q.options[idx].image, q.options[idx].text);
        });

        const correctCb = card.querySelector(`[data-opt-correct="${idx}"]`);
        if (correctCb) {
          correctCb.addEventListener('change', (e) => {
            q.options[idx].isCorrect = e.target.checked;
            card.classList.toggle('is-correct-card', e.target.checked);
          });
        }

        const upBtn = card.querySelector(`[data-opt-up="${idx}"]`);
        if (upBtn) {
          upBtn.addEventListener('click', () => {
            if (idx > 0) {
              [q.options[idx - 1], q.options[idx]] = [q.options[idx], q.options[idx - 1]];
              this.renderOptionsEditor();
            }
          });
        }

        const downBtn = card.querySelector(`[data-opt-down="${idx}"]`);
        if (downBtn) {
          downBtn.addEventListener('click', () => {
            if (idx < q.options.length - 1) {
              [q.options[idx + 1], q.options[idx]] = [q.options[idx], q.options[idx + 1]];
              this.renderOptionsEditor();
            }
          });
        }

        card.querySelector(`[data-opt-del="${idx}"]`).addEventListener('click', () => {
          q.options.splice(idx, 1);
          this.renderOptionsEditor();
        });
      });
    },

    /* ==================== 단계별 힌트 동적 편집기 ==================== */
    renderHintsEditor() {
      const container = document.getElementById('hintsEditorList');
      if (!container || !this.draftQuestion) return;

      const hints = this.draftQuestion.hints;
      container.innerHTML = '';

      if (hints.length === 0) {
        container.innerHTML = '<div class="empty-state" style="padding:18px;">등록된 단계별 힌트가 없습니다. 위 버튼으로 힌트를 추가해 보세요.</div>';
        return;
      }

      hints.forEach((h, idx) => {
        h.step = idx + 1;
        const card = document.createElement('div');
        card.className = 'subitem-card is-hint-card';

        card.innerHTML =
          `<div class="subitem-card-head">` +
          `  <strong style="color:#92400e;">💡 ${idx + 1}단계 힌트</strong>` +
          `  <div style="display:flex; gap:6px;">` +
          `    <button type="button" class="btn btn-secondary btn-sm" data-hint-up="${idx}" ${idx === 0 ? 'disabled' : ''}>▲</button>` +
          `    <button type="button" class="btn btn-secondary btn-sm" data-hint-down="${idx}" ${idx === hints.length - 1 ? 'disabled' : ''}>▼</button>` +
          `    <button type="button" class="btn btn-danger btn-sm" data-hint-del="${idx}">삭제</button>` +
          `  </div>` +
          `</div>` +
          `<div class="form-group">` +
          `  <label>힌트 단계 제목</label>` +
          `  <input type="text" class="form-control" data-hint-title="${idx}" value="${Storage.escapeHtml(h.title || '')}" placeholder="예: 1단계: X자 교차하기" />` +
          `</div>` +
          `<div class="form-group">` +
          `  <label>힌트 안내 문구</label>` +
          `  <textarea class="form-control" data-hint-text="${idx}" placeholder="학생이 이해하기 쉬운 단계별 안내를 입력하세요">${Storage.escapeHtml(h.text || '')}</textarea>` +
          `</div>` +
          `<div class="form-group" style="margin-bottom:0;">` +
          `  <label>힌트 이미지 경로 (<code>assets/images/...</code>)</label>` +
          `  <div class="img-path-editor">` +
          `    <div class="img-path-inputs">` +
          `      <input type="text" class="form-control" data-hint-img="${idx}" value="${Storage.escapeHtml(h.image || '')}" placeholder="예: assets/images/shoes/shoelace-step1.svg" />` +
          `      <select class="form-control" data-hint-img-sel="${idx}"></select>` +
          `    </div>` +
          `    <div class="img-preview-box" data-hint-preview="${idx}"></div>` +
          `  </div>` +
          `</div>`;

        container.appendChild(card);

        const selEl = card.querySelector(`[data-hint-img-sel="${idx}"]`);
        const prevEl = card.querySelector(`[data-hint-preview="${idx}"]`);
        this.populateSampleImageDropdown(selEl, h.image || '');
        this.renderPreviewBox(prevEl, h.image || '', h.title || `${idx + 1}단계 힌트`);

        card.querySelector(`[data-hint-title="${idx}"]`).addEventListener('input', (e) => {
          hints[idx].title = e.target.value;
        });
        card.querySelector(`[data-hint-text="${idx}"]`).addEventListener('input', (e) => {
          hints[idx].text = e.target.value;
        });

        const imgInput = card.querySelector(`[data-hint-img="${idx}"]`);
        imgInput.addEventListener('input', (e) => {
          hints[idx].image = e.target.value.trim();
          this.renderPreviewBox(prevEl, hints[idx].image, hints[idx].title);
        });
        selEl.addEventListener('change', (e) => {
          if (!e.target.value) return;
          hints[idx].image = e.target.value;
          imgInput.value = e.target.value;
          this.renderPreviewBox(prevEl, hints[idx].image, hints[idx].title);
        });

        card.querySelector(`[data-hint-up="${idx}"]`).addEventListener('click', () => {
          if (idx > 0) {
            [hints[idx - 1], hints[idx]] = [hints[idx], hints[idx - 1]];
            this.renderHintsEditor();
          }
        });
        card.querySelector(`[data-hint-down="${idx}"]`).addEventListener('click', () => {
          if (idx < hints.length - 1) {
            [hints[idx + 1], hints[idx]] = [hints[idx], hints[idx + 1]];
            this.renderHintsEditor();
          }
        });
        card.querySelector(`[data-hint-del="${idx}"]`).addEventListener('click', () => {
          hints.splice(idx, 1);
          this.renderHintsEditor();
        });
      });
    },

    /* ==================== 편집기 버튼 이벤트 바인딩 ==================== */
    bindEditorEvents() {
      // Domain thumbnail live preview & dropdown
      const dThumbInput = document.getElementById('domainThumbInput');
      const dThumbSelect = document.getElementById('domainThumbSelect');
      dThumbInput.addEventListener('input', () => {
        this.renderPreviewBox(document.getElementById('domainThumbPreview'), dThumbInput.value.trim(), document.getElementById('domainTitleInput').value);
      });
      dThumbSelect.addEventListener('change', () => {
        if (!dThumbSelect.value) return;
        dThumbInput.value = dThumbSelect.value;
        this.renderPreviewBox(document.getElementById('domainThumbPreview'), dThumbSelect.value, document.getElementById('domainTitleInput').value);
      });

      // Save domain metadata
      document.getElementById('btnSaveDomainMeta').addEventListener('click', () => {
        const domain = this.getSelectedDomain();
        if (!domain) return;
        domain.title = document.getElementById('domainTitleInput').value.trim() || domain.title;
        domain.color = document.getElementById('domainColorInput').value || '#2563eb';
        domain.description = document.getElementById('domainDescInput').value.trim();
        domain.thumbnail = dThumbInput.value.trim();

        const res = Storage.saveGameData(this.gameData);
        if (res.ok) {
          this.renderDomainList();
          this.showToast('학습 영역 정보가 저장되었습니다! 학생 화면에 즉시 반영됩니다.');
        } else {
          this.showToast(`저장 실패: ${res.error}`);
        }
      });

      // Question image live preview & dropdown
      const qImgInput = document.getElementById('qImageInput');
      const qImgSelect = document.getElementById('qImageSelect');
      qImgInput.addEventListener('input', () => {
        if (this.draftQuestion) this.draftQuestion.image = qImgInput.value.trim();
        this.renderPreviewBox(document.getElementById('qImagePreview'), qImgInput.value.trim(), document.getElementById('qTitleInput').value);
      });
      qImgSelect.addEventListener('change', () => {
        if (!qImgSelect.value) return;
        qImgInput.value = qImgSelect.value;
        if (this.draftQuestion) this.draftQuestion.image = qImgSelect.value;
        this.renderPreviewBox(document.getElementById('qImagePreview'), qImgSelect.value, document.getElementById('qTitleInput').value);
      });

      // Question type change
      document.getElementById('qTypeSelect').addEventListener('change', (e) => {
        if (!this.draftQuestion) return;
        this.draftQuestion.type = e.target.value;
        this.toggleTypeSpecificSections();
        this.renderOptionsEditor();
      });

      // Add new question
      document.getElementById('btnAddQuestion').addEventListener('click', () => {
        const domain = this.getSelectedDomain();
        if (!domain) return;
        const newQ = {
          id: `q_${Date.now()}`,
          type: 'choice',
          title: '새 학습 문항 제목을 입력하세요',
          guide: '알맞은 그림이나 보기를 골라 보세요.',
          image: '',
          options: [
            { id: `o_${Date.now()}_1`, text: '정답 보기', image: 'assets/images/clothes/tshirt-front.svg', isCorrect: true },
            { id: `o_${Date.now()}_2`, text: '오답 보기', image: 'assets/images/clothes/tshirt-inside.svg', isCorrect: false }
          ],
          acceptedAnswers: [],
          quickChips: [],
          placeholder: '한 손가락 글자판으로 입력해 보세요',
          praiseText: '참 잘했어요! 스스로 멋지게 해결했어요.',
          hints: [
            { step: 1, title: '1단계 힌트', text: '그림의 중요한 부분을 천천히 살펴보세요.', image: 'assets/images/ui/hint-bulb.svg' }
          ]
        };
        domain.questions.push(newQ);
        this.selectedQuestionId = newQ.id;
        Storage.saveGameData(this.gameData);
        this.renderDomainList();
        this.renderQuestionList();
        this.loadSelectedQuestionIntoForm();
        this.showToast('새 문항이 추가되었습니다. 내용을 수정한 뒤 저장해 주세요.');
      });

      // Add option
      document.getElementById('btnAddOption').addEventListener('click', () => {
        if (!this.draftQuestion) return;
        this.draftQuestion.options.push({
          id: `o_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          text: '',
          image: '',
          isCorrect: this.draftQuestion.options.length === 0
        });
        this.renderOptionsEditor();
      });

      // Add hint
      document.getElementById('btnAddHint').addEventListener('click', () => {
        if (!this.draftQuestion) return;
        const nextStep = this.draftQuestion.hints.length + 1;
        this.draftQuestion.hints.push({
          step: nextStep,
          title: `${nextStep}단계 힌트`,
          text: '',
          image: 'assets/images/ui/hint-bulb.svg'
        });
        this.renderHintsEditor();
      });

      // Preset shoe wear 3-step hints & shoelace 4-step hints
      document.getElementById('btnPresetShoeWearHints').addEventListener('click', () => {
        if (!this.draftQuestion) return;
        this.draftQuestion.hints = Storage.deepClone(global.DEFAULT_SHOE_WEAR_HINTS);
        this.renderHintsEditor();
        this.showToast('신발 신고 벗기 3단계 기본 힌트를 불러왔습니다. 저장 버튼을 눌러 확정하세요.');
      });

      document.getElementById('btnPresetShoelaceHints').addEventListener('click', () => {
        if (!this.draftQuestion) return;
        this.draftQuestion.hints = Storage.deepClone(global.DEFAULT_SHOELACE_HINTS);
        this.renderHintsEditor();
        this.showToast('신발끈 묶기 4단계 기본 힌트를 불러왔습니다. 저장 버튼을 눌러 확정하세요.');
      });

      // Save question
      document.getElementById('btnSaveQuestion').addEventListener('click', () => {
        const domain = this.getSelectedDomain();
        if (!domain || !this.draftQuestion) return;

        const q = this.draftQuestion;
        q.type = document.getElementById('qTypeSelect').value;
        q.title = document.getElementById('qTitleInput').value.trim();
        q.guide = document.getElementById('qGuideInput').value.trim();
        q.praiseText = document.getElementById('qPraiseInput').value.trim();
        q.image = document.getElementById('qImageInput').value.trim();

        if (!q.title) {
          this.showToast('질문 문구를 입력해 주세요.');
          return;
        }

        if (q.type === 'choice') {
          if (q.options.length < 2) {
            this.showToast('객관식 문항은 선택지가 최소 2개 이상 필요합니다.');
            return;
          }
          if (!q.options.some((o) => o.isCorrect)) {
            this.showToast('정답 선택지를 최소 1개 이상 체크해 주세요.');
            return;
          }
        } else if (q.type === 'sequence') {
          if (q.options.length < 2) {
            this.showToast('순서 맞추기 문항은 항목이 최소 2개 이상 필요합니다.');
            return;
          }
        } else if (q.type === 'input') {
          const splitCsv = (str) =>
            String(str || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
          q.acceptedAnswers = splitCsv(document.getElementById('qAcceptedAnswersInput').value);
          q.quickChips = splitCsv(document.getElementById('qQuickChipsInput').value);
          q.placeholder = document.getElementById('qPlaceholderInput').value.trim();
        } else if (q.type === 'interactive') {
          const simSel = document.getElementById('qSimSelect');
          q.simId = simSel ? simSel.value || 'tshirt-fold' : 'tshirt-fold';
        }

        // Normalize hint step numbers
        q.hints = (q.hints || []).map((h, i) => ({
          step: i + 1,
          title: (h.title || `${i + 1}단계 힌트`).trim(),
          text: (h.text || '').trim(),
          image: (h.image || '').trim()
        }));

        const qIdx = domain.questions.findIndex((item) => item.id === q.id);
        if (qIdx >= 0) {
          domain.questions[qIdx] = Storage.deepClone(q);
        } else {
          domain.questions.push(Storage.deepClone(q));
        }

        const res = Storage.saveGameData(this.gameData);
        if (res.ok) {
          this.renderDomainList();
          this.renderQuestionList();
          this.showToast('✅ 문항이 저장되어 학생 화면에 즉시 반영되었습니다!');
        } else {
          this.showToast(`저장 오류: ${res.error}`);
        }
      });

      // Delete question
      document.getElementById('btnDeleteQuestion').addEventListener('click', () => {
        const domain = this.getSelectedDomain();
        if (!domain || !this.selectedQuestionId) return;
        if (!global.confirm('현재 선택한 문항을 삭제하시겠습니까?')) return;

        domain.questions = domain.questions.filter((q) => q.id !== this.selectedQuestionId);
        this.selectedQuestionId = domain.questions[0] ? domain.questions[0].id : null;
        Storage.saveGameData(this.gameData);
        this.renderDomainList();
        this.renderQuestionList();
        this.loadSelectedQuestionIntoForm();
        this.showToast('문항이 삭제되었습니다.');
      });

      // Reset current domain defaults
      document.getElementById('btnResetDomainDefault').addEventListener('click', () => {
        const domain = this.getSelectedDomain();
        if (!domain) return;
        if (!global.confirm(`"${domain.title}" 영역의 문항과 힌트를 초기 기본값으로 복원할까요?`)) return;
        this.gameData = Storage.resetDomainData(domain.id);
        const updatedDomain = this.getSelectedDomain();
        this.selectedQuestionId = updatedDomain && updatedDomain.questions[0] ? updatedDomain.questions[0].id : null;
        this.renderDomainList();
        this.renderDomainMeta();
        this.renderQuestionList();
        this.loadSelectedQuestionIntoForm();
        this.showToast('선택한 영역이 기본값으로 복원되었습니다.');
      });

      // Reset ALL defaults
      document.getElementById('btnResetAllDefaults').addEventListener('click', () => {
        if (!global.confirm('모든 6개 학습 영역의 문항·힌트·이미지 설정을 기본값으로 초기화할까요?\n(학생 날짜별 활동 기록은 삭제되지 않습니다.)')) {
          return;
        }
        this.gameData = Storage.resetGameData();
        this.selectedDomainId = this.gameData.domains[0].id;
        this.selectedQuestionId = this.gameData.domains[0].questions[0].id;
        this.renderDomainList();
        this.renderDomainMeta();
        this.renderQuestionList();
        this.loadSelectedQuestionIntoForm();
        this.showToast('전체 학습 내용이 초기 기본값으로 복원되었습니다.');
      });

      // Export & Import JSON
      document.getElementById('btnExportDataJson').addEventListener('click', () => {
        this.downloadFile(
          `clothing-curriculum-${Storage.getTodayDateStr()}.json`,
          JSON.stringify(this.gameData, null, 2),
          'application/json;charset=utf-8'
        );
      });

      document.getElementById('inputImportDataJson').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || ''));
            const res = Storage.saveGameData(parsed);
            if (!res.ok) {
              this.showToast(`불러오기 실패: ${res.error}`);
              return;
            }
            this.gameData = Storage.loadGameData();
            this.selectedDomainId = this.gameData.domains[0].id;
            this.selectedQuestionId = this.gameData.domains[0].questions[0] ? this.gameData.domains[0].questions[0].id : null;
            this.renderDomainList();
            this.renderDomainMeta();
            this.renderQuestionList();
            this.loadSelectedQuestionIntoForm();
            this.showToast('JSON 학습 데이터를 성공적으로 불러왔습니다!');
          } catch (err) {
            this.showToast('올바른 JSON 파일이 아닙니다.');
          } finally {
            e.target.value = '';
          }
        };
        reader.readAsText(file, 'utf-8');
      });
    },

    /* ==================== 날짜별 학생 기록 조회 ==================== */
    initRecordsTab() {
      const dateInput = document.getElementById('teacherRecordDate');
      const dates = Storage.getAvailableDates();
      const today = Storage.getTodayDateStr();
      dateInput.value = dates.includes(today) ? today : dates[0] || today;
      this.populateRecordDomainFilter();
      this.renderTeacherDateChips();
      this.renderRecordsView();
    },

    populateRecordDomainFilter() {
      const sel = document.getElementById('recordDomainFilter');
      if (!sel) return;
      const prev = sel.value || 'all';
      let html = '<option value="all">전체 영역</option>';
      this.gameData.domains.forEach((d, idx) => {
        html += `<option value="${Storage.escapeHtml(d.id)}">${idx + 1}. ${Storage.escapeHtml(d.title)}</option>`;
      });
      sel.innerHTML = html;
      sel.value = prev;
    },

    bindRecordEvents() {
      const dateInput = document.getElementById('teacherRecordDate');
      const modeSelect = document.getElementById('recordViewMode');
      const domainFilter = document.getElementById('recordDomainFilter');
      const studentFilter = document.getElementById('recordStudentFilter');

      dateInput.addEventListener('change', () => {
        this.renderTeacherDateChips();
        this.renderRecordsView();
      });
      modeSelect.addEventListener('change', () => this.renderRecordsView());
      domainFilter.addEventListener('change', () => this.renderRecordsView());
      studentFilter.addEventListener('input', () => this.renderRecordsView());

      document.getElementById('btnTeacherRecordToday').addEventListener('click', () => {
        dateInput.value = Storage.getTodayDateStr();
        this.renderTeacherDateChips();
        this.renderRecordsView();
      });

      document.getElementById('btnExportRecordsCsv').addEventListener('click', () => {
        const dStr = dateInput.value || Storage.getTodayDateStr();
        const filtered = this.getFilteredRecordsForDate(dStr);
        if (filtered.length === 0) {
          this.showToast('다운로드할 기록이 없습니다.');
          return;
        }
        const csv = Storage.exportRecordsToCSV(dStr, filtered);
        this.downloadFile(`의생활_학생기록_${dStr}.csv`, csv, 'text/csv;charset=utf-8');
        this.showToast(`${dStr} 기록 CSV 파일을 다운로드했습니다.`);
      });

      document.getElementById('btnExportRecordsJson').addEventListener('click', () => {
        const all = Storage.loadAllRecords();
        this.downloadFile(
          `의생활_전체기록백업_${Storage.getTodayDateStr()}.json`,
          JSON.stringify(all, null, 2),
          'application/json;charset=utf-8'
        );
        this.showToast('전체 날짜별 기록 백업 파일(JSON)을 다운로드했습니다.');
      });

      document.getElementById('btnClearSelectedDateRecords').addEventListener('click', () => {
        const dStr = dateInput.value;
        if (!dStr) return;
        if (!global.confirm(`${dStr} 날짜에 저장된 모든 학생 기록을 삭제할까요?`)) return;
        Storage.clearDateRecords(dStr);
        this.renderTeacherDateChips();
        this.renderRecordsView();
        this.showToast(`${dStr} 기록을 삭제했습니다.`);
      });
    },

    renderTeacherDateChips() {
      const wrap = document.getElementById('teacherDateChips');
      const dateInput = document.getElementById('teacherRecordDate');
      if (!wrap) return;

      const dates = Storage.getAvailableDates();
      const selected = dateInput ? dateInput.value : '';
      wrap.innerHTML = '';

      if (dates.length === 0) {
        wrap.innerHTML = '<span style="color:#64748b; font-size:0.9rem;">아직 저장된 학생 활동 기록이 없습니다. 학생 화면에서 활동하면 날짜별로 자동 누적됩니다.</span>';
        return;
      }

      dates.forEach((d) => {
        const cnt = Storage.getRecordsByDate(d).length;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `date-chip-btn ${d === selected ? 'active' : ''}`;
        btn.textContent = `${d} (${cnt}건)`;
        btn.addEventListener('click', () => {
          dateInput.value = d;
          this.renderTeacherDateChips();
          this.renderRecordsView();
        });
        wrap.appendChild(btn);
      });
    },

    getFilteredRecordsForDate(dateStr) {
      const domainId = document.getElementById('recordDomainFilter').value;
      const studentQuery = document.getElementById('recordStudentFilter').value.trim().toLowerCase();
      let records = Storage.getRecordsByDate(dateStr);

      if (domainId && domainId !== 'all') {
        records = records.filter((r) => r.domainId === domainId);
      }
      if (studentQuery) {
        records = records.filter((r) => String(r.studentName || '').toLowerCase().includes(studentQuery));
      }
      return records;
    },

    renderRecordsView() {
      const dateStr = document.getElementById('teacherRecordDate').value || Storage.getTodayDateStr();
      const mode = document.getElementById('recordViewMode').value;
      const records = this.getFilteredRecordsForDate(dateStr);

      // Summary stats
      const total = records.length;
      const graded = records.filter((r) => r.isCorrect !== null);
      const correct = records.filter((r) => r.isCorrect === true).length;
      const rate = graded.length > 0 ? Math.round((correct / graded.length) * 100) : 0;
      const hintUsed = records.filter((r) => r.usedHint).length;
      const uniqueDomains = new Set(records.map((r) => r.domainId).filter(Boolean)).size;

      document.getElementById('recordStatsGrid').innerHTML =
        `<div class="stat-card"><div class="stat-card-label">총 입력·활동 수</div><div class="stat-card-value">${total}건</div></div>` +
        `<div class="stat-card"><div class="stat-card-label">정답 수 (정답률)</div><div class="stat-card-value" style="color:#15803d;">${correct}건 (${rate}%)</div></div>` +
        `<div class="stat-card"><div class="stat-card-label">단계별 힌트 활용</div><div class="stat-card-value" style="color:#d97706;">${hintUsed}건</div></div>` +
        `<div class="stat-card"><div class="stat-card-label">참여 학습 영역</div><div class="stat-card-value" style="color:#6d28d9;">${uniqueDomains}개</div></div>`;

      const container = document.getElementById('teacherRecordsContainer');
      if (records.length === 0) {
        container.innerHTML = `<div class="empty-state">${Storage.escapeHtml(dateStr)} 날짜에 조건과 일치하는 학생 입력 기록이 없습니다.</div>`;
        return;
      }

      if (mode === 'timeline') {
        container.innerHTML = this.buildRecordsTableHtml(dateStr, records);
      } else {
        // Group by domain
        const groups = {};
        records.forEach((r) => {
          const key = r.domainTitle || '기타 활동';
          if (!groups[key]) groups[key] = [];
          groups[key].push(r);
        });

        container.innerHTML = Object.keys(groups)
          .map(
            (domainTitle) =>
              `<div class="records-group-box">` +
              `  <div class="records-group-head">` +
              `    <span>📂 ${Storage.escapeHtml(domainTitle)}</span>` +
              `    <span class="badge badge-blue">${groups[domainTitle].length}건</span>` +
              `  </div>` +
              this.buildRecordsTableHtml(dateStr, groups[domainTitle]) +
              `</div>`
          )
          .join('');
      }

      // Bind individual record delete buttons
      container.querySelectorAll('[data-del-rec-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const recId = btn.getAttribute('data-del-rec-id');
          if (!global.confirm('이 기록 1건을 삭제할까요?')) return;
          Storage.deleteRecord(dateStr, recId);
          this.renderTeacherDateChips();
          this.renderRecordsView();
          this.showToast('선택한 기록을 삭제했습니다.');
        });
      });
    },

    buildRecordsTableHtml(dateStr, records) {
      const rows = records
        .map((r) => {
          const resultBadge =
            r.isCorrect === true
              ? '<span class="badge badge-green">⭐ 정답</span>'
              : r.isCorrect === false
              ? '<span class="badge badge-amber">🔁 재도전</span>'
              : '<span class="badge badge-purple">✍️ 한마디</span>';
          const hintLabel = r.usedHint
            ? `<span class="badge badge-amber">사용 (${r.hintStepReached || 1}단계)</span>`
            : '<span style="color:#64748b;">미사용</span>';

          return (
            `<tr>` +
            `  <td style="white-space:nowrap;"><strong>${Storage.escapeHtml(r.timeStr)}</strong></td>` +
            `  <td style="white-space:nowrap;">${Storage.escapeHtml(r.studentName)}</td>` +
            `  <td>${Storage.escapeHtml(r.domainTitle)}</td>` +
            `  <td>${Storage.escapeHtml(r.questionTitle)}</td>` +
            `  <td style="font-weight:700; color:#1e3a8a;">${Storage.escapeHtml(r.answer)}</td>` +
            `  <td>${hintLabel}</td>` +
            `  <td style="white-space:nowrap;">${resultBadge}</td>` +
            `  <td><button type="button" class="btn btn-secondary btn-sm" data-del-rec-id="${Storage.escapeHtml(r.id)}">삭제</button></td>` +
            `</tr>`
          );
        })
        .join('');

      return (
        `<div class="records-table-wrap">` +
        `  <table class="records-table">` +
        `    <thead>` +
        `      <tr>` +
        `        <th>시각</th>` +
        `        <th>학생</th>` +
        `        <th>학습 영역</th>` +
        `        <th>문항</th>` +
        `        <th>학생 선택 / 입력 내용</th>` +
        `        <th>힌트 사용</th>` +
        `        <th>결과</th>` +
        `        <th>관리</th>` +
        `      </tr>` +
        `    </thead>` +
        `    <tbody>${rows}</tbody>` +
        `  </table>` +
        `</div>`
      );
    },

    /* ==================== 이미지 경로 일괄 점검 도구 ==================== */
    bindAssetCheckEvents() {
      const btn = document.getElementById('btnRefreshAssetCheck');
      if (btn) {
        btn.addEventListener('click', () => {
          this.renderAssetChecker();
          this.showToast('등록된 모든 이미지 경로를 다시 점검했습니다.');
        });
      }
    },

    renderAssetChecker() {
      const grid = document.getElementById('assetCheckerGrid');
      if (!grid) return;

      const pathSet = new Set();
      this.gameData.domains.forEach((d) => {
        if (d.thumbnail) pathSet.add(d.thumbnail.trim());
        (d.questions || []).forEach((q) => {
          if (q.image) pathSet.add(q.image.trim());
          (q.options || []).forEach((o) => {
            if (o.image) pathSet.add(o.image.trim());
          });
          (q.hints || []).forEach((h) => {
            if (h.image) pathSet.add(h.image.trim());
          });
        });
      });

      const paths = Array.from(pathSet).filter(Boolean);
      grid.innerHTML = '';

      paths.forEach((p) => {
        const card = document.createElement('div');
        card.className = 'asset-check-card';
        const statusId = `status_${Math.random().toString(36).slice(2, 9)}`;

        card.innerHTML =
          `<div class="asset-check-thumb safe-img-wrap">` +
          `  <img src="${Storage.escapeHtml(p)}" data-src-path="${Storage.escapeHtml(p)}" alt="${Storage.escapeHtml(p)}" />` +
          `</div>` +
          `<div id="${statusId}"><span class="badge badge-blue">확인 중...</span></div>` +
          `<div class="asset-check-path">${Storage.escapeHtml(p)}</div>`;

        const img = card.querySelector('img');
        const badgeWrap = card.querySelector(`#${statusId}`);
        img.addEventListener('load', () => {
          badgeWrap.innerHTML = '<span class="badge badge-green">✅ 정상 로드됨</span>';
        });
        img.addEventListener('error', () => {
          badgeWrap.innerHTML = '<span class="badge badge-red">⚠️ 파일 없음 (대체 카드 표시)</span>';
          global.handleAppImageError(img);
        });

        grid.appendChild(card);
      });
    },

    downloadFile(filename, content, mimeType) {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    TeacherApp.init();
  });

  global.TeacherApp = TeacherApp;
})(window);
