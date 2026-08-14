/**
 * The Master Key System - Application Controller
 * Orchestrates views, audio synthesizer, TTS reader, meditation timer, quiz engine, and journal.
 */

import { CURRICULUM_DATA } from './data/masterKeyCurriculum.js';
import { GLOSSARY_DATA } from './data/glossaryData.js';
import { StorageManager } from './modules/storage.js';
import { AudioEngine } from './modules/audioEngine.js';
import { SpeechReader } from './modules/speechReader.js';
import { MeditationTimer } from './modules/timer.js';
import { StudyQuizEngine } from './modules/quiz.js';
import { JournalManager } from './modules/journal.js';

class App {
  constructor() {
    this.storage = new StorageManager();
    this.audio = new AudioEngine();
    this.speech = new SpeechReader();
    
    this.timer = new MeditationTimer(
      this.audio,
      (tickData) => this.onTimerTick(tickData),
      (phase, cue) => this.onTimerPhaseChange(phase, cue),
      (compData) => this.onTimerComplete(compData)
    );

    this.quiz = new StudyQuizEngine(this.storage, (state) => this.onQuizStateChange(state));
    this.journal = new JournalManager(this.storage, (entries) => this.renderJournalTimeline(entries));

    this.currentView = 'roadmap';
    this.selectedWeek = this.storage.getState().currentWeek || 1;
    this.currentAffirmationIndex = 0;
    this.activeStarRating = 5;

    this.init();
  }

  init() {
    this.applySettings();
    this.bindNavigation();
    this.bindHeaderActions();
    this.bindReaderEvents();
    this.bindTimerEvents();
    this.bindQuizEvents();
    this.bindJournalEvents();
    this.bindGlossaryEvents();
    this.bindSettingsEvents();

    this.renderDashboard();
    this.renderCurriculumGrid();
    this.populateWeekSelectors();
    this.renderGlossary();
    this.loadWeekInReader(this.selectedWeek);
    this.timer.setWeekData(CURRICULUM_DATA.find(w => w.week === this.selectedWeek));
    this.quiz.loadWeek(CURRICULUM_DATA.find(w => w.week === this.selectedWeek));
    this.renderAffirmation(0);
    this.renderJournalTimeline(this.storage.getState().journalEntries);
  }

