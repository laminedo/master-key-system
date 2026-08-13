/**
 * Personal Reflection Journal & Practice Log Module
 * Manages weekly reflection writing, focus ratings, prompt selection, and historical logs.
 */

export const WEEKLY_JOURNAL_PROMPTS = {
  1: [
    "What physical sensations or fidgeting arose when attempting complete stillness?",
    "How does recognizing 'The World Within' shift your attitude toward current external obstacles?",
    "What is one thought pattern you intend to govern more consciously this week?"
  ],
  2: [
    "When attempting to inhibit thought, what recurring mental distractions emerged?",
    "How have you noticed your subconscious mind carrying out past habits automatically?",
    "What constructive suggestion did you impress upon your subconscious today?"
  ],
  3: [
    "Did you experience any physical resistance or warmth around the Solar Plexus during relaxation?",
    "In what moments today did tension arise, and how did you consciously release it?",
    "How does bodily relaxation impact your clarity of thought?"
  ],
  4: [
    "What lingering grievance, resentment, or fear did you consciously let go of today?",
    "How does the realization of the spiritual 'I' change your sense of self-worth?",
    "What noble mental quality are you currently building into your character?"
  ],
  5: [
    "Describe your chosen visualization blueprint in vivid detail.",
    "Did your mental picture remain steady or did it fade? What helped clarify it?",
    "How do you feel when dwelling upon the completed reality of your ideal?"
  ],
  6: [
    "What object did you choose for concentration, and what subtle details did you notice?",
    "How long could you sustain undivided attention before the mind wandered?",
    "How did returning attention to the object strengthen your mental discipline?"
  ]
};

export class JournalManager {
  constructor(storageManager, onEntriesUpdated) {
    this.storageManager = storageManager;
    this.onEntriesUpdated = onEntriesUpdated;
  }

  getPromptsForWeek(weekNum) {
    if (WEEKLY_JOURNAL_PROMPTS[weekNum]) {
      return WEEKLY_JOURNAL_PROMPTS[weekNum];
    }
    return [
      `What were your key insights from practicing the Part ${weekNum} discipline today?`,
      "How are you applying the Law of Cause and Effect in your daily decisions?",
      "What changes in mental attitude or outward circumstances have you observed?"
    ];
  }

  saveEntry(weekNum, title, content, rating = 5, tags = []) {
    if (!content.trim()) return null;
    const entry = this.storageManager.saveJournalEntry(weekNum, title || `Week ${weekNum} Reflection`, content, rating, tags);
    if (this.onEntriesUpdated) {
      this.onEntriesUpdated(this.storageManager.getState().journalEntries);
    }
    return entry;
  }

  deleteEntry(id) {
    this.storageManager.deleteJournalEntry(id);
    if (this.onEntriesUpdated) {
      this.onEntriesUpdated(this.storageManager.getState().journalEntries);
    }
  }

  filterEntries(filterWeek = null, searchQuery = '') {
    const entries = this.storageManager.getState().journalEntries;
    return entries.filter(entry => {
      const matchWeek = filterWeek ? entry.week === Number(filterWeek) : true;
      const q = searchQuery.toLowerCase().trim();
      const matchSearch = q
        ? entry.title.toLowerCase().includes(q) ||
          entry.content.toLowerCase().includes(q) ||
          (entry.tags && entry.tags.some(t => t.toLowerCase().includes(q)))
        : true;
      return matchWeek && matchSearch;
    });
  }
}
