# Supabase Full Context

---

## 1. Snapshot Metadata

| Field | Value |
|---|---|
| Database name | `postgres` |
| Server version | `17.4` |
| Snapshot generated at | `2026-03-07T07:22:46.467832+00:00` |
| Included schemas | `auth`, `extensions`, `graphql`, `graphql_public`, `pgbouncer`, `public`, `realtime`, `storage`, `supabase_migrations`, `vault` |

---

## 2. High-Level Architecture

### Schemas present

| Schema | Owner | Classification |
|---|---|---|
| `auth` | supabase_admin | Supabase-managed |
| `extensions` | postgres | Supabase-managed |
| `graphql` | supabase_admin | Supabase-managed |
| `graphql_public` | supabase_admin | Supabase-managed |
| `pgbouncer` | pgbouncer | Supabase-managed |
| `public` | pg_database_owner | **Application-owned** |
| `realtime` | supabase_admin | Supabase-managed |
| `storage` | supabase_admin | Supabase-managed |
| `supabase_migrations` | postgres | Supabase-managed |
| `vault` | supabase_admin | Supabase-managed |

### Object counts

| Object type | Count |
|---|---|
| Tables (including partitioned + partitions) | 49 |
| Views | 3 |
| Materialized views | 0 |
| Functions | ~100 (across all schemas) |
| Sequences | 2 |
| Custom types | ~70 (enum + composite, across all schemas) |
| Extensions | 6 |
| Publications | 2 |

### Application-owned tables (schema `public`)

`admins`, `backup_history`, `backups`, `catalog_questions`, `newsletter_subscribers`, `user_data`, `user_questions`, `user_stats`

All other tables are in Supabase-managed schemas.

---

## 3. Schema Inventory

### `auth` (Supabase-managed)

Tables: `audit_log_entries`, `custom_oauth_providers`, `flow_state`, `identities`, `instances`, `mfa_amr_claims`, `mfa_challenges`, `mfa_factors`, `oauth_authorizations`, `oauth_client_states`, `oauth_clients`, `oauth_consents`, `one_time_tokens`, `refresh_tokens`, `saml_providers`, `saml_relay_states`, `schema_migrations`, `sessions`, `sso_domains`, `sso_providers`, `users`

Views: none in snapshot

Functions: `email()`, `jwt()`, `role()`, `uid()`

Custom types (enums): `aal_level`, `code_challenge_method`, `factor_status`, `factor_type`, `oauth_authorization_status`, `oauth_client_type`, `oauth_registration_type`, `oauth_response_type`, `one_time_token_type`

Sequences: `refresh_tokens_id_seq`

### `extensions` (Supabase-managed)

Views: `pg_stat_statements`, `pg_stat_statements_info`

Functions: `armor` (×2), `crypt`, `dearmor`, `decrypt`, `decrypt_iv`, `digest` (×2), `encrypt`, `encrypt_iv`, `gen_random_bytes`, `gen_random_uuid`, `gen_salt` (×2), `grant_pg_cron_access`, `grant_pg_graphql_access`, `grant_pg_net_access`, `hmac` (×2), `pg_stat_statements`, `pg_stat_statements_info`, `pg_stat_statements_reset`, `pgp_armor_headers`, `pgp_key_id`, `pgp_pub_decrypt` (×3), `pgp_pub_decrypt_bytea` (×3), `pgp_pub_encrypt` (×2), `pgp_pub_encrypt_bytea` (×2), `pgp_sym_decrypt` (×2), `pgp_sym_decrypt_bytea` (×2), `pgp_sym_encrypt` (×2), `pgp_sym_encrypt_bytea` (×2), `pgrst_ddl_watch`, `pgrst_drop_watch`, `set_graphql_placeholder`, `uuid_generate_v1`, `uuid_generate_v1mc`, `uuid_generate_v3`, `uuid_generate_v4`, `uuid_generate_v5`, `uuid_nil`, `uuid_ns_dns`, `uuid_ns_oid`, `uuid_ns_url`, `uuid_ns_x500`

### `graphql` (Supabase-managed)

Functions: `_internal_resolve`, `comment_directive`, `exception`, `get_schema_version`, `increment_schema_version`, `resolve`

Sequences: `seq_schema_version`

### `graphql_public` (Supabase-managed)

Functions: `graphql`

### `pgbouncer` (Supabase-managed)

Functions: `get_auth`

### `public` (Application-owned)

Tables: `admins`, `backup_history`, `backups`, `catalog_questions`, `newsletter_subscribers`, `user_data`, `user_questions`, `user_stats`

Views: none

Materialized views: none

Functions: `_jsonb_row_count`, `_sha256_jsonb`, `add_admin_by_email`, `append_user_questions`, `delete_backup_from_history`, `delete_user_data`, `get_all_user_data`, `get_user_data`, `prune_backup_history`, `rebuild_backups_all_users`, `rebuild_backups_all_users_batched`, `rebuild_backups_simple`, `rebuild_backups_test_batch`, `remove_admin_by_email`, `remove_user_question`, `restore_entire_backups_table`, `restore_from_backup_history`, `restore_table_from_backup`, `run_hourly_backup_sequence`, `run_table_backup`, `safe_upsert_user_data` (×2), `set_backups_updated_at`, `set_table_backups_updated_at`, `snapshot_entire_backups_table_simple`, `sync_current_backup_from_history`, `update_catalog_lastupdated`, `update_user_question`, `upsert_user_data` (×2)

Custom types (composite): `admins`, `backup_history`, `backups`, `catalog_questions`, `newsletter_subscribers`, `user_data`, `user_questions`, `user_stats`

### `realtime` (Supabase-managed)

Tables: `messages` (partitioned), `messages_2026_03_04`, `messages_2026_03_05`, `messages_2026_03_06`, `messages_2026_03_07`, `messages_2026_03_08`, `messages_2026_03_09`, `messages_2026_03_10`, `schema_migrations`, `subscription`

Functions: `apply_rls`, `broadcast_changes`, `build_prepared_statement_sql`, `cast`, `check_equality_op`, `is_visible_through_filters`, `list_changes`, `quote_wal2json`, `send`, `subscription_check_filters`, `to_regrole`, `topic`

Custom types (enums): `action`, `equality_op`

Custom types (composite): `messages`, `messages_2026_03_04`–`messages_2026_03_10`, `schema_migrations`, `subscription`, `user_defined_filter`, `wal_column`, `wal_rls`

### `storage` (Supabase-managed)

Tables: `buckets`, `buckets_analytics`, `buckets_vectors`, `migrations`, `objects`, `s3_multipart_uploads`, `s3_multipart_uploads_parts`, `vector_indexes`

Functions: `can_insert_object`, `delete_leaf_prefixes`, `enforce_bucket_name_length`, `extension`, `filename`, `foldername`, `get_common_prefix`, `get_level`, `get_prefix`, `get_prefixes`, `get_size_by_bucket`, `list_multipart_uploads_with_delimiter`, `list_objects_with_delimiter`, `operation`, `protect_delete`, `search`, `search_by_timestamp`, `search_legacy_v1`, `search_v2`, `update_updated_at_column`

Custom types (enums): `buckettype` (`STANDARD`, `ANALYTICS`, `VECTOR`)

### `supabase_migrations` (Supabase-managed)

Tables: `schema_migrations`, `seed_files`

### `vault` (Supabase-managed)

Tables: `secrets`

Views: `decrypted_secrets`

Functions: `_crypto_aead_det_decrypt`, `_crypto_aead_det_encrypt`, `_crypto_aead_det_noncegen`, `create_secret`, `update_secret`

---

## 4. Table Reference

---

### auth.audit_log_entries

- **Kind:** table
- **Comment:** Auth: Audit trail for user actions.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| instance_id | uuid | uuid | YES | — |
| id | uuid | uuid | NO | — |
| payload | json | json | YES | — |
| created_at | timestamp with time zone | timestamptz | YES | — |
| ip_address | character varying | varchar | NO | `''::character varying` (max 64) |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| audit_log_entries_pkey | primary_key | `PRIMARY KEY (id)` |

#### Indexes

| Name | Definition |
|---|---|
| audit_log_entries_pkey | `CREATE UNIQUE INDEX audit_log_entries_pkey ON auth.audit_log_entries USING btree (id)` |
| audit_logs_instance_id_idx | `CREATE INDEX audit_logs_instance_id_idx ON auth.audit_log_entries USING btree (instance_id)` |

#### Policies

None.

#### Triggers

None.

#### Grants

| Grantee | Privilege | Grantable |
|---|---|---|
| postgres | DELETE, INSERT, REFERENCES, TRIGGER, TRUNCATE, UPDATE | NO |
| postgres | SELECT | YES |

#### Relationship notes

No foreign key constraints present in snapshot.

---

### auth.custom_oauth_providers

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** false
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | `gen_random_uuid()` |
| provider_type | text | text | NO | — |
| identifier | text | text | NO | — |
| name | text | text | NO | — |
| client_id | text | text | NO | — |
| client_secret | text | text | NO | — |
| acceptable_client_ids | ARRAY | _text | NO | `'{}'::text[]` |
| scopes | ARRAY | _text | NO | `'{}'::text[]` |
| pkce_enabled | boolean | bool | NO | `true` |
| attribute_mapping | jsonb | jsonb | NO | `'{}'::jsonb` |
| authorization_params | jsonb | jsonb | NO | `'{}'::jsonb` |
| enabled | boolean | bool | NO | `true` |
| email_optional | boolean | bool | NO | `false` |
| issuer | text | text | YES | — |
| discovery_url | text | text | YES | — |
| skip_nonce_check | boolean | bool | NO | `false` |
| cached_discovery | jsonb | jsonb | YES | — |
| discovery_cached_at | timestamp with time zone | timestamptz | YES | — |
| authorization_url | text | text | YES | — |
| token_url | text | text | YES | — |
| userinfo_url | text | text | YES | — |
| jwks_uri | text | text | YES | — |
| created_at | timestamp with time zone | timestamptz | NO | `now()` |
| updated_at | timestamp with time zone | timestamptz | NO | `now()` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| custom_oauth_providers_pkey | primary_key | `PRIMARY KEY (id)` |
| custom_oauth_providers_identifier_key | unique | `UNIQUE (identifier)` |
| custom_oauth_providers_authorization_url_https | check | `CHECK (authorization_url IS NULL OR authorization_url ~~ 'https://%'::text)` |
| custom_oauth_providers_authorization_url_length | check | `CHECK (authorization_url IS NULL OR char_length(authorization_url) <= 2048)` |
| custom_oauth_providers_client_id_length | check | `CHECK (char_length(client_id) >= 1 AND char_length(client_id) <= 512)` |
| custom_oauth_providers_discovery_url_length | check | `CHECK (discovery_url IS NULL OR char_length(discovery_url) <= 2048)` |
| custom_oauth_providers_identifier_format | check | `CHECK (identifier ~ '^[a-z0-9][a-z0-9:-]{0,48}[a-z0-9]$'::text)` |
| custom_oauth_providers_issuer_length | check | `CHECK (issuer IS NULL OR char_length(issuer) >= 1 AND char_length(issuer) <= 2048)` |
| custom_oauth_providers_jwks_uri_https | check | `CHECK (jwks_uri IS NULL OR jwks_uri ~~ 'https://%'::text)` |
| custom_oauth_providers_jwks_uri_length | check | `CHECK (jwks_uri IS NULL OR char_length(jwks_uri) <= 2048)` |
| custom_oauth_providers_name_length | check | `CHECK (char_length(name) >= 1 AND char_length(name) <= 100)` |
| custom_oauth_providers_oauth2_requires_endpoints | check | `CHECK (provider_type <> 'oauth2'::text OR authorization_url IS NOT NULL AND token_url IS NOT NULL AND userinfo_url IS NOT NULL)` |
| custom_oauth_providers_oidc_discovery_url_https | check | `CHECK (provider_type <> 'oidc'::text OR discovery_url IS NULL OR discovery_url ~~ 'https://%'::text)` |
| custom_oauth_providers_oidc_issuer_https | check | `CHECK (provider_type <> 'oidc'::text OR issuer IS NULL OR issuer ~~ 'https://%'::text)` |
| custom_oauth_providers_oidc_requires_issuer | check | `CHECK (provider_type <> 'oidc'::text OR issuer IS NOT NULL)` |
| custom_oauth_providers_provider_type_check | check | `CHECK (provider_type = ANY (ARRAY['oauth2'::text, 'oidc'::text]))` |
| custom_oauth_providers_token_url_https | check | `CHECK (token_url IS NULL OR token_url ~~ 'https://%'::text)` |
| custom_oauth_providers_token_url_length | check | `CHECK (token_url IS NULL OR char_length(token_url) <= 2048)` |
| custom_oauth_providers_userinfo_url_https | check | `CHECK (userinfo_url IS NULL OR userinfo_url ~~ 'https://%'::text)` |
| custom_oauth_providers_userinfo_url_length | check | `CHECK (userinfo_url IS NULL OR char_length(userinfo_url) <= 2048)` |

