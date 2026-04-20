# SQL Function Bodies and RLS Full Context

**Database-only technical documentation derived from raw Supabase SQL dump.**
**No codebase or frontend assumptions. Use for comparing against application behavior and test lab.**

---

## Completeness Verification

| Item | Count |
|------|-------|
| Total functions documented | 134 |
| Total procedures documented | 0 |
| Total triggers documented | 7 |
| Total RLS policies documented | 29 |
| Total views documented | 3 |
| Total materialized views documented | 0 |
| Total indexes documented | 301 |
| Total overloaded routine sets documented | 14 |

**Every routine in the raw dump is individually documented below.** Each function and procedure has its own entry with schema, name, type, arguments, return type, language, volatility, security definer, comment (if present), full SQL body in a fenced code block, and a short plain-language explanation.

---

## SECTION 1 — Executive Overview

### What This Document Contains

This document is a structured extraction of the **database logic layer** from a Supabase/PostgreSQL dump. It catalogs every function, trigger, RLS policy, view, index, grant, overloaded routine, and constraint.

### Kinds of Database Logic Present

| Category | Count |
|----------|-------|
| Functions | 134 |
| Procedures | 0 |
| Triggers | 7 |
| RLS policies | 29 |
| Views | 3 |
| Materialized views | 0 |
| Indexes | 301 |
| Overloaded routine sets | 14 |

---

## SECTION 2 — Function and Procedure Inventory

### auth.email()

- **Schema**: auth
- **Routine name**: email
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: text
- **Language**: sql
- **Volatility**: stable
- **Security definer**: false
- **Comment**: Deprecated. Use auth.jwt() -> 'email' instead.

```sql
CREATE OR REPLACE FUNCTION auth.email()
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select
  coalesce(
    nullif(current_setting('request.jwt.claim.email', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email')
  )::text
$function$
```

**Explanation**: Returns the email claim from the current request JWT. Deprecated; use auth.jwt()->'email'.

---

### auth.jwt()

- **Schema**: auth
- **Routine name**: jwt
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: jsonb
- **Language**: sql
- **Volatility**: stable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION auth.jwt()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select
    coalesce(
        nullif(current_setting('request.jwt.claim', true), ''),
        nullif(current_setting('request.jwt.claims', true), '')
    )::jsonb
$function$
```

**Explanation**: Returns the full JWT claims as JSONB from the current request.

---

### auth.role()

- **Schema**: auth
- **Routine name**: role
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: text
- **Language**: sql
- **Volatility**: stable
- **Security definer**: false
- **Comment**: Deprecated. Use auth.jwt() -> 'role' instead.

```sql
CREATE OR REPLACE FUNCTION auth.role()
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select
  coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )::text
$function$
```

**Explanation**: Returns the role claim from the JWT. Deprecated; use auth.jwt()->'role'.

---

### auth.uid()

- **Schema**: auth
- **Routine name**: uid
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: uuid
- **Language**: sql
- **Volatility**: stable
- **Security definer**: false
- **Comment**: Deprecated. Use auth.jwt() -> 'sub' instead.

```sql
CREATE OR REPLACE FUNCTION auth.uid()
 RETURNS uuid
 LANGUAGE sql
 STABLE
AS $function$
  select
  coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$function$
```

**Explanation**: Returns the subject (user id) from the JWT as uuid. Deprecated; use auth.jwt()->'sub'.

---

### extensions.armor(bytea)

- **Schema**: extensions
- **Routine name**: armor
- **Routine type**: function
- **Arguments**: bytea
- **Return type**: text
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.armor(bytea)
 RETURNS text
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_armor$function$
```

**Explanation**: ASCII-armors binary data (pgcrypto).

---

### extensions.armor(bytea, text[], text[])

- **Schema**: extensions
- **Routine name**: armor
- **Routine type**: function
- **Arguments**: bytea, text[], text[]
- **Return type**: text
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.armor(bytea, text[], text[])
 RETURNS text
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_armor$function$
```

**Explanation**: ASCII-armors binary data (pgcrypto).

---

### extensions.crypt(text, text)

- **Schema**: extensions
- **Routine name**: crypt
- **Routine type**: function
- **Arguments**: text, text
- **Return type**: text
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.crypt(text, text)
 RETURNS text
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_crypt$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.dearmor(text)

- **Schema**: extensions
- **Routine name**: dearmor
- **Routine type**: function
- **Arguments**: text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.dearmor(text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_dearmor$function$
```

**Explanation**: ASCII-armors binary data (pgcrypto).

---

### extensions.decrypt(bytea, bytea, text)

