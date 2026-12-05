import { describe, expect, it } from "vitest";
import { ATLAS_PERSONAS, PERSONA_GROUPS, getPersona, languagePhase, NUDGE_TURNS, WARMUP_TURNS } from "@/config/atlas-personas";
import { firstNameOf, languagePlan, personaInstructions, speakableText } from "@/features/atlas-voice/prompt";

describe("Atlas personas", () => {
  it("have unique ids, a group, titles in all three languages and a voice", () => {
    const ids = ATLAS_PERSONAS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of ATLAS_PERSONAS) {
      expect(p.id).toMatch(/^[a-z_]{2,40}$/); // matches the DB check constraint
      expect(PERSONA_GROUPS.map((g) => g.id)).toContain(p.group);
      expect(p.title.en && p.title.uz && p.title.ru).toBeTruthy();
      expect(p.voice.id).toMatch(/^[A-Za-z0-9]{20}$/);
      expect(p.style.length).toBeGreaterThan(80);
    }
  });

  it("include the styles learners asked for", () => {
    for (const id of ["street", "friend", "comedian", "strict", "teacher", "coach", "examiner"]) expect(getPersona(id)).toBeDefined();
    expect(getPersona("nope")).toBeUndefined();
  });
});

describe("languagePhase", () => {
  it("warms up in the learner's language, then nudges, then insists on English", () => {
    expect(languagePhase("uz", 0)).toBe("warmup");
    expect(languagePhase("uz", WARMUP_TURNS - 1)).toBe("warmup");
    expect(languagePhase("uz", WARMUP_TURNS)).toBe("nudge");
    expect(languagePhase("ru", NUDGE_TURNS - 1)).toBe("nudge");
    expect(languagePhase("ru", NUDGE_TURNS)).toBe("english");
    expect(languagePhase("uz", 50)).toBe("english");
  });

  it("is always English for English learners and English-only personas", () => {
    expect(languagePhase("en", 0)).toBe("english");
    expect(languagePhase("uz", 0, true)).toBe("english");
  });
});

describe("personaInstructions", () => {
  const base = { learnerContext: "Target band: 7.0.", firstName: "Aziz" };

  it("combines persona style, correction policy and the language plan", () => {
    const strict = getPersona("strict")!;
    const { text, phase } = personaInstructions({ ...base, persona: strict, language: "uz", learnerTurns: 6, opening: false });
    expect(phase).toBe("english");
    expect(text).toContain('You are "Sergeant"');
    expect(text).toMatch(/Correct every clear English/);
    expect(text).toMatch(/reply ONLY in English/);
    expect(text).toContain("Uzbek");
    expect(text).not.toContain("OPENING");
  });

  it("greets by first name on the opening turn", () => {
    const { text, phase } = personaInstructions({ ...base, persona: getPersona("street")!, language: "uz", learnerTurns: 0, opening: true });
    expect(phase).toBe("warmup");
    expect(text).toContain("OPENING");
    expect(text).toContain("(Aziz)");
    expect(text).toMatch(/introduce yourself as Bro/);
  });

  it("forces English for the examiner even if Uzbek was chosen", () => {
    const { text, phase } = personaInstructions({ ...base, persona: getPersona("examiner")!, language: "uz", learnerTurns: 0, opening: false });
    expect(phase).toBe("english");
    expect(text).toContain("speak only English");
  });

  it("asks for an English starter in the nudge phase", () => {
    expect(languagePlan("nudge", "ru")).toMatch(/invite the learner to answer in English/);
  });
});

describe("speakableText", () => {
  it("removes Markdown, emoji and links", () => {
    expect(speakableText("**Great** job! 🎉 See https://example.com # now")).toBe("Great job! See now");
  });

  it("cuts long text at a sentence boundary", () => {
    const long = `${"This is a sentence. ".repeat(60)}`;
    const out = speakableText(long, 100);
    expect(out.length).toBeLessThanOrEqual(100);
    expect(out.endsWith(".")).toBe(true);
  });
});

describe("firstNameOf", () => {
  it.each([
    ["Abubakir Odilov", "Abubakir"],
    ["  o'g'il  ", "o'g'il"],
    ["Алишер Навоий", "Алишер"],
    ["A", null],
    ["", null],
    [null, null],
  ])("%j → %j", (input, expected) => {
    expect(firstNameOf(input)).toBe(expected);
  });
});