#### Indexes

| Name | Definition |
|---|---|
| custom_oauth_providers_pkey | `CREATE UNIQUE INDEX custom_oauth_providers_pkey ON auth.custom_oauth_providers USING btree (id)` |
| custom_oauth_providers_identifier_key | `CREATE UNIQUE INDEX custom_oauth_providers_identifier_key ON auth.custom_oauth_providers USING btree (identifier)` |
| custom_oauth_providers_created_at_idx | `CREATE INDEX custom_oauth_providers_created_at_idx ON auth.custom_oauth_providers USING btree (created_at)` |
| custom_oauth_providers_enabled_idx | `CREATE INDEX custom_oauth_providers_enabled_idx ON auth.custom_oauth_providers USING btree (enabled)` |
| custom_oauth_providers_identifier_idx | `CREATE INDEX custom_oauth_providers_identifier_idx ON auth.custom_oauth_providers USING btree (identifier)` |
| custom_oauth_providers_provider_type_idx | `CREATE INDEX custom_oauth_providers_provider_type_idx ON auth.custom_oauth_providers USING btree (provider_type)` |

#### Policies

None.

#### Triggers

None.

#### Relationship notes

No foreign keys in snapshot.

---

### auth.flow_state

- **Kind:** table
- **Comment:** Stores metadata for all OAuth/SSO login flows
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| user_id | uuid | uuid | YES | — |
| auth_code | text | text | YES | — |
| code_challenge_method | USER-DEFINED | code_challenge_method | YES | — |
| code_challenge | text | text | YES | — |
| provider_type | text | text | NO | — |
| provider_access_token | text | text | YES | — |
| provider_refresh_token | text | text | YES | — |
| created_at | timestamp with time zone | timestamptz | YES | — |
| updated_at | timestamp with time zone | timestamptz | YES | — |
| authentication_method | text | text | NO | — |
| auth_code_issued_at | timestamp with time zone | timestamptz | YES | — |
| invite_token | text | text | YES | — |
| referrer | text | text | YES | — |
| oauth_client_state_id | uuid | uuid | YES | — |
| linking_target_id | uuid | uuid | YES | — |
| email_optional | boolean | bool | NO | `false` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| flow_state_pkey | primary_key | `PRIMARY KEY (id)` |

#### Indexes

| Name | Definition |
|---|---|
| flow_state_pkey | `CREATE UNIQUE INDEX flow_state_pkey ON auth.flow_state USING btree (id)` |
| flow_state_created_at_idx | `CREATE INDEX flow_state_created_at_idx ON auth.flow_state USING btree (created_at DESC)` |
| idx_auth_code | `CREATE INDEX idx_auth_code ON auth.flow_state USING btree (auth_code)` |
| idx_user_id_auth_method | `CREATE INDEX idx_user_id_auth_method ON auth.flow_state USING btree (user_id, authentication_method)` |

#### Policies / Triggers

None.

---

### auth.identities

- **Kind:** table
- **Comment:** Auth: Stores identities associated to a user.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default | Notes |
|---|---|---|---|---|---|
| provider_id | text | text | NO | — | |
| user_id | uuid | uuid | NO | — | FK → auth.users(id) ON DELETE CASCADE |
| identity_data | jsonb | jsonb | NO | — | |
| provider | text | text | NO | — | |
| last_sign_in_at | timestamp with time zone | timestamptz | YES | — | |
| created_at | timestamp with time zone | timestamptz | YES | — | |
| updated_at | timestamp with time zone | timestamptz | YES | — | |
| email | text | text | YES | — | GENERATED ALWAYS AS `lower((identity_data ->> 'email'::text))` |
| id | uuid | uuid | NO | `gen_random_uuid()` | PK |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| identities_pkey | primary_key | `PRIMARY KEY (id)` |
| identities_provider_id_provider_unique | unique | `UNIQUE (provider_id, provider)` |
| identities_user_id_fkey | foreign_key | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |

#### Indexes

| Name | Definition |
|---|---|
| identities_pkey | `CREATE UNIQUE INDEX identities_pkey ON auth.identities USING btree (id)` |
| identities_provider_id_provider_unique | `CREATE UNIQUE INDEX identities_provider_id_provider_unique ON auth.identities USING btree (provider_id, provider)` |
| identities_email_idx | `CREATE INDEX identities_email_idx ON auth.identities USING btree (email text_pattern_ops)` |
| identities_user_id_idx | `CREATE INDEX identities_user_id_idx ON auth.identities USING btree (user_id)` |

#### Relationship notes

- Outgoing FK: `user_id` → `auth.users(id)` ON DELETE CASCADE

---

### auth.instances

- **Kind:** table
- **Comment:** Auth: Manages users across multiple sites.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| uuid | uuid | uuid | YES | — |
| raw_base_config | text | text | YES | — |
| created_at | timestamp with time zone | timestamptz | YES | — |
| updated_at | timestamp with time zone | timestamptz | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| instances_pkey | primary_key | `PRIMARY KEY (id)` |

---

### auth.mfa_amr_claims

- **Kind:** table
- **Comment:** auth: stores authenticator method reference claims for multi factor authentication
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| session_id | uuid | uuid | NO | — |
| created_at | timestamp with time zone | timestamptz | NO | — |
| updated_at | timestamp with time zone | timestamptz | NO | — |
| authentication_method | text | text | NO | — |
| id | uuid | uuid | NO | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| amr_id_pk | primary_key | `PRIMARY KEY (id)` |
| mfa_amr_claims_session_id_authentication_method_pkey | unique | `UNIQUE (session_id, authentication_method)` |
| mfa_amr_claims_session_id_fkey | foreign_key | `FOREIGN KEY (session_id) REFERENCES auth.sessions(id) ON DELETE CASCADE` |

#### Relationship notes

- Outgoing FK: `session_id` → `auth.sessions(id)` ON DELETE CASCADE

---

### auth.mfa_challenges

- **Kind:** table
- **Comment:** auth: stores metadata about challenge requests made
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| factor_id | uuid | uuid | NO | — |
| created_at | timestamp with time zone | timestamptz | NO | — |
| verified_at | timestamp with time zone | timestamptz | YES | — |
| ip_address | inet | inet | NO | — |
| otp_code | text | text | YES | — |
| web_authn_session_data | jsonb | jsonb | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| mfa_challenges_pkey | primary_key | `PRIMARY KEY (id)` |
| mfa_challenges_auth_factor_id_fkey | foreign_key | `FOREIGN KEY (factor_id) REFERENCES auth.mfa_factors(id) ON DELETE CASCADE` |

#### Relationship notes

- Outgoing FK: `factor_id` → `auth.mfa_factors(id)` ON DELETE CASCADE

---

### auth.mfa_factors

- **Kind:** table
- **Comment:** auth: stores metadata about factors
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| user_id | uuid | uuid | NO | — |
| friendly_name | text | text | YES | — |
| factor_type | USER-DEFINED | factor_type | NO | — |
| status | USER-DEFINED | factor_status | NO | — |
| created_at | timestamp with time zone | timestamptz | NO | — |
| updated_at | timestamp with time zone | timestamptz | NO | — |
| secret | text | text | YES | — |
| phone | text | text | YES | — |
| last_challenged_at | timestamp with time zone | timestamptz | YES | — |
| web_authn_credential | jsonb | jsonb | YES | — |
| web_authn_aaguid | uuid | uuid | YES | — |
| last_webauthn_challenge_data | jsonb | jsonb | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| mfa_factors_pkey | primary_key | `PRIMARY KEY (id)` |
| mfa_factors_last_challenged_at_key | unique | `UNIQUE (last_challenged_at)` |
| mfa_factors_user_id_fkey | foreign_key | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |

#### Relationship notes

- Outgoing FK: `user_id` → `auth.users(id)` ON DELETE CASCADE
- Incoming: `auth.mfa_challenges(factor_id)` references this table

---

### auth.oauth_authorizations

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** false
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| authorization_id | text | text | NO | — |
| client_id | uuid | uuid | NO | — |
| user_id | uuid | uuid | YES | — |
| redirect_uri | text | text | NO | — |
| scope | text | text | NO | — |
| state | text | text | YES | — |
| resource | text | text | YES | — |
| code_challenge | text | text | YES | — |
| code_challenge_method | USER-DEFINED | code_challenge_method | YES | — |
| response_type | USER-DEFINED | oauth_response_type | NO | `'code'::auth.oauth_response_type` |
| status | USER-DEFINED | oauth_authorization_status | NO | `'pending'::auth.oauth_authorization_status` |
| authorization_code | text | text | YES | — |
| created_at | timestamp with time zone | timestamptz | NO | `now()` |
| expires_at | timestamp with time zone | timestamptz | NO | `(now() + '00:03:00'::interval)` |
| approved_at | timestamp with time zone | timestamptz | YES | — |
| nonce | text | text | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| oauth_authorizations_pkey | primary_key | `PRIMARY KEY (id)` |
| oauth_authorizations_authorization_code_key | unique | `UNIQUE (authorization_code)` |
| oauth_authorizations_authorization_id_key | unique | `UNIQUE (authorization_id)` |
| oauth_authorizations_client_id_fkey | foreign_key | `FOREIGN KEY (client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE` |
| oauth_authorizations_user_id_fkey | foreign_key | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |
| oauth_authorizations_authorization_code_length | check | `CHECK (char_length(authorization_code) <= 255)` |
| oauth_authorizations_code_challenge_length | check | `CHECK (char_length(code_challenge) <= 128)` |
| oauth_authorizations_expires_at_future | check | `CHECK (expires_at > created_at)` |
| oauth_authorizations_nonce_length | check | `CHECK (char_length(nonce) <= 255)` |
| oauth_authorizations_redirect_uri_length | check | `CHECK (char_length(redirect_uri) <= 2048)` |
| oauth_authorizations_resource_length | check | `CHECK (char_length(resource) <= 2048)` |
| oauth_authorizations_scope_length | check | `CHECK (char_length(scope) <= 4096)` |
| oauth_authorizations_state_length | check | `CHECK (char_length(state) <= 4096)` |

#### Relationship notes

- Outgoing FK: `client_id` → `auth.oauth_clients(id)` ON DELETE CASCADE
- Outgoing FK: `user_id` → `auth.users(id)` ON DELETE CASCADE

---

