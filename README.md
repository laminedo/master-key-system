# The Master Key System — 24-Week Interactive Training Web Application

An interactive, offline-first digital study companion and mental training system for Charles F. Haanel's 1912 classic, **The Master Key System**.

---

## Features

1. **Complete 24-Week Curriculum**:
   - Complete 24 chapters with Letters of Transmittal and numbered paragraphs.
   - Exact practical exercises for each week (Physical Stillness, Mental Inhibition, Solar Plexus Activation, Visualization, Concentration, etc.).
   - 10 study & self-testing review questions per week with Haanel's authentic answers.
   - Daily affirmations and principles of universal law.

2. **Meditation & Mental Exercise Studio**:
   - Customizable countdown timer (5, 10, 15, 20, 30 minutes).
   - **Web Audio API Synthesizer**: Pure synthesized Tibetan Singing Bowls and Temple Gongs without external audio files.
   - **Ambient Soundscapes**: Alpha Waves (10Hz focus tone), Theta Waves (6Hz deep meditation), and Organic Rain acoustics.
   - Live breathing pacer and cycling exercise cues tailored to each week.

3. **Audio Voice Reader (Text-to-Speech)**:
   - Web Speech API integration with speed control (0.85x – 1.4x) and synchronized paragraph highlighting.

4. **Interactive Flashcard Quiz Room**:
   - 3D flipcards for all 10 weekly questions.
   - Self-scoring ("Needs Review" vs "Mastered") and mastery percentage tracking.

5. **Personal Reflection Journal**:
   - Pre-loaded weekly prompts based on the lesson's exercise.
   - Star focus ratings (1–5 stars), tag filters, and searchable history.

6. **Data Ownership & Aesthetics**:
   - 4 color palettes: **Warm Parchment** (default classic study), **Midnight Luxury** (slate/gold), **Classic Dark** (charcoal/bronze), and **Minimalist Light** (warm ivory).
   - LocalStorage persistence with full JSON Export and Import capabilities.

---

## How to Run Locally

You can run the application with Python's built-in HTTP server:

```bash
cd /Users/lamine/.gemini/antigravity/scratch/master-key-system
python3 -m http.server 8080
```

Then open your browser and navigate to:
[http://localhost:8080](http://localhost:8080)

Or open `index.html` directly in any modern browser.
