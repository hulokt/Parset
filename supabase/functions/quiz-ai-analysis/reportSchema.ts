type Schema = Record<string, unknown>;

const string = { type: "string" };
const optional = { type: ["string", "null"] };
const number = { type: "number" };
const list = (items: Schema): Schema => ({ type: "array", items });
const object = (properties: Record<string, Schema>): Schema => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const LEVELS = ["Easy", "Medium", "Hard"];

export const coachingReportSchema = object({
  headline: string,
  letter: string,
  patterns: list(object({ skill: string, title: string, what_happened: string, trap: optional, technique: string, question_numbers: list(number) })),
  plan: list(object({ skill: string, difficulty: { type: "string", enum: LEVELS }, question_count: number, goal: string })),
  limitations: optional,
});

const MAX_TEXT = 2400;
const MAX_LETTER = 9000;
const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const items = (value: unknown) => Array.isArray(value) ? value.map(record) : [];

/** Text the page can show, or null. Links and markup never come from the student's own quiz. */
function text(value: unknown, max = MAX_TEXT): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  return clean && clean.length <= max && !/https?:\/\/|<\/?[a-z][a-z0-9]*(\s[^>]*)?>/i.test(clean) ? clean : null;
}

/**
 * Keeps every usable entry and drops the rest. Returns null only when there is no letter to show.
 */
export function parseCoachingReport(content: unknown, availableQuestions: Set<number>, availableSkills: Set<string>): Record<string, unknown> | null {
  if (typeof content !== "string" || content.length > 40000) return null;
  let raw: Record<string, unknown>;
  try { raw = record(JSON.parse(content)); } catch { return null; }
  const letter = text(raw.letter, MAX_LETTER);
  if (!letter) return null;

  const skillNames = new Map([...availableSkills].map(skill => [skill.trim().toLowerCase(), skill]));
  const skillOf = (value: unknown) => typeof value === "string" ? skillNames.get(value.trim().toLowerCase()) ?? null : null;
  const numbersOf = (value: unknown) => Array.isArray(value) ? [...new Set(value.filter((n): n is number => Number.isSafeInteger(n) && availableQuestions.has(n as number)))] : [];

  return {
    headline: text(raw.headline),
    letter,
    patterns: items(raw.patterns).flatMap(item => {
      const title = text(item.title), what_happened = text(item.what_happened), technique = text(item.technique), question_numbers = numbersOf(item.question_numbers);
      return title && what_happened && technique && question_numbers.length ? [{ skill: skillOf(item.skill), title, what_happened, trap: text(item.trap), technique, question_numbers }] : [];
    }).slice(0, 3),
    plan: items(raw.plan).flatMap(item => {
      const skill = skillOf(item.skill), goal = text(item.goal), count = Math.round(Number(item.question_count));
      return skill && goal && LEVELS.includes(item.difficulty as string) && count > 0 ? [{ skill, goal, difficulty: item.difficulty, question_count: Math.min(20, Math.max(5, count)) }] : [];
    }).slice(0, 3),
    limitations: text(raw.limitations),
  };
}