### auth.oauth_client_states

- **Kind:** table
- **Comment:** Stores OAuth states for third-party provider authentication flows where Supabase acts as the OAuth client.
- **RLS enabled:** false
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| provider_type | text | text | NO | — |
| code_verifier | text | text | YES | — |
| created_at | timestamp with time zone | timestamptz | NO | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| oauth_client_states_pkey | primary_key | `PRIMARY KEY (id)` |

---

### auth.oauth_clients

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** false
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| client_secret_hash | text | text | YES | — |
| registration_type | USER-DEFINED | oauth_registration_type | NO | — |
| redirect_uris | text | text | NO | — |
| grant_types | text | text | NO | — |
| client_name | text | text | YES | — |
| client_uri | text | text | YES | — |
| logo_uri | text | text | YES | — |
| created_at | timestamp with time zone | timestamptz | NO | `now()` |
| updated_at | timestamp with time zone | timestamptz | NO | `now()` |
| deleted_at | timestamp with time zone | timestamptz | YES | — |
| client_type | USER-DEFINED | oauth_client_type | NO | `'confidential'::auth.oauth_client_type` |
| token_endpoint_auth_method | text | text | NO | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| oauth_clients_pkey | primary_key | `PRIMARY KEY (id)` |
| oauth_clients_client_name_length | check | `CHECK (char_length(client_name) <= 1024)` |
| oauth_clients_client_uri_length | check | `CHECK (char_length(client_uri) <= 2048)` |
| oauth_clients_logo_uri_length | check | `CHECK (char_length(logo_uri) <= 2048)` |
| oauth_clients_token_endpoint_auth_method_check | check | `CHECK (token_endpoint_auth_method = ANY (ARRAY['client_secret_basic'::text, 'client_secret_post'::text, 'none'::text]))` |

#### Relationship notes

- Incoming: `auth.oauth_authorizations(client_id)` and `auth.oauth_consents(client_id)` and `auth.sessions(oauth_client_id)` reference this table

---

### auth.oauth_consents

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** false
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| user_id | uuid | uuid | NO | — |
| client_id | uuid | uuid | NO | — |
| scopes | text | text | NO | — |
| granted_at | timestamp with time zone | timestamptz | NO | `now()` |
| revoked_at | timestamp with time zone | timestamptz | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| oauth_consents_pkey | primary_key | `PRIMARY KEY (id)` |
| oauth_consents_user_client_unique | unique | `UNIQUE (user_id, client_id)` |
| oauth_consents_client_id_fkey | foreign_key | `FOREIGN KEY (client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE` |
| oauth_consents_user_id_fkey | foreign_key | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |
| oauth_consents_revoked_after_granted | check | `CHECK (revoked_at IS NULL OR revoked_at >= granted_at)` |
| oauth_consents_scopes_length | check | `CHECK (char_length(scopes) <= 2048)` |
| oauth_consents_scopes_not_empty | check | `CHECK (char_length(TRIM(BOTH FROM scopes)) > 0)` |

---

### auth.one_time_tokens

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| user_id | uuid | uuid | NO | — |
| token_type | USER-DEFINED | one_time_token_type | NO | — |
| token_hash | text | text | NO | — |
| relates_to | text | text | NO | — |
| created_at | timestamp without time zone | timestamp | NO | `now()` |
| updated_at | timestamp without time zone | timestamp | NO | `now()` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| one_time_tokens_pkey | primary_key | `PRIMARY KEY (id)` |
| one_time_tokens_user_id_fkey | foreign_key | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |
| one_time_tokens_token_hash_check | check | `CHECK (char_length(token_hash) > 0)` |

#### Indexes

| Name | Definition |
|---|---|
| one_time_tokens_pkey | `CREATE UNIQUE INDEX one_time_tokens_pkey ON auth.one_time_tokens USING btree (id)` |
| one_time_tokens_user_id_token_type_key | `CREATE UNIQUE INDEX one_time_tokens_user_id_token_type_key ON auth.one_time_tokens USING btree (user_id, token_type)` |
| one_time_tokens_relates_to_hash_idx | `CREATE INDEX one_time_tokens_relates_to_hash_idx ON auth.one_time_tokens USING hash (relates_to)` |
| one_time_tokens_token_hash_hash_idx | `CREATE INDEX one_time_tokens_token_hash_hash_idx ON auth.one_time_tokens USING hash (token_hash)` |

---

### auth.refresh_tokens

- **Kind:** table
- **Comment:** Auth: Store of tokens used to refresh JWT tokens once they expire.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| instance_id | uuid | uuid | YES | — |
| id | bigint | int8 | NO | `nextval('auth.refresh_tokens_id_seq'::regclass)` |
| token | character varying(255) | varchar | YES | — |
| user_id | character varying(255) | varchar | YES | — |
| revoked | boolean | bool | YES | — |
| created_at | timestamp with time zone | timestamptz | YES | — |
| updated_at | timestamp with time zone | timestamptz | YES | — |
| parent | character varying(255) | varchar | YES | — |
| session_id | uuid | uuid | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| refresh_tokens_pkey | primary_key | `PRIMARY KEY (id)` |
| refresh_tokens_token_unique | unique | `UNIQUE (token)` |
| refresh_tokens_session_id_fkey | foreign_key | `FOREIGN KEY (session_id) REFERENCES auth.sessions(id) ON DELETE CASCADE` |

#### Relationship notes

- Outgoing FK: `session_id` → `auth.sessions(id)` ON DELETE CASCADE

---

### auth.saml_providers

- **Kind:** table
- **Comment:** Auth: Manages SAML Identity Provider connections.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| sso_provider_id | uuid | uuid | NO | — |
| entity_id | text | text | NO | — |
| metadata_xml | text | text | NO | — |
| metadata_url | text | text | YES | — |
| attribute_mapping | jsonb | jsonb | YES | — |
| created_at | timestamp with time zone | timestamptz | YES | — |
| updated_at | timestamp with time zone | timestamptz | YES | — |
| name_id_format | text | text | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| saml_providers_pkey | primary_key | `PRIMARY KEY (id)` |
| saml_providers_entity_id_key | unique | `UNIQUE (entity_id)` |
| saml_providers_sso_provider_id_fkey | foreign_key | `FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE` |
| entity_id not empty | check | `CHECK (char_length(entity_id) > 0)` |
| metadata_url not empty | check | `CHECK (metadata_url = NULL::text OR char_length(metadata_url) > 0)` |
| metadata_xml not empty | check | `CHECK (char_length(metadata_xml) > 0)` |

---

### auth.saml_relay_states

- **Kind:** table
- **Comment:** Auth: Contains SAML Relay State information for each Service Provider initiated login.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| sso_provider_id | uuid | uuid | NO | — |
| request_id | text | text | NO | — |
| for_email | text | text | YES | — |
| redirect_to | text | text | YES | — |
| created_at | timestamp with time zone | timestamptz | YES | — |
| updated_at | timestamp with time zone | timestamptz | YES | — |
| flow_state_id | uuid | uuid | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| saml_relay_states_pkey | primary_key | `PRIMARY KEY (id)` |
| saml_relay_states_flow_state_id_fkey | foreign_key | `FOREIGN KEY (flow_state_id) REFERENCES auth.flow_state(id) ON DELETE CASCADE` |
| saml_relay_states_sso_provider_id_fkey | foreign_key | `FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE` |
| request_id not empty | check | `CHECK (char_length(request_id) > 0)` |

---

### auth.schema_migrations

- **Kind:** table
- **Comment:** Auth: Manages updates to the auth system.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| version | character varying(255) | varchar | NO | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| schema_migrations_pkey | primary_key | `PRIMARY KEY (version)` |

---

### auth.sessions

- **Kind:** table
- **Comment:** Auth: Stores session data associated to a user.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| user_id | uuid | uuid | NO | — |
| created_at | timestamp with time zone | timestamptz | YES | — |
| updated_at | timestamp with time zone | timestamptz | YES | — |
| factor_id | uuid | uuid | YES | — |
| aal | USER-DEFINED | aal_level | YES | — |
| not_after | timestamp with time zone | timestamptz | YES | — |
| refreshed_at | timestamp without time zone | timestamp | YES | — |
| user_agent | text | text | YES | — |
| ip | inet | inet | YES | — |
| tag | text | text | YES | — |
| oauth_client_id | uuid | uuid | YES | — |
| refresh_token_hmac_key | text | text | YES | — |
| refresh_token_counter | bigint | int8 | YES | — |
| scopes | text | text | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| sessions_pkey | primary_key | `PRIMARY KEY (id)` |
| sessions_user_id_fkey | foreign_key | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |
| sessions_oauth_client_id_fkey | foreign_key | `FOREIGN KEY (oauth_client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE` |
| sessions_scopes_length | check | `CHECK (char_length(scopes) <= 4096)` |

#### Relationship notes

- Outgoing FK: `user_id` → `auth.users(id)` ON DELETE CASCADE
- Outgoing FK: `oauth_client_id` → `auth.oauth_clients(id)` ON DELETE CASCADE
- Incoming: `auth.mfa_amr_claims(session_id)`, `auth.refresh_tokens(session_id)` reference this table

---

### auth.sso_domains

- **Kind:** table
- **Comment:** Auth: Manages SSO email address domain mapping to an SSO Identity Provider.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| sso_provider_id | uuid | uuid | NO | — |
| domain | text | text | NO | — |
| created_at | timestamp with time zone | timestamptz | YES | — |
| updated_at | timestamp with time zone | timestamptz | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| sso_domains_pkey | primary_key | `PRIMARY KEY (id)` |
| sso_domains_sso_provider_id_fkey | foreign_key | `FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE` |
| domain not empty | check | `CHECK (char_length(domain) > 0)` |

---

### auth.sso_providers

- **Kind:** table
- **Comment:** Auth: Manages SSO identity provider information; see saml_providers for SAML.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | — |
| resource_id | text | text | YES | — |
| created_at | timestamp with time zone | timestamptz | YES | — |
| updated_at | timestamp with time zone | timestamptz | YES | — |
| disabled | boolean | bool | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| sso_providers_pkey | primary_key | `PRIMARY KEY (id)` |
| resource_id not empty | check | `CHECK (resource_id = NULL::text OR char_length(resource_id) > 0)` |

#### Relationship notes

- Incoming: `auth.saml_providers(sso_provider_id)`, `auth.saml_relay_states(sso_provider_id)`, `auth.sso_domains(sso_provider_id)` reference this table

---

### auth.users

