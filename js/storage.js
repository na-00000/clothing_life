/* ==========================================================================
   js/storage.js
   교사 커스텀 데이터 저장/불러오기/초기화, 날짜(YYYY-MM-DD)별 누적 기록 저장/조회,
   접근성 설정 저장, 안전한 JSON 파싱 및 이미지 로드 실패 대체 카드 헬퍼
   ========================================================================== */

(function (global) {
  'use strict';

  const KEYS = {
    CUSTOM_DATA: 'clothing_edu_custom_data_v1',
    RECORDS: 'clothing_edu_daily_records_v1',
    A11Y: 'clothing_edu_a11y_settings_v1',
    STUDENT_NAME: 'clothing_edu_student_name_v1'
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  /**
   * 로컬 타임존 기준 YYYY-MM-DD 반환 (UTC 변환 시 한국 오전 0~9시 날짜 어긋남 방지)
   */
  function getTodayDateStr(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getTimeStr(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  function safeReadJSON(key, fallbackValue) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallbackValue;
      const parsed = JSON.parse(raw);
      return parsed !== null && typeof parsed === 'object' ? parsed : fallbackValue;
    } catch (err) {
      console.warn(`[ClothingStorage] JSON 파싱 오류 (${key}), 기본값으로 복구합니다:`, err);
      return fallbackValue;
    }
  }

  function safeWriteJSON(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return { ok: true };
    } catch (err) {
      console.error(`[ClothingStorage] localStorage 저장 실패 (${key}):`, err);
      return { ok: false, error: err && err.message ? err.message : '저장 공간 오류' };
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * 이미지 로드 실패 시 대체 시각 카드로 안전하게 교체하는 전역 onerror 핸들러
   */
  global.handleAppImageError = function (imgEl) {
    if (!imgEl || imgEl.dataset.fallbackApplied === 'true') return;
    imgEl.dataset.fallbackApplied = 'true';
    const label = imgEl.getAttribute('alt') || '시각 자료';
    const srcPath = imgEl.getAttribute('data-src-path') || imgEl.getAttribute('src') || '경로 미지정';
    const wrapper = imgEl.parentElement;
    if (!wrapper) return;

    const card = document.createElement('div');
    card.className = 'img-fallback-card';
    card.setAttribute('role', 'img');
    card.setAttribute('aria-label', `${label} 대체 카드`);
    card.innerHTML =
      '<div class="img-fallback-icon" aria-hidden="true">🖼️</div>' +
      `<div class="img-fallback-title">${escapeHtml(label)}</div>` +
      `<div class="img-fallback-path">${escapeHtml(srcPath)}</div>`;

    imgEl.style.display = 'none';
    wrapper.appendChild(card);
  };

  /**
   * 안전 이미지 HTML 생성기 (경로 누락 시에도 즉시 대체 시각 카드 표시)
   */
  function renderSafeImage(src, alt, wrapClass) {
    const cleanSrc = (src || '').trim();
    const safeAlt = escapeHtml(alt || '학습 이미지');
    const cls = wrapClass ? `safe-img-wrap ${wrapClass}` : 'safe-img-wrap';

    if (!cleanSrc) {
      return (
        `<div class="${cls}">` +
        `<div class="img-fallback-card" role="img" aria-label="${safeAlt} 대체 카드">` +
        '<div class="img-fallback-icon" aria-hidden="true">🎨</div>' +
        `<div class="img-fallback-title">${safeAlt}</div>` +
        '<div class="img-fallback-path">이미지 경로를 지정하면 표시됩니다</div>' +
        '</div></div>'
      );
    }

    const safeSrc = escapeHtml(cleanSrc);
    return (
      `<div class="${cls}">` +
      `<img src="${safeSrc}" data-src-path="${safeSrc}" alt="${safeAlt}" loading="lazy" onerror="window.handleAppImageError(this)" />` +
      '</div>'
    );
  }

  /* ==================== 학습 데이터 (교사 커스텀 / 기본값) ==================== */

  function isValidGameData(data) {
    return (
      data &&
      typeof data === 'object' &&
      Array.isArray(data.domains) &&
      data.domains.length > 0 &&
      data.domains.every((d) => d && typeof d.id === 'string' && Array.isArray(d.questions))
    );
  }

  function loadGameData() {
    const fallback = deepClone(global.DEFAULT_GAME_DATA);
    const saved = safeReadJSON(KEYS.CUSTOM_DATA, null);
    if (!isValidGameData(saved)) {
      return fallback;
    }
    return saved;
  }

  function saveGameData(data) {
    if (!isValidGameData(data)) {
      return { ok: false, error: '유효하지 않은 학습 데이터 형식입니다.' };
    }
    data.updatedAt = new Date().toISOString();
    return safeWriteJSON(KEYS.CUSTOM_DATA, data);
  }

  function resetGameData() {
    try {
      global.localStorage.removeItem(KEYS.CUSTOM_DATA);
    } catch (err) {
      console.warn('[ClothingStorage] 초기화 중 오류:', err);
    }
    return deepClone(global.DEFAULT_GAME_DATA);
  }

  function resetDomainData(domainId) {
    const current = loadGameData();
    const defaultDomain = global.DEFAULT_GAME_DATA.domains.find((d) => d.id === domainId);
    if (!defaultDomain) return current;

    const idx = current.domains.findIndex((d) => d.id === domainId);
    if (idx >= 0) {
      current.domains[idx] = deepClone(defaultDomain);
    } else {
      current.domains.push(deepClone(defaultDomain));
    }
    saveGameData(current);
    return current;
  }

  /* ==================== 날짜별 학생 입력 기록 (누적 저장, 덮어쓰기 방지) ==================== */

  function loadAllRecords() {
    const raw = safeReadJSON(KEYS.RECORDS, {});
    const normalized = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      Object.keys(raw).forEach((dateKey) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && Array.isArray(raw[dateKey])) {
          normalized[dateKey] = raw[dateKey];
        }
      });
    }
    return normalized;
  }

  /**
   * 날짜별 기록 추가 (항상 최신 localStorage에서 다시 읽어 기존 기록에 누적 push)
   */
  function addRecord(entry) {
    const now = new Date();
    const dateStr = entry && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : getTodayDateStr(now);
    const allRecords = loadAllRecords();
    if (!Array.isArray(allRecords[dateStr])) {
      allRecords[dateStr] = [];
    }

    const record = {
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      date: dateStr,
      timestamp: now.toISOString(),
      timeStr: getTimeStr(now),
      studentName: (entry.studentName || loadStudentName() || '학생').trim(),
      domainId: entry.domainId || '',
      domainTitle: entry.domainTitle || '',
      questionId: entry.questionId || '',
      questionTitle: entry.questionTitle || '',
      activityType: entry.activityType || 'choice',
      answer: String(entry.answer == null ? '' : entry.answer),
      isCorrect: entry.isCorrect === true ? true : entry.isCorrect === false ? false : null,
      usedHint: Boolean(entry.usedHint),
      hintStepReached: Number(entry.hintStepReached || 0),
      memo: String(entry.memo || '')
    };

    allRecords[dateStr].push(record);
    const res = safeWriteJSON(KEYS.RECORDS, allRecords);
    return { ok: res.ok, record };
  }

  function getAvailableDates() {
    const all = loadAllRecords();
    return Object.keys(all)
      .filter((k) => Array.isArray(all[k]) && all[k].length > 0)
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
  }

  function getRecordsByDate(dateStr) {
    const all = loadAllRecords();
    const list = Array.isArray(all[dateStr]) ? all[dateStr] : [];
    return list.slice().sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')));
  }

  function deleteRecord(dateStr, recordId) {
    const all = loadAllRecords();
    if (!Array.isArray(all[dateStr])) return false;
    all[dateStr] = all[dateStr].filter((r) => r.id !== recordId);
    if (all[dateStr].length === 0) {
      delete all[dateStr];
    }
    return safeWriteJSON(KEYS.RECORDS, all).ok;
  }

  function clearDateRecords(dateStr) {
    const all = loadAllRecords();
    if (all[dateStr]) {
      delete all[dateStr];
      return safeWriteJSON(KEYS.RECORDS, all).ok;
    }
    return true;
  }

  function exportRecordsToCSV(dateStr, records) {
    const headers = ['날짜', '시각', '학생 이름', '학습 영역', '문항', '활동 유형', '입력/선택 내용', '결과', '힌트 사용', '확인한 힌트 단계', '메모'];
    const csvEscape = (val) => `"${String(val == null ? '' : val).replace(/"/g, '""')}"`;

    const rows = [headers.map(csvEscape).join(',')];
    records.forEach((r) => {
      const resultLabel = r.isCorrect === true ? '정답' : r.isCorrect === false ? '재도전' : '활동 메모';
      rows.push(
        [
          r.date || dateStr,
          r.timeStr || '',
          r.studentName || '',
          r.domainTitle || '',
          r.questionTitle || '',
          r.activityType || '',
          r.answer || '',
          resultLabel,
          r.usedHint ? '사용' : '미사용',
          r.hintStepReached ? `${r.hintStepReached}단계` : '-',
          r.memo || ''
        ]
          .map(csvEscape)
          .join(',')
      );
    });

    // UTF-8 BOM for clean Korean display in Excel
    return '\uFEFF' + rows.join('\r\n');
  }

  /* ==================== 학생 이름 & 접근성 설정 ==================== */

  function loadStudentName() {
    try {
      return global.localStorage.getItem(KEYS.STUDENT_NAME) || '';
    } catch (err) {
      return '';
    }
  }

  function saveStudentName(name) {
    try {
      global.localStorage.setItem(KEYS.STUDENT_NAME, String(name || '').trim());
    } catch (err) {
      console.warn('[ClothingStorage] 학생 이름 저장 실패:', err);
    }
  }

  function loadA11ySettings() {
    const defaults = {
      scale: 100,
      align: 'bottom',
      touchGuard: true,
      tts: true,
      voiceURI: ''
    };
    const saved = safeReadJSON(KEYS.A11Y, null);
    if (!saved) return defaults;
    return {
      scale: [100, 80, 65].includes(Number(saved.scale)) ? Number(saved.scale) : 100,
      align: saved.align === 'center' ? 'center' : 'bottom',
      touchGuard: typeof saved.touchGuard === 'boolean' ? saved.touchGuard : true,
      tts: typeof saved.tts === 'boolean' ? saved.tts : true,
      voiceURI: typeof saved.voiceURI === 'string' ? saved.voiceURI : ''
    };
  }

  function saveA11ySettings(settings) {
    return safeWriteJSON(KEYS.A11Y, settings);
  }

  global.ClothingStorage = {
    KEYS,
    deepClone,
    escapeHtml,
    getTodayDateStr,
    getTimeStr,
    renderSafeImage,
    loadGameData,
    saveGameData,
    resetGameData,
    resetDomainData,
    loadAllRecords,
    addRecord,
    getAvailableDates,
    getRecordsByDate,
    deleteRecord,
    clearDateRecords,
    exportRecordsToCSV,
    loadStudentName,
    saveStudentName,
    loadA11ySettings,
    saveA11ySettings
  };
})(window);
