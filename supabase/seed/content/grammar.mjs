// Original grammar lessons for IELTS Academy. Exercise answers are split into
// grammar_answer_keys by the seed builder so they are never sent to students
// before they submit.
//
// Exercise: { id, type: "choice" | "gap", prompt, options?, answers: [...], explanation }

export default [
  {
    slug: "present-perfect-vs-past-simple",
    title: "Present perfect vs past simple",
    topic: "Tenses",
    level: "B1",
    summary: "Choose correctly between 'has increased' and 'increased', which is essential for describing trends and experiences.",
    explanation_en:
      "Use the past simple for finished actions at a specific time in the past: 'Sales rose in 2019.' Time expressions such as yesterday, in 2010, last year and ago signal the past simple.\n\nUse the present perfect (have/has + past participle) to connect the past with the present: for experiences ('I have visited Japan'), for changes up to now ('Prices have risen since 2020') and with for/since, already, yet, ever and never.\n\nIn Writing Task 1, if the chart ends in the past, use the past simple throughout. Only use the present perfect if the data continues to the present.",
    explanation_uz:
      "Past simple o'tmishdagi aniq vaqtda tugagan ish-harakat uchun ishlatiladi: 'Sales rose in 2019.' Yesterday, in 2010, last year, ago kabi so'zlar past simple belgisidir.\n\nPresent perfect (have/has + V3) o'tmishni hozirgi zamon bilan bog'laydi: tajriba, hozirgacha bo'lgan o'zgarish va for/since, already, yet, ever, never bilan.\n\nWriting Task 1 da grafik o'tmishda tugasa, butun javobda past simple ishlating.",
    examples: [
      { sentence: "The number of cyclists rose sharply between 2010 and 2015.", note: "Finished period → past simple." },
      { sentence: "Online shopping has grown rapidly since 2020.", note: "'Since' + change up to now → present perfect." },
      { sentence: "I have never taken an IELTS test before.", note: "Life experience → present perfect." },
    ],
    common_mistakes: [
      { wrong: "In 2015, the figure has reached 40%.", right: "In 2015, the figure reached 40%.", why: "A specific past time requires the past simple." },
      { wrong: "I live here since 2018.", right: "I have lived here since 2018.", why: "'Since' with a situation continuing now needs the present perfect." },
    ],
    exercises: [
      { id: "q1", type: "choice", prompt: "Unemployment ___ by 2% in 2021.", options: ["has fallen", "fell", "has been falling"], answers: ["fell"], explanation: "'In 2021' is a finished time → past simple." },
      { id: "q2", type: "choice", prompt: "She ___ in three different countries so far.", options: ["worked", "has worked", "works"], answers: ["has worked"], explanation: "'So far' connects experience up to now → present perfect." },
      { id: "q3", type: "gap", prompt: "Prices ___ (rise) steadily since last year.", answers: ["have risen"], explanation: "'Since' + change continuing to now." },
      { id: "q4", type: "gap", prompt: "The company ___ (open) its first store ten years ago.", answers: ["opened"], explanation: "'Ago' signals the past simple." },
      { id: "q5", type: "choice", prompt: "___ you ever ___ a presentation in English?", options: ["Did / give", "Have / given", "Do / give"], answers: ["Have / given"], explanation: "'Ever' asks about life experience → present perfect." },
      { id: "q6", type: "choice", prompt: "The population of the town ___ between 1990 and 2000.", options: ["doubled", "has doubled", "has been doubling"], answers: ["doubled"], explanation: "A closed past period → past simple." },
    ],
  },
  {
    slug: "articles-a-an-the",
    title: "Articles: a, an, the and zero article",
    topic: "Articles",
    level: "B1",
    summary: "Article errors are among the most common in IELTS writing. Learn the core rules and the typical traps.",
    explanation_en:
      "Use a/an with singular countable nouns mentioned for the first time or when the meaning is 'one of many': 'a teacher', 'an idea'. Use an before a vowel sound: 'an hour', 'a university'.\n\nUse the when both speaker and listener know which one is meant: something mentioned before, something unique ('the sun', 'the internet'), superlatives ('the highest'), and with of-phrases ('the number of students').\n\nUse no article (zero article) with plural or uncountable nouns used in a general sense: 'Children need exercise.' 'Technology changes quickly.'",
    explanation_uz:
      "A/an birlikdagi sanaladigan otlar bilan, birinchi marta tilga olinganda ishlatiladi. Unli tovushdan oldin 'an': 'an hour', lekin 'a university'.\n\nThe — ikkala tomon ham qaysi narsa haqida gapirilayotganini bilganda: oldin aytilgan narsa, yagona narsa ('the sun'), orttirma daraja ('the highest') va 'the number of'.\n\nUmumiy ma'nodagi ko'plik yoki sanalmaydigan otlar bilan artikl ishlatilmaydi: 'Children need exercise.'",
    examples: [
      { sentence: "The number of tourists increased.", note: "'The number of' always takes 'the'." },
      { sentence: "Education is the key to success.", note: "Uncountable noun in a general sense → no article." },
      { sentence: "She is an honest person.", note: "'Honest' starts with a vowel sound /ɒ/." },
    ],
    common_mistakes: [
      { wrong: "The technology has changed our lives.", right: "Technology has changed our lives.", why: "General uncountable noun → zero article." },
      { wrong: "It is most important factor.", right: "It is the most important factor.", why: "Superlatives need 'the'." },
    ],
    exercises: [
      { id: "q1", type: "choice", prompt: "___ unemployment is a serious problem in many regions.", options: ["The", "An", "— (no article)"], answers: ["— (no article)"], explanation: "Uncountable noun used generally." },
      { id: "q2", type: "choice", prompt: "She is studying at ___ university in Tashkent.", options: ["a", "an", "the"], answers: ["a"], explanation: "'University' begins with a /j/ consonant sound." },
      { id: "q3", type: "gap", prompt: "___ proportion of students who walked to school fell.", answers: ["The", "the"], explanation: "'The proportion of' is specific." },
      { id: "q4", type: "choice", prompt: "It was ___ highest figure in the table.", options: ["a", "the", "— (no article)"], answers: ["the"], explanation: "Superlative → 'the'." },
      { id: "q5", type: "choice", prompt: "I waited for ___ hour.", options: ["a", "an", "the"], answers: ["an"], explanation: "'Hour' begins with a vowel sound." },
      { id: "q6", type: "choice", prompt: "___ internet has transformed communication.", options: ["An", "The", "— (no article)"], answers: ["The"], explanation: "'The internet' is unique." },
    ],
  },
  {
    slug: "conditionals",
    title: "Conditional sentences",
    topic: "Conditionals",
    level: "B2",
    summary: "Use first, second and third conditionals, and mixed forms, to discuss solutions and hypothetical situations in Task 2 and Speaking.",
    explanation_en:
      "First conditional (real future possibility): If + present, will + verb. 'If the government invests in buses, traffic will decrease.'\n\nSecond conditional (unreal or unlikely present/future): If + past simple, would + verb. 'If I were the mayor, I would ban cars from the centre.' Use 'were' for all persons in formal English.\n\nThird conditional (unreal past): If + past perfect, would have + past participle. 'If I had studied harder, I would have passed.'\n\nAlternatives such as unless, provided that and as long as add range to your writing.",
    explanation_uz:
      "1-tur shart (real kelajak): If + present, will + fe'l.\n2-tur (real bo'lmagan hozirgi/kelajak): If + past simple, would + fe'l. Rasmiy uslubda barcha shaxslar uchun 'were'.\n3-tur (real bo'lmagan o'tmish): If + past perfect, would have + V3.\nUnless, provided that, as long as kabi bog'lovchilar yozuvga xilma-xillik qo'shadi.",
    examples: [
      { sentence: "If people recycled more, landfill sites would shrink.", note: "Second conditional: hypothetical." },
      { sentence: "Unless action is taken, the problem will worsen.", note: "'Unless' = 'if not'." },
    ],
    common_mistakes: [
      { wrong: "If I will have time, I will help.", right: "If I have time, I will help.", why: "Don't use 'will' in the if-clause." },
      { wrong: "If I would know, I would tell you.", right: "If I knew, I would tell you.", why: "Past simple in the if-clause of a second conditional." },
    ],
    exercises: [
      { id: "q1", type: "choice", prompt: "If governments ___ public transport, fewer people would drive.", options: ["improve", "improved", "will improve"], answers: ["improved"], explanation: "Second conditional: past simple in the if-clause." },
      { id: "q2", type: "gap", prompt: "If it rains tomorrow, we ___ (cancel) the trip.", answers: ["will cancel", "'ll cancel"], explanation: "First conditional." },
      { id: "q3", type: "choice", prompt: "If I ___ about the problem earlier, I would have acted.", options: ["knew", "had known", "would know"], answers: ["had known"], explanation: "Third conditional: past perfect." },
      { id: "q4", type: "choice", prompt: "___ we act now, the situation will get worse.", options: ["If", "Unless", "Provided"], answers: ["Unless"], explanation: "'Unless' = if we do not act." },
      { id: "q5", type: "gap", prompt: "If I ___ (be) you, I would practise speaking every day.", answers: ["were"], explanation: "'Were' for advice in the second conditional." },
      { id: "q6", type: "choice", prompt: "You can borrow the book ___ you return it on Friday.", options: ["unless", "as long as", "even if"], answers: ["as long as"], explanation: "'As long as' = on condition that." },
    ],
  },
  {
    slug: "passive-voice",
    title: "The passive voice",
    topic: "Passive",
    level: "B2",
    summary: "The passive is essential for process diagrams and gives an objective, academic tone.",
    explanation_en:
      "Form the passive with be + past participle: 'The paper is collected.' 'The bridge was built in 1990.' 'More homes will be built.'\n\nUse it when the action matters more than who does it, especially in Task 1 process diagrams: 'The leaves are dried and then crushed.' Use 'by' only when the agent is important.\n\nImpersonal passives sound academic: 'It is widely believed that…', 'It has been argued that…'.",
    explanation_uz:
      "Majhul nisbat: be + V3. Harakatni kim bajarganidan ko'ra harakatning o'zi muhimroq bo'lganda ishlatiladi, ayniqsa Task 1 jarayon diagrammalarida. 'By' faqat bajaruvchi muhim bo'lsa qo'shiladi.\n\n'It is widely believed that…' kabi shaxssiz tuzilmalar akademik uslubga mos.",
    examples: [
      { sentence: "First, the grapes are picked by hand.", note: "Process description: present simple passive." },
      { sentence: "It is often claimed that technology isolates people.", note: "Impersonal passive." },
    ],
    common_mistakes: [
      { wrong: "The water is heat to 100°C.", right: "The water is heated to 100°C.", why: "Use the past participle." },
      { wrong: "The museum was opened by someone in 1902.", right: "The museum was opened in 1902.", why: "Omit an unimportant agent." },
    ],
    exercises: [
      { id: "q1", type: "gap", prompt: "The bottles ___ (wash) and then refilled.", answers: ["are washed"], explanation: "Present simple passive for a process." },
      { id: "q2", type: "choice", prompt: "The new hospital ___ next year.", options: ["will build", "will be built", "is building"], answers: ["will be built"], explanation: "Future passive." },
      { id: "q3", type: "choice", prompt: "It ___ that the policy will reduce crime.", options: ["is expected", "expects", "is expecting"], answers: ["is expected"], explanation: "Impersonal passive." },
      { id: "q4", type: "gap", prompt: "This castle ___ (build) in the 14th century.", answers: ["was built"], explanation: "Past simple passive." },
      { id: "q5", type: "choice", prompt: "The results ___ yet.", options: ["haven't published", "haven't been published", "weren't publish"], answers: ["haven't been published"], explanation: "Present perfect passive." },
      { id: "q6", type: "choice", prompt: "After sorting, the glass ___ into small pieces.", options: ["crushes", "is crushed", "crushed"], answers: ["is crushed"], explanation: "Passive: the glass doesn't crush itself." },
    ],
  },
  {
    slug: "relative-clauses",
    title: "Relative clauses",
    topic: "Complex sentences",
    level: "B2",
    summary: "Combine ideas with who, which, that, where and whose to raise your Grammatical Range score.",
    explanation_en:
      "Defining relative clauses identify which person or thing we mean, and have no commas: 'Students who study daily improve faster.' 'That' can replace who/which here.\n\nNon-defining relative clauses add extra information and need commas: 'My city, which has two million people, is growing fast.' You cannot use 'that' in non-defining clauses.\n\nUse 'where' for places, 'whose' for possession, and 'which' to refer to a whole previous clause: 'Prices rose, which led to protests.'",
    explanation_uz:
      "Aniqlovchi ergash gaplar qaysi shaxs yoki narsa nazarda tutilganini bildiradi, vergulsiz yoziladi; 'that' ishlatish mumkin.\n\nQo'shimcha ma'lumot beruvchi ergash gaplar vergul bilan ajratiladi va ularda 'that' ishlatilmaydi.\n\n'Where' joy, 'whose' egalik, 'which' esa butun oldingi gapga ishora qilish uchun.",
    examples: [
      { sentence: "People who exercise regularly tend to sleep better.", note: "Defining: identifies which people." },
      { sentence: "Online learning, which became popular in 2020, is here to stay.", note: "Non-defining: extra information, commas." },
    ],
    common_mistakes: [
      { wrong: "Tashkent, that is the capital, is large.", right: "Tashkent, which is the capital, is large.", why: "No 'that' in non-defining clauses." },
      { wrong: "The man which called you is here.", right: "The man who called you is here.", why: "'Who' for people." },
    ],
    exercises: [
      { id: "q1", type: "choice", prompt: "This is the town ___ I grew up.", options: ["which", "where", "whose"], answers: ["where"], explanation: "Place → where." },
      { id: "q2", type: "choice", prompt: "The student ___ essay won the prize is from Samarkand.", options: ["who", "whose", "which"], answers: ["whose"], explanation: "Possession → whose." },
      { id: "q3", type: "choice", prompt: "The bus fare rose by 50%, ___ angered many commuters.", options: ["that", "which", "what"], answers: ["which"], explanation: "'Which' refers to the whole clause; non-defining." },
      { id: "q4", type: "gap", prompt: "Teachers ___ inspire their students are rare.", answers: ["who", "that"], explanation: "Defining clause for people." },
      { id: "q5", type: "choice", prompt: "My brother, ___ lives in Seoul, is an engineer.", options: ["that", "who", "which"], answers: ["who"], explanation: "Non-defining, person → who." },
      { id: "q6", type: "choice", prompt: "The book ___ I borrowed was fascinating.", options: ["what", "that", "whose"], answers: ["that"], explanation: "Defining clause for a thing." },
    ],
  },
  {
    slug: "comparatives-superlatives",
    title: "Comparatives and superlatives",
    topic: "Comparison",
    level: "B1",
    summary: "Compare data accurately in Task 1 with comparatives, superlatives and modifiers like 'considerably'.",
    explanation_en:
      "One-syllable adjectives add -er/-est: 'higher, the highest'. Longer adjectives use more/most: 'more popular, the most popular'. Irregular: good–better–best, bad–worse–worst, far–further–furthest.\n\nModify comparisons for precision: 'slightly higher', 'considerably more', 'far less', 'twice as many as', 'not as high as'.\n\nIn Task 1, varied comparison is a key part of 'making comparisons where relevant'.",
    explanation_uz:
      "Bir bo'g'inli sifatlarga -er/-est qo'shiladi, uzunroqlariga more/most. Noto'g'ri shakllar: good–better–best, bad–worse–worst.\n\nAniqlik uchun 'slightly', 'considerably', 'far', 'twice as … as' kabi so'zlardan foydalaning.",
    examples: [
      { sentence: "Bus use was slightly lower than car use.", note: "Modifier + comparative." },
      { sentence: "Twice as many women as men chose online courses.", note: "Multiples with as … as." },
    ],
    common_mistakes: [
      { wrong: "It was more higher than in 2010.", right: "It was higher than in 2010.", why: "Don't combine 'more' with -er." },
      { wrong: "This is the most cheap option.", right: "This is the cheapest option.", why: "One-syllable adjective → -est." },
    ],
    exercises: [
      { id: "q1", type: "gap", prompt: "Spending on food was ___ (low) than spending on rent.", answers: ["lower"], explanation: "One syllable → -er." },
      { id: "q2", type: "choice", prompt: "Cycling became ___ form of transport by 2025.", options: ["the most popular", "the popularest", "more popular"], answers: ["the most popular"], explanation: "Long adjective superlative." },
      { id: "q3", type: "choice", prompt: "The results were much ___ than expected.", options: ["good", "better", "best"], answers: ["better"], explanation: "Irregular comparative." },
      { id: "q4", type: "choice", prompt: "Japan had ___ as many visitors as Spain.", options: ["twice", "two times more", "double more"], answers: ["twice"], explanation: "'twice as many as'." },
      { id: "q5", type: "gap", prompt: "This was the ___ (bad) year for sales.", answers: ["worst"], explanation: "Irregular superlative." },
      { id: "q6", type: "choice", prompt: "Rural incomes were ___ high as urban incomes.", options: ["not as", "not more", "less"], answers: ["not as"], explanation: "'not as … as'." },
    ],
  },
  {
    slug: "linking-words-cohesion",
    title: "Linking words and cohesion",
    topic: "Cohesion",
    level: "B2",
    summary: "Use connectors accurately (and not too often) to improve Coherence and Cohesion.",
    explanation_en:
      "Addition: moreover, furthermore, in addition. Contrast: however, nevertheless, whereas, although. Cause and result: therefore, consequently, as a result, due to. Example: for instance, such as.\n\nPunctuation matters: 'However' starts a new sentence or follows a semicolon and takes a comma. 'Although' and 'whereas' join two clauses in one sentence. 'Due to' is followed by a noun, not a clause.\n\nExaminers penalise mechanical overuse. Also use reference words (this, these, such) and synonyms to link ideas naturally.",
    explanation_uz:
      "Qo'shish: moreover, furthermore. Zidlik: however, whereas, although. Sabab-natija: therefore, as a result, due to.\n\nTinish belgilari muhim: 'However' yangi gap boshida vergul bilan keladi. 'Although' ikki qismni bitta gapda bog'laydi. 'Due to' dan keyin ot keladi.\n\nBog'lovchilarni haddan tashqari ko'p ishlatish ballni pasaytiradi.",
    examples: [
      { sentence: "Car use fell; however, it remained the most common option.", note: "Semicolon + however + comma." },
      { sentence: "Flights were cancelled due to the storm.", note: "'Due to' + noun." },
    ],
    common_mistakes: [
      { wrong: "Although it was expensive, but I bought it.", right: "Although it was expensive, I bought it.", why: "Don't use 'although' and 'but' together." },
      { wrong: "Due to it rained, we stayed home.", right: "Because it rained, we stayed home.", why: "'Due to' needs a noun; use 'because' + clause." },
    ],
    exercises: [
      { id: "q1", type: "choice", prompt: "Prices rose. ___, demand remained strong.", options: ["Although", "Nevertheless", "Whereas"], answers: ["Nevertheless"], explanation: "Sentence-level contrast connector." },
      { id: "q2", type: "choice", prompt: "Men preferred football, ___ women preferred tennis.", options: ["whereas", "however", "moreover"], answers: ["whereas"], explanation: "Joins two contrasting clauses." },
      { id: "q3", type: "choice", prompt: "The match was postponed ___ heavy rain.", options: ["because", "due to", "therefore"], answers: ["due to"], explanation: "'Due to' + noun phrase." },
      { id: "q4", type: "choice", prompt: "Exercise improves health. ___, it reduces stress.", options: ["Furthermore", "However", "Whereas"], answers: ["Furthermore"], explanation: "Adds a further point." },
      { id: "q5", type: "gap", prompt: "The factory closed; ___, hundreds of people lost their jobs. (as a ___)", answers: ["as a result", "consequently", "therefore"], explanation: "Result connector." },
      { id: "q6", type: "choice", prompt: "___ the high cost, many families choose private schools.", options: ["Although", "Despite", "However"], answers: ["Despite"], explanation: "'Despite' + noun phrase." },
    ],
  },
  {
    slug: "modal-verbs",
    title: "Modal verbs for possibility and obligation",
    topic: "Modals",
    level: "B2",
    summary: "Use modals to hedge claims in Task 2 and speculate naturally in Speaking Part 3.",
    explanation_en:
      "Possibility: may, might, could ('This could lead to higher prices'). Strong probability: must, can't ('That must be expensive', 'It can't be true').\n\nObligation and advice: must, have to, should, ought to. 'Governments should invest more in schools.'\n\nAcademic writers hedge strong claims: instead of 'Technology destroys communication', write 'Technology may reduce face-to-face communication.' Past speculation: might have / must have + past participle.",
    explanation_uz:
      "Ehtimollik: may, might, could. Kuchli taxmin: must, can't. Majburiyat va maslahat: must, have to, should.\n\nAkademik yozuvda kuchli da'volarni yumshatish uchun modal fe'llardan foydalaning: 'may reduce'. O'tmishdagi taxmin: might have / must have + V3.",
    examples: [
      { sentence: "This policy might reduce traffic in the short term.", note: "Hedged claim." },
      { sentence: "The ancient city must have been very wealthy.", note: "Past deduction." },
    ],
    common_mistakes: [
      { wrong: "People should to recycle more.", right: "People should recycle more.", why: "No 'to' after should/must/can." },
      { wrong: "He musts work late.", right: "He must work late.", why: "Modals don't take -s." },
    ],
    exercises: [
      { id: "q1", type: "choice", prompt: "Governments ___ do more to protect the environment.", options: ["should", "should to", "shoulds"], answers: ["should"], explanation: "Modal + bare infinitive." },
      { id: "q2", type: "choice", prompt: "She's not answering. She ___ be in a meeting.", options: ["might", "can't", "should"], answers: ["might"], explanation: "Possibility." },
      { id: "q3", type: "choice", prompt: "That ___ be John. He's in Paris this week.", options: ["must", "can't", "may"], answers: ["can't"], explanation: "Logical impossibility." },
      { id: "q4", type: "gap", prompt: "The road is wet. It ___ have rained last night.", answers: ["must"], explanation: "Strong past deduction." },
      { id: "q5", type: "choice", prompt: "Students ___ wear a uniform; it's a school rule.", options: ["have to", "might", "could"], answers: ["have to"], explanation: "External obligation." },
      { id: "q6", type: "choice", prompt: "Which sentence is best hedged for an essay?", options: ["Video games cause violence.", "Video games may contribute to aggressive behaviour.", "Video games always make children violent."], answers: ["Video games may contribute to aggressive behaviour."], explanation: "Hedged academic claim." },
    ],
  },
  {
    slug: "countable-uncountable",
    title: "Countable and uncountable nouns",
    topic: "Nouns",
    level: "B1",
    summary: "Avoid common errors like 'informations' and 'less people'.",
    explanation_en:
      "Countable nouns have singular and plural forms: a student, two students. Use many, few, a number of, fewer.\n\nUncountable nouns have no plural: information, advice, research, equipment, knowledge, furniture, evidence, traffic. Use much, little, an amount of, less.\n\nTo count uncountable nouns, use a unit: a piece of advice, an item of furniture.",
    explanation_uz:
      "Sanaladigan otlar ko'plik shakliga ega: many, few, fewer bilan ishlatiladi.\n\nSanalmaydigan otlar (information, advice, research, equipment, knowledge, evidence, traffic) ko'plik shakliga ega emas: much, little, less bilan.\n\nSanash uchun: a piece of advice.",
    examples: [
      { sentence: "There is little evidence for this claim.", note: "Uncountable → little." },
      { sentence: "Fewer people use cash today.", note: "Countable → fewer." },
    ],
    common_mistakes: [
      { wrong: "She gave me many advices.", right: "She gave me a lot of advice.", why: "'Advice' is uncountable." },
      { wrong: "There were less cars on the road.", right: "There were fewer cars on the road.", why: "'Cars' is countable → fewer." },
    ],
    exercises: [
      { id: "q1", type: "choice", prompt: "We need more ___ about the course.", options: ["informations", "information", "an information"], answers: ["information"], explanation: "Uncountable." },
      { id: "q2", type: "choice", prompt: "___ students passed this year than last year.", options: ["Less", "Fewer", "Little"], answers: ["Fewer"], explanation: "Countable plural → fewer." },
      { id: "q3", type: "choice", prompt: "How ___ research has been done on this?", options: ["much", "many", "few"], answers: ["much"], explanation: "Uncountable → much." },
      { id: "q4", type: "gap", prompt: "Let me give you a piece of ___ (advice/advices).", answers: ["advice"], explanation: "Uncountable." },
      { id: "q5", type: "choice", prompt: "The lab bought new ___.", options: ["equipments", "equipment", "an equipment"], answers: ["equipment"], explanation: "Uncountable." },
      { id: "q6", type: "choice", prompt: "There was very ___ traffic this morning.", options: ["few", "little", "many"], answers: ["little"], explanation: "Uncountable → little." },
    ],
  },
  {
    slug: "subject-verb-agreement",
    title: "Subject–verb agreement",
    topic: "Agreement",
    level: "B1",
    summary: "Match verbs to their subjects, especially in long noun phrases and 'the number of'.",
    explanation_en:
      "A singular subject takes a singular verb; a plural subject takes a plural verb. Find the real subject: 'The number of students is rising' (subject: number). 'A number of students are absent' (= several students).\n\nWords between the subject and verb don't change agreement: 'The quality of the roads has improved.'\n\nEveryone, each, every and gerund subjects take singular verbs: 'Learning languages is useful.'",
    explanation_uz:
      "Birlikdagi ega birlikdagi fe'l bilan, ko'plikdagi ega ko'plikdagi fe'l bilan keladi. 'The number of students is…' (ega: number), lekin 'A number of students are…'.\n\nEga va fe'l orasidagi so'zlar moslikka ta'sir qilmaydi. Everyone, each, every va -ing shaklidagi ega birlikda.",
    examples: [
      { sentence: "The number of tourists has doubled.", note: "Subject 'number' → singular." },
      { sentence: "Each of the options has advantages.", note: "'Each' → singular." },
    ],
    common_mistakes: [
      { wrong: "The price of houses have increased.", right: "The price of houses has increased.", why: "The subject is 'price'." },
      { wrong: "Everyone have a phone.", right: "Everyone has a phone.", why: "'Everyone' is singular." },
    ],
    exercises: [
      { id: "q1", type: "choice", prompt: "The number of cars ___ increased.", options: ["have", "has"], answers: ["has"], explanation: "Subject: 'number'." },
      { id: "q2", type: "choice", prompt: "A number of problems ___ been identified.", options: ["have", "has"], answers: ["have"], explanation: "'A number of' = several → plural." },
      { id: "q3", type: "gap", prompt: "Reading books ___ (improve) your vocabulary.", answers: ["improves"], explanation: "Gerund subject → singular." },
      { id: "q4", type: "choice", prompt: "The results of the survey ___ surprising.", options: ["was", "were"], answers: ["were"], explanation: "Subject: 'results'." },
      { id: "q5", type: "choice", prompt: "Every student ___ a laptop.", options: ["need", "needs"], answers: ["needs"], explanation: "'Every' → singular." },
      { id: "q6", type: "choice", prompt: "The quality of public services ___ declined.", options: ["has", "have"], answers: ["has"], explanation: "Subject: 'quality'." },
    ],
  },
  {
    slug: "complex-sentences-for-writing",
    title: "Building complex sentences",
    topic: "Complex sentences",
    level: "C1",
    summary: "Move from simple sentences to accurate complex structures for Band 7+ Grammatical Range.",
    explanation_en:
      "Band 7 requires 'a variety of complex structures' with frequent error-free sentences. Useful patterns:\n\n• Participle clauses: 'Having analysed the data, researchers concluded…'\n• Noun clauses: 'What concerns many parents is screen time.'\n• Concession: 'Although/While X, Y.' and 'Despite + noun/-ing'\n• Inversion for emphasis (sparingly): 'Not only does it save money, but it also…'\n\nAccuracy matters more than complexity: one correct complex sentence is worth more than three with errors.",
    explanation_uz:
      "7-ball uchun turli murakkab tuzilmalar va ko'p xatosiz gaplar talab qilinadi. Foydali shakllar: sifatdosh oborotlar, ot ergash gaplar, 'Although/While' bilan to'siqsiz gaplar va inversiya.\n\nMurakkablikdan ko'ra aniqlik muhimroq.",
    examples: [
      { sentence: "Having lived abroad, she understands cultural differences well.", note: "Perfect participle clause." },
      { sentence: "Not only does cycling reduce pollution, but it also improves health.", note: "Inversion after 'not only'." },
    ],
    common_mistakes: [
      { wrong: "Walking to the station, the rain started.", right: "As I was walking to the station, it started to rain.", why: "Dangling participle: the rain wasn't walking." },
      { wrong: "Not only it saves money but also time.", right: "Not only does it save money, but it also saves time.", why: "Inversion is required after 'not only' at the start." },
    ],
    exercises: [
      { id: "q1", type: "choice", prompt: "___ the report, the manager called a meeting.", options: ["Having read", "Read", "Has read"], answers: ["Having read"], explanation: "Perfect participle clause." },
      { id: "q2", type: "choice", prompt: "Not only ___ cheaper, but it is also faster.", options: ["it is", "is it", "it was"], answers: ["is it"], explanation: "Inversion after 'not only'." },
      { id: "q3", type: "choice", prompt: "___ worries experts is the lack of regulation.", options: ["That", "What", "Which"], answers: ["What"], explanation: "Noun clause as subject." },
      { id: "q4", type: "choice", prompt: "___ being expensive, the course is very popular.", options: ["Although", "Despite", "However"], answers: ["Despite"], explanation: "'Despite' + -ing." },
      { id: "q5", type: "gap", prompt: "___ some people prefer cities, others choose rural life. (W____)", answers: ["While", "Whilst", "Whereas"], explanation: "Concession/contrast clause." },
      { id: "q6", type: "choice", prompt: "Which sentence is correct?", options: ["Arriving late, the doors were closed.", "Arriving late, we found the doors closed.", "Arriving late, the doors closed us."], answers: ["Arriving late, we found the doors closed."], explanation: "The participle must refer to the subject 'we'." },
    ],
  },
];