- **Kind:** table
- **Comment:** Auth: Stores user login data within a secure schema.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default | Notes |
|---|---|---|---|---|---|
| instance_id | uuid | uuid | YES | — | |
| id | uuid | uuid | NO | — | PK |
| aud | character varying(255) | varchar | YES | — | |
| role | character varying(255) | varchar | YES | — | |
| email | character varying(255) | varchar | YES | — | |
| encrypted_password | character varying(255) | varchar | YES | — | |
| email_confirmed_at | timestamp with time zone | timestamptz | YES | — | |
| invited_at | timestamp with time zone | timestamptz | YES | — | |
| confirmation_token | character varying(255) | varchar | YES | — | |
| confirmation_sent_at | timestamp with time zone | timestamptz | YES | — | |
| recovery_token | character varying(255) | varchar | YES | — | |
| recovery_sent_at | timestamp with time zone | timestamptz | YES | — | |
| email_change_token_new | character varying(255) | varchar | YES | — | |
| email_change | character varying(255) | varchar | YES | — | |
| email_change_sent_at | timestamp with time zone | timestamptz | YES | — | |
| last_sign_in_at | timestamp with time zone | timestamptz | YES | — | |
| raw_app_meta_data | jsonb | jsonb | YES | — | |
| raw_user_meta_data | jsonb | jsonb | YES | — | |
| is_super_admin | boolean | bool | YES | — | |
| created_at | timestamp with time zone | timestamptz | YES | — | |
| updated_at | timestamp with time zone | timestamptz | YES | — | |
| phone | text | text | YES | `NULL::character varying` | |
| phone_confirmed_at | timestamp with time zone | timestamptz | YES | — | |
| phone_change | text | text | YES | `''::character varying` | |
| phone_change_token | character varying(255) | varchar | YES | `''::character varying` | |
| phone_change_sent_at | timestamp with time zone | timestamptz | YES | — | |
| confirmed_at | timestamp with time zone | timestamptz | YES | — | GENERATED ALWAYS AS `LEAST(email_confirmed_at, phone_confirmed_at)` |
| email_change_token_current | character varying(255) | varchar | YES | `''::character varying` | |
| email_change_confirm_status | smallint | int2 | YES | `0` | precision 16 |
| banned_until | timestamp with time zone | timestamptz | YES | — | |
| reauthentication_token | character varying(255) | varchar | YES | `''::character varying` | |
| reauthentication_sent_at | timestamp with time zone | timestamptz | YES | — | |
| is_sso_user | boolean | bool | NO | `false` | |
| deleted_at | timestamp with time zone | timestamptz | YES | — | |
| is_anonymous | boolean | bool | NO | `false` | |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| users_pkey | primary_key | `PRIMARY KEY (id)` |
| users_phone_key | unique | `UNIQUE (phone)` |
| users_email_change_confirm_status_check | check | `CHECK (email_change_confirm_status >= 0 AND email_change_confirm_status <= 2)` |

#### Indexes

| Name | Definition |
|---|---|
| users_pkey | `CREATE UNIQUE INDEX users_pkey ON auth.users USING btree (id)` |
| users_phone_key | `CREATE UNIQUE INDEX users_phone_key ON auth.users USING btree (phone)` |
| users_email_partial_key | `CREATE UNIQUE INDEX users_email_partial_key ON auth.users USING btree (email) WHERE (is_sso_user = false)` |
| confirmation_token_idx | `CREATE UNIQUE INDEX confirmation_token_idx ON auth.users USING btree (confirmation_token) WHERE ((confirmation_token)::text !~ '^[0-9 ]*$'::text)` |
| email_change_token_current_idx | `CREATE UNIQUE INDEX email_change_token_current_idx ON auth.users USING btree (email_change_token_current) WHERE (...)` |
| email_change_token_new_idx | `CREATE UNIQUE INDEX email_change_token_new_idx ON auth.users USING btree (email_change_token_new) WHERE (...)` |
| reauthentication_token_idx | `CREATE UNIQUE INDEX reauthentication_token_idx ON auth.users USING btree (reauthentication_token) WHERE (...)` |
| recovery_token_idx | `CREATE UNIQUE INDEX recovery_token_idx ON auth.users USING btree (recovery_token) WHERE (...)` |
| users_instance_id_email_idx | `CREATE INDEX users_instance_id_email_idx ON auth.users USING btree (instance_id, lower((email)::text))` |
| users_instance_id_idx | `CREATE INDEX users_instance_id_idx ON auth.users USING btree (instance_id)` |
| users_is_anonymous_idx | `CREATE INDEX users_is_anonymous_idx ON auth.users USING btree (is_anonymous)` |

#### Relationship notes

- Incoming FKs from: `auth.identities(user_id)`, `auth.mfa_factors(user_id)`, `auth.oauth_authorizations(user_id)`, `auth.oauth_consents(user_id)`, `auth.one_time_tokens(user_id)`, `auth.sessions(user_id)`
- Also: `public.admins(user_id)`, `public.backup_history(user_id)` (nullable), `public.backups(user_id)`, `public.user_data(user_id)`, `public.user_stats(user_id)` all reference `auth.users(id)`

---

### public.admins

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| user_id | uuid | uuid | NO | — |
| created_at | timestamp with time zone | timestamptz | YES | `now()` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| admins_pkey | primary_key | `PRIMARY KEY (user_id)` |
| admins_user_id_fkey | foreign_key | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |

#### Indexes

| Name | Definition |
|---|---|
| admins_pkey | `CREATE UNIQUE INDEX admins_pkey ON public.admins USING btree (user_id)` |

#### Policies

| Name | Command | Permissive | Roles | Using | With Check |
|---|---|---|---|---|---|
| admins self select | SELECT | PERMISSIVE | authenticated | `(user_id = auth.uid())` | — |

#### Triggers

None.

#### Grants

| Grantee | Privileges | Grantable |
|---|---|---|
| anon | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE | NO |
| authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE | NO |
| postgres | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE | YES |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE | NO |

#### Relationship notes

- Outgoing FK: `user_id` → `auth.users(id)` ON DELETE CASCADE
- This table is used by many `public` RLS policies and security-definer functions to identify admins

---

### public.backup_history

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | `gen_random_uuid()` |
| source_table | text | text | NO | — |
| backup_time | timestamp with time zone | timestamptz | NO | `now()` |
| row_count | integer | int4 | NO | `0` |
| checksum | text | text | YES | — |
| data | jsonb | jsonb | NO | — |
| user_id | uuid | uuid | YES | — |
| data_type | text | text | YES | — |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| backup_history_pkey | primary_key | `PRIMARY KEY (id)` |

#### Indexes

| Name | Definition |
|---|---|
| backup_history_pkey | `CREATE UNIQUE INDEX backup_history_pkey ON public.backup_history USING btree (id)` |
| idx_backup_history_checksum | `CREATE INDEX idx_backup_history_checksum ON public.backup_history USING btree (checksum)` |
| idx_backup_history_source | `CREATE INDEX idx_backup_history_source ON public.backup_history USING btree (source_table)` |
| idx_backup_history_source_time | `CREATE INDEX idx_backup_history_source_time ON public.backup_history USING btree (source_table, backup_time DESC)` |
| idx_backup_history_time | `CREATE INDEX idx_backup_history_time ON public.backup_history USING btree (backup_time DESC)` |

#### Policies

| Name | Command | Permissive | Roles | Using | With Check |
|---|---|---|---|---|---|
| backup history admin modify | ALL | PERMISSIVE | authenticated | `(EXISTS (SELECT 1 FROM admins a WHERE (a.user_id = auth.uid())))` | same |
| backup history admin select | SELECT | PERMISSIVE | authenticated | `(EXISTS (SELECT 1 FROM admins a WHERE (a.user_id = auth.uid())))` | — |
| backup_history service_role all | ALL | PERMISSIVE | service_role | `true` | `true` |

#### Triggers

None.

#### Relationship notes

- No FK constraints. `user_id` column is nullable and not constrained.

---

### public.backups

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | `gen_random_uuid()` |
| user_id | uuid | uuid | NO | — |
| data_type | text | text | NO | — |
| snapshot | jsonb | jsonb | NO | — |
| created_at | timestamp with time zone | timestamptz | NO | `now()` |
| updated_at | timestamp with time zone | timestamptz | NO | `now()` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| backups_pkey | primary_key | `PRIMARY KEY (id)` |
| backups_user_type_unique | unique | `UNIQUE (user_id, data_type)` |
| backups_user_id_fkey | foreign_key | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |

#### Indexes

| Name | Definition |
|---|---|
| backups_pkey | `CREATE UNIQUE INDEX backups_pkey ON public.backups USING btree (id)` |
| backups_user_type_unique | `CREATE UNIQUE INDEX backups_user_type_unique ON public.backups USING btree (user_id, data_type)` |
| idx_backups_user_type | `CREATE INDEX idx_backups_user_type ON public.backups USING btree (user_id, data_type)` |

#### Policies

| Name | Command | Permissive | Roles | Using | With Check |
|---|---|---|---|---|---|
| backups admin manage | ALL | PERMISSIVE | authenticated | `(EXISTS (SELECT 1 FROM admins a WHERE (a.user_id = auth.uid())))` | same |
| backups insert own | INSERT | PERMISSIVE | authenticated | — | `(user_id = auth.uid())` |
| backups select own | SELECT | PERMISSIVE | authenticated | `(user_id = auth.uid())` | — |
| backups update own | UPDATE | PERMISSIVE | authenticated | `(user_id = auth.uid())` | `(user_id = auth.uid())` |

#### Triggers

| Name | Definition |
|---|---|
| set_backups_updated_at | `CREATE TRIGGER set_backups_updated_at BEFORE UPDATE ON backups FOR EACH ROW EXECUTE FUNCTION set_backups_updated_at()` |

#### Relationship notes

- Outgoing FK: `user_id` → `auth.users(id)` ON DELETE CASCADE
- Unique constraint on `(user_id, data_type)` — one snapshot per user per data type

---

### public.catalog_questions

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | text | text | NO | — |
| origin | text | text | YES | `'catalog'::text` |
| section | text | text | YES | — |
| domain | text | text | YES | — |
| questiontype | text | text | YES | — |
| passagetext | text | text | YES | — |
| passageimage | text | text | YES | — |
| questiontext | text | text | YES | — |
| answerchoices | jsonb | jsonb | YES | — |
| correctanswer | text | text | YES | — |
| explanation | text | text | YES | — |
| explanationimage | text | text | YES | — |
| difficulty | text | text | YES | — |
| hidden | boolean | bool | YES | `false` |
| createdat | timestamp with time zone | timestamptz | YES | `now()` |
| lastupdated | timestamp with time zone | timestamptz | YES | `now()` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| catalog_questions_pkey | primary_key | `PRIMARY KEY (id)` |

#### Indexes

| Name | Definition |
|---|---|
| catalog_questions_pkey | `CREATE UNIQUE INDEX catalog_questions_pkey ON public.catalog_questions USING btree (id)` |

#### Policies

| Name | Command | Permissive | Roles | Using | With Check |
|---|---|---|---|---|---|
| catalog select for all authenticated | SELECT | PERMISSIVE | authenticated | `true` | — |
| catalog insert for authenticated | INSERT | PERMISSIVE | authenticated | — | `true` |
| catalog update for authenticated | UPDATE | PERMISSIVE | authenticated | `true` | `true` |
| catalog delete for authenticated | DELETE | PERMISSIVE | authenticated | `true` | — |

#### Triggers

| Name | Definition |
|---|---|
| trg_update_catalog_lastupdated | `CREATE TRIGGER trg_update_catalog_lastupdated BEFORE UPDATE ON catalog_questions FOR EACH ROW EXECUTE FUNCTION update_catalog_lastupdated()` |

#### Relationship notes

- No FK constraints. `id` is a plain `text` primary key.
- Included in `supabase_realtime` publication.
- Note: All authenticated users can SELECT, INSERT, UPDATE, DELETE — no per-user scoping. Admin-managed table.

---

### public.user_data

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | `gen_random_uuid()` |
| user_id | uuid | uuid | NO | — |
| data_type | text | text | NO | — |
| data | jsonb | jsonb | NO | `'{}'::jsonb` |
| created_at | timestamp with time zone | timestamptz | YES | `now()` |
| updated_at | timestamp with time zone | timestamptz | YES | `now()` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| user_data_pkey | primary_key | `PRIMARY KEY (id)` |
| user_data_user_id_fkey | foreign_key | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |

#### Indexes

| Name | Definition |
|---|---|
| user_data_pkey | `CREATE UNIQUE INDEX user_data_pkey ON public.user_data USING btree (id)` |
| user_data_user_data_type_idx | `CREATE UNIQUE INDEX user_data_user_data_type_idx ON public.user_data USING btree (user_id, data_type)` |
| idx_user_data_user_id | `CREATE INDEX idx_user_data_user_id ON public.user_data USING btree (user_id)` |
| idx_user_data_type | `CREATE INDEX idx_user_data_type ON public.user_data USING btree (data_type)` |

