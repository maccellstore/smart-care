-- Customer reviews from the public tracking link, with the shop's reply shown back to the customer.

create or replace function public.track_job(p_job_number text, p_phone_last4 text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'jobNumber', r.data->>'jobNumber',
    'deviceBrand', r.data->>'deviceBrand',
    'deviceModel', r.data->>'deviceModel',
    'status', r.data->>'status',
    'receivedDate', r.data->>'receivedDate',
    'dueDate', r.data->>'dueDate', 'category', r.data->>'category', 'customerName', split_part(r.data->>'customerName',' ',1),
    'estimatedCost', r.data->'estimatedCost',
    'statusHistory', r.data->'statusHistory',
    'shopName', coalesce(nullif(s.value->>'name',''), o.name),
    'shopPhone', coalesce(nullif(b.phone,''), nullif(s.value->>'phone','')),
    'branchName', b.name,
    'shopAddress', coalesce(nullif(b.address,''), nullif(s.value->>'address','')),
    'googleReviewUrl', nullif(s.value->>'googleReviewUrl',''),
    'feedback', (
      select jsonb_build_object('rating', f.data->'rating', 'comment', f.data->>'comment', 'date', f.data->>'date',
                                'reply', f.data->>'reply', 'repliedAt', f.data->>'repliedAt')
      from public.records f
      where f.collection = 'feedbacks' and f.id = 'fb-' || r.id
    )
  )
  from public.records r
  left join public.orgs o on o.id = r.org_id
  left join public.branches b on b.id = r.branch_id
  left join public.settings s on s.org_id = r.org_id and s.key = 'business'
  where r.collection = 'jobs'
    and lower(r.data->>'jobNumber') = lower(trim(p_job_number))
    and right(regexp_replace(coalesce(r.data->>'customerPhone',''), '\D', '', 'g'), 4) = p_phone_last4
  limit 1
$$;
grant execute on function public.track_job(text, text) to anon, authenticated;

-- A customer can review only their own job, only once it is ready or delivered,
-- and can change the review until the shop has replied.
create or replace function public.submit_feedback(p_job_number text, p_phone_last4 text, p_rating int, p_comment text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  j public.records;
  fid text;
  existing jsonb;
  biz jsonb;
  rating int := greatest(1, least(5, coalesce(p_rating, 0)));
  note text := left(trim(coalesce(p_comment, '')), 1000);
begin
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    return jsonb_build_object('ok', false, 'error', 'rating');
  end if;

  select * into j from public.records r
  where r.collection = 'jobs'
    and lower(r.data->>'jobNumber') = lower(trim(p_job_number))
    and right(regexp_replace(coalesce(r.data->>'customerPhone',''), '\D', '', 'g'), 4) = p_phone_last4
  limit 1;
  if j.id is null then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if coalesce(j.data->>'status','') not in ('ready', 'delivered') then
    return jsonb_build_object('ok', false, 'error', 'not_finished');
  end if;

  fid := 'fb-' || j.id;
  select data into existing from public.records where collection = 'feedbacks' and id = fid;
  if existing is not null and coalesce(existing->>'reply','') <> '' then
    return jsonb_build_object('ok', false, 'error', 'already_replied');
  end if;

  select value into biz from public.settings where org_id = j.org_id and key = 'business';

  insert into public.records (collection, id, data, org_id, branch_id)
  values ('feedbacks', fid, jsonb_build_object(
      'id', fid,
      'jobId', j.id,
      'jobNumber', j.data->>'jobNumber',
      'customerId', coalesce(j.data->>'customerId',''),
      'customerName', coalesce(j.data->>'customerName',''),
      'customerPhone', coalesce(j.data->>'customerPhone',''),
      'deviceModel', trim(coalesce(j.data->>'deviceBrand','') || ' ' || coalesce(j.data->>'deviceModel','')),
      'rating', rating,
      'comment', note,
      'date', to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD"T"HH24:MI:SS'),
      'sentiment', case when rating >= 4 then 'positive' when rating = 3 then 'neutral' else 'negative' end,
      'routedToGoogle', rating >= 4 and coalesce(biz->>'googleReviewUrl','') <> '',
      'googleReviewClicked', coalesce((existing->>'googleReviewClicked')::boolean, false),
      'resolved', false,
      'source', 'customer_link'
    ), j.org_id, j.branch_id)
  on conflict (collection, id) do update set data = excluded.data, updated_at = now();

  return jsonb_build_object('ok', true, 'googleReviewUrl',
    case when rating >= 4 then nullif(biz->>'googleReviewUrl','') else null end);
end $$;
grant execute on function public.submit_feedback(text, text, int, text) to anon, authenticated;

-- Customer tapped the Google review button on the tracking page.
create or replace function public.mark_google_review_click(p_job_number text, p_phone_last4 text)
returns void language sql volatile security definer set search_path = public as $$
  update public.records f set data = f.data || '{"googleReviewClicked": true}'::jsonb, updated_at = now()
  from public.records j
  where j.collection = 'jobs'
    and lower(j.data->>'jobNumber') = lower(trim(p_job_number))
    and right(regexp_replace(coalesce(j.data->>'customerPhone',''), '\D', '', 'g'), 4) = p_phone_last4
    and f.collection = 'feedbacks' and f.id = 'fb-' || j.id
$$;
grant execute on function public.mark_google_review_click(text, text) to anon, authenticated;
