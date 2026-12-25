// Enough of the Supabase REST API, over the in-memory database, to run the real client and the real edge functions in tests.
const name = value => { if (!/^[a-z_][a-z0-9_]*$/i.test(value)) throw new Error(`Bad name ${value}`); return `"${value}"`; };
const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', like: 'like', ilike: 'ilike' };
const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'or', 'and', 'on_conflict', 'columns']);

/** Splits on commas that are not inside brackets or quotes. */
function split(text) {
  const parts = []; let depth = 0, quoted = false, part = '';
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    if (!quoted && char === '(') depth += 1;
    if (!quoted && char === ')') depth -= 1;
    if (char === ',' && !depth && !quoted) { parts.push(part); part = ''; } else part += char;
  }
  return part ? [...parts, part] : parts;
}

function builder() {
  const params = [];
  const value = item => { params.push(item); return `$${params.length}`; };
  const column = text => { const [head, ...path] = text.split(/->>?/); return path.length ? `${name(head)}${path.map((step, i) => `${i === path.length - 1 && text.includes('->>') ? '->>' : '->'}'${step.replace(/'/g, "''")}'`).join('')}` : name(head); };
  const test = (key, text) => {
    const [, not, op, rest] = text.match(/^(not\.)?(\w+)\.(.*)$/s) ?? [];
    let sql;
    if (op === 'is') sql = `${column(key)} is ${{ null: 'null', true: 'true', false: 'false' }[rest]}`;
    else if (op === 'in') sql = `${column(key)}::text = any (${value(split(rest.slice(1, -1)).map(item => item.replace(/^"|"$/g, '')))}::text[])`;
    else if (OPS[op]) sql = op === 'eq' || op === 'neq' ? `${column(key)}::text ${OPS[op]} (${value(rest)})::text` : `${column(key)} ${OPS[op]} ${value(op.endsWith('like') ? rest.replaceAll('*', '%') : rest)}`;
    else throw new Error(`Unsupported filter ${key}=${text}`);
    return not ? `not (${sql})` : sql;
  };
  const group = (text, join) => `(${split(text.replace(/^\(|\)$/g, '')).map(part => {
    const nested = part.match(/^(and|or)(\(.*\))$/s);
    if (nested) return group(nested[2], nested[1]);
    const dot = part.indexOf('.');
    return test(part.slice(0, dot), part.slice(dot + 1));
  }).join(` ${join} `)})`;
  return { params, value, test, group, column };
}