#### Policies

| Name | Command | Permissive | Roles | Using | With Check |
|---|---|---|---|---|---|
| Users can access their own data | ALL | PERMISSIVE | public | `(auth.uid() = user_id)` | — |
| Users can view own data | SELECT | PERMISSIVE | public | `(auth.uid() = user_id)` | — |
| Users can insert own data | INSERT | PERMISSIVE | public | — | `(auth.uid() = user_id)` |
| Users can update own data | UPDATE | PERMISSIVE | public | `(auth.uid() = user_id)` | — |
| Users can delete own data | DELETE | PERMISSIVE | public | `(auth.uid() = user_id)` | — |
| select_own_data | SELECT | PERMISSIVE | public | `(user_id = auth.uid())` | — |
| insert_own_data | INSERT | PERMISSIVE | public | — | `(user_id = auth.uid())` |
| update_own_data | UPDATE | PERMISSIVE | public | `(user_id = auth.uid())` | `(user_id = auth.uid())` |
| delete_own_data | DELETE | PERMISSIVE | public | `(user_id = auth.uid())` | — |

#### Triggers

None.

#### Relationship notes

- Outgoing FK: `user_id` → `auth.users(id)` ON DELETE CASCADE
- Unique constraint on `(user_id, data_type)` — one record per user per data type
- Known `data_type` values used by the application (inferred from functions): `sat_master_log_questions`, and other user-specific data blobs

---

### public.user_questions

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | text | text | NO | — |
| user_id | uuid | uuid | NO | — |
| origin | text | text | YES | `'user'::text` |
| section | text | text | YES | — |
| domain | text | text | YES | — |
| questiontype | text | text | YES | — |
| passagetext | text | text | YES | — |
| passageimage | text | text | YES | — |
| questiontext | text | text | YES | — |
| answerchoices | jsonb | jsonb | YES | — |
| correctanswer | text | text | YES | — |
| explanation | text | text | YES | — |
| explanationimage | text | text | YES | — |
| difficulty | text | text | YES | — |
| hidden | boolean | bool | YES | `false` |
| createdat | timestamp with time zone | timestamptz | YES | `now()` |
| lastupdated | timestamp with time zone | timestamptz | YES | `now()` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| user_questions_pkey | primary_key | `PRIMARY KEY (id)` |

#### Indexes

| Name | Definition |
|---|---|
| user_questions_pkey | `CREATE UNIQUE INDEX user_questions_pkey ON public.user_questions USING btree (id)` |
| idx_user_questions_user_id | `CREATE INDEX idx_user_questions_user_id ON public.user_questions USING btree (user_id)` |
| idx_user_questions_created | `CREATE INDEX idx_user_questions_created ON public.user_questions USING btree (user_id, createdat DESC)` |

#### Policies

| Name | Command | Permissive | Roles | Using | With Check |
|---|---|---|---|---|---|
| user_q_select | SELECT | PERMISSIVE | authenticated | `(user_id = auth.uid())` | — |
| user_q_insert | INSERT | PERMISSIVE | authenticated | — | `(user_id = auth.uid())` |
| user_q_update | UPDATE | PERMISSIVE | authenticated | `(user_id = auth.uid())` | `(user_id = auth.uid())` |
| user_q_delete | DELETE | PERMISSIVE | authenticated | `(user_id = auth.uid())` | — |

#### Triggers

None.

#### Relationship notes

- No FK constraints in snapshot. `user_id` is uuid but not constrained to `auth.users`.
- `id` is plain `text` (not uuid). Same schema as `catalog_questions` minus `origin` default difference.

---

### public.user_stats

- **Kind:** table
- **Comment:** Not present in snapshot
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| user_id | uuid | uuid | NO | — |
| points | integer | int4 | YES | `0` |
| rank | integer | int4 | YES | `0` |
| questions_added | integer | int4 | YES | `0` |
| quizzes_completed | integer | int4 | YES | `0` |
| edits | integer | int4 | YES | `0` |
| high_scores | integer | int4 | YES | `0` |
| daily_logins | integer | int4 | YES | `0` |
| streak_days | integer | int4 | YES | `0` |
| last_login | timestamp with time zone | timestamptz | YES | `now()` |
| created_at | timestamp with time zone | timestamptz | YES | `now()` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| user_stats_pkey | primary_key | `PRIMARY KEY (user_id)` |
| user_stats_user_id_fkey | foreign_key | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |

#### Indexes

| Name | Definition |
|---|---|
| user_stats_pkey | `CREATE UNIQUE INDEX user_stats_pkey ON public.user_stats USING btree (user_id)` |
| idx_user_stats_points | `CREATE INDEX idx_user_stats_points ON public.user_stats USING btree (points)` |

#### Policies

| Name | Command | Permissive | Roles | Using | With Check |
|---|---|---|---|---|---|
| Users can view own stats | SELECT | PERMISSIVE | public | `(auth.uid() = user_id)` | — |
| Users can insert own stats | INSERT | PERMISSIVE | public | — | `(auth.uid() = user_id)` |
| Users can update own stats | UPDATE | PERMISSIVE | public | `(auth.uid() = user_id)` | — |
| Users can delete own stats | DELETE | PERMISSIVE | public | `(auth.uid() = user_id)` | — |

#### Relationship notes

- Outgoing FK: `user_id` → `auth.users(id)` ON DELETE CASCADE
- One row per user (PK = user_id)

---

### public.newsletter_subscribers

- **Kind:** table
- **Comment:** Newsletter signups from footer "Get Updates" CTA. Anonymous and authenticated users can subscribe.
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | `gen_random_uuid()` |
| email | text | text | NO | — |
| created_at | timestamp with time zone | timestamptz | NO | `now()` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| newsletter_subscribers_pkey | primary_key | `PRIMARY KEY (id)` |
| newsletter_subscribers_email_key | unique | `UNIQUE (email)` |

#### Indexes

| Name | Definition |
|---|---|---|
| newsletter_subscribers_pkey | `CREATE UNIQUE INDEX newsletter_subscribers_pkey ON public.newsletter_subscribers USING btree (id)` |
| newsletter_subscribers_email_key | `CREATE UNIQUE INDEX newsletter_subscribers_email_key ON public.newsletter_subscribers USING btree (email)` |
| idx_newsletter_subscribers_email | `CREATE INDEX idx_newsletter_subscribers_email ON public.newsletter_subscribers USING btree (lower(email))` |

#### Policies

| Name | Command | Permissive | Roles | Using | With Check |
|---|---|---|---|---|---|
| Anyone can subscribe to newsletter | INSERT | PERMISSIVE | anon, authenticated | — | `true` |

#### Relationship notes

- No FK constraints. Emails are stored for marketing/newsletter purposes.
- `anon` and `authenticated` can INSERT; no SELECT/UPDATE/DELETE for client roles (admin access via service_role).

---

### realtime.messages

- **Kind:** partitioned_table
- **Comment:** Not present in snapshot
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| topic | text | text | NO | — |
| extension | text | text | NO | — |
| payload | jsonb | jsonb | YES | — |
| event | text | text | YES | — |
| private | boolean | bool | YES | `false` |
| updated_at | timestamp without time zone | timestamp | NO | `now()` |
| inserted_at | timestamp without time zone | timestamp | NO | `now()` |
| id | uuid | uuid | NO | `gen_random_uuid()` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| messages_pkey | primary_key | `PRIMARY KEY (id, inserted_at)` |

#### Relationship notes

Partitioned by `inserted_at`. Daily partitions: `messages_2026_03_04` through `messages_2026_03_10` present in snapshot.

---

### realtime.messages_2026_03_04 through realtime.messages_2026_03_10

Daily partition tables of `realtime.messages`. Identical column structure. Each has its own pkey and partial index on `(inserted_at DESC, topic)` for private broadcast messages. RLS disabled on partitions.

---

### realtime.schema_migrations

- **Kind:** table
- **RLS enabled:** false

#### Columns

| Name | Data type |
|---|---|
| version | bigint |
| inserted_at | timestamp without time zone |

---

### realtime.subscription

- **Kind:** table
- **RLS enabled:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | bigint | int8 | NO | identity ALWAYS |
| subscription_id | uuid | uuid | NO | — |
| entity | regclass | regclass | NO | — |
| filters | ARRAY | _user_defined_filter | NO | `'{}'::realtime.user_defined_filter[]` |
| claims | jsonb | jsonb | NO | — |
| claims_role | regrole | regrole | NO | GENERATED ALWAYS AS `realtime.to_regrole((claims ->> 'role'::text))` |
| created_at | timestamp without time zone | timestamp | NO | `timezone('utc'::text, now())` |
| action_filter | text | text | YES | `'*'::text` |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| pk_subscription | primary_key | `PRIMARY KEY (id)` |
| subscription_action_filter_check | check | `CHECK (action_filter = ANY (ARRAY['*'::text, 'INSERT'::text, 'UPDATE'::text, 'DELETE'::text]))` |

#### Triggers

| Name | Definition |
|---|---|
| tr_check_filters | `CREATE TRIGGER tr_check_filters BEFORE INSERT OR UPDATE ON realtime.subscription FOR EACH ROW EXECUTE FUNCTION realtime.subscription_check_filters()` |

---

### storage.buckets

- **Kind:** table
- **RLS enabled:** true
- **RLS forced:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | text | text | NO | — |
| name | text | text | NO | — |
| owner | uuid | uuid | YES | — |
| created_at | timestamp with time zone | timestamptz | YES | `now()` |
| updated_at | timestamp with time zone | timestamptz | YES | `now()` |
| public | boolean | bool | YES | `false` |
| avif_autodetection | boolean | bool | YES | `false` |
| file_size_limit | bigint | int8 | YES | — |
| allowed_mime_types | ARRAY | _text | YES | — |
| owner_id | text | text | YES | — |
| type | USER-DEFINED | buckettype | NO | `'STANDARD'::storage.buckettype` |

#### Triggers

| Name | Definition |
|---|---|
| enforce_bucket_name_length_trigger | `CREATE TRIGGER enforce_bucket_name_length_trigger BEFORE INSERT OR UPDATE OF name ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.enforce_bucket_name_length()` |
| protect_buckets_delete | `CREATE TRIGGER protect_buckets_delete BEFORE DELETE ON storage.buckets FOR EACH STATEMENT EXECUTE FUNCTION storage.protect_delete()` |

#### Relationship notes

- Incoming: `storage.objects(bucket_id)`, `storage.s3_multipart_uploads(bucket_id)`, `storage.s3_multipart_uploads_parts(bucket_id)` reference this table

---

### storage.buckets_analytics

- **Kind:** table
- **RLS enabled:** true

Columns: `name`, `type` (ANALYTICS), `format` (ICEBERG), `created_at`, `updated_at`, `id`, `deleted_at`.

---

### storage.buckets_vectors

- **Kind:** table
- **RLS enabled:** true

Columns: `id`, `type` (VECTOR), `created_at`, `updated_at`.

Incoming: `storage.vector_indexes(bucket_id)` references this.

---

### storage.migrations

- **Kind:** table
- **RLS enabled:** true

Columns: `id` (integer, PK), `name` (varchar 100, unique), `hash` (varchar 40), `executed_at`.

---

### storage.objects

- **Kind:** table
- **RLS enabled:** true

#### Columns

