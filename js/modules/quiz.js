/**
 * Study Questions & Flashcard Assessment Engine
 * Enables interactive self-testing on Charles F. Haanel's 10 weekly review questions.
 */

export class StudyQuizEngine {
  constructor(storageManager, onStateChange) {
    this.storageManager = storageManager;
    this.onStateChange = onStateChange;

    this.currentWeekData = null;
    this.currentIndex = 0;
    this.isFlipped = false;
    this.scores = {}; // { index: true/false }
    this.isCompleted = false;
  }

  loadWeek(weekData) {
    this.currentWeekData = weekData;
    this.currentIndex = 0;
    this.isFlipped = false;
    this.scores = {};
    this.isCompleted = false;
    this.notify();
  }

  flipCard() {
    this.isFlipped = !this.isFlipped;
    this.notify();
  }

  nextQuestion() {
    if (!this.currentWeekData || !this.currentWeekData.studyQuestions) return;
    if (this.currentIndex < this.currentWeekData.studyQuestions.length - 1) {
      this.currentIndex++;
      this.isFlipped = false;
      this.notify();
    }
  }

  prevQuestion() {
    if (this.currentIndex > 0) {
      this.currentIndex--;
      this.isFlipped = false;
      this.notify();
    }
  }

  jumpToQuestion(index) {
    if (this.currentWeekData && index >= 0 && index < this.currentWeekData.studyQuestions.length) {
      this.currentIndex = index;
      this.isFlipped = false;
      this.notify();
    }
  }

  recordAnswer(isMastered) {
    this.scores[this.currentIndex] = isMastered;

    const totalQuestions = this.currentWeekData.studyQuestions.length;
    const answeredCount = Object.keys(this.scores).length;

    if (answeredCount === totalQuestions) {
      this.finishQuiz();
    } else {
      this.nextQuestion();
    }
    this.notify();
  }

  finishQuiz() {
    this.isCompleted = true;
    const total = this.currentWeekData.studyQuestions.length;
    const correct = Object.values(this.scores).filter(Boolean).length;

    this.storageManager.saveQuizScore(this.currentWeekData.week, correct, total);
    this.notify();
  }

  resetQuiz() {
    this.currentIndex = 0;
    this.isFlipped = false;
    this.scores = {};
    this.isCompleted = false;
    this.notify();
  }

  notify() {
    if (!this.currentWeekData || !this.currentWeekData.studyQuestions) return;

    const questions = this.currentWeekData.studyQuestions;
    const currentQ = questions[this.currentIndex];
    const total = questions.length;
    const answeredCount = Object.keys(this.scores).length;
    const correctCount = Object.values(this.scores).filter(Boolean).length;

    if (this.onStateChange) {
      this.onStateChange({
        week: this.currentWeekData.week,
        currentIndex: this.currentIndex,
        currentQuestion: currentQ ? currentQ.q : '',
        currentAnswer: currentQ ? currentQ.a : '',
        isFlipped: this.isFlipped,
        totalQuestions: total,
        answeredCount,
        correctCount,
        isCompleted: this.isCompleted,
        scores: this.scores,
        allQuestions: questions
      });
    }
  }
}