/** Answers one REST call. `user` and `role` come from the caller's verified token. */
export function createRest(database) {
  const types = new Map();
  const typesOf = async table => {
    if (!types.has(table)) types.set(table, Object.fromEntries((await database.admin("select column_name, data_type from information_schema.columns where table_schema = 'public' and table_name = $1", [table])).map(row => [row.column_name, row.data_type])));
    return types.get(table);
  };
  return async function rest({ method, url, headers = {}, body = null, user = null, role = user ? 'authenticated' : 'anon' }) {
    const { pathname, searchParams } = new URL(url);
    const prefer = headers.prefer ?? '', single = (headers.accept ?? '').includes('pgrst.object');
    const reply = (status, data, extra = {}) => ({ status, headers: { 'content-type': 'application/json', ...extra }, body: data === undefined ? '' : JSON.stringify(data) });
    const finish = (rows, status = 200, count = null) => {
      const range = { 'content-range': `${rows.length ? `0-${rows.length - 1}` : '*'}/${count ?? '*'}` };
      if (!single) return reply(status, rows, range);
      return rows.length === 1 ? reply(status, rows[0], range) : reply(406, { code: 'PGRST116', message: 'Expected one row', details: `The result contains ${rows.length} rows` });
    };
    try {
      const rpc = pathname.match(/\/rpc\/(\w+)$/);
      if (rpc) {
        const [fn] = await database.admin("select proretset, prorettype::regtype::text kind from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace", [rpc[1]]);
        if (!fn) return reply(404, { code: 'PGRST202', message: 'Function not found' });
        const args = Object.entries(body ? JSON.parse(body) : {}), wanted = await database.admin("select unnest(proargnames) n, unnest(proargtypes::regtype[])::text t from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace", [rpc[1]]);
        const typeOf = key => wanted.find(row => row.n === key)?.t;
        const rows = await database.as(user, `select ${fn.proretset ? '*' : ''} ${fn.proretset ? 'from' : ''} public.${name(rpc[1])}(${args.map(([key], i) => `${name(key)} => $${i + 1}`).join(', ')})${fn.proretset ? '' : ' result'}`,
          args.map(([key, value]) => typeOf(key) === 'jsonb' && value !== null ? JSON.stringify(value) : value), role);
        // A function that returns rows can be read a page at a time, as it can through the real API.
        const offset = Number(searchParams.get('offset') ?? 0), limit = Number(searchParams.get('limit') ?? Infinity);
        return fn.proretset ? finish(rows.slice(offset, offset + limit)) : fn.kind === 'void' ? reply(204) : reply(200, rows[0].result);
      }
      const table = pathname.split('/').pop(), columns = await typesOf(table);
      if (!Object.keys(columns).length) return reply(404, { code: 'PGRST205', message: `Could not find the table 'public.${table}'` });
      const sql = builder();
      const pick = split(searchParams.get('select') ?? '*').map(item => item.trim()).filter(Boolean).map(item => {
        if (item === '*') return '*';
        if (item.includes('(')) throw new Error(`Embedded select is not supported: ${item}`);
        const [alias, source] = item.includes(':') && !item.includes('::') ? item.split(':') : [null, item];
        return sql.column(source) + (alias ? ` as ${name(alias)}` : '');
      }).join(', ');
      const encode = (key, value) => value !== null && /json/.test(columns[key] ?? '') ? JSON.stringify(value) : value;
      const where = () => {
        const tests = [...searchParams].flatMap(([key, value]) => key === 'or' || key === 'and' ? [sql.group(value, key)] : RESERVED.has(key) ? [] : [sql.test(key, value)]);
        return tests.length ? ` where ${tests.join(' and ')}` : '';
      };
      if (method === 'GET' || method === 'HEAD') {
        const filter = where(), filterParams = [...sql.params];
        const count = prefer.includes('count=') ? Number((await database.as(user, `select count(*) n from public.${name(table)}${filter}`, filterParams, role))[0].n) : null;
        if (method === 'HEAD') return reply(200, undefined, { 'content-range': `*/${count ?? '*'}` });
        const order = (searchParams.get('order') ?? '').split(',').filter(Boolean).map(item => { const [key, ...rest] = item.split('.'); return `${name(key)} ${rest.includes('desc') ? 'desc' : 'asc'} nulls ${rest.includes('nullsfirst') || (rest.includes('desc') && !rest.includes('nullslast')) ? 'first' : 'last'}`; }).join(', ');
        const [from, to] = (headers.range ?? '').match(/^(\d+)-(\d+)$/)?.slice(1).map(Number) ?? [];
        const limit = searchParams.get('limit') ?? (to === undefined ? 1000 : to - from + 1), offset = searchParams.get('offset') ?? from ?? 0;
        return finish(await database.as(user, `select ${pick} from public.${name(table)}${filter}${order ? ` order by ${order}` : ''} limit ${Number(limit)} offset ${Number(offset)}`, sql.params, role), 200, count);
      }
      const returning = prefer.includes('return=representation') ? ` returning ${pick}` : '';
      if (method === 'POST') {
        const rows = [JSON.parse(body)].flat();
        if (!rows.length) return reply(201, []);
        const keys = [...new Set(rows.flatMap(Object.keys))];
        const values = rows.map(row => `(${keys.map(key => key in row ? sql.value(encode(key, row[key])) : 'default').join(', ')})`).join(', ');
        let conflict = '';
        if (prefer.includes('resolution=')) {
          const target = searchParams.get('on_conflict')?.split(',') ?? (await database.admin("select a.attname from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey) where i.indisprimary and i.indrelid = ('public.' || $1)::regclass", [table])).map(row => row.attname);
          const set = keys.filter(key => !target.includes(key)).map(key => `${name(key)} = excluded.${name(key)}`);
          conflict = ` on conflict (${target.map(name).join(', ')}) do ${prefer.includes('ignore-duplicates') || !set.length ? 'nothing' : `update set ${set.join(', ')}`}`;
        }
        const saved = await database.as(user, `insert into public.${name(table)} (${keys.map(name).join(', ')}) values ${values}${conflict}${returning}`, sql.params, role);
        return returning ? finish(saved, 201) : reply(201);
      }
      if (method === 'PATCH') {
        const set = Object.entries(JSON.parse(body)).map(([key, value]) => `${name(key)} = ${sql.value(encode(key, value))}`).join(', ');
        const saved = await database.as(user, `update public.${name(table)} set ${set}${where()}${returning}`, sql.params, role);
        return returning ? finish(saved) : reply(204);
      }
      const removed = await database.as(user, `delete from public.${name(table)}${where()}${returning}`, sql.params, role);
      return returning ? finish(removed) : reply(204);
    } catch (error) {
      return reply(error.code === '42501' ? 403 : 400, { code: error.code ?? 'TEST', message: error.message, details: null, hint: null });
    }
  };
}

/** A fetch for supabase-js. `token` is the account id itself, or "service". */
export function createFetch(database, rest = createRest(database)) {
  return async (input, init = {}) => {
    const request = new Request(input, init), url = new URL(request.url), headers = Object.fromEntries(request.headers);
    const token = (headers.authorization ?? '').replace('Bearer ', ''), service = token === 'service';
    const user = service || token === 'anon' ? null : token || null;
    const lookup = url.pathname.match(/\/auth\/v1\/admin\/users\/(.+)$/);
    if (lookup) {
      const [found] = await database.admin('select id, email from auth.users where id = $1', [lookup[1]]);
      return Response.json(found ? { ...found, user_metadata: {}, app_metadata: {} } : { msg: 'User not found' }, { status: found ? 200 : 404 });
    }
    const result = await rest({ method: request.method, url: request.url, headers, body: await request.text() || null, user, role: service ? 'service_role' : undefined });
    return new Response(result.status === 204 || request.method === 'HEAD' ? null : result.body, { status: result.status, headers: result.headers });
  };
}