| Name | Data type | UDT | Nullable | Default | Notes |
|---|---|---|---|---|---|
| id | uuid | uuid | NO | `gen_random_uuid()` | |
| bucket_id | text | text | YES | — | FK → storage.buckets(id) |
| name | text | text | YES | — | |
| owner | uuid | uuid | YES | — | |
| created_at | timestamp with time zone | timestamptz | YES | `now()` | |
| updated_at | timestamp with time zone | timestamptz | YES | `now()` | |
| last_accessed_at | timestamp with time zone | timestamptz | YES | `now()` | |
| metadata | jsonb | jsonb | YES | — | |
| path_tokens | ARRAY | _text | YES | — | GENERATED ALWAYS AS `string_to_array(name, '/'::text)` |
| version | text | text | YES | — | |
| owner_id | text | text | YES | — | |
| user_metadata | jsonb | jsonb | YES | — | |

#### Constraints

| Name | Type | Definition |
|---|---|---|
| objects_pkey | primary_key | `PRIMARY KEY (id)` |
| objects_bucketId_fkey | foreign_key | `FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id)` |

#### Triggers

| Name | Definition |
|---|---|
| protect_objects_delete | `CREATE TRIGGER protect_objects_delete BEFORE DELETE ON storage.objects FOR EACH STATEMENT EXECUTE FUNCTION storage.protect_delete()` |
| update_objects_updated_at | `CREATE TRIGGER update_objects_updated_at BEFORE UPDATE ON storage.objects FOR EACH ROW EXECUTE FUNCTION storage.update_updated_at_column()` |

---

### storage.s3_multipart_uploads

- **Kind:** table
- **RLS enabled:** true

Columns: `id` (text, PK), `in_progress_size` (bigint), `upload_signature`, `bucket_id` (FK → storage.buckets), `key`, `version`, `owner_id`, `created_at`, `user_metadata`.

---

### storage.s3_multipart_uploads_parts

- **Kind:** table
- **RLS enabled:** true

Columns: `id` (uuid, PK), `upload_id` (text, FK → s3_multipart_uploads ON DELETE CASCADE), `size`, `part_number`, `bucket_id` (FK → storage.buckets), `key`, `etag`, `owner_id`, `version`, `created_at`.

---

### storage.vector_indexes

- **Kind:** table
- **RLS enabled:** true

Columns: `id` (text), `name`, `bucket_id` (FK → storage.buckets_vectors), `data_type`, `dimension` (integer), `distance_metric`, `metadata_configuration`, `created_at`, `updated_at`.

---

### supabase_migrations.schema_migrations

- **Kind:** table
- **RLS enabled:** false

Columns: `version` (text, PK), `statements` (text[]), `name` (text).

---

### supabase_migrations.seed_files

- **Kind:** table
- **RLS enabled:** false

Columns: `path` (text, PK), `hash` (text).

---

### vault.secrets

- **Kind:** table
- **Comment:** Table with encrypted `secret` column for storing sensitive information on disk.
- **RLS enabled:** false

#### Columns

| Name | Data type | UDT | Nullable | Default |
|---|---|---|---|---|
| id | uuid | uuid | NO | `gen_random_uuid()` |
| name | text | text | YES | — |
| description | text | text | NO | `''::text` |
| secret | text | text | NO | — |
| key_id | uuid | uuid | YES | — |
| nonce | bytea | bytea | YES | `vault._crypto_aead_det_noncegen()` |
| created_at | timestamp with time zone | timestamptz | NO | `CURRENT_TIMESTAMP` |
| updated_at | timestamp with time zone | timestamptz | NO | `CURRENT_TIMESTAMP` |

#### Grants

| Grantee | Privileges |
|---|---|
| postgres | DELETE, REFERENCES, SELECT, TRUNCATE |
| service_role | DELETE, SELECT |

---

## 5. Views

### extensions.pg_stat_statements

```sql
SELECT userid, dbid, toplevel, queryid, query, plans, total_plan_time, min_plan_time,
    max_plan_time, mean_plan_time, stddev_plan_time, calls, total_exec_time,
    min_exec_time, max_exec_time, mean_exec_time, stddev_exec_time, rows,
    shared_blks_hit, shared_blks_read, shared_blks_dirtied, shared_blks_written,
    local_blks_hit, local_blks_read, local_blks_dirtied, local_blks_written,
    temp_blks_read, temp_blks_written, shared_blk_read_time, shared_blk_write_time,
    local_blk_read_time, local_blk_write_time, temp_blk_read_time, temp_blk_write_time,
    wal_records, wal_fpi, wal_bytes, jit_functions, jit_generation_time,
    jit_inlining_count, jit_inlining_time, jit_optimization_count, jit_optimization_time,
    jit_emission_count, jit_emission_time, jit_deform_count, jit_deform_time,
    stats_since, minmax_stats_since
FROM pg_stat_statements(true) ...;
```

### extensions.pg_stat_statements_info

```sql
SELECT dealloc, stats_reset
FROM pg_stat_statements_info() ...;
```

### vault.decrypted_secrets

```sql
SELECT id, name, description, secret,
    convert_from(
        vault._crypto_aead_det_decrypt(
            message => decode(secret, 'base64'::text),
            additional => convert_to((id)::text, 'utf8'::name),
            key_id => (0)::bigint,
            context => '\\x7067736f6469756d'::bytea,
            nonce => nonce
        ), 'utf8'::name
    ) AS decrypted_secret,
    key_id, nonce, created_at, updated_at
FROM vault.secrets s;
```

---

## 6. Materialized Views

Not present in snapshot.

---

## 7. Functions and RPC Reference

### auth.email()

- **Return type:** text
- **Language:** sql
- **Volatility:** stable
- **Security definer:** false
- **Strict:** false
- **Set-returning:** false

```sql
CREATE OR REPLACE FUNCTION auth.email()
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(
    nullif(current_setting('request.jwt.claim.email', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email')
  )::text
$function$
```

Extracts the email claim from the current request JWT.

---

### auth.jwt()

- **Return type:** jsonb
- **Language:** sql
- **Volatility:** stable
- **Security definer:** false

```sql
CREATE OR REPLACE FUNCTION auth.jwt()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(
    nullif(current_setting('request.jwt.claim', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')
  )::jsonb
$function$
```

Returns the full JWT claims object for the current request.

---

### auth.role()

- **Return type:** text
- **Language:** sql
- **Volatility:** stable
- **Security definer:** false

```sql
CREATE OR REPLACE FUNCTION auth.role()
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )::text
$function$
```

Extracts the `role` claim from the current request JWT.

---

### auth.uid()

- **Return type:** uuid
- **Language:** sql
- **Volatility:** stable
- **Security definer:** false

```sql
CREATE OR REPLACE FUNCTION auth.uid()
 RETURNS uuid
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$function$
```

Returns the authenticated user's UUID (`sub` claim). Widely used in RLS policies.

---

### graphql.get_schema_version()

- **Return type:** integer
- **Language:** sql
- **Volatility:** volatile
- **Security definer:** true

```sql
CREATE OR REPLACE FUNCTION graphql.get_schema_version()
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
    select last_value from graphql.seq_schema_version;
$function$
```

Returns current graphql schema version. Security definer.

---

### graphql.increment_schema_version()

- **Return type:** event_trigger
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true

Increments the graphql schema version sequence. Fired as an event trigger.

---

### pgbouncer.get_auth(p_usename text)

- **Return type:** TABLE(username text, password text)
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **Set-returning:** true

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
      SELECT rolname::text,
          CASE WHEN rolvaliduntil < now() THEN null
              ELSE rolpassword::text
          END
      FROM pg_authid
      WHERE rolname=$1 and rolcanlogin;
  END;
$function$
```

Used by PgBouncer for authentication. Security definer with empty search_path.

---

### public._jsonb_row_count(p jsonb)

- **Return type:** integer
- **Language:** sql
- **Volatility:** immutable
- **Security definer:** false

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

Returns count of elements in a jsonb value (0 if null, array length if array, 1 otherwise).

---

### public._sha256_jsonb(jsonb)

- **Return type:** text
- **Language:** sql
- **Volatility:** volatile
- **Security definer:** false

```sql
CREATE OR REPLACE FUNCTION public._sha256_jsonb(jsonb)
 RETURNS text
 LANGUAGE sql
AS $function$
  select encode(digest(convert_to(coalesce($1::text, ''), 'UTF8'), 'sha256'::text), 'hex');
