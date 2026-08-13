/**
 * LocalStorage & State Persistence Manager
 * Handles progress tracking, daily streaks, meditation logs, journal entries, and settings.
 */

const STORAGE_KEY = 'mks_app_state_v1';

const DEFAULT_STATE = {
  currentWeek: 1,
  currentDay: 1,
  unlockedAll: false,
  completedWeeks: [],
  completedExercises: {}, // { "1": ["2026-08-13", ...], ... }
  quizScores: {}, // { "1": { correct: 9, total: 10, mastered: true }, ... }
  journalEntries: [], // [ { id, week, date, rating, title, content, tags }, ... ]
  meditationLogs: [], // [ { id, week, date, durationMinutes, exerciseTitle, notes }, ... ]
  bookmarks: [], // [ { week, paragraphNum, text, timestamp }, ... ]
  favoriteAffirmations: [1], // array of week ids
  streak: {
    count: 1,
    lastActiveDate: new Date().toISOString().split('T')[0],
    history: [new Date().toISOString().split('T')[0]]
  },
  settings: {
    theme: 'parchment', // 'parchment' | 'midnight' | 'dark' | 'light'
    fontSize: 18, // base font size in px
    fontFamily: 'serif', // 'serif' | 'sans'
    audioVolume: 0.7,
    ambientSound: 'alpha', // 'off' | 'alpha' | 'theta' | 'rain'
    ambientVolume: 0.3,
    ttsRate: 1.0,
    ttsVoice: null
  }
};

export class StorageManager {
  constructor() {
    this.state = this.loadState();
    this.updateStreak();
  }

  loadState() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      const parsed = JSON.parse(data);
      return {
        ...DEFAULT_STATE,
        ...parsed,
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
        streak: { ...DEFAULT_STATE.streak, ...(parsed.streak || {}) }
      };
    } catch (e) {
      console.error('Error loading state from localStorage:', e);
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  }

  saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.error('Error saving state to localStorage:', e);
    }
  }

  getState() {
    return this.state;
  }

  updateStreak() {
    const today = new Date().toISOString().split('T')[0];
    const streak = this.state.streak;

    if (!streak.history.includes(today)) {
      const lastDate = new Date(streak.lastActiveDate);
      const currentDate = new Date(today);
      const diffTime = Math.abs(currentDate - lastDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        streak.count += 1;
      } else if (diffDays > 1) {
        streak.count = 1;
      }
      streak.lastActiveDate = today;
      streak.history.push(today);
      this.saveState();
    }
  }

  setCurrentWeek(weekNum) {
    if (weekNum >= 1 && weekNum <= 24) {
      this.state.currentWeek = weekNum;
      this.saveState();
    }
  }

  setCurrentDay(dayNum) {
    if (dayNum >= 1 && dayNum <= 7) {
      this.state.currentDay = dayNum;
      this.saveState();
    }
  }

  toggleUnlockAll() {
    this.state.unlockedAll = !this.state.unlockedAll;
    this.saveState();
    return this.state.unlockedAll;
  }

  isWeekUnlocked(weekNum) {
    if (this.state.unlockedAll) return true;
    if (weekNum <= this.state.currentWeek) return true;
    if (this.state.completedWeeks.includes(weekNum - 1)) return true;
    return false;
  }

  markWeekCompleted(weekNum) {
    if (!this.state.completedWeeks.includes(weekNum)) {
      this.state.completedWeeks.push(weekNum);
      if (weekNum < 24 && this.state.currentWeek <= weekNum) {
        this.state.currentWeek = weekNum + 1;
        this.state.currentDay = 1;
      }
      this.saveState();
    }
  }

  logMeditation(weekNum, durationMinutes, exerciseTitle, notes = '') {
    const entry = {
      id: 'med_' + Date.now(),
      week: weekNum,
      date: new Date().toISOString(),
      durationMinutes,
      exerciseTitle,
      notes
    };
    this.state.meditationLogs.unshift(entry);

    if (!this.state.completedExercises[weekNum]) {
      this.state.completedExercises[weekNum] = [];
    }
    this.state.completedExercises[weekNum].push(new Date().toISOString());

    this.updateStreak();
    this.saveState();
    return entry;
  }

  saveJournalEntry(weekNum, title, content, rating = 5, tags = []) {
    const entry = {
      id: 'jnl_' + Date.now(),
      week: weekNum,
      date: new Date().toISOString(),
      title,
      content,
      rating,
      tags
    };
    this.state.journalEntries.unshift(entry);
    this.updateStreak();
    this.saveState();
    return entry;
  }

  deleteJournalEntry(id) {
    this.state.journalEntries = this.state.journalEntries.filter(e => e.id !== id);
    this.saveState();
  }

  saveQuizScore(weekNum, correctCount, totalCount) {
    this.state.quizScores[weekNum] = {
      correct: correctCount,
      total: totalCount,
      percentage: Math.round((correctCount / totalCount) * 100),
      mastered: correctCount >= 8,
      date: new Date().toISOString()
    };
    this.saveState();
  }

  toggleBookmark(weekNum, paragraphNum, text) {
    const index = this.state.bookmarks.findIndex(
      b => b.week === weekNum && b.paragraphNum === paragraphNum
    );
    if (index >= 0) {
      this.state.bookmarks.splice(index, 1);
    } else {
      this.state.bookmarks.push({
        week: weekNum,
        paragraphNum,
        text: text.substring(0, 140) + (text.length > 140 ? '...' : ''),
        timestamp: Date.now()
      });
    }
    this.saveState();
    return index < 0; // true if added
  }

  isBookmarked(weekNum, paragraphNum) {
    return this.state.bookmarks.some(
      b => b.week === weekNum && b.paragraphNum === paragraphNum
    );
  }

  toggleFavoriteAffirmation(weekNum) {
    const index = this.state.favoriteAffirmations.indexOf(weekNum);
    if (index >= 0) {
      this.state.favoriteAffirmations.splice(index, 1);
    } else {
      this.state.favoriteAffirmations.push(weekNum);
    }
    this.saveState();
    return index < 0;
  }

  updateSettings(partialSettings) {
    this.state.settings = {
      ...this.state.settings,
      ...partialSettings
    };
    this.saveState();
  }

  exportDataJSON() {
    return JSON.stringify(this.state, null, 2);
  }

  importDataJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed && typeof parsed === 'object') {
        this.state = {
          ...DEFAULT_STATE,
          ...parsed
        };
        this.saveState();
        return true;
      }
    } catch (e) {
      console.error('Import failed:', e);
    }
    return false;
  }

  resetAllData() {
    this.state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    this.saveState();
  }
}
