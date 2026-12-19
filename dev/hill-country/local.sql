-- Only in the isolated playtest database. No platform roles, balances, stakes or public RPCs.
CREATE SCHEMA IF NOT EXISTS hill;
REVOKE ALL ON SCHEMA hill FROM PUBLIC;
CREATE TABLE IF NOT EXISTS hill.accounts (
 id uuid PRIMARY KEY, credential text UNIQUE NOT NULL, created timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS hill.courses (
 id text NOT NULL, version int NOT NULL, package jsonb NOT NULL,
 actor text NOT NULL DEFAULT current_user, published timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(id,version)
);
CREATE TABLE IF NOT EXISTS hill.arcade (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES hill.accounts, revision bigint NOT NULL DEFAULT 0,
 state jsonb NOT NULL CHECK(state->>'mode'='arcade'), due bigint,
 CHECK(state->>'id'=id::text AND state->'users'=jsonb_build_array(owner_id))
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active ON hill.arcade(owner_id) WHERE state->>'phase'='play';
CREATE TABLE IF NOT EXISTS hill.matches (
 id uuid PRIMARY KEY, revision bigint NOT NULL DEFAULT 0, state jsonb NOT NULL, due bigint,
 CHECK(state->>'id'=id::text AND state->>'mode' IN ('async','live'))
);
CREATE TABLE IF NOT EXISTS hill.results (
 id uuid PRIMARY KEY, mode text NOT NULL, result jsonb NOT NULL, cards jsonb NOT NULL, course text NOT NULL,
 finished timestamptz DEFAULT now()
);
CREATE OR REPLACE FUNCTION hill.guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF old.state->'h' IS DISTINCT FROM new.state->'h' OR new.revision<>old.revision+1 THEN
   RAISE EXCEPTION 'frozen course or stale revision';
 END IF;
 IF old.state->>'phase'='complete' AND (
    (new.state - 'receipts' - 'cards') IS DISTINCT FROM (old.state - 'receipts' - 'cards')
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(old.state->'cards') WITH ORDINALITY t(v,n)
     WHERE (v-'offset'-'review') IS DISTINCT FROM ((new.state->'cards'->(n::int-1))-'offset'-'review'))) THEN
   RAISE EXCEPTION 'frozen scorecard';
 END IF;
 IF new.state->>'phase'='complete' AND old.state->>'phase'<>'complete' THEN
   INSERT INTO hill.results(id,mode,result,cards,course)
   VALUES(new.id,new.state->>'mode',new.state->'result',new.state->'cards',new.state#>>'{h,hash}');
 END IF;
 RETURN new;
END $$;
CREATE OR REPLACE TRIGGER guard BEFORE UPDATE ON hill.matches FOR EACH ROW EXECUTE FUNCTION hill.guard();
CREATE OR REPLACE TRIGGER guard BEFORE UPDATE ON hill.arcade FOR EACH ROW EXECUTE FUNCTION hill.guard();
