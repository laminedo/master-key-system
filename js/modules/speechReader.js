/**
 * Web Speech API Text-to-Speech Reader
 * Enables hands-free audio listening to Master Key lessons with sentence/paragraph tracking.
 */

export class SpeechReader {
  constructor() {
    this.synth = window.speechSynthesis || null;
    this.currentUtterance = null;
    this.isPlaying = false;
    this.isPaused = false;
    this.paragraphs = [];
    this.currentIndex = 0;
    this.onParagraphChange = null;
    this.onStateChange = null;
    this.rate = 1.0;
    this.pitch = 1.0;
    this.selectedVoice = null;
    this.initVoices();
  }

  initVoices() {
    if (!this.synth) return;
    if (speechSynthesis.onvoiceschanged !== undefined) {
      speechSynthesis.onvoiceschanged = () => {
        this.getAvailableVoices();
      };
    }
  }

  getAvailableVoices() {
    if (!this.synth) return [];
    const voices = this.synth.getVoices();
    // Prefer English natural/premium voices
    return voices.filter(v => v.lang.startsWith('en'));
  }

  loadParagraphs(paragraphList, onParagraphChange = null, onStateChange = null) {
    this.stop();
    this.paragraphs = paragraphList;
    this.currentIndex = 0;
    this.onParagraphChange = onParagraphChange;
    this.onStateChange = onStateChange;
  }

  play() {
    if (!this.synth || !this.paragraphs.length) return;

    if (this.isPaused) {
      this.synth.resume();
      this.isPaused = false;
      this.isPlaying = true;
      this.notifyState();
      return;
    }

    this.speakCurrentParagraph();
  }

  speakCurrentParagraph() {
    if (this.currentIndex >= this.paragraphs.length) {
      this.stop();
      return;
    }

    if (this.synth.speaking) {
      this.synth.cancel();
    }

    const currentItem = this.paragraphs[this.currentIndex];
    const textToSpeak = typeof currentItem === 'string' ? currentItem : currentItem.text;

    this.currentUtterance = new SpeechSynthesisUtterance(textToSpeak);
    this.currentUtterance.rate = this.rate;
    this.currentUtterance.pitch = this.pitch;

    if (this.selectedVoice) {
      this.currentUtterance.voice = this.selectedVoice;
    } else {
      const voices = this.getAvailableVoices();
      const preferred = voices.find(v => v.name.includes('Natural') || v.name.includes('Daniel') || v.name.includes('Samantha') || v.name.includes('Google'));
      if (preferred) this.currentUtterance.voice = preferred;
    }

    this.currentUtterance.onstart = () => {
      this.isPlaying = true;
      this.isPaused = false;
      if (this.onParagraphChange) {
        this.onParagraphChange(this.currentIndex, currentItem);
      }
      this.notifyState();
    };

    this.currentUtterance.onend = () => {
      if (this.isPlaying) {
        this.currentIndex++;
        if (this.currentIndex < this.paragraphs.length) {
          this.speakCurrentParagraph();
        } else {
          this.stop();
        }
      }
    };

    this.currentUtterance.onerror = (e) => {
      console.warn('SpeechSynthesis error:', e);
      this.stop();
    };

    this.synth.speak(this.currentUtterance);
  }

  pause() {
    if (this.synth && this.isPlaying && !this.isPaused) {
      this.synth.pause();
      this.isPaused = true;
      this.isPlaying = false;
      this.notifyState();
    }
  }

  stop() {
    if (this.synth) {
      this.synth.cancel();
    }
    this.isPlaying = false;
    this.isPaused = false;
    this.currentIndex = 0;
    if (this.onParagraphChange) {
      this.onParagraphChange(-1, null);
    }
    this.notifyState();
  }

  setRate(newRate) {
    this.rate = Math.max(0.5, Math.min(2.0, newRate));
    if (this.isPlaying) {
      // restart current paragraph with new speed
      this.speakCurrentParagraph();
    }
  }

  setVoice(voice) {
    this.selectedVoice = voice;
  }

  jumpToParagraph(index) {
    if (index >= 0 && index < this.paragraphs.length) {
      this.currentIndex = index;
      if (this.isPlaying) {
        this.speakCurrentParagraph();
      }
    }
  }

  notifyState() {
    if (this.onStateChange) {
      this.onStateChange({
        isPlaying: this.isPlaying,
        isPaused: this.isPaused,
        currentIndex: this.currentIndex,
        total: this.paragraphs.length
      });
    }
  }
}
