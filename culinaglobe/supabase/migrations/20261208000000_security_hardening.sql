-- ════════════════════════════════════════════════════════════════════════════
-- CulinaGlobe — security hardening (run AFTER the three earlier migrations)
--
-- The website's public key ("publishable") is in every visitor's browser by
-- design, so anyone can write a script that talks to the database API with
-- it. Row Level Security already limits what such a script can READ. This
-- file closes the remaining doors:
--
--   1. Functions: no database function in `public` can be called through
--      the API by signed-out visitors or ordinary users. Our functions are
--      triggers or server-only helpers; none is meant to be called from a
--      browser. (The server uses the secret key, which is unaffected.)
--   2. Future objects: anything created later is private until a migration
--      grants it on purpose — a forgotten grant fails closed, not open.
--   3. GraphQL: CulinaGlobe only uses the REST API. The GraphQL endpoint is
--      a second door to the same data, and lets a script list the schema.
--      It is switched off. (To undo: Database → Extensions → pg_graphql.)
--
-- Safe to run more than once.
-- ════════════════════════════════════════════════════════════════════════════

-- 1. Every existing function in `public`: not callable by the public API.
--    Functions that belong to an extension are left alone.
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as signature
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prokind = 'f'
       and not exists (
         select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e'
       )
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.signature);
  end loop;
end;
$$;

-- The server-only helper stays callable by the server (secret key).
grant execute on function public.record_activity(uuid, uuid, uuid, integer, text, text, text, text, text, jsonb)
  to service_role;
grant execute on function public.prune_activity() to service_role;

-- 2. Future functions, tables and sequences start private. (Postgres grants
--    EXECUTE to everyone by default; that default can only be removed
--    globally, hence the first line.) A later migration that wants the
--    public to use something must grant it explicitly, as ours do.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- Nobody but the owner may create objects in `public` (already the default
-- on new Postgres versions; stated so it stays true).
revoke create on schema public from public, anon, authenticated;

-- The staff reports stay unreachable from the API.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'admin') then
    execute 'revoke all on schema admin from public, anon, authenticated';
    execute 'revoke all on all tables in schema admin from public, anon, authenticated';
  end if;
end;
$$;

-- 3. GraphQL off (CulinaGlobe does not use it).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_graphql') then
    begin
      execute 'drop extension pg_graphql';
    exception when others then
      raise notice 'pg_graphql left in place (%). Turn it off in Database → Extensions.', sqlerrm;
    end;
  end if;
end;
$$;
