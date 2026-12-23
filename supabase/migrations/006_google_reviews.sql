-- Google Maps reviews synced into the feedbacks collection (id = 'g-' || review_id).
-- Only the sync job (database owner / service role) can call these; the app never can.

create or replace function public.upsert_google_review(p jsonb, p_org uuid, p_branch uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  fid text := 'g-' || (p->>'review_id');
  old jsonb;
  rating int := case p->>'star_rating' when 'FIVE' then 5 when 'FOUR' then 4 when 'THREE' then 3 when 'TWO' then 2 when 'ONE' then 1 else 0 end;
  g_reply text := p->'review_reply'->>'comment';
  fresh jsonb;
begin
  if rating = 0 then return; end if;
  select data into old from public.records where collection = 'feedbacks' and id = fid;

  fresh := jsonb_build_object(
    'id', fid, 'source', 'google', 'jobId', '', 'jobNumber', 'Google Maps', 'customerId', '',
    'customerName', coalesce(p->'reviewer'->>'display_name', 'Google user'),
    'reviewerPhoto', p->'reviewer'->>'profile_photo_url',
    'deviceModel', '', 'rating', rating, 'comment', coalesce(p->>'comment', ''),
    'date', p->>'create_time',
    'sentiment', case when rating >= 4 then 'positive' when rating = 3 then 'neutral' else 'negative' end,
    'routedToGoogle', false, 'googleReviewClicked', false,
    'googleReviewName', p->>'name', 'googleUpdateTime', p->>'update_time',
    -- Google returns no state for a reply that is already public: treat that as APPROVED
    'googleReplyState', case when p->'review_reply' is null or jsonb_typeof(p->'review_reply') = 'null' then null
                             else coalesce(p->'review_reply'->>'review_reply_state', 'APPROVED') end
  );

  if old is null then
    fresh := fresh || jsonb_build_object(
      'reply', g_reply, 'repliedAt', p->'review_reply'->>'update_time',
      'repliedBy', case when g_reply is not null then 'Google Maps' end,
      'resolved', (rating >= 4 or g_reply is not null), 'googlePending', false,
      -- AI may auto-reply only to reviews written after Google was connected
      'autoEligible', (p->>'create_time')::timestamptz > '2026-12-16T19:00:00Z'::timestamptz
    );
    insert into public.records (collection, id, data, org_id, branch_id) values ('feedbacks', fid, jsonb_strip_nulls(fresh), p_org, p_branch);
  elsif coalesce(old->>'googlePending', 'false') = 'true' then
    -- a reply typed in the app is waiting to be posted: keep it
    update public.records set data = old || jsonb_strip_nulls(fresh - 'googleReplyState'), updated_at = now()
    where collection = 'feedbacks' and id = fid;
  else
    update public.records set data = jsonb_strip_nulls(old || fresh || jsonb_build_object(
        'reply', coalesce(g_reply, old->>'reply'),
        'repliedAt', coalesce(p->'review_reply'->>'update_time', old->>'repliedAt'))), updated_at = now()
    where collection = 'feedbacks' and id = fid
      and (old->>'googleUpdateTime' is distinct from p->>'update_time'
           or old->>'googleReplyState' is distinct from fresh->>'googleReplyState'
           or old->>'reply' is distinct from coalesce(g_reply, old->>'reply'));
  end if;
end $$;
revoke all on function public.upsert_google_review(jsonb, uuid, uuid) from public, anon, authenticated;

-- After the sync job posts a reply to Google
create or replace function public.mark_google_reply_posted(p_id text, p_state text)
returns void language sql security definer set search_path = public as $$
  update public.records set data = data || jsonb_build_object('googlePending', false, 'googleReplyState', p_state, 'googlePostedAt', now()), updated_at = now()
  where collection = 'feedbacks' and id = p_id
$$;
revoke all on function public.mark_google_reply_posted(text, text) from public, anon, authenticated;