  // --------------------------------------------------------------------------
  // Navigation & View Routing
  // --------------------------------------------------------------------------
  switchView(viewName) {
    this.currentView = viewName;
    document.querySelectorAll('.main-view').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));

    const targetView = document.getElementById(`view-${viewName}`);
    const targetNav = document.getElementById(`nav-tab-${viewName}`);

    if (targetView) targetView.classList.add('active');
    if (targetNav) targetNav.classList.add('active');

    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Refresh view data
    if (viewName === 'roadmap') {
      this.renderDashboard();
      this.renderCurriculumGrid();
    } else if (viewName === 'reader') {
      this.loadWeekInReader(this.selectedWeek);
    } else if (viewName === 'studio') {
      const weekData = CURRICULUM_DATA.find(w => w.week === this.selectedWeek);
      this.timer.setWeekData(weekData);
      this.updateStudioGuideCard(weekData);
    } else if (viewName === 'quiz') {
      const weekData = CURRICULUM_DATA.find(w => w.week === this.selectedWeek);
      this.quiz.loadWeek(weekData);
    } else if (viewName === 'journal') {
      this.updateJournalWeekSelect();
      this.renderJournalTimeline(this.storage.getState().journalEntries);
    }
  }

  bindNavigation() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const view = btn.getAttribute('data-view');
        if (view) this.switchView(view);
      });
    });

    const homeBrand = document.getElementById('btn-brand-home');
    if (homeBrand) {
      homeBrand.addEventListener('click', () => this.switchView('roadmap'));
    }

    const heroContinue = document.getElementById('hero-btn-continue');
    if (heroContinue) {
      heroContinue.addEventListener('click', () => {
        this.selectedWeek = this.storage.getState().currentWeek || 1;
        this.switchView('reader');
      });
    }

    const heroStudio = document.getElementById('hero-btn-studio');
    if (heroStudio) {
      heroStudio.addEventListener('click', () => {
        this.selectedWeek = this.storage.getState().currentWeek || 1;
        this.switchView('studio');
      });
    }
  }

  // --------------------------------------------------------------------------
  // Header Actions & Preferences
  // --------------------------------------------------------------------------
  bindHeaderActions() {
    const quickBell = document.getElementById('btn-quick-bell');
    if (quickBell) {
      quickBell.addEventListener('click', () => {
        this.audio.playBowlChime(216, 5.0);
      });
    }

    const themeToggle = document.getElementById('btn-theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        const themes = ['parchment', 'midnight', 'dark', 'light'];
        const current = document.documentElement.getAttribute('data-theme') || 'parchment';
        const nextIndex = (themes.indexOf(current) + 1) % themes.length;
        const nextTheme = themes[nextIndex];
        document.documentElement.setAttribute('data-theme', nextTheme);
        this.storage.updateSettings({ theme: nextTheme });
        const themeSelect = document.getElementById('settings-theme-select');
        if (themeSelect) themeSelect.value = nextTheme;
      });
    }

    const unlockToggle = document.getElementById('btn-toggle-unlock-mode');
    if (unlockToggle) {
      unlockToggle.addEventListener('click', () => {
        const isUnlocked = this.storage.toggleUnlockAll();
        document.getElementById('unlock-mode-label').textContent = isUnlocked ? 'All Unlocked' : 'Sequential Mode';
        this.renderCurriculumGrid();
      });
    }
  }

  applySettings() {
    const s = this.storage.getState().settings;
    if (s.theme) {
      document.documentElement.setAttribute('data-theme', s.theme);
      const sel = document.getElementById('settings-theme-select');
      if (sel) sel.value = s.theme;
    }
    if (s.fontSize) {
      const article = document.getElementById('reader-article-content');
      if (article) article.style.fontSize = `${s.fontSize}px`;
    }
    this.updateStreakBadge();
  }

  updateStreakBadge() {
    const streak = this.storage.getState().streak;
    const badge = document.getElementById('streak-count-text');
    if (badge) {
      badge.textContent = `${streak.count} Day${streak.count === 1 ? '' : 's'} Streak`;
    }
  }

  // --------------------------------------------------------------------------
  // View 1: 24-Week Roadmap & Dashboard
  // --------------------------------------------------------------------------
  renderDashboard() {
    const state = this.storage.getState();
    const currentWeek = state.currentWeek || 1;
    const weekData = CURRICULUM_DATA.find(w => w.week === currentWeek) || CURRICULUM_DATA[0];

    const heroTitle = document.getElementById('hero-active-title');
    const heroDesc = document.getElementById('hero-active-desc');
    if (heroTitle) heroTitle.textContent = weekData.title;
    if (heroDesc) heroDesc.textContent = weekData.subtitle + '. ' + weekData.principle;

    // Calculate metrics
    const completedCount = state.completedWeeks.length;
    const progressPct = Math.round((completedCount / 24) * 100);
    const totalMinutes = state.meditationLogs.reduce((acc, log) => acc + (log.durationMinutes || 0), 0);
    const masteredQuizzes = Object.values(state.quizScores).filter(q => q.mastered).length;

    document.getElementById('stat-progress-pct').textContent = `${progressPct}%`;
    document.getElementById('stat-current-week-label').textContent = `Week ${currentWeek}`;
    document.getElementById('stat-med-minutes').textContent = `${totalMinutes}m`;
    document.getElementById('stat-quiz-mastered').textContent = `${masteredQuizzes} / 24`;
    this.updateStreakBadge();
  }

  renderCurriculumGrid() {
    const container = document.getElementById('curriculum-cards-container');
    if (!container) return;

    const state = this.storage.getState();
    const currentWeek = state.currentWeek || 1;

    container.innerHTML = CURRICULUM_DATA.map(w => {
      const isUnlocked = this.storage.isWeekUnlocked(w.week);
      const isCompleted = state.completedWeeks.includes(w.week);
      const isActive = w.week === currentWeek;

      let statusBadge = '';
      if (isCompleted) {
        statusBadge = '<span class="week-status-badge status-completed">Completed</span>';
      } else if (isActive) {
        statusBadge = '<span class="week-status-badge status-active">Active</span>';
      } else if (!isUnlocked) {
        statusBadge = '<span class="week-status-badge status-locked">Locked</span>';
      }

      const cardClass = `week-card ${isActive ? 'is-active' : ''} ${isCompleted ? 'is-completed' : ''} ${!isUnlocked ? 'is-locked' : ''}`;

      return `
        <div class="${cardClass}">
          <div>
            <div class="week-card-top">
              <span class="week-num-badge">Part ${w.week}</span>
              ${statusBadge}
            </div>
            <h3 class="week-card-title">${w.title.replace(`Week ${w.week}: `, '')}</h3>
            <p class="week-card-subtitle">${w.subtitle}</p>
          </div>
          <div class="week-card-actions">
            <button class="card-action-btn btn-read-week" data-week="${w.week}">
              Read
            </button>
            <button class="card-action-btn btn-studio-week" data-week="${w.week}">
              Exercise
            </button>
            <button class="card-action-btn btn-quiz-week" data-week="${w.week}">
              Quiz
            </button>
          </div>
        </div>
      `;
    }).join('');

    // Attach card action listeners
    container.querySelectorAll('.btn-read-week').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const week = Number(btn.getAttribute('data-week'));
        this.selectedWeek = week;
        this.switchView('reader');
      });
    });

    container.querySelectorAll('.btn-studio-week').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const week = Number(btn.getAttribute('data-week'));
        this.selectedWeek = week;
        this.switchView('studio');
      });
    });

    container.querySelectorAll('.btn-quiz-week').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const week = Number(btn.getAttribute('data-week'));
        this.selectedWeek = week;
        this.switchView('quiz');
      });
    });
  }

  // --------------------------------------------------------------------------
  // View 2: Lesson Reader
  // --------------------------------------------------------------------------
  populateWeekSelectors() {
    const readerSelect = document.getElementById('reader-week-select');
    const journalSelect = document.getElementById('journal-week-select');

    const optionsHTML = CURRICULUM_DATA.map(w => `<option value="${w.week}">${w.title}</option>`).join('');

    if (readerSelect) {
      readerSelect.innerHTML = optionsHTML;
      readerSelect.value = this.selectedWeek;
      readerSelect.addEventListener('change', (e) => {
        this.selectedWeek = Number(e.target.value);
        this.loadWeekInReader(this.selectedWeek);
      });
    }

    if (journalSelect) {
      journalSelect.innerHTML = optionsHTML;
      journalSelect.value = this.selectedWeek;
    }
  }

  loadWeekInReader(weekNum) {
    const weekData = CURRICULUM_DATA.find(w => w.week === weekNum) || CURRICULUM_DATA[0];
    const container = document.getElementById('reader-article-content');
    const select = document.getElementById('reader-week-select');
    if (select) select.value = weekNum;

    if (!container) return;

    this.speech.stop();

    const paragraphsHTML = weekData.paragraphs.map(p => {
      const isBookmarked = this.storage.isBookmarked(weekNum, p.num);
      return `
        <div class="lesson-paragraph" data-para-num="${p.num}" id="para-${weekNum}-${p.num}">
          <span class="para-num">${p.num}.</span>
          <p style="margin: 0;">${p.text}</p>
          <button class="para-bookmark-btn ${isBookmarked ? 'active' : ''}" data-para-num="${p.num}" title="Bookmark this paragraph">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="${isBookmarked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"></path></svg>
          </button>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <header class="chapter-header">
        <span class="chapter-badge">The Master Key System • Part ${weekData.week}</span>
        <h1 class="chapter-title">${weekData.title}</h1>
        <div class="chapter-subtitle">${weekData.subtitle}</div>
      </header>

      <div class="transmittal-box">
        <strong>Letter of Transmittal</strong>
        <p style="margin: 0;">${weekData.transmittal}</p>
      </div>

      <div class="lesson-content-body">
        ${paragraphsHTML}
      </div>

      <div class="reader-exercise-card">
        <span class="exercise-tag">Part ${weekData.week} Practical Exercise</span>
        <h3 class="exercise-title">${weekData.exercise.title}</h3>
        <p class="exercise-instructions">${weekData.exercise.instructions}</p>
        <button class="btn-primary" id="btn-reader-open-studio">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
          <span>Practice Exercise in Meditation Studio</span>
        </button>
      </div>
    `;

    // Hook up exercise button inside article
    const openStudioBtn = document.getElementById('btn-reader-open-studio');
    if (openStudioBtn) {
      openStudioBtn.addEventListener('click', () => {
        this.switchView('studio');
      });
    }

    // Hook up bookmark buttons
    container.querySelectorAll('.para-bookmark-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const paraNum = Number(btn.getAttribute('data-para-num'));
        const para = weekData.paragraphs.find(p => p.num === paraNum);
        if (para) {
          const added = this.storage.toggleBookmark(weekNum, paraNum, para.text);
          btn.classList.toggle('active', added);
          const icon = btn.querySelector('svg');
          if (icon) icon.setAttribute('fill', added ? 'currentColor' : 'none');
        }
      });
    });

    // Prepare speech text
    this.speech.loadParagraphs(
      weekData.paragraphs,
      (idx, item) => {
        document.querySelectorAll('.lesson-paragraph').forEach(el => el.classList.remove('is-speaking'));
        if (item) {
          const activeEl = document.getElementById(`para-${weekNum}-${item.num}`);
          if (activeEl) {
            activeEl.classList.add('is-speaking');
            activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
      },
      (state) => {
        const playIcon = document.getElementById('tts-icon-play');
        const pauseIcon = document.getElementById('tts-icon-pause');
        const label = document.getElementById('tts-status-label');
        if (state.isPlaying) {
          if (playIcon) playIcon.style.display = 'none';
          if (pauseIcon) pauseIcon.style.display = 'block';
          if (label) label.textContent = `Speaking Paragraph ${state.currentIndex + 1} of ${state.total}`;
        } else {
          if (playIcon) playIcon.style.display = 'block';
          if (pauseIcon) pauseIcon.style.display = 'none';
          if (label) label.textContent = 'Voice Audio Reader';
        }
      }
    );
  }

  bindReaderEvents() {
    // TTS play/pause toggle
    const ttsPlayBtn = document.getElementById('btn-tts-play');
    if (ttsPlayBtn) {
      ttsPlayBtn.addEventListener('click', () => {
        if (this.speech.isPlaying) {
          this.speech.pause();
        } else {
          this.speech.play();
        }
      });
    }

    const ttsStopBtn = document.getElementById('btn-tts-stop');
    if (ttsStopBtn) {
      ttsStopBtn.addEventListener('click', () => this.speech.stop());
    }

    const ttsRateSelect = document.getElementById('tts-rate-select');
    if (ttsRateSelect) {
      ttsRateSelect.addEventListener('change', (e) => {
        this.speech.setRate(Number(e.target.value));
      });
    }

    // Font Controls
    const fontInc = document.getElementById('btn-font-increase');
    const fontDec = document.getElementById('btn-font-decrease');
    const fontToggle = document.getElementById('btn-font-family-toggle');
    const article = document.getElementById('reader-article-content');

    if (fontInc && article) {
      fontInc.addEventListener('click', () => {
        const currentSize = parseInt(window.getComputedStyle(article).fontSize, 10) || 18;
        if (currentSize < 26) {
          article.style.fontSize = `${currentSize + 2}px`;
          this.storage.updateSettings({ fontSize: currentSize + 2 });
        }
      });
    }

    if (fontDec && article) {
      fontDec.addEventListener('click', () => {
        const currentSize = parseInt(window.getComputedStyle(article).fontSize, 10) || 18;
        if (currentSize > 14) {
          article.style.fontSize = `${currentSize - 2}px`;
          this.storage.updateSettings({ fontSize: currentSize - 2 });
        }
      });
    }

    if (fontToggle && article) {
      fontToggle.addEventListener('click', () => {
        const isSerif = article.classList.contains('font-serif');
        article.classList.toggle('font-serif', !isSerif);
        article.classList.toggle('font-sans', isSerif);
        fontToggle.textContent = isSerif ? 'Font: Sans' : 'Font: Serif';
      });
    }

    // Reader Navigation (Prev / Next)
    const prevBtn = document.getElementById('btn-reader-prev');
    const completeNextBtn = document.getElementById('btn-reader-complete-next');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (this.selectedWeek > 1) {
          this.selectedWeek--;
          this.loadWeekInReader(this.selectedWeek);
        }
      });
    }

    if (completeNextBtn) {
      completeNextBtn.addEventListener('click', () => {
        this.storage.markWeekCompleted(this.selectedWeek);
        if (this.selectedWeek < 24) {
          this.selectedWeek++;
          this.loadWeekInReader(this.selectedWeek);
        } else {
          alert('Congratulations! You have completed all 24 weeks of The Master Key System!');
          this.switchView('roadmap');
        }
      });
    }
  }

  // --------------------------------------------------------------------------
  // View 3: Meditation Studio & Timer
  // --------------------------------------------------------------------------
  bindTimerEvents() {
    const toggleBtn = document.getElementById('btn-timer-toggle');
    const resetBtn = document.getElementById('btn-timer-reset');
    const ambSelect = document.getElementById('ambient-sound-select');
    const ambSlider = document.getElementById('ambient-volume-slider');
    const muteBtn = document.getElementById('btn-ambient-mute-toggle');

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        if (this.timer.isRunning && !this.timer.isPaused) {
          // Pause timer & immediately stop ambient soundscape
          this.timer.pause();
          this.audio.pauseAmbient();
          document.getElementById('btn-timer-toggle-text').textContent = 'Resume';
        } else {
          // Start or resume timer
          this.timer.start();
          document.getElementById('btn-timer-toggle-text').textContent = 'Pause';
          
          // Resume/Start ambient soundscape if not set to off or muted
          const ambType = ambSelect ? ambSelect.value : 'alpha';
          const ambVol = ambSlider ? parseFloat(ambSlider.value) : 0.3;
          if (ambType !== 'off' && !this.audio.isMuted) {
            this.audio.startAmbient(ambType, ambVol);
          }
        }
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.timer.reset();
        this.audio.stopAmbient();
        document.getElementById('btn-timer-toggle-text').textContent = 'Begin Discipline';
      });
    }

    // Direct Mute / Sound Toggle Button
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        const isMuted = this.audio.toggleMute();
        const muteIcon = document.getElementById('ambient-mute-icon');
        const muteText = document.getElementById('ambient-mute-text');
        
        if (isMuted) {
          if (muteIcon) muteIcon.textContent = '🔇';
          if (muteText) muteText.textContent = 'Unmute';
          muteBtn.style.color = '#c94a29';
        } else {
          if (muteIcon) muteIcon.textContent = '🔊';
          if (muteText) muteText.textContent = 'Mute';
          muteBtn.style.color = '';

          // Resume sound if timer is actively running
          if (this.timer.isRunning && !this.timer.isPaused && ambSelect && ambSelect.value !== 'off') {
            this.audio.startAmbient(ambSelect.value, parseFloat(ambSlider.value));
          }
        }
      });
    }

    // Duration preset pills
    document.querySelectorAll('.duration-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.duration-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        const min = Number(pill.getAttribute('data-min'));
        this.timer.setDuration(min);
      });
    });

    // Ambient sound selector
    if (ambSelect) {
      ambSelect.addEventListener('change', (e) => {
        if (e.target.value === 'off') {
          this.audio.stopAmbient();
        } else if (this.timer.isRunning && !this.timer.isPaused && !this.audio.isMuted) {
          this.audio.startAmbient(e.target.value, parseFloat(ambSlider.value));
        }
      });
    }

    if (ambSlider) {
      ambSlider.addEventListener('input', (e) => {
        if (this.timer.isRunning && !this.timer.isPaused && !this.audio.isMuted && ambSelect && ambSelect.value !== 'off') {
          this.audio.startAmbient(ambSelect.value, parseFloat(e.target.value));
        }
      });
    }
  }

  onTimerTick(tickData) {
    const display = document.getElementById('timer-display');
    if (display) display.textContent = tickData.formattedTime;
  }

  onTimerPhaseChange(phase, cueText) {
    const cueDisplay = document.getElementById('timer-cue-display');
    const phaseText = document.getElementById('timer-phase-text');
    if (cueDisplay) cueDisplay.textContent = cueText;
    if (phaseText) {
      if (phase === 'PREPARATION') phaseText.textContent = 'Preparation & Stillness';
      else if (phase === 'FOCUS') phaseText.textContent = 'Mental Discipline';
      else if (phase === 'INTEGRATION') phaseText.textContent = 'Integration & Peace';
    }
  }

  onTimerComplete(compData) {
    document.getElementById('btn-timer-toggle-text').textContent = 'Begin Discipline';
    this.audio.stopAmbient();

    // Log meditation session
    this.storage.logMeditation(compData.week, compData.elapsedMinutes, compData.exerciseTitle);

    // Show Post-Session Reflection Modal
    const modal = document.getElementById('modal-post-session');
    const summary = document.getElementById('post-session-summary');
    if (summary) {
      summary.textContent = `You completed ${compData.elapsedMinutes} minutes of "${compData.exerciseTitle}" for Week ${compData.week}.`;
    }
    if (modal) modal.classList.add('active');
  }

  updateStudioGuideCard(weekData) {
    if (!weekData || !weekData.exercise) return;
    document.getElementById('studio-week-tag').textContent = `Week ${weekData.week} Discipline`;
    document.getElementById('studio-exercise-title').textContent = weekData.exercise.title;
    document.getElementById('studio-exercise-instructions').textContent = weekData.exercise.instructions;
  }

  // --------------------------------------------------------------------------
  // View 4: Study Questions & Quiz Engine
  // --------------------------------------------------------------------------
  bindQuizEvents() {
    const card = document.getElementById('flashcard-card');
    const flipBtn = document.getElementById('btn-quiz-flip');
    const reviewBtn = document.getElementById('btn-quiz-review');
    const masteredBtn = document.getElementById('btn-quiz-mastered');

    if (card) {
      card.addEventListener('click', () => this.quiz.flipCard());
    }

    if (flipBtn) {
      flipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.quiz.flipCard();
      });
    }

    if (reviewBtn) {
      reviewBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.quiz.recordAnswer(false);
      });
    }

    if (masteredBtn) {
      masteredBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.quiz.recordAnswer(true);
      });
    }
  }

  onQuizStateChange(state) {
    const cardWrapper = document.getElementById('flashcard-card');
    const qText = document.getElementById('quiz-question-text');
    const aText = document.getElementById('quiz-answer-text');
    const counter = document.getElementById('quiz-question-counter');
    const scoreBadge = document.getElementById('quiz-score-badge');
    const progressFill = document.getElementById('quiz-progress-fill');
    const weekTag = document.getElementById('quiz-week-tag');

    if (cardWrapper) {
      cardWrapper.classList.toggle('flipped', state.isFlipped);
    }

    if (weekTag) weekTag.textContent = `Week ${state.week} Study Review`;
    if (qText) qText.textContent = state.currentQuestion;
    if (aText) aText.textContent = state.currentAnswer;
    if (counter) counter.textContent = `Question ${state.currentIndex + 1} of ${state.totalQuestions}`;
    if (scoreBadge) scoreBadge.textContent = `Mastered: ${state.correctCount} / ${state.totalQuestions}`;

    if (progressFill) {
      const pct = Math.round(((state.currentIndex + 1) / state.totalQuestions) * 100);
      progressFill.style.width = `${pct}%`;
    }

    // Render full Q&A list accordion
    const listContainer = document.getElementById('quiz-full-list-container');
    if (listContainer && state.allQuestions) {
      listContainer.innerHTML = state.allQuestions.map((item, idx) => `
        <div style="background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 1rem 1.25rem; margin-bottom: 0.75rem;">
          <div style="font-weight: 600; font-size: 0.95rem; color: var(--text-primary); margin-bottom: 0.35rem;">
            ${idx + 1}. ${item.q}
          </div>
          <div style="font-size: 0.88rem; color: var(--text-secondary); line-height: 1.5;">
            <strong style="color: var(--accent-gold);">Haanel:</strong> ${item.a}
          </div>
        </div>
      `).join('');
    }

    if (state.isCompleted) {
      alert(`Quiz completed! You mastered ${state.correctCount} out of ${state.totalQuestions} questions for Week ${state.week}.`);
    }
  }

  // --------------------------------------------------------------------------
  // View 5: Personal Reflection Journal
  // --------------------------------------------------------------------------
  updateJournalWeekSelect() {
    const select = document.getElementById('journal-week-select');
    if (!select) return;
    select.value = this.selectedWeek;
    this.renderJournalPrompts(this.selectedWeek);

    select.addEventListener('change', (e) => {
      this.renderJournalPrompts(Number(e.target.value));
    });
  }

  renderJournalPrompts(weekNum) {
    const container = document.getElementById('journal-prompt-pills');
    if (!container) return;

    const prompts = this.journal.getPromptsForWeek(weekNum);
    container.innerHTML = prompts.map(p => `
      <button class="prompt-pill" type="button">${p}</button>
    `).join('');

    container.querySelectorAll('.prompt-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const textarea = document.getElementById('journal-input-content');
        if (textarea) {
          textarea.value = `Prompt: ${btn.textContent}\n\n` + textarea.value;
          textarea.focus();
        }
      });
    });
  }

  bindJournalEvents() {
    // Star rating picker
    const starButtons = document.querySelectorAll('#journal-star-picker .star-btn');
    starButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        this.activeStarRating = Number(btn.getAttribute('data-rating'));
        starButtons.forEach(b => {
          const r = Number(b.getAttribute('data-rating'));
          b.classList.toggle('active', r <= this.activeStarRating);
        });
      });
    });

    // Save Journal Entry
    const saveBtn = document.getElementById('btn-journal-save');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const weekNum = Number(document.getElementById('journal-week-select').value);
        const title = document.getElementById('journal-input-title').value.trim();
        const content = document.getElementById('journal-input-content').value.trim();

        if (!content) {
          alert('Please write some notes or observations for your reflection.');
          return;
        }

        this.journal.saveEntry(weekNum, title, content, this.activeStarRating);

        // Clear inputs
        document.getElementById('journal-input-title').value = '';
        document.getElementById('journal-input-content').value = '';
      });
    }

    // Journal Search Filter
    const searchInput = document.getElementById('journal-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const filtered = this.journal.filterEntries(null, e.target.value);
        this.renderJournalTimeline(filtered);
      });
    }

    // Post-Meditation Quick Log Modal
    const postSaveBtn = document.getElementById('btn-post-session-save');
    const postSkipBtn = document.getElementById('btn-post-session-skip');
    const postCloseBtn = document.getElementById('btn-post-session-close');
    const modal = document.getElementById('modal-post-session');

    const closeModal = () => {
      if (modal) modal.classList.remove('active');
    };

    if (postSaveBtn) {
      postSaveBtn.addEventListener('click', () => {
        const notes = document.getElementById('post-session-notes').value.trim();
        if (notes) {
          this.journal.saveEntry(this.selectedWeek, `Week ${this.selectedWeek} Post-Meditation`, notes, 5);
        }
        document.getElementById('post-session-notes').value = '';
        closeModal();
      });
    }

    if (postSkipBtn) postSkipBtn.addEventListener('click', closeModal);
    if (postCloseBtn) postCloseBtn.addEventListener('click', closeModal);
  }

  renderJournalTimeline(entries) {
    const container = document.getElementById('journal-timeline-container');
    const countLabel = document.getElementById('journal-count-label');
    if (!container) return;

    if (countLabel) {
      countLabel.textContent = `${entries.length} Reflection${entries.length === 1 ? '' : 's'} Recorded`;
    }

    if (!entries.length) {
      container.innerHTML = `
        <div style="text-align: center; padding: 3rem 1rem; color: var(--text-muted);">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin-bottom: 0.75rem; opacity: 0.5;"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
          <div style="font-weight: 500; font-size: 0.95rem;">No journal entries yet</div>
          <div style="font-size: 0.82rem; margin-top: 0.25rem;">Record your daily meditation reflections and mental breakthroughs.</div>
        </div>
      `;
      return;
    }

    container.innerHTML = entries.map(entry => {
      const dateStr = new Date(entry.date).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
      const stars = '★'.repeat(entry.rating || 5);

      return `
        <div class="journal-entry-card" id="entry-${entry.id}">
          <div class="entry-header">
            <span class="entry-week-tag">Week ${entry.week}</span>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <span style="color: var(--accent-gold); font-size: 0.9rem;">${stars}</span>
              <span class="entry-date">${dateStr}</span>
              <button class="btn-delete-entry" data-id="${entry.id}" style="color: var(--text-muted); font-size: 0.8rem; padding: 0.2rem;" title="Delete Entry">✕</button>
            </div>
          </div>
          <h4 class="entry-title">${entry.title}</h4>
          <p class="entry-body">${entry.content}</p>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.btn-delete-entry').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        if (confirm('Delete this reflection entry?')) {
          this.journal.deleteEntry(id);
        }
      });
    });
  }

  // --------------------------------------------------------------------------
  // View 6: Glossary & Affirmation Studio
  // --------------------------------------------------------------------------
  bindGlossaryEvents() {
    const chimeBtn = document.getElementById('btn-affirmation-chime');
    const nextBtn = document.getElementById('btn-affirmation-next');
    const copyBtn = document.getElementById('btn-affirmation-copy');

    if (chimeBtn) {
      chimeBtn.addEventListener('click', () => {
        this.audio.playBowlChime(216, 5.0);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        this.currentAffirmationIndex = (this.currentAffirmationIndex + 1) % CURRICULUM_DATA.length;
        this.renderAffirmation(this.currentAffirmationIndex);
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const text = document.getElementById('affirmation-display-text').textContent;
        navigator.clipboard.writeText(text).then(() => {
          copyBtn.querySelector('span').textContent = 'Copied!';
          setTimeout(() => {
            copyBtn.querySelector('span').textContent = 'Copy Text';
          }, 2000);
        });
      });
    }
  }

  renderAffirmation(index) {
    const weekData = CURRICULUM_DATA[index] || CURRICULUM_DATA[0];
    const textEl = document.getElementById('affirmation-display-text');
    if (textEl) {
      textEl.textContent = `"${weekData.dailyAffirmation}"`;
    }
  }

  renderGlossary() {
    const container = document.getElementById('glossary-cards-container');
    if (!container) return;

    container.innerHTML = GLOSSARY_DATA.map(item => `
      <div class="glossary-card">
        <span class="glossary-category">${item.category}</span>
        <h3 class="glossary-term">${item.term}</h3>
        <p class="glossary-definition">${item.definition}</p>
        <div style="margin-top: 0.75rem; font-size: 0.78rem; color: var(--accent-gold); font-style: italic;">
          "${item.keyQuote}"
        </div>
      </div>
    `).join('');
  }

  // --------------------------------------------------------------------------
  // Settings & Data Backup
  // --------------------------------------------------------------------------
  bindSettingsEvents() {
    const openBtn = document.getElementById('btn-settings-open');
    const closeBtn = document.getElementById('btn-settings-close');
    const modal = document.getElementById('modal-settings');

    if (openBtn && modal) {
      openBtn.addEventListener('click', () => modal.classList.add('active'));
    }

    if (closeBtn && modal) {
      closeBtn.addEventListener('click', () => modal.classList.remove('active'));
    }

    const themeSelect = document.getElementById('settings-theme-select');
    if (themeSelect) {
      themeSelect.addEventListener('change', (e) => {
        document.documentElement.setAttribute('data-theme', e.target.value);
        this.storage.updateSettings({ theme: e.target.value });
      });
    }

    const unlockSelect = document.getElementById('settings-unlock-select');
    if (unlockSelect) {
      unlockSelect.addEventListener('change', (e) => {
        const isUnlocked = e.target.value === 'unlocked';
        this.storage.state.unlockedAll = isUnlocked;
        this.storage.saveState();
        document.getElementById('unlock-mode-label').textContent = isUnlocked ? 'All Unlocked' : 'Sequential Mode';
        this.renderCurriculumGrid();
      });
    }

    // Export JSON Backup
    const exportBtn = document.getElementById('btn-export-backup');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const data = this.storage.exportDataJSON();
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `master-key-system-backup-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    // Import JSON Backup
    const importInput = document.getElementById('input-import-backup');
    if (importInput) {
      importInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          const success = this.storage.importDataJSON(event.target.result);
          if (success) {
            alert('Backup successfully restored!');
            location.reload();
          } else {
            alert('Failed to parse backup file. Please ensure it is a valid JSON export.');
          }
        };
        reader.readAsText(file);
      });
    }

    // Reset Data
    const resetBtn = document.getElementById('btn-reset-data');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to reset all your progress, reflections, and meditation logs? This cannot be undone.')) {
          this.storage.resetAllData();
          location.reload();
        }
      });
    }
  }
}

// Instantiate application on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.MasterKeyApp = new App();
});
