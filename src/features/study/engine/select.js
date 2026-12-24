// Chooses real questions for a task. It only ever returns questions that are in the bank right now.
import { daysBetween } from '../../analytics/studyPerformance';
import { cleanSkill, findDomain } from '../taxonomy';
import { CONFIG } from './config';
import { hash } from './evidence';

const inventories = new WeakMap();
const EMPTY = [];
const keyOf = question => `${question.origin && question.origin !== 'catalog' ? 'user' : 'catalog'}:${question.id}`;

/** An index of the bank, built once for each question list. */
export function inventoryOf(questions) {
  if (inventories.has(questions)) return inventories.get(questions);
  const byKey = new Map(), bySkill = new Map(), byDomain = new Map();
  const push = (map, name, item) => { if (!map.has(name)) map.set(name, []); map.get(name).push(item); };
  for (const question of questions) {
    if (!question?.id || question.hidden) continue;
    const item = { key: keyOf(question), id: String(question.id), origin: question.origin && question.origin !== 'catalog' ? question.origin : 'catalog', difficulty: question.difficulty, skill: cleanSkill(question.questionType), domain: findDomain(question.domain)?.name ?? null };
    byKey.set(item.key, item);
    // Logged mistakes can be reviewed again, but new practice always comes from the official bank.
    if (item.origin !== 'catalog' || !item.domain) continue;
    push(bySkill, item.skill, item); push(byDomain, item.domain, item);
  }
  const inventory = { byKey, bySkill, byDomain };
  inventories.set(questions, inventory);
  return inventory;
}

const order = (items, seed) => items.map(item => [hash(`${seed}:${item.key}`), item]).sort((a, b) => a[0] - b[0] || a[1].key.localeCompare(b[1].key)).map(pair => pair[1]);

/* New questions at the wanted level, then new questions at any level, then ones not seen for a month.
   It never crosses into another topic. */
function draw(pool, count, { levels, seen, taken, today, seed, relaxed }) {
  const picked = [];
  const take = (items, mark) => { for (const item of order(items, seed)) { if (picked.length >= count) return; if (taken.has(item.key)) continue; taken.add(item.key); picked.push(item); if (mark) relaxed.add(mark); } };
  const fresh = pool.filter(item => !seen.has(item.key));
  if (levels?.length) {
    // Spread over the wanted levels, first level first.
    const perLevel = Math.ceil(count / levels.length);
    for (const level of levels) { const before = picked.length; for (const item of order(fresh.filter(entry => entry.difficulty === level), seed)) { if (picked.length >= count || picked.length - before >= perLevel) break; if (!taken.has(item.key)) { taken.add(item.key); picked.push(item); } } }
    take(fresh.filter(item => levels.includes(item.difficulty)));
  }
  take(fresh, levels?.length ? 'difficulty' : null);
  take(pool.filter(item => seen.has(item.key) && daysBetween(seen.get(item.key), today) >= CONFIG.repeatAfterDays), 'repeat');
  return picked;
}

/** Splits `count` over names by weight, giving every name at least one while there are enough. */
export function share(count, entries) {
  if (count < entries.length) return entries.slice().sort((a, b) => b[1] - a[1]).slice(0, count).map(([name]) => [name, 1]);
  const total = entries.reduce((sum, entry) => sum + entry[1], 0) || 1;
  const parts = entries.map(([name, weight]) => { const exact = 1 + (count - entries.length) * weight / total; return { name, value: Math.floor(exact), rest: exact % 1 }; });
  let left = count - parts.reduce((sum, part) => sum + part.value, 0);
  for (const part of parts.slice().sort((a, b) => b.rest - a.rest)) { if (left-- <= 0) break; part.value++; }
  return parts.map(part => [part.name, part.value]);
}

/**
 * Real questions for a task objective.
 * @returns {{questions: Array, requested: number, relaxed: string[], short: boolean}}
 */
export function selectQuestions({ objective, count, questions, seen = new Map(), today, seed }) {
  const inventory = inventoryOf(questions), taken = new Set(), relaxed = new Set(), picked = [];
  const context = { seen, taken, today, relaxed };
  const fromSkill = (skill, wanted, levels) => draw(inventory.bySkill.get(cleanSkill(skill)) ?? EMPTY, wanted, { ...context, levels, seed: `${seed}:${skill}` });
  const fromDomain = (name, wanted, levels) => {
    // Rotate over the domain's skills, so a handful of questions does not come from one of them.
    const pool = inventory.byDomain.get(name) ?? EMPTY, skills = order([...new Set(pool.map(item => item.skill))].map(key => ({ key })), seed).map(item => item.key), result = [];
    for (let round = 0; round < wanted && result.length < wanted; round++) for (const skill of skills) {
      if (result.length >= wanted) break;
      result.push(...draw(inventory.bySkill.get(skill)?.filter(item => item.domain === name) ?? EMPTY, 1, { ...context, levels: levels?.length ? [levels[result.length % levels.length]] : null, seed: `${seed}:${name}:${round}` }));
    }
    return result;
  };
  if (objective.type === 'review') {
    for (const key of objective.keys ?? []) { const item = inventory.byKey.get(key); if (item && picked.length < count && !taken.has(key)) { taken.add(key); picked.push(item); } }
    if (picked.length < (objective.keys?.length ?? 0)) relaxed.add('retired');
    const skills = objective.skills ?? [];
    for (let index = 0; skills.length && picked.length < count && index < skills.length * count; index++) picked.push(...fromSkill(skills[index % skills.length], 1, ['Medium', 'Easy']));
    // A review planned weeks ahead has nothing to retry when nothing was missed, so it becomes a mixed set.
    if (objective.rolling && picked.length < count) { const names = [...inventory.byDomain.keys()]; for (const [name, wanted] of share(count - picked.length, names.map(name => [name, findDomain(name).weight]))) picked.push(...fromDomain(name, wanted, ['Medium', 'Hard'])); }
  } else if (objective.type === 'skill') picked.push(...fromSkill(objective.skill, count, objective.levels));
  else {
    const domains = (objective.domains ?? []).filter(name => inventory.byDomain.has(name));
    for (const [name, wanted] of domains.length ? share(count, domains.map(name => [name, objective.type === 'diagnostic' ? objective.per?.[name] ?? 1 : findDomain(name).weight])) : []) picked.push(...fromDomain(name, wanted, objective.levels));
    for (const name of domains) if (picked.length < count) picked.push(...fromDomain(name, count - picked.length, null));
  }
  const result = picked.slice(0, count);
  return { questions: result.map(({ id, origin, key, skill, domain, difficulty }) => ({ id, origin, key, skill, domain, difficulty })), requested: count, relaxed: [...relaxed], short: result.length < count };
}

/** How many new questions a skill still has. */
export const unseenIn = (inventory, skill, seen) => (inventory.bySkill.get(skill) ?? EMPTY).reduce((sum, item) => sum + (seen.has(item.key) ? 0 : 1), 0);
