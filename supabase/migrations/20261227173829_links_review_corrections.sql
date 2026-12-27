-- Review events and command receipts are permanent. Keep the full original
-- attempt for an audited, one-stroke adjustment on an unsettled Links card.
create table if not exists private.links_review_corrections (
  event_id uuid primary key references private.delayed_review_events(id),
  child_id uuid not null references private.delayed_children(id),
  actor uuid not null,
  hole integer not null check (hole between 1 and 18),
  before_attempt jsonb not null,
  after_score bigint not null check (after_score between 1 and 7),
  old_total bigint not null,
  child_revision bigint not null,
  reason text not null check (length(reason)>0),
  corrected_at timestamptz not null default clock_timestamp(),
  executor_role name not null default session_user,
  transaction_id bigint not null default txid_current(),
  unique(child_id, actor, hole),
  check (before_attempt->>'actor'=actor::text and (before_attempt->>'round')::int=hole
    and (before_attempt->>'score')::bigint=after_score+1)
);
alter table private.links_review_corrections enable row level security;
revoke all on private.links_review_corrections from public,anon,authenticated,service_role;
create or replace trigger links_review_corrections_immutable before update or delete
  on private.links_review_corrections for each row execute function private.delayed_immutable();

-- Retain existing timeout restoration, undo and viewer eligibility semantics.
-- Preserve the original event identity, acknowledgment and completed_at.
do $migration$
declare original text:=pg_get_viewdef('private.delayed_current_review_events'::regclass,true);
begin
  if position('links_review_corrections' in original)>0 then return; end if;
  execute format($view$
    create or replace view private.delayed_current_review_events as
    select e.id,e.child_id,e.match_id,e.event_key,e.kind,e.actor,e.round,
      coalesce(f.after_score,e.score) as score,e.completed_at,e.receipt
    from (%s) e
    left join private.links_review_corrections f on f.event_id=e.id and f.child_id=e.child_id
      and f.actor=e.actor and f.hole=e.round and e.kind='attempt' and e.receipt->>'game'='hill-country'
  $view$,rtrim(original,E'; \r\n\t'));
end $migration$;
