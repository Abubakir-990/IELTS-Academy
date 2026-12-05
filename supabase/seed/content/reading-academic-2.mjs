// Original Academic reading test written for IELTS Academy (used inside the Academic full mock).

export default {
  slug: "academic-reading-mock-2",
  title: "Academic Reading Test 2",
  description: "Desert locusts, the science of sourdough, and how languages shape the way we think about time.",
  exam_track: "academic",
  difficulty: "hard",
  min_plan: "free",
  passages: [
    {
      title: "Reading Passage 1",
      instructions: "You should spend about 20 minutes on Questions 1–13, which are based on Reading Passage 1.",
      passage: {
        title: "The Desert Locust",
        body: `[A] For most of its life, the desert locust is a harmless, solitary insect. It lives in the dry regions stretching from West Africa to India, avoids other locusts and blends into its surroundings with its sandy colouring. Under certain conditions, however, it undergoes a remarkable transformation into one of the most destructive pests on the planet.

[B] The change is triggered by crowding. After heavy rains, vegetation grows quickly and locusts breed in large numbers. When the rains end and plants die back, the insects are forced together on the remaining patches of green. Repeated contact with other locusts, particularly touching on the hind legs, causes a sharp rise in the chemical serotonin in their nervous system. Within a few hours, solitary locusts begin to seek each other out. Over subsequent generations, they change colour to bright yellow and black, develop stronger flight muscles and form vast bands and, eventually, swarms.

[C] A single swarm can cover hundreds of square kilometres and contain tens of millions of insects in each square kilometre. Carried by the wind, swarms can travel more than a hundred kilometres in a day. Each locust eats roughly its own body weight in fresh food daily, so even a small swarm can consume as much food in a day as thousands of people. Farmers may lose an entire season's harvest in a matter of hours.

[D] Between 2019 and 2021, East Africa experienced its worst outbreak in decades. Unusually heavy rainfall, linked to warm conditions in the Indian Ocean, created ideal breeding conditions in the Arabian Peninsula, from where swarms spread into Ethiopia, Somalia and Kenya. Conflict in some areas made it difficult for survey teams to reach breeding sites, allowing populations to grow unchecked.

[E] Control efforts depend heavily on early warning. A United Nations monitoring service collects reports from national teams and combines them with satellite data on rainfall and vegetation to forecast where locusts are likely to breed. The aim is to treat young locusts before they can fly, since they are far easier to control while still on the ground.

[F] For decades the main weapon has been chemical pesticides sprayed from vehicles or aircraft. These are effective but can harm other insects, livestock and people. Increasingly, teams are using a biological alternative: a naturally occurring fungus that infects locusts but does not affect other animals. It acts more slowly than chemicals, killing locusts over one to three weeks, which makes it less suitable for emergencies, but it is considered far safer for the environment.`,
      },
      groups: [
        {
          type: "matching_information",
          instructions: "Reading Passage 1 has six paragraphs, A–F. Which paragraph contains the following information? You may use any letter more than once.",
          context: { title: "Paragraphs" },
          options: [["A", "Paragraph A"], ["B", "Paragraph B"], ["C", "Paragraph C"], ["D", "Paragraph D"], ["E", "Paragraph E"], ["F", "Paragraph F"]],
          questions: [
            { n: 1, prompt: "a comparison between the food eaten by locusts and by humans", answer: ["C"], explanation: "A small swarm can eat as much as thousands of people." },
            { n: 2, prompt: "a reason why monitoring teams could not do their work", answer: ["D"], explanation: "Conflict made it difficult for survey teams to reach breeding sites." },
            { n: 3, prompt: "a description of the physical changes locusts undergo", answer: ["B"], explanation: "They change colour and develop stronger flight muscles." },
            { n: 4, prompt: "a disadvantage of an environmentally friendly method", answer: ["F"], explanation: "The fungus acts slowly, so it is less suitable for emergencies." },
            { n: 5, prompt: "the use of technology to predict breeding", answer: ["E"], explanation: "Satellite data on rainfall and vegetation is used to forecast breeding." },
          ],
        },
        {
          type: "true_false_not_given",
          instructions: "Do the following statements agree with the information given in Reading Passage 1?\nWrite TRUE, FALSE or NOT GIVEN.",
          questions: [
            { n: 6, prompt: "Solitary desert locusts are difficult to see against the ground.", answer: ["TRUE"], explanation: "It 'blends into its surroundings with its sandy colouring'." },
            { n: 7, prompt: "Swarms are most likely to form during periods of heavy rain.", answer: ["FALSE"], explanation: "Crowding happens when the rains end and plants die back." },
            { n: 8, prompt: "Physical contact between locusts increases levels of serotonin.", answer: ["TRUE"], explanation: "Touching causes a sharp rise in serotonin." },
            { n: 9, prompt: "Locust swarms always fly against the direction of the wind.", answer: ["FALSE"], explanation: "Swarms are 'carried by the wind'." },
            { n: 10, prompt: "The 2019–2021 outbreak began in Kenya.", answer: ["FALSE"], explanation: "Breeding began in the Arabian Peninsula and spread to Kenya." },
            { n: 11, prompt: "The UN monitoring service has its headquarters in Africa.", answer: ["NOT GIVEN"], explanation: "The location of the service is not mentioned." },
            { n: 12, prompt: "Young locusts that cannot yet fly are easier to control.", answer: ["TRUE"], explanation: "They are far easier to control while still on the ground." },
            { n: 13, prompt: "The fungus used against locusts also kills bees.", answer: ["FALSE"], explanation: "It 'does not affect other animals'." },
          ],
        },
      ],
    },
    {
      title: "Reading Passage 2",
      instructions: "You should spend about 20 minutes on Questions 14–26, which are based on Reading Passage 2.",
      passage: {
        title: "Bread That Lives: The Science of Sourdough",
        body: `Long before commercial yeast could be bought in shops, bakers raised their bread using a "starter", a mixture of flour and water that has been colonised by wild microorganisms. Sourdough is still made this way, and in recent years it has enjoyed a remarkable revival. But what exactly is happening inside a jar of starter?

A starter is home to two main groups of organisms: wild yeasts and lactic acid bacteria. When flour and water are mixed and left at room temperature, microbes that are naturally present in the flour, on the baker's hands and in the surrounding air begin to feed on the sugars released from starch. Over the first week, the community changes dramatically. Many species die out as the mixture becomes more acidic, until a stable partnership remains. In a mature starter, bacteria typically outnumber yeasts by roughly a hundred to one.

The two groups play different roles. Yeasts are responsible for most of the gas that makes dough rise, producing carbon dioxide as they ferment sugars. The bacteria produce lactic and acetic acids, which give sourdough its characteristic tangy flavour. Lactic acid tends to give a mild, yoghurt-like taste, while acetic acid, which is also found in vinegar, is sharper. Bakers can influence the balance between them: a firmer, cooler starter generally favours acetic acid, while a wetter, warmer one produces more lactic acid.

The acids also have practical benefits. They slow the growth of mould, so sourdough bread typically stays fresh for longer than bread made with commercial yeast. They also strengthen the gluten network in the dough, helping it to hold its shape.

A popular belief is that every city has its own unique sourdough microbes. A large international study published in 2021 tested this idea by asking bakers in many countries to send samples of their starters. The researchers found enormous diversity, but geography explained surprisingly little of it. Instead, the composition of a starter seemed to depend more on how it was looked after, including how often it was fed and what flour was used. Intriguingly, the microbes on the bakers' own hands showed some similarity to those in their starters.

Sourdough is sometimes promoted as healthier than ordinary bread. There is some evidence that long fermentation breaks down certain compounds that can cause digestive discomfort, and may slightly reduce the rise in blood sugar after eating. However, sourdough is not gluten-free, and people with coeliac disease must still avoid it. Many products sold as "sourdough" in supermarkets also contain added commercial yeast and are fermented only briefly, so they may offer few of these potential benefits.`,
      },
      groups: [
        {
          type: "summary_completion",
          instructions: "Complete the summary using the list of words, A–I, below.",
          context: {
            title: "How a starter works",
            template:
              "A starter develops when microbes from the flour, the air and the baker's {{14}} feed on sugars. As the mixture becomes more {{15}}, many species disappear. Yeasts produce the {{16}} that makes dough rise, while bacteria produce acids that create the bread's {{17}}. These acids also delay the growth of {{18}} and strengthen the dough's {{19}}.",
          },
          options: [["A", "hands"], ["B", "acidic"], ["C", "gas"], ["D", "flavour"], ["E", "mould"], ["F", "gluten"], ["G", "water"], ["H", "sweet"], ["I", "colour"]],
          questions: [
            { n: 14, answer: ["A"], explanation: "Microbes come from the flour, the baker's hands and the air." },
            { n: 15, answer: ["B"], explanation: "Many species die out as the mixture becomes more acidic." },
            { n: 16, answer: ["C"], explanation: "Yeasts produce carbon dioxide, the gas that makes dough rise." },
            { n: 17, answer: ["D"], explanation: "Acids give sourdough its tangy flavour." },
            { n: 18, answer: ["E"], explanation: "The acids slow the growth of mould." },
            { n: 19, answer: ["F"], explanation: "They strengthen the gluten network." },
          ],
        },
        {
          type: "multiple_choice",
          instructions: "Choose the correct letter, A, B, C or D.",
          questions: [
            { n: 20, prompt: "In a mature starter,", options: [["A", "yeasts and bacteria are present in equal numbers."], ["B", "yeasts greatly outnumber bacteria."], ["C", "bacteria greatly outnumber yeasts."], ["D", "only one species of yeast survives."]], answer: ["C"], explanation: "Bacteria outnumber yeasts by roughly a hundred to one." },
            { n: 21, prompt: "To produce a sharper-tasting bread, a baker should keep the starter", options: [["A", "wet and warm."], ["B", "firm and cool."], ["C", "wet and cool."], ["D", "firm and warm."]], answer: ["B"], explanation: "A firmer, cooler starter favours acetic acid, which is sharper." },
            { n: 22, prompt: "The 2021 study found that the microbes in a starter depend mostly on", options: [["A", "the city where it was made."], ["B", "the climate of the region."], ["C", "the way it is maintained."], ["D", "the age of the starter."]], answer: ["C"], explanation: "Composition depended more on how it was looked after." },
            { n: 23, prompt: "What does the writer say about supermarket sourdough?", options: [["A", "It is usually gluten-free."], ["B", "It may not provide the possible health benefits."], ["C", "It contains more acid than homemade bread."], ["D", "It is fermented for longer than other bread."]], answer: ["B"], explanation: "Many products are fermented only briefly and may offer few benefits." },
          ],
        },
        {
          type: "short_answer",
          instructions: "Answer the questions below. Choose NO MORE THAN TWO WORDS from the passage for each answer.",
          context: { word_limit: "NO MORE THAN TWO WORDS" },
          questions: [
            { n: 24, prompt: "Which acid gives a mild, yoghurt-like taste?", answer: ["lactic acid", "lactic"], explanation: "Lactic acid gives a mild, yoghurt-like taste." },
            { n: 25, prompt: "Which common food also contains acetic acid?", answer: ["vinegar"], explanation: "Acetic acid 'is also found in vinegar'." },
            { n: 26, prompt: "Which medical condition means people must still avoid sourdough?", answer: ["coeliac disease", "celiac disease"], explanation: "Sourdough is not gluten-free; people with coeliac disease must avoid it." },
          ],
        },
      ],
    },
    {
      title: "Reading Passage 3",
      instructions: "You should spend about 20 minutes on Questions 27–40, which are based on Reading Passage 3.",
      passage: {
        title: "Language and the Shape of Time",
        body: `Does the language we speak shape the way we think? Few questions in the study of language have provoked as much debate. One area where researchers have found particularly interesting evidence is the way people think about time.

In the 1930s and 1940s, the American linguist Benjamin Lee Whorf argued that the Hopi language of Arizona contained no words or grammatical forms that referred to time as Europeans understood it. From this, he suggested that Hopi speakers must experience time in a fundamentally different way. His claims became famous, but they did not survive careful examination. In 1983, the linguist Ekkehart Malotki published a detailed study showing that Hopi in fact has a rich system of time expressions, including words for days, seasons and parts of the day. Whorf's strongest conclusion was largely abandoned, and for several decades the idea that language influences thought fell out of fashion.

Interest returned in the late twentieth century, as researchers began to design careful experiments. Rather than asking whether language determines thought completely, they asked whether it might influence certain habits of thinking. Time proved a useful test case, because people everywhere must talk about it, yet languages describe it using very different spatial metaphors.

English speakers, for example, typically talk about time as if it lies on a horizontal line: we look forward to the future and put the past behind us. Mandarin speakers also use horizontal terms, but in addition they regularly describe earlier events as "up" and later ones as "down". In 2001, the psychologist Lera Boroditsky reported that Mandarin speakers responded faster to questions about time after seeing vertical arrangements of objects, suggesting that their language had encouraged a vertical way of thinking. Later studies produced mixed results, and the size of the effect remains disputed.

Some cases are even more striking. In the Aymara language of the Andes, the word for "front" is also used to refer to the past, and the word for "back" to the future. The cognitive scientist Rafael Núñez found that when older Aymara speakers talked about the past, they gestured in front of them, and when they discussed the future, they pointed behind. The logic is that the past is known and can be "seen", while the future cannot. Younger speakers who also spoke fluent Spanish were less likely to use these gestures.

Among speakers of Kuuk Thaayorre, an Aboriginal language of northern Australia that describes space using compass directions rather than "left" and "right", researchers found yet another pattern. When asked to arrange pictures showing a sequence of events, they laid them out from east to west, regardless of which way they themselves were facing.

What should we conclude? It seems unlikely that language prevents people from understanding ideas, as Whorf suggested. But the evidence suggests that the words we use every day may guide our attention and shape our habitual ways of representing abstract concepts. In this more modest form, the idea that language influences thought appears to be well supported.`,
      },
      groups: [
        {
          type: "matching_features",
          instructions: "Look at the following statements (Questions 27–31) and the list of researchers below. Match each statement with the correct researcher, A–D. You may use any letter more than once.",
          context: { title: "List of Researchers" },
          options: [["A", "Benjamin Lee Whorf"], ["B", "Ekkehart Malotki"], ["C", "Lera Boroditsky"], ["D", "Rafael Núñez"]],
          questions: [
            { n: 27, prompt: "showed that a language previously described as lacking time expressions actually had many", answer: ["B"], explanation: "Malotki documented Hopi's rich system of time expressions." },
            { n: 28, prompt: "observed differences between older and younger speakers of the same language", answer: ["D"], explanation: "Younger Aymara speakers fluent in Spanish used the gestures less." },
            { n: 29, prompt: "made a claim about the experience of time that was later rejected", answer: ["A"], explanation: "Whorf's claims 'did not survive careful examination'." },
            { n: 30, prompt: "measured how quickly people answered questions", answer: ["C"], explanation: "Mandarin speakers 'responded faster' after vertical arrangements." },
            { n: 31, prompt: "studied the movements people made while speaking", answer: ["D"], explanation: "Núñez studied gestures in front of and behind speakers." },
          ],
        },
        {
          type: "yes_no_not_given",
          instructions: "Do the following statements agree with the claims of the writer in Reading Passage 3?\nWrite YES, NO or NOT GIVEN.",
          questions: [
            { n: 32, prompt: "Time is a good subject for testing whether language affects thought.", answer: ["YES"], explanation: "'Time proved a useful test case.'" },
            { n: 33, prompt: "The findings about Mandarin speakers have been confirmed by every later study.", answer: ["NO"], explanation: "'Later studies produced mixed results.'" },
            { n: 34, prompt: "Aymara is the most widely spoken language in the Andes.", answer: ["NOT GIVEN"], explanation: "The passage gives no information about how widely Aymara is spoken." },
            { n: 35, prompt: "Language can stop people from understanding certain ideas.", answer: ["NO"], explanation: "'It seems unlikely that language prevents people from understanding ideas.'" },
            { n: 36, prompt: "A moderate version of the language-and-thought idea is supported by the evidence.", answer: ["YES"], explanation: "'In this more modest form… appears to be well supported.'" },
          ],
        },
        {
          type: "sentence_completion",
          instructions: "Complete the sentences below. Choose ONE WORD ONLY from the passage for each answer.",
          context: { word_limit: "ONE WORD ONLY" },
          questions: [
            { n: 37, prompt: "English speakers usually imagine time as a ______ line.", answer: ["horizontal"], explanation: "Time 'lies on a horizontal line'." },
            { n: 38, prompt: "Mandarin speakers may describe earlier events as being ______.", answer: ["up"], explanation: "Earlier events are 'up', later ones 'down'." },
            { n: 39, prompt: "For Aymara speakers, the past is in front because it can be ______.", answer: ["seen", "known"], explanation: "The past is known and can be 'seen'." },
            { n: 40, prompt: "Kuuk Thaayorre speakers arranged pictures from east to ______.", answer: ["west"], explanation: "They laid them out from east to west." },
          ],
        },
      ],
    },
  ],
};