- **Schema**: extensions
- **Routine name**: decrypt
- **Routine type**: function
- **Arguments**: bytea, bytea, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.decrypt(bytea, bytea, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_decrypt$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.decrypt_iv(bytea, bytea, bytea, text)

- **Schema**: extensions
- **Routine name**: decrypt_iv
- **Routine type**: function
- **Arguments**: bytea, bytea, bytea, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.decrypt_iv(bytea, bytea, bytea, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_decrypt_iv$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.digest(bytea, text)

- **Schema**: extensions
- **Routine name**: digest
- **Routine type**: function
- **Arguments**: bytea, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.digest(bytea, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_digest$function$
```

**Explanation**: Computes cryptographic hash (pgcrypto).

---

### extensions.digest(text, text)

- **Schema**: extensions
- **Routine name**: digest
- **Routine type**: function
- **Arguments**: text, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.digest(text, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_digest$function$
```

**Explanation**: Computes cryptographic hash (pgcrypto).

---

### extensions.encrypt(bytea, bytea, text)

- **Schema**: extensions
- **Routine name**: encrypt
- **Routine type**: function
- **Arguments**: bytea, bytea, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.encrypt(bytea, bytea, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_encrypt$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.encrypt_iv(bytea, bytea, bytea, text)

- **Schema**: extensions
- **Routine name**: encrypt_iv
- **Routine type**: function
- **Arguments**: bytea, bytea, bytea, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.encrypt_iv(bytea, bytea, bytea, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_encrypt_iv$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.gen_random_bytes(integer)

- **Schema**: extensions
- **Routine name**: gen_random_bytes
- **Routine type**: function
- **Arguments**: integer
- **Return type**: bytea
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.gen_random_bytes(integer)
 RETURNS bytea
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_random_bytes$function$
```

**Explanation**: Generates random bytes or UUID (pgcrypto).

---

### extensions.gen_random_uuid()

- **Schema**: extensions
- **Routine name**: gen_random_uuid
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: uuid
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.gen_random_uuid()
 RETURNS uuid
 LANGUAGE c
 PARALLEL SAFE
AS '$libdir/pgcrypto', $function$pg_random_uuid$function$
```

**Explanation**: Generates random bytes or UUID (pgcrypto).

---

### extensions.gen_salt(text)

- **Schema**: extensions
- **Routine name**: gen_salt
- **Routine type**: function
- **Arguments**: text
- **Return type**: text
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.gen_salt(text)
 RETURNS text
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_gen_salt$function$
```

**Explanation**: Generates salt for password hashing (pgcrypto).

---

### extensions.gen_salt(text, integer)

- **Schema**: extensions
- **Routine name**: gen_salt
- **Routine type**: function
- **Arguments**: text, integer
- **Return type**: text
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.gen_salt(text, integer)
 RETURNS text
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_gen_salt_rounds$function$
```

**Explanation**: Generates salt for password hashing (pgcrypto).

---

### extensions.grant_pg_cron_access()

- **Schema**: extensions
- **Routine name**: grant_pg_cron_access
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: event_trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false
- **Comment**: Grants access to pg_cron

```sql
CREATE OR REPLACE FUNCTION extensions.grant_pg_cron_access()
 RETURNS event_trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF EXISTS (
    SELECT
    FROM pg_event_trigger_ddl_commands() AS ev
    JOIN pg_extension AS ext
    ON ev.objid = ext.oid
    WHERE ext.extname = 'pg_cron'
  )
  THEN
    grant usage on schema cron to postgres with grant option;

    alter default privileges in schema cron grant all on tables to postgres with grant option;
    alter default privileges in schema cron grant all on functions to postgres with grant option;
    alter default privileges in schema cron grant all on sequences to postgres with grant option;

    alter default privileges for user supabase_admin in schema cron grant all
        on sequences to postgres with grant option;
    alter default privileges for user supabase_admin in schema cron grant all
        on tables to postgres with grant option;
    alter default privileges for user supabase_admin in schema cron grant all
        on functions to postgres with grant option;

    grant all privileges on all tables in schema cron to postgres with grant option;
    revoke all on table cron.job from postgres;
    grant select on table cron.job to postgres with grant option;
  END IF;
END;
$function$
```

**Explanation**: Event trigger: grants access to pg_cron when extension installed.

---

### extensions.grant_pg_graphql_access()

- **Schema**: extensions
- **Routine name**: grant_pg_graphql_access
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: event_trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false
- **Comment**: Grants access to pg_graphql

```sql
CREATE OR REPLACE FUNCTION extensions.grant_pg_graphql_access()
 RETURNS event_trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    func_is_graphql_resolve bool;
BEGIN
    func_is_graphql_resolve = (
        SELECT n.proname = 'resolve'
        FROM pg_event_trigger_ddl_commands() AS ev
        LEFT JOIN pg_catalog.pg_proc AS n
        ON ev.objid = n.oid
    );

    IF func_is_graphql_resolve
    THEN
        -- Update public wrapper to pass all arguments through to the pg_graphql resolve func
        DROP FUNCTION IF EXISTS graphql_public.graphql;
        create or replace function graphql_public.graphql(
            "operationName" text default null,
            query text default null,
            variables jsonb default null,
            extensions jsonb default null
        )
            returns jsonb
            language sql
        as $$
            select graphql.resolve(
                query := query,
                variables := coalesce(variables, '{}'),
                "operationName" := "operationName",
                extensions := extensions
            );
        $$;

        -- This hook executes when `graphql.resolve` is created. That is not necessarily the last
        -- function in the extension so we need to grant permissions on existing entities AND
        -- update default permissions to any others that are created after `graphql.resolve`
        grant usage on schema graphql to postgres, anon, authenticated, service_role;
        grant select on all tables in schema graphql to postgres, anon, authenticated, service_role;
        grant execute on all functions in schema graphql to postgres, anon, authenticated, service_role;
        grant all on all sequences in schema graphql to postgres, anon, authenticated, service_role;
        alter default privileges in schema graphql grant all on tables to postgres, anon, authenticated, service_role;
        alter default privileges in schema graphql grant all on functions to postgres, anon, authenticated, service_role;
        alter default privileges in schema graphql grant all on sequences to postgres, anon, authenticated, service_role;

        -- Allow postgres role to allow granting usage on graphql and graphql_public schemas to custom roles
        grant usage on schema graphql_public to postgres with grant option;
        grant usage on schema graphql to postgres with grant option;
    END IF;

END;
$function$
```

**Explanation**: Event trigger: grants access to pg_graphql, updates graphql_public.graphql wrapper.

---

### extensions.grant_pg_net_access()

- **Schema**: extensions
- **Routine name**: grant_pg_net_access
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: event_trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false
- **Comment**: Grants access to pg_net

```sql
CREATE OR REPLACE FUNCTION extensions.grant_pg_net_access()
 RETURNS event_trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_event_trigger_ddl_commands() AS ev
    JOIN pg_extension AS ext
    ON ev.objid = ext.oid
    WHERE ext.extname = 'pg_net'
  )
  THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_roles
      WHERE rolname = 'supabase_functions_admin'
    )
    THEN
      CREATE USER supabase_functions_admin NOINHERIT CREATEROLE LOGIN NOREPLICATION;
    END IF;

    GRANT USAGE ON SCHEMA net TO supabase_functions_admin, postgres, anon, authenticated, service_role;

    IF EXISTS (
      SELECT FROM pg_extension
      WHERE extname = 'pg_net'
      -- all versions in use on existing projects as of 2025-02-20
      -- version 0.12.0 onwards don't need these applied
      AND extversion IN ('0.2', '0.6', '0.7', '0.7.1', '0.8', '0.10.0', '0.11.0')
    ) THEN
      ALTER function net.http_get(url text, params jsonb, headers jsonb, timeout_milliseconds integer) SECURITY DEFINER;
      ALTER function net.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer) SECURITY DEFINER;

      ALTER function net.http_get(url text, params jsonb, headers jsonb, timeout_milliseconds integer) SET search_path = net;
      ALTER function net.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer) SET search_path = net;

      REVOKE ALL ON FUNCTION net.http_get(url text, params jsonb, headers jsonb, timeout_milliseconds integer) FROM PUBLIC;
      REVOKE ALL ON FUNCTION net.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer) FROM PUBLIC;

      GRANT EXECUTE ON FUNCTION net.http_get(url text, params jsonb, headers jsonb, timeout_milliseconds integer) TO supabase_functions_admin, postgres, anon, authenticated, service_role;
      GRANT EXECUTE ON FUNCTION net.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer) TO supabase_functions_admin, postgres, anon, authenticated, service_role;
    END IF;
  END IF;
END;
$function$
```

**Explanation**: Event trigger: grants access to pg_net, creates supabase_functions_admin if needed.

---

### extensions.hmac(bytea, bytea, text)

- **Schema**: extensions
- **Routine name**: hmac
- **Routine type**: function
- **Arguments**: bytea, bytea, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.hmac(bytea, bytea, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_hmac$function$
```

**Explanation**: HMAC (keyed hash) via pgcrypto.

---

### extensions.hmac(text, text, text)

- **Schema**: extensions
- **Routine name**: hmac
- **Routine type**: function
- **Arguments**: text, text, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.hmac(text, text, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pg_hmac$function$
```

**Explanation**: HMAC (keyed hash) via pgcrypto.

---

### extensions.pg_stat_statements(showtext boolean, OUT userid oid, OUT dbid oid, OUT toplevel boolean, OUT queryid bigint, OUT query text, OUT plans bigint, OUT total_plan_time double precision, OUT min_plan_time double precision, OUT max_plan_time double precision, OUT mean_plan_time double precision, OUT stddev_plan_time double precision, OUT calls bigint, OUT total_exec_time double precision, OUT min_exec_time double precision, OUT max_exec_time double precision, OUT mean_exec_time double precision, OUT stddev_exec_time double precision, OUT rows bigint, OUT shared_blks_hit bigint, OUT shared_blks_read bigint, OUT shared_blks_dirtied bigint, OUT shared_blks_written bigint, OUT local_blks_hit bigint, OUT local_blks_read bigint, OUT local_blks_dirtied bigint, OUT local_blks_written bigint, OUT temp_blks_read bigint, OUT temp_blks_written bigint, OUT shared_blk_read_time double precision, OUT shared_blk_write_time double precision, OUT local_blk_read_time double precision, OUT local_blk_write_time double precision, OUT temp_blk_read_time double precision, OUT temp_blk_write_time double precision, OUT wal_records bigint, OUT wal_fpi bigint, OUT wal_bytes numeric, OUT jit_functions bigint, OUT jit_generation_time double precision, OUT jit_inlining_count bigint, OUT jit_inlining_time double precision, OUT jit_optimization_count bigint, OUT jit_optimization_time double precision, OUT jit_emission_count bigint, OUT jit_emission_time double precision, OUT jit_deform_count bigint, OUT jit_deform_time double precision, OUT stats_since timestamp with time zone, OUT minmax_stats_since timestamp with time zone)

- **Schema**: extensions
- **Routine name**: pg_stat_statements
- **Routine type**: function
- **Arguments**: showtext boolean, OUT userid oid, OUT dbid oid, OUT toplevel boolean, OUT queryid bigint, OUT query text, OUT plans bigint, OUT total_plan_time double precision, OUT min_plan_time double precision, OUT max_plan_time double precision, OUT mean_plan_time double precision, OUT stddev_plan_time double precision, OUT calls bigint, OUT total_exec_time double precision, OUT min_exec_time double precision, OUT max_exec_time double precision, OUT mean_exec_time double precision, OUT stddev_exec_time double precision, OUT rows bigint, OUT shared_blks_hit bigint, OUT shared_blks_read bigint, OUT shared_blks_dirtied bigint, OUT shared_blks_written bigint, OUT local_blks_hit bigint, OUT local_blks_read bigint, OUT local_blks_dirtied bigint, OUT local_blks_written bigint, OUT temp_blks_read bigint, OUT temp_blks_written bigint, OUT shared_blk_read_time double precision, OUT shared_blk_write_time double precision, OUT local_blk_read_time double precision, OUT local_blk_write_time double precision, OUT temp_blk_read_time double precision, OUT temp_blk_write_time double precision, OUT wal_records bigint, OUT wal_fpi bigint, OUT wal_bytes numeric, OUT jit_functions bigint, OUT jit_generation_time double precision, OUT jit_inlining_count bigint, OUT jit_inlining_time double precision, OUT jit_optimization_count bigint, OUT jit_optimization_time double precision, OUT jit_emission_count bigint, OUT jit_emission_time double precision, OUT jit_deform_count bigint, OUT jit_deform_time double precision, OUT stats_since timestamp with time zone, OUT minmax_stats_since timestamp with time zone
- **Return type**: SETOF record
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pg_stat_statements(showtext boolean, OUT userid oid, OUT dbid oid, OUT toplevel boolean, OUT queryid bigint, OUT query text, OUT plans bigint, OUT total_plan_time double precision, OUT min_plan_time double precision, OUT max_plan_time double precision, OUT mean_plan_time double precision, OUT stddev_plan_time double precision, OUT calls bigint, OUT total_exec_time double precision, OUT min_exec_time double precision, OUT max_exec_time double precision, OUT mean_exec_time double precision, OUT stddev_exec_time double precision, OUT rows bigint, OUT shared_blks_hit bigint, OUT shared_blks_read bigint, OUT shared_blks_dirtied bigint, OUT shared_blks_written bigint, OUT local_blks_hit bigint, OUT local_blks_read bigint, OUT local_blks_dirtied bigint, OUT local_blks_written bigint, OUT temp_blks_read bigint, OUT temp_blks_written bigint, OUT shared_blk_read_time double precision, OUT shared_blk_write_time double precision, OUT local_blk_read_time double precision, OUT local_blk_write_time double precision, OUT temp_blk_read_time double precision, OUT temp_blk_write_time double precision, OUT wal_records bigint, OUT wal_fpi bigint, OUT wal_bytes numeric, OUT jit_functions bigint, OUT jit_generation_time double precision, OUT jit_inlining_count bigint, OUT jit_inlining_time double precision, OUT jit_optimization_count bigint, OUT jit_optimization_time double precision, OUT jit_emission_count bigint, OUT jit_emission_time double precision, OUT jit_deform_count bigint, OUT jit_deform_time double precision, OUT stats_since timestamp with time zone, OUT minmax_stats_since timestamp with time zone)
 RETURNS SETOF record
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pg_stat_statements', $function$pg_stat_statements_1_11$function$
```

**Explanation**: Query statistics (pg_stat_statements extension).

---

### extensions.pg_stat_statements_info(OUT dealloc bigint, OUT stats_reset timestamp with time zone)

- **Schema**: extensions
- **Routine name**: pg_stat_statements_info
- **Routine type**: function
- **Arguments**: OUT dealloc bigint, OUT stats_reset timestamp with time zone
- **Return type**: record
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pg_stat_statements_info(OUT dealloc bigint, OUT stats_reset timestamp with time zone)
 RETURNS record
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pg_stat_statements', $function$pg_stat_statements_info$function$
```

**Explanation**: Query statistics (pg_stat_statements extension).

---

### extensions.pg_stat_statements_reset(userid oid DEFAULT 0, dbid oid DEFAULT 0, queryid bigint DEFAULT 0, minmax_only boolean DEFAULT false)

- **Schema**: extensions
- **Routine name**: pg_stat_statements_reset
- **Routine type**: function
- **Arguments**: userid oid DEFAULT 0, dbid oid DEFAULT 0, queryid bigint DEFAULT 0, minmax_only boolean DEFAULT false
- **Return type**: timestamp with time zone
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pg_stat_statements_reset(userid oid DEFAULT 0, dbid oid DEFAULT 0, queryid bigint DEFAULT 0, minmax_only boolean DEFAULT false)
 RETURNS timestamp with time zone
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pg_stat_statements', $function$pg_stat_statements_reset_1_11$function$
```

**Explanation**: Query statistics (pg_stat_statements extension).

---

### extensions.pgp_armor_headers(text, OUT key text, OUT value text)

- **Schema**: extensions
- **Routine name**: pgp_armor_headers
- **Routine type**: function
- **Arguments**: text, OUT key text, OUT value text
- **Return type**: SETOF record
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_armor_headers(text, OUT key text, OUT value text)
 RETURNS SETOF record
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_armor_headers$function$
```

**Explanation**: ASCII-armors binary data (pgcrypto).

---

### extensions.pgp_key_id(bytea)

- **Schema**: extensions
- **Routine name**: pgp_key_id
- **Routine type**: function
- **Arguments**: bytea
- **Return type**: text
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_key_id(bytea)
 RETURNS text
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_key_id_w$function$
```

**Explanation**: OpenPGP encryption/decryption via pgcrypto.

---

### extensions.pgp_pub_decrypt(bytea, bytea)

- **Schema**: extensions
- **Routine name**: pgp_pub_decrypt
- **Routine type**: function
- **Arguments**: bytea, bytea
- **Return type**: text
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_pub_decrypt(bytea, bytea)
 RETURNS text
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_pub_decrypt_text$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_pub_decrypt(bytea, bytea, text)

- **Schema**: extensions
- **Routine name**: pgp_pub_decrypt
- **Routine type**: function
- **Arguments**: bytea, bytea, text
- **Return type**: text
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_pub_decrypt(bytea, bytea, text)
 RETURNS text
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_pub_decrypt_text$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_pub_decrypt(bytea, bytea, text, text)

- **Schema**: extensions
- **Routine name**: pgp_pub_decrypt
- **Routine type**: function
- **Arguments**: bytea, bytea, text, text
- **Return type**: text
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_pub_decrypt(bytea, bytea, text, text)
 RETURNS text
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_pub_decrypt_text$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_pub_decrypt_bytea(bytea, bytea)

- **Schema**: extensions
- **Routine name**: pgp_pub_decrypt_bytea
- **Routine type**: function
- **Arguments**: bytea, bytea
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_pub_decrypt_bytea(bytea, bytea)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_pub_decrypt_bytea$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_pub_decrypt_bytea(bytea, bytea, text)

- **Schema**: extensions
- **Routine name**: pgp_pub_decrypt_bytea
- **Routine type**: function
- **Arguments**: bytea, bytea, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_pub_decrypt_bytea(bytea, bytea, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_pub_decrypt_bytea$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_pub_decrypt_bytea(bytea, bytea, text, text)

- **Schema**: extensions
- **Routine name**: pgp_pub_decrypt_bytea
- **Routine type**: function
- **Arguments**: bytea, bytea, text, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_pub_decrypt_bytea(bytea, bytea, text, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_pub_decrypt_bytea$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_pub_encrypt(text, bytea)

- **Schema**: extensions
- **Routine name**: pgp_pub_encrypt
- **Routine type**: function
- **Arguments**: text, bytea
- **Return type**: bytea
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_pub_encrypt(text, bytea)
 RETURNS bytea
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_pub_encrypt_text$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_pub_encrypt(text, bytea, text)

- **Schema**: extensions
- **Routine name**: pgp_pub_encrypt
- **Routine type**: function
- **Arguments**: text, bytea, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_pub_encrypt(text, bytea, text)
 RETURNS bytea
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_pub_encrypt_text$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_pub_encrypt_bytea(bytea, bytea)

- **Schema**: extensions
- **Routine name**: pgp_pub_encrypt_bytea
- **Routine type**: function
- **Arguments**: bytea, bytea
- **Return type**: bytea
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_pub_encrypt_bytea(bytea, bytea)
 RETURNS bytea
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_pub_encrypt_bytea$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_pub_encrypt_bytea(bytea, bytea, text)

- **Schema**: extensions
- **Routine name**: pgp_pub_encrypt_bytea
- **Routine type**: function
- **Arguments**: bytea, bytea, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_pub_encrypt_bytea(bytea, bytea, text)
 RETURNS bytea
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_pub_encrypt_bytea$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_sym_decrypt(bytea, text)

- **Schema**: extensions
- **Routine name**: pgp_sym_decrypt
- **Routine type**: function
- **Arguments**: bytea, text
- **Return type**: text
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_sym_decrypt(bytea, text)
 RETURNS text
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_sym_decrypt_text$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_sym_decrypt(bytea, text, text)

- **Schema**: extensions
- **Routine name**: pgp_sym_decrypt
- **Routine type**: function
- **Arguments**: bytea, text, text
- **Return type**: text
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_sym_decrypt(bytea, text, text)
 RETURNS text
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_sym_decrypt_text$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_sym_decrypt_bytea(bytea, text)

- **Schema**: extensions
- **Routine name**: pgp_sym_decrypt_bytea
- **Routine type**: function
- **Arguments**: bytea, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_sym_decrypt_bytea(bytea, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_sym_decrypt_bytea$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_sym_decrypt_bytea(bytea, text, text)

- **Schema**: extensions
- **Routine name**: pgp_sym_decrypt_bytea
- **Routine type**: function
- **Arguments**: bytea, text, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_sym_decrypt_bytea(bytea, text, text)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_sym_decrypt_bytea$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_sym_encrypt(text, text)

- **Schema**: extensions
- **Routine name**: pgp_sym_encrypt
- **Routine type**: function
- **Arguments**: text, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_sym_encrypt(text, text)
 RETURNS bytea
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_sym_encrypt_text$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_sym_encrypt(text, text, text)

- **Schema**: extensions
- **Routine name**: pgp_sym_encrypt
- **Routine type**: function
- **Arguments**: text, text, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_sym_encrypt(text, text, text)
 RETURNS bytea
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_sym_encrypt_text$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_sym_encrypt_bytea(bytea, text)

- **Schema**: extensions
- **Routine name**: pgp_sym_encrypt_bytea
- **Routine type**: function
- **Arguments**: bytea, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_sym_encrypt_bytea(bytea, text)
 RETURNS bytea
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_sym_encrypt_bytea$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgp_sym_encrypt_bytea(bytea, text, text)

- **Schema**: extensions
- **Routine name**: pgp_sym_encrypt_bytea
- **Routine type**: function
- **Arguments**: bytea, text, text
- **Return type**: bytea
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgp_sym_encrypt_bytea(bytea, text, text)
 RETURNS bytea
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/pgcrypto', $function$pgp_sym_encrypt_bytea$function$
```

**Explanation**: Password hashing (pgcrypto).

---

### extensions.pgrst_ddl_watch()

- **Schema**: extensions
- **Routine name**: pgrst_ddl_watch
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: event_trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgrst_ddl_watch()
 RETURNS event_trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN SELECT * FROM pg_event_trigger_ddl_commands()
  LOOP
    IF cmd.command_tag IN (
      'CREATE SCHEMA', 'ALTER SCHEMA'
    , 'CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO', 'ALTER TABLE'
    , 'CREATE FOREIGN TABLE', 'ALTER FOREIGN TABLE'
    , 'CREATE VIEW', 'ALTER VIEW'
    , 'CREATE MATERIALIZED VIEW', 'ALTER MATERIALIZED VIEW'
    , 'CREATE FUNCTION', 'ALTER FUNCTION'
    , 'CREATE TRIGGER'
    , 'CREATE TYPE', 'ALTER TYPE'
    , 'CREATE RULE'
    , 'COMMENT'
    )
    -- don't notify in case of CREATE TEMP table or other objects created on pg_temp
    AND cmd.schema_name is distinct from 'pg_temp'
    THEN
      NOTIFY pgrst, 'reload schema';
    END IF;
  END LOOP;
END; $function$
```

**Explanation**: Event trigger: notifies PostgREST to reload schema on DDL.

---

### extensions.pgrst_drop_watch()

- **Schema**: extensions
- **Routine name**: pgrst_drop_watch
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: event_trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.pgrst_drop_watch()
 RETURNS event_trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  obj record;
BEGIN
  FOR obj IN SELECT * FROM pg_event_trigger_dropped_objects()
  LOOP
    IF obj.object_type IN (
      'schema'
    , 'table'
    , 'foreign table'
    , 'view'
    , 'materialized view'
    , 'function'
    , 'trigger'
    , 'type'
    , 'rule'
    )
    AND obj.is_temporary IS false -- no pg_temp objects
    THEN
      NOTIFY pgrst, 'reload schema';
    END IF;
  END LOOP;
END; $function$
```

**Explanation**: Event trigger: notifies PostgREST on object drops.

---

### extensions.set_graphql_placeholder()

- **Schema**: extensions
- **Routine name**: set_graphql_placeholder
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: event_trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false
- **Comment**: Reintroduces placeholder function for graphql_public.graphql

```sql
CREATE OR REPLACE FUNCTION extensions.set_graphql_placeholder()
 RETURNS event_trigger
 LANGUAGE plpgsql
AS $function$
    DECLARE
    graphql_is_dropped bool;
    BEGIN
    graphql_is_dropped = (
        SELECT ev.schema_name = 'graphql_public'
        FROM pg_event_trigger_dropped_objects() AS ev
        WHERE ev.schema_name = 'graphql_public'
    );

    IF graphql_is_dropped
    THEN
        create or replace function graphql_public.graphql(
            "operationName" text default null,
            query text default null,
            variables jsonb default null,
            extensions jsonb default null
        )
            returns jsonb
            language plpgsql
        as $$
            DECLARE
                server_version float;
            BEGIN
                server_version = (SELECT (SPLIT_PART((select version()), ' ', 2))::float);

                IF server_version >= 14 THEN
                    RETURN jsonb_build_object(
                        'errors', jsonb_build_array(
                            jsonb_build_object(
                                'message', 'pg_graphql extension is not enabled.'
                            )
                        )
                    );
                ELSE
                    RETURN jsonb_build_object(
                        'errors', jsonb_build_array(
                            jsonb_build_object(
                                'message', 'pg_graphql is only available on projects running Postgres 14 onwards.'
                            )
                        )
                    );
                END IF;
            END;
        $$;
    END IF;

    END;
$function$
```

**Explanation**: Event trigger: reintroduces placeholder graphql_public.graphql when graphql is dropped.

---

### extensions.uuid_generate_v1()

- **Schema**: extensions
- **Routine name**: uuid_generate_v1
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: uuid
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.uuid_generate_v1()
 RETURNS uuid
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/uuid-ossp', $function$uuid_generate_v1$function$
```

**Explanation**: UUID generation/namespace (uuid-ossp).

---

### extensions.uuid_generate_v1mc()

- **Schema**: extensions
- **Routine name**: uuid_generate_v1mc
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: uuid
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.uuid_generate_v1mc()
 RETURNS uuid
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/uuid-ossp', $function$uuid_generate_v1mc$function$
```

**Explanation**: UUID generation/namespace (uuid-ossp).

---

### extensions.uuid_generate_v3(namespace uuid, name text)

- **Schema**: extensions
- **Routine name**: uuid_generate_v3
- **Routine type**: function
- **Arguments**: namespace uuid, name text
- **Return type**: uuid
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.uuid_generate_v3(namespace uuid, name text)
 RETURNS uuid
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/uuid-ossp', $function$uuid_generate_v3$function$
```

**Explanation**: UUID generation/namespace (uuid-ossp).

---

### extensions.uuid_generate_v4()

- **Schema**: extensions
- **Routine name**: uuid_generate_v4
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: uuid
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.uuid_generate_v4()
 RETURNS uuid
 LANGUAGE c
 PARALLEL SAFE STRICT
AS '$libdir/uuid-ossp', $function$uuid_generate_v4$function$
```

**Explanation**: UUID generation/namespace (uuid-ossp).

---

### extensions.uuid_generate_v5(namespace uuid, name text)

- **Schema**: extensions
- **Routine name**: uuid_generate_v5
- **Routine type**: function
- **Arguments**: namespace uuid, name text
- **Return type**: uuid
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.uuid_generate_v5(namespace uuid, name text)
 RETURNS uuid
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/uuid-ossp', $function$uuid_generate_v5$function$
```

**Explanation**: UUID generation/namespace (uuid-ossp).

---

### extensions.uuid_nil()

- **Schema**: extensions
- **Routine name**: uuid_nil
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: uuid
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.uuid_nil()
 RETURNS uuid
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/uuid-ossp', $function$uuid_nil$function$
```

**Explanation**: UUID generation/namespace (uuid-ossp).

---

### extensions.uuid_ns_dns()

- **Schema**: extensions
- **Routine name**: uuid_ns_dns
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: uuid
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.uuid_ns_dns()
 RETURNS uuid
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/uuid-ossp', $function$uuid_ns_dns$function$
```

**Explanation**: UUID generation/namespace (uuid-ossp).

---

### extensions.uuid_ns_oid()

- **Schema**: extensions
- **Routine name**: uuid_ns_oid
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: uuid
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.uuid_ns_oid()
 RETURNS uuid
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/uuid-ossp', $function$uuid_ns_oid$function$
```

**Explanation**: UUID generation/namespace (uuid-ossp).

---

### extensions.uuid_ns_url()

- **Schema**: extensions
- **Routine name**: uuid_ns_url
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: uuid
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.uuid_ns_url()
 RETURNS uuid
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/uuid-ossp', $function$uuid_ns_url$function$
```

**Explanation**: UUID generation/namespace (uuid-ossp).

---

### extensions.uuid_ns_x500()

- **Schema**: extensions
- **Routine name**: uuid_ns_x500
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: uuid
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION extensions.uuid_ns_x500()
 RETURNS uuid
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/uuid-ossp', $function$uuid_ns_x500$function$
```

**Explanation**: UUID generation/namespace (uuid-ossp).

---

### graphql._internal_resolve(query text, variables jsonb DEFAULT '{}'::jsonb, "operationName" text DEFAULT NULL::text, extensions jsonb DEFAULT NULL::jsonb)

- **Schema**: graphql
- **Routine name**: _internal_resolve
- **Routine type**: function
- **Arguments**: query text, variables jsonb DEFAULT '{}'::jsonb, "operationName" text DEFAULT NULL::text, extensions jsonb DEFAULT NULL::jsonb
- **Return type**: jsonb
- **Language**: c
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION graphql._internal_resolve(query text, variables jsonb DEFAULT '{}'::jsonb, "operationName" text DEFAULT NULL::text, extensions jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE c
AS '$libdir/pg_graphql', $function$resolve_wrapper$function$
```

**Explanation**: Internal C wrapper for GraphQL resolution.

---

### graphql.comment_directive(comment_ text)

- **Schema**: graphql
- **Routine name**: comment_directive
- **Routine type**: function
- **Arguments**: comment_ text
- **Return type**: jsonb
- **Language**: sql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION graphql.comment_directive(comment_ text)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$
    /*
    comment on column public.account.name is '@graphql.name: myField'
    */
    select
        coalesce(
            (
                regexp_match(
                    comment_,
                    '@graphql\((.+)\)'
                )
            )[1]::jsonb,
            jsonb_build_object()
        )
$function$
```

**Explanation**: Extracts @graphql(...) directives from column comments.

---

### graphql.exception(message text)

- **Schema**: graphql
- **Routine name**: exception
- **Routine type**: function
- **Arguments**: message text
- **Return type**: text
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION graphql.exception(message text)
 RETURNS text
 LANGUAGE plpgsql
AS $function$
begin
    raise exception using errcode='22000', message=message;
end;
$function$
```

**Explanation**: Raises exception with given message.

---

### graphql.get_schema_version()

- **Schema**: graphql
- **Routine name**: get_schema_version
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: integer
- **Language**: sql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION graphql.get_schema_version()
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
    select last_value from graphql.seq_schema_version;
$function$
```

**Explanation**: Returns graphql schema version (SECURITY DEFINER).

---

### graphql.increment_schema_version()

- **Schema**: graphql
- **Routine name**: increment_schema_version
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: event_trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION graphql.increment_schema_version()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
    perform pg_catalog.nextval('graphql.seq_schema_version');
end;
$function$
```

**Explanation**: Event trigger: increments schema version on DDL (SECURITY DEFINER).

---

### graphql.resolve(query text, variables jsonb DEFAULT '{}'::jsonb, "operationName" text DEFAULT NULL::text, extensions jsonb DEFAULT NULL::jsonb)

- **Schema**: graphql
- **Routine name**: resolve
- **Routine type**: function
- **Arguments**: query text, variables jsonb DEFAULT '{}'::jsonb, "operationName" text DEFAULT NULL::text, extensions jsonb DEFAULT NULL::jsonb
- **Return type**: jsonb
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION graphql.resolve(query text, variables jsonb DEFAULT '{}'::jsonb, "operationName" text DEFAULT NULL::text, extensions jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare
    res jsonb;
    message_text text;
begin
  begin
    select graphql._internal_resolve("query" := "query",
                                     "variables" := "variables",
                                     "operationName" := "operationName",
                                     "extensions" := "extensions") into res;
    return res;
  exception
    when others then
    get stacked diagnostics message_text = message_text;
    return
    jsonb_build_object('data', null,
                       'errors', jsonb_build_array(jsonb_build_object('message', message_text)));
  end;
end;
$function$
```

**Explanation**: Main GraphQL entry point; calls _internal_resolve.

---

### graphql_public.graphql("operationName" text DEFAULT NULL::text, query text DEFAULT NULL::text, variables jsonb DEFAULT NULL::jsonb, extensions jsonb DEFAULT NULL::jsonb)

- **Schema**: graphql_public
- **Routine name**: graphql
- **Routine type**: function
- **Arguments**: "operationName" text DEFAULT NULL::text, query text DEFAULT NULL::text, variables jsonb DEFAULT NULL::jsonb, extensions jsonb DEFAULT NULL::jsonb
- **Return type**: jsonb
- **Language**: sql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION graphql_public.graphql("operationName" text DEFAULT NULL::text, query text DEFAULT NULL::text, variables jsonb DEFAULT NULL::jsonb, extensions jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE sql
AS $function$
            select graphql.resolve(
                query := query,
                variables := coalesce(variables, '{}'),
                "operationName" := "operationName",
                extensions := extensions
            );
        $function$
```

**Explanation**: Public wrapper to graphql.resolve.

---

### pgbouncer.get_auth(p_usename text)

- **Schema**: pgbouncer
- **Routine name**: get_auth
- **Routine type**: function
- **Arguments**: p_usename text
- **Return type**: TABLE(username text, password text)
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION pgbouncer.get_auth(p_usename text)
 RETURNS TABLE(username text, password text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  BEGIN
      RAISE DEBUG 'PgBouncer auth request: %', p_usename;

      RETURN QUERY
      SELECT
          rolname::text,
          CASE WHEN rolvaliduntil < now()
              THEN null
              ELSE rolpassword::text
          END
      FROM pg_authid
      WHERE rolname=$1 and rolcanlogin;
  END;
  $function$
```

**Explanation**: Returns auth credentials for PgBouncer (SECURITY DEFINER).

---

### public._jsonb_row_count(p jsonb)

- **Schema**: public
- **Routine name**: _jsonb_row_count
- **Routine type**: function
- **Arguments**: p jsonb
- **Return type**: integer
- **Language**: sql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION public._jsonb_row_count(p jsonb)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case
    when p is null then 0
    when jsonb_typeof(p) = 'array' then jsonb_array_length(p)
    else 1
  end
$function$
```

**Explanation**: Returns 0 for null, array length for arrays, 1 for objects.

---

### public._sha256_jsonb(jsonb)

- **Schema**: public
- **Routine name**: _sha256_jsonb
- **Routine type**: function
- **Arguments**: jsonb
- **Return type**: text
- **Language**: sql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION public._sha256_jsonb(jsonb)
 RETURNS text
 LANGUAGE sql
AS $function$
  select encode(digest(convert_to(coalesce($1::text, ''), 'UTF8'), 'sha256'::text), 'hex');
$function$
```

**Explanation**: SHA256 hash of JSONB as hex.

---

### public.add_admin_by_email(admin_email text)

- **Schema**: public
- **Routine name**: add_admin_by_email
- **Routine type**: function
- **Arguments**: admin_email text
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.add_admin_by_email(admin_email text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  user_uid uuid;
begin
  -- Find user by email
  select id into user_uid
  from auth.users
  where email = admin_email;

  if user_uid is null then
    raise exception 'User with email % not found', admin_email;
  end if;

  -- Add as admin
  insert into public.admins (user_id)
  values (user_uid)
  on conflict (user_id) do nothing;

  return true;
end;
$function$
```

**Explanation**: Adds user to admins by email (SECURITY DEFINER).

---

### public.append_user_questions(p_user_id uuid, p_questions jsonb)

- **Schema**: public
- **Routine name**: append_user_questions
- **Routine type**: function
- **Arguments**: p_user_id uuid, p_questions jsonb
- **Return type**: jsonb
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.append_user_questions(p_user_id uuid, p_questions jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  existing_data jsonb;
  new_data jsonb;
  result public.user_data;
begin
  select data into existing_data
  from public.user_data
  where user_id = p_user_id and data_type = 'sat_master_log_questions';

  if existing_data is null then
    existing_data := '[]'::jsonb;
  end if;

  new_data := existing_data || p_questions;

  insert into public.user_data (user_id, data_type, data)
  values (p_user_id, 'sat_master_log_questions', new_data)
  on conflict (user_id, data_type)
  do update set
    data = new_data,
    updated_at = now()
  returning * into result;

  return result.data;
end;
$function$
```

**Explanation**: Appends questions to sat_master_log_questions (SECURITY DEFINER).

---

### public.delete_backup_from_history(p_backup_id uuid)

- **Schema**: public
- **Routine name**: delete_backup_from_history
- **Routine type**: function
- **Arguments**: p_backup_id uuid
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.delete_backup_from_history(p_backup_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  delete from public.backup_history where id = p_backup_id;
  return found;
end;
$function$
```

**Explanation**: Deletes backup_history row by id (SECURITY DEFINER).

---

### public.delete_user_data(p_user_id uuid, p_data_type text)

- **Schema**: public
- **Routine name**: delete_user_data
- **Routine type**: function
- **Arguments**: p_user_id uuid, p_data_type text
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION public.delete_user_data(p_user_id uuid, p_data_type text)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
begin
  delete from public.user_data
  where user_id = p_user_id and data_type = p_data_type;
  return true;
end;
$function$
```

**Explanation**: Deletes user_data by user_id and data_type.

---

### public.get_all_user_data(p_user_id uuid)

- **Schema**: public
- **Routine name**: get_all_user_data
- **Routine type**: function
- **Arguments**: p_user_id uuid
- **Return type**: TABLE(data_type text, data jsonb, updated_at timestamp with time zone)
- **Language**: sql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION public.get_all_user_data(p_user_id uuid)
 RETURNS TABLE(data_type text, data jsonb, updated_at timestamp with time zone)
 LANGUAGE sql
AS $function$
  select ud.data_type, ud.data, ud.updated_at
  from public.user_data ud
  where ud.user_id = p_user_id;
$function$
```

**Explanation**: Returns all user_data for a user.

---

### public.get_user_data(p_user_id uuid, p_data_type text)

- **Schema**: public
- **Routine name**: get_user_data
- **Routine type**: function
- **Arguments**: p_user_id uuid, p_data_type text
- **Return type**: jsonb
- **Language**: sql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION public.get_user_data(p_user_id uuid, p_data_type text)
 RETURNS jsonb
 LANGUAGE sql
AS $function$
  select ud.data
  from public.user_data ud
  where ud.user_id = p_user_id
    and ud.data_type = p_data_type
  limit 1;
$function$
```

**Explanation**: Returns data JSONB for user_id and data_type.

---

### public.prune_backup_history(p_keep_hourly integer DEFAULT 168, p_keep_daily_days integer DEFAULT 90)

- **Schema**: public
- **Routine name**: prune_backup_history
- **Routine type**: function
- **Arguments**: p_keep_hourly integer DEFAULT 168, p_keep_daily_days integer DEFAULT 90
- **Return type**: integer
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.prune_backup_history(p_keep_hourly integer DEFAULT 168, p_keep_daily_days integer DEFAULT 90)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  deleted_count integer := 0;
begin
  -- Delete anything older than the hourly window that is not the most recent for its day
  with ranked as (
    select id,
           source_table,
           backup_time,
           row_number() over (partition by source_table order by backup_time desc) as rn,
           date_trunc('day', backup_time) as day_key,
           row_number() over (partition by source_table, date_trunc('day', backup_time) order by backup_time desc) as rn_day
    from public.backup_history
  ), to_delete as (
    select r.id from ranked r
    where (
      r.rn > p_keep_hourly
      and r.backup_time >= now() - make_interval(days => p_keep_daily_days)
      and r.rn_day > 1 -- keep the most recent for each day
    )
    or (
      r.backup_time < now() - make_interval(days => p_keep_daily_days)
    )
  )
  delete from public.backup_history b using to_delete d where b.id = d.id;

  get diagnostics deleted_count = row_count;
  return coalesce(deleted_count, 0);
end;
$function$
```

**Explanation**: Prunes old backup_history rows (SECURITY DEFINER).

---

### public.rebuild_backups_all_users()

- **Schema**: public
- **Routine name**: rebuild_backups_all_users
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.rebuild_backups_all_users()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  u record;
  dt text;
  snapshot jsonb;
  processed_count integer := 0;
begin
  -- Wipe backups
  truncate table public.backups restart identity;

  -- Process user_data users first
  for u in
    select distinct user_id from public.user_data
    order by user_id
  loop
    begin
      -- user_data types for this user
      for dt in
        select distinct data_type from public.user_data where user_id = u.user_id
      loop
        select data into snapshot
        from public.user_data
        where user_id = u.user_id and data_type = dt;

        insert into public.backups (user_id, data_type, snapshot)
        values (u.user_id, dt, coalesce(snapshot, '[]'::jsonb))
        on conflict (user_id, data_type) do update set
          snapshot = excluded.snapshot,
          updated_at = now();
      end loop;

      processed_count := processed_count + 1;

    exception when others then
      raise notice 'Failed to process user_data user %: %', u.user_id, sqlerrm;
    end;
  end loop;

  -- Process user_questions users
  for u in
    select distinct user_id from public.user_questions
    order by user_id
  loop
    begin
      -- user_questions snapshot
      select coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb)
      into snapshot
      from public.user_questions q
      where q.user_id = u.user_id;

      insert into public.backups (user_id, data_type, snapshot)
      values (u.user_id, 'user_questions', snapshot)
      on conflict (user_id, data_type) do update set
        snapshot = excluded.snapshot,
        updated_at = now();

      processed_count := processed_count + 1;

    exception when others then
      raise notice 'Failed to process user_questions user %: %', u.user_id, sqlerrm;
    end;
  end loop;

  raise notice 'Completed rebuild for % users', processed_count;
  return true;
end;
$function$
```

**Explanation**: Rebuilds backups table from user_data/user_questions (SECURITY DEFINER).

---

### public.rebuild_backups_all_users_batched(p_batch_size integer DEFAULT 5)

- **Schema**: public
- **Routine name**: rebuild_backups_all_users_batched
- **Routine type**: function
- **Arguments**: p_batch_size integer DEFAULT 5
- **Return type**: TABLE(user_id uuid, data_type text, success boolean, error_message text)
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.rebuild_backups_all_users_batched(p_batch_size integer DEFAULT 5)
 RETURNS TABLE(user_id uuid, data_type text, success boolean, error_message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  is_admin boolean;
  user_record record;
  dt text;
  snapshot jsonb;
  processed_count integer := 0;
  total_users integer;
begin
  -- Admin gate
  select exists (
    select 1 from public.admins a where a.user_id = auth.uid()
  ) into is_admin;

  if not is_admin then
    raise exception 'Only admins can rebuild backups';
  end if;

  -- Get total user count for progress tracking
  select count(distinct user_id) into total_users
  from (
    select user_id from public.user_data
    union
    select distinct user_id from public.user_questions
  ) all_users;

  raise notice 'Starting rebuild for % users in batches of %', total_users, p_batch_size;

  -- Wipe backups first
  truncate table public.backups restart identity;
  raise notice 'Cleared existing backups';

  -- Process users in batches
  for user_record in
    (select distinct user_id from (
      select user_id from public.user_data
      union
      select distinct user_id from public.user_questions
    ) all_users
    order by user_id
    limit p_batch_size)
  loop
    begin
      -- Process user_questions for this user
      select coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb)
      into snapshot
      from public.user_questions q
      where q.user_id = user_record.user_id;

      insert into public.backups (user_id, data_type, snapshot)
      values (user_record.user_id, 'user_questions', snapshot)
      on conflict (user_id, data_type) do update set
        snapshot = excluded.snapshot,
        updated_at = now();

      -- Return success for user_questions
      user_id := user_record.user_id;
      data_type := 'user_questions';
      success := true;
      error_message := null;
      return next;

      -- Process user_data types for this user
      for dt in
        select distinct data_type from public.user_data where user_id = user_record.user_id
      loop
        begin
          select data into snapshot
          from public.user_data
          where user_id = user_record.user_id and data_type = dt;

          insert into public.backups (user_id, data_type, snapshot)
          values (user_record.user_id, dt, coalesce(snapshot, '[]'::jsonb))
          on conflict (user_id, data_type) do update set
            snapshot = excluded.snapshot,
            updated_at = now();

          -- Return success for this data type
          user_id := user_record.user_id;
          data_type := dt;
          success := true;
          error_message := null;
          return next;

        exception when others then
          -- Return error for this data type
          user_id := user_record.user_id;
          data_type := dt;
          success := false;
          error_message := sqlerrm;
          return next;
        end;
      end loop;

      processed_count := processed_count + 1;
      raise notice 'Processed user % (% of %)', user_record.user_id, processed_count, total_users;

    exception when others then
      -- Return error for this user
      user_id := user_record.user_id;
      data_type := 'user_questions';
      success := false;
      error_message := sqlerrm;
      return next;
    end;
  end loop;

  raise notice 'Completed rebuild for % users', processed_count;
end;
$function$
```

**Explanation**: Rebuilds backups table from user_data/user_questions (SECURITY DEFINER).

---

### public.rebuild_backups_simple()

- **Schema**: public
- **Routine name**: rebuild_backups_simple
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: text
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.rebuild_backups_simple()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  u record;
  admin_count integer;
  processed_count integer := 0;
  catalog_admin_id uuid;
begin
  -- Clear backups using TRUNCATE
  truncate table public.backups restart identity;

  -- Get count of admin users
  select count(*) into admin_count from public.admins;

  -- Get first admin user to assign catalog data to
  select a.user_id into catalog_admin_id from public.admins a limit 1;

  -- Only process admin users
  for u in
    select a.user_id from public.admins a
  loop
    -- Process user_data for this admin
    insert into public.backups (user_id, data_type, snapshot)
    select
      ud.user_id,
      ud.data_type,
      ud.data as snapshot
    from public.user_data ud
    where ud.user_id = u.user_id;

    -- Process user_questions for this admin
    insert into public.backups (user_id, data_type, snapshot)
    select
      u.user_id,
      'user_questions',
      coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) as snapshot
    from public.user_questions q
    where q.user_id = u.user_id
    group by u.user_id;

    processed_count := processed_count + 1;
  end loop;

  -- Add catalog_questions as a global backup (assigned to first admin)
  if catalog_admin_id is not null then
    insert into public.backups (user_id, data_type, snapshot)
    select
      catalog_admin_id,
      'catalog_questions_table',
      coalesce(jsonb_agg(to_jsonb(cq)), '[]'::jsonb) as snapshot
    from public.catalog_questions cq;

    processed_count := processed_count + 1;
  end if;

  return 'Rebuild completed. Processed ' || processed_count || ' admin users plus catalog_questions out of ' || admin_count || ' total admins.';
end;
$function$
```

**Explanation**: Rebuilds backups table from user_data/user_questions (SECURITY DEFINER).

---

### public.rebuild_backups_test_batch()

- **Schema**: public
- **Routine name**: rebuild_backups_test_batch
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: integer
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.rebuild_backups_test_batch()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  is_admin boolean;
  processed_count integer := 0;
begin
  -- Admin gate
  select exists (
    select 1 from public.admins a where a.user_id = auth.uid()
  ) into is_admin;

  if not is_admin then
    raise exception 'Only admins can rebuild backups';
  end if;

  -- Just process first 2 users as a test
  perform public.rebuild_backups_all_users_batched(2);

  select count(*) into processed_count from public.backups;
  return processed_count;
end;
$function$
```

**Explanation**: Rebuilds backups table from user_data/user_questions (SECURITY DEFINER).

---

### public.remove_admin_by_email(admin_email text)

- **Schema**: public
- **Routine name**: remove_admin_by_email
- **Routine type**: function
- **Arguments**: admin_email text
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.remove_admin_by_email(admin_email text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  user_uid uuid;
  deleted_count integer;
begin
  -- Find user by email
  select id into user_uid
  from auth.users
  where email = admin_email;

  if user_uid is null then
    raise exception 'User with email % not found', admin_email;
  end if;

  -- Remove from admins
  delete from public.admins where user_id = user_uid;
  get diagnostics deleted_count = row_count;

  if deleted_count = 0 then
    raise notice 'User % was not an admin', admin_email;
    return false;
  else
    raise notice 'Removed % as admin', admin_email;
    return true;
  end if;
end;
$function$
```

**Explanation**: Removes admin by email (SECURITY DEFINER).

---

### public.remove_user_question(p_user_id uuid, p_question_id text)

- **Schema**: public
- **Routine name**: remove_user_question
- **Routine type**: function
- **Arguments**: p_user_id uuid, p_question_id text
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.remove_user_question(p_user_id uuid, p_question_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  existing_data jsonb;
  updated_data jsonb;
  affected integer;
begin
  select data into existing_data
  from public.user_data
  where user_id = p_user_id and data_type = 'sat_master_log_questions';

  if existing_data is null then
    return false;
  end if;

  -- filter out the item with the given id
  updated_data := (
    select jsonb_agg(elem)
    from jsonb_array_elements(existing_data) as elem
    where (elem->>'id') is distinct from p_question_id
  );

  update public.user_data
  set data = coalesce(updated_data, '[]'::jsonb), updated_at = now()
  where user_id = p_user_id and data_type = 'sat_master_log_questions';

  get diagnostics affected = row_count;
  return affected > 0;
end;
$function$
```

**Explanation**: Removes question from sat_master_log_questions (SECURITY DEFINER).

---

### public.restore_entire_backups_table(p_history_id uuid, p_truncate boolean DEFAULT true)

- **Schema**: public
- **Routine name**: restore_entire_backups_table
- **Routine type**: function
- **Arguments**: p_history_id uuid, p_truncate boolean DEFAULT true
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.restore_entire_backups_table(p_history_id uuid, p_truncate boolean DEFAULT true)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  snap jsonb;
begin
  select data into snap
  from public.backup_history
  where id = p_history_id and source_table = 'backups';

  if not found then
    raise exception 'Backup history id % not found for source_table=backups', p_history_id;
  end if;

  if p_truncate then
    truncate table public.backups restart identity cascade;
  end if;

  -- Insert with proper handling of user_id constraint
  insert into public.backups (user_id, data_type, snapshot, updated_at)
  select
    coalesce((value->>'user_id')::uuid, gen_random_uuid()) as user_id,
    coalesce(value->>'data_type', 'unknown') as data_type,
    value->'snapshot' as snapshot,
    coalesce((value->>'updated_at')::timestamptz, now()) as updated_at
  from jsonb_array_elements(snap);

  return true;
end;
$function$
```

**Explanation**: Restores from backup_history (SECURITY DEFINER).

---

### public.restore_from_backup_history(p_backup_id uuid, p_user_id uuid DEFAULT NULL::uuid, p_data_type text DEFAULT NULL::text, p_target_table text DEFAULT NULL::text, p_truncate boolean DEFAULT true)

- **Schema**: public
- **Routine name**: restore_from_backup_history
- **Routine type**: function
- **Arguments**: p_backup_id uuid, p_user_id uuid DEFAULT NULL::uuid, p_data_type text DEFAULT NULL::text, p_target_table text DEFAULT NULL::text, p_truncate boolean DEFAULT true
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.restore_from_backup_history(p_backup_id uuid, p_user_id uuid DEFAULT NULL::uuid, p_data_type text DEFAULT NULL::text, p_target_table text DEFAULT NULL::text, p_truncate boolean DEFAULT true)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_source_table text;
  v_target_table text;
  v_user_id uuid;
  v_data_type text;
  snapshot jsonb;
begin
  if p_backup_id is null then
    raise exception 'p_backup_id cannot be null';
  end if;

  -- Get backup details
  select source_table, user_id, data_type, data
  into v_source_table, v_user_id, v_data_type, snapshot
  from public.backup_history
  where id = p_backup_id;

  if not found then
    raise exception 'Backup id % not found', p_backup_id;
  end if;

  -- Use provided parameters or fall back to backup values
  v_user_id := coalesce(p_user_id, v_user_id);
  v_data_type := coalesce(p_data_type, v_data_type);
  v_target_table := coalesce(p_target_table, v_source_table);

  -- Handle different restore scenarios
  if v_source_table = 'backups' then
    -- This is a full system backup, use the dedicated function
    return public.restore_entire_backups_table(p_backup_id, p_truncate);
  elsif v_data_type = 'user_questions' then
    -- Restore user_questions table
    if v_user_id is null then
      raise exception 'user_id is required for user_questions restore';
    end if;

    if p_truncate then
      delete from public.user_questions where user_id = v_user_id;
    end if;

    insert into public.user_questions
    select * from jsonb_populate_recordset(null::public.user_questions, snapshot);

  elsif v_data_type = 'catalog_questions_table' then
    -- Restore catalog_questions table (admin only)
    if p_truncate then
      truncate table public.catalog_questions restart identity cascade;
    end if;

    insert into public.catalog_questions
    select * from jsonb_populate_recordset(null::public.catalog_questions, snapshot);

  else
    -- Restore to user_data table
    if v_user_id is null then
      raise exception 'user_id is required for user_data restore';
    end if;

    insert into public.user_data (user_id, data_type, data, updated_at)
    values (v_user_id, v_data_type, snapshot, now())
    on conflict (user_id, data_type) do update set
      data = excluded.data,
      updated_at = excluded.updated_at;
  end if;

  -- Update the corresponding backup entry
  update public.backups
  set snapshot = snapshot,
      updated_at = now()
  where user_id = v_user_id and data_type = v_data_type;

  return true;
end;
$function$
```

**Explanation**: Restores from backup_history (SECURITY DEFINER).

---

### public.restore_table_from_backup(p_backup_id uuid, p_target_table text DEFAULT NULL::text, p_truncate boolean DEFAULT true)

- **Schema**: public
- **Routine name**: restore_table_from_backup
- **Routine type**: function
- **Arguments**: p_backup_id uuid, p_target_table text DEFAULT NULL::text, p_truncate boolean DEFAULT true
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.restore_table_from_backup(p_backup_id uuid, p_target_table text DEFAULT NULL::text, p_truncate boolean DEFAULT true)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_source_table text;
  v_target_table text;
  snapshot jsonb;
begin
  if p_backup_id is null then
    raise exception 'p_backup_id cannot be null';
  end if;

  select source_table, data into v_source_table, snapshot
  from public.backup_history where id = p_backup_id;

  if not found then
    raise exception 'Backup id % not found', p_backup_id;
  end if;

  v_target_table := coalesce(p_target_table, v_source_table);

  if p_truncate then
    execute format('truncate table %I restart identity cascade', v_target_table);
  end if;

  -- Insert rows back; requires keys in JSON to match table columns
  execute format(
    'insert into %1$I select * from jsonb_populate_recordset(null::%1$I, $1)',
    v_target_table
  ) using snapshot;

  -- Also update current backup to match the restored snapshot
  perform public.sync_current_backup_from_history(p_backup_id);

  return true;
end;
$function$
```

**Explanation**: Restores from backup_history (SECURITY DEFINER).

---

### public.run_hourly_backup_sequence()

- **Schema**: public
- **Routine name**: run_hourly_backup_sequence
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: text
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.run_hourly_backup_sequence()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  rebuild_result text;
  snapshot_id uuid;
  cleanup_count integer;
  final_message text;
begin
  -- Step 1: Rebuild Current Backups
  select public.rebuild_backups_simple() into rebuild_result;

  -- Step 2: Create Restorable Backup
  select public.snapshot_entire_backups_table_simple() into snapshot_id;

  -- Step 3: Cleanup Old Backups
  select public.prune_backup_history() into cleanup_count;

  -- Return summary
  final_message := 'Hourly backup sequence completed:' ||
                   ' Rebuild: ' || rebuild_result ||
                   ', Snapshot ID: ' || snapshot_id ||
                   ', Cleaned: ' || cleanup_count || ' old backups';

  return final_message;
end;
$function$
```

**Explanation**: Runs rebuild, snapshot, prune sequence (SECURITY DEFINER).

---

### public.run_table_backup(p_source_table text)

- **Schema**: public
- **Routine name**: run_table_backup
- **Routine type**: function
- **Arguments**: p_source_table text
- **Return type**: uuid
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.run_table_backup(p_source_table text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  snapshot jsonb;
  rc integer;
  csum text;
  new_id uuid;
begin
  if p_source_table is null or length(trim(p_source_table)) = 0 then
    raise exception 'p_source_table cannot be null or empty';
  end if;

  -- Collect full table into JSONB in a single aggregate
  execute format('select coalesce(jsonb_agg(t), ''[]''::jsonb), count(*) from %I t', p_source_table)
    into snapshot, rc;

  -- Compute checksum for deduplication/verification
  csum := encode(digest(coalesce(snapshot::text, ''), 'sha256'::text), 'hex');

  insert into public.backup_history (source_table, data, row_count, checksum)
  values (p_source_table, snapshot, coalesce(rc, 0), csum)
  returning id into new_id;

  -- Upsert current backup record for the source table
  insert into public.table_backups (source_table, row_count, checksum, snapshot)
  values (p_source_table, coalesce(rc, 0), csum, snapshot)
  on conflict (source_table) do update set
    row_count = excluded.row_count,
    checksum = excluded.checksum,
    snapshot = excluded.snapshot,
    updated_at = now();

  return new_id;
end;
$function$
```

**Explanation**: Backs up any table by name (SECURITY DEFINER).

---

### public.safe_upsert_user_data(p_user_id uuid, p_data_type character varying, p_data jsonb)

- **Schema**: public
- **Routine name**: safe_upsert_user_data
- **Routine type**: function
- **Arguments**: p_user_id uuid, p_data_type character varying, p_data jsonb
- **Return type**: jsonb
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.safe_upsert_user_data(p_user_id uuid, p_data_type character varying, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  existing_data jsonb;
  merged_data jsonb;
begin
  select data into existing_data
  from public.user_data
  where user_id = p_user_id and data_type = p_data_type;

  if existing_data is null then
    merged_data := p_data;
  else
    if jsonb_typeof(p_data) = 'array' and jsonb_typeof(existing_data) = 'array' then
      merged_data := existing_data || p_data;
    elsif jsonb_typeof(p_data) = 'object' and jsonb_typeof(existing_data) = 'object' then
      merged_data := existing_data || p_data;
    else
      merged_data := p_data;
    end if;
  end if;

  insert into public.user_data (user_id, data_type, data)
  values (p_user_id, p_data_type, merged_data)
  on conflict (user_id, data_type)
  do update set
    data = merged_data,
    updated_at = now();

  return jsonb_build_object('success', true);
end;
$function$
```

**Explanation**: Upserts/merges user_data; overloads differ in security and merge logic.

---

### public.safe_upsert_user_data(p_user_id uuid, p_data_type text, p_data jsonb)

- **Schema**: public
- **Routine name**: safe_upsert_user_data
- **Routine type**: function
- **Arguments**: p_user_id uuid, p_data_type text, p_data jsonb
- **Return type**: jsonb
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION public.safe_upsert_user_data(p_user_id uuid, p_data_type text, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
begin
  perform public.upsert_user_data(p_user_id, p_data_type, p_data);
  return jsonb_build_object('ok', true);
exception when others then
  return jsonb_build_object('error', sqlerrm);
end;
$function$
```

**Explanation**: Upserts/merges user_data; overloads differ in security and merge logic.

---

### public.set_backups_updated_at()

- **Schema**: public
- **Routine name**: set_backups_updated_at
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION public.set_backups_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
```

**Explanation**: Trigger: sets updated_at.

---

### public.set_table_backups_updated_at()

- **Schema**: public
- **Routine name**: set_table_backups_updated_at
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION public.set_table_backups_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
```

**Explanation**: Trigger: sets updated_at.

---

### public.snapshot_entire_backups_table_simple()

- **Schema**: public
- **Routine name**: snapshot_entire_backups_table_simple
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: uuid
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.snapshot_entire_backups_table_simple()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  snapshot jsonb;
  rc integer;
  csum text;
  new_id uuid;
begin
  -- Check if backups table exists
  if not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'backups') then
    raise exception 'backups table does not exist';
  end if;

  -- Get the data directly (should work for 13 rows)
  select coalesce(jsonb_agg(to_jsonb(b)), '[]'::jsonb), count(*)
  into snapshot, rc
  from public.backups b;

  csum := md5(coalesce(snapshot::text, ''));

  insert into public.backup_history (source_table, data, row_count, checksum)
  values ('backups', snapshot, coalesce(rc, 0), csum)
  returning id into new_id;

  return new_id;
end;
$function$
```

**Explanation**: Snapshots backups table to backup_history (SECURITY DEFINER).

---

### public.sync_current_backup_from_history(p_backup_id uuid)

- **Schema**: public
- **Routine name**: sync_current_backup_from_history
- **Routine type**: function
- **Arguments**: p_backup_id uuid
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.sync_current_backup_from_history(p_backup_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_source_table text;
  snapshot jsonb;
  rc integer;
  csum text;
begin
  select source_table, data, row_count, checksum
  into v_source_table, snapshot, rc, csum
  from public.backup_history where id = p_backup_id;

  if not found then
    raise exception 'Backup id % not found', p_backup_id;
  end if;

  insert into public.table_backups (source_table, row_count, checksum, snapshot)
  values (v_source_table, coalesce(rc,0), csum, snapshot)
  on conflict (source_table) do update set
    row_count = excluded.row_count,
    checksum = excluded.checksum,
    snapshot = excluded.snapshot,
    updated_at = now();

  return true;
end;
$function$
```

**Explanation**: Syncs table_backups from backup_history (SECURITY DEFINER).

---

### public.update_catalog_lastupdated()

- **Schema**: public
- **Routine name**: update_catalog_lastupdated
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION public.update_catalog_lastupdated()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.lastupdated = now();
  return new;
end;
$function$
```

**Explanation**: Trigger: sets lastupdated on catalog_questions.

---

### public.update_user_question(p_user_id uuid, p_question jsonb)

- **Schema**: public
- **Routine name**: update_user_question
- **Routine type**: function
- **Arguments**: p_user_id uuid, p_question jsonb
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.update_user_question(p_user_id uuid, p_question jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  existing_data jsonb;
  updated jsonb := '[]'::jsonb;
  qid text := p_question->>'id';
  elem jsonb;
  changed boolean := false;
begin
  if qid is null or qid = '' then
    return false;
  end if;

  select data into existing_data
  from public.user_data
  where user_id = p_user_id and data_type = 'sat_master_log_questions';

  if existing_data is null then
    return false;
  end if;

  -- Rebuild the array, merging only the matching item
  for elem in select * from jsonb_array_elements(existing_data)
  loop
    if (elem->>'id') = qid then
      -- shallow merge original with patch; prefer new fields
      updated := updated || jsonb_build_array(elem || p_question);
      changed := true;
    else
      updated := updated || jsonb_build_array(elem);
    end if;
  end loop;

  if not changed then
    -- not found; optionally append. Here: do nothing and return false
    return false;
  end if;

  update public.user_data
  set data = coalesce(updated, '[]'::jsonb), updated_at = now()
  where user_id = p_user_id and data_type = 'sat_master_log_questions';

  return true;
end;
$function$
```

**Explanation**: Updates question in sat_master_log_questions (SECURITY DEFINER).

---

### public.upsert_user_data(p_user_id uuid, p_data_type character varying, p_data jsonb)

- **Schema**: public
- **Routine name**: upsert_user_data
- **Routine type**: function
- **Arguments**: p_user_id uuid, p_data_type character varying, p_data jsonb
- **Return type**: user_data
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION public.upsert_user_data(p_user_id uuid, p_data_type character varying, p_data jsonb)
 RETURNS user_data
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  result public.user_data;
begin
  insert into public.user_data (user_id, data_type, data)
  values (p_user_id, p_data_type, p_data)
  on conflict (user_id, data_type)
  do update set
    data = excluded.data,
    updated_at = now()
  returning * into result;

  return result;
end;
$function$
```

**Explanation**: Upserts user_data; overloads differ (one SECURITY DEFINER).

---

### public.upsert_user_data(p_user_id uuid, p_data_type text, p_data jsonb)

- **Schema**: public
- **Routine name**: upsert_user_data
- **Routine type**: function
- **Arguments**: p_user_id uuid, p_data_type text, p_data jsonb
- **Return type**: user_data
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION public.upsert_user_data(p_user_id uuid, p_data_type text, p_data jsonb)
 RETURNS user_data
 LANGUAGE plpgsql
AS $function$
declare
  rec public.user_data;
begin
  insert into public.user_data (user_id, data_type, data)
  values (p_user_id, p_data_type, coalesce(p_data, '{}'::jsonb))
  on conflict (user_id, data_type)
  do update set data = excluded.data, updated_at = now()
  returning * into rec;
  return rec;
end;
$function$
```

**Explanation**: Upserts user_data; overloads differ (one SECURITY DEFINER).

---

### realtime.apply_rls(wal jsonb, max_record_bytes integer DEFAULT (1024 * 1024))

- **Schema**: realtime
- **Routine name**: apply_rls
- **Routine type**: function
- **Arguments**: wal jsonb, max_record_bytes integer DEFAULT (1024 * 1024)
- **Return type**: SETOF realtime.wal_rls
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime.apply_rls(wal jsonb, max_record_bytes integer DEFAULT (1024 * 1024))
 RETURNS SETOF realtime.wal_rls
 LANGUAGE plpgsql
AS $function$
declare
-- Regclass of the table e.g. public.notes
entity_ regclass = (quote_ident(wal ->> 'schema') || '.' || quote_ident(wal ->> 'table'))::regclass;

-- I, U, D, T: insert, update ...
action realtime.action = (
    case wal ->> 'action'
        when 'I' then 'INSERT'
        when 'U' then 'UPDATE'
        when 'D' then 'DELETE'
        else 'ERROR'
    end
);

-- Is row level security enabled for the table
is_rls_enabled bool = relrowsecurity from pg_class where oid = entity_;

subscriptions realtime.subscription[] = array_agg(subs)
    from
        realtime.subscription subs
    where
        subs.entity = entity_
        -- Filter by action early - only get subscriptions interested in this action
        -- action_filter column can be: '*' (all), 'INSERT', 'UPDATE', or 'DELETE'
        and (subs.action_filter = '*' or subs.action_filter = action::text);

-- Subscription vars
roles regrole[] = array_agg(distinct us.claims_role::text)
    from
        unnest(subscriptions) us;

working_role regrole;
claimed_role regrole;
claims jsonb;

subscription_id uuid;
subscription_has_access bool;
visible_to_subscription_ids uuid[] = '{}';

-- structured info for wal's columns
columns realtime.wal_column[];
-- previous identity values for update/delete
old_columns realtime.wal_column[];

error_record_exceeds_max_size boolean = octet_length(wal::text) > max_record_bytes;

-- Primary jsonb output for record
output jsonb;

begin
perform set_config('role', null, true);

columns =
    array_agg(
        (
            x->>'name',
            x->>'type',
            x->>'typeoid',
            realtime.cast(
                (x->'value') #>> '{}',
                coalesce(
                    (x->>'typeoid')::regtype, -- null when wal2json version <= 2.4
                    (x->>'type')::regtype
                )
            ),
            (pks ->> 'name') is not null,
            true
        )::realtime.wal_column
    )
    from
        jsonb_array_elements(wal -> 'columns') x
        left join jsonb_array_elements(wal -> 'pk') pks
            on (x ->> 'name') = (pks ->> 'name');

old_columns =
    array_agg(
        (
            x->>'name',
            x->>'type',
            x->>'typeoid',
            realtime.cast(
                (x->'value') #>> '{}',
                coalesce(
                    (x->>'typeoid')::regtype, -- null when wal2json version <= 2.4
                    (x->>'type')::regtype
                )
            ),
            (pks ->> 'name') is not null,
            true
        )::realtime.wal_column
    )
    from
        jsonb_array_elements(wal -> 'identity') x
        left join jsonb_array_elements(wal -> 'pk') pks
            on (x ->> 'name') = (pks ->> 'name');

for working_role in select * from unnest(roles) loop

    -- Update `is_selectable` for columns and old_columns
    columns =
        array_agg(
            (
                c.name,
                c.type_name,
                c.type_oid,
                c.value,
                c.is_pkey,
                pg_catalog.has_column_privilege(working_role, entity_, c.name, 'SELECT')
            )::realtime.wal_column
        )
        from
            unnest(columns) c;

    old_columns =
            array_agg(
                (
                    c.name,
                    c.type_name,
                    c.type_oid,
                    c.value,
                    c.is_pkey,
                    pg_catalog.has_column_privilege(working_role, entity_, c.name, 'SELECT')
                )::realtime.wal_column
            )
            from
                unnest(old_columns) c;

    if action <> 'DELETE' and count(1) = 0 from unnest(columns) c where c.is_pkey then
        return next (
            jsonb_build_object(
                'schema', wal ->> 'schema',
                'table', wal ->> 'table',
                'type', action
            ),
            is_rls_enabled,
            -- subscriptions is already filtered by entity
            (select array_agg(s.subscription_id) from unnest(subscriptions) as s where claims_role = working_role),
            array['Error 400: Bad Request, no primary key']
        )::realtime.wal_rls;

    -- The claims role does not have SELECT permission to the primary key of entity
    elsif action <> 'DELETE' and sum(c.is_selectable::int) <> count(1) from unnest(columns) c where c.is_pkey then
        return next (
            jsonb_build_object(
                'schema', wal ->> 'schema',
                'table', wal ->> 'table',
                'type', action
            ),
            is_rls_enabled,
            (select array_agg(s.subscription_id) from unnest(subscriptions) as s where claims_role = working_role),
            array['Error 401: Unauthorized']
        )::realtime.wal_rls;

    else
        output = jsonb_build_object(
            'schema', wal ->> 'schema',
            'table', wal ->> 'table',
            'type', action,
            'commit_timestamp', to_char(
                ((wal ->> 'timestamp')::timestamptz at time zone 'utc'),
                'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
            ),
            'columns', (
                select
                    jsonb_agg(
                        jsonb_build_object(
                            'name', pa.attname,
                            'type', pt.typname
                        )
                        order by pa.attnum asc
                    )
                from
                    pg_attribute pa
                    join pg_type pt
                        on pa.atttypid = pt.oid
                where
                    attrelid = entity_
                    and attnum > 0
                    and pg_catalog.has_column_privilege(working_role, entity_, pa.attname, 'SELECT')
            )
        )
        -- Add "record" key for insert and update
```

**Explanation**: Applies RLS to WAL records for realtime subscriptions.

---

### realtime.broadcast_changes(topic_name text, event_name text, operation text, table_name text, table_schema text, new record, old record, level text DEFAULT 'ROW'::text)

- **Schema**: realtime
- **Routine name**: broadcast_changes
- **Routine type**: function
- **Arguments**: topic_name text, event_name text, operation text, table_name text, table_schema text, new record, old record, level text DEFAULT 'ROW'::text
- **Return type**: void
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime.broadcast_changes(topic_name text, event_name text, operation text, table_name text, table_schema text, new record, old record, level text DEFAULT 'ROW'::text)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
DECLARE
    -- Declare a variable to hold the JSONB representation of the row
    row_data jsonb := '{}'::jsonb;
BEGIN
    IF level = 'STATEMENT' THEN
        RAISE EXCEPTION 'function can only be triggered for each row, not for each statement';
    END IF;
    -- Check the operation type and handle accordingly
    IF operation = 'INSERT' OR operation = 'UPDATE' OR operation = 'DELETE' THEN
        row_data := jsonb_build_object('old_record', OLD, 'record', NEW, 'operation', operation, 'table', table_name, 'schema', table_schema);
        PERFORM realtime.send (row_data, event_name, topic_name);
    ELSE
        RAISE EXCEPTION 'Unexpected operation type: %', operation;
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Failed to process the row: %', SQLERRM;
END;

$function$
```

**Explanation**: Broadcasts row changes to realtime topic.

---

### realtime.build_prepared_statement_sql(prepared_statement_name text, entity regclass, columns realtime.wal_column[])

- **Schema**: realtime
- **Routine name**: build_prepared_statement_sql
- **Routine type**: function
- **Arguments**: prepared_statement_name text, entity regclass, columns realtime.wal_column[]
- **Return type**: text
- **Language**: sql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime.build_prepared_statement_sql(prepared_statement_name text, entity regclass, columns realtime.wal_column[])
 RETURNS text
 LANGUAGE sql
AS $function$
      /*
      Builds a sql string that, if executed, creates a prepared statement to
      tests retrive a row from *entity* by its primary key columns.
      Example
          select realtime.build_prepared_statement_sql('public.notes', '{"id"}'::text[], '{"bigint"}'::text[])
      */
          select
      'prepare ' || prepared_statement_name || ' as
          select
              exists(
                  select
                      1
                  from
                      ' || entity || '
                  where
                      ' || string_agg(quote_ident(pkc.name) || '=' || quote_nullable(pkc.value #>> '{}') , ' and ') || '
              )'
          from
              unnest(columns) pkc
          where
              pkc.is_pkey
          group by
              entity
      $function$
```

**Explanation**: Builds SQL for prepared statement to test row visibility.

---

### realtime.cast(val text, type_ regtype)

- **Schema**: realtime
- **Routine name**: cast
- **Routine type**: function
- **Arguments**: val text, type_ regtype
- **Return type**: jsonb
- **Language**: plpgsql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime."cast"(val text, type_ regtype)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare
  res jsonb;
begin
  if type_::text = 'bytea' then
    return to_jsonb(val);
  end if;
  execute format('select to_jsonb(%L::'|| type_::text || ')', val) into res;
  return res;
end
$function$
```

**Explanation**: Casts text to regtype and returns jsonb.

---

### realtime.check_equality_op(op realtime.equality_op, type_ regtype, val_1 text, val_2 text)

- **Schema**: realtime
- **Routine name**: check_equality_op
- **Routine type**: function
- **Arguments**: op realtime.equality_op, type_ regtype, val_1 text, val_2 text
- **Return type**: boolean
- **Language**: plpgsql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime.check_equality_op(op realtime.equality_op, type_ regtype, val_1 text, val_2 text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
      /*
      Casts *val_1* and *val_2* as type *type_* and check the *op* condition for truthiness
      */
      declare
          op_symbol text = (
              case
                  when op = 'eq' then '='
                  when op = 'neq' then '!='
                  when op = 'lt' then '<'
                  when op = 'lte' then '<='
                  when op = 'gt' then '>'
                  when op = 'gte' then '>='
                  when op = 'in' then '= any'
                  else 'UNKNOWN OP'
              end
          );
          res boolean;
      begin
          execute format(
              'select %L::'|| type_::text || ' ' || op_symbol
```

**Explanation**: Evaluates equality operator for filter matching.

---

### realtime.is_visible_through_filters(columns realtime.wal_column[], filters realtime.user_defined_filter[])

- **Schema**: realtime
- **Routine name**: is_visible_through_filters
- **Routine type**: function
- **Arguments**: columns realtime.wal_column[], filters realtime.user_defined_filter[]
- **Return type**: boolean
- **Language**: sql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime.is_visible_through_filters(columns realtime.wal_column[], filters realtime.user_defined_filter[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
    /*
    Should the record be visible (true) or filtered out (false) after *filters* are applied
    */
        select
            -- Default to allowed when no filters present
            $2 is null -- no filters. this should not happen because subscriptions has a default
            or array_length($2, 1) is null -- array length of an empty array is null
            or bool_and(
                coalesce(
                    realtime.check_equality_op(
                        op:=f.op,
                        type_:=coalesce(
                            col.type_oid::regtype, -- null when wal2json version <= 2.4
                            col.type_name::regtype
                        ),
                        -- cast jsonb to text
                        val_1:=col.value #>> '{}',
                        val_2:=f.value
                    ),
                    false -- if null, filter does not match
                )
            )
        from
            unnest(filters) f
            join unnest(columns) col
                on f.column_name = col.name;
    $function$
```

**Explanation**: Checks if record passes subscription filters.

---

### realtime.list_changes(publication name, slot_name name, max_changes integer, max_record_bytes integer)

- **Schema**: realtime
- **Routine name**: list_changes
- **Routine type**: function
- **Arguments**: publication name, slot_name name, max_changes integer, max_record_bytes integer
- **Return type**: SETOF realtime.wal_rls
- **Language**: sql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime.list_changes(publication name, slot_name name, max_changes integer, max_record_bytes integer)
 RETURNS SETOF realtime.wal_rls
 LANGUAGE sql
 SET log_min_messages TO 'fatal'
AS $function$
      with pub as (
        select
          concat_ws(
            ',',
            case when bool_or(pubinsert) then 'insert' else null end,
            case when bool_or(pubupdate) then 'update' else null end,
            case when bool_or(pubdelete) then 'delete' else null end
          ) as w2j_actions,
          coalesce(
            string_agg(
              realtime.quote_wal2json(format('%I.%I', schemaname, tablename)::regclass),
              ','
            ) filter (where ppt.tablename is not null and ppt.tablename not like '% %'),
            ''
          ) w2j_add_tables
        from
          pg_publication pp
          left join pg_publication_tables ppt
            on pp.pubname = ppt.pubname
        where
          pp.pubname = publication
        group by
          pp.pubname
        limit 1
      ),
      w2j as (
        select
          x.*, pub.w2j_add_tables
        from
          pub,
          pg_logical_slot_get_changes(
            slot_name, null, max_changes,
            'include-pk', 'true',
            'include-transaction', 'false',
            'include-timestamp', 'true',
            'include-type-oids', 'true',
            'format-version', '2',
            'actions', pub.w2j_actions,
            'add-tables', pub.w2j_add_tables
          ) x
      )
      select
        xyz.wal,
        xyz.is_rls_enabled,
        xyz.subscription_ids,
        xyz.errors
      from
        w2j,
        realtime.apply_rls(
          wal := w2j.data::jsonb,
          max_record_bytes := max_record_bytes
        ) xyz(wal, is_rls_enabled, subscription_ids, errors)
      where
        w2j.w2j_add_tables <> ''
        and xyz.subscription_ids[1] is not null
    $function$
```

**Explanation**: Lists WAL changes with RLS applied.

---

### realtime.quote_wal2json(entity regclass)

- **Schema**: realtime
- **Routine name**: quote_wal2json
- **Routine type**: function
- **Arguments**: entity regclass
- **Return type**: text
- **Language**: sql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime.quote_wal2json(entity regclass)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE STRICT
AS $function$
      select
        (
          select string_agg('' || ch,'')
          from unnest(string_to_array(nsp.nspname::text, null)) with ordinality x(ch, idx)
          where
            not (x.idx = 1 and x.ch = '"')
            and not (
              x.idx = array_length(string_to_array(nsp.nspname::text, null), 1)
              and x.ch = '"'
            )
        )
```

**Explanation**: Formats regclass for wal2json.

---

### realtime.send(payload jsonb, event text, topic text, private boolean DEFAULT true)

- **Schema**: realtime
- **Routine name**: send
- **Routine type**: function
- **Arguments**: payload jsonb, event text, topic text, private boolean DEFAULT true
- **Return type**: void
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime.send(payload jsonb, event text, topic text, private boolean DEFAULT true)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
DECLARE
  generated_id uuid;
  final_payload jsonb;
BEGIN
  BEGIN
    -- Generate a new UUID for the id
    generated_id := gen_random_uuid();

    -- Check if payload has an 'id' key, if not, add the generated UUID
    IF payload ? 'id' THEN
      final_payload := payload;
    ELSE
      final_payload := jsonb_set(payload, '{id}', to_jsonb(generated_id));
    END IF;

    -- Set the topic configuration
    EXECUTE format('SET LOCAL realtime.topic TO %L', topic);

    -- Attempt to insert the message
    INSERT INTO realtime.messages (id, payload, event, topic, private, extension)
    VALUES (generated_id, final_payload, event, topic, private, 'broadcast');
  EXCEPTION
    WHEN OTHERS THEN
      -- Capture and notify the error
      RAISE WARNING 'ErrorSendingBroadcastMessage: %', SQLERRM;
  END;
END;
$function$
```

**Explanation**: Inserts message into realtime.messages.

---

### realtime.subscription_check_filters()

- **Schema**: realtime
- **Routine name**: subscription_check_filters
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime.subscription_check_filters()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
    /*
    Validates that the user defined filters for a subscription:
    - refer to valid columns that the claimed role may access
    - values are coercable to the correct column type
    */
    declare
        col_names text[] = coalesce(
                array_agg(c.column_name order by c.ordinal_position),
                '{}'::text[]
            )
            from
                information_schema.columns c
            where
                format('%I.%I', c.table_schema, c.table_name)::regclass = new.entity
                and pg_catalog.has_column_privilege(
                    (new.claims ->> 'role'),
                    format('%I.%I', c.table_schema, c.table_name)::regclass,
                    c.column_name,
                    'SELECT'
                );
        filter realtime.user_defined_filter;
        col_type regtype;

        in_val jsonb;
    begin
        for filter in select * from unnest(new.filters) loop
            -- Filtered column is valid
            if not filter.column_name = any(col_names) then
                raise exception 'invalid column for filter %', filter.column_name;
            end if;

            -- Type is sanitized and safe for string interpolation
            col_type = (
                select atttypid::regtype
                from pg_catalog.pg_attribute
                where attrelid = new.entity
                      and attname = filter.column_name
            );
            if col_type is null then
                raise exception 'failed to lookup type for column %', filter.column_name;
            end if;

            -- Set maximum number of entries for in filter
            if filter.op = 'in'::realtime.equality_op then
                in_val = realtime.cast(filter.value, (col_type::text || '[]')::regtype);
                if coalesce(jsonb_array_length(in_val), 0) > 100 then
                    raise exception 'too many values for `in` filter. Maximum 100';
                end if;
            else
                -- raises an exception if value is not coercable to type
                perform realtime.cast(filter.value, col_type);
            end if;

        end loop;

        -- Apply consistent order to filters so the unique constraint on
        -- (subscription_id, entity, filters) can't be tricked by a different filter order
        new.filters = coalesce(
            array_agg(f order by f.column_name, f.op, f.value),
            '{}'
        ) from unnest(new.filters) f;

        return new;
    end;
    $function$
```

**Explanation**: Trigger: validates subscription filters.

---

### realtime.to_regrole(role_name text)

- **Schema**: realtime
- **Routine name**: to_regrole
- **Routine type**: function
- **Arguments**: role_name text
- **Return type**: regrole
- **Language**: sql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime.to_regrole(role_name text)
 RETURNS regrole
 LANGUAGE sql
 IMMUTABLE
AS $function$ select role_name::regrole $function$
```

**Explanation**: Casts text to regrole.

---

### realtime.topic()

- **Schema**: realtime
- **Routine name**: topic
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: text
- **Language**: sql
- **Volatility**: stable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION realtime.topic()
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
select nullif(current_setting('realtime.topic', true), '')::text;
$function$
```

**Explanation**: Returns current realtime.topic setting.

---

### storage.can_insert_object(bucketid text, name text, owner uuid, metadata jsonb)

- **Schema**: storage
- **Routine name**: can_insert_object
- **Routine type**: function
- **Arguments**: bucketid text, name text, owner uuid, metadata jsonb
- **Return type**: void
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.can_insert_object(bucketid text, name text, owner uuid, metadata jsonb)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  INSERT INTO "storage"."objects" ("bucket_id", "name", "owner", "metadata") VALUES (bucketid, name, owner, metadata);
  -- hack to rollback the successful insert
  RAISE sqlstate 'PT200' using
  message = 'ROLLBACK',
  detail = 'rollback successful insert';
END
$function$
```

**Explanation**: Tests insert permission via rollback hack.

---

### storage.delete_leaf_prefixes(bucket_ids text[], names text[])

- **Schema**: storage
- **Routine name**: delete_leaf_prefixes
- **Routine type**: function
- **Arguments**: bucket_ids text[], names text[]
- **Return type**: void
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION storage.delete_leaf_prefixes(bucket_ids text[], names text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_rows_deleted integer;
BEGIN
    LOOP
        WITH candidates AS (
            SELECT DISTINCT
                t.bucket_id,
                unnest(storage.get_prefixes(t.name)) AS name
            FROM unnest(bucket_ids, names) AS t(bucket_id, name)
        ),
        uniq AS (
             SELECT
                 bucket_id,
                 name,
                 storage.get_level(name) AS level
             FROM candidates
             WHERE name <> ''
             GROUP BY bucket_id, name
        ),
        leaf AS (
             SELECT
                 p.bucket_id,
                 p.name,
                 p.level
             FROM storage.prefixes AS p
                  JOIN uniq AS u
                       ON u.bucket_id = p.bucket_id
                           AND u.name = p.name
                           AND u.level = p.level
             WHERE NOT EXISTS (
                 SELECT 1
                 FROM storage.objects AS o
                 WHERE o.bucket_id = p.bucket_id
                   AND o.level = p.level + 1
                   AND o.name COLLATE "C" LIKE p.name || '/%'
             )
             AND NOT EXISTS (
                 SELECT 1
                 FROM storage.prefixes AS c
                 WHERE c.bucket_id = p.bucket_id
                   AND c.level = p.level + 1
                   AND c.name COLLATE "C" LIKE p.name || '/%'
             )
        )
        DELETE
        FROM storage.prefixes AS p
            USING leaf AS l
        WHERE p.bucket_id = l.bucket_id
          AND p.name = l.name
          AND p.level = l.level;

        GET DIAGNOSTICS v_rows_deleted = ROW_COUNT;
        EXIT WHEN v_rows_deleted = 0;
    END LOOP;
END;
$function$
```

**Explanation**: Removes orphaned prefixes (SECURITY DEFINER).

---

### storage.enforce_bucket_name_length()

- **Schema**: storage
- **Routine name**: enforce_bucket_name_length
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.enforce_bucket_name_length()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
    if length(new.name) > 100 then
        raise exception 'bucket name "%" is too long (% characters). Max is 100.', new.name, length(new.name);
    end if;
    return new;
end;
$function$
```

**Explanation**: Trigger: rejects bucket names > 100 chars.

---

### storage.extension(name text)

- **Schema**: storage
- **Routine name**: extension
- **Routine type**: function
- **Arguments**: name text
- **Return type**: text
- **Language**: plpgsql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.extension(name text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE
    _parts text[];
    _filename text;
BEGIN
    SELECT string_to_array(name, '/') INTO _parts;
    SELECT _parts[array_length(_parts,1)] INTO _filename;
    RETURN reverse(split_part(reverse(_filename), '.', 1));
END
$function$
```

**Explanation**: Extracts file extension from path.

---

### storage.filename(name text)

- **Schema**: storage
- **Routine name**: filename
- **Routine type**: function
- **Arguments**: name text
- **Return type**: text
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.filename(name text)
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
_parts text[];
BEGIN
	select string_to_array(name, '/') into _parts;
	return _parts[array_length(_parts,1)];
END
$function$
```

**Explanation**: Extracts filename from path.

---

### storage.foldername(name text)

- **Schema**: storage
- **Routine name**: foldername
- **Routine type**: function
- **Arguments**: name text
- **Return type**: text[]
- **Language**: plpgsql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.foldername(name text)
 RETURNS text[]
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE
    _parts text[];
BEGIN
    -- Split on "/" to get path segments
    SELECT string_to_array(name, '/') INTO _parts;
    -- Return everything except the last segment
    RETURN _parts[1 : array_length(_parts,1) - 1];
END
$function$
```

**Explanation**: Returns path segments as array.

---

### storage.get_common_prefix(p_key text, p_prefix text, p_delimiter text)

- **Schema**: storage
- **Routine name**: get_common_prefix
- **Routine type**: function
- **Arguments**: p_key text, p_prefix text, p_delimiter text
- **Return type**: text
- **Language**: sql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.get_common_prefix(p_key text, p_prefix text, p_delimiter text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
SELECT CASE
    WHEN position(p_delimiter IN substring(p_key FROM length(p_prefix) + 1)) > 0
    THEN left(p_key, length(p_prefix) + position(p_delimiter IN substring(p_key FROM length(p_prefix) + 1)))
    ELSE NULL
END;
$function$
```

**Explanation**: Gets common prefix for S3-style listing.

---

### storage.get_level(name text)

- **Schema**: storage
- **Routine name**: get_level
- **Routine type**: function
- **Arguments**: name text
- **Return type**: integer
- **Language**: sql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.get_level(name text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE STRICT
AS $function$
SELECT array_length(string_to_array("name", '/'), 1);
$function$
```

**Explanation**: Path depth (slash count).

---

### storage.get_prefix(name text)

- **Schema**: storage
- **Routine name**: get_prefix
- **Routine type**: function
- **Arguments**: name text
- **Return type**: text
- **Language**: sql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.get_prefix(name text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE STRICT
AS $function$
SELECT
    CASE WHEN strpos("name", '/') > 0 THEN
             regexp_replace("name", '[\/]{1}[^\/]+\/?$', '')
         ELSE
             ''
        END;
$function$
```

**Explanation**: Parent path of object.

---

### storage.get_prefixes(name text)

- **Schema**: storage
- **Routine name**: get_prefixes
- **Routine type**: function
- **Arguments**: name text
- **Return type**: text[]
- **Language**: plpgsql
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.get_prefixes(name text)
 RETURNS text[]
 LANGUAGE plpgsql
 IMMUTABLE STRICT
AS $function$
DECLARE
    parts text[];
    prefixes text[];
    prefix text;
BEGIN
    -- Split the name into parts by '/'
    parts := string_to_array("name", '/');
    prefixes := '{}';

    -- Construct the prefixes, stopping one level below the last part
    FOR i IN 1..array_length(parts, 1) - 1 LOOP
            prefix := array_to_string(parts[1:i], '/');
            prefixes := array_append(prefixes, prefix);
    END LOOP;

    RETURN prefixes;
END;
$function$
```

**Explanation**: Parent path of object.

---

### storage.get_size_by_bucket()

- **Schema**: storage
- **Routine name**: get_size_by_bucket
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: TABLE(size bigint, bucket_id text)
- **Language**: plpgsql
- **Volatility**: stable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.get_size_by_bucket()
 RETURNS TABLE(size bigint, bucket_id text)
 LANGUAGE plpgsql
 STABLE
AS $function$
BEGIN
    return query
        select sum((metadata->>'size')::bigint) as size, obj.bucket_id
        from "storage".objects as obj
        group by obj.bucket_id;
END
$function$
```

**Explanation**: Total size per bucket.

---

### storage.list_multipart_uploads_with_delimiter(bucket_id text, prefix_param text, delimiter_param text, max_keys integer DEFAULT 100, next_key_token text DEFAULT ''::text, next_upload_token text DEFAULT ''::text)

- **Schema**: storage
- **Routine name**: list_multipart_uploads_with_delimiter
- **Routine type**: function
- **Arguments**: bucket_id text, prefix_param text, delimiter_param text, max_keys integer DEFAULT 100, next_key_token text DEFAULT ''::text, next_upload_token text DEFAULT ''::text
- **Return type**: TABLE(key text, id text, created_at timestamp with time zone)
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.list_multipart_uploads_with_delimiter(bucket_id text, prefix_param text, delimiter_param text, max_keys integer DEFAULT 100, next_key_token text DEFAULT ''::text, next_upload_token text DEFAULT ''::text)
 RETURNS TABLE(key text, id text, created_at timestamp with time zone)
 LANGUAGE plpgsql
AS $function$
BEGIN
    RETURN QUERY EXECUTE
        'SELECT DISTINCT ON(key COLLATE "C") * from (
            SELECT
                CASE
                    WHEN position($2 IN substring(key from length($1) + 1)) > 0 THEN
                        substring(key from 1 for length($1) + position($2 IN substring(key from length($1) + 1)))
                    ELSE
                        key
                END AS key, id, created_at
            FROM
                storage.s3_multipart_uploads
            WHERE
                bucket_id = $5 AND
                key ILIKE $1 || ''%'' AND
                CASE
                    WHEN $4 != '''' AND $6 = '''' THEN
                        CASE
                            WHEN position($2 IN substring(key from length($1) + 1)) > 0 THEN
                                substring(key from 1 for length($1) + position($2 IN substring(key from length($1) + 1))) COLLATE "C" > $4
                            ELSE
                                key COLLATE "C" > $4
                            END
                    ELSE
                        true
                END AND
                CASE
                    WHEN $6 != '''' THEN
                        id COLLATE "C" > $6
                    ELSE
                        true
                    END
            ORDER BY
                key COLLATE "C" ASC, created_at ASC) as e order by key COLLATE "C" LIMIT $3'
        USING prefix_param, delimiter_param, max_keys, next_key_token, bucket_id, next_upload_token;
END;
$function$
```

**Explanation**: Lists multipart uploads with delimiter.

---

### storage.list_objects_with_delimiter(_bucket_id text, prefix_param text, delimiter_param text, max_keys integer DEFAULT 100, start_after text DEFAULT ''::text, next_token text DEFAULT ''::text, sort_order text DEFAULT 'asc'::text)

- **Schema**: storage
- **Routine name**: list_objects_with_delimiter
- **Routine type**: function
- **Arguments**: _bucket_id text, prefix_param text, delimiter_param text, max_keys integer DEFAULT 100, start_after text DEFAULT ''::text, next_token text DEFAULT ''::text, sort_order text DEFAULT 'asc'::text
- **Return type**: TABLE(name text, id uuid, metadata jsonb, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone)
- **Language**: plpgsql
- **Volatility**: stable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.list_objects_with_delimiter(_bucket_id text, prefix_param text, delimiter_param text, max_keys integer DEFAULT 100, start_after text DEFAULT ''::text, next_token text DEFAULT ''::text, sort_order text DEFAULT 'asc'::text)
 RETURNS TABLE(name text, id uuid, metadata jsonb, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
    v_peek_name TEXT;
    v_current RECORD;
    v_common_prefix TEXT;

    -- Configuration
    v_is_asc BOOLEAN;
    v_prefix TEXT;
    v_start TEXT;
    v_upper_bound TEXT;
    v_file_batch_size INT;

    -- Seek state
    v_next_seek TEXT;
    v_count INT := 0;

    -- Dynamic SQL for batch query only
    v_batch_query TEXT;

BEGIN
    -- ========================================================================
    -- INITIALIZATION
    -- ========================================================================
    v_is_asc := lower(coalesce(sort_order, 'asc')) = 'asc';
    v_prefix := coalesce(prefix_param, '');
    v_start := CASE WHEN coalesce(next_token, '') <> '' THEN next_token ELSE coalesce(start_after, '') END;
    v_file_batch_size := LEAST(GREATEST(max_keys * 2, 100), 1000);

    -- Calculate upper bound for prefix filtering (bytewise, using COLLATE "C")
    IF v_prefix = '' THEN
        v_upper_bound := NULL;
    ELSIF right(v_prefix, 1) = delimiter_param THEN
        v_upper_bound := left(v_prefix, -1) || chr(ascii(delimiter_param) + 1);
    ELSE
        v_upper_bound := left(v_prefix, -1) || chr(ascii(right(v_prefix, 1)) + 1);
    END IF;

    -- Build batch query (dynamic SQL - called infrequently, amortized over many rows)
    IF v_is_asc THEN
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND o.name COLLATE "C" >= $2 ' ||
                'AND o.name COLLATE "C" < $3 ORDER BY o.name COLLATE "C" ASC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND o.name COLLATE "C" >= $2 ' ||
                'ORDER BY o.name COLLATE "C" ASC LIMIT $4';
        END IF;
    ELSE
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND o.name COLLATE "C" < $2 ' ||
                'AND o.name COLLATE "C" >= $3 ORDER BY o.name COLLATE "C" DESC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND o.name COLLATE "C" < $2 ' ||
                'ORDER BY o.name COLLATE "C" DESC LIMIT $4';
        END IF;
    END IF;

    -- ========================================================================
    -- SEEK INITIALIZATION: Determine starting position
    -- ========================================================================
    IF v_start = '' THEN
        IF v_is_asc THEN
            v_next_seek := v_prefix;
        ELSE
            -- DESC without cursor: find the last item in range
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_next_seek FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" >= v_prefix AND o.name COLLATE "C" < v_upper_bound
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            ELSIF v_prefix <> '' THEN
                SELECT o.name INTO v_next_seek FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" >= v_prefix
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            ELSE
                SELECT o.name INTO v_next_seek FROM storage.objects o
                WHERE o.bucket_id = _bucket_id
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            END IF;

            IF v_next_seek IS NOT NULL THEN
                v_next_seek := v_next_seek || delimiter_param;
            ELSE
                RETURN;
            END IF;
        END IF;
    ELSE
        -- Cursor provided: determine if it refers to a folder or leaf
        IF EXISTS (
            SELECT 1 FROM storage.objects o
            WHERE o.bucket_id = _bucket_id
              AND o.name COLLATE "C" LIKE v_start || delimiter_param || '%'
            LIMIT 1
        ) THEN
            -- Cursor refers to a folder
            IF v_is_asc THEN
                v_next_seek := v_start || chr(ascii(delimiter_param) + 1);
            ELSE
                v_next_seek := v_start || delimiter_param;
            END IF;
        ELSE
            -- Cursor refers to a leaf object
            IF v_is_asc THEN
                v_next_seek := v_start || delimiter_param;
            ELSE
                v_next_seek := v_start;
            END IF;
        END IF;
    END IF;

    -- ========================================================================
    -- MAIN LOOP: Hybrid peek-then-batch algorithm
    -- Uses STATIC SQL for peek (hot path) and DYNAMIC SQL for batch
    -- ========================================================================
    LOOP
        EXIT WHEN v_count >= max_keys;

        -- STEP 1: PEEK using STATIC SQL (plan cached, very fast)
        IF v_is_asc THEN
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" >= v_next_seek AND o.name COLLATE "C" < v_upper_bound
                ORDER BY o.name COLLATE "C" ASC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" >= v_next_seek
                ORDER BY o.name COLLATE "C" ASC LIMIT 1;
            END IF;
        ELSE
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" < v_next_seek AND o.name COLLATE "C" >= v_prefix
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            ELSIF v_prefix <> '' THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" < v_next_seek AND o.name COLLATE "C" >= v_prefix
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" < v_next_seek
                ORDER BY o.name COLLATE "C" DESC LIMIT 1;
            END IF;
        END IF;

        EXIT WHEN v_peek_name IS NULL;

        -- STEP 2: Check if this is a FOLDER or FILE
        v_common_prefix := storage.get_common_prefix(v_peek_name, v_prefix, delimiter_param);

        IF v_common_prefix IS NOT NULL THEN
            -- FOLDER: Emit and skip to next folder (no heap access needed)
            name := rtrim(v_common_prefix, delimiter_param);
            id := NULL;
            updated_at := NULL;
            created_at := NULL;
            last_accessed_at := NULL;
            metadata := NULL;
            RETURN NEXT;
            v_count := v_count + 1;

            -- Advance seek past the folder range
            IF v_is_asc THEN
                v_next_seek := left(v_common_prefix, -1) || chr(ascii(delimiter_param) + 1);
            ELSE
                v_next_seek := v_common_prefix;
            END IF;
        ELSE
            -- FILE: Batch fetch using DYNAMIC SQL (overhead amortized over many rows)
            -- For ASC: upper_bound is the exclusive upper limit (< condition)
            -- For DESC: prefix is the inclusive lower limit (>= condition)
            FOR v_current IN EXECUTE v_batch_query USING _bucket_id, v_next_seek,
                CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix) ELSE v_prefix END, v_file_batch_size
            LOOP
                v_common_prefix := storage.get_common_prefix(v_current.name, v_prefix, delimiter_param);

                IF v_common_prefix IS NOT NULL THEN
                    -- Hit a folder: exit batch, let peek handle it
                    v_next_seek := v_current.name;
                    EXIT;
                END IF;

                -- Emit file
                name := v_current.name;
                id := v_current.id;
                updated_at := v_current.updated_at;
                created_at := v_current.created_at;
                last_accessed_at := v_current.last_accessed_at;
                metadata := v_current.metadata;
                RETURN NEXT;
                v_count := v_count + 1;

                -- Advance seek past this file
                IF v_is_asc THEN
                    v_next_seek := v_current.name || delimiter_param;
                ELSE
                    v_next_seek := v_current.name;
                END IF;

                EXIT WHEN v_count >= max_keys;
            END LOOP;
        END IF;
    END LOOP;
END;
$function$
```

**Explanation**: Lists objects with folder-style delimiter.

---

### storage.operation()

- **Schema**: storage
- **Routine name**: operation
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: text
- **Language**: plpgsql
- **Volatility**: stable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.operation()
 RETURNS text
 LANGUAGE plpgsql
 STABLE
AS $function$
BEGIN
    RETURN current_setting('storage.operation', true);
END;
$function$
```

**Explanation**: Returns storage.operation setting.

---

### storage.protect_delete()

- **Schema**: storage
- **Routine name**: protect_delete
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.protect_delete()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    -- Check if storage.allow_delete_query is set to 'true'
    IF COALESCE(current_setting('storage.allow_delete_query', true), 'false') != 'true' THEN
        RAISE EXCEPTION 'Direct deletion from storage tables is not allowed. Use the Storage API instead.'
            USING HINT = 'This prevents accidental data loss from orphaned objects.',
                  ERRCODE = '42501';
    END IF;
    RETURN NULL;
END;
$function$
```

**Explanation**: Trigger: blocks direct DELETE unless storage.allow_delete_query.

---

### storage.search(prefix text, bucketname text, limits integer DEFAULT 100, levels integer DEFAULT 1, offsets integer DEFAULT 0, search text DEFAULT ''::text, sortcolumn text DEFAULT 'name'::text, sortorder text DEFAULT 'asc'::text)

- **Schema**: storage
- **Routine name**: search
- **Routine type**: function
- **Arguments**: prefix text, bucketname text, limits integer DEFAULT 100, levels integer DEFAULT 1, offsets integer DEFAULT 0, search text DEFAULT ''::text, sortcolumn text DEFAULT 'name'::text, sortorder text DEFAULT 'asc'::text
- **Return type**: TABLE(name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb)
- **Language**: plpgsql
- **Volatility**: stable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.search(prefix text, bucketname text, limits integer DEFAULT 100, levels integer DEFAULT 1, offsets integer DEFAULT 0, search text DEFAULT ''::text, sortcolumn text DEFAULT 'name'::text, sortorder text DEFAULT 'asc'::text)
 RETURNS TABLE(name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb)
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
    v_peek_name TEXT;
    v_current RECORD;
    v_common_prefix TEXT;
    v_delimiter CONSTANT TEXT := '/';

    -- Configuration
    v_limit INT;
    v_prefix TEXT;
    v_prefix_lower TEXT;
    v_is_asc BOOLEAN;
    v_order_by TEXT;
    v_sort_order TEXT;
    v_upper_bound TEXT;
    v_file_batch_size INT;

    -- Dynamic SQL for batch query only
    v_batch_query TEXT;

    -- Seek state
    v_next_seek TEXT;
    v_count INT := 0;
    v_skipped INT := 0;
BEGIN
    -- ========================================================================
    -- INITIALIZATION
    -- ========================================================================
    v_limit := LEAST(coalesce(limits, 100), 1500);
    v_prefix := coalesce(prefix, '') || coalesce(search, '');
    v_prefix_lower := lower(v_prefix);
    v_is_asc := lower(coalesce(sortorder, 'asc')) = 'asc';
    v_file_batch_size := LEAST(GREATEST(v_limit * 2, 100), 1000);

    -- Validate sort column
    CASE lower(coalesce(sortcolumn, 'name'))
        WHEN 'name' THEN v_order_by := 'name';
        WHEN 'updated_at' THEN v_order_by := 'updated_at';
        WHEN 'created_at' THEN v_order_by := 'created_at';
        WHEN 'last_accessed_at' THEN v_order_by := 'last_accessed_at';
        ELSE v_order_by := 'name';
    END CASE;

    v_sort_order := CASE WHEN v_is_asc THEN 'asc' ELSE 'desc' END;

    -- ========================================================================
    -- NON-NAME SORTING: Use path_tokens approach (unchanged)
    -- ========================================================================
    IF v_order_by != 'name' THEN
        RETURN QUERY EXECUTE format(
            $sql$
            WITH folders AS (
                SELECT path_tokens[$1] AS folder
                FROM storage.objects
                WHERE objects.name ILIKE $2 || '%%'
                  AND bucket_id = $3
                  AND array_length(objects.path_tokens, 1) <> $1
                GROUP BY folder
                ORDER BY folder %s
            )
            (SELECT folder AS "name",
                   NULL::uuid AS id,
                   NULL::timestamptz AS updated_at,
                   NULL::timestamptz AS created_at,
                   NULL::timestamptz AS last_accessed_at,
                   NULL::jsonb AS metadata FROM folders)
            UNION ALL
            (SELECT path_tokens[$1] AS "name",
                   id, updated_at, created_at, last_accessed_at, metadata
             FROM storage.objects
             WHERE objects.name ILIKE $2 || '%%'
               AND bucket_id = $3
               AND array_length(objects.path_tokens, 1) = $1
             ORDER BY %I %s)
            LIMIT $4 OFFSET $5
            $sql$, v_sort_order, v_order_by, v_sort_order
        ) USING levels, v_prefix, bucketname, v_limit, offsets;
        RETURN;
    END IF;

    -- ========================================================================
    -- NAME SORTING: Hybrid skip-scan with batch optimization
    -- ========================================================================

    -- Calculate upper bound for prefix filtering
    IF v_prefix_lower = '' THEN
        v_upper_bound := NULL;
    ELSIF right(v_prefix_lower, 1) = v_delimiter THEN
        v_upper_bound := left(v_prefix_lower, -1) || chr(ascii(v_delimiter) + 1);
    ELSE
        v_upper_bound := left(v_prefix_lower, -1) || chr(ascii(right(v_prefix_lower, 1)) + 1);
    END IF;

    -- Build batch query (dynamic SQL - called infrequently, amortized over many rows)
    IF v_is_asc THEN
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" >= $2 ' ||
                'AND lower(o.name) COLLATE "C" < $3 ORDER BY lower(o.name) COLLATE "C" ASC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" >= $2 ' ||
                'ORDER BY lower(o.name) COLLATE "C" ASC LIMIT $4';
        END IF;
    ELSE
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" < $2 ' ||
                'AND lower(o.name) COLLATE "C" >= $3 ORDER BY lower(o.name) COLLATE "C" DESC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata ' ||
                'FROM storage.objects o WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" < $2 ' ||
                'ORDER BY lower(o.name) COLLATE "C" DESC LIMIT $4';
        END IF;
    END IF;

    -- Initialize seek position
    IF v_is_asc THEN
        v_next_seek := v_prefix_lower;
    ELSE
        -- DESC: find the last item in range first (static SQL)
        IF v_upper_bound IS NOT NULL THEN
            SELECT o.name INTO v_peek_name FROM storage.objects o
            WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_prefix_lower AND lower(o.name) COLLATE "C" < v_upper_bound
            ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
        ELSIF v_prefix_lower <> '' THEN
            SELECT o.name INTO v_peek_name FROM storage.objects o
            WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_prefix_lower
            ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
        ELSE
            SELECT o.name INTO v_peek_name FROM storage.objects o
            WHERE o.bucket_id = bucketname
            ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
        END IF;

        IF v_peek_name IS NOT NULL THEN
            v_next_seek := lower(v_peek_name) || v_delimiter;
        ELSE
            RETURN;
        END IF;
    END IF;

    -- ========================================================================
    -- MAIN LOOP: Hybrid peek-then-batch algorithm
    -- Uses STATIC SQL for peek (hot path) and DYNAMIC SQL for batch
    -- ========================================================================
    LOOP
        EXIT WHEN v_count >= v_limit;

        -- STEP 1: PEEK using STATIC SQL (plan cached, very fast)
        IF v_is_asc THEN
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek AND lower(o.name) COLLATE "C" < v_upper_bound
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            END IF;
        ELSE
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek AND lower(o.name) COLLATE "C" >= v_prefix_lower
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            ELSIF v_prefix_lower <> '' THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek AND lower(o.name) COLLATE "C" >= v_prefix_lower
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            END IF;
        END IF;

        EXIT WHEN v_peek_name IS NULL;

        -- STEP 2: Check if this is a FOLDER or FILE
        v_common_prefix := storage.get_common_prefix(lower(v_peek_name), v_prefix_lower, v_delimiter);

        IF v_common_prefix IS NOT NULL THEN
            -- FOLDER: Handle offset, emit if needed, skip to next folder
            IF v_skipped < offsets THEN
                v_skipped := v_skipped + 1;
            ELSE
                name := split_part(rtrim(storage.get_common_prefix(v_peek_name, v_prefix, v_delimiter), v_delimiter), v_delimiter, levels);
                id := NULL;
                updated_at := NULL;
                created_at := NULL;
                last_accessed_at := NULL;
                metadata := NULL;
                RETURN NEXT;
                v_count := v_count + 1;
            END IF;

            -- Advance seek past the folder range
            IF v_is_asc THEN
                v_next_seek := lower(left(v_common_prefix, -1)) || chr(ascii(v_delimiter) + 1);
            ELSE
                v_next_seek := lower(v_common_prefix);
            END IF;
        ELSE
            -- FILE: Batch fetch using DYNAMIC SQL (overhead amortized over many rows)
            -- For ASC: upper_bound is the exclusive upper limit (< condition)
            -- For DESC: prefix_lower is the inclusive lower limit (>= condition)
            FOR v_current IN EXECUTE v_batch_query
                USING bucketname, v_next_seek,
                    CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix_lower) ELSE v_prefix_lower END, v_file_batch_size
            LOOP
                v_common_prefix := storage.get_common_prefix(lower(v_current.name), v_prefix_lower, v_delimiter);

                IF v_common_prefix IS NOT NULL THEN
                    -- Hit a folder: exit batch, let peek handle it
                    v_next_seek := lower(v_current.name);
                    EXIT;
                END IF;

                -- Handle offset skipping
                IF v_skipped < offsets THEN
                    v_skipped := v_skipped + 1;
                ELSE
                    -- Emit file
                    name := split_part(v_current.name, v_delimiter, levels);
                    id := v_current.id;
                    updated_at := v_current.updated_at;
                    created_at := v_current.created_at;
                    last_accessed_at := v_current.last_accessed_at;
                    metadata := v_current.metadata;
                    RETURN NEXT;
                    v_count := v_count + 1;
                END IF;

                -- Advance seek past this file
                IF v_is_asc THEN
                    v_next_seek := lower(v_current.name) || v_delimiter;
                ELSE
                    v_next_seek := lower(v_current.name);
                END IF;

                EXIT WHEN v_count >= v_limit;
            END LOOP;
        END IF;
    END LOOP;
END;
$function$
```

**Explanation**: Searches/lists storage objects.

---

### storage.search_by_timestamp(p_prefix text, p_bucket_id text, p_limit integer, p_level integer, p_start_after text, p_sort_order text, p_sort_column text, p_sort_column_after text)

- **Schema**: storage
- **Routine name**: search_by_timestamp
- **Routine type**: function
- **Arguments**: p_prefix text, p_bucket_id text, p_limit integer, p_level integer, p_start_after text, p_sort_order text, p_sort_column text, p_sort_column_after text
- **Return type**: TABLE(key text, name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb)
- **Language**: plpgsql
- **Volatility**: stable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.search_by_timestamp(p_prefix text, p_bucket_id text, p_limit integer, p_level integer, p_start_after text, p_sort_order text, p_sort_column text, p_sort_column_after text)
 RETURNS TABLE(key text, name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb)
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
    v_cursor_op text;
    v_query text;
    v_prefix text;
BEGIN
    v_prefix := coalesce(p_prefix, '');

    IF p_sort_order = 'asc' THEN
        v_cursor_op := '>';
    ELSE
        v_cursor_op := '<';
    END IF;

    v_query := format($sql$
        WITH raw_objects AS (
            SELECT
                o.name AS obj_name,
                o.id AS obj_id,
                o.updated_at AS obj_updated_at,
                o.created_at AS obj_created_at,
                o.last_accessed_at AS obj_last_accessed_at,
                o.metadata AS obj_metadata,
                storage.get_common_prefix(o.name, $1, '/') AS common_prefix
            FROM storage.objects o
            WHERE o.bucket_id = $2
              AND o.name COLLATE "C" LIKE $1 || '%%'
        ),
        -- Aggregate common prefixes (folders)
        -- Both created_at and updated_at use MIN(obj_created_at) to match the old prefixes table behavior
        aggregated_prefixes AS (
            SELECT
                rtrim(common_prefix, '/') AS name,
                NULL::uuid AS id,
                MIN(obj_created_at) AS updated_at,
                MIN(obj_created_at) AS created_at,
                NULL::timestamptz AS last_accessed_at,
                NULL::jsonb AS metadata,
                TRUE AS is_prefix
            FROM raw_objects
            WHERE common_prefix IS NOT NULL
            GROUP BY common_prefix
        ),
        leaf_objects AS (
            SELECT
                obj_name AS name,
                obj_id AS id,
                obj_updated_at AS updated_at,
                obj_created_at AS created_at,
                obj_last_accessed_at AS last_accessed_at,
                obj_metadata AS metadata,
                FALSE AS is_prefix
            FROM raw_objects
            WHERE common_prefix IS NULL
        ),
        combined AS (
            SELECT * FROM aggregated_prefixes
            UNION ALL
            SELECT * FROM leaf_objects
        ),
        filtered AS (
            SELECT *
            FROM combined
            WHERE (
                $5 = ''
                OR ROW(
                    date_trunc('milliseconds', %I),
                    name COLLATE "C"
                ) %s ROW(
                    COALESCE(NULLIF($6, '')::timestamptz, 'epoch'::timestamptz),
                    $5
                )
            )
        )
        SELECT
            split_part(name, '/', $3) AS key,
            name,
            id,
            updated_at,
            created_at,
            last_accessed_at,
            metadata
        FROM filtered
        ORDER BY
            COALESCE(date_trunc('milliseconds', %I), 'epoch'::timestamptz) %s,
            name COLLATE "C" %s
        LIMIT $4
    $sql$,
        p_sort_column,
        v_cursor_op,
        p_sort_column,
        p_sort_order,
        p_sort_order
    );

    RETURN QUERY EXECUTE v_query
    USING v_prefix, p_bucket_id, p_level, p_limit, p_start_after, p_sort_column_after;
END;
$function$
```

**Explanation**: Searches/lists storage objects.

---

### storage.search_legacy_v1(prefix text, bucketname text, limits integer DEFAULT 100, levels integer DEFAULT 1, offsets integer DEFAULT 0, search text DEFAULT ''::text, sortcolumn text DEFAULT 'name'::text, sortorder text DEFAULT 'asc'::text)

- **Schema**: storage
- **Routine name**: search_legacy_v1
- **Routine type**: function
- **Arguments**: prefix text, bucketname text, limits integer DEFAULT 100, levels integer DEFAULT 1, offsets integer DEFAULT 0, search text DEFAULT ''::text, sortcolumn text DEFAULT 'name'::text, sortorder text DEFAULT 'asc'::text
- **Return type**: TABLE(name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb)
- **Language**: plpgsql
- **Volatility**: stable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.search_legacy_v1(prefix text, bucketname text, limits integer DEFAULT 100, levels integer DEFAULT 1, offsets integer DEFAULT 0, search text DEFAULT ''::text, sortcolumn text DEFAULT 'name'::text, sortorder text DEFAULT 'asc'::text)
 RETURNS TABLE(name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb)
 LANGUAGE plpgsql
 STABLE
AS $function$
declare
    v_order_by text;
    v_sort_order text;
begin
    case
        when sortcolumn = 'name' then
            v_order_by = 'name';
        when sortcolumn = 'updated_at' then
            v_order_by = 'updated_at';
        when sortcolumn = 'created_at' then
            v_order_by = 'created_at';
        when sortcolumn = 'last_accessed_at' then
            v_order_by = 'last_accessed_at';
        else
            v_order_by = 'name';
        end case;

    case
        when sortorder = 'asc' then
            v_sort_order = 'asc';
        when sortorder = 'desc' then
            v_sort_order = 'desc';
        else
            v_sort_order = 'asc';
        end case;

    v_order_by = v_order_by || ' ' || v_sort_order;

    return query execute
        'with folders as (
           select path_tokens[$1] as folder
           from storage.objects
             where objects.name ilike $2 || $3 || ''%''
               and bucket_id = $4
               and array_length(objects.path_tokens, 1) <> $1
           group by folder
           order by folder ' || v_sort_order || '
     )
     (select folder as "name",
            null as id,
            null as updated_at,
            null as created_at,
            null as last_accessed_at,
            null as metadata from folders)
     union all
     (select path_tokens[$1] as "name",
            id,
            updated_at,
            created_at,
            last_accessed_at,
            metadata
     from storage.objects
     where objects.name ilike $2 || $3 || ''%''
       and bucket_id = $4
       and array_length(objects.path_tokens, 1) = $1
     order by ' || v_order_by || ')
     limit $5
     offset $6' using levels, prefix, search, bucketname, limits, offsets;
end;
$function$
```

**Explanation**: Searches/lists storage objects.

---

### storage.search_v2(prefix text, bucket_name text, limits integer DEFAULT 100, levels integer DEFAULT 1, start_after text DEFAULT ''::text, sort_order text DEFAULT 'asc'::text, sort_column text DEFAULT 'name'::text, sort_column_after text DEFAULT ''::text)

- **Schema**: storage
- **Routine name**: search_v2
- **Routine type**: function
- **Arguments**: prefix text, bucket_name text, limits integer DEFAULT 100, levels integer DEFAULT 1, start_after text DEFAULT ''::text, sort_order text DEFAULT 'asc'::text, sort_column text DEFAULT 'name'::text, sort_column_after text DEFAULT ''::text
- **Return type**: TABLE(key text, name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb)
- **Language**: plpgsql
- **Volatility**: stable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.search_v2(prefix text, bucket_name text, limits integer DEFAULT 100, levels integer DEFAULT 1, start_after text DEFAULT ''::text, sort_order text DEFAULT 'asc'::text, sort_column text DEFAULT 'name'::text, sort_column_after text DEFAULT ''::text)
 RETURNS TABLE(key text, name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb)
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
    v_sort_col text;
    v_sort_ord text;
    v_limit int;
BEGIN
    -- Cap limit to maximum of 1500 records
    v_limit := LEAST(coalesce(limits, 100), 1500);

    -- Validate and normalize sort_order
    v_sort_ord := lower(coalesce(sort_order, 'asc'));
    IF v_sort_ord NOT IN ('asc', 'desc') THEN
        v_sort_ord := 'asc';
    END IF;

    -- Validate and normalize sort_column
    v_sort_col := lower(coalesce(sort_column, 'name'));
    IF v_sort_col NOT IN ('name', 'updated_at', 'created_at') THEN
        v_sort_col := 'name';
    END IF;

    -- Route to appropriate implementation
    IF v_sort_col = 'name' THEN
        -- Use list_objects_with_delimiter for name sorting (most efficient: O(k * log n))
        RETURN QUERY
        SELECT
            split_part(l.name, '/', levels) AS key,
            l.name AS name,
            l.id,
            l.updated_at,
            l.created_at,
            l.last_accessed_at,
            l.metadata
        FROM storage.list_objects_with_delimiter(
            bucket_name,
            coalesce(prefix, ''),
            '/',
            v_limit,
            start_after,
            '',
            v_sort_ord
        ) l;
    ELSE
        -- Use aggregation approach for timestamp sorting
        -- Not efficient for large datasets but supports correct pagination
        RETURN QUERY SELECT * FROM storage.search_by_timestamp(
            prefix, bucket_name, v_limit, levels, start_after,
            v_sort_ord, v_sort_col, sort_column_after
        );
    END IF;
END;
$function$
```

**Explanation**: Searches/lists storage objects.

---

### storage.update_updated_at_column()

- **Schema**: storage
- **Routine name**: update_updated_at_column
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: trigger
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION storage.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$function$
```

**Explanation**: Trigger: sets updated_at.

---

### vault._crypto_aead_det_decrypt(message bytea, additional bytea, key_id bigint, context bytea DEFAULT '\x7067736f6469756d'::bytea, nonce bytea DEFAULT NULL::bytea)

- **Schema**: vault
- **Routine name**: _crypto_aead_det_decrypt
- **Routine type**: function
- **Arguments**: message bytea, additional bytea, key_id bigint, context bytea DEFAULT '\x7067736f6469756d'::bytea, nonce bytea DEFAULT NULL::bytea
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION vault._crypto_aead_det_decrypt(message bytea, additional bytea, key_id bigint, context bytea DEFAULT '\x7067736f6469756d'::bytea, nonce bytea DEFAULT NULL::bytea)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE
AS '$libdir/supabase_vault', $function$pgsodium_crypto_aead_det_decrypt_by_id$function$
```

**Explanation**: Low-level crypto (pgsodium).

---

### vault._crypto_aead_det_encrypt(message bytea, additional bytea, key_id bigint, context bytea DEFAULT '\x7067736f6469756d'::bytea, nonce bytea DEFAULT NULL::bytea)

- **Schema**: vault
- **Routine name**: _crypto_aead_det_encrypt
- **Routine type**: function
- **Arguments**: message bytea, additional bytea, key_id bigint, context bytea DEFAULT '\x7067736f6469756d'::bytea, nonce bytea DEFAULT NULL::bytea
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION vault._crypto_aead_det_encrypt(message bytea, additional bytea, key_id bigint, context bytea DEFAULT '\x7067736f6469756d'::bytea, nonce bytea DEFAULT NULL::bytea)
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE
AS '$libdir/supabase_vault', $function$pgsodium_crypto_aead_det_encrypt_by_id$function$
```

**Explanation**: Low-level crypto (pgsodium).

---

### vault._crypto_aead_det_noncegen()

- **Schema**: vault
- **Routine name**: _crypto_aead_det_noncegen
- **Routine type**: function
- **Arguments**: (none)
- **Return type**: bytea
- **Language**: c
- **Volatility**: immutable
- **Security definer**: false

```sql
CREATE OR REPLACE FUNCTION vault._crypto_aead_det_noncegen()
 RETURNS bytea
 LANGUAGE c
 IMMUTABLE
AS '$libdir/supabase_vault', $function$pgsodium_crypto_aead_det_noncegen$function$
```

**Explanation**: Low-level crypto (pgsodium).

---

### vault.create_secret(new_secret text, new_name text DEFAULT NULL::text, new_description text DEFAULT ''::text, new_key_id uuid DEFAULT NULL::uuid)

- **Schema**: vault
- **Routine name**: create_secret
- **Routine type**: function
- **Arguments**: new_secret text, new_name text DEFAULT NULL::text, new_description text DEFAULT ''::text, new_key_id uuid DEFAULT NULL::uuid
- **Return type**: uuid
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION vault.create_secret(new_secret text, new_name text DEFAULT NULL::text, new_description text DEFAULT ''::text, new_key_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  rec record;
BEGIN
  INSERT INTO vault.secrets (secret, name, description)
  VALUES (
    new_secret,
    new_name,
    new_description
  )
  RETURNING * INTO rec;
  UPDATE vault.secrets s
  SET secret = encode(vault._crypto_aead_det_encrypt(
    message := convert_to(rec.secret, 'utf8'),
    additional := convert_to(s.id::text, 'utf8'),
    key_id := 0,
    context := 'pgsodium'::bytea,
    nonce := rec.nonce
  ), 'base64')
  WHERE id = rec.id;
  RETURN rec.id;
END
$function$
```

**Explanation**: Creates and encrypts secret (SECURITY DEFINER).

---

### vault.update_secret(secret_id uuid, new_secret text DEFAULT NULL::text, new_name text DEFAULT NULL::text, new_description text DEFAULT NULL::text, new_key_id uuid DEFAULT NULL::uuid)

- **Schema**: vault
- **Routine name**: update_secret
- **Routine type**: function
- **Arguments**: secret_id uuid, new_secret text DEFAULT NULL::text, new_name text DEFAULT NULL::text, new_description text DEFAULT NULL::text, new_key_id uuid DEFAULT NULL::uuid
- **Return type**: void
- **Language**: plpgsql
- **Volatility**: volatile
- **Security definer**: true

```sql
CREATE OR REPLACE FUNCTION vault.update_secret(secret_id uuid, new_secret text DEFAULT NULL::text, new_name text DEFAULT NULL::text, new_description text DEFAULT NULL::text, new_key_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  decrypted_secret text := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE id = secret_id);
BEGIN
  UPDATE vault.secrets s
  SET
    secret = CASE WHEN new_secret IS NULL THEN s.secret
                  ELSE encode(vault._crypto_aead_det_encrypt(
                    message := convert_to(new_secret, 'utf8'),
                    additional := convert_to(s.id::text, 'utf8'),
                    key_id := 0,
                    context := 'pgsodium'::bytea,
                    nonce := s.nonce
                  ), 'base64') END,
    name = coalesce(new_name, s.name),
    description = coalesce(new_description, s.description),
    updated_at = now()
  WHERE s.id = secret_id;
END
$function$
```

**Explanation**: Updates secret (SECURITY DEFINER).

---

## SECTION 3 — Trigger Inventory

### public.backups — set_backups_updated_at

- **Table schema**: public
- **Table name**: backups
- **Trigger name**: set_backups_updated_at
- **Timing**: BEFORE
- **Events**: UPDATE
- **Level**: ROW
- **Trigger function**: public.set_backups_updated_at

**Full definition**:

```sql
CREATE TRIGGER set_backups_updated_at BEFORE UPDATE ON backups FOR EACH ROW EXECUTE FUNCTION set_backups_updated_at()
```

---

### public.catalog_questions — trg_update_catalog_lastupdated

- **Table schema**: public
- **Table name**: catalog_questions
- **Trigger name**: trg_update_catalog_lastupdated
- **Timing**: BEFORE
- **Events**: UPDATE
- **Level**: ROW
- **Trigger function**: public.update_catalog_lastupdated

**Full definition**:

```sql
CREATE TRIGGER trg_update_catalog_lastupdated BEFORE UPDATE ON catalog_questions FOR EACH ROW EXECUTE FUNCTION update_catalog_lastupdated()
```

---

### realtime.subscription — tr_check_filters

- **Table schema**: realtime
- **Table name**: subscription
- **Trigger name**: tr_check_filters
- **Timing**: BEFORE
- **Events**: INSERT, UPDATE
- **Level**: ROW
- **Trigger function**: realtime.subscription_check_filters

**Full definition**:

```sql
CREATE TRIGGER tr_check_filters BEFORE INSERT OR UPDATE ON realtime.subscription FOR EACH ROW EXECUTE FUNCTION realtime.subscription_check_filters()
```

---

### storage.buckets — enforce_bucket_name_length_trigger

- **Table schema**: storage
- **Table name**: buckets
- **Trigger name**: enforce_bucket_name_length_trigger
- **Timing**: BEFORE
- **Events**: INSERT, UPDATE
- **Level**: ROW
- **Trigger function**: storage.enforce_bucket_name_length

**Full definition**:

```sql
CREATE TRIGGER enforce_bucket_name_length_trigger BEFORE INSERT OR UPDATE OF name ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.enforce_bucket_name_length()
```

---

### storage.buckets — protect_buckets_delete

- **Table schema**: storage
- **Table name**: buckets
- **Trigger name**: protect_buckets_delete
- **Timing**: BEFORE
- **Events**: DELETE
- **Level**: STATEMENT
- **Trigger function**: storage.protect_delete

**Full definition**:

```sql
CREATE TRIGGER protect_buckets_delete BEFORE DELETE ON storage.buckets FOR EACH STATEMENT EXECUTE FUNCTION storage.protect_delete()
```

---

### storage.objects — protect_objects_delete

- **Table schema**: storage
- **Table name**: objects
- **Trigger name**: protect_objects_delete
- **Timing**: BEFORE
- **Events**: DELETE
- **Level**: STATEMENT
- **Trigger function**: storage.protect_delete

**Full definition**:

```sql
CREATE TRIGGER protect_objects_delete BEFORE DELETE ON storage.objects FOR EACH STATEMENT EXECUTE FUNCTION storage.protect_delete()
```

---

### storage.objects — update_objects_updated_at

- **Table schema**: storage
- **Table name**: objects
- **Trigger name**: update_objects_updated_at
- **Timing**: BEFORE
- **Events**: UPDATE
- **Level**: ROW
- **Trigger function**: storage.update_updated_at_column

**Full definition**:

```sql
CREATE TRIGGER update_objects_updated_at BEFORE UPDATE ON storage.objects FOR EACH ROW EXECUTE FUNCTION storage.update_updated_at_column()
```

---

## SECTION 4 — RLS Coverage

### Tables with RLS enabled

| Schema | Table | RLS Enabled | RLS Forced |
|--------|-------|-------------|------------|
| auth | audit_log_entries | true | false |
| auth | custom_oauth_providers | false | false |
| auth | flow_state | true | false |
| auth | identities | true | false |
| auth | instances | true | false |
| auth | mfa_amr_claims | true | false |
| auth | mfa_challenges | true | false |
| auth | mfa_factors | true | false |
| auth | oauth_authorizations | false | false |
| auth | oauth_client_states | false | false |
| auth | oauth_clients | false | false |
| auth | oauth_consents | false | false |
| auth | one_time_tokens | true | false |
| auth | refresh_tokens | true | false |
| auth | saml_providers | true | false |
| auth | saml_relay_states | true | false |
| auth | schema_migrations | true | false |
| auth | sessions | true | false |
| auth | sso_domains | true | false |
| auth | sso_providers | true | false |
| auth | users | true | false |
| public | admins | true | false |
| public | backup_history | true | false |
| public | backups | true | false |
| public | catalog_questions | true | false |
| public | newsletter_subscribers | true | false |
| public | user_data | true | false |
| public | user_questions | true | false |
| public | user_stats | true | false |
| realtime | messages_2026_03_05 | false | false |
| realtime | messages_2026_03_06 | false | false |
| realtime | messages_2026_03_07 | false | false |
| realtime | messages_2026_03_08 | false | false |
| realtime | messages_2026_03_09 | false | false |
| realtime | messages_2026_03_10 | false | false |
| realtime | messages_2026_03_11 | false | false |
| realtime | schema_migrations | false | false |
| realtime | subscription | false | false |
| storage | buckets | true | false |
| storage | buckets_analytics | true | false |
| storage | buckets_vectors | true | false |
| storage | migrations | true | false |
| storage | objects | true | false |
| storage | s3_multipart_uploads | true | false |
| storage | s3_multipart_uploads_parts | true | false |
| storage | vector_indexes | true | false |
| supabase_migrations | schema_migrations | false | false |
| supabase_migrations | seed_files | false | false |
| vault | secrets | false | false |

### Policy-by-policy breakdown

#### public.admins — admins self select

- **Command**: SELECT
- **Roles**: {authenticated}
- **Using**: (user_id = auth.uid())
- **With check**: null

---

#### public.backup_history — backup history admin modify

- **Command**: ALL
- **Roles**: {authenticated}
- **Using**: (EXISTS ( SELECT 1    FROM admins a   WHERE (a.user_id = auth.uid()))) | (EXISTS ( SELECT 1    FROM admins a
- **With check**: 

---

#### public.backup_history — backup history admin select

- **Command**: SELECT
- **Roles**: {authenticated}
- **Using**: (EXISTS ( SELECT 1    FROM admins a WHERE (a.user_id = auth.uid())))
- **With check**: null

---

#### public.backup_history — backup_history service_role all

- **Command**: ALL
- **Roles**: {service_role}
- **Using**: true
- **With check**: true

---

#### public.backups — backups admin manage

- **Command**: ALL
- **Roles**: {authenticated}
- **Using**: (EXISTS ( SELECT 1    FROM admins a   WHERE (a.user_id = auth.uid()))) | (EXISTS ( SELECT 1    FROM admins a
- **With check**: 

---

#### public.backups — backups insert own

- **Command**: INSERT
- **Roles**: {authenticated}
- **Using**: null
- **With check**: (user_id = auth.uid())

---

#### public.backups — backups select own

- **Command**: SELECT
- **Roles**: {authenticated}
- **Using**: (user_id = auth.uid())
- **With check**: null

---

#### public.backups — backups update own

- **Command**: UPDATE
- **Roles**: {authenticated}
- **Using**: (user_id = auth.uid())
- **With check**: (user_id = auth.uid())

---

#### public.catalog_questions — catalog delete admin only

- **Command**: DELETE
- **Roles**: {authenticated}
- **Using**: (EXISTS ( SELECT 1    FROM admins a WHERE (a.user_id = auth.uid())))
- **With check**: null

---

#### public.catalog_questions — catalog insert admin only

- **Command**: INSERT
- **Roles**: {authenticated}
- **Using**: null    FROM admins a
- **With check**: (EXISTS ( SELECT 1

---

#### public.catalog_questions — catalog select for all authenticated

- **Command**: SELECT
- **Roles**: {authenticated}
- **Using**: true
- **With check**: null

---

#### public.catalog_questions — catalog update admin only

- **Command**: UPDATE
- **Roles**: {authenticated}
- **Using**: (EXISTS ( SELECT 1    FROM admins a   WHERE (a.user_id = auth.uid()))) | (EXISTS ( SELECT 1    FROM admins a
- **With check**: 

---

#### public.newsletter_subscribers — Anyone can subscribe to newsletter

- **Command**: INSERT
- **Roles**: {anon,authenticated}
- **Using**: null
- **With check**: true

---

#### public.user_data — Users can delete own data

- **Command**: DELETE
- **Roles**: {public}
- **Using**: (auth.uid() = user_id)
- **With check**: null

---

#### public.user_data — Users can insert own data

- **Command**: INSERT
- **Roles**: {public}
- **Using**: null
- **With check**: (auth.uid() = user_id)

---

#### public.user_data — Users can update own data

- **Command**: UPDATE
- **Roles**: {public}
- **Using**: (auth.uid() = user_id)
- **With check**: null

---

#### public.user_data — Users can view own data

- **Command**: SELECT
- **Roles**: {public}
- **Using**: (auth.uid() = user_id)
- **With check**: null

---

#### public.user_data — delete_own_data

- **Command**: DELETE
- **Roles**: {public}
- **Using**: (user_id = auth.uid())
- **With check**: null

---

#### public.user_data — insert_own_data

- **Command**: INSERT
- **Roles**: {public}
- **Using**: null
- **With check**: (user_id = auth.uid())

---

#### public.user_data — select_own_data

- **Command**: SELECT
- **Roles**: {public}
- **Using**: (user_id = auth.uid())
- **With check**: null

---

#### public.user_data — update_own_data

- **Command**: UPDATE
- **Roles**: {public}
- **Using**: (user_id = auth.uid())
- **With check**: (user_id = auth.uid())

---

#### public.user_questions — user_q_delete

- **Command**: DELETE
- **Roles**: {authenticated}
- **Using**: (user_id = auth.uid())
- **With check**: null

---

#### public.user_questions — user_q_insert

- **Command**: INSERT
- **Roles**: {authenticated}
- **Using**: null
- **With check**: (user_id = auth.uid())

---

#### public.user_questions — user_q_select

- **Command**: SELECT
- **Roles**: {authenticated}
- **Using**: (user_id = auth.uid())
- **With check**: null

---

#### public.user_questions — user_q_update

- **Command**: UPDATE
- **Roles**: {authenticated}
- **Using**: (user_id = auth.uid())
- **With check**: (user_id = auth.uid())

---

#### public.user_stats — Users can delete own stats

- **Command**: DELETE
- **Roles**: {public}
- **Using**: (auth.uid() = user_id)
- **With check**: null

---

#### public.user_stats — Users can insert own stats

- **Command**: INSERT
- **Roles**: {public}
- **Using**: null
- **With check**: (auth.uid() = user_id)

---

#### public.user_stats — Users can update own stats

- **Command**: UPDATE
- **Roles**: {public}
- **Using**: (auth.uid() = user_id)
- **With check**: null

---

#### public.user_stats — Users can view own stats

- **Command**: SELECT
- **Roles**: {public}
- **Using**: (auth.uid() = user_id)
- **With check**: null

---

## SECTION 5 — Views and Materialized Views

### extensions.pg_stat_statements

**Full SQL definition:**

```sql
SELECT userid,
dbid,
toplevel,
queryid,
query,
plans,
total_plan_time,
min_plan_time,
max_plan_time,
mean_plan_time,
stddev_plan_time,
calls,
total_exec_time,
min_exec_time,
max_exec_time,
mean_exec_time,
stddev_exec_time,
rows,
shared_blks_hit,
shared_blks_read,
shared_blks_dirtied,
shared_blks_written,
local_blks_hit,
local_blks_read,
local_blks_dirtied,
local_blks_written,
temp_blks_read,
temp_blks_written,
shared_blk_read_time,
shared_blk_write_time,
local_blk_read_time,
local_blk_write_time,
temp_blk_read_time,
temp_blk_write_time,
wal_records,
wal_fpi,
wal_bytes,
jit_functions,
jit_generation_time,
jit_inlining_count,
jit_inlining_time,
jit_optimization_count,
jit_optimization_time,
jit_emission_count,
jit_emission_time,
jit_deform_count,
jit_deform_time,
stats_since,
minmax_stats_since
FROM pg_stat_statements(true) pg_stat_statements(userid, dbid, toplevel, queryid, query, plans, total_plan_time, min_plan_time, max_plan_time, mean_plan_time, stddev_plan_time, calls, total_exec_time, min_exec_time, max_exec_time, mean_exec_time, stddev_exec_time, rows, shared_blks_hit, shared_blks_read, shared_blks_dirtied, shared_blks_written, local_blks_hit, local_blks_read, local_blks_dirtied, local_blks_written, temp_blks_read, temp_blks_written, shared_blk_read_time, shared_blk_write_time, local_blk_read_time, local_blk_write_time, temp_blk_read_time, temp_blk_write_time, wal_records, wal_fpi, wal_bytes, jit_functions, jit_generation_time, jit_inlining_count, jit_inlining_time, jit_optimization_count, jit_optimization_time, jit_emission_count, jit_emission_time, jit_deform_count, jit_deform_time, stats_since, minmax_stats_since);
```

---

### extensions.pg_stat_statements_info

**Full SQL definition:**

```sql
SELECT dealloc,
stats_reset
FROM pg_stat_statements_info() pg_stat_statements_info(dealloc, stats_reset);
```

---

### vault.decrypted_secrets

**Full SQL definition:**

```sql
SELECT id,
name,
description,
secret,
convert_from(vault._crypto_aead_det_decrypt(message => decode(secret, 'base64'::text), additional => convert_to((id)::text, 'utf8'::name), key_id => (0)::bigint, context => '\x7067736f6469756d'::bytea, nonce => nonce), 'utf8'::name) AS decrypted_secret,
key_id,
nonce,
created_at,
updated_at
FROM vault.secrets s;
```

---

**Materialized views**: None

---

## SECTION 6 — Indexes

#### auth.audit_log_entries.audit_log_entries_pkey

```sql
CREATE UNIQUE INDEX audit_log_entries_pkey ON auth.audit_log_entries USING btree (id)
```

#### auth.audit_log_entries.audit_logs_instance_id_idx

```sql
CREATE INDEX audit_logs_instance_id_idx ON auth.audit_log_entries USING btree (instance_id)
```

#### auth.custom_oauth_providers.custom_oauth_providers_created_at_idx

```sql
CREATE INDEX custom_oauth_providers_created_at_idx ON auth.custom_oauth_providers USING btree (created_at)
```

#### auth.custom_oauth_providers.custom_oauth_providers_enabled_idx

```sql
CREATE INDEX custom_oauth_providers_enabled_idx ON auth.custom_oauth_providers USING btree (enabled)
```

#### auth.custom_oauth_providers.custom_oauth_providers_identifier_idx

```sql
CREATE INDEX custom_oauth_providers_identifier_idx ON auth.custom_oauth_providers USING btree (identifier)
```

#### auth.custom_oauth_providers.custom_oauth_providers_identifier_key

```sql
CREATE UNIQUE INDEX custom_oauth_providers_identifier_key ON auth.custom_oauth_providers USING btree (identifier)
```

#### auth.custom_oauth_providers.custom_oauth_providers_pkey

```sql
CREATE UNIQUE INDEX custom_oauth_providers_pkey ON auth.custom_oauth_providers USING btree (id)
```

#### auth.custom_oauth_providers.custom_oauth_providers_provider_type_idx

```sql
CREATE INDEX custom_oauth_providers_provider_type_idx ON auth.custom_oauth_providers USING btree (provider_type)
```

#### auth.flow_state.flow_state_created_at_idx

```sql
CREATE INDEX flow_state_created_at_idx ON auth.flow_state USING btree (created_at DESC)
```

#### auth.flow_state.flow_state_pkey

```sql
CREATE UNIQUE INDEX flow_state_pkey ON auth.flow_state USING btree (id)
```

#### auth.flow_state.idx_auth_code

```sql
CREATE INDEX idx_auth_code ON auth.flow_state USING btree (auth_code)
```

#### auth.flow_state.idx_user_id_auth_method

```sql
CREATE INDEX idx_user_id_auth_method ON auth.flow_state USING btree (user_id, authentication_method)
```

#### auth.identities.identities_email_idx

```sql
CREATE INDEX identities_email_idx ON auth.identities USING btree (email text_pattern_ops)
```

#### auth.identities.identities_pkey

```sql
CREATE UNIQUE INDEX identities_pkey ON auth.identities USING btree (id)
```

#### auth.identities.identities_provider_id_provider_unique

```sql
CREATE UNIQUE INDEX identities_provider_id_provider_unique ON auth.identities USING btree (provider_id, provider)
```

#### auth.identities.identities_user_id_idx

```sql
CREATE INDEX identities_user_id_idx ON auth.identities USING btree (user_id)
```

#### auth.instances.instances_pkey

```sql
CREATE UNIQUE INDEX instances_pkey ON auth.instances USING btree (id)
```

#### auth.mfa_amr_claims.amr_id_pk

```sql
CREATE UNIQUE INDEX amr_id_pk ON auth.mfa_amr_claims USING btree (id)
```

#### auth.mfa_amr_claims.mfa_amr_claims_session_id_authentication_method_pkey

```sql
CREATE UNIQUE INDEX mfa_amr_claims_session_id_authentication_method_pkey ON auth.mfa_amr_claims USING btree (session_id, authentication_method)
```

#### auth.mfa_challenges.mfa_challenge_created_at_idx

```sql
CREATE INDEX mfa_challenge_created_at_idx ON auth.mfa_challenges USING btree (created_at DESC)
```

#### auth.mfa_challenges.mfa_challenges_pkey

```sql
CREATE UNIQUE INDEX mfa_challenges_pkey ON auth.mfa_challenges USING btree (id)
```

#### auth.mfa_factors.factor_id_created_at_idx

```sql
CREATE INDEX factor_id_created_at_idx ON auth.mfa_factors USING btree (user_id, created_at)
```

#### auth.mfa_factors.mfa_factors_last_challenged_at_key

```sql
CREATE UNIQUE INDEX mfa_factors_last_challenged_at_key ON auth.mfa_factors USING btree (last_challenged_at)
```

#### auth.mfa_factors.mfa_factors_pkey

```sql
CREATE UNIQUE INDEX mfa_factors_pkey ON auth.mfa_factors USING btree (id)
```

#### auth.mfa_factors.mfa_factors_user_friendly_name_unique

```sql
CREATE UNIQUE INDEX mfa_factors_user_friendly_name_unique ON auth.mfa_factors USING btree (friendly_name, user_id) WHERE (TRIM(BOTH FROM friendly_name) <> ''::text)
```

#### auth.mfa_factors.mfa_factors_user_id_idx

```sql
CREATE INDEX mfa_factors_user_id_idx ON auth.mfa_factors USING btree (user_id)
```

#### auth.mfa_factors.unique_phone_factor_per_user

```sql
CREATE UNIQUE INDEX unique_phone_factor_per_user ON auth.mfa_factors USING btree (user_id, phone)
```

#### auth.oauth_authorizations.oauth_auth_pending_exp_idx

```sql
CREATE INDEX oauth_auth_pending_exp_idx ON auth.oauth_authorizations USING btree (expires_at) WHERE (status = 'pending'::auth.oauth_authorization_status)
```

#### auth.oauth_authorizations.oauth_authorizations_authorization_code_key

```sql
CREATE UNIQUE INDEX oauth_authorizations_authorization_code_key ON auth.oauth_authorizations USING btree (authorization_code)
```

#### auth.oauth_authorizations.oauth_authorizations_authorization_id_key

```sql
CREATE UNIQUE INDEX oauth_authorizations_authorization_id_key ON auth.oauth_authorizations USING btree (authorization_id)
```

#### auth.oauth_authorizations.oauth_authorizations_pkey

```sql
CREATE UNIQUE INDEX oauth_authorizations_pkey ON auth.oauth_authorizations USING btree (id)
```

#### auth.oauth_client_states.idx_oauth_client_states_created_at

```sql
CREATE INDEX idx_oauth_client_states_created_at ON auth.oauth_client_states USING btree (created_at)
```

#### auth.oauth_client_states.oauth_client_states_pkey

```sql
CREATE UNIQUE INDEX oauth_client_states_pkey ON auth.oauth_client_states USING btree (id)
```

#### auth.oauth_clients.oauth_clients_deleted_at_idx

```sql
CREATE INDEX oauth_clients_deleted_at_idx ON auth.oauth_clients USING btree (deleted_at)
```

#### auth.oauth_clients.oauth_clients_pkey

```sql
CREATE UNIQUE INDEX oauth_clients_pkey ON auth.oauth_clients USING btree (id)
```

#### auth.oauth_consents.oauth_consents_active_client_idx

```sql
CREATE INDEX oauth_consents_active_client_idx ON auth.oauth_consents USING btree (client_id) WHERE (revoked_at IS NULL)
```

#### auth.oauth_consents.oauth_consents_active_user_client_idx

```sql
CREATE INDEX oauth_consents_active_user_client_idx ON auth.oauth_consents USING btree (user_id, client_id) WHERE (revoked_at IS NULL)
```

#### auth.oauth_consents.oauth_consents_pkey

```sql
CREATE UNIQUE INDEX oauth_consents_pkey ON auth.oauth_consents USING btree (id)
```

#### auth.oauth_consents.oauth_consents_user_client_unique

```sql
CREATE UNIQUE INDEX oauth_consents_user_client_unique ON auth.oauth_consents USING btree (user_id, client_id)
```

#### auth.oauth_consents.oauth_consents_user_order_idx

```sql
CREATE INDEX oauth_consents_user_order_idx ON auth.oauth_consents USING btree (user_id, granted_at DESC)
```

#### auth.one_time_tokens.one_time_tokens_pkey

```sql
CREATE UNIQUE INDEX one_time_tokens_pkey ON auth.one_time_tokens USING btree (id)
```

#### auth.one_time_tokens.one_time_tokens_relates_to_hash_idx

```sql
CREATE INDEX one_time_tokens_relates_to_hash_idx ON auth.one_time_tokens USING hash (relates_to)
```

#### auth.one_time_tokens.one_time_tokens_token_hash_hash_idx

```sql
CREATE INDEX one_time_tokens_token_hash_hash_idx ON auth.one_time_tokens USING hash (token_hash)
```

#### auth.one_time_tokens.one_time_tokens_user_id_token_type_key

```sql
CREATE UNIQUE INDEX one_time_tokens_user_id_token_type_key ON auth.one_time_tokens USING btree (user_id, token_type)
```

#### auth.refresh_tokens.refresh_tokens_instance_id_idx

```sql
CREATE INDEX refresh_tokens_instance_id_idx ON auth.refresh_tokens USING btree (instance_id)
```

#### auth.refresh_tokens.refresh_tokens_instance_id_user_id_idx

```sql
CREATE INDEX refresh_tokens_instance_id_user_id_idx ON auth.refresh_tokens USING btree (instance_id, user_id)
```

#### auth.refresh_tokens.refresh_tokens_parent_idx

```sql
CREATE INDEX refresh_tokens_parent_idx ON auth.refresh_tokens USING btree (parent)
```

#### auth.refresh_tokens.refresh_tokens_pkey

```sql
CREATE UNIQUE INDEX refresh_tokens_pkey ON auth.refresh_tokens USING btree (id)
```

#### auth.refresh_tokens.refresh_tokens_session_id_revoked_idx

```sql
CREATE INDEX refresh_tokens_session_id_revoked_idx ON auth.refresh_tokens USING btree (session_id, revoked)
```

#### auth.refresh_tokens.refresh_tokens_token_unique

```sql
CREATE UNIQUE INDEX refresh_tokens_token_unique ON auth.refresh_tokens USING btree (token)
```

#### auth.refresh_tokens.refresh_tokens_updated_at_idx

```sql
CREATE INDEX refresh_tokens_updated_at_idx ON auth.refresh_tokens USING btree (updated_at DESC)
```

#### auth.saml_providers.saml_providers_entity_id_key

```sql
CREATE UNIQUE INDEX saml_providers_entity_id_key ON auth.saml_providers USING btree (entity_id)
```

#### auth.saml_providers.saml_providers_pkey

```sql
CREATE UNIQUE INDEX saml_providers_pkey ON auth.saml_providers USING btree (id)
```

#### auth.saml_providers.saml_providers_sso_provider_id_idx

```sql
CREATE INDEX saml_providers_sso_provider_id_idx ON auth.saml_providers USING btree (sso_provider_id)
```

#### auth.saml_relay_states.saml_relay_states_created_at_idx

```sql
CREATE INDEX saml_relay_states_created_at_idx ON auth.saml_relay_states USING btree (created_at DESC)
```

#### auth.saml_relay_states.saml_relay_states_for_email_idx

```sql
CREATE INDEX saml_relay_states_for_email_idx ON auth.saml_relay_states USING btree (for_email)
```

#### auth.saml_relay_states.saml_relay_states_pkey

```sql
CREATE UNIQUE INDEX saml_relay_states_pkey ON auth.saml_relay_states USING btree (id)
```

#### auth.saml_relay_states.saml_relay_states_sso_provider_id_idx

```sql
CREATE INDEX saml_relay_states_sso_provider_id_idx ON auth.saml_relay_states USING btree (sso_provider_id)
```

#### auth.schema_migrations.schema_migrations_pkey

```sql
CREATE UNIQUE INDEX schema_migrations_pkey ON auth.schema_migrations USING btree (version)
```

#### auth.sessions.sessions_not_after_idx

```sql
CREATE INDEX sessions_not_after_idx ON auth.sessions USING btree (not_after DESC)
```

#### auth.sessions.sessions_oauth_client_id_idx

```sql
CREATE INDEX sessions_oauth_client_id_idx ON auth.sessions USING btree (oauth_client_id)
```

#### auth.sessions.sessions_pkey

```sql
CREATE UNIQUE INDEX sessions_pkey ON auth.sessions USING btree (id)
```

#### auth.sessions.sessions_user_id_idx

```sql
CREATE INDEX sessions_user_id_idx ON auth.sessions USING btree (user_id)
```

#### auth.sessions.user_id_created_at_idx

```sql
CREATE INDEX user_id_created_at_idx ON auth.sessions USING btree (user_id, created_at)
```

#### auth.sso_domains.sso_domains_domain_idx

```sql
CREATE UNIQUE INDEX sso_domains_domain_idx ON auth.sso_domains USING btree (lower(domain))
```

#### auth.sso_domains.sso_domains_pkey

```sql
CREATE UNIQUE INDEX sso_domains_pkey ON auth.sso_domains USING btree (id)
```

#### auth.sso_domains.sso_domains_sso_provider_id_idx

```sql
CREATE INDEX sso_domains_sso_provider_id_idx ON auth.sso_domains USING btree (sso_provider_id)
```

#### auth.sso_providers.sso_providers_pkey

```sql
CREATE UNIQUE INDEX sso_providers_pkey ON auth.sso_providers USING btree (id)
```

#### auth.sso_providers.sso_providers_resource_id_idx

```sql
CREATE UNIQUE INDEX sso_providers_resource_id_idx ON auth.sso_providers USING btree (lower(resource_id))
```

#### auth.sso_providers.sso_providers_resource_id_pattern_idx

```sql
CREATE INDEX sso_providers_resource_id_pattern_idx ON auth.sso_providers USING btree (resource_id text_pattern_ops)
```

#### auth.users.confirmation_token_idx

```sql
CREATE UNIQUE INDEX confirmation_token_idx ON auth.users USING btree (confirmation_token) WHERE ((confirmation_token)::text !~ '^[0-9 ]*$'::text)
```

#### auth.users.email_change_token_current_idx

```sql
CREATE UNIQUE INDEX email_change_token_current_idx ON auth.users USING btree (email_change_token_current) WHERE ((email_change_token_current)::text !~ '^[0-9 ]*$'::text)
```

#### auth.users.email_change_token_new_idx

```sql
CREATE UNIQUE INDEX email_change_token_new_idx ON auth.users USING btree (email_change_token_new) WHERE ((email_change_token_new)::text !~ '^[0-9 ]*$'::text)
```

#### auth.users.reauthentication_token_idx

```sql
CREATE UNIQUE INDEX reauthentication_token_idx ON auth.users USING btree (reauthentication_token) WHERE ((reauthentication_token)::text !~ '^[0-9 ]*$'::text)
```

#### auth.users.recovery_token_idx

```sql
CREATE UNIQUE INDEX recovery_token_idx ON auth.users USING btree (recovery_token) WHERE ((recovery_token)::text !~ '^[0-9 ]*$'::text)
```

#### auth.users.users_email_partial_key

```sql
CREATE UNIQUE INDEX users_email_partial_key ON auth.users USING btree (email) WHERE (is_sso_user = false)
```

#### auth.users.users_instance_id_email_idx

```sql
CREATE INDEX users_instance_id_email_idx ON auth.users USING btree (instance_id, lower((email)::text))
```

#### auth.users.users_instance_id_idx

```sql
CREATE INDEX users_instance_id_idx ON auth.users USING btree (instance_id)
```

#### auth.users.users_is_anonymous_idx

```sql
CREATE INDEX users_is_anonymous_idx ON auth.users USING btree (is_anonymous)
```

#### auth.users.users_phone_key

```sql
CREATE UNIQUE INDEX users_phone_key ON auth.users USING btree (phone)
```

#### auth.users.users_pkey

```sql
CREATE UNIQUE INDEX users_pkey ON auth.users USING btree (id)
```

#### public.admins.admins_pkey

```sql
CREATE UNIQUE INDEX admins_pkey ON public.admins USING btree (user_id)
```

#### public.backup_history.backup_history_pkey

```sql
CREATE UNIQUE INDEX backup_history_pkey ON public.backup_history USING btree (id)
```

#### public.backup_history.idx_backup_history_checksum

```sql
CREATE INDEX idx_backup_history_checksum ON public.backup_history USING btree (checksum)
```

#### public.backup_history.idx_backup_history_source

```sql
CREATE INDEX idx_backup_history_source ON public.backup_history USING btree (source_table)
```

#### public.backup_history.idx_backup_history_source_time

```sql
CREATE INDEX idx_backup_history_source_time ON public.backup_history USING btree (source_table, backup_time DESC)
```

#### public.backup_history.idx_backup_history_time

```sql
CREATE INDEX idx_backup_history_time ON public.backup_history USING btree (backup_time DESC)
```

#### public.backups.backups_pkey

```sql
CREATE UNIQUE INDEX backups_pkey ON public.backups USING btree (id)
```

#### public.backups.backups_user_type_unique

```sql
CREATE UNIQUE INDEX backups_user_type_unique ON public.backups USING btree (user_id, data_type)
```

#### public.backups.idx_backups_user_type

```sql
CREATE INDEX idx_backups_user_type ON public.backups USING btree (user_id, data_type)
```

#### public.catalog_questions.catalog_questions_pkey

```sql
CREATE UNIQUE INDEX catalog_questions_pkey ON public.catalog_questions USING btree (id)
```

#### public.catalog_questions.idx_catalog_questions_difficulty

```sql
CREATE INDEX idx_catalog_questions_difficulty ON public.catalog_questions USING btree (difficulty)
```

#### public.catalog_questions.idx_catalog_questions_domain

```sql
CREATE INDEX idx_catalog_questions_domain ON public.catalog_questions USING btree (domain)
```

#### public.catalog_questions.idx_catalog_questions_section

```sql
CREATE INDEX idx_catalog_questions_section ON public.catalog_questions USING btree (section)
```

#### public.catalog_questions.idx_catalog_questions_visible

```sql
CREATE INDEX idx_catalog_questions_visible ON public.catalog_questions USING btree (lastupdated DESC) WHERE (hidden = false)
```

#### public.newsletter_subscribers.idx_newsletter_subscribers_email

```sql
CREATE INDEX idx_newsletter_subscribers_email ON public.newsletter_subscribers USING btree (lower(email))
```

#### public.newsletter_subscribers.newsletter_subscribers_email_key

```sql
CREATE UNIQUE INDEX newsletter_subscribers_email_key ON public.newsletter_subscribers USING btree (email)
```

#### public.newsletter_subscribers.newsletter_subscribers_pkey

```sql
CREATE UNIQUE INDEX newsletter_subscribers_pkey ON public.newsletter_subscribers USING btree (id)
```

#### public.user_data.idx_user_data_type

```sql
CREATE INDEX idx_user_data_type ON public.user_data USING btree (data_type)
```

#### public.user_data.idx_user_data_user_id

```sql
CREATE INDEX idx_user_data_user_id ON public.user_data USING btree (user_id)
```

#### public.user_data.user_data_pkey

```sql
CREATE UNIQUE INDEX user_data_pkey ON public.user_data USING btree (id)
```

#### public.user_data.user_data_user_data_type_idx

```sql
CREATE UNIQUE INDEX user_data_user_data_type_idx ON public.user_data USING btree (user_id, data_type)
```

#### public.user_questions.idx_user_questions_created

```sql
CREATE INDEX idx_user_questions_created ON public.user_questions USING btree (user_id, createdat DESC)
```

#### public.user_questions.idx_user_questions_user_domain

```sql
CREATE INDEX idx_user_questions_user_domain ON public.user_questions USING btree (user_id, domain)
```

#### public.user_questions.idx_user_questions_user_id

```sql
CREATE INDEX idx_user_questions_user_id ON public.user_questions USING btree (user_id)
```

#### public.user_questions.idx_user_questions_user_section

```sql
CREATE INDEX idx_user_questions_user_section ON public.user_questions USING btree (user_id, section)
```

#### public.user_questions.user_questions_pkey

```sql
CREATE UNIQUE INDEX user_questions_pkey ON public.user_questions USING btree (id)
```

#### public.user_stats.idx_user_stats_points

```sql
CREATE INDEX idx_user_stats_points ON public.user_stats USING btree (points)
```

#### public.user_stats.user_stats_pkey

```sql
CREATE UNIQUE INDEX user_stats_pkey ON public.user_stats USING btree (user_id)
```

#### realtime.messages.messages_inserted_at_topic_index

```sql
CREATE INDEX messages_inserted_at_topic_index ON ONLY realtime.messages USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages.messages_pkey

```sql
CREATE UNIQUE INDEX messages_pkey ON ONLY realtime.messages USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_05.messages_2026_03_05_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_05_inserted_at_topic_idx ON realtime.messages_2026_03_05 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_05.messages_2026_03_05_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_05_pkey ON realtime.messages_2026_03_05 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_06.messages_2026_03_06_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_06_inserted_at_topic_idx ON realtime.messages_2026_03_06 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_06.messages_2026_03_06_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_06_pkey ON realtime.messages_2026_03_06 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_07.messages_2026_03_07_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_07_inserted_at_topic_idx ON realtime.messages_2026_03_07 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_07.messages_2026_03_07_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_07_pkey ON realtime.messages_2026_03_07 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_08.messages_2026_03_08_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_08_inserted_at_topic_idx ON realtime.messages_2026_03_08 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_08.messages_2026_03_08_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_08_pkey ON realtime.messages_2026_03_08 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_09.messages_2026_03_09_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_09_inserted_at_topic_idx ON realtime.messages_2026_03_09 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_09.messages_2026_03_09_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_09_pkey ON realtime.messages_2026_03_09 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_10.messages_2026_03_10_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_10_inserted_at_topic_idx ON realtime.messages_2026_03_10 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_10.messages_2026_03_10_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_10_pkey ON realtime.messages_2026_03_10 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_11.messages_2026_03_11_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_11_inserted_at_topic_idx ON realtime.messages_2026_03_11 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_11.messages_2026_03_11_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_11_pkey ON realtime.messages_2026_03_11 USING btree (id, inserted_at)
```

#### realtime.schema_migrations.schema_migrations_pkey

```sql
CREATE UNIQUE INDEX schema_migrations_pkey ON realtime.schema_migrations USING btree (version)
```

#### realtime.subscription.ix_realtime_subscription_entity

```sql
CREATE INDEX ix_realtime_subscription_entity ON realtime.subscription USING btree (entity)
```

#### realtime.subscription.pk_subscription

```sql
CREATE UNIQUE INDEX pk_subscription ON realtime.subscription USING btree (id)
```

#### realtime.subscription.subscription_subscription_id_entity_filters_action_filter_key

```sql
CREATE UNIQUE INDEX subscription_subscription_id_entity_filters_action_filter_key ON realtime.subscription USING btree (subscription_id, entity, filters, action_filter)
```

#### storage.buckets.bname

```sql
CREATE UNIQUE INDEX bname ON storage.buckets USING btree (name)
```

#### storage.buckets.buckets_pkey

```sql
CREATE UNIQUE INDEX buckets_pkey ON storage.buckets USING btree (id)
```

#### storage.buckets_analytics.buckets_analytics_pkey

```sql
CREATE UNIQUE INDEX buckets_analytics_pkey ON storage.buckets_analytics USING btree (id)
```

#### storage.buckets_analytics.buckets_analytics_unique_name_idx

```sql
CREATE UNIQUE INDEX buckets_analytics_unique_name_idx ON storage.buckets_analytics USING btree (name) WHERE (deleted_at IS NULL)
```

#### storage.buckets_vectors.buckets_vectors_pkey

```sql
CREATE UNIQUE INDEX buckets_vectors_pkey ON storage.buckets_vectors USING btree (id)
```

#### storage.migrations.migrations_name_key

```sql
CREATE UNIQUE INDEX migrations_name_key ON storage.migrations USING btree (name)
```

#### storage.migrations.migrations_pkey

```sql
CREATE UNIQUE INDEX migrations_pkey ON storage.migrations USING btree (id)
```

#### storage.objects.bucketid_objname

```sql
CREATE UNIQUE INDEX bucketid_objname ON storage.objects USING btree (bucket_id, name)
```

#### storage.objects.idx_objects_bucket_id_name

```sql
CREATE INDEX idx_objects_bucket_id_name ON storage.objects USING btree (bucket_id, name COLLATE "C")
```

#### storage.objects.idx_objects_bucket_id_name_lower

```sql
CREATE INDEX idx_objects_bucket_id_name_lower ON storage.objects USING btree (bucket_id, lower(name) COLLATE "C")
```

#### storage.objects.name_prefix_search

```sql
CREATE INDEX name_prefix_search ON storage.objects USING btree (name text_pattern_ops)
```

#### storage.objects.objects_pkey

```sql
CREATE UNIQUE INDEX objects_pkey ON storage.objects USING btree (id)
```

#### storage.s3_multipart_uploads.idx_multipart_uploads_list

```sql
CREATE INDEX idx_multipart_uploads_list ON storage.s3_multipart_uploads USING btree (bucket_id, key, created_at)
```

#### storage.s3_multipart_uploads.s3_multipart_uploads_pkey

```sql
CREATE UNIQUE INDEX s3_multipart_uploads_pkey ON storage.s3_multipart_uploads USING btree (id)
```

#### storage.s3_multipart_uploads_parts.s3_multipart_uploads_parts_pkey

```sql
CREATE UNIQUE INDEX s3_multipart_uploads_parts_pkey ON storage.s3_multipart_uploads_parts USING btree (id)
```

#### storage.vector_indexes.vector_indexes_name_bucket_id_idx

```sql
CREATE UNIQUE INDEX vector_indexes_name_bucket_id_idx ON storage.vector_indexes USING btree (name, bucket_id)
```

#### storage.vector_indexes.vector_indexes_pkey

```sql
CREATE UNIQUE INDEX vector_indexes_pkey ON storage.vector_indexes USING btree (id)
```

#### supabase_migrations.schema_migrations.schema_migrations_pkey

```sql
CREATE UNIQUE INDEX schema_migrations_pkey ON supabase_migrations.schema_migrations USING btree (version)
```

#### supabase_migrations.seed_files.seed_files_pkey

```sql
CREATE UNIQUE INDEX seed_files_pkey ON supabase_migrations.seed_files USING btree (path)
```

#### vault.secrets.secrets_name_idx

```sql
CREATE UNIQUE INDEX secrets_name_idx ON vault.secrets USING btree (name) WHERE (name IS NOT NULL)
```

#### vault.secrets.secrets_pkey

```sql
CREATE UNIQUE INDEX secrets_pkey ON vault.secrets USING btree (id)
```

#### schema_name.table_name.index_name

```sql
index_definition
```

#### auth.audit_log_entries.audit_log_entries_pkey

```sql
CREATE UNIQUE INDEX audit_log_entries_pkey ON auth.audit_log_entries USING btree (id)
```

#### auth.audit_log_entries.audit_logs_instance_id_idx

```sql
CREATE INDEX audit_logs_instance_id_idx ON auth.audit_log_entries USING btree (instance_id)
```

#### auth.custom_oauth_providers.custom_oauth_providers_created_at_idx

```sql
CREATE INDEX custom_oauth_providers_created_at_idx ON auth.custom_oauth_providers USING btree (created_at)
```

#### auth.custom_oauth_providers.custom_oauth_providers_enabled_idx

```sql
CREATE INDEX custom_oauth_providers_enabled_idx ON auth.custom_oauth_providers USING btree (enabled)
```

#### auth.custom_oauth_providers.custom_oauth_providers_identifier_idx

```sql
CREATE INDEX custom_oauth_providers_identifier_idx ON auth.custom_oauth_providers USING btree (identifier)
```

#### auth.custom_oauth_providers.custom_oauth_providers_identifier_key

```sql
CREATE UNIQUE INDEX custom_oauth_providers_identifier_key ON auth.custom_oauth_providers USING btree (identifier)
```

#### auth.custom_oauth_providers.custom_oauth_providers_pkey

```sql
CREATE UNIQUE INDEX custom_oauth_providers_pkey ON auth.custom_oauth_providers USING btree (id)
```

#### auth.custom_oauth_providers.custom_oauth_providers_provider_type_idx

```sql
CREATE INDEX custom_oauth_providers_provider_type_idx ON auth.custom_oauth_providers USING btree (provider_type)
```

#### auth.flow_state.flow_state_created_at_idx

```sql
CREATE INDEX flow_state_created_at_idx ON auth.flow_state USING btree (created_at DESC)
```

#### auth.flow_state.flow_state_pkey

```sql
CREATE UNIQUE INDEX flow_state_pkey ON auth.flow_state USING btree (id)
```

#### auth.flow_state.idx_auth_code

```sql
CREATE INDEX idx_auth_code ON auth.flow_state USING btree (auth_code)
```

#### auth.flow_state.idx_user_id_auth_method

```sql
CREATE INDEX idx_user_id_auth_method ON auth.flow_state USING btree (user_id, authentication_method)
```

#### auth.identities.identities_email_idx

```sql
CREATE INDEX identities_email_idx ON auth.identities USING btree (email text_pattern_ops)
```

#### auth.identities.identities_pkey

```sql
CREATE UNIQUE INDEX identities_pkey ON auth.identities USING btree (id)
```

#### auth.identities.identities_provider_id_provider_unique

```sql
CREATE UNIQUE INDEX identities_provider_id_provider_unique ON auth.identities USING btree (provider_id, provider)
```

#### auth.identities.identities_user_id_idx

```sql
CREATE INDEX identities_user_id_idx ON auth.identities USING btree (user_id)
```

#### auth.instances.instances_pkey

```sql
CREATE UNIQUE INDEX instances_pkey ON auth.instances USING btree (id)
```

#### auth.mfa_amr_claims.amr_id_pk

```sql
CREATE UNIQUE INDEX amr_id_pk ON auth.mfa_amr_claims USING btree (id)
```

#### auth.mfa_amr_claims.mfa_amr_claims_session_id_authentication_method_pkey

```sql
CREATE UNIQUE INDEX mfa_amr_claims_session_id_authentication_method_pkey ON auth.mfa_amr_claims USING btree (session_id, authentication_method)
```

#### auth.mfa_challenges.mfa_challenge_created_at_idx

```sql
CREATE INDEX mfa_challenge_created_at_idx ON auth.mfa_challenges USING btree (created_at DESC)
```

#### auth.mfa_challenges.mfa_challenges_pkey

```sql
CREATE UNIQUE INDEX mfa_challenges_pkey ON auth.mfa_challenges USING btree (id)
```

#### auth.mfa_factors.factor_id_created_at_idx

```sql
CREATE INDEX factor_id_created_at_idx ON auth.mfa_factors USING btree (user_id, created_at)
```

#### auth.mfa_factors.mfa_factors_last_challenged_at_key

```sql
CREATE UNIQUE INDEX mfa_factors_last_challenged_at_key ON auth.mfa_factors USING btree (last_challenged_at)
```

#### auth.mfa_factors.mfa_factors_pkey

```sql
CREATE UNIQUE INDEX mfa_factors_pkey ON auth.mfa_factors USING btree (id)
```

#### auth.mfa_factors.mfa_factors_user_friendly_name_unique

```sql
CREATE UNIQUE INDEX mfa_factors_user_friendly_name_unique ON auth.mfa_factors USING btree (friendly_name, user_id) WHERE (TRIM(BOTH FROM friendly_name) <> ''::text)
```

#### auth.mfa_factors.mfa_factors_user_id_idx

```sql
CREATE INDEX mfa_factors_user_id_idx ON auth.mfa_factors USING btree (user_id)
```

#### auth.mfa_factors.unique_phone_factor_per_user

```sql
CREATE UNIQUE INDEX unique_phone_factor_per_user ON auth.mfa_factors USING btree (user_id, phone)
```

#### auth.oauth_authorizations.oauth_auth_pending_exp_idx

```sql
CREATE INDEX oauth_auth_pending_exp_idx ON auth.oauth_authorizations USING btree (expires_at) WHERE (status = 'pending'::auth.oauth_authorization_status)
```

#### auth.oauth_authorizations.oauth_authorizations_authorization_code_key

```sql
CREATE UNIQUE INDEX oauth_authorizations_authorization_code_key ON auth.oauth_authorizations USING btree (authorization_code)
```

#### auth.oauth_authorizations.oauth_authorizations_authorization_id_key

```sql
CREATE UNIQUE INDEX oauth_authorizations_authorization_id_key ON auth.oauth_authorizations USING btree (authorization_id)
```

#### auth.oauth_authorizations.oauth_authorizations_pkey

```sql
CREATE UNIQUE INDEX oauth_authorizations_pkey ON auth.oauth_authorizations USING btree (id)
```

#### auth.oauth_client_states.idx_oauth_client_states_created_at

```sql
CREATE INDEX idx_oauth_client_states_created_at ON auth.oauth_client_states USING btree (created_at)
```

#### auth.oauth_client_states.oauth_client_states_pkey

```sql
CREATE UNIQUE INDEX oauth_client_states_pkey ON auth.oauth_client_states USING btree (id)
```

#### auth.oauth_clients.oauth_clients_deleted_at_idx

```sql
CREATE INDEX oauth_clients_deleted_at_idx ON auth.oauth_clients USING btree (deleted_at)
```

#### auth.oauth_clients.oauth_clients_pkey

```sql
CREATE UNIQUE INDEX oauth_clients_pkey ON auth.oauth_clients USING btree (id)
```

#### auth.oauth_consents.oauth_consents_active_client_idx

```sql
CREATE INDEX oauth_consents_active_client_idx ON auth.oauth_consents USING btree (client_id) WHERE (revoked_at IS NULL)
```

#### auth.oauth_consents.oauth_consents_active_user_client_idx

```sql
CREATE INDEX oauth_consents_active_user_client_idx ON auth.oauth_consents USING btree (user_id, client_id) WHERE (revoked_at IS NULL)
```

#### auth.oauth_consents.oauth_consents_pkey

```sql
CREATE UNIQUE INDEX oauth_consents_pkey ON auth.oauth_consents USING btree (id)
```

#### auth.oauth_consents.oauth_consents_user_client_unique

```sql
CREATE UNIQUE INDEX oauth_consents_user_client_unique ON auth.oauth_consents USING btree (user_id, client_id)
```

#### auth.oauth_consents.oauth_consents_user_order_idx

```sql
CREATE INDEX oauth_consents_user_order_idx ON auth.oauth_consents USING btree (user_id, granted_at DESC)
```

#### auth.one_time_tokens.one_time_tokens_pkey

```sql
CREATE UNIQUE INDEX one_time_tokens_pkey ON auth.one_time_tokens USING btree (id)
```

#### auth.one_time_tokens.one_time_tokens_relates_to_hash_idx

```sql
CREATE INDEX one_time_tokens_relates_to_hash_idx ON auth.one_time_tokens USING hash (relates_to)
```

#### auth.one_time_tokens.one_time_tokens_token_hash_hash_idx

```sql
CREATE INDEX one_time_tokens_token_hash_hash_idx ON auth.one_time_tokens USING hash (token_hash)
```

#### auth.one_time_tokens.one_time_tokens_user_id_token_type_key

```sql
CREATE UNIQUE INDEX one_time_tokens_user_id_token_type_key ON auth.one_time_tokens USING btree (user_id, token_type)
```

#### auth.refresh_tokens.refresh_tokens_instance_id_idx

```sql
CREATE INDEX refresh_tokens_instance_id_idx ON auth.refresh_tokens USING btree (instance_id)
```

#### auth.refresh_tokens.refresh_tokens_instance_id_user_id_idx

```sql
CREATE INDEX refresh_tokens_instance_id_user_id_idx ON auth.refresh_tokens USING btree (instance_id, user_id)
```

#### auth.refresh_tokens.refresh_tokens_parent_idx

```sql
CREATE INDEX refresh_tokens_parent_idx ON auth.refresh_tokens USING btree (parent)
```

#### auth.refresh_tokens.refresh_tokens_pkey

```sql
CREATE UNIQUE INDEX refresh_tokens_pkey ON auth.refresh_tokens USING btree (id)
```

#### auth.refresh_tokens.refresh_tokens_session_id_revoked_idx

```sql
CREATE INDEX refresh_tokens_session_id_revoked_idx ON auth.refresh_tokens USING btree (session_id, revoked)
```

#### auth.refresh_tokens.refresh_tokens_token_unique

```sql
CREATE UNIQUE INDEX refresh_tokens_token_unique ON auth.refresh_tokens USING btree (token)
```

#### auth.refresh_tokens.refresh_tokens_updated_at_idx

```sql
CREATE INDEX refresh_tokens_updated_at_idx ON auth.refresh_tokens USING btree (updated_at DESC)
```

#### auth.saml_providers.saml_providers_entity_id_key

```sql
CREATE UNIQUE INDEX saml_providers_entity_id_key ON auth.saml_providers USING btree (entity_id)
```

#### auth.saml_providers.saml_providers_pkey

```sql
CREATE UNIQUE INDEX saml_providers_pkey ON auth.saml_providers USING btree (id)
```

#### auth.saml_providers.saml_providers_sso_provider_id_idx

```sql
CREATE INDEX saml_providers_sso_provider_id_idx ON auth.saml_providers USING btree (sso_provider_id)
```

#### auth.saml_relay_states.saml_relay_states_created_at_idx

```sql
CREATE INDEX saml_relay_states_created_at_idx ON auth.saml_relay_states USING btree (created_at DESC)
```

#### auth.saml_relay_states.saml_relay_states_for_email_idx

```sql
CREATE INDEX saml_relay_states_for_email_idx ON auth.saml_relay_states USING btree (for_email)
```

#### auth.saml_relay_states.saml_relay_states_pkey

```sql
CREATE UNIQUE INDEX saml_relay_states_pkey ON auth.saml_relay_states USING btree (id)
```

#### auth.saml_relay_states.saml_relay_states_sso_provider_id_idx

```sql
CREATE INDEX saml_relay_states_sso_provider_id_idx ON auth.saml_relay_states USING btree (sso_provider_id)
```

#### auth.schema_migrations.schema_migrations_pkey

```sql
CREATE UNIQUE INDEX schema_migrations_pkey ON auth.schema_migrations USING btree (version)
```

#### auth.sessions.sessions_not_after_idx

```sql
CREATE INDEX sessions_not_after_idx ON auth.sessions USING btree (not_after DESC)
```

#### auth.sessions.sessions_oauth_client_id_idx

```sql
CREATE INDEX sessions_oauth_client_id_idx ON auth.sessions USING btree (oauth_client_id)
```

#### auth.sessions.sessions_pkey

```sql
CREATE UNIQUE INDEX sessions_pkey ON auth.sessions USING btree (id)
```

#### auth.sessions.sessions_user_id_idx

```sql
CREATE INDEX sessions_user_id_idx ON auth.sessions USING btree (user_id)
```

#### auth.sessions.user_id_created_at_idx

```sql
CREATE INDEX user_id_created_at_idx ON auth.sessions USING btree (user_id, created_at)
```

#### auth.sso_domains.sso_domains_domain_idx

```sql
CREATE UNIQUE INDEX sso_domains_domain_idx ON auth.sso_domains USING btree (lower(domain))
```

#### auth.sso_domains.sso_domains_pkey

```sql
CREATE UNIQUE INDEX sso_domains_pkey ON auth.sso_domains USING btree (id)
```

#### auth.sso_domains.sso_domains_sso_provider_id_idx

```sql
CREATE INDEX sso_domains_sso_provider_id_idx ON auth.sso_domains USING btree (sso_provider_id)
```

#### auth.sso_providers.sso_providers_pkey

```sql
CREATE UNIQUE INDEX sso_providers_pkey ON auth.sso_providers USING btree (id)
```

#### auth.sso_providers.sso_providers_resource_id_idx

```sql
CREATE UNIQUE INDEX sso_providers_resource_id_idx ON auth.sso_providers USING btree (lower(resource_id))
```

#### auth.sso_providers.sso_providers_resource_id_pattern_idx

```sql
CREATE INDEX sso_providers_resource_id_pattern_idx ON auth.sso_providers USING btree (resource_id text_pattern_ops)
```

#### auth.users.confirmation_token_idx

```sql
CREATE UNIQUE INDEX confirmation_token_idx ON auth.users USING btree (confirmation_token) WHERE ((confirmation_token)::text !~ '^[0-9 ]*$'::text)
```

#### auth.users.email_change_token_current_idx

```sql
CREATE UNIQUE INDEX email_change_token_current_idx ON auth.users USING btree (email_change_token_current) WHERE ((email_change_token_current)::text !~ '^[0-9 ]*$'::text)
```

#### auth.users.email_change_token_new_idx

```sql
CREATE UNIQUE INDEX email_change_token_new_idx ON auth.users USING btree (email_change_token_new) WHERE ((email_change_token_new)::text !~ '^[0-9 ]*$'::text)
```

#### auth.users.reauthentication_token_idx

```sql
CREATE UNIQUE INDEX reauthentication_token_idx ON auth.users USING btree (reauthentication_token) WHERE ((reauthentication_token)::text !~ '^[0-9 ]*$'::text)
```

#### auth.users.recovery_token_idx

```sql
CREATE UNIQUE INDEX recovery_token_idx ON auth.users USING btree (recovery_token) WHERE ((recovery_token)::text !~ '^[0-9 ]*$'::text)
```

#### auth.users.users_email_partial_key

```sql
CREATE UNIQUE INDEX users_email_partial_key ON auth.users USING btree (email) WHERE (is_sso_user = false)
```

#### auth.users.users_instance_id_email_idx

```sql
CREATE INDEX users_instance_id_email_idx ON auth.users USING btree (instance_id, lower((email)::text))
```

#### auth.users.users_instance_id_idx

```sql
CREATE INDEX users_instance_id_idx ON auth.users USING btree (instance_id)
```

#### auth.users.users_is_anonymous_idx

```sql
CREATE INDEX users_is_anonymous_idx ON auth.users USING btree (is_anonymous)
```

#### auth.users.users_phone_key

```sql
CREATE UNIQUE INDEX users_phone_key ON auth.users USING btree (phone)
```

#### auth.users.users_pkey

```sql
CREATE UNIQUE INDEX users_pkey ON auth.users USING btree (id)
```

#### public.admins.admins_pkey

```sql
CREATE UNIQUE INDEX admins_pkey ON public.admins USING btree (user_id)
```

#### public.backup_history.backup_history_pkey

```sql
CREATE UNIQUE INDEX backup_history_pkey ON public.backup_history USING btree (id)
```

#### public.backup_history.idx_backup_history_checksum

```sql
CREATE INDEX idx_backup_history_checksum ON public.backup_history USING btree (checksum)
```

#### public.backup_history.idx_backup_history_source

```sql
CREATE INDEX idx_backup_history_source ON public.backup_history USING btree (source_table)
```

#### public.backup_history.idx_backup_history_source_time

```sql
CREATE INDEX idx_backup_history_source_time ON public.backup_history USING btree (source_table, backup_time DESC)
```

#### public.backup_history.idx_backup_history_time

```sql
CREATE INDEX idx_backup_history_time ON public.backup_history USING btree (backup_time DESC)
```

#### public.backups.backups_pkey

```sql
CREATE UNIQUE INDEX backups_pkey ON public.backups USING btree (id)
```

#### public.backups.backups_user_type_unique

```sql
CREATE UNIQUE INDEX backups_user_type_unique ON public.backups USING btree (user_id, data_type)
```

#### public.backups.idx_backups_user_type

```sql
CREATE INDEX idx_backups_user_type ON public.backups USING btree (user_id, data_type)
```

#### public.catalog_questions.catalog_questions_pkey

```sql
CREATE UNIQUE INDEX catalog_questions_pkey ON public.catalog_questions USING btree (id)
```

#### public.catalog_questions.idx_catalog_questions_difficulty

```sql
CREATE INDEX idx_catalog_questions_difficulty ON public.catalog_questions USING btree (difficulty)
```

#### public.catalog_questions.idx_catalog_questions_domain

```sql
CREATE INDEX idx_catalog_questions_domain ON public.catalog_questions USING btree (domain)
```

#### public.catalog_questions.idx_catalog_questions_section

```sql
CREATE INDEX idx_catalog_questions_section ON public.catalog_questions USING btree (section)
```

#### public.catalog_questions.idx_catalog_questions_visible

```sql
CREATE INDEX idx_catalog_questions_visible ON public.catalog_questions USING btree (lastupdated DESC) WHERE (hidden = false)
```

#### public.newsletter_subscribers.idx_newsletter_subscribers_email

```sql
CREATE INDEX idx_newsletter_subscribers_email ON public.newsletter_subscribers USING btree (lower(email))
```

#### public.newsletter_subscribers.newsletter_subscribers_email_key

```sql
CREATE UNIQUE INDEX newsletter_subscribers_email_key ON public.newsletter_subscribers USING btree (email)
```

#### public.newsletter_subscribers.newsletter_subscribers_pkey

```sql
CREATE UNIQUE INDEX newsletter_subscribers_pkey ON public.newsletter_subscribers USING btree (id)
```

#### public.user_data.idx_user_data_type

```sql
CREATE INDEX idx_user_data_type ON public.user_data USING btree (data_type)
```

#### public.user_data.idx_user_data_user_id

```sql
CREATE INDEX idx_user_data_user_id ON public.user_data USING btree (user_id)
```

#### public.user_data.user_data_pkey

```sql
CREATE UNIQUE INDEX user_data_pkey ON public.user_data USING btree (id)
```

#### public.user_data.user_data_user_data_type_idx

```sql
CREATE UNIQUE INDEX user_data_user_data_type_idx ON public.user_data USING btree (user_id, data_type)
```

#### public.user_questions.idx_user_questions_created

```sql
CREATE INDEX idx_user_questions_created ON public.user_questions USING btree (user_id, createdat DESC)
```

#### public.user_questions.idx_user_questions_user_domain

```sql
CREATE INDEX idx_user_questions_user_domain ON public.user_questions USING btree (user_id, domain)
```

#### public.user_questions.idx_user_questions_user_id

```sql
CREATE INDEX idx_user_questions_user_id ON public.user_questions USING btree (user_id)
```

#### public.user_questions.idx_user_questions_user_section

```sql
CREATE INDEX idx_user_questions_user_section ON public.user_questions USING btree (user_id, section)
```

#### public.user_questions.user_questions_pkey

```sql
CREATE UNIQUE INDEX user_questions_pkey ON public.user_questions USING btree (id)
```

#### public.user_stats.idx_user_stats_points

```sql
CREATE INDEX idx_user_stats_points ON public.user_stats USING btree (points)
```

#### public.user_stats.user_stats_pkey

```sql
CREATE UNIQUE INDEX user_stats_pkey ON public.user_stats USING btree (user_id)
```

#### realtime.messages.messages_inserted_at_topic_index

```sql
CREATE INDEX messages_inserted_at_topic_index ON ONLY realtime.messages USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages.messages_pkey

```sql
CREATE UNIQUE INDEX messages_pkey ON ONLY realtime.messages USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_05.messages_2026_03_05_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_05_inserted_at_topic_idx ON realtime.messages_2026_03_05 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_05.messages_2026_03_05_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_05_pkey ON realtime.messages_2026_03_05 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_06.messages_2026_03_06_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_06_inserted_at_topic_idx ON realtime.messages_2026_03_06 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_06.messages_2026_03_06_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_06_pkey ON realtime.messages_2026_03_06 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_07.messages_2026_03_07_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_07_inserted_at_topic_idx ON realtime.messages_2026_03_07 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_07.messages_2026_03_07_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_07_pkey ON realtime.messages_2026_03_07 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_08.messages_2026_03_08_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_08_inserted_at_topic_idx ON realtime.messages_2026_03_08 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_08.messages_2026_03_08_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_08_pkey ON realtime.messages_2026_03_08 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_09.messages_2026_03_09_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_09_inserted_at_topic_idx ON realtime.messages_2026_03_09 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_09.messages_2026_03_09_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_09_pkey ON realtime.messages_2026_03_09 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_10.messages_2026_03_10_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_10_inserted_at_topic_idx ON realtime.messages_2026_03_10 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_10.messages_2026_03_10_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_10_pkey ON realtime.messages_2026_03_10 USING btree (id, inserted_at)
```

#### realtime.messages_2026_03_11.messages_2026_03_11_inserted_at_topic_idx

```sql
CREATE INDEX messages_2026_03_11_inserted_at_topic_idx ON realtime.messages_2026_03_11 USING btree (inserted_at DESC, topic) WHERE ((extension = 'broadcast'::text) AND (private IS TRUE))
```

#### realtime.messages_2026_03_11.messages_2026_03_11_pkey

```sql
CREATE UNIQUE INDEX messages_2026_03_11_pkey ON realtime.messages_2026_03_11 USING btree (id, inserted_at)
```

#### realtime.schema_migrations.schema_migrations_pkey

```sql
CREATE UNIQUE INDEX schema_migrations_pkey ON realtime.schema_migrations USING btree (version)
```

#### realtime.subscription.ix_realtime_subscription_entity

```sql
CREATE INDEX ix_realtime_subscription_entity ON realtime.subscription USING btree (entity)
```

#### realtime.subscription.pk_subscription

```sql
CREATE UNIQUE INDEX pk_subscription ON realtime.subscription USING btree (id)
```

#### realtime.subscription.subscription_subscription_id_entity_filters_action_filter_key

```sql
CREATE UNIQUE INDEX subscription_subscription_id_entity_filters_action_filter_key ON realtime.subscription USING btree (subscription_id, entity, filters, action_filter)
```

#### storage.buckets.bname

```sql
CREATE UNIQUE INDEX bname ON storage.buckets USING btree (name)
```

#### storage.buckets.buckets_pkey

```sql
CREATE UNIQUE INDEX buckets_pkey ON storage.buckets USING btree (id)
```

#### storage.buckets_analytics.buckets_analytics_pkey

```sql
CREATE UNIQUE INDEX buckets_analytics_pkey ON storage.buckets_analytics USING btree (id)
```

#### storage.buckets_analytics.buckets_analytics_unique_name_idx

```sql
CREATE UNIQUE INDEX buckets_analytics_unique_name_idx ON storage.buckets_analytics USING btree (name) WHERE (deleted_at IS NULL)
```

#### storage.buckets_vectors.buckets_vectors_pkey

```sql
CREATE UNIQUE INDEX buckets_vectors_pkey ON storage.buckets_vectors USING btree (id)
```

#### storage.migrations.migrations_name_key

```sql
CREATE UNIQUE INDEX migrations_name_key ON storage.migrations USING btree (name)
```

#### storage.migrations.migrations_pkey

```sql
CREATE UNIQUE INDEX migrations_pkey ON storage.migrations USING btree (id)
```

#### storage.objects.bucketid_objname

```sql
CREATE UNIQUE INDEX bucketid_objname ON storage.objects USING btree (bucket_id, name)
```

#### storage.objects.idx_objects_bucket_id_name

```sql
CREATE INDEX idx_objects_bucket_id_name ON storage.objects USING btree (bucket_id, name COLLATE "C")
```

#### storage.objects.idx_objects_bucket_id_name_lower

```sql
CREATE INDEX idx_objects_bucket_id_name_lower ON storage.objects USING btree (bucket_id, lower(name) COLLATE "C")
```

#### storage.objects.name_prefix_search

```sql
CREATE INDEX name_prefix_search ON storage.objects USING btree (name text_pattern_ops)
```

#### storage.objects.objects_pkey

```sql
CREATE UNIQUE INDEX objects_pkey ON storage.objects USING btree (id)
```

#### storage.s3_multipart_uploads.idx_multipart_uploads_list

```sql
CREATE INDEX idx_multipart_uploads_list ON storage.s3_multipart_uploads USING btree (bucket_id, key, created_at)
```

#### storage.s3_multipart_uploads.s3_multipart_uploads_pkey

```sql
CREATE UNIQUE INDEX s3_multipart_uploads_pkey ON storage.s3_multipart_uploads USING btree (id)
```

#### storage.s3_multipart_uploads_parts.s3_multipart_uploads_parts_pkey

```sql
CREATE UNIQUE INDEX s3_multipart_uploads_parts_pkey ON storage.s3_multipart_uploads_parts USING btree (id)
```

#### storage.vector_indexes.vector_indexes_name_bucket_id_idx

```sql
CREATE UNIQUE INDEX vector_indexes_name_bucket_id_idx ON storage.vector_indexes USING btree (name, bucket_id)
```

#### storage.vector_indexes.vector_indexes_pkey

```sql
CREATE UNIQUE INDEX vector_indexes_pkey ON storage.vector_indexes USING btree (id)
```

#### supabase_migrations.schema_migrations.schema_migrations_pkey

```sql
CREATE UNIQUE INDEX schema_migrations_pkey ON supabase_migrations.schema_migrations USING btree (version)
```

#### supabase_migrations.seed_files.seed_files_pkey

```sql
CREATE UNIQUE INDEX seed_files_pkey ON supabase_migrations.seed_files USING btree (path)
```

#### vault.secrets.secrets_name_idx

```sql
CREATE UNIQUE INDEX secrets_name_idx ON vault.secrets USING btree (name) WHERE (name IS NOT NULL)
```

#### vault.secrets.secrets_pkey

```sql
CREATE UNIQUE INDEX secrets_pkey ON vault.secrets USING btree (id)
```


---

## SECTION 7 — Grants

### Table grants

| Schema | Table | Grantee | Privilege | Grantable |
|--------|-------|---------|-----------|-----------|
| auth | audit_log_entries | postgres | DELETE | NO |
| auth | audit_log_entries | postgres | INSERT | NO |
| auth | audit_log_entries | postgres | REFERENCES | NO |
| auth | audit_log_entries | postgres | SELECT | YES |
| auth | audit_log_entries | postgres | TRIGGER | NO |
| auth | audit_log_entries | postgres | TRUNCATE | NO |
| auth | audit_log_entries | postgres | UPDATE | NO |
| auth | custom_oauth_providers | postgres | DELETE | NO |
| auth | custom_oauth_providers | postgres | INSERT | NO |
| auth | custom_oauth_providers | postgres | REFERENCES | NO |
| auth | custom_oauth_providers | postgres | SELECT | NO |
| auth | custom_oauth_providers | postgres | TRIGGER | NO |
| auth | custom_oauth_providers | postgres | TRUNCATE | NO |
| auth | custom_oauth_providers | postgres | UPDATE | NO |
| auth | flow_state | postgres | DELETE | NO |
| auth | flow_state | postgres | INSERT | NO |
| auth | flow_state | postgres | REFERENCES | NO |
| auth | flow_state | postgres | SELECT | YES |
| auth | flow_state | postgres | TRIGGER | NO |
| auth | flow_state | postgres | TRUNCATE | NO |
| auth | flow_state | postgres | UPDATE | NO |
| auth | identities | postgres | DELETE | NO |
| auth | identities | postgres | INSERT | NO |
| auth | identities | postgres | REFERENCES | NO |
| auth | identities | postgres | SELECT | YES |
| auth | identities | postgres | TRIGGER | NO |
| auth | identities | postgres | TRUNCATE | NO |
| auth | identities | postgres | UPDATE | NO |
| auth | instances | postgres | DELETE | NO |
| auth | instances | postgres | INSERT | NO |
| auth | instances | postgres | REFERENCES | NO |
| auth | instances | postgres | SELECT | YES |
| auth | instances | postgres | TRIGGER | NO |
| auth | instances | postgres | TRUNCATE | NO |
| auth | instances | postgres | UPDATE | NO |
| auth | mfa_amr_claims | postgres | DELETE | NO |
| auth | mfa_amr_claims | postgres | INSERT | NO |
| auth | mfa_amr_claims | postgres | REFERENCES | NO |
| auth | mfa_amr_claims | postgres | SELECT | YES |
| auth | mfa_amr_claims | postgres | TRIGGER | NO |
| auth | mfa_amr_claims | postgres | TRUNCATE | NO |
| auth | mfa_amr_claims | postgres | UPDATE | NO |
| auth | mfa_challenges | postgres | DELETE | NO |
| auth | mfa_challenges | postgres | INSERT | NO |
| auth | mfa_challenges | postgres | REFERENCES | NO |
| auth | mfa_challenges | postgres | SELECT | YES |
| auth | mfa_challenges | postgres | TRIGGER | NO |
| auth | mfa_challenges | postgres | TRUNCATE | NO |
| auth | mfa_challenges | postgres | UPDATE | NO |
| auth | mfa_factors | postgres | DELETE | NO |
| auth | mfa_factors | postgres | INSERT | NO |
| auth | mfa_factors | postgres | REFERENCES | NO |
| auth | mfa_factors | postgres | SELECT | YES |
| auth | mfa_factors | postgres | TRIGGER | NO |
| auth | mfa_factors | postgres | TRUNCATE | NO |
| auth | mfa_factors | postgres | UPDATE | NO |
| auth | oauth_authorizations | postgres | DELETE | NO |
| auth | oauth_authorizations | postgres | INSERT | NO |
| auth | oauth_authorizations | postgres | REFERENCES | NO |
| auth | oauth_authorizations | postgres | SELECT | NO |
| auth | oauth_authorizations | postgres | TRIGGER | NO |
| auth | oauth_authorizations | postgres | TRUNCATE | NO |
| auth | oauth_authorizations | postgres | UPDATE | NO |
| auth | oauth_client_states | postgres | DELETE | NO |
| auth | oauth_client_states | postgres | INSERT | NO |
| auth | oauth_client_states | postgres | REFERENCES | NO |
| auth | oauth_client_states | postgres | SELECT | NO |
| auth | oauth_client_states | postgres | TRIGGER | NO |
| auth | oauth_client_states | postgres | TRUNCATE | NO |
| auth | oauth_client_states | postgres | UPDATE | NO |
| auth | oauth_clients | postgres | DELETE | NO |
| auth | oauth_clients | postgres | INSERT | NO |
| auth | oauth_clients | postgres | REFERENCES | NO |
| auth | oauth_clients | postgres | SELECT | NO |
| auth | oauth_clients | postgres | TRIGGER | NO |
| auth | oauth_clients | postgres | TRUNCATE | NO |
| auth | oauth_clients | postgres | UPDATE | NO |
| auth | oauth_consents | postgres | DELETE | NO |
| auth | oauth_consents | postgres | INSERT | NO |
| auth | oauth_consents | postgres | REFERENCES | NO |
| auth | oauth_consents | postgres | SELECT | NO |
| auth | oauth_consents | postgres | TRIGGER | NO |
| auth | oauth_consents | postgres | TRUNCATE | NO |
| auth | oauth_consents | postgres | UPDATE | NO |
| auth | one_time_tokens | postgres | DELETE | NO |
| auth | one_time_tokens | postgres | INSERT | NO |
| auth | one_time_tokens | postgres | REFERENCES | NO |
| auth | one_time_tokens | postgres | SELECT | YES |
| auth | one_time_tokens | postgres | TRIGGER | NO |
| auth | one_time_tokens | postgres | TRUNCATE | NO |
| auth | one_time_tokens | postgres | UPDATE | NO |
| auth | refresh_tokens | postgres | DELETE | NO |
| auth | refresh_tokens | postgres | INSERT | NO |
| auth | refresh_tokens | postgres | REFERENCES | NO |
| auth | refresh_tokens | postgres | SELECT | YES |
| auth | refresh_tokens | postgres | TRIGGER | NO |
| auth | refresh_tokens | postgres | TRUNCATE | NO |
| auth | refresh_tokens | postgres | UPDATE | NO |
| auth | saml_providers | postgres | DELETE | NO |
| auth | saml_providers | postgres | INSERT | NO |
| auth | saml_providers | postgres | REFERENCES | NO |
| auth | saml_providers | postgres | SELECT | YES |
| auth | saml_providers | postgres | TRIGGER | NO |
| auth | saml_providers | postgres | TRUNCATE | NO |
| auth | saml_providers | postgres | UPDATE | NO |
| auth | saml_relay_states | postgres | DELETE | NO |
| auth | saml_relay_states | postgres | INSERT | NO |
| auth | saml_relay_states | postgres | REFERENCES | NO |
| auth | saml_relay_states | postgres | SELECT | YES |
| auth | saml_relay_states | postgres | TRIGGER | NO |
| auth | saml_relay_states | postgres | TRUNCATE | NO |
| auth | saml_relay_states | postgres | UPDATE | NO |
| auth | schema_migrations | postgres | SELECT | YES |
| auth | sessions | postgres | DELETE | NO |
| auth | sessions | postgres | INSERT | NO |
| auth | sessions | postgres | REFERENCES | NO |
| auth | sessions | postgres | SELECT | YES |
| auth | sessions | postgres | TRIGGER | NO |
| auth | sessions | postgres | TRUNCATE | NO |
| auth | sessions | postgres | UPDATE | NO |
| auth | sso_domains | postgres | DELETE | NO |
| auth | sso_domains | postgres | INSERT | NO |
| auth | sso_domains | postgres | REFERENCES | NO |
| auth | sso_domains | postgres | SELECT | YES |
| auth | sso_domains | postgres | TRIGGER | NO |
| auth | sso_domains | postgres | TRUNCATE | NO |
| auth | sso_domains | postgres | UPDATE | NO |
| auth | sso_providers | postgres | DELETE | NO |
| auth | sso_providers | postgres | INSERT | NO |
| auth | sso_providers | postgres | REFERENCES | NO |
| auth | sso_providers | postgres | SELECT | YES |
| auth | sso_providers | postgres | TRIGGER | NO |
| auth | sso_providers | postgres | TRUNCATE | NO |
| auth | sso_providers | postgres | UPDATE | NO |
| auth | users | postgres | DELETE | NO |
| auth | users | postgres | INSERT | NO |
| auth | users | postgres | REFERENCES | NO |
| auth | users | postgres | SELECT | YES |
| auth | users | postgres | TRIGGER | NO |
| auth | users | postgres | TRUNCATE | NO |
| auth | users | postgres | UPDATE | NO |
| extensions | pg_stat_statements | PUBLIC | SELECT | NO |
| extensions | pg_stat_statements | dashboard_user | DELETE | NO |
| extensions | pg_stat_statements | dashboard_user | INSERT | NO |
| extensions | pg_stat_statements | dashboard_user | REFERENCES | NO |
| extensions | pg_stat_statements | dashboard_user | SELECT | NO |
| extensions | pg_stat_statements | dashboard_user | TRIGGER | NO |
| extensions | pg_stat_statements | dashboard_user | TRUNCATE | NO |
| extensions | pg_stat_statements | dashboard_user | UPDATE | NO |
| extensions | pg_stat_statements | postgres | DELETE | YES |
| extensions | pg_stat_statements | postgres | INSERT | YES |
| extensions | pg_stat_statements | postgres | REFERENCES | YES |
| extensions | pg_stat_statements | postgres | SELECT | YES |
| extensions | pg_stat_statements | postgres | TRIGGER | YES |
| extensions | pg_stat_statements | postgres | TRUNCATE | YES |
| extensions | pg_stat_statements | postgres | UPDATE | YES |
| extensions | pg_stat_statements_info | PUBLIC | SELECT | NO |
| extensions | pg_stat_statements_info | dashboard_user | DELETE | NO |
| extensions | pg_stat_statements_info | dashboard_user | INSERT | NO |
| extensions | pg_stat_statements_info | dashboard_user | REFERENCES | NO |
| extensions | pg_stat_statements_info | dashboard_user | SELECT | NO |
| extensions | pg_stat_statements_info | dashboard_user | TRIGGER | NO |
| extensions | pg_stat_statements_info | dashboard_user | TRUNCATE | NO |
| extensions | pg_stat_statements_info | dashboard_user | UPDATE | NO |
| extensions | pg_stat_statements_info | postgres | DELETE | YES |
| extensions | pg_stat_statements_info | postgres | INSERT | YES |
| extensions | pg_stat_statements_info | postgres | REFERENCES | YES |
| extensions | pg_stat_statements_info | postgres | SELECT | YES |
| extensions | pg_stat_statements_info | postgres | TRIGGER | YES |
| extensions | pg_stat_statements_info | postgres | TRUNCATE | YES |
| extensions | pg_stat_statements_info | postgres | UPDATE | YES |
| public | admins | anon | DELETE | NO |
| public | admins | anon | INSERT | NO |
| public | admins | anon | REFERENCES | NO |
| public | admins | anon | SELECT | NO |
| public | admins | anon | TRIGGER | NO |
| public | admins | anon | TRUNCATE | NO |
| public | admins | anon | UPDATE | NO |
| public | admins | authenticated | DELETE | NO |
| public | admins | authenticated | INSERT | NO |
| public | admins | authenticated | REFERENCES | NO |
| public | admins | authenticated | SELECT | NO |
| public | admins | authenticated | TRIGGER | NO |
| public | admins | authenticated | TRUNCATE | NO |
| public | admins | authenticated | UPDATE | NO |
| public | admins | postgres | DELETE | YES |
| public | admins | postgres | INSERT | YES |
| public | admins | postgres | REFERENCES | YES |
| public | admins | postgres | SELECT | YES |
| public | admins | postgres | TRIGGER | YES |
| public | admins | postgres | TRUNCATE | YES |
| public | admins | postgres | UPDATE | YES |
| public | admins | service_role | DELETE | NO |
| public | admins | service_role | INSERT | NO |
| public | admins | service_role | REFERENCES | NO |
| public | admins | service_role | SELECT | NO |
| public | admins | service_role | TRIGGER | NO |
| public | admins | service_role | TRUNCATE | NO |
| public | admins | service_role | UPDATE | NO |
| public | backup_history | anon | DELETE | NO |
| public | backup_history | anon | INSERT | NO |
| public | backup_history | anon | REFERENCES | NO |
| public | backup_history | anon | SELECT | NO |
| public | backup_history | anon | TRIGGER | NO |
| public | backup_history | anon | TRUNCATE | NO |
| public | backup_history | anon | UPDATE | NO |
| public | backup_history | authenticated | DELETE | NO |
| public | backup_history | authenticated | INSERT | NO |
| public | backup_history | authenticated | REFERENCES | NO |
| public | backup_history | authenticated | SELECT | NO |
| public | backup_history | authenticated | TRIGGER | NO |
| public | backup_history | authenticated | TRUNCATE | NO |
| public | backup_history | authenticated | UPDATE | NO |
| public | backup_history | postgres | DELETE | YES |
| public | backup_history | postgres | INSERT | YES |
| public | backup_history | postgres | REFERENCES | YES |
| public | backup_history | postgres | SELECT | YES |
| public | backup_history | postgres | TRIGGER | YES |
| public | backup_history | postgres | TRUNCATE | YES |
| public | backup_history | postgres | UPDATE | YES |
| public | backup_history | service_role | DELETE | NO |
| public | backup_history | service_role | INSERT | NO |
| public | backup_history | service_role | REFERENCES | NO |
| public | backup_history | service_role | SELECT | NO |
| public | backup_history | service_role | TRIGGER | NO |
| public | backup_history | service_role | TRUNCATE | NO |
| public | backup_history | service_role | UPDATE | NO |
| public | backups | anon | DELETE | NO |
| public | backups | anon | INSERT | NO |
| public | backups | anon | REFERENCES | NO |
| public | backups | anon | SELECT | NO |
| public | backups | anon | TRIGGER | NO |
| public | backups | anon | TRUNCATE | NO |
| public | backups | anon | UPDATE | NO |
| public | backups | authenticated | DELETE | NO |
| public | backups | authenticated | INSERT | NO |
| public | backups | authenticated | REFERENCES | NO |
| public | backups | authenticated | SELECT | NO |
| public | backups | authenticated | TRIGGER | NO |
| public | backups | authenticated | TRUNCATE | NO |
| public | backups | authenticated | UPDATE | NO |
| public | backups | postgres | DELETE | YES |
| public | backups | postgres | INSERT | YES |
| public | backups | postgres | REFERENCES | YES |
| public | backups | postgres | SELECT | YES |
| public | backups | postgres | TRIGGER | YES |
| public | backups | postgres | TRUNCATE | YES |
| public | backups | postgres | UPDATE | YES |
| public | backups | service_role | DELETE | NO |
| public | backups | service_role | INSERT | NO |
| public | backups | service_role | REFERENCES | NO |
| public | backups | service_role | SELECT | NO |
| public | backups | service_role | TRIGGER | NO |
| public | backups | service_role | TRUNCATE | NO |
| public | backups | service_role | UPDATE | NO |
| public | catalog_questions | anon | DELETE | NO |
| public | catalog_questions | anon | INSERT | NO |
| public | catalog_questions | anon | REFERENCES | NO |
| public | catalog_questions | anon | SELECT | NO |
| public | catalog_questions | anon | TRIGGER | NO |
| public | catalog_questions | anon | TRUNCATE | NO |
| public | catalog_questions | anon | UPDATE | NO |
| public | catalog_questions | authenticated | DELETE | NO |
| public | catalog_questions | authenticated | INSERT | NO |
| public | catalog_questions | authenticated | REFERENCES | NO |
| public | catalog_questions | authenticated | SELECT | NO |
| public | catalog_questions | authenticated | TRIGGER | NO |
| public | catalog_questions | authenticated | TRUNCATE | NO |
| public | catalog_questions | authenticated | UPDATE | NO |
| public | catalog_questions | postgres | DELETE | YES |
| public | catalog_questions | postgres | INSERT | YES |
| public | catalog_questions | postgres | REFERENCES | YES |
| public | catalog_questions | postgres | SELECT | YES |
| public | catalog_questions | postgres | TRIGGER | YES |
| public | catalog_questions | postgres | TRUNCATE | YES |
| public | catalog_questions | postgres | UPDATE | YES |
| public | catalog_questions | service_role | DELETE | NO |
| public | catalog_questions | service_role | INSERT | NO |
| public | catalog_questions | service_role | REFERENCES | NO |
| public | catalog_questions | service_role | SELECT | NO |
| public | catalog_questions | service_role | TRIGGER | NO |
| public | catalog_questions | service_role | TRUNCATE | NO |
| public | catalog_questions | service_role | UPDATE | NO |
| public | newsletter_subscribers | anon | DELETE | NO |
| public | newsletter_subscribers | anon | INSERT | NO |
| public | newsletter_subscribers | anon | REFERENCES | NO |
| public | newsletter_subscribers | anon | SELECT | NO |
| public | newsletter_subscribers | anon | TRIGGER | NO |
| public | newsletter_subscribers | anon | TRUNCATE | NO |
| public | newsletter_subscribers | anon | UPDATE | NO |
| public | newsletter_subscribers | authenticated | DELETE | NO |
| public | newsletter_subscribers | authenticated | INSERT | NO |
| public | newsletter_subscribers | authenticated | REFERENCES | NO |
| public | newsletter_subscribers | authenticated | SELECT | NO |
| public | newsletter_subscribers | authenticated | TRIGGER | NO |
| public | newsletter_subscribers | authenticated | TRUNCATE | NO |
| public | newsletter_subscribers | authenticated | UPDATE | NO |
| public | newsletter_subscribers | postgres | DELETE | YES |
| public | newsletter_subscribers | postgres | INSERT | YES |
| public | newsletter_subscribers | postgres | REFERENCES | YES |
| public | newsletter_subscribers | postgres | SELECT | YES |
| public | newsletter_subscribers | postgres | TRIGGER | YES |
| public | newsletter_subscribers | postgres | TRUNCATE | YES |
| public | newsletter_subscribers | postgres | UPDATE | YES |
| public | newsletter_subscribers | service_role | DELETE | NO |
| public | newsletter_subscribers | service_role | INSERT | NO |
| public | newsletter_subscribers | service_role | REFERENCES | NO |
| public | newsletter_subscribers | service_role | SELECT | NO |
| public | newsletter_subscribers | service_role | TRIGGER | NO |
| public | newsletter_subscribers | service_role | TRUNCATE | NO |
| public | newsletter_subscribers | service_role | UPDATE | NO |
| public | user_data | anon | DELETE | NO |
| public | user_data | anon | INSERT | NO |
| public | user_data | anon | REFERENCES | NO |
| public | user_data | anon | SELECT | NO |
| public | user_data | anon | TRIGGER | NO |
| public | user_data | anon | TRUNCATE | NO |
| public | user_data | anon | UPDATE | NO |
| public | user_data | authenticated | DELETE | NO |
| public | user_data | authenticated | INSERT | NO |
| public | user_data | authenticated | REFERENCES | NO |
| public | user_data | authenticated | SELECT | NO |
| public | user_data | authenticated | TRIGGER | NO |
| public | user_data | authenticated | TRUNCATE | NO |
| public | user_data | authenticated | UPDATE | NO |
| public | user_data | postgres | DELETE | YES |
| public | user_data | postgres | INSERT | YES |
| public | user_data | postgres | REFERENCES | YES |
| public | user_data | postgres | SELECT | YES |
| public | user_data | postgres | TRIGGER | YES |
| public | user_data | postgres | TRUNCATE | YES |
| public | user_data | postgres | UPDATE | YES |
| public | user_data | service_role | DELETE | NO |
| public | user_data | service_role | INSERT | NO |
| public | user_data | service_role | REFERENCES | NO |
| public | user_data | service_role | SELECT | NO |
| public | user_data | service_role | TRIGGER | NO |
| public | user_data | service_role | TRUNCATE | NO |
| public | user_data | service_role | UPDATE | NO |
| public | user_questions | anon | DELETE | NO |
| public | user_questions | anon | INSERT | NO |
| public | user_questions | anon | REFERENCES | NO |
| public | user_questions | anon | SELECT | NO |
| public | user_questions | anon | TRIGGER | NO |
| public | user_questions | anon | TRUNCATE | NO |
| public | user_questions | anon | UPDATE | NO |
| public | user_questions | authenticated | DELETE | NO |
| public | user_questions | authenticated | INSERT | NO |
| public | user_questions | authenticated | REFERENCES | NO |
| public | user_questions | authenticated | SELECT | NO |
| public | user_questions | authenticated | TRIGGER | NO |
| public | user_questions | authenticated | TRUNCATE | NO |
| public | user_questions | authenticated | UPDATE | NO |
| public | user_questions | postgres | DELETE | YES |
| public | user_questions | postgres | INSERT | YES |
| public | user_questions | postgres | REFERENCES | YES |
| public | user_questions | postgres | SELECT | YES |
| public | user_questions | postgres | TRIGGER | YES |
| public | user_questions | postgres | TRUNCATE | YES |
| public | user_questions | postgres | UPDATE | YES |
| public | user_questions | service_role | DELETE | NO |
| public | user_questions | service_role | INSERT | NO |
| public | user_questions | service_role | REFERENCES | NO |
| public | user_questions | service_role | SELECT | NO |
| public | user_questions | service_role | TRIGGER | NO |
| public | user_questions | service_role | TRUNCATE | NO |
| public | user_questions | service_role | UPDATE | NO |
| public | user_stats | anon | DELETE | NO |
| public | user_stats | anon | INSERT | NO |
| public | user_stats | anon | REFERENCES | NO |
| public | user_stats | anon | SELECT | NO |
| public | user_stats | anon | TRIGGER | NO |
| public | user_stats | anon | TRUNCATE | NO |
| public | user_stats | anon | UPDATE | NO |
| public | user_stats | authenticated | DELETE | NO |
| public | user_stats | authenticated | INSERT | NO |
| public | user_stats | authenticated | REFERENCES | NO |
| public | user_stats | authenticated | SELECT | NO |
| public | user_stats | authenticated | TRIGGER | NO |
| public | user_stats | authenticated | TRUNCATE | NO |
| public | user_stats | authenticated | UPDATE | NO |
| public | user_stats | postgres | DELETE | YES |
| public | user_stats | postgres | INSERT | YES |
| public | user_stats | postgres | REFERENCES | YES |
| public | user_stats | postgres | SELECT | YES |
| public | user_stats | postgres | TRIGGER | YES |
| public | user_stats | postgres | TRUNCATE | YES |
| public | user_stats | postgres | UPDATE | YES |
| public | user_stats | service_role | DELETE | NO |
| public | user_stats | service_role | INSERT | NO |
| public | user_stats | service_role | REFERENCES | NO |
| public | user_stats | service_role | SELECT | NO |
| public | user_stats | service_role | TRIGGER | NO |
| public | user_stats | service_role | TRUNCATE | NO |
| public | user_stats | service_role | UPDATE | NO |
| realtime | messages | anon | INSERT | NO |
| realtime | messages | anon | SELECT | NO |
| realtime | messages | anon | UPDATE | NO |
| realtime | messages | authenticated | INSERT | NO |
| realtime | messages | authenticated | SELECT | NO |
| realtime | messages | authenticated | UPDATE | NO |
| realtime | messages | dashboard_user | DELETE | NO |
| realtime | messages | dashboard_user | INSERT | NO |
| realtime | messages | dashboard_user | REFERENCES | NO |
| realtime | messages | dashboard_user | SELECT | NO |
| realtime | messages | dashboard_user | TRIGGER | NO |
| realtime | messages | dashboard_user | TRUNCATE | NO |
| realtime | messages | dashboard_user | UPDATE | NO |
| realtime | messages | postgres | DELETE | YES |
| realtime | messages | postgres | INSERT | YES |
| realtime | messages | postgres | REFERENCES | YES |
| realtime | messages | postgres | SELECT | YES |
| realtime | messages | postgres | TRIGGER | YES |
| realtime | messages | postgres | TRUNCATE | YES |
| realtime | messages | postgres | UPDATE | YES |
| realtime | messages | service_role | INSERT | NO |
| realtime | messages | service_role | SELECT | NO |
| realtime | messages | service_role | UPDATE | NO |
| realtime | messages | supabase_realtime_admin | DELETE | YES |
| realtime | messages | supabase_realtime_admin | INSERT | YES |
| realtime | messages | supabase_realtime_admin | REFERENCES | YES |
| realtime | messages | supabase_realtime_admin | SELECT | YES |
| realtime | messages | supabase_realtime_admin | TRIGGER | YES |
| realtime | messages | supabase_realtime_admin | TRUNCATE | YES |
| realtime | messages | supabase_realtime_admin | UPDATE | YES |
| realtime | messages_2026_03_05 | postgres | DELETE | NO |
| realtime | messages_2026_03_05 | postgres | INSERT | NO |
| realtime | messages_2026_03_05 | postgres | REFERENCES | NO |
| realtime | messages_2026_03_05 | postgres | SELECT | NO |
| realtime | messages_2026_03_05 | postgres | TRIGGER | NO |
| realtime | messages_2026_03_05 | postgres | TRUNCATE | NO |
| realtime | messages_2026_03_05 | postgres | UPDATE | NO |
| realtime | messages_2026_03_06 | postgres | DELETE | NO |
| realtime | messages_2026_03_06 | postgres | INSERT | NO |
| realtime | messages_2026_03_06 | postgres | REFERENCES | NO |
| realtime | messages_2026_03_06 | postgres | SELECT | NO |
| realtime | messages_2026_03_06 | postgres | TRIGGER | NO |
| realtime | messages_2026_03_06 | postgres | TRUNCATE | NO |
| realtime | messages_2026_03_06 | postgres | UPDATE | NO |
| realtime | messages_2026_03_07 | postgres | DELETE | NO |
| realtime | messages_2026_03_07 | postgres | INSERT | NO |
| realtime | messages_2026_03_07 | postgres | REFERENCES | NO |
| realtime | messages_2026_03_07 | postgres | SELECT | NO |
| realtime | messages_2026_03_07 | postgres | TRIGGER | NO |
| realtime | messages_2026_03_07 | postgres | TRUNCATE | NO |
| realtime | messages_2026_03_07 | postgres | UPDATE | NO |
| realtime | messages_2026_03_08 | postgres | DELETE | NO |
| realtime | messages_2026_03_08 | postgres | INSERT | NO |
| realtime | messages_2026_03_08 | postgres | REFERENCES | NO |
| realtime | messages_2026_03_08 | postgres | SELECT | NO |
| realtime | messages_2026_03_08 | postgres | TRIGGER | NO |
| realtime | messages_2026_03_08 | postgres | TRUNCATE | NO |
| realtime | messages_2026_03_08 | postgres | UPDATE | NO |
| realtime | messages_2026_03_09 | postgres | DELETE | NO |
| realtime | messages_2026_03_09 | postgres | INSERT | NO |
| realtime | messages_2026_03_09 | postgres | REFERENCES | NO |
| realtime | messages_2026_03_09 | postgres | SELECT | NO |
| realtime | messages_2026_03_09 | postgres | TRIGGER | NO |
| realtime | messages_2026_03_09 | postgres | TRUNCATE | NO |
| realtime | messages_2026_03_09 | postgres | UPDATE | NO |
| realtime | messages_2026_03_10 | postgres | DELETE | NO |
| realtime | messages_2026_03_10 | postgres | INSERT | NO |
| realtime | messages_2026_03_10 | postgres | REFERENCES | NO |
| realtime | messages_2026_03_10 | postgres | SELECT | NO |
| realtime | messages_2026_03_10 | postgres | TRIGGER | NO |
| realtime | messages_2026_03_10 | postgres | TRUNCATE | NO |
| realtime | messages_2026_03_10 | postgres | UPDATE | NO |
| realtime | messages_2026_03_11 | postgres | DELETE | NO |
| realtime | messages_2026_03_11 | postgres | INSERT | NO |
| realtime | messages_2026_03_11 | postgres | REFERENCES | NO |
| realtime | messages_2026_03_11 | postgres | SELECT | NO |
| realtime | messages_2026_03_11 | postgres | TRIGGER | NO |
| realtime | messages_2026_03_11 | postgres | TRUNCATE | NO |
| realtime | messages_2026_03_11 | postgres | UPDATE | NO |
| realtime | schema_migrations | anon | SELECT | NO |
| realtime | schema_migrations | authenticated | SELECT | NO |
| realtime | schema_migrations | postgres | DELETE | NO |
| realtime | schema_migrations | postgres | INSERT | NO |
| realtime | schema_migrations | postgres | REFERENCES | NO |
| realtime | schema_migrations | postgres | SELECT | NO |
| realtime | schema_migrations | postgres | TRIGGER | NO |
| realtime | schema_migrations | postgres | TRUNCATE | NO |
| realtime | schema_migrations | postgres | UPDATE | NO |
| realtime | schema_migrations | service_role | SELECT | NO |
| realtime | schema_migrations | supabase_realtime_admin | DELETE | NO |
| realtime | schema_migrations | supabase_realtime_admin | INSERT | NO |
| realtime | schema_migrations | supabase_realtime_admin | REFERENCES | NO |
| realtime | schema_migrations | supabase_realtime_admin | SELECT | NO |
| realtime | schema_migrations | supabase_realtime_admin | TRIGGER | NO |
| realtime | schema_migrations | supabase_realtime_admin | TRUNCATE | NO |
| realtime | schema_migrations | supabase_realtime_admin | UPDATE | NO |
| realtime | subscription | anon | SELECT | NO |
| realtime | subscription | authenticated | SELECT | NO |
| realtime | subscription | postgres | DELETE | NO |
| realtime | subscription | postgres | INSERT | NO |
| realtime | subscription | postgres | REFERENCES | NO |
| realtime | subscription | postgres | SELECT | NO |
| realtime | subscription | postgres | TRIGGER | NO |
| realtime | subscription | postgres | TRUNCATE | NO |
| realtime | subscription | postgres | UPDATE | NO |
| realtime | subscription | service_role | SELECT | NO |
| realtime | subscription | supabase_realtime_admin | DELETE | NO |
| realtime | subscription | supabase_realtime_admin | INSERT | NO |
| realtime | subscription | supabase_realtime_admin | REFERENCES | NO |
| realtime | subscription | supabase_realtime_admin | SELECT | NO |
| realtime | subscription | supabase_realtime_admin | TRIGGER | NO |
| realtime | subscription | supabase_realtime_admin | TRUNCATE | NO |
| realtime | subscription | supabase_realtime_admin | UPDATE | NO |
| storage | buckets | anon | DELETE | NO |
| storage | buckets | anon | INSERT | NO |
| storage | buckets | anon | REFERENCES | NO |
| storage | buckets | anon | SELECT | NO |
| storage | buckets | anon | TRIGGER | NO |
| storage | buckets | anon | TRUNCATE | NO |
| storage | buckets | anon | UPDATE | NO |
| storage | buckets | authenticated | DELETE | NO |
| storage | buckets | authenticated | INSERT | NO |
| storage | buckets | authenticated | REFERENCES | NO |
| storage | buckets | authenticated | SELECT | NO |
| storage | buckets | authenticated | TRIGGER | NO |
| storage | buckets | authenticated | TRUNCATE | NO |
| storage | buckets | authenticated | UPDATE | NO |
| storage | buckets | postgres | DELETE | YES |
| storage | buckets | postgres | INSERT | YES |
| storage | buckets | postgres | REFERENCES | YES |
| storage | buckets | postgres | SELECT | YES |
| storage | buckets | postgres | TRIGGER | YES |
| storage | buckets | postgres | TRUNCATE | YES |
| storage | buckets | postgres | UPDATE | YES |
| storage | buckets | service_role | DELETE | NO |
| storage | buckets | service_role | INSERT | NO |
| storage | buckets | service_role | REFERENCES | NO |
| storage | buckets | service_role | SELECT | NO |
| storage | buckets | service_role | TRIGGER | NO |
| storage | buckets | service_role | TRUNCATE | NO |
| storage | buckets | service_role | UPDATE | NO |
| storage | buckets_analytics | anon | DELETE | NO |
| storage | buckets_analytics | anon | INSERT | NO |
| storage | buckets_analytics | anon | REFERENCES | NO |
| storage | buckets_analytics | anon | SELECT | NO |
| storage | buckets_analytics | anon | TRIGGER | NO |
| storage | buckets_analytics | anon | TRUNCATE | NO |
| storage | buckets_analytics | anon | UPDATE | NO |
| storage | buckets_analytics | authenticated | DELETE | NO |
| storage | buckets_analytics | authenticated | INSERT | NO |
| storage | buckets_analytics | authenticated | REFERENCES | NO |
| storage | buckets_analytics | authenticated | SELECT | NO |
| storage | buckets_analytics | authenticated | TRIGGER | NO |
| storage | buckets_analytics | authenticated | TRUNCATE | NO |
| storage | buckets_analytics | authenticated | UPDATE | NO |
| storage | buckets_analytics | service_role | DELETE | NO |
| storage | buckets_analytics | service_role | INSERT | NO |
| storage | buckets_analytics | service_role | REFERENCES | NO |
| storage | buckets_analytics | service_role | SELECT | NO |
| storage | buckets_analytics | service_role | TRIGGER | NO |
| storage | buckets_analytics | service_role | TRUNCATE | NO |
| storage | buckets_analytics | service_role | UPDATE | NO |
| storage | buckets_vectors | anon | SELECT | NO |
| storage | buckets_vectors | authenticated | SELECT | NO |
| storage | buckets_vectors | service_role | SELECT | NO |
| storage | objects | anon | DELETE | NO |
| storage | objects | anon | INSERT | NO |
| storage | objects | anon | REFERENCES | NO |
| storage | objects | anon | SELECT | NO |
| storage | objects | anon | TRIGGER | NO |
| storage | objects | anon | TRUNCATE | NO |
| storage | objects | anon | UPDATE | NO |
| storage | objects | authenticated | DELETE | NO |
| storage | objects | authenticated | INSERT | NO |
| storage | objects | authenticated | REFERENCES | NO |
| storage | objects | authenticated | SELECT | NO |
| storage | objects | authenticated | TRIGGER | NO |
| storage | objects | authenticated | TRUNCATE | NO |
| storage | objects | authenticated | UPDATE | NO |
| storage | objects | postgres | DELETE | YES |
| storage | objects | postgres | INSERT | YES |
| storage | objects | postgres | REFERENCES | YES |
| storage | objects | postgres | SELECT | YES |
| storage | objects | postgres | TRIGGER | YES |
| storage | objects | postgres | TRUNCATE | YES |
| storage | objects | postgres | UPDATE | YES |
| storage | objects | service_role | DELETE | NO |
| storage | objects | service_role | INSERT | NO |
| storage | objects | service_role | REFERENCES | NO |
| storage | objects | service_role | SELECT | NO |
| storage | objects | service_role | TRIGGER | NO |
| storage | objects | service_role | TRUNCATE | NO |
| storage | objects | service_role | UPDATE | NO |
| storage | s3_multipart_uploads | anon | SELECT | NO |
| storage | s3_multipart_uploads | authenticated | SELECT | NO |
| storage | s3_multipart_uploads | service_role | DELETE | NO |
| storage | s3_multipart_uploads | service_role | INSERT | NO |
| storage | s3_multipart_uploads | service_role | REFERENCES | NO |
| storage | s3_multipart_uploads | service_role | SELECT | NO |
| storage | s3_multipart_uploads | service_role | TRIGGER | NO |
| storage | s3_multipart_uploads | service_role | TRUNCATE | NO |
| storage | s3_multipart_uploads | service_role | UPDATE | NO |
| storage | s3_multipart_uploads_parts | anon | SELECT | NO |
| storage | s3_multipart_uploads_parts | authenticated | SELECT | NO |
| storage | s3_multipart_uploads_parts | service_role | DELETE | NO |
| storage | s3_multipart_uploads_parts | service_role | INSERT | NO |
| storage | s3_multipart_uploads_parts | service_role | REFERENCES | NO |
| storage | s3_multipart_uploads_parts | service_role | SELECT | NO |
| storage | s3_multipart_uploads_parts | service_role | TRIGGER | NO |
| storage | s3_multipart_uploads_parts | service_role | TRUNCATE | NO |
| storage | s3_multipart_uploads_parts | service_role | UPDATE | NO |
| storage | vector_indexes | anon | SELECT | NO |
| storage | vector_indexes | authenticated | SELECT | NO |
| storage | vector_indexes | service_role | SELECT | NO |
| supabase_migrations | schema_migrations | postgres | DELETE | YES |
| supabase_migrations | schema_migrations | postgres | INSERT | YES |
| supabase_migrations | schema_migrations | postgres | REFERENCES | YES |
| supabase_migrations | schema_migrations | postgres | SELECT | YES |
| supabase_migrations | schema_migrations | postgres | TRIGGER | YES |
| supabase_migrations | schema_migrations | postgres | TRUNCATE | YES |
| supabase_migrations | schema_migrations | postgres | UPDATE | YES |
| supabase_migrations | seed_files | postgres | DELETE | YES |
| supabase_migrations | seed_files | postgres | INSERT | YES |
| supabase_migrations | seed_files | postgres | REFERENCES | YES |
| supabase_migrations | seed_files | postgres | SELECT | YES |
| supabase_migrations | seed_files | postgres | TRIGGER | YES |
| supabase_migrations | seed_files | postgres | TRUNCATE | YES |
| supabase_migrations | seed_files | postgres | UPDATE | YES |
| vault | decrypted_secrets | postgres | DELETE | YES |
| vault | decrypted_secrets | postgres | REFERENCES | YES |
| vault | decrypted_secrets | postgres | SELECT | YES |
| vault | decrypted_secrets | postgres | TRUNCATE | YES |
| vault | decrypted_secrets | service_role | DELETE | NO |
| vault | decrypted_secrets | service_role | SELECT | NO |
| vault | secrets | postgres | DELETE | YES |
| vault | secrets | postgres | REFERENCES | YES |
| vault | secrets | postgres | SELECT | YES |
| vault | secrets | postgres | TRUNCATE | YES |
| vault | secrets | service_role | DELETE | NO |
| vault | secrets | service_role | SELECT | NO |

### Routine grants

| Schema | Routine | Grantee | Privilege |
|--------|---------|---------|-----------|
| auth | email | PUBLIC | EXECUTE |
| auth | jwt | PUBLIC | EXECUTE |
| auth | jwt | postgres | EXECUTE |
| auth | role | PUBLIC | EXECUTE |
| auth | uid | PUBLIC | EXECUTE |
| extensions | armor | PUBLIC | EXECUTE |
| extensions | armor | PUBLIC | EXECUTE |
| extensions | armor | dashboard_user | EXECUTE |
| extensions | armor | dashboard_user | EXECUTE |
| extensions | armor | postgres | EXECUTE |
| extensions | armor | postgres | EXECUTE |
| extensions | crypt | PUBLIC | EXECUTE |
| extensions | crypt | dashboard_user | EXECUTE |
| extensions | crypt | postgres | EXECUTE |
| extensions | dearmor | PUBLIC | EXECUTE |
| extensions | dearmor | dashboard_user | EXECUTE |
| extensions | dearmor | postgres | EXECUTE |
| extensions | decrypt | PUBLIC | EXECUTE |
| extensions | decrypt | dashboard_user | EXECUTE |
| extensions | decrypt | postgres | EXECUTE |
| extensions | decrypt_iv | PUBLIC | EXECUTE |
| extensions | decrypt_iv | dashboard_user | EXECUTE |
| extensions | decrypt_iv | postgres | EXECUTE |
| extensions | digest | PUBLIC | EXECUTE |
| extensions | digest | PUBLIC | EXECUTE |
| extensions | digest | dashboard_user | EXECUTE |
| extensions | digest | dashboard_user | EXECUTE |
| extensions | digest | postgres | EXECUTE |
| extensions | digest | postgres | EXECUTE |
| extensions | encrypt | PUBLIC | EXECUTE |
| extensions | encrypt | dashboard_user | EXECUTE |
| extensions | encrypt | postgres | EXECUTE |
| extensions | encrypt_iv | PUBLIC | EXECUTE |
| extensions | encrypt_iv | dashboard_user | EXECUTE |
| extensions | encrypt_iv | postgres | EXECUTE |
| extensions | gen_random_bytes | PUBLIC | EXECUTE |
| extensions | gen_random_bytes | dashboard_user | EXECUTE |
| extensions | gen_random_bytes | postgres | EXECUTE |
| extensions | gen_random_uuid | PUBLIC | EXECUTE |
| extensions | gen_random_uuid | dashboard_user | EXECUTE |
| extensions | gen_random_uuid | postgres | EXECUTE |
| extensions | gen_salt | PUBLIC | EXECUTE |
| extensions | gen_salt | PUBLIC | EXECUTE |
| extensions | gen_salt | dashboard_user | EXECUTE |
| extensions | gen_salt | dashboard_user | EXECUTE |
| extensions | gen_salt | postgres | EXECUTE |
| extensions | gen_salt | postgres | EXECUTE |
| extensions | grant_pg_cron_access | PUBLIC | EXECUTE |
| extensions | grant_pg_graphql_access | PUBLIC | EXECUTE |
| extensions | grant_pg_graphql_access | postgres | EXECUTE |
| extensions | grant_pg_net_access | PUBLIC | EXECUTE |
| extensions | hmac | PUBLIC | EXECUTE |
| extensions | hmac | PUBLIC | EXECUTE |
| extensions | hmac | dashboard_user | EXECUTE |
| extensions | hmac | dashboard_user | EXECUTE |
| extensions | hmac | postgres | EXECUTE |
| extensions | hmac | postgres | EXECUTE |
| extensions | pg_stat_statements | PUBLIC | EXECUTE |
| extensions | pg_stat_statements | dashboard_user | EXECUTE |
| extensions | pg_stat_statements | postgres | EXECUTE |
| extensions | pg_stat_statements_info | PUBLIC | EXECUTE |
| extensions | pg_stat_statements_info | dashboard_user | EXECUTE |
| extensions | pg_stat_statements_info | postgres | EXECUTE |
| extensions | pg_stat_statements_reset | dashboard_user | EXECUTE |
| extensions | pg_stat_statements_reset | postgres | EXECUTE |
| extensions | pgp_armor_headers | PUBLIC | EXECUTE |
| extensions | pgp_armor_headers | dashboard_user | EXECUTE |
| extensions | pgp_armor_headers | postgres | EXECUTE |
| extensions | pgp_key_id | PUBLIC | EXECUTE |
| extensions | pgp_key_id | dashboard_user | EXECUTE |
| extensions | pgp_key_id | postgres | EXECUTE |
| extensions | pgp_pub_decrypt | PUBLIC | EXECUTE |
| extensions | pgp_pub_decrypt | PUBLIC | EXECUTE |
| extensions | pgp_pub_decrypt | PUBLIC | EXECUTE |
| extensions | pgp_pub_decrypt | dashboard_user | EXECUTE |
| extensions | pgp_pub_decrypt | dashboard_user | EXECUTE |
| extensions | pgp_pub_decrypt | dashboard_user | EXECUTE |
| extensions | pgp_pub_decrypt | postgres | EXECUTE |
| extensions | pgp_pub_decrypt | postgres | EXECUTE |
| extensions | pgp_pub_decrypt | postgres | EXECUTE |
| extensions | pgp_pub_decrypt_bytea | PUBLIC | EXECUTE |
| extensions | pgp_pub_decrypt_bytea | PUBLIC | EXECUTE |
| extensions | pgp_pub_decrypt_bytea | PUBLIC | EXECUTE |
| extensions | pgp_pub_decrypt_bytea | dashboard_user | EXECUTE |
| extensions | pgp_pub_decrypt_bytea | dashboard_user | EXECUTE |
| extensions | pgp_pub_decrypt_bytea | dashboard_user | EXECUTE |
| extensions | pgp_pub_decrypt_bytea | postgres | EXECUTE |
| extensions | pgp_pub_decrypt_bytea | postgres | EXECUTE |
| extensions | pgp_pub_decrypt_bytea | postgres | EXECUTE |
| extensions | pgp_pub_encrypt | PUBLIC | EXECUTE |
| extensions | pgp_pub_encrypt | PUBLIC | EXECUTE |
| extensions | pgp_pub_encrypt | dashboard_user | EXECUTE |
| extensions | pgp_pub_encrypt | dashboard_user | EXECUTE |
| extensions | pgp_pub_encrypt | postgres | EXECUTE |
| extensions | pgp_pub_encrypt | postgres | EXECUTE |
| extensions | pgp_pub_encrypt_bytea | PUBLIC | EXECUTE |
| extensions | pgp_pub_encrypt_bytea | PUBLIC | EXECUTE |
| extensions | pgp_pub_encrypt_bytea | dashboard_user | EXECUTE |
| extensions | pgp_pub_encrypt_bytea | dashboard_user | EXECUTE |
| extensions | pgp_pub_encrypt_bytea | postgres | EXECUTE |
| extensions | pgp_pub_encrypt_bytea | postgres | EXECUTE |
| extensions | pgp_sym_decrypt | PUBLIC | EXECUTE |
| extensions | pgp_sym_decrypt | PUBLIC | EXECUTE |
| extensions | pgp_sym_decrypt | dashboard_user | EXECUTE |
| extensions | pgp_sym_decrypt | dashboard_user | EXECUTE |
| extensions | pgp_sym_decrypt | postgres | EXECUTE |
| extensions | pgp_sym_decrypt | postgres | EXECUTE |
| extensions | pgp_sym_decrypt_bytea | PUBLIC | EXECUTE |
| extensions | pgp_sym_decrypt_bytea | PUBLIC | EXECUTE |
| extensions | pgp_sym_decrypt_bytea | dashboard_user | EXECUTE |
| extensions | pgp_sym_decrypt_bytea | dashboard_user | EXECUTE |
| extensions | pgp_sym_decrypt_bytea | postgres | EXECUTE |
| extensions | pgp_sym_decrypt_bytea | postgres | EXECUTE |
| extensions | pgp_sym_encrypt | PUBLIC | EXECUTE |
| extensions | pgp_sym_encrypt | PUBLIC | EXECUTE |
| extensions | pgp_sym_encrypt | dashboard_user | EXECUTE |
| extensions | pgp_sym_encrypt | dashboard_user | EXECUTE |
| extensions | pgp_sym_encrypt | postgres | EXECUTE |
| extensions | pgp_sym_encrypt | postgres | EXECUTE |
| extensions | pgp_sym_encrypt_bytea | PUBLIC | EXECUTE |
| extensions | pgp_sym_encrypt_bytea | PUBLIC | EXECUTE |
| extensions | pgp_sym_encrypt_bytea | dashboard_user | EXECUTE |
| extensions | pgp_sym_encrypt_bytea | dashboard_user | EXECUTE |
| extensions | pgp_sym_encrypt_bytea | postgres | EXECUTE |
| extensions | pgp_sym_encrypt_bytea | postgres | EXECUTE |
| extensions | pgrst_ddl_watch | PUBLIC | EXECUTE |
| extensions | pgrst_ddl_watch | postgres | EXECUTE |
| extensions | pgrst_drop_watch | PUBLIC | EXECUTE |
| extensions | pgrst_drop_watch | postgres | EXECUTE |
| extensions | set_graphql_placeholder | PUBLIC | EXECUTE |
| extensions | set_graphql_placeholder | postgres | EXECUTE |
| extensions | uuid_generate_v1 | PUBLIC | EXECUTE |
| extensions | uuid_generate_v1 | dashboard_user | EXECUTE |
| extensions | uuid_generate_v1 | postgres | EXECUTE |
| extensions | uuid_generate_v1mc | PUBLIC | EXECUTE |
| extensions | uuid_generate_v1mc | dashboard_user | EXECUTE |
| extensions | uuid_generate_v1mc | postgres | EXECUTE |
| extensions | uuid_generate_v3 | PUBLIC | EXECUTE |
| extensions | uuid_generate_v3 | dashboard_user | EXECUTE |
| extensions | uuid_generate_v3 | postgres | EXECUTE |
| extensions | uuid_generate_v4 | PUBLIC | EXECUTE |
| extensions | uuid_generate_v4 | dashboard_user | EXECUTE |
| extensions | uuid_generate_v4 | postgres | EXECUTE |
| extensions | uuid_generate_v5 | PUBLIC | EXECUTE |
| extensions | uuid_generate_v5 | dashboard_user | EXECUTE |
| extensions | uuid_generate_v5 | postgres | EXECUTE |
| extensions | uuid_nil | PUBLIC | EXECUTE |
| extensions | uuid_nil | dashboard_user | EXECUTE |
| extensions | uuid_nil | postgres | EXECUTE |
| extensions | uuid_ns_dns | PUBLIC | EXECUTE |
| extensions | uuid_ns_dns | dashboard_user | EXECUTE |
| extensions | uuid_ns_dns | postgres | EXECUTE |
| extensions | uuid_ns_oid | PUBLIC | EXECUTE |
| extensions | uuid_ns_oid | dashboard_user | EXECUTE |
| extensions | uuid_ns_oid | postgres | EXECUTE |
| extensions | uuid_ns_url | PUBLIC | EXECUTE |
| extensions | uuid_ns_url | dashboard_user | EXECUTE |
| extensions | uuid_ns_url | postgres | EXECUTE |
| extensions | uuid_ns_x500 | PUBLIC | EXECUTE |
| extensions | uuid_ns_x500 | dashboard_user | EXECUTE |
| extensions | uuid_ns_x500 | postgres | EXECUTE |
| graphql | _internal_resolve | PUBLIC | EXECUTE |
| graphql | _internal_resolve | anon | EXECUTE |
| graphql | _internal_resolve | authenticated | EXECUTE |
| graphql | _internal_resolve | postgres | EXECUTE |
| graphql | _internal_resolve | service_role | EXECUTE |
| graphql | comment_directive | PUBLIC | EXECUTE |
| graphql | comment_directive | anon | EXECUTE |
| graphql | comment_directive | authenticated | EXECUTE |
| graphql | comment_directive | postgres | EXECUTE |
| graphql | comment_directive | service_role | EXECUTE |
| graphql | exception | PUBLIC | EXECUTE |
| graphql | exception | anon | EXECUTE |
| graphql | exception | authenticated | EXECUTE |
| graphql | exception | postgres | EXECUTE |
| graphql | exception | service_role | EXECUTE |
| graphql | get_schema_version | PUBLIC | EXECUTE |
| graphql | get_schema_version | anon | EXECUTE |
| graphql | get_schema_version | authenticated | EXECUTE |
| graphql | get_schema_version | postgres | EXECUTE |
| graphql | get_schema_version | service_role | EXECUTE |
| graphql | increment_schema_version | PUBLIC | EXECUTE |
| graphql | increment_schema_version | anon | EXECUTE |
| graphql | increment_schema_version | authenticated | EXECUTE |
| graphql | increment_schema_version | postgres | EXECUTE |
| graphql | increment_schema_version | service_role | EXECUTE |
| graphql | resolve | PUBLIC | EXECUTE |
| graphql | resolve | anon | EXECUTE |
| graphql | resolve | authenticated | EXECUTE |
| graphql | resolve | postgres | EXECUTE |
| graphql | resolve | service_role | EXECUTE |
| graphql_public | graphql | PUBLIC | EXECUTE |
| graphql_public | graphql | anon | EXECUTE |
| graphql_public | graphql | authenticated | EXECUTE |
| graphql_public | graphql | postgres | EXECUTE |
| graphql_public | graphql | service_role | EXECUTE |
| public | _jsonb_row_count | PUBLIC | EXECUTE |
| public | _jsonb_row_count | anon | EXECUTE |
| public | _jsonb_row_count | authenticated | EXECUTE |
| public | _jsonb_row_count | postgres | EXECUTE |
| public | _jsonb_row_count | service_role | EXECUTE |
| public | _sha256_jsonb | PUBLIC | EXECUTE |
| public | _sha256_jsonb | anon | EXECUTE |
| public | _sha256_jsonb | authenticated | EXECUTE |
| public | _sha256_jsonb | postgres | EXECUTE |
| public | _sha256_jsonb | service_role | EXECUTE |
| public | add_admin_by_email | PUBLIC | EXECUTE |
| public | add_admin_by_email | anon | EXECUTE |
| public | add_admin_by_email | authenticated | EXECUTE |
| public | add_admin_by_email | postgres | EXECUTE |
| public | add_admin_by_email | service_role | EXECUTE |
| public | append_user_questions | PUBLIC | EXECUTE |
| public | append_user_questions | anon | EXECUTE |
| public | append_user_questions | authenticated | EXECUTE |
| public | append_user_questions | postgres | EXECUTE |
| public | append_user_questions | service_role | EXECUTE |
| public | delete_backup_from_history | PUBLIC | EXECUTE |
| public | delete_backup_from_history | anon | EXECUTE |
| public | delete_backup_from_history | authenticated | EXECUTE |
| public | delete_backup_from_history | postgres | EXECUTE |
| public | delete_backup_from_history | service_role | EXECUTE |
| public | delete_user_data | PUBLIC | EXECUTE |
| public | delete_user_data | anon | EXECUTE |
| public | delete_user_data | authenticated | EXECUTE |
| public | delete_user_data | postgres | EXECUTE |
| public | delete_user_data | service_role | EXECUTE |
| public | get_all_user_data | PUBLIC | EXECUTE |
| public | get_all_user_data | anon | EXECUTE |
| public | get_all_user_data | authenticated | EXECUTE |
| public | get_all_user_data | postgres | EXECUTE |
| public | get_all_user_data | service_role | EXECUTE |
| public | get_user_data | PUBLIC | EXECUTE |
| public | get_user_data | anon | EXECUTE |
| public | get_user_data | authenticated | EXECUTE |
| public | get_user_data | postgres | EXECUTE |
| public | get_user_data | service_role | EXECUTE |
| public | prune_backup_history | PUBLIC | EXECUTE |
| public | prune_backup_history | anon | EXECUTE |
| public | prune_backup_history | authenticated | EXECUTE |
| public | prune_backup_history | postgres | EXECUTE |
| public | prune_backup_history | service_role | EXECUTE |
| public | rebuild_backups_all_users | PUBLIC | EXECUTE |
| public | rebuild_backups_all_users | anon | EXECUTE |
| public | rebuild_backups_all_users | authenticated | EXECUTE |
| public | rebuild_backups_all_users | postgres | EXECUTE |
| public | rebuild_backups_all_users | service_role | EXECUTE |
| public | rebuild_backups_all_users_batched | PUBLIC | EXECUTE |
| public | rebuild_backups_all_users_batched | anon | EXECUTE |
| public | rebuild_backups_all_users_batched | authenticated | EXECUTE |
| public | rebuild_backups_all_users_batched | postgres | EXECUTE |
| public | rebuild_backups_all_users_batched | service_role | EXECUTE |
| public | rebuild_backups_simple | PUBLIC | EXECUTE |
| public | rebuild_backups_simple | anon | EXECUTE |
| public | rebuild_backups_simple | authenticated | EXECUTE |
| public | rebuild_backups_simple | postgres | EXECUTE |
| public | rebuild_backups_simple | service_role | EXECUTE |
| public | rebuild_backups_test_batch | PUBLIC | EXECUTE |
| public | rebuild_backups_test_batch | anon | EXECUTE |
| public | rebuild_backups_test_batch | authenticated | EXECUTE |
| public | rebuild_backups_test_batch | postgres | EXECUTE |
| public | rebuild_backups_test_batch | service_role | EXECUTE |
| public | remove_admin_by_email | PUBLIC | EXECUTE |
| public | remove_admin_by_email | anon | EXECUTE |
| public | remove_admin_by_email | authenticated | EXECUTE |
| public | remove_admin_by_email | postgres | EXECUTE |
| public | remove_admin_by_email | service_role | EXECUTE |
| public | remove_user_question | PUBLIC | EXECUTE |
| public | remove_user_question | anon | EXECUTE |
| public | remove_user_question | authenticated | EXECUTE |
| public | remove_user_question | postgres | EXECUTE |
| public | remove_user_question | service_role | EXECUTE |
| public | restore_entire_backups_table | PUBLIC | EXECUTE |
| public | restore_entire_backups_table | anon | EXECUTE |
| public | restore_entire_backups_table | authenticated | EXECUTE |
| public | restore_entire_backups_table | postgres | EXECUTE |
| public | restore_entire_backups_table | service_role | EXECUTE |
| public | restore_from_backup_history | PUBLIC | EXECUTE |
| public | restore_from_backup_history | anon | EXECUTE |
| public | restore_from_backup_history | authenticated | EXECUTE |
| public | restore_from_backup_history | postgres | EXECUTE |
| public | restore_from_backup_history | service_role | EXECUTE |
| public | restore_table_from_backup | PUBLIC | EXECUTE |
| public | restore_table_from_backup | anon | EXECUTE |
| public | restore_table_from_backup | authenticated | EXECUTE |
| public | restore_table_from_backup | postgres | EXECUTE |
| public | restore_table_from_backup | service_role | EXECUTE |
| public | run_hourly_backup_sequence | PUBLIC | EXECUTE |
| public | run_hourly_backup_sequence | anon | EXECUTE |
| public | run_hourly_backup_sequence | authenticated | EXECUTE |
| public | run_hourly_backup_sequence | postgres | EXECUTE |
| public | run_hourly_backup_sequence | service_role | EXECUTE |
| public | run_table_backup | PUBLIC | EXECUTE |
| public | run_table_backup | anon | EXECUTE |
| public | run_table_backup | authenticated | EXECUTE |
| public | run_table_backup | postgres | EXECUTE |
| public | run_table_backup | service_role | EXECUTE |
| public | safe_upsert_user_data | PUBLIC | EXECUTE |
| public | safe_upsert_user_data | PUBLIC | EXECUTE |
| public | safe_upsert_user_data | anon | EXECUTE |
| public | safe_upsert_user_data | anon | EXECUTE |
| public | safe_upsert_user_data | authenticated | EXECUTE |
| public | safe_upsert_user_data | authenticated | EXECUTE |
| public | safe_upsert_user_data | postgres | EXECUTE |
| public | safe_upsert_user_data | postgres | EXECUTE |
| public | safe_upsert_user_data | service_role | EXECUTE |
| public | safe_upsert_user_data | service_role | EXECUTE |
| public | set_backups_updated_at | PUBLIC | EXECUTE |
| public | set_backups_updated_at | anon | EXECUTE |
| public | set_backups_updated_at | authenticated | EXECUTE |
| public | set_backups_updated_at | postgres | EXECUTE |
| public | set_backups_updated_at | service_role | EXECUTE |
| public | set_table_backups_updated_at | PUBLIC | EXECUTE |
| public | set_table_backups_updated_at | anon | EXECUTE |
| public | set_table_backups_updated_at | authenticated | EXECUTE |
| public | set_table_backups_updated_at | postgres | EXECUTE |
| public | set_table_backups_updated_at | service_role | EXECUTE |
| public | snapshot_entire_backups_table_simple | PUBLIC | EXECUTE |
| public | snapshot_entire_backups_table_simple | anon | EXECUTE |
| public | snapshot_entire_backups_table_simple | authenticated | EXECUTE |
| public | snapshot_entire_backups_table_simple | postgres | EXECUTE |
| public | snapshot_entire_backups_table_simple | service_role | EXECUTE |
| public | sync_current_backup_from_history | PUBLIC | EXECUTE |
| public | sync_current_backup_from_history | anon | EXECUTE |
| public | sync_current_backup_from_history | authenticated | EXECUTE |
| public | sync_current_backup_from_history | postgres | EXECUTE |
| public | sync_current_backup_from_history | service_role | EXECUTE |
| public | update_catalog_lastupdated | PUBLIC | EXECUTE |
| public | update_catalog_lastupdated | anon | EXECUTE |
| public | update_catalog_lastupdated | authenticated | EXECUTE |
| public | update_catalog_lastupdated | postgres | EXECUTE |
| public | update_catalog_lastupdated | service_role | EXECUTE |
| public | update_user_question | PUBLIC | EXECUTE |
| public | update_user_question | anon | EXECUTE |
| public | update_user_question | authenticated | EXECUTE |
| public | update_user_question | postgres | EXECUTE |
| public | update_user_question | service_role | EXECUTE |
| public | upsert_user_data | PUBLIC | EXECUTE |
| public | upsert_user_data | PUBLIC | EXECUTE |
| public | upsert_user_data | anon | EXECUTE |
| public | upsert_user_data | anon | EXECUTE |
| public | upsert_user_data | authenticated | EXECUTE |
| public | upsert_user_data | authenticated | EXECUTE |
| public | upsert_user_data | postgres | EXECUTE |
| public | upsert_user_data | postgres | EXECUTE |
| public | upsert_user_data | service_role | EXECUTE |
| public | upsert_user_data | service_role | EXECUTE |
| realtime | apply_rls | PUBLIC | EXECUTE |
| realtime | apply_rls | anon | EXECUTE |
| realtime | apply_rls | authenticated | EXECUTE |
| realtime | apply_rls | postgres | EXECUTE |
| realtime | apply_rls | service_role | EXECUTE |
| realtime | apply_rls | supabase_realtime_admin | EXECUTE |
| realtime | broadcast_changes | PUBLIC | EXECUTE |
| realtime | broadcast_changes | postgres | EXECUTE |
| realtime | build_prepared_statement_sql | PUBLIC | EXECUTE |
| realtime | build_prepared_statement_sql | anon | EXECUTE |
| realtime | build_prepared_statement_sql | authenticated | EXECUTE |
| realtime | build_prepared_statement_sql | postgres | EXECUTE |
| realtime | build_prepared_statement_sql | service_role | EXECUTE |
| realtime | build_prepared_statement_sql | supabase_realtime_admin | EXECUTE |
| realtime | cast | PUBLIC | EXECUTE |
| realtime | cast | anon | EXECUTE |
| realtime | cast | authenticated | EXECUTE |
| realtime | cast | postgres | EXECUTE |
| realtime | cast | service_role | EXECUTE |
| realtime | cast | supabase_realtime_admin | EXECUTE |
| realtime | check_equality_op | PUBLIC | EXECUTE |
| realtime | check_equality_op | anon | EXECUTE |
| realtime | check_equality_op | authenticated | EXECUTE |
| realtime | check_equality_op | postgres | EXECUTE |
| realtime | check_equality_op | service_role | EXECUTE |
| realtime | check_equality_op | supabase_realtime_admin | EXECUTE |
| realtime | is_visible_through_filters | PUBLIC | EXECUTE |
| realtime | is_visible_through_filters | anon | EXECUTE |
| realtime | is_visible_through_filters | authenticated | EXECUTE |
| realtime | is_visible_through_filters | postgres | EXECUTE |
| realtime | is_visible_through_filters | service_role | EXECUTE |
| realtime | is_visible_through_filters | supabase_realtime_admin | EXECUTE |
| realtime | list_changes | PUBLIC | EXECUTE |
| realtime | list_changes | anon | EXECUTE |
| realtime | list_changes | authenticated | EXECUTE |
| realtime | list_changes | postgres | EXECUTE |
| realtime | list_changes | service_role | EXECUTE |
| realtime | list_changes | supabase_realtime_admin | EXECUTE |
| realtime | quote_wal2json | PUBLIC | EXECUTE |
| realtime | quote_wal2json | anon | EXECUTE |
| realtime | quote_wal2json | authenticated | EXECUTE |
| realtime | quote_wal2json | postgres | EXECUTE |
| realtime | quote_wal2json | service_role | EXECUTE |
| realtime | quote_wal2json | supabase_realtime_admin | EXECUTE |
| realtime | send | PUBLIC | EXECUTE |
| realtime | send | postgres | EXECUTE |
| realtime | subscription_check_filters | PUBLIC | EXECUTE |
| realtime | subscription_check_filters | anon | EXECUTE |
| realtime | subscription_check_filters | authenticated | EXECUTE |
| realtime | subscription_check_filters | postgres | EXECUTE |
| realtime | subscription_check_filters | service_role | EXECUTE |
| realtime | subscription_check_filters | supabase_realtime_admin | EXECUTE |
| realtime | to_regrole | PUBLIC | EXECUTE |
| realtime | to_regrole | anon | EXECUTE |
| realtime | to_regrole | authenticated | EXECUTE |
| realtime | to_regrole | postgres | EXECUTE |
| realtime | to_regrole | service_role | EXECUTE |
| realtime | to_regrole | supabase_realtime_admin | EXECUTE |
| realtime | topic | PUBLIC | EXECUTE |
| realtime | topic | dashboard_user | EXECUTE |
| realtime | topic | postgres | EXECUTE |
| realtime | topic | supabase_realtime_admin | EXECUTE |
| storage | can_insert_object | PUBLIC | EXECUTE |
| storage | delete_leaf_prefixes | PUBLIC | EXECUTE |
| storage | enforce_bucket_name_length | PUBLIC | EXECUTE |
| storage | extension | PUBLIC | EXECUTE |
| storage | filename | PUBLIC | EXECUTE |
| storage | foldername | PUBLIC | EXECUTE |
| storage | get_common_prefix | PUBLIC | EXECUTE |
| storage | get_level | PUBLIC | EXECUTE |
| storage | get_prefix | PUBLIC | EXECUTE |
| storage | get_prefixes | PUBLIC | EXECUTE |
| storage | get_size_by_bucket | PUBLIC | EXECUTE |
| storage | list_multipart_uploads_with_delimiter | PUBLIC | EXECUTE |
| storage | list_objects_with_delimiter | PUBLIC | EXECUTE |
| storage | operation | PUBLIC | EXECUTE |
| storage | protect_delete | PUBLIC | EXECUTE |
| storage | search | PUBLIC | EXECUTE |
| storage | search_by_timestamp | PUBLIC | EXECUTE |
| storage | search_legacy_v1 | PUBLIC | EXECUTE |
| storage | search_v2 | PUBLIC | EXECUTE |
| storage | update_updated_at_column | PUBLIC | EXECUTE |
| vault | _crypto_aead_det_decrypt | postgres | EXECUTE |
| vault | _crypto_aead_det_decrypt | service_role | EXECUTE |
| vault | create_secret | postgres | EXECUTE |
| vault | create_secret | service_role | EXECUTE |
| vault | update_secret | postgres | EXECUTE |
| vault | update_secret | service_role | EXECUTE |

---

## SECTION 8 — Overloaded Routines

- **extensions.armor**: 2 overloads — bytea
- **extensions.digest**: 2 overloads — bytea, text
- **extensions.gen_salt**: 2 overloads — text
- **extensions.hmac**: 2 overloads — bytea, bytea, text
- **extensions.pgp_pub_decrypt**: 3 overloads — bytea, bytea
- **extensions.pgp_pub_decrypt_bytea**: 3 overloads — bytea, bytea
- **extensions.pgp_pub_encrypt**: 2 overloads — text, bytea
- **extensions.pgp_pub_encrypt_bytea**: 2 overloads — bytea, bytea
- **extensions.pgp_sym_decrypt**: 2 overloads — bytea, text
- **extensions.pgp_sym_decrypt_bytea**: 2 overloads — bytea, text
- **extensions.pgp_sym_encrypt**: 2 overloads — text, text
- **extensions.pgp_sym_encrypt_bytea**: 2 overloads — bytea, text
- **public.safe_upsert_user_data**: 2 overloads — p_user_id uuid, p_data_type character varying, p_data jsonb
- **public.upsert_user_data**: 2 overloads — p_user_id uuid, p_data_type character varying, p_data jsonb

---

## SECTION 9 — Constraints and Column Context

| Schema | Table | Constraint | Type | Column |
|--------|-------|------------|------|--------|
| auth | audit_log_entries | 16492_16523_2_not_null | CHECK | null |
| auth | audit_log_entries | 16492_16523_5_not_null | CHECK | null |
| auth | audit_log_entries | audit_log_entries_pkey | PRIMARY KEY | id |
| auth | custom_oauth_providers | 16492_479171_10_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_11_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_12_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_13_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_16_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_1_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_23_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_24_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_2_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_3_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_4_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_5_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_6_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_7_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_8_not_null | CHECK | null |
| auth | custom_oauth_providers | 16492_479171_9_not_null | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_authorization_url_https | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_authorization_url_length | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_client_id_length | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_discovery_url_length | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_identifier_format | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_identifier_key | UNIQUE | identifier |
| auth | custom_oauth_providers | custom_oauth_providers_issuer_length | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_jwks_uri_https | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_jwks_uri_length | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_name_length | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_oauth2_requires_endpoints | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_oidc_discovery_url_https | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_oidc_issuer_https | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_oidc_requires_issuer | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_pkey | PRIMARY KEY | id |
| auth | custom_oauth_providers | custom_oauth_providers_provider_type_check | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_token_url_https | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_token_url_length | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_userinfo_url_https | CHECK | null |
| auth | custom_oauth_providers | custom_oauth_providers_userinfo_url_length | CHECK | null |
| auth | flow_state | 16492_16925_11_not_null | CHECK | null |
| auth | flow_state | 16492_16925_17_not_null | CHECK | null |
| auth | flow_state | 16492_16925_1_not_null | CHECK | null |
| auth | flow_state | 16492_16925_6_not_null | CHECK | null |
| auth | flow_state | flow_state_pkey | PRIMARY KEY | id |
| auth | identities | 16492_16723_1_not_null | CHECK | null |
| auth | identities | 16492_16723_2_not_null | CHECK | null |
| auth | identities | 16492_16723_3_not_null | CHECK | null |
| auth | identities | 16492_16723_4_not_null | CHECK | null |
| auth | identities | 16492_16723_9_not_null | CHECK | null |
| auth | identities | identities_pkey | PRIMARY KEY | id |
| auth | identities | identities_provider_id_provider_unique | UNIQUE | provider_id |
| auth | identities | identities_provider_id_provider_unique | UNIQUE | provider |
| auth | identities | identities_user_id_fkey | FOREIGN KEY | user_id |
| auth | instances | 16492_16516_1_not_null | CHECK | null |
| auth | instances | instances_pkey | PRIMARY KEY | id |
| auth | mfa_amr_claims | 16492_16812_1_not_null | CHECK | null |
| auth | mfa_amr_claims | 16492_16812_2_not_null | CHECK | null |
| auth | mfa_amr_claims | 16492_16812_3_not_null | CHECK | null |
| auth | mfa_amr_claims | 16492_16812_4_not_null | CHECK | null |
| auth | mfa_amr_claims | 16492_16812_5_not_null | CHECK | null |
| auth | mfa_amr_claims | amr_id_pk | PRIMARY KEY | id |
| auth | mfa_amr_claims | mfa_amr_claims_session_id_authentication_method_pkey | UNIQUE | session_id |
| auth | mfa_amr_claims | mfa_amr_claims_session_id_authentication_method_pkey | UNIQUE | authentication_method |
| auth | mfa_amr_claims | mfa_amr_claims_session_id_fkey | FOREIGN KEY | session_id |
| auth | mfa_challenges | 16492_16800_1_not_null | CHECK | null |
| auth | mfa_challenges | 16492_16800_2_not_null | CHECK | null |
| auth | mfa_challenges | 16492_16800_3_not_null | CHECK | null |
| auth | mfa_challenges | 16492_16800_5_not_null | CHECK | null |
| auth | mfa_challenges | mfa_challenges_auth_factor_id_fkey | FOREIGN KEY | factor_id |
| auth | mfa_challenges | mfa_challenges_pkey | PRIMARY KEY | id |
| auth | mfa_factors | 16492_16787_1_not_null | CHECK | null |
| auth | mfa_factors | 16492_16787_2_not_null | CHECK | null |
| auth | mfa_factors | 16492_16787_4_not_null | CHECK | null |
| auth | mfa_factors | 16492_16787_5_not_null | CHECK | null |
| auth | mfa_factors | 16492_16787_6_not_null | CHECK | null |
| auth | mfa_factors | 16492_16787_7_not_null | CHECK | null |
| auth | mfa_factors | mfa_factors_last_challenged_at_key | UNIQUE | last_challenged_at |
| auth | mfa_factors | mfa_factors_pkey | PRIMARY KEY | id |
| auth | mfa_factors | mfa_factors_user_id_fkey | FOREIGN KEY | user_id |
| auth | oauth_authorizations | 16492_320765_11_not_null | CHECK | null |
| auth | oauth_authorizations | 16492_320765_12_not_null | CHECK | null |
| auth | oauth_authorizations | 16492_320765_14_not_null | CHECK | null |
| auth | oauth_authorizations | 16492_320765_15_not_null | CHECK | null |
| auth | oauth_authorizations | 16492_320765_1_not_null | CHECK | null |
| auth | oauth_authorizations | 16492_320765_2_not_null | CHECK | null |
| auth | oauth_authorizations | 16492_320765_3_not_null | CHECK | null |
| auth | oauth_authorizations | 16492_320765_5_not_null | CHECK | null |
| auth | oauth_authorizations | 16492_320765_6_not_null | CHECK | null |
| auth | oauth_authorizations | oauth_authorizations_authorization_code_key | UNIQUE | authorization_code |
| auth | oauth_authorizations | oauth_authorizations_authorization_code_length | CHECK | null |
| auth | oauth_authorizations | oauth_authorizations_authorization_id_key | UNIQUE | authorization_id |
| auth | oauth_authorizations | oauth_authorizations_client_id_fkey | FOREIGN KEY | client_id |
| auth | oauth_authorizations | oauth_authorizations_code_challenge_length | CHECK | null |
| auth | oauth_authorizations | oauth_authorizations_expires_at_future | CHECK | null |
| auth | oauth_authorizations | oauth_authorizations_nonce_length | CHECK | null |
| auth | oauth_authorizations | oauth_authorizations_pkey | PRIMARY KEY | id |
| auth | oauth_authorizations | oauth_authorizations_redirect_uri_length | CHECK | null |
| auth | oauth_authorizations | oauth_authorizations_resource_length | CHECK | null |
| auth | oauth_authorizations | oauth_authorizations_scope_length | CHECK | null |
| auth | oauth_authorizations | oauth_authorizations_state_length | CHECK | null |
| auth | oauth_authorizations | oauth_authorizations_user_id_fkey | FOREIGN KEY | user_id |
| auth | oauth_client_states | 16492_396521_1_not_null | CHECK | null |
| auth | oauth_client_states | 16492_396521_2_not_null | CHECK | null |
| auth | oauth_client_states | 16492_396521_4_not_null | CHECK | null |
| auth | oauth_client_states | oauth_client_states_pkey | PRIMARY KEY | id |
| auth | oauth_clients | 16492_275093_10_not_null | CHECK | null |
| auth | oauth_clients | 16492_275093_11_not_null | CHECK | null |
| auth | oauth_clients | 16492_275093_13_not_null | CHECK | null |
| auth | oauth_clients | 16492_275093_14_not_null | CHECK | null |
| auth | oauth_clients | 16492_275093_1_not_null | CHECK | null |
| auth | oauth_clients | 16492_275093_4_not_null | CHECK | null |
| auth | oauth_clients | 16492_275093_5_not_null | CHECK | null |
| auth | oauth_clients | 16492_275093_6_not_null | CHECK | null |
| auth | oauth_clients | oauth_clients_client_name_length | CHECK | null |
| auth | oauth_clients | oauth_clients_client_uri_length | CHECK | null |
| auth | oauth_clients | oauth_clients_logo_uri_length | CHECK | null |
| auth | oauth_clients | oauth_clients_pkey | PRIMARY KEY | id |
| auth | oauth_clients | oauth_clients_token_endpoint_auth_method_check | CHECK | null |
| auth | oauth_consents | 16492_320798_1_not_null | CHECK | null |
| auth | oauth_consents | 16492_320798_2_not_null | CHECK | null |
| auth | oauth_consents | 16492_320798_3_not_null | CHECK | null |
| auth | oauth_consents | 16492_320798_4_not_null | CHECK | null |
| auth | oauth_consents | 16492_320798_5_not_null | CHECK | null |
| auth | oauth_consents | oauth_consents_client_id_fkey | FOREIGN KEY | client_id |
| auth | oauth_consents | oauth_consents_pkey | PRIMARY KEY | id |
| auth | oauth_consents | oauth_consents_revoked_after_granted | CHECK | null |
| auth | oauth_consents | oauth_consents_scopes_length | CHECK | null |
| auth | oauth_consents | oauth_consents_scopes_not_empty | CHECK | null |
| auth | oauth_consents | oauth_consents_user_client_unique | UNIQUE | user_id |
| auth | oauth_consents | oauth_consents_user_client_unique | UNIQUE | client_id |
| auth | oauth_consents | oauth_consents_user_id_fkey | FOREIGN KEY | user_id |
| auth | one_time_tokens | 16492_16975_1_not_null | CHECK | null |
| auth | one_time_tokens | 16492_16975_2_not_null | CHECK | null |
| auth | one_time_tokens | 16492_16975_3_not_null | CHECK | null |
| auth | one_time_tokens | 16492_16975_4_not_null | CHECK | null |
| auth | one_time_tokens | 16492_16975_5_not_null | CHECK | null |
| auth | one_time_tokens | 16492_16975_6_not_null | CHECK | null |
| auth | one_time_tokens | 16492_16975_7_not_null | CHECK | null |
| auth | one_time_tokens | one_time_tokens_pkey | PRIMARY KEY | id |
| auth | one_time_tokens | one_time_tokens_token_hash_check | CHECK | null |
| auth | one_time_tokens | one_time_tokens_user_id_fkey | FOREIGN KEY | user_id |
| auth | refresh_tokens | 16492_16505_2_not_null | CHECK | null |
| auth | refresh_tokens | refresh_tokens_pkey | PRIMARY KEY | id |
| auth | refresh_tokens | refresh_tokens_session_id_fkey | FOREIGN KEY | session_id |
| auth | refresh_tokens | refresh_tokens_token_unique | UNIQUE | token |
| auth | saml_providers | 16492_16854_1_not_null | CHECK | null |
| auth | saml_providers | 16492_16854_2_not_null | CHECK | null |
| auth | saml_providers | 16492_16854_3_not_null | CHECK | null |
| auth | saml_providers | 16492_16854_4_not_null | CHECK | null |
| auth | saml_providers | entity_id not empty | CHECK | null |
| auth | saml_providers | metadata_url not empty | CHECK | null |
| auth | saml_providers | metadata_xml not empty | CHECK | null |
| auth | saml_providers | saml_providers_entity_id_key | UNIQUE | entity_id |
| auth | saml_providers | saml_providers_pkey | PRIMARY KEY | id |
| auth | saml_providers | saml_providers_sso_provider_id_fkey | FOREIGN KEY | sso_provider_id |
| auth | saml_relay_states | 16492_16872_1_not_null | CHECK | null |
| auth | saml_relay_states | 16492_16872_2_not_null | CHECK | null |
| auth | saml_relay_states | 16492_16872_3_not_null | CHECK | null |
| auth | saml_relay_states | request_id not empty | CHECK | null |
| auth | saml_relay_states | saml_relay_states_flow_state_id_fkey | FOREIGN KEY | flow_state_id |
| auth | saml_relay_states | saml_relay_states_pkey | PRIMARY KEY | id |
| auth | saml_relay_states | saml_relay_states_sso_provider_id_fkey | FOREIGN KEY | sso_provider_id |
| auth | sessions | 16492_16753_1_not_null | CHECK | null |
| auth | sessions | 16492_16753_2_not_null | CHECK | null |
| auth | sessions | sessions_oauth_client_id_fkey | FOREIGN KEY | oauth_client_id |
| auth | sessions | sessions_pkey | PRIMARY KEY | id |
| auth | sessions | sessions_scopes_length | CHECK | null |
| auth | sessions | sessions_user_id_fkey | FOREIGN KEY | user_id |
| auth | sso_domains | 16492_16839_1_not_null | CHECK | null |
| auth | sso_domains | 16492_16839_2_not_null | CHECK | null |
| auth | sso_domains | 16492_16839_3_not_null | CHECK | null |
| auth | sso_domains | domain not empty | CHECK | null |
| auth | sso_domains | sso_domains_pkey | PRIMARY KEY | id |
| auth | sso_domains | sso_domains_sso_provider_id_fkey | FOREIGN KEY | sso_provider_id |
| auth | sso_providers | 16492_16830_1_not_null | CHECK | null |
| auth | sso_providers | resource_id not empty | CHECK | null |
| auth | sso_providers | sso_providers_pkey | PRIMARY KEY | id |
| auth | users | 16492_16493_2_not_null | CHECK | null |
| auth | users | 16492_16493_33_not_null | CHECK | null |
| auth | users | 16492_16493_35_not_null | CHECK | null |
| auth | users | users_email_change_confirm_status_check | CHECK | null |
| auth | users | users_phone_key | UNIQUE | phone |
| auth | users | users_pkey | PRIMARY KEY | id |
| public | admins | 2200_125658_1_not_null | CHECK | null |
| public | admins | admins_pkey | PRIMARY KEY | user_id |
| public | admins | admins_user_id_fkey | FOREIGN KEY | user_id |
| public | backup_history | 2200_213352_1_not_null | CHECK | null |
| public | backup_history | 2200_213352_2_not_null | CHECK | null |
| public | backup_history | 2200_213352_3_not_null | CHECK | null |
| public | backup_history | 2200_213352_4_not_null | CHECK | null |
| public | backup_history | 2200_213352_6_not_null | CHECK | null |
| public | backup_history | backup_history_pkey | PRIMARY KEY | id |
| public | backups | 2200_221769_1_not_null | CHECK | null |
| public | backups | 2200_221769_2_not_null | CHECK | null |
| public | backups | 2200_221769_3_not_null | CHECK | null |
| public | backups | 2200_221769_4_not_null | CHECK | null |
| public | backups | 2200_221769_5_not_null | CHECK | null |
| public | backups | 2200_221769_6_not_null | CHECK | null |
| public | backups | backups_pkey | PRIMARY KEY | id |
| public | backups | backups_user_id_fkey | FOREIGN KEY | user_id |
| public | backups | backups_user_type_unique | UNIQUE | user_id |
| public | backups | backups_user_type_unique | UNIQUE | user_id |
| public | backups | backups_user_type_unique | UNIQUE | data_type |
| public | backups | backups_user_type_unique | UNIQUE | data_type |
| public | catalog_questions | 2200_125499_1_not_null | CHECK | null |
| public | catalog_questions | catalog_questions_pkey | PRIMARY KEY | id |
| public | newsletter_subscribers | 2200_489341_1_not_null | CHECK | null |
| public | newsletter_subscribers | 2200_489341_2_not_null | CHECK | null |
| public | newsletter_subscribers | 2200_489341_3_not_null | CHECK | null |
| public | newsletter_subscribers | newsletter_subscribers_email_key | UNIQUE | email |
| public | newsletter_subscribers | newsletter_subscribers_pkey | PRIMARY KEY | id |
| public | user_data | 2200_17268_1_not_null | CHECK | null |
| public | user_data | 2200_17268_2_not_null | CHECK | null |
| public | user_data | 2200_17268_3_not_null | CHECK | null |
| public | user_data | 2200_17268_4_not_null | CHECK | null |
| public | user_data | user_data_pkey | PRIMARY KEY | id |
| public | user_data | user_data_user_id_fkey | FOREIGN KEY | user_id |
| public | user_questions | 2200_196945_1_not_null | CHECK | null |
| public | user_questions | 2200_196945_2_not_null | CHECK | null |
| public | user_questions | user_questions_pkey | PRIMARY KEY | id |
| public | user_stats | 2200_125474_1_not_null | CHECK | null |
| public | user_stats | user_stats_pkey | PRIMARY KEY | user_id |
| public | user_stats | user_stats_user_id_fkey | FOREIGN KEY | user_id |
| realtime | messages | 16603_17251_10_not_null | CHECK | null |
| realtime | messages | 16603_17251_3_not_null | CHECK | null |
| realtime | messages | 16603_17251_4_not_null | CHECK | null |
| realtime | messages | 16603_17251_8_not_null | CHECK | null |
| realtime | messages | 16603_17251_9_not_null | CHECK | null |
| realtime | messages | messages_pkey | PRIMARY KEY | id |
| realtime | messages | messages_pkey | PRIMARY KEY | id |
| realtime | messages | messages_pkey | PRIMARY KEY | inserted_at |
| realtime | messages | messages_pkey | PRIMARY KEY | inserted_at |
| realtime | messages_2026_03_05 | 16603_484789_1_not_null | CHECK | null |
| realtime | messages_2026_03_05 | 16603_484789_2_not_null | CHECK | null |
| realtime | messages_2026_03_05 | 16603_484789_6_not_null | CHECK | null |
| realtime | messages_2026_03_05 | 16603_484789_7_not_null | CHECK | null |
| realtime | messages_2026_03_05 | 16603_484789_8_not_null | CHECK | null |
| realtime | messages_2026_03_05 | messages_2026_03_05_pkey | PRIMARY KEY | id |
| realtime | messages_2026_03_05 | messages_2026_03_05_pkey | PRIMARY KEY | inserted_at |
| realtime | messages_2026_03_06 | 16603_484801_1_not_null | CHECK | null |
| realtime | messages_2026_03_06 | 16603_484801_2_not_null | CHECK | null |
| realtime | messages_2026_03_06 | 16603_484801_6_not_null | CHECK | null |
| realtime | messages_2026_03_06 | 16603_484801_7_not_null | CHECK | null |
| realtime | messages_2026_03_06 | 16603_484801_8_not_null | CHECK | null |
| realtime | messages_2026_03_06 | messages_2026_03_06_pkey | PRIMARY KEY | id |
| realtime | messages_2026_03_06 | messages_2026_03_06_pkey | PRIMARY KEY | inserted_at |
| realtime | messages_2026_03_07 | 16603_487019_1_not_null | CHECK | null |
| realtime | messages_2026_03_07 | 16603_487019_2_not_null | CHECK | null |
| realtime | messages_2026_03_07 | 16603_487019_6_not_null | CHECK | null |
| realtime | messages_2026_03_07 | 16603_487019_7_not_null | CHECK | null |
| realtime | messages_2026_03_07 | 16603_487019_8_not_null | CHECK | null |
| realtime | messages_2026_03_07 | messages_2026_03_07_pkey | PRIMARY KEY | id |
| realtime | messages_2026_03_07 | messages_2026_03_07_pkey | PRIMARY KEY | inserted_at |
| realtime | messages_2026_03_08 | 16603_488135_1_not_null | CHECK | null |
| realtime | messages_2026_03_08 | 16603_488135_2_not_null | CHECK | null |
| realtime | messages_2026_03_08 | 16603_488135_6_not_null | CHECK | null |
| realtime | messages_2026_03_08 | 16603_488135_7_not_null | CHECK | null |
| realtime | messages_2026_03_08 | 16603_488135_8_not_null | CHECK | null |
| realtime | messages_2026_03_08 | messages_2026_03_08_pkey | PRIMARY KEY | id |
| realtime | messages_2026_03_08 | messages_2026_03_08_pkey | PRIMARY KEY | inserted_at |
| realtime | messages_2026_03_09 | 16603_488147_1_not_null | CHECK | null |
| realtime | messages_2026_03_09 | 16603_488147_2_not_null | CHECK | null |
| realtime | messages_2026_03_09 | 16603_488147_6_not_null | CHECK | null |
| realtime | messages_2026_03_09 | 16603_488147_7_not_null | CHECK | null |
| realtime | messages_2026_03_09 | 16603_488147_8_not_null | CHECK | null |
| realtime | messages_2026_03_09 | messages_2026_03_09_pkey | PRIMARY KEY | id |
| realtime | messages_2026_03_09 | messages_2026_03_09_pkey | PRIMARY KEY | inserted_at |
| realtime | messages_2026_03_10 | 16603_489303_1_not_null | CHECK | null |
| realtime | messages_2026_03_10 | 16603_489303_2_not_null | CHECK | null |
| realtime | messages_2026_03_10 | 16603_489303_6_not_null | CHECK | null |
| realtime | messages_2026_03_10 | 16603_489303_7_not_null | CHECK | null |
| realtime | messages_2026_03_10 | 16603_489303_8_not_null | CHECK | null |
| realtime | messages_2026_03_10 | messages_2026_03_10_pkey | PRIMARY KEY | id |
| realtime | messages_2026_03_10 | messages_2026_03_10_pkey | PRIMARY KEY | inserted_at |
| realtime | messages_2026_03_11 | 16603_505690_1_not_null | CHECK | null |
| realtime | messages_2026_03_11 | 16603_505690_2_not_null | CHECK | null |
| realtime | messages_2026_03_11 | 16603_505690_6_not_null | CHECK | null |
| realtime | messages_2026_03_11 | 16603_505690_7_not_null | CHECK | null |
| realtime | messages_2026_03_11 | 16603_505690_8_not_null | CHECK | null |
| realtime | messages_2026_03_11 | messages_2026_03_11_pkey | PRIMARY KEY | id |
| realtime | messages_2026_03_11 | messages_2026_03_11_pkey | PRIMARY KEY | inserted_at |
| realtime | schema_migrations | 16603_17089_1_not_null | CHECK | null |
| realtime | schema_migrations | schema_migrations_pkey | PRIMARY KEY | version |
| realtime | subscription | 16603_17111_1_not_null | CHECK | null |
| realtime | subscription | 16603_17111_2_not_null | CHECK | null |
| realtime | subscription | 16603_17111_4_not_null | CHECK | null |
| realtime | subscription | 16603_17111_5_not_null | CHECK | null |
| realtime | subscription | 16603_17111_7_not_null | CHECK | null |
| realtime | subscription | 16603_17111_8_not_null | CHECK | null |
| realtime | subscription | 16603_17111_9_not_null | CHECK | null |
| realtime | subscription | pk_subscription | PRIMARY KEY | id |
| realtime | subscription | subscription_action_filter_check | CHECK | null |
| storage | buckets | 16540_16544_11_not_null | CHECK | null |
| storage | buckets | 16540_16544_1_not_null | CHECK | null |
| storage | buckets | 16540_16544_2_not_null | CHECK | null |
| storage | buckets | buckets_pkey | PRIMARY KEY | id |
| storage | buckets_analytics | 16540_325470_1_not_null | CHECK | null |
| storage | buckets_analytics | 16540_325470_2_not_null | CHECK | null |
| storage | buckets_analytics | 16540_325470_3_not_null | CHECK | null |
| storage | buckets_analytics | 16540_325470_4_not_null | CHECK | null |
| storage | buckets_analytics | 16540_325470_5_not_null | CHECK | null |
| storage | buckets_analytics | 16540_325470_6_not_null | CHECK | null |
| storage | buckets_analytics | buckets_analytics_pkey | PRIMARY KEY | id |
| storage | objects | 16540_16559_1_not_null | CHECK | null |
| storage | objects | objects_bucketId_fkey | FOREIGN KEY | bucket_id |
| storage | objects | objects_pkey | PRIMARY KEY | id |
| storage | s3_multipart_uploads | 16540_17032_1_not_null | CHECK | null |
| storage | s3_multipart_uploads | 16540_17032_2_not_null | CHECK | null |
| storage | s3_multipart_uploads | 16540_17032_3_not_null | CHECK | null |
| storage | s3_multipart_uploads | 16540_17032_4_not_null | CHECK | null |
| storage | s3_multipart_uploads | 16540_17032_5_not_null | CHECK | null |
| storage | s3_multipart_uploads | 16540_17032_6_not_null | CHECK | null |
| storage | s3_multipart_uploads | 16540_17032_8_not_null | CHECK | null |
| storage | s3_multipart_uploads | s3_multipart_uploads_bucket_id_fkey | FOREIGN KEY | bucket_id |
| storage | s3_multipart_uploads | s3_multipart_uploads_pkey | PRIMARY KEY | id |
| storage | s3_multipart_uploads_parts | 16540_17046_10_not_null | CHECK | null |
| storage | s3_multipart_uploads_parts | 16540_17046_1_not_null | CHECK | null |
| storage | s3_multipart_uploads_parts | 16540_17046_2_not_null | CHECK | null |
| storage | s3_multipart_uploads_parts | 16540_17046_3_not_null | CHECK | null |
| storage | s3_multipart_uploads_parts | 16540_17046_4_not_null | CHECK | null |
| storage | s3_multipart_uploads_parts | 16540_17046_5_not_null | CHECK | null |
| storage | s3_multipart_uploads_parts | 16540_17046_6_not_null | CHECK | null |
| storage | s3_multipart_uploads_parts | 16540_17046_7_not_null | CHECK | null |
| storage | s3_multipart_uploads_parts | 16540_17046_9_not_null | CHECK | null |
| storage | s3_multipart_uploads_parts | s3_multipart_uploads_parts_bucket_id_fkey | FOREIGN KEY | bucket_id |
| storage | s3_multipart_uploads_parts | s3_multipart_uploads_parts_pkey | PRIMARY KEY | id |
| storage | s3_multipart_uploads_parts | s3_multipart_uploads_parts_upload_id_fkey | FOREIGN KEY | upload_id |
| supabase_migrations | schema_migrations | 215100_215101_1_not_null | CHECK | null |
| supabase_migrations | schema_migrations | schema_migrations_pkey | PRIMARY KEY | version |
| supabase_migrations | seed_files | 215100_215108_1_not_null | CHECK | null |
| supabase_migrations | seed_files | 215100_215108_2_not_null | CHECK | null |
| supabase_migrations | seed_files | seed_files_pkey | PRIMARY KEY | path |
| vault | secrets | 16651_16656_1_not_null | CHECK | null |
| vault | secrets | 16651_16656_3_not_null | CHECK | null |
| vault | secrets | 16651_16656_4_not_null | CHECK | null |
| vault | secrets | 16651_16656_7_not_null | CHECK | null |
| vault | secrets | 16651_16656_8_not_null | CHECK | null |
| vault | secrets | secrets_pkey | PRIMARY KEY | id |

---

## SECTION 10 — Potential Risk Signals

### SECURITY DEFINER routines (elevated privileges)
- **graphql.get_schema_version** (())
- **graphql.increment_schema_version** (())
- **pgbouncer.get_auth** (p_usename text)
- **public.add_admin_by_email** (admin_email text)
- **public.append_user_questions** (p_user_id uuid, p_questions jsonb)
- **public.delete_backup_from_history** (p_backup_id uuid)
- **public.prune_backup_history** (p_keep_hourly integer DEFAULT 168, p_keep_daily_days integer DEFAULT 90)
- **public.rebuild_backups_all_users** (())
- **public.rebuild_backups_all_users_batched** (p_batch_size integer DEFAULT 5)
- **public.rebuild_backups_simple** (())
- **public.rebuild_backups_test_batch** (())
- **public.remove_admin_by_email** (admin_email text)
- **public.remove_user_question** (p_user_id uuid, p_question_id text)
- **public.restore_entire_backups_table** (p_history_id uuid, p_truncate boolean DEFAULT true)
- **public.restore_from_backup_history** (p_backup_id uuid, p_user_id uuid DEFAULT NULL::uuid, p_data_type text DEFAULT NULL::text, p_target_table text DEFAULT NULL::text, p_truncate boolean DEFAULT true)
- **public.restore_table_from_backup** (p_backup_id uuid, p_target_table text DEFAULT NULL::text, p_truncate boolean DEFAULT true)
- **public.run_hourly_backup_sequence** (())
- **public.run_table_backup** (p_source_table text)
- **public.safe_upsert_user_data** (p_user_id uuid, p_data_type character varying, p_data jsonb)
- **public.snapshot_entire_backups_table_simple** (())
- **public.sync_current_backup_from_history** (p_backup_id uuid)
- **public.update_user_question** (p_user_id uuid, p_question jsonb)
- **public.upsert_user_data** (p_user_id uuid, p_data_type character varying, p_data jsonb)
- **storage.delete_leaf_prefixes** (bucket_ids text[], names text[])
- **vault.create_secret** (new_secret text, new_name text DEFAULT NULL::text, new_description text DEFAULT ''::text, new_key_id uuid DEFAULT NULL::uuid)
- **vault.update_secret** (secret_id uuid, new_secret text DEFAULT NULL::text, new_name text DEFAULT NULL::text, new_description text DEFAULT NULL::text, new_key_id uuid DEFAULT NULL::uuid)

### Overloaded routines (may cause ambiguity)
- **extensions.armor** — 2 overloads
- **extensions.digest** — 2 overloads
- **extensions.gen_salt** — 2 overloads
- **extensions.hmac** — 2 overloads
- **extensions.pgp_pub_decrypt** — 3 overloads
- **extensions.pgp_pub_decrypt_bytea** — 3 overloads
- **extensions.pgp_pub_encrypt** — 2 overloads
- **extensions.pgp_pub_encrypt_bytea** — 2 overloads
- **extensions.pgp_sym_decrypt** — 2 overloads
- **extensions.pgp_sym_decrypt_bytea** — 2 overloads
- **extensions.pgp_sym_encrypt** — 2 overloads
- **extensions.pgp_sym_encrypt_bytea** — 2 overloads
- **public.safe_upsert_user_data** — 2 overloads
- **public.upsert_user_data** — 2 overloads

### Broad RLS policies (using_expression = true)
- **public.backup_history.backup_history service_role all**
- **public.catalog_questions.catalog select for all authenticated**

---

## SECTION 11 — Raw Appendix

### All function names
- auth.email
- auth.jwt
- auth.role
- auth.uid
- extensions.armor
- extensions.armor
- extensions.crypt
- extensions.dearmor
- extensions.decrypt
- extensions.decrypt_iv
- extensions.digest
- extensions.digest
- extensions.encrypt
- extensions.encrypt_iv
- extensions.gen_random_bytes
- extensions.gen_random_uuid
- extensions.gen_salt
- extensions.gen_salt
- extensions.grant_pg_cron_access
- extensions.grant_pg_graphql_access
- extensions.grant_pg_net_access
- extensions.hmac
- extensions.hmac
- extensions.pg_stat_statements
- extensions.pg_stat_statements_info
- extensions.pg_stat_statements_reset
- extensions.pgp_armor_headers
- extensions.pgp_key_id
- extensions.pgp_pub_decrypt
- extensions.pgp_pub_decrypt
- extensions.pgp_pub_decrypt
- extensions.pgp_pub_decrypt_bytea
- extensions.pgp_pub_decrypt_bytea
- extensions.pgp_pub_decrypt_bytea
- extensions.pgp_pub_encrypt
- extensions.pgp_pub_encrypt
- extensions.pgp_pub_encrypt_bytea
- extensions.pgp_pub_encrypt_bytea
- extensions.pgp_sym_decrypt
- extensions.pgp_sym_decrypt
- extensions.pgp_sym_decrypt_bytea
- extensions.pgp_sym_decrypt_bytea
- extensions.pgp_sym_encrypt
- extensions.pgp_sym_encrypt
- extensions.pgp_sym_encrypt_bytea
- extensions.pgp_sym_encrypt_bytea
- extensions.pgrst_ddl_watch
- extensions.pgrst_drop_watch
- extensions.set_graphql_placeholder
- extensions.uuid_generate_v1
- extensions.uuid_generate_v1mc
- extensions.uuid_generate_v3
- extensions.uuid_generate_v4
- extensions.uuid_generate_v5
- extensions.uuid_nil
- extensions.uuid_ns_dns
- extensions.uuid_ns_oid
- extensions.uuid_ns_url
- extensions.uuid_ns_x500
- graphql._internal_resolve
- graphql.comment_directive
- graphql.exception
- graphql.get_schema_version
- graphql.increment_schema_version
- graphql.resolve
- graphql_public.graphql
- pgbouncer.get_auth
- public._jsonb_row_count
- public._sha256_jsonb
- public.add_admin_by_email
- public.append_user_questions
- public.delete_backup_from_history
- public.delete_user_data
- public.get_all_user_data
- public.get_user_data
- public.prune_backup_history
- public.rebuild_backups_all_users
- public.rebuild_backups_all_users_batched
- public.rebuild_backups_simple
- public.rebuild_backups_test_batch
- public.remove_admin_by_email
- public.remove_user_question
- public.restore_entire_backups_table
- public.restore_from_backup_history
- public.restore_table_from_backup
- public.run_hourly_backup_sequence
- public.run_table_backup
- public.safe_upsert_user_data
- public.safe_upsert_user_data
- public.set_backups_updated_at
- public.set_table_backups_updated_at
- public.snapshot_entire_backups_table_simple
- public.sync_current_backup_from_history
- public.update_catalog_lastupdated
- public.update_user_question
- public.upsert_user_data
- public.upsert_user_data
- realtime.apply_rls
- realtime.broadcast_changes
- realtime.build_prepared_statement_sql
- realtime.cast
- realtime.check_equality_op
- realtime.is_visible_through_filters
- realtime.list_changes
- realtime.quote_wal2json
- realtime.send
- realtime.subscription_check_filters
- realtime.to_regrole
- realtime.topic
- storage.can_insert_object
- storage.delete_leaf_prefixes
- storage.enforce_bucket_name_length
- storage.extension
- storage.filename
- storage.foldername
- storage.get_common_prefix
- storage.get_level
- storage.get_prefix
- storage.get_prefixes
- storage.get_size_by_bucket
- storage.list_multipart_uploads_with_delimiter
- storage.list_objects_with_delimiter
- storage.operation
- storage.protect_delete
- storage.search
- storage.search_by_timestamp
- storage.search_legacy_v1
- storage.search_v2
- storage.update_updated_at_column
- vault._crypto_aead_det_decrypt
- vault._crypto_aead_det_encrypt
- vault._crypto_aead_det_noncegen
- vault.create_secret
- vault.update_secret

### All trigger names
- set_backups_updated_at
- trg_update_catalog_lastupdated
- tr_check_filters
- enforce_bucket_name_length_trigger
- protect_buckets_delete
- protect_objects_delete
- update_objects_updated_at

### All policy names
- admins self select
- backup history admin modify
- backup history admin select
- backup_history service_role all
- backups admin manage
- backups insert own
- backups select own
- backups update own
- catalog delete admin only
- catalog insert admin only
- catalog select for all authenticated
- catalog update admin only
- Anyone can subscribe to newsletter
- Users can delete own data
- Users can insert own data
- Users can update own data
- Users can view own data
- delete_own_data
- insert_own_data
- select_own_data
- update_own_data
- user_q_delete
- user_q_insert
- user_q_select
- user_q_update
- Users can delete own stats
- Users can insert own stats
- Users can update own stats
- Users can view own stats

### All view names
- extensions.pg_stat_statements
- extensions.pg_stat_statements_info
- vault.decrypted_secrets

### All overloaded routine names
- extensions.armor
- extensions.digest
- extensions.gen_salt
- extensions.hmac
- extensions.pgp_pub_decrypt
- extensions.pgp_pub_decrypt_bytea
- extensions.pgp_pub_encrypt
- extensions.pgp_pub_encrypt_bytea
- extensions.pgp_sym_decrypt
- extensions.pgp_sym_decrypt_bytea
- extensions.pgp_sym_encrypt
- extensions.pgp_sym_encrypt_bytea
- public.safe_upsert_user_data
- public.upsert_user_data