$function$
```

Computes SHA-256 hex digest of a JSONB value (coerced to text).

---

### public.add_admin_by_email(admin_email text)

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true

```sql
CREATE OR REPLACE FUNCTION public.add_admin_by_email(admin_email text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  user_uid uuid;
begin
  select id into user_uid from auth.users where email = admin_email;
  if user_uid is null then
    raise exception 'User with email % not found', admin_email;
  end if;
  insert into public.admins (user_id) values (user_uid)
  on conflict (user_id) do nothing;
  return true;
end;
$function$
```

Looks up a user by email in `auth.users` and inserts into `public.admins`. Security definer — bypasses RLS to read `auth.users`.

---

### public.append_user_questions(p_user_id uuid, p_questions jsonb)

- **Return type:** jsonb
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true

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
  select data into existing_data from public.user_data
  where user_id = p_user_id and data_type = 'sat_master_log_questions';
  if existing_data is null then existing_data := '[]'::jsonb; end if;
  new_data := existing_data || p_questions;
  insert into public.user_data (user_id, data_type, data)
  values (p_user_id, 'sat_master_log_questions', new_data)
  on conflict (user_id, data_type)
  do update set data = new_data, updated_at = now()
  returning * into result;
  return result.data;
end;
$function$
```

Appends new questions to the `sat_master_log_questions` array in `user_data`. Security definer.

---

### public.delete_backup_from_history(p_backup_id uuid)

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Deletes a row from `backup_history` by id. Returns `found` boolean.

---

### public.delete_user_data(p_user_id uuid, p_data_type text)

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** false

Deletes a row from `user_data` matching user_id and data_type. Not security definer.

---

### public.get_all_user_data(p_user_id uuid)

- **Return type:** TABLE(data_type text, data jsonb, updated_at timestamptz)
- **Language:** sql
- **Volatility:** volatile
- **Security definer:** false
- **Set-returning:** true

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

Returns all `user_data` rows for a given user.

---

### public.get_user_data(p_user_id uuid, p_data_type text)

- **Return type:** jsonb
- **Language:** sql
- **Volatility:** volatile
- **Security definer:** false

Returns the `data` field from `user_data` for a specific user and data_type.

---

### public.prune_backup_history(p_keep_hourly integer DEFAULT 168, p_keep_daily_days integer DEFAULT 90)

- **Return type:** integer
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Prunes `backup_history` keeping the most recent `p_keep_hourly` entries and one-per-day for up to `p_keep_daily_days` days. Returns count of deleted rows.

---

### public.rebuild_backups_all_users()

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Truncates `backups` and rebuilds from `user_data` and `user_questions` for all users. No admin check — server-side only.

---

### public.rebuild_backups_all_users_batched(p_batch_size integer DEFAULT 5)

- **Return type:** TABLE(user_id uuid, data_type text, success boolean, error_message text)
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`
- **Set-returning:** true

Admin-gated (checks `public.admins`). Truncates `backups`, then processes users in batches. Returns per-row success/error results.

---

### public.rebuild_backups_simple()

- **Return type:** text
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Truncates `backups`, processes only admin users' `user_data` and `user_questions`, plus `catalog_questions` (assigned to first admin). Returns summary string.

---

### public.rebuild_backups_test_batch()

- **Return type:** integer
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Admin-gated. Calls `rebuild_backups_all_users_batched(2)` as a test. Returns count of rows in `backups`.

---

### public.remove_admin_by_email(admin_email text)

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true

Looks up user by email, deletes from `public.admins`. Returns true if deleted, false if not found.

---

### public.remove_user_question(p_user_id uuid, p_question_id text)

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true

Filters out a question by `id` from the `sat_master_log_questions` jsonb array in `user_data`. Updates in place.

---

### public.restore_entire_backups_table(p_history_id uuid, p_truncate boolean DEFAULT true)

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Reads `backup_history` row for `source_table='backups'`, optionally truncates `backups`, then inserts all rows from the snapshot jsonb.

---

### public.restore_from_backup_history(p_backup_id uuid, p_user_id uuid DEFAULT NULL, p_data_type text DEFAULT NULL, p_target_table text DEFAULT NULL, p_truncate boolean DEFAULT true)

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Dispatches restore based on `source_table` and `data_type`:
- `source_table='backups'` → calls `restore_entire_backups_table`
- `data_type='user_questions'` → deletes and re-inserts into `user_questions`
- `data_type='catalog_questions_table'` → truncates and re-inserts into `catalog_questions`
- Otherwise → upserts into `user_data`

---

### public.restore_table_from_backup(p_backup_id uuid, p_target_table text DEFAULT NULL, p_truncate boolean DEFAULT true)

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Reads snapshot from `backup_history`, optionally truncates target table, re-inserts rows using `jsonb_populate_recordset`. Also calls `sync_current_backup_from_history`.

---

### public.run_hourly_backup_sequence()

- **Return type:** text
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Orchestrates: (1) `rebuild_backups_simple()`, (2) `snapshot_entire_backups_table_simple()`, (3) `prune_backup_history()`. Returns summary string. Intended for cron scheduling.

---

### public.run_table_backup(p_source_table text)

- **Return type:** uuid
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Aggregates a full table into jsonb, computes SHA-256 checksum, inserts into `backup_history`, upserts into `table_backups`. Returns new `backup_history.id`. **Note:** references `table_backups` which is not in the snapshot.

---

### public.safe_upsert_user_data(p_user_id uuid, p_data_type character varying, p_data jsonb)

- **Return type:** jsonb
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true

Reads existing data, merges (arrays concatenated, objects merged with `||`), upserts into `user_data`. Returns `{'success': true}`.

---

### public.safe_upsert_user_data(p_user_id uuid, p_data_type text, p_data jsonb)

- **Return type:** jsonb
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** false

Calls `upsert_user_data`. Returns `{'ok': true}` or `{'error': sqlerrm}` on exception. Not security definer.

---

### public.set_backups_updated_at()

- **Return type:** trigger
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** false

Sets `new.updated_at = now()`. Used by `set_backups_updated_at` trigger on `backups`.

---

### public.set_table_backups_updated_at()

- **Return type:** trigger
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** false

Sets `new.updated_at = now()`. Referenced by `table_backups` table (not present in snapshot).

---

### public.snapshot_entire_backups_table_simple()

- **Return type:** uuid
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Aggregates all rows from `backups` into jsonb, computes md5 checksum, inserts into `backup_history`. Returns new `backup_history.id`.

---

### public.sync_current_backup_from_history(p_backup_id uuid)

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `public`

Reads a `backup_history` row and upserts it into `table_backups`. **Note:** `table_backups` is not present in snapshot.

---

### public.update_catalog_lastupdated()

- **Return type:** trigger
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** false

Sets `new.lastupdated = now()`. Used by `trg_update_catalog_lastupdated` trigger on `catalog_questions`.

---

### public.update_user_question(p_user_id uuid, p_question jsonb)

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true

Iterates the `sat_master_log_questions` jsonb array in `user_data`, shallow-merges the matching question (by `id`), writes back. Returns false if question not found.

---

### public.upsert_user_data(p_user_id uuid, p_data_type character varying, p_data jsonb)

- **Return type:** user_data
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true

```sql
INSERT INTO public.user_data (user_id, data_type, data)
VALUES (p_user_id, p_data_type, p_data)
ON CONFLICT (user_id, data_type)
DO UPDATE SET data = excluded.data, updated_at = now()
RETURNING * INTO result;
```

Upserts a `user_data` row. Returns the full row. Security definer.

---

### public.upsert_user_data(p_user_id uuid, p_data_type text, p_data jsonb)

- **Return type:** user_data
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** false

Non-security-definer overload. Same logic but `data` defaults to `'{}'::jsonb` if null.

---

### realtime.apply_rls(wal jsonb, max_record_bytes integer DEFAULT 1048576)

- **Return type:** SETOF realtime.wal_rls
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** false
- **Set-returning:** true

Core realtime RLS enforcement function. Processes WAL events, checks subscriptions, applies RLS per role, returns which subscription_ids can see each change. Purpose: filter realtime CDC events based on subscriber RLS.

---

### realtime.broadcast_changes(topic_name text, event_name text, operation text, table_name text, table_schema text, new record, old record, level text DEFAULT 'ROW')

- **Return type:** void
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** false

Builds a JSONB payload from old/new record and calls `realtime.send`. Only supports ROW level.

---

### realtime.build_prepared_statement_sql(prepared_statement_name text, entity regclass, columns realtime.wal_column[])

- **Return type:** text
- **Language:** sql
- **Volatility:** volatile
- **Security definer:** false

Builds SQL for a prepared statement that checks existence of a row by primary key columns.

---

### realtime.cast(val text, type_ regtype)

- **Return type:** jsonb
- **Language:** plpgsql
- **Volatility:** immutable
- **Security definer:** false

Casts a text value to a given regtype and returns as jsonb. Used in filter validation.

---

### realtime.check_equality_op(op realtime.equality_op, type_ regtype, val_1 text, val_2 text)

- **Return type:** boolean
- **Language:** plpgsql
- **Volatility:** immutable
- **Security definer:** false

Evaluates a comparison operation (`eq`, `neq`, `lt`, `lte`, `gt`, `gte`, `in`) between two typed values.

---

### realtime.is_visible_through_filters(columns realtime.wal_column[], filters realtime.user_defined_filter[])

- **Return type:** boolean
- **Language:** sql
- **Volatility:** immutable
- **Security definer:** false

Returns true if all subscription filters match the WAL column values.

---

### realtime.list_changes(publication name, slot_name name, max_changes integer, max_record_bytes integer)

- **Return type:** SETOF realtime.wal_rls
- **Language:** sql
- **Volatility:** volatile
- **Security definer:** false
- **Set-returning:** true

Reads from a logical replication slot, applies RLS, returns filtered changes for subscribed clients.

---

### realtime.send(payload jsonb, event text, topic text, private boolean DEFAULT true)

- **Return type:** void
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** false

Inserts a broadcast message into `realtime.messages`. Generates UUID if not present in payload.

---

### realtime.subscription_check_filters()

- **Return type:** trigger
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** false

Validates subscription filters reference valid columns the claimed role may access, and values are coercible to column types. Used by `tr_check_filters` trigger on `realtime.subscription`.

---

### storage functions (summary)

| Function | Description |
|---|---|
| `storage.can_insert_object` | Tests INSERT permission by attempting insert then rolling back |
| `storage.delete_leaf_prefixes` | Recursively deletes leaf prefixes from storage.prefixes (not in snapshot as table) |
| `storage.enforce_bucket_name_length` | Trigger: raises if bucket name > 100 chars |
| `storage.extension(name)` | Returns file extension from a path |
| `storage.filename(name)` | Returns last path segment |
| `storage.foldername(name)` | Returns path segments except last |
| `storage.get_common_prefix` | Returns common prefix up to delimiter |
| `storage.get_level(name)` | Returns depth level of a path |
| `storage.get_prefix(name)` | Returns parent prefix |
| `storage.get_prefixes(name)` | Returns all ancestor prefixes |
| `storage.get_size_by_bucket` | Returns size sum and bucket_id grouped |
| `storage.list_multipart_uploads_with_delimiter` | Lists multipart uploads with virtual folder support |
| `storage.list_objects_with_delimiter` | Hybrid skip-scan listing objects with virtual folder support |
| `storage.operation` | Returns current storage.operation setting |
| `storage.protect_delete` | Trigger: prevents direct DELETE unless `storage.allow_delete_query='true'` |
| `storage.search` | Main search function with name-sorted hybrid algorithm |
| `storage.search_by_timestamp` | Search sorted by timestamp columns |
| `storage.search_legacy_v1` | Legacy search using path_tokens |
| `storage.search_v2` | Routes to `list_objects_with_delimiter` or `search_by_timestamp` |
| `storage.update_updated_at_column` | Trigger: sets `updated_at = now()` |

---

### vault.create_secret(new_secret, new_name, new_description, new_key_id)

- **Return type:** uuid
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `''`

Inserts into `vault.secrets`, then encrypts the secret using `vault._crypto_aead_det_encrypt`. Returns new secret id.

---

### vault.update_secret(secret_id, new_secret, new_name, new_description, new_key_id)

- **Return type:** void
- **Language:** plpgsql
- **Volatility:** volatile
- **Security definer:** true
- **SET search_path:** `''`

Updates an existing secret in `vault.secrets`, re-encrypting if `new_secret` is provided.

---

## 8. Custom Types

### Schema: auth

| Type name | Kind | Labels |
|---|---|---|
| aal_level | enum | `aal1`, `aal2`, `aal3` |
| code_challenge_method | enum | `s256`, `plain` |
| factor_status | enum | `unverified`, `verified` |
| factor_type | enum | `totp`, `webauthn`, `phone` |
| oauth_authorization_status | enum | `pending`, `approved`, `denied`, `expired` |
| oauth_client_type | enum | `public`, `confidential` |
| oauth_registration_type | enum | `dynamic`, `manual` |
| oauth_response_type | enum | `code` |
| one_time_token_type | enum | `confirmation_token`, `reauthentication_token`, `recovery_token`, `email_change_token_new`, `email_change_token_current`, `phone_change_token` |
| audit_log_entries, custom_oauth_providers, flow_state, identities, instances, mfa_amr_claims, mfa_challenges, mfa_factors, oauth_authorizations, oauth_client_states, oauth_clients, oauth_consents, one_time_tokens, refresh_tokens, saml_providers, saml_relay_states, schema_migrations, sessions, sso_domains, sso_providers, users | composite | (table row types) |

### Schema: extensions

| Type name | Kind |
|---|---|
| pg_stat_statements | composite |
| pg_stat_statements_info | composite |

### Schema: public

| Type name | Kind |
|---|---|
| admins | composite |
| backup_history | composite |
| backups | composite |
| catalog_questions | composite |
| newsletter_subscribers | composite |
| user_data | composite |
| user_questions | composite |
| user_stats | composite |

### Schema: realtime

| Type name | Kind | Labels |
|---|---|---|
| action | enum | `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `ERROR` |
| equality_op | enum | `eq`, `neq`, `lt`, `lte`, `gt`, `gte`, `in` |
| messages, messages_2026_03_04 – messages_2026_03_10, schema_migrations, subscription, user_defined_filter, wal_column, wal_rls | composite | (table/record row types) |

### Schema: storage

| Type name | Kind | Labels |
|---|---|---|
| buckettype | enum | `STANDARD`, `ANALYTICS`, `VECTOR` |
| buckets, buckets_analytics, buckets_vectors, migrations, objects, s3_multipart_uploads, s3_multipart_uploads_parts, vector_indexes | composite | (table row types) |

### Schema: supabase_migrations

| Type name | Kind |
|---|---|
| schema_migrations | composite |
| seed_files | composite |

### Schema: vault

| Type name | Kind |
|---|---|
| decrypted_secrets | composite |
| secrets | composite |

---

## 9. Sequences

### auth.refresh_tokens_id_seq

| Field | Value |
|---|---|
| Data type | bigint |
| Start value | 1 |
| Minimum value | 1 |
| Maximum value | 9223372036854775807 |
| Increment | 1 |
| Cycle | NO |

Used by `auth.refresh_tokens.id` default.

---

### graphql.seq_schema_version

| Field | Value |
|---|---|
| Data type | integer |
| Start value | 1 |
| Minimum value | 1 |
| Maximum value | 2147483647 |
| Increment | 1 |
| Cycle | YES |

Used by `graphql.get_schema_version()` and `graphql.increment_schema_version()`.

---

## 10. Extensions

| Schema | Extension | Version |
|---|---|---|
| extensions | pg_stat_statements | 1.11 |
| extensions | pgcrypto | 1.3 |
| extensions | uuid-ossp | 1.1 |
| graphql | pg_graphql | 1.5.11 |
| pg_catalog | plpgsql | 1.0 |
| vault | supabase_vault | 0.3.1 |

---

## 11. Publications

### supabase_realtime

| Field | Value |
|---|---|
| Owner | postgres |
| INSERT | true |
| UPDATE | true |
| DELETE | true |
| TRUNCATE | true |
| All tables | false |

**Tables included:**

| Schema | Table |
|---|---|
| public | catalog_questions |

---

### supabase_realtime_messages_publication

| Field | Value |
|---|---|
| Owner | supabase_admin |
| INSERT | true |
| UPDATE | true |
| DELETE | true |
| TRUNCATE | true |
| All tables | false |

**Tables included:**

| Schema | Table |
|---|---|
| realtime | messages_2026_03_04 |
| realtime | messages_2026_03_05 |
| realtime | messages_2026_03_06 |
| realtime | messages_2026_03_07 |
| realtime | messages_2026_03_08 |
| realtime | messages_2026_03_09 |
| realtime | messages_2026_03_10 |

---

## 12. Supabase-Specific Notes

**Supabase-managed schemas** (do not modify directly):
- `auth` — Supabase Auth service. All tables here are owned and migrated by Supabase. Writing to `auth.users` directly is unsafe; use the Auth API or `SECURITY DEFINER` functions.
- `extensions` — Houses PostgreSQL extensions (`pgcrypto`, `uuid-ossp`, `pg_stat_statements`). Do not add objects here.
- `graphql` / `graphql_public` — pg_graphql extension. `graphql_public.graphql()` is the public-facing GraphQL RPC. `graphql.get_schema_version()` and `graphql.increment_schema_version()` are security definer.
- `pgbouncer` — Contains `get_auth()` (security definer) for PgBouncer password authentication. Do not modify.
- `realtime` — Supabase Realtime service. `realtime.messages` is a partitioned table with weekly date-based partitions. `realtime.subscription` holds active subscriber state.
- `storage` — Supabase Storage service. `storage.buckets` and `storage.objects` are metadata tables only — no file contents stored here. `protect_delete` triggers prevent direct deletion from `buckets` and `objects`; use the Storage API.
- `supabase_migrations` — Internal migration tracking. Do not write to this.
- `vault` — Supabase Vault. `vault.secrets.secret` column stores encrypted data. `vault.decrypted_secrets` view decrypts at query time. Only `service_role` and `postgres` can access this schema.

**Application-owned schema:**
- `public` — All application tables and functions live here. RLS is enabled on all tables.

---

## 13. Migration and Safety Notes

### Tables with RLS enabled

All `public` schema tables have RLS enabled:
`admins`, `backup_history`, `backups`, `catalog_questions`, `newsletter_subscribers`, `user_data`, `user_questions`, `user_stats`

Also enabled in Supabase-managed schemas: all `auth.*` tables, `realtime.messages` (partitioned parent), `storage.*` tables.

**Important:** RLS is not forced (`rls_forced = false`) on any table. Security-definer functions bypass RLS. Always audit security-definer functions before adding them.

### Functions marked SECURITY DEFINER

| Function | Notes |
|---|---|
| `pgbouncer.get_auth` | Reads `pg_authid`. Sets `search_path = ''`. |
| `graphql.get_schema_version` | Reads graphql sequence. |
| `graphql.increment_schema_version` | Increments graphql sequence. |
| `vault.create_secret` | Writes encrypted secrets. Sets `search_path = ''`. |
| `vault.update_secret` | Updates encrypted secrets. Sets `search_path = ''`. |
| `public.add_admin_by_email` | Reads `auth.users`, writes `public.admins`. |
| `public.remove_admin_by_email` | Reads `auth.users`, deletes from `public.admins`. |
| `public.append_user_questions` | Writes to `user_data`. |
| `public.update_user_question` | Writes to `user_data`. |
| `public.remove_user_question` | Writes to `user_data`. |
| `public.upsert_user_data` (varchar overload) | Writes to `user_data`. |
| `public.safe_upsert_user_data` (varchar overload) | Writes to `user_data`. |
| `public.rebuild_backups_all_users` | Truncates `backups`, reads all user data. |
| `public.rebuild_backups_all_users_batched` | Admin-gated. Truncates `backups`. |
| `public.rebuild_backups_simple` | Truncates `backups`, processes admin users + catalog. |
| `public.rebuild_backups_test_batch` | Admin-gated. |
| `public.restore_table_from_backup` | Uses dynamic SQL (`EXECUTE format(...)`). |
| `public.restore_from_backup_history` | Dispatches restores. |
| `public.restore_entire_backups_table` | Truncates `backups`, re-inserts from snapshot. |
| `public.run_table_backup` | Reads arbitrary table with `EXECUTE format(...)`. **Risk:** table name comes from input. |
| `public.run_hourly_backup_sequence` | Orchestrates backup pipeline. |
| `public.prune_backup_history` | Deletes from `backup_history`. |
| `public.snapshot_entire_backups_table_simple` | Reads `backups`, writes `backup_history`. |
| `public.sync_current_backup_from_history` | Upserts `table_backups` (not in snapshot). |
| `public.delete_backup_from_history` | Deletes from `backup_history`. |
| `storage.delete_leaf_prefixes` | Deletes storage prefixes. |

**Warning:** `public.run_table_backup` and `public.restore_table_from_backup` use `EXECUTE format('... %I ...', p_source_table)` with `%I` quoting (safe for SQL injection via identifier quoting), but caller-controlled table names should still be validated before use.

### Tables with triggers

| Schema.Table | Trigger | Function |
|---|---|---|
| public.backups | set_backups_updated_at | public.set_backups_updated_at() |
| public.catalog_questions | trg_update_catalog_lastupdated | public.update_catalog_lastupdated() |
| realtime.subscription | tr_check_filters | realtime.subscription_check_filters() |
| storage.buckets | enforce_bucket_name_length_trigger | storage.enforce_bucket_name_length() |
| storage.buckets | protect_buckets_delete | storage.protect_delete() |
| storage.objects | protect_objects_delete | storage.protect_delete() |
| storage.objects | update_objects_updated_at | storage.update_updated_at_column() |

### Tables with many constraints

`auth.custom_oauth_providers` — 20 constraints (many check constraints on URL format and length)
`auth.oauth_authorizations` — 13 constraints

### Schemas that should be treated as read-only by application migrations

`auth`, `extensions`, `graphql`, `graphql_public`, `pgbouncer`, `realtime`, `storage`, `supabase_migrations`, `vault`

Only write migrations targeting `public` schema.

### Additional safety notes

- `public.user_questions` has no foreign key on `user_id` (no constraint to `auth.users`) — data integrity relies solely on RLS.
- `public.backup_history.user_id` is nullable with no FK constraint.
- The `public.catalog_questions` table has open RLS policies (any authenticated user can INSERT/UPDATE/DELETE). This is intentional for admin population but is a broad grant.
- `public.user_data` has redundant/duplicate RLS policies (both `Users can access their own data` ALL policy and individual command policies). The ALL policy covers everything; the individual ones are additive but redundant.
- `public.run_table_backup` references `table_backups` which does **not appear in this snapshot**. Calls to this function will fail if `table_backups` does not exist.
- `public.sync_current_backup_from_history` also references `table_backups` — same issue.

---

## 14. Quick Lookup Appendix

### All tables

**auth:** audit_log_entries, custom_oauth_providers, flow_state, identities, instances, mfa_amr_claims, mfa_challenges, mfa_factors, oauth_authorizations, oauth_client_states, oauth_clients, oauth_consents, one_time_tokens, refresh_tokens, saml_providers, saml_relay_states, schema_migrations, sessions, sso_domains, sso_providers, users

**public:** admins, backup_history, backups, catalog_questions, newsletter_subscribers, user_data, user_questions, user_stats

**realtime:** messages, messages_2026_03_04, messages_2026_03_05, messages_2026_03_06, messages_2026_03_07, messages_2026_03_08, messages_2026_03_09, messages_2026_03_10, schema_migrations, subscription

**storage:** buckets, buckets_analytics, buckets_vectors, migrations, objects, s3_multipart_uploads, s3_multipart_uploads_parts, vector_indexes

**supabase_migrations:** schema_migrations, seed_files

**vault:** secrets

---

### All functions (public schema only — most relevant)

`_jsonb_row_count`, `_sha256_jsonb`, `add_admin_by_email`, `append_user_questions`, `delete_backup_from_history`, `delete_user_data`, `get_all_user_data`, `get_user_data`, `prune_backup_history`, `rebuild_backups_all_users`, `rebuild_backups_all_users_batched`, `rebuild_backups_simple`, `rebuild_backups_test_batch`, `remove_admin_by_email`, `remove_user_question`, `restore_entire_backups_table`, `restore_from_backup_history`, `restore_table_from_backup`, `run_hourly_backup_sequence`, `run_table_backup`, `safe_upsert_user_data` (×2), `set_backups_updated_at`, `set_table_backups_updated_at`, `snapshot_entire_backups_table_simple`, `sync_current_backup_from_history`, `update_catalog_lastupdated`, `update_user_question`, `upsert_user_data` (×2)

---

### All views

- `extensions.pg_stat_statements`
- `extensions.pg_stat_statements_info`
- `vault.decrypted_secrets`

---

### All RLS policies

**public.admins:** `admins self select`

**public.backup_history:** `backup history admin modify`, `backup history admin select`, `backup_history service_role all`

**public.backups:** `backups admin manage`, `backups insert own`, `backups select own`, `backups update own`

**public.catalog_questions:** `catalog select for all authenticated`, `catalog insert for authenticated`, `catalog update for authenticated`, `catalog delete for authenticated`

**public.user_data:** `Users can access their own data`, `Users can view own data`, `Users can insert own data`, `Users can update own data`, `Users can delete own data`, `select_own_data`, `insert_own_data`, `update_own_data`, `delete_own_data`

**public.user_questions:** `user_q_select`, `user_q_insert`, `user_q_update`, `user_q_delete`

**public.user_stats:** `Users can view own stats`, `Users can insert own stats`, `Users can update own stats`, `Users can delete own stats`

**public.newsletter_subscribers:** `Anyone can subscribe to newsletter`

---

### All triggers

| Table | Trigger | Timing | Event |
|---|---|---|---|
| public.backups | set_backups_updated_at | BEFORE UPDATE | EACH ROW |
| public.catalog_questions | trg_update_catalog_lastupdated | BEFORE UPDATE | EACH ROW |
| realtime.subscription | tr_check_filters | BEFORE INSERT OR UPDATE | EACH ROW |
| storage.buckets | enforce_bucket_name_length_trigger | BEFORE INSERT OR UPDATE OF name | EACH ROW |
| storage.buckets | protect_buckets_delete | BEFORE DELETE | EACH STATEMENT |
| storage.objects | protect_objects_delete | BEFORE DELETE | EACH STATEMENT |
| storage.objects | update_objects_updated_at | BEFORE UPDATE | EACH ROW |
