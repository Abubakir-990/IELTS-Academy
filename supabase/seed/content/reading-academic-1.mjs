// Original Academic reading test written for IELTS Academy.

export default {
  slug: "academic-reading-practice-1",
  title: "Academic Reading Practice Test 1",
  description: "Three passages: the history of the pencil, rethinking the open-plan office, and whether machines can read emotions.",
  exam_track: "academic",
  difficulty: "medium",
  min_plan: "free",
  passages: [
    {
      title: "Reading Passage 1",
      instructions: "You should spend about 20 minutes on Questions 1–13, which are based on Reading Passage 1.",
      passage: {
        title: "The Humble Pencil",
        subtitle: "How a shepherd's marking tool became one of the world's most widely used objects",
        body: `For something used daily by millions of people, the pencil has a surprisingly dramatic history. Its story begins in the 1560s, when a large deposit of an unusually pure form of graphite was discovered in Borrowdale, in the north of England. Local shepherds reportedly used the black substance to mark their sheep. Because it left a dark mark yet could easily be rubbed away, it was soon being cut into sticks and used for writing and drawing.

At first, people believed the material was a form of lead, and the name "lead pencil" has survived to this day, even though pencils have never contained lead. The confusion was understandable: the substance was not given its modern name until 1789, when a German chemist called it graphite, from the Greek word meaning "to write".

Borrowdale graphite became so valuable that the mine was guarded by armed men, and in 1752 the British Parliament made stealing it a crime punishable by imprisonment. The mine was opened for only a few weeks each year to prevent prices from falling. Raw graphite sticks were brittle and left marks on the hands, so users wrapped them in string or sheepskin. Later, Italian craftsmen are believed to have been the first to place graphite inside a hollowed-out wooden holder, creating something close to the modern pencil.

Countries without access to pure graphite had to find alternatives. In 1795, during a war that cut France off from English supplies, the French engineer Nicolas-Jacques Conté developed a method of mixing powdered graphite with clay and baking the mixture in a kiln. The process had a major advantage: by changing the proportion of clay, manufacturers could control how hard or soft the pencil was. More clay produced a harder pencil that made lighter marks, while less clay produced a softer, darker line. Conté's method remains the basis of pencil-making today.

The nineteenth century saw the industrialisation of pencil production, particularly in Germany and the United States. Mechanised factories could produce pencils in enormous numbers, and cedar, a wood that is soft and does not split easily when sharpened, became the preferred material for the casing. In the United States, the familiar yellow paint was introduced in the 1890s. Some historians claim the colour was chosen because the finest graphite at the time came from China, where yellow was associated with royalty; however, there is little firm evidence for this explanation.

The rubber eraser attached to the end of a pencil was patented in America in 1858. Interestingly, many European manufacturers still sell pencils without erasers, and some teachers argue that students who cannot easily rub out their mistakes learn to think more carefully before they write.

Despite the rise of digital devices, the pencil is far from disappearing. Billions are still made every year. Pencils work in zero gravity and at freezing temperatures, and their marks do not fade in sunlight as some inks do. Artists value the wide range of hardness grades available, from the very hard 9H to the very soft 9B. For many people, the simple pencil remains the most reliable writing tool ever invented.`,
      },
      groups: [
        {
          type: "true_false_not_given",
          instructions: "Do the following statements agree with the information given in Reading Passage 1?\nWrite TRUE if the statement agrees with the information, FALSE if the statement contradicts the information, NOT GIVEN if there is no information on this.",
          questions: [
            { n: 1, prompt: "Graphite from Borrowdale was used to mark animals before it was used for writing.", answer: ["TRUE"], explanation: "Shepherds used it to mark their sheep; it was 'soon' being cut into sticks for writing." },
            { n: 2, prompt: "Early pencils contained a small amount of lead.", answer: ["FALSE"], explanation: "'Pencils have never contained lead.'" },
            { n: 3, prompt: "Graphite was named by an English scientist.", answer: ["FALSE"], explanation: "It was named by a German chemist in 1789." },
            { n: 4, prompt: "The Borrowdale mine was closed for most of the year to keep prices high.", answer: ["TRUE"], explanation: "It was opened for only a few weeks each year to prevent prices from falling." },
            { n: 5, prompt: "Conté's pencils were cheaper than pencils made with Borrowdale graphite.", answer: ["NOT GIVEN"], explanation: "The passage does not compare prices." },
            { n: 6, prompt: "Adding more clay to the mixture makes a pencil softer.", answer: ["FALSE"], explanation: "More clay produced a harder pencil." },
            { n: 7, prompt: "Historians agree on why American pencils were painted yellow.", answer: ["FALSE"], explanation: "There is 'little firm evidence' for the popular explanation." },
          ],
        },
        {
          type: "note_completion",
          instructions: "Complete the notes below. Choose ONE WORD AND/OR A NUMBER from the passage for each answer.",
          context: {
            title: "Development of the pencil",
            word_limit: "ONE WORD AND/OR A NUMBER",
            template:
              "• early users wrapped graphite sticks in string or {{8}}\n• {{9}} craftsmen probably first put graphite inside a wooden holder\n• Conté baked graphite and clay in a {{10}}\n• {{11}} became the main wood for casings because it does not split easily\n• the attached eraser was patented in {{12}}\n• pencil marks do not fade in {{13}}",
          },
          questions: [
            { n: 8, answer: ["sheepskin"], explanation: "'Users wrapped them in string or sheepskin.'" },
            { n: 9, answer: ["Italian"], explanation: "Italian craftsmen are believed to have been first." },
            { n: 10, answer: ["kiln"], explanation: "Conté baked the mixture in a kiln." },
            { n: 11, answer: ["cedar"], explanation: "Cedar is soft and does not split easily when sharpened." },
            { n: 12, answer: ["1858"], explanation: "The eraser was patented in America in 1858." },
            { n: 13, answer: ["sunlight"], explanation: "Their marks do not fade in sunlight." },
          ],
        },
      ],
    },
    {
      title: "Reading Passage 2",
      instructions: "You should spend about 20 minutes on Questions 14–26, which are based on Reading Passage 2.",
      passage: {
        title: "Rethinking the Open-Plan Office",
        body: `[A] The open-plan office is often seen as a modern invention, but its roots lie in the 1950s, when a German consulting team proposed a concept they called Bürolandschaft, or "office landscape". Instead of rows of desks or closed rooms, they arranged furniture in loose, organic clusters based on studies of how employees actually communicated with one another. Their aim was partly social: by removing walls, they hoped to break down rigid hierarchies and encourage managers and staff to talk as equals.

[B] The idea spread across Europe and North America in the 1960s and 1970s. In practice, however, its original philosophy was soon lost. Companies discovered that open floors allowed them to fit far more people into each square metre, and that such spaces were cheaper to build, light and heat. By the end of the century, the decision to remove walls was usually made by finance departments rather than by people interested in how teams worked.

[C] Supporters of open offices have long claimed that they increase collaboration. Recent research suggests otherwise. In one well-known study published in 2018, researchers at Harvard tracked employees at two companies with wearable sensors before and after their move to open-plan spaces. Rather than talking more, workers spent around 70 per cent less time in face-to-face interaction, while their use of email and instant messaging rose significantly. It appears that when everyone can see and hear you, people withdraw rather than engage.

[D] Noise is the most common complaint. Interestingly, studies show that it is not loud sounds that do the most damage to concentration, but speech. The brain finds it almost impossible to ignore a conversation it can understand, and so a colleague's phone call is far more distracting than the hum of air conditioning. After an interruption, workers can take many minutes to return to deep focus. Many now wear headphones throughout the day, not necessarily to listen to music but simply to signal that they do not want to be disturbed.

[E] There may also be consequences for health. A Danish study of over 2,000 workers found that those in open offices took considerably more sick days than those in private or shared rooms. The researchers suggested that infections spread more easily when large numbers of people share the same air and surfaces, and that constant noise may increase stress.

[F] In response, many organisations have adopted what is known as activity-based working. Rather than giving each person a fixed desk, they provide a variety of spaces: silent rooms for focused work, small booths for phone calls, and open zones for teamwork. Employees move between them according to what they need to do at a particular moment. Where this works well, it combines the benefits of openness with opportunities for privacy.

[G] Yet the picture is not entirely negative. Some employees genuinely enjoy the energy of an open floor, and new staff in particular may learn a great deal simply by overhearing how experienced colleagues handle problems. What the research seems to show is that no single layout suits every person or every task. The most successful workplaces may be those that give people a genuine choice about where and how they work.`,
      },
      groups: [
        {
          type: "matching_headings",
          instructions: "Reading Passage 2 has seven paragraphs, A–G. Choose the correct heading for each paragraph from the list of headings below.",
          context: { title: "List of Headings" },
          options: [
            ["i", "The original aim of an open design"],
            ["ii", "Managers' resistance to new layouts"],
            ["iii", "Economic motives take over"],
            ["iv", "An unexpected effect on communication"],
            ["v", "How technology replaced the traditional office"],
            ["vi", "The particular problem of overheard conversation"],
            ["vii", "A cost to employee health"],
            ["viii", "Matching space to the task"],
            ["ix", "The high price of private offices"],
            ["x", "Why no single design suits everyone"],
          ],
          questions: [
            { n: 14, prompt: "Paragraph A", answer: ["i"], explanation: "The consultants' aim was to break down hierarchies and encourage communication." },
            { n: 15, prompt: "Paragraph B", answer: ["iii"], explanation: "Cost and space efficiency became the real reasons, decided by finance departments." },
            { n: 16, prompt: "Paragraph C", answer: ["iv"], explanation: "Face-to-face interaction fell by about 70%, the opposite of what was expected." },
            { n: 17, prompt: "Paragraph D", answer: ["vi"], explanation: "Speech, not loud noise, is the most damaging distraction." },
            { n: 18, prompt: "Paragraph E", answer: ["vii"], explanation: "Open offices were linked with more sick days." },
            { n: 19, prompt: "Paragraph F", answer: ["viii"], explanation: "Activity-based working: choosing spaces for each task." },
            { n: 20, prompt: "Paragraph G", answer: ["x"], explanation: "'No single layout suits every person or every task.'" },
          ],
        },
        {
          type: "multiple_choice",
          instructions: "Choose the correct letter, A, B, C or D.",
          questions: [
            { n: 21, prompt: "The German consultants based their office layouts on", options: [["A", "the status of each employee."], ["B", "patterns of communication between staff."], ["C", "the shape of the building."], ["D", "the cost of furniture."]], answer: ["B"], explanation: "Clusters were 'based on studies of how employees actually communicated'." },
            { n: 22, prompt: "What did the 2018 study find after the move to open-plan offices?", options: [["A", "Employees spoke to each other more often."], ["B", "The use of email decreased."], ["C", "Face-to-face interaction fell sharply."], ["D", "Productivity improved."]], answer: ["C"], explanation: "Around 70 per cent less face-to-face interaction." },
            { n: 23, prompt: "What is the writer's main conclusion?", options: [["A", "Open-plan offices should be abolished."], ["B", "Giving workers choice matters more than any one layout."], ["C", "Most workers prefer private offices."], ["D", "Office noise can easily be controlled."]], answer: ["B"], explanation: "The final sentence stresses genuine choice about where and how people work." },
          ],
        },
        {
          type: "sentence_completion",
          instructions: "Complete the sentences below. Choose NO MORE THAN TWO WORDS from the passage for each answer.",
          context: { word_limit: "NO MORE THAN TWO WORDS" },
          questions: [
            { n: 24, prompt: "Many open-office workers wear ______ to show they do not want to be interrupted.", answer: ["headphones"], explanation: "Paragraph D." },
            { n: 25, prompt: "A Danish study linked open offices with more ______.", answer: ["sick days"], explanation: "Workers in open offices 'took considerably more sick days'." },
            { n: 26, prompt: "New employees may learn by ______ experienced colleagues.", answer: ["overhearing"], explanation: "Paragraph G." },
          ],
        },
      ],
    },
    {
      title: "Reading Passage 3",
      instructions: "You should spend about 20 minutes on Questions 27–40, which are based on Reading Passage 3.",
      passage: {
        title: "Can Machines Read Emotions?",
        body: `Technology companies increasingly claim that software can identify human emotions by analysing faces. Such systems are already being used to screen job applicants, test reactions to advertisements, monitor attention in classrooms and check whether drivers are alert. Industry analysts expect the market for "emotion recognition" to continue growing rapidly over the coming decade.

Much of this technology rests on a theory developed in the 1960s and 1970s, which proposed that a small number of basic emotions, such as happiness, anger and fear, are expressed through the face in the same way by all human beings. Research carried out among isolated communities in Papua New Guinea, who had little contact with outsiders, was used to support the idea that these expressions are universal. If that is true, the reasoning goes, a computer trained on enough images should be able to detect what a person is feeling.

The theory has, however, come under serious challenge. In 2019, a team of psychologists published a major review of more than a thousand studies. They concluded that people do not reliably show their emotions through particular facial configurations. People who are angry, for example, scowl less than a third of the time, and they often scowl when they are not angry at all, but simply concentrating or confused. Facial expressions, the reviewers argued, are a poor guide to what is happening inside someone's mind.

Context matters enormously. The same smile might express pleasure at a party, politeness to a stranger or nervousness in a job interview. Cultural norms also shape when and how people display feelings. A system that ignores such context is likely to make serious mistakes, and those mistakes may fall more heavily on people whose expressions differ from those in the images used to train the software.

In my view, the central problem is not that the technology is inaccurate, although it often is. It is that the underlying theory is flawed. Even a system that could perfectly measure every movement of the facial muscles would not thereby know what a person feels. Better cameras and larger data sets cannot solve a problem that lies in the science itself. For this reason, I believe it is unjustifiable to use emotion recognition in decisions with serious consequences for people's lives, such as hiring or assessing students.

That is not to say that all uses of facial analysis are objectionable. Systems that warn drivers when their eyes begin to close are a different matter. They measure physical signs of tiredness rather than claiming to identify feelings, and I see no reason to oppose them.

Lawmakers are beginning to respond. The European Union's new rules on artificial intelligence restrict the use of emotion recognition in workplaces and schools, with limited exceptions for medical and safety purposes. Other countries would do well to follow this example. Even so, I doubt that companies will be fully open about where and how such systems are being used, and public awareness will be essential if the rules are to have any real effect.`,
      },
      groups: [
        {
          type: "multiple_choice",
          instructions: "Choose the correct letter, A, B, C or D.",
          questions: [
            { n: 27, prompt: "The theory described in the second paragraph claimed that", options: [["A", "emotions vary greatly between cultures."], ["B", "certain facial expressions are recognised everywhere."], ["C", "computers could detect emotions better than humans."], ["D", "emotions cannot be measured scientifically."]], answer: ["B"], explanation: "Basic emotions are expressed 'in the same way by all human beings'." },
            { n: 28, prompt: "The 2019 review concluded that", options: [["A", "people always scowl when angry."], ["B", "facial expressions are an unreliable sign of emotion."], ["C", "most earlier studies were badly designed."], ["D", "anger is the hardest emotion to detect."]], answer: ["B"], explanation: "'Facial expressions… are a poor guide to what is happening inside someone's mind.'" },
            { n: 29, prompt: "The example of the smile is used to show that", options: [["A", "smiling is a universal sign of happiness."], ["B", "job interviews are stressful."], ["C", "the meaning of an expression depends on the situation."], ["D", "software cannot detect smiles."]], answer: ["C"], explanation: "'Context matters enormously.' The same smile can mean different things." },
            { n: 30, prompt: "According to the writer, the main weakness of emotion recognition is", options: [["A", "the poor quality of cameras."], ["B", "the theory on which it is based."], ["C", "its high cost."], ["D", "a lack of training data."]], answer: ["B"], explanation: "'The central problem is… that the underlying theory is flawed.'" },
            { n: 31, prompt: "What is the writer's attitude to systems that detect driver tiredness?", options: [["A", "They are acceptable."], ["B", "They should be banned."], ["C", "They are too expensive."], ["D", "They need more research."]], answer: ["A"], explanation: "'I see no reason to oppose them.'" },
          ],
        },
        {
          type: "yes_no_not_given",
          instructions: "Do the following statements agree with the claims of the writer in Reading Passage 3?\nWrite YES if the statement agrees with the claims of the writer, NO if the statement contradicts the claims of the writer, NOT GIVEN if it is impossible to say what the writer thinks about this.",
          questions: [
            { n: 32, prompt: "Emotion recognition software is already being used in education.", answer: ["YES"], explanation: "Systems are used to 'monitor attention in classrooms'." },
            { n: 33, prompt: "Better cameras would solve the main problems of emotion recognition.", answer: ["NO"], explanation: "'Better cameras and larger data sets cannot solve a problem that lies in the science itself.'" },
            { n: 34, prompt: "Emotion recognition should not be used to make hiring decisions.", answer: ["YES"], explanation: "The writer calls it 'unjustifiable' for hiring." },
            { n: 35, prompt: "The European rules were introduced too slowly.", answer: ["NOT GIVEN"], explanation: "The writer says nothing about the speed of the rules." },
            { n: 36, prompt: "Companies are likely to be fully transparent about their use of emotion recognition.", answer: ["NO"], explanation: "'I doubt that companies will be fully open.'" },
          ],
        },
        {
          type: "matching_sentence_endings",
          instructions: "Complete each sentence with the correct ending, A–F, below.",
          context: { title: "Endings" },
          options: [
            ["A", "was used to support the idea of universal expressions."],
            ["B", "rely on physical signs rather than feelings."],
            ["C", "should be adopted in other countries."],
            ["D", "is expected to keep growing."],
            ["E", "has been exaggerated by the media."],
            ["F", "depends mainly on training in each culture."],
          ],
          questions: [
            { n: 37, prompt: "Research in Papua New Guinea", answer: ["A"], explanation: "Paragraph 2." },
            { n: 38, prompt: "Driver tiredness systems", answer: ["B"], explanation: "They 'measure physical signs of tiredness rather than claiming to identify feelings'." },
            { n: 39, prompt: "The writer believes the European rules", answer: ["C"], explanation: "'Other countries would do well to follow this example.'" },
            { n: 40, prompt: "The market for emotion recognition", answer: ["D"], explanation: "Analysts expect it to continue growing rapidly." },
          ],
        },
      ],
    },
  ],
};
