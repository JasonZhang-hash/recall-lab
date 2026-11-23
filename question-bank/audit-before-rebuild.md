# Recall Lab question-bank audit before rebuild

Date: 2026-07-24

## Scope

- Active server artifact: `static/index.html`
- Curriculum source: `rohitg00/ai-engineering-from-scratch`
- Quiz scope rebuilt: Phase 01 through Phase 18
- Chapter count: 406
- Previous card count: 1,093

## Sample findings

The early bank was uneven. Many Phase 01-09 cards already asked concrete
concept, mechanism, scenario, contrast, or diagnostic questions. For example,
the normalized-dot-product and metric-learning cards had one unambiguous
answer and explained the three misconceptions.

The later bank was not usable as an assessment:

- Phase 10 had 44 obviously generic cards.
- Phase 11 had 52.
- Every sampled card in Phases 12-18 used a generic or mismatched construction
  (57, 78, 124, 43, 50, 88, and 92 cards respectively).
- Typical stems included “Which implementation claim is sound?” or “Select the
  statement they should rely on,” without naming a testable mechanism.
- Options were often unrelated true fragments copied from other lessons, so
  the stem and answer tested different knowledge.
- Explanations repeated the answer and a stock sentence instead of explaining
  why each distractor failed.
- Correct answers were stored at original index 0 throughout most of the bank,
  creating a strong answer-position bias even though display-time shuffling
  partly concealed it.

## Rebuild rules

- Preserve the UI, chapter IDs, card IDs, and persistence schema.
- Size chapters by instructional importance:
  Extension 1, Supporting 2, Important 3, Core 4.
- Ground every card in the matching `docs/en.md`, the lesson `quiz.json` when
  available, or the lesson's Key Terms definitions.
- Reject chapter-title, outline, learning-objective, and generic “which
  statement” questions.
- Use four unique options and one unambiguous answer.
- Explain the correct answer and the specific meaning or failure of every
  distractor in English.
- Shuffle stored answer positions deterministically and validate the final
  embedded bank against the exported JSON.

## Final automated checks

- 1,093 cards across 406 chapters
- 1,093 unique IDs
- 1,093 unique stems
- zero duplicate option sets
- zero forbidden template hits
- four unique options on every card
- valid answer index on every card
- English-only stems, options, and explanations
- answer distribution: A 281, B 275, C 279, D 258
- no validation errors or warnings
