/** Client-safe diagnostic questions (no answers here — see answer-key.ts). */
export interface DiagnosticQuestion {
  id: string;
  section: "grammar" | "vocabulary" | "reading";
  prompt: string;
  options: string[];
  passage?: string;
}

const PASSAGE_A = `Urban beekeeping has grown rapidly in many European cities over the past decade. Supporters argue that rooftop hives help pollinate parks and gardens, and that locally produced honey reconnects residents with food production. However, some ecologists have raised concerns. They point out that honeybees compete with wild bee species for the same limited flowers, and in areas where hive density is high, wild bee populations may decline. Several city councils now require beekeepers to register their hives, and a few have begun planting additional wildflower corridors to ensure there is enough food for all pollinators.`;

const PASSAGE_B = `The four-day working week, in which employees work 32 hours for the same pay, has been trialled by companies in several countries. Early reports suggested that staff felt less stressed and took fewer sick days, while productivity in most participating firms remained stable. Critics note that the trials mainly involved office-based businesses that volunteered to participate, so the results may not apply to sectors such as healthcare or manufacturing, where work must be covered around the clock. Researchers agree that longer and more varied studies are needed before firm conclusions can be drawn.`;

export const DIAGNOSTIC_QUESTIONS: DiagnosticQuestion[] = [
  // Grammar (A2 → C1)
  { id: "g1", section: "grammar", prompt: "She ___ to work by bus every day.", options: ["go", "goes", "is go", "going"] },
  { id: "g2", section: "grammar", prompt: "I ___ my keys. I can't find them anywhere.", options: ["lost", "have lost", "had lose", "am losing"] },
  { id: "g3", section: "grammar", prompt: "If it ___ tomorrow, we will cancel the picnic.", options: ["will rain", "rains", "rained", "would rain"] },
  { id: "g4", section: "grammar", prompt: "The new bridge ___ by the end of next year.", options: ["will complete", "will be completed", "is completing", "completes"] },
  { id: "g5", section: "grammar", prompt: "The scientist ___ research changed the field received an award.", options: ["who", "which", "whose", "whom"] },
  { id: "g6", section: "grammar", prompt: "If I ___ about the traffic, I would have left earlier.", options: ["knew", "had known", "have known", "would know"] },
  { id: "g7", section: "grammar", prompt: "Not only ___ the deadline, but they also exceeded the budget.", options: ["they missed", "did they miss", "they did miss", "missed they"] },
  { id: "g8", section: "grammar", prompt: "The number of students choosing online courses ___ risen sharply.", options: ["have", "has", "are", "were"] },
  // Vocabulary
  { id: "v1", section: "vocabulary", prompt: "Choose the word closest in meaning to 'purchase'.", options: ["sell", "buy", "borrow", "lend"] },
  { id: "v2", section: "vocabulary", prompt: "Governments should ___ more money in renewable energy.", options: ["spend on", "invest", "pay", "give"] },
  { id: "v3", section: "vocabulary", prompt: "Choose the word closest in meaning to 'significant'.", options: ["minor", "considerable", "temporary", "obvious"] },
  { id: "v4", section: "vocabulary", prompt: "The data ___ that unemployment fell in the second quarter.", options: ["indicates", "tells about", "speaks", "says to"] },
  { id: "v5", section: "vocabulary", prompt: "Choose the best collocation: ___ a conclusion.", options: ["make", "reach", "do", "take"] },
  { id: "v6", section: "vocabulary", prompt: "Choose the word closest in meaning to 'mitigate'.", options: ["worsen", "lessen", "measure", "ignore"] },
  { id: "v7", section: "vocabulary", prompt: "The policy had several ___ consequences that nobody predicted.", options: ["unintended", "uninterested", "unaware", "undone"] },
  { id: "v8", section: "vocabulary", prompt: "Choose the word closest in meaning to 'ubiquitous'.", options: ["rare", "everywhere", "expensive", "ancient"] },
  // Reading
  { id: "r1", section: "reading", passage: PASSAGE_A, prompt: "According to the text, what is one benefit claimed by supporters of urban beekeeping?", options: ["It increases wild bee numbers", "It helps pollinate city green spaces", "It reduces the cost of honey", "It replaces wildflower corridors"] },
  { id: "r2", section: "reading", passage: PASSAGE_A, prompt: "Why are some ecologists concerned?", options: ["Honeybees spread disease to people", "Rooftops are unsafe for hives", "Honeybees compete with wild bees for food", "Honey production is too low"] },
  { id: "r3", section: "reading", passage: PASSAGE_A, prompt: "The word 'density' in the text is closest in meaning to:", options: ["concentration", "weight", "quality", "speed"] },
  { id: "r4", section: "reading", passage: PASSAGE_A, prompt: "What have some city councils done?", options: ["Banned rooftop hives", "Required hive registration", "Sold local honey", "Removed wild bees"] },
  { id: "r5", section: "reading", passage: PASSAGE_B, prompt: "In a four-day week, employees:", options: ["work fewer hours for less pay", "work 32 hours for the same pay", "work four long days of 10 hours", "work only from home"] },
  { id: "r6", section: "reading", passage: PASSAGE_B, prompt: "What happened to productivity in most trial firms?", options: ["It fell sharply", "It stayed about the same", "It doubled", "It was not measured"] },
  { id: "r7", section: "reading", passage: PASSAGE_B, prompt: "Why do critics question the results?", options: ["The trials were too long", "Workers were paid more", "Participating firms were mostly volunteer office businesses", "Sick days increased"] },
  { id: "r8", section: "reading", passage: PASSAGE_B, prompt: "What is the writer's overall position?", options: ["The four-day week clearly works everywhere", "The four-day week should be banned", "More research is needed", "Healthcare should adopt it first"] },
];
