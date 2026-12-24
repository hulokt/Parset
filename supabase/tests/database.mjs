// A throwaway Postgres in memory with the live schema's shape and the unapplied migrations on top.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const at = path => readFileSync(resolve('supabase', path), 'utf8');

export async function openDatabase({ earlier = '', answerKeys = false } = {}) {
  // Dates stay plain text, as they do over the real API.
  const db = await PGlite.create({ parsers: { 1082: value => value } });
  await db.exec(at('tests/base.sql'));
  for (const file of ['20261216161812_pesco_performance_and_calendar', '20261216165113_repair_quiz_number_allocation']) await db.exec(at(`migrations/${file}.sql`));
  if (earlier) await db.exec(earlier);
  for (const file of ['20261222200000_private_profiles_and_usernames', '20261222200100_study_plans_and_reports', '20261222200200_study_rooms']) await db.exec(at(`migrations/${file}.sql`));
  if (answerKeys) await db.exec(at('migrations/20261222200300_study_room_answer_keys.sql'));
  await db.exec(at('migrations/20261222210000_full_plans_and_auto_usernames.sql'));
  await db.exec(at('migrations/20261223000000_study_room_live_channel.sql'));
  await db.exec(at('migrations/20261223010000_study_room_setup.sql'));
  await db.exec(at('migrations/20261223020000_chat_calls.sql'));

  let queue = Promise.resolve();
  const next = work => { const run = queue.then(work); queue = run.catch(() => {}); return run; };
  /** Runs SQL as one account, the way PostgREST does: a transaction, a role and a verified user id. */
  const as = (user, sql, params = [], role = user ? 'authenticated' : 'anon') => next(() => db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user ?? '']);
    await tx.exec(`set local role ${role}`);
    return (await tx.query(sql, params)).rows;
  }));
  /** Calls a function with named arguments. */
  const rpc = async (user, name, args = {}, role) => {
    const entries = Object.entries(args).filter(([, value]) => value !== undefined);
    const rows = await as(user, `select public.${name}(${entries.map(([key], i) => `${key} => $${i + 1}`).join(', ')}) result`, entries.map(([, value]) => value), role);
    return rows[0]?.result ?? null;
  };
  const admin = (sql, params) => next(async () => (await db.query(sql, params)).rows);
  return { db, as, rpc, admin, close: () => db.close() };
}

export async function addPerson(database, id, handle, email = `${handle}@example.test`) {
  await database.admin('insert into auth.users (id, email) values ($1, $2)', [id, email]);
  await database.admin('insert into public.profiles (user_id, display_name) values ($1, $2)', [id, handle]);
  if (handle) await database.rpc(id, 'claim_handle', { p_handle: handle });
}

export async function connect(database, a, b) {
  const [chat] = await database.admin("insert into public.chat_conversations (type, created_by) values ('direct', $1) returning id", [a]);
  await database.admin("insert into public.chat_conversation_members (conversation_id, user_id, role, status) values ($1, $2, 'member', 'active'), ($1, $3, 'member', 'active')", [chat.id, a, b]);
  return chat.id;
}
