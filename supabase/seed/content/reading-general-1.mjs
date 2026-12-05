// Original General Training reading test written for IELTS Academy.
// All organisations, people and places in the texts are fictional.

export default {
  slug: "general-reading-practice-1",
  title: "General Training Reading Practice Test 1",
  description: "Everyday notices, workplace guidance for new staff, and a longer text on the history of lighthouse keepers.",
  exam_track: "general",
  difficulty: "medium",
  min_plan: "free",
  passages: [
    {
      title: "Section 1",
      instructions: "Questions 1–14. Read the texts and answer the questions.",
      passages: [
        {
          title: "Riverside Leisure Centre — New Classes This Term",
          body: `[A] Aqua Fit
A low-impact workout in the shallow pool, ideal for anyone recovering from injury. No swimming ability is required. Tuesdays and Thursdays, 10.00–10.45. Places are limited to 15, so please book at reception.

[B] Family Climbing
Parents and children aged 6 and over can learn to climb together on our indoor wall. All equipment is provided. Saturday mornings. Children must be accompanied by an adult at all times.

[C] Evening Yoga
A relaxing class to help you unwind after work, suitable for complete beginners. Bring your own mat or borrow one for £1. Mondays, 19.30–20.30.

[D] Circuit Training
A high-energy class moving between ten exercise stations. Not suitable for beginners: you must have attended at least two of our fitness induction sessions. Wednesdays, 18.00. Free for Gold members.

[E] Walking Football
A slower version of football with no running or tackling, designed for players over 50. A great way to stay active and make new friends. Fridays, 14.00. The first session is free.`,
        },
        {
          title: "Your New Library Card",
          body: `Welcome to Westbury Libraries. Your card can be used at all twelve libraries in the Westbury area, and also gives you access to our online collection of e-books and magazines.

You can borrow up to twelve items at once. Books may be kept for three weeks, while DVDs must be returned within one week. Items can be renewed twice, either online or by phone, as long as nobody else has reserved them.

We no longer charge fines for late returns of children's books. However, adult items returned late are charged at 20p per day, up to a maximum of £5 per item.

If you lose your card, please report it immediately so that nobody else can use it. A replacement card costs £2.50. If you move house, you must tell us your new address within one month.

Computers can be used free of charge for up to two hours a day. Printing is available at 15p per page for black and white, and 50p per page for colour.`,
        },
      ],
      groups: [
        {
          passage: 0,
          type: "matching_information",
          instructions: "Look at the five classes, A–E. For which class are the following statements true? You may use any letter more than once.",
          context: { title: "Classes" },
          options: [["A", "Aqua Fit"], ["B", "Family Climbing"], ["C", "Evening Yoga"], ["D", "Circuit Training"], ["E", "Walking Football"]],
          questions: [
            { n: 1, prompt: "It is designed for older people.", answer: ["E"], explanation: "Designed for players over 50." },
            { n: 2, prompt: "Participants need to have some previous experience.", answer: ["D"], explanation: "You must have attended two fitness induction sessions." },
            { n: 3, prompt: "It may help people who have been injured.", answer: ["A"], explanation: "Ideal for anyone recovering from injury." },
            { n: 4, prompt: "Equipment can be hired for a small fee.", answer: ["C"], explanation: "Borrow a mat for £1." },
            { n: 5, prompt: "You can try it once without paying.", answer: ["E"], explanation: "The first session is free." },
            { n: 6, prompt: "Advance booking is necessary.", answer: ["A"], explanation: "Places are limited, so book at reception." },
            { n: 7, prompt: "Adults must stay with their children.", answer: ["B"], explanation: "Children must be accompanied by an adult." },
          ],
        },
        {
          passage: 1,
          type: "true_false_not_given",
          instructions: "Do the following statements agree with the information given in the text?\nWrite TRUE, FALSE or NOT GIVEN.",
          questions: [
            { n: 8, prompt: "The card can be used in libraries outside the Westbury area.", answer: ["NOT GIVEN"], explanation: "It says the card works at all twelve Westbury libraries; it does not mention libraries elsewhere." },
            { n: 9, prompt: "DVDs can be borrowed for longer than books.", answer: ["FALSE"], explanation: "Books: three weeks; DVDs: one week." },
            { n: 10, prompt: "Items cannot be renewed if another member has reserved them.", answer: ["TRUE"], explanation: "Renewal is allowed 'as long as nobody else has reserved them'." },
            { n: 11, prompt: "There is no charge for returning children's books late.", answer: ["TRUE"], explanation: "Fines are no longer charged for children's books." },
            { n: 12, prompt: "The maximum fine for an adult book is £2.50.", answer: ["FALSE"], explanation: "The maximum is £5 per item; £2.50 is the replacement card fee." },
            { n: 13, prompt: "Members must inform the library about a change of address.", answer: ["TRUE"], explanation: "You must tell them within one month." },
            { n: 14, prompt: "Colour printing is cheaper at weekends.", answer: ["NOT GIVEN"], explanation: "Weekend prices are not mentioned." },
          ],
        },
      ],
    },
    {
      title: "Section 2",
      instructions: "Questions 15–27. Read the texts and answer the questions.",
      passages: [
        {
          title: "Starting Work at Greenfield Logistics",
          subtitle: "Information for new warehouse staff",
          body: `Your first week
On your first morning, please report to the security office at the main gate, where you will be given a temporary pass. Your permanent photo pass will be ready by the end of your first week. During your first three days you will be paired with an experienced colleague, known as a buddy, who will show you how the warehouse operates.

Safety
Safety boots and a high-visibility vest must be worn at all times in the warehouse. The company will provide these free of charge on your first day. You may not operate a forklift truck until you have completed the certified training course, which normally takes place in your second week.

Breaks and meals
Staff working an eight-hour shift are entitled to two fifteen-minute breaks and one thirty-minute meal break. The staff canteen offers hot meals at reduced prices. Food must not be eaten anywhere in the warehouse itself.

Pay and hours
Wages are paid every two weeks directly into your bank account. Shift patterns are published on the staff noticeboard four weeks in advance. If you wish to swap a shift with a colleague, both of you must inform your team leader at least 48 hours beforehand.

Sickness
If you are unable to come to work because of illness, you must telephone your team leader before the start of your shift. Text messages and emails are not acceptable. For absences of more than seven days, a doctor's note is required.`,
        },
        {
          title: "Applying for Flexible Working",
          body: `[A] All employees who have worked for the company for at least six months may request a change to their working pattern. This could include working fewer hours, starting and finishing at different times, or compressing full-time hours into four days.

[B] Requests must be made in writing using the form available from the Human Resources office. You should explain what change you would like, when you would like it to start, and how you think it might affect your team.

[C] Your manager will arrange a meeting with you within four weeks of receiving your form. You may bring a colleague to this meeting if you wish. A final decision will be given in writing.

[D] Requests may be refused for a number of business reasons, for example if the change would make it impossible to meet customer demand. If your request is refused, you will be told the reasons.

[E] If you disagree with the decision, you may appeal within fourteen days. Appeals are heard by a senior manager who was not involved in the original decision.

[F] Many requests are approved on a trial basis at first. A trial period usually lasts three months, after which the arrangement is reviewed.`,
        },
      ],
      groups: [
        {
          passage: 0,
          type: "sentence_completion",
          instructions: "Complete the sentences below. Choose NO MORE THAN TWO WORDS AND/OR A NUMBER from the text for each answer.",
          context: { word_limit: "NO MORE THAN TWO WORDS AND/OR A NUMBER" },
          questions: [
            { n: 15, prompt: "On the first day, new staff should go to the ______ at the main gate.", answer: ["security office"], explanation: "Report to the security office at the main gate." },
            { n: 16, prompt: "For the first three days, new staff work with a ______.", answer: ["buddy", "experienced colleague"], explanation: "An experienced colleague known as a buddy." },
            { n: 17, prompt: "Staff must complete a ______ before driving a forklift.", answer: ["training course"], explanation: "Not until you have completed the certified training course." },
            { n: 18, prompt: "Eating is not permitted in the ______.", answer: ["warehouse"], explanation: "Food must not be eaten anywhere in the warehouse." },
            { n: 19, prompt: "Shift swaps must be reported to the team leader at least ______ in advance.", answer: ["48 hours"], explanation: "At least 48 hours beforehand." },
            { n: 20, prompt: "Staff who are ill must ______ their team leader before their shift.", answer: ["telephone", "phone"], explanation: "You must telephone your team leader; texts and emails are not acceptable." },
          ],
        },
        {
          passage: 1,
          type: "matching_headings",
          instructions: "The text has six sections, A–F. Choose the correct heading for each section from the list of headings below.",
          context: { title: "List of Headings" },
          options: [
            ["i", "Trying out a new arrangement"],
            ["ii", "Who can apply"],
            ["iii", "Challenging a decision"],
            ["iv", "How your request will be considered"],
            ["v", "Paying for flexible working"],
            ["vi", "Reasons a request may be turned down"],
            ["vii", "Making your request"],
            ["viii", "Working from home"],
          ],
          questions: [
            { n: 21, prompt: "Section A", answer: ["ii"], explanation: "Employees with at least six months' service may apply." },
            { n: 22, prompt: "Section B", answer: ["vii"], explanation: "Requests must be made in writing on the form." },
            { n: 23, prompt: "Section C", answer: ["iv"], explanation: "A meeting is arranged and a decision is given." },
            { n: 24, prompt: "Section D", answer: ["vi"], explanation: "Requests may be refused for business reasons." },
            { n: 25, prompt: "Section E", answer: ["iii"], explanation: "You may appeal within fourteen days." },
            { n: 26, prompt: "Section F", answer: ["i"], explanation: "Requests are often approved on a trial basis." },
          ],
        },
        {
          passage: 1,
          type: "short_answer",
          instructions: "Answer the question below. Choose NO MORE THAN TWO WORDS AND/OR A NUMBER from the text.",
          context: { word_limit: "NO MORE THAN TWO WORDS AND/OR A NUMBER" },
          questions: [
            { n: 27, prompt: "How long does a trial period usually last?", answer: ["three months", "3 months"], explanation: "A trial period usually lasts three months." },
          ],
        },
      ],
    },
    {
      title: "Section 3",
      instructions: "Questions 28–40. Read the text and answer the questions.",
      passages: [
        {
          title: "Keepers of the Light",
          body: `For more than two centuries, the lighthouses that guided ships along dangerous coastlines depended on the people who lived inside them. Today almost every lighthouse in the world is automatic, controlled by computers and checked by technicians who visit only occasionally. Yet the life of the lighthouse keeper continues to fascinate the public, and the stories of those who did the job reveal a way of life that has almost completely disappeared.

The keeper's most important duty was to keep the light burning from sunset to sunrise. In the early days, lamps burned whale oil or vegetable oil, and the wicks had to be trimmed regularly through the night to prevent smoke from blackening the glass. This task was so central that keepers in some countries were nicknamed "wickies". Later, paraffin lamps and then electricity made the work less demanding, but a keeper still had to stay awake on watch throughout the night.

Daytime duties were less dramatic but equally important. The great glass lenses, some weighing several tonnes, had to be cleaned and polished every day, and the brass fittings kept shining. Keepers painted the tower, recorded the weather and maintained the foghorn, which sounded whenever visibility fell below a certain distance. Many also kept detailed logbooks, which today provide historians with valuable records of storms, shipwrecks and changes in sea level.

Life could be extremely isolated, especially on rock lighthouses built far out at sea. Keepers on these stations normally worked in teams of three, a system introduced after a notorious incident in which one of two keepers died and his companion, fearing he would be accused of murder, kept the body inside the lighthouse for weeks until relief arrived. Teams worked for several weeks at a time before being replaced, but bad weather could delay the relief boat for much longer, and food sometimes ran short.

Shore-based lighthouses offered a very different life. Keepers there often lived with their families in cottages beside the tower. Children might row to school across a bay, and wives frequently shared the work of keeping the light, though for many years they received no official pay for doing so. In a number of cases, when a keeper died, his widow was appointed in his place.

Automation began in the mid-twentieth century and accelerated rapidly as technology improved. Automatic lights were cheaper to run and did not depend on people living in dangerous places. In Britain, the last keepers left their lighthouse in 1998. Many former keepers felt a deep sense of loss, arguing that no machine could notice a ship in trouble and call for help as a human could.

Today, many lighthouse cottages have been converted into holiday homes or museums, and some former keepers work as guides, sharing their memories with visitors. Their accounts are a reminder that, before satellites and electronic navigation, the safety of countless sailors depended on ordinary people willing to spend long nights watching over the sea.`,
        },
      ],
      groups: [
        {
          passage: 0,
          type: "multiple_choice",
          instructions: "Choose the correct letter, A, B, C or D.",
          questions: [
            { n: 28, prompt: "Why were some keepers called \"wickies\"?", options: [["A", "They made the lamps themselves."], ["B", "Trimming wicks was a key part of their job."], ["C", "They used candles instead of oil."], ["D", "They worked mainly in the daytime."]], answer: ["B"], explanation: "The wicks had to be trimmed through the night, a task 'so central' that keepers were nicknamed 'wickies'." },
            { n: 29, prompt: "Why are keepers' logbooks useful today?", options: [["A", "They explain how lighthouses were built."], ["B", "They contain historical information about weather and the sea."], ["C", "They list the names of all keepers."], ["D", "They describe family life in lighthouses."]], answer: ["B"], explanation: "They record storms, shipwrecks and changes in sea level." },
            { n: 30, prompt: "Teams of three were introduced on rock lighthouses because", options: [["A", "the work had increased."], ["B", "relief boats were often late."], ["C", "of a problem that occurred with only two keepers."], ["D", "keepers wanted more company."]], answer: ["C"], explanation: "It followed an incident in which one of two keepers died." },
            { n: 31, prompt: "What did many former keepers feel about automation?", options: [["A", "It made lighthouses safer."], ["B", "Machines could not replace human judgement."], ["C", "It should have happened sooner."], ["D", "It was too expensive."]], answer: ["B"], explanation: "'No machine could notice a ship in trouble… as a human could.'" },
          ],
        },
        {
          passage: 0,
          type: "true_false_not_given",
          instructions: "Do the following statements agree with the information given in the text?\nWrite TRUE, FALSE or NOT GIVEN.",
          questions: [
            { n: 32, prompt: "Electricity removed the need for keepers to stay awake at night.", answer: ["FALSE"], explanation: "A keeper 'still had to stay awake on watch throughout the night'." },
            { n: 33, prompt: "Some lighthouse lenses weighed more than a tonne.", answer: ["TRUE"], explanation: "Some weighed several tonnes." },
            { n: 34, prompt: "Food supplies on rock lighthouses were sometimes insufficient.", answer: ["TRUE"], explanation: "'Food sometimes ran short.'" },
            { n: 35, prompt: "Keepers' wives were always paid for helping with the light.", answer: ["FALSE"], explanation: "For many years they received no official pay." },
            { n: 36, prompt: "Britain was the last country in Europe to automate its lighthouses.", answer: ["NOT GIVEN"], explanation: "The text gives the British date but makes no comparison with other countries." },
          ],
        },
        {
          passage: 0,
          type: "summary_completion",
          instructions: "Complete the summary below. Choose ONE WORD ONLY from the text for each answer.",
          context: {
            title: "Life at shore-based lighthouses",
            word_limit: "ONE WORD ONLY",
            template:
              "Keepers at shore-based lighthouses usually lived in {{37}} next to the tower with their families. Some children travelled to school by boat across a {{38}}. When a keeper died, his {{39}} sometimes took over the job. Today, some former keepers work as {{40}} in lighthouses that have become museums.",
          },
          questions: [
            { n: 37, answer: ["cottages"], explanation: "They lived in cottages beside the tower." },
            { n: 38, answer: ["bay"], explanation: "Children might row to school across a bay." },
            { n: 39, answer: ["widow"], explanation: "His widow was appointed in his place." },
            { n: 40, answer: ["guides"], explanation: "Some former keepers work as guides." },
          ],
        },
      ],
    },
  ],
};
