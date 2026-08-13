/**
 * Meditation & Mental Exercise Studio Timer
 * Handles countdown, phase progression, breathing pacer, cue rotation, and audio chime triggers.
 */

export class MeditationTimer {
  constructor(audioEngine, onTick, onPhaseChange, onComplete) {
    this.audioEngine = audioEngine;
    this.onTick = onTick;
    this.onPhaseChange = onPhaseChange;
    this.onComplete = onComplete;

    this.totalSeconds = 15 * 60;
    this.remainingSeconds = 15 * 60;
    this.timerInterval = null;
    this.isRunning = false;
    this.isPaused = false;
    this.currentWeekData = null;
    this.currentCueIndex = 0;
    this.cueInterval = null;

    // Breath Pacer state: 4s inhale, 4s hold, 4s exhale, 4s hold
    this.breathCycleSeconds = 16;
  }

  setWeekData(weekData) {
    this.currentWeekData = weekData;
    const duration = (weekData && weekData.exercise && weekData.exercise.durationMinutes) || 15;
    this.setDuration(duration);
  }

  setDuration(minutes) {
    if (this.isRunning) return;
    this.totalSeconds = minutes * 60;
    this.remainingSeconds = this.totalSeconds;
    this.currentCueIndex = 0;
    this.notifyTick();
  }

  start() {
    if (this.isRunning && !this.isPaused) return;

    if (!this.isPaused) {
      // Starting from beginning: Play opening Tibetan bell
      this.audioEngine.playBowlChime(216, 6.0);
      if (this.onPhaseChange) {
        this.onPhaseChange('PREPARATION', 'Find your posture, still the body, and breathe deeply.');
      }
    }

    this.isRunning = true;
    this.isPaused = false;

    this.timerInterval = setInterval(() => {
      this.tick();
    }, 1000);

    // Rotate cues every 90 seconds
    this.startCueRotation();
  }

  pause() {
    if (!this.isRunning || this.isPaused) return;
    this.isPaused = true;
    clearInterval(this.timerInterval);
    clearInterval(this.cueInterval);
    this.notifyTick();
  }

  reset() {
    clearInterval(this.timerInterval);
    clearInterval(this.cueInterval);
    this.isRunning = false;
    this.isPaused = false;
    this.remainingSeconds = this.totalSeconds;
    this.currentCueIndex = 0;
    this.notifyTick();
  }

  tick() {
    if (this.remainingSeconds <= 0) {
      this.complete();
      return;
    }

    this.remainingSeconds--;

    // Halfway chime trigger
    if (this.remainingSeconds === Math.floor(this.totalSeconds / 2)) {
      this.audioEngine.playIntervalBell();
    }

    // 1-minute warning
    if (this.remainingSeconds === 60) {
      if (this.onPhaseChange) {
        this.onPhaseChange('INTEGRATION', 'Begin returning awareness. Maintain internal poise and peace.');
      }
    }

    this.notifyTick();
  }

  complete() {
    clearInterval(this.timerInterval);
    clearInterval(this.cueInterval);
    this.isRunning = false;
    this.isPaused = false;
    this.remainingSeconds = 0;

    // Play final grand gong
    this.audioEngine.playCompletionGong();

    const elapsedMinutes = Math.round(this.totalSeconds / 60);
    if (this.onComplete) {
      this.onComplete({
        elapsedMinutes,
        week: this.currentWeekData ? this.currentWeekData.week : 1,
        exerciseTitle: this.currentWeekData && this.currentWeekData.exercise ? this.currentWeekData.exercise.title : 'Mental Discipline'
      });
    }
  }

  startCueRotation() {
    if (!this.currentWeekData || !this.currentWeekData.exercise || !this.currentWeekData.exercise.cues) return;
    const cues = this.currentWeekData.exercise.cues;

    // Set initial cue
    this.currentCueIndex = 0;
    if (this.onPhaseChange) {
      this.onPhaseChange('FOCUS', cues[0]);
    }

    this.cueInterval = setInterval(() => {
      this.currentCueIndex = (this.currentCueIndex + 1) % cues.length;
      if (this.onPhaseChange) {
        this.onPhaseChange('FOCUS', cues[this.currentCueIndex]);
      }
    }, 45000); // cycle cue every 45s
  }

  notifyTick() {
    const minutes = Math.floor(this.remainingSeconds / 60);
    const seconds = this.remainingSeconds % 60;
    const progress = (this.totalSeconds - this.remainingSeconds) / this.totalSeconds;

    if (this.onTick) {
      this.onTick({
        minutes,
        seconds,
        formattedTime: `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
        progress,
        isRunning: this.isRunning,
        isPaused: this.isPaused
      });
    }
  }
}
