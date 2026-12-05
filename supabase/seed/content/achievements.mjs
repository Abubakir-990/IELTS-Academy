// Achievement definitions. Codes must match ACHIEVEMENT_CODES in
// src/config/gamification.ts; evaluation happens on the server.

export default [
  { code: "diagnostic_done", title: "Starting line", description: "Complete the diagnostic test.", icon: "flag", category: "milestone", xp_reward: 25, threshold: 1 },
  { code: "first_test", title: "First steps", description: "Submit your first listening or reading test.", icon: "check-circle", category: "exam", xp_reward: 25, threshold: 1 },
  { code: "first_essay", title: "Pen to paper", description: "Submit your first writing task for evaluation.", icon: "pen-line", category: "skill", xp_reward: 25, threshold: 1 },
  { code: "first_speaking", title: "Finding your voice", description: "Complete your first speaking practice session.", icon: "mic", category: "skill", xp_reward: 25, threshold: 1 },
  { code: "first_speaking_mock", title: "Full interview", description: "Complete a full three-part speaking test.", icon: "messages-square", category: "exam", xp_reward: 50, threshold: 1 },
  { code: "full_mock", title: "Exam ready", description: "Complete a full mock exam with all four skills.", icon: "trophy", category: "exam", xp_reward: 100, threshold: 1 },
  { code: "streak_3", title: "Warming up", description: "Study three days in a row.", icon: "flame", category: "streak", xp_reward: 15, threshold: 3 },
  { code: "streak_7", title: "One-week streak", description: "Study seven days in a row.", icon: "flame", category: "streak", xp_reward: 40, threshold: 7 },
  { code: "streak_30", title: "Habit formed", description: "Study thirty days in a row.", icon: "flame", category: "streak", xp_reward: 200, threshold: 30 },
  { code: "words_25", title: "Word collector", description: "Master 25 vocabulary words.", icon: "book-a", category: "vocabulary", xp_reward: 30, threshold: 25 },
  { code: "words_100", title: "Lexical resource", description: "Master 100 vocabulary words.", icon: "library", category: "vocabulary", xp_reward: 100, threshold: 100 },
  { code: "grammar_10", title: "Grammar groundwork", description: "Complete 10 grammar quizzes.", icon: "spell-check", category: "skill", xp_reward: 40, threshold: 10 },
  { code: "band_7", title: "Band 7 club", description: "Reach an estimated band of 7.0 or higher in any skill.", icon: "award", category: "milestone", xp_reward: 100, threshold: 1 },
];
