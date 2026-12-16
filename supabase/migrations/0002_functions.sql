-- =====================================================================
-- minchii! coffe — 0002 functions, triggers & RPC
-- Semua perhitungan harga, promo, pesanan, dan antrean dilakukan DI SINI
-- (server-side, dalam transaksi database). Frontend tidak dipercaya.
-- =====================================================================

-- ---------- Helper umum ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['brands','products','store_settings','orders','payments','queues'] loop
    execute format('drop trigger if exists trg_touch on public.%I', t);
    execute format('create trigger trg_touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

create or replace function public.role_rank(r public.admin_role) returns int
language sql immutable as $$
  select case r when 'staff' then 1 when 'admin' then 2 when 'owner' then 3 end
$$;

-- Apakah user yang login adalah admin aktif dengan role minimal p_min?
create or replace function public.is_admin(p_min public.admin_role default 'staff') returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admins a
    where a.user_id = auth.uid() and a.is_active
      and public.role_rank(a.role) >= public.role_rank(p_min)
  )
$$;

create or replace function public.my_admin_profile() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('user_id', a.user_id, 'display_name', a.display_name, 'role', a.role)
  from public.admins a where a.user_id = auth.uid() and a.is_active
$$;

create or replace function public.require_admin(p_min public.admin_role default 'staff') returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin(p_min) then
    raise exception 'Akses ditolak' using errcode = '42501';
  end if;
end $$;

-- Normalisasi nomor WhatsApp → 62xxxxxxxxxx. NULL jika tidak valid.
create or replace function public.normalize_wa(p text) returns text
language plpgsql immutable as $$
declare d text;
begin
  d := regexp_replace(coalesce(p,''), '[^0-9]', '', 'g');
  if d like '0%' then d := '62' || substr(d, 2);
  elsif d like '8%' then d := '62' || d;
  end if;
  if d !~ '^628[0-9]{7,12}$' then return null; end if;
  return d;
end $$;

create or replace function public.local_now() returns timestamp
language sql stable as $$
  select now() at time zone coalesce((select timezone from public.store_settings where id = 1), 'Asia/Jakarta')
$$;

create or replace function public.local_today() returns date
language sql stable as $$ select public.local_now()::date $$;

-- ---------- Status toko ----------
-- operating_hours: {"1":{"open":"09:00","close":"21:00","closed":false}, ... "7":{...}} (1=Senin)
create or replace function public.store_status() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  s public.store_settings;
  lt timestamp := public.local_now();
  d jsonb; o time; c time; open_now boolean; reason text := null;
begin
  select * into s from public.store_settings where id = 1;
  if not found then return jsonb_build_object('is_open', false, 'reason', 'Toko belum dikonfigurasi'); end if;
  d := s.operating_hours -> extract(isodow from lt)::int::text;
  if not s.is_open then
    open_now := false; reason := 'manual';
  elsif not s.use_hours then
    open_now := true;
  elsif d is null or coalesce((d->>'closed')::boolean, false) then
    open_now := false; reason := 'libur';
  else
    o := (d->>'open')::time; c := (d->>'close')::time;
    open_now := lt::time >= o and lt::time < c;
    if not open_now then reason := 'di_luar_jam'; end if;
  end if;
  return jsonb_build_object(
    'is_open', open_now,
    'reason', reason,
    'today', d,
    'local_time', to_char(lt, 'HH24:MI'),
    'message', case when open_now then null else s.closed_message end
  );
end $$;

-- ---------- Antrean: ringkasan publik (tanpa data pribadi) ----------
create or replace function public.queue_overview() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.sort_order), '[]'::jsonb) from (
    select b.id as brand_id, b.slug, b.name, b.queue_prefix, b.sort_order,
           b.is_available, b.queue_paused,
           coalesce(q.active, 0) as active_count,
           coalesce(q.waiting, 0) as waiting_count,
           q.now_serving,
           b.base_wait_minutes + coalesce(q.active, 0) * b.avg_minutes_per_order as estimate_minutes
    from public.brands b
    left join lateral (
      select count(*) filter (where status in ('waiting','called','processing')) as active,
             count(*) filter (where status = 'waiting') as waiting,
             (select qq.queue_code from public.queues qq
               where qq.brand_id = b.id and qq.queue_date = public.local_today()
                 and qq.status in ('called','processing','ready','done')
               order by coalesce(qq.called_at, qq.updated_at) desc limit 1) as now_serving
      from public.queues q2
      where q2.brand_id = b.id and q2.queue_date = public.local_today()
    ) q on true
    where b.is_active
  ) x
$$;

-- ---------- Katalog (dibaca publik, menghormati RLS) ----------
create or replace function public.get_brand_catalog(p_slug text) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'brand', to_jsonb(b) - 'price_cap_enabled',
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.sort_order, c.name)
                            from public.product_categories c where c.brand_id = b.id), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(jsonb_build_object(
                    'id', p.id, 'name', p.name, 'description', p.description, 'image_url', p.image_url,
                    'price', p.price, 'category_id', p.category_id, 'is_popular', p.is_popular,
                    'is_sample', p.is_sample, 'art_color', p.art_color) order by p.sort_order, p.name)
                  from public.products p where p.brand_id = b.id and p.is_active), '[]'::jsonb)
  )
  from public.brands b where b.slug = p_slug and b.is_active
$$;

create or replace function public.get_product_detail(p_product_id uuid) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'product', jsonb_build_object('id', p.id, 'name', p.name, 'description', p.description,
                 'image_url', p.image_url, 'price', p.price, 'is_sample', p.is_sample,
                 'art_color', p.art_color, 'brand_id', p.brand_id, 'category_id', p.category_id),
    'brand', jsonb_build_object('id', b.id, 'slug', b.slug, 'name', b.name, 'color', b.color,
                 'logo_url', b.logo_url, 'is_available', b.is_available, 'queue_paused', b.queue_paused),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', g.id, 'name', g.name, 'selection', g.selection,
               'is_required', g.is_required, 'max_select', g.max_select,
               'options', opts.options) order by g.sort_order, g.name)
      from public.variant_groups g
      cross join lateral (
        select jsonb_agg(jsonb_build_object('id', v.id, 'label', v.label, 'price_delta', v.price_delta,
                         'is_default', v.is_default) order by v.sort_order, v.label) as options
        from public.product_variants v
        where v.group_id = g.id and v.is_active and (v.product_id is null or v.product_id = p.id)
      ) opts
      where g.brand_id = p.brand_id and g.is_active
        and not (g.id = any(p.excluded_group_ids))
        and opts.options is not null
    ), '[]'::jsonb)
  )
  from public.products p join public.brands b on b.id = p.brand_id
  where p.id = p_product_id and p.is_active and b.is_active
$$;

create or replace function public.popular_products(p_limit int default 8) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select p.id, p.name, p.price, p.image_url, p.is_sample, p.art_color,
           b.slug as brand_slug, b.name as brand_name, b.color as brand_color,
           coalesce(s.sold, 0) as sold
    from public.products p
    join public.brands b on b.id = p.brand_id and b.is_active
    left join (
      select oi.product_id, sum(oi.quantity) as sold
      from public.order_items oi join public.orders o on o.id = oi.order_id
      where o.status not in ('menunggu_pembayaran','menunggu_verifikasi','dibatalkan')
        and o.created_at > now() - interval '30 days'
      group by oi.product_id
    ) s on s.product_id = p.id
    where p.is_active and (coalesce(s.sold,0) > 0 or p.is_popular)
    order by coalesce(s.sold,0) desc, p.is_popular desc, p.sort_order
    limit least(greatest(p_limit,1), 24)
  ) x
$$;

-- ---------- Penetapan harga item (internal) ----------
-- p_items: [{ "product_id": uuid, "quantity": int, "option_ids": [uuid], "notes": text }]
create or replace function public._price_items(p_items jsonb)
returns table(idx int, product_id uuid, brand_id uuid, brand_name text, product_name text,
              base_price int, unit_price int, quantity int, line_total int,
              options jsonb, options_text text, notes text, error text)
language plpgsql stable security definer set search_path = public as $$
declare
  it jsonb; i int := 0;
  p public.products; b public.brands;
  opt_ids uuid[]; bad int; g record; cnt int; opts jsonb; delta int;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Format keranjang tidak valid';
  end if;
  if jsonb_array_length(p_items) = 0 then raise exception 'Keranjang masih kosong'; end if;
  if jsonb_array_length(p_items) > 30 then raise exception 'Maksimal 30 item per pesanan'; end if;

  for it in select value from jsonb_array_elements(p_items) loop
    i := i + 1;
    idx := i; product_id := null; brand_id := null; brand_name := null; product_name := null;
    base_price := 0; unit_price := 0; quantity := 0; line_total := 0;
    options := '[]'::jsonb; options_text := ''; notes := null; error := null;

    if coalesce(it->>'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      error := 'Produk tidak dikenal'; return next; continue;
    end if;
    if coalesce(it->>'quantity','') !~ '^[0-9]{1,3}$' then
      error := 'Jumlah tidak valid'; return next; continue;
    end if;
    quantity := (it->>'quantity')::int;
    notes := nullif(left(btrim(coalesce(it->>'notes','')), 140), '');

    select * into p from public.products where id = (it->>'product_id')::uuid;
    if not found then error := 'Produk sudah tidak tersedia'; return next; continue; end if;
    select * into b from public.brands where id = p.brand_id;
    product_id := p.id; brand_id := b.id; brand_name := b.name; product_name := p.name;
    base_price := p.price;

    if quantity < 1 or quantity > 20 then error := 'Jumlah per item 1–20'; return next; continue; end if;
    if not p.is_active or not b.is_active then error := p.name || ' sedang tidak tersedia'; return next; continue; end if;
    if not b.is_available then error := b.name || ' sedang tidak menerima pesanan'; return next; continue; end if;
    if b.queue_paused then error := 'Antrean ' || b.name || ' sedang dijeda sementara'; return next; continue; end if;

    -- pilihan varian
    begin
      select coalesce(array_agg(distinct x::uuid), '{}') into opt_ids
      from jsonb_array_elements_text(coalesce(it->'option_ids','[]'::jsonb)) x;
    exception when others then
      error := 'Pilihan varian tidak valid'; return next; continue;
    end;

    select count(*) into bad from unnest(opt_ids) as u(xid)
    where not exists (
      select 1 from public.product_variants v join public.variant_groups vg on vg.id = v.group_id
      where v.id = u.xid and v.is_active and vg.is_active and vg.brand_id = p.brand_id
        and (v.product_id is null or v.product_id = p.id)
        and not (vg.id = any(p.excluded_group_ids))
    );
    if bad > 0 then error := 'Pilihan varian untuk ' || p.name || ' sudah berubah, pilih ulang ya'; return next; continue; end if;

    for g in
      select vg.* from public.variant_groups vg
      where vg.brand_id = p.brand_id and vg.is_active and not (vg.id = any(p.excluded_group_ids))
        and exists (select 1 from public.product_variants v where v.group_id = vg.id and v.is_active
                    and (v.product_id is null or v.product_id = p.id))
      order by vg.sort_order, vg.name
    loop
      select count(*) into cnt from public.product_variants v where v.group_id = g.id and v.id = any(opt_ids);
      if g.is_required and cnt = 0 then error := 'Pilih ' || g.name || ' untuk ' || p.name; exit; end if;
      if g.selection = 'single' and cnt > 1 then error := 'Pilih satu ' || g.name || ' saja'; exit; end if;
      if g.selection = 'multi' and g.max_select is not null and cnt > g.max_select then
        error := 'Maksimal ' || g.max_select || ' ' || g.name; exit;
      end if;
    end loop;
    if error is not null then return next; continue; end if;

    select coalesce(jsonb_agg(jsonb_build_object('option_id', v.id, 'group', vg.name, 'label', v.label,
                     'price_delta', v.price_delta) order by vg.sort_order, v.sort_order), '[]'::jsonb),
           coalesce(sum(v.price_delta), 0),
           coalesce(string_agg(vg.name || ': ' || v.label, ', ' order by vg.sort_order, v.sort_order), '')
      into opts, delta, options_text
    from public.product_variants v join public.variant_groups vg on vg.id = v.group_id
    where v.id = any(opt_ids);

    options := opts;
    unit_price := greatest(p.price + delta, 0);
    line_total := unit_price * quantity;
    return next;
  end loop;
end $$;

-- ---------- Evaluasi promo (internal) ----------
-- p_brand_totals: {"<brand_id>": subtotal, ...}
create or replace function public._eval_promo(p_code text, p_brand_totals jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  pr public.promotions; eligible int; disc int; best jsonb := null; v_code text := upper(btrim(coalesce(p_code,'')));
  total_all int;
begin
  select coalesce(sum(value::int),0) into total_all from jsonb_each_text(p_brand_totals);

  if v_code <> '' then
    select * into pr from public.promotions where promotions.code = v_code;
    if not found or not pr.is_active
       or (pr.starts_at is not null and now() < pr.starts_at)
       or (pr.ends_at is not null and now() > pr.ends_at)
       or (pr.usage_limit is not null and pr.used_count >= pr.usage_limit) then
      return jsonb_build_object('error', 'Kode promo tidak valid atau sudah berakhir');
    end if;
  end if;

  for pr in
    select * from public.promotions x
    where x.is_active
      and ((v_code <> '' and x.code = v_code) or (v_code = '' and x.code is null))
      and (x.starts_at is null or now() >= x.starts_at)
      and (x.ends_at is null or now() <= x.ends_at)
      and (x.usage_limit is null or x.used_count < x.usage_limit)
  loop
    select coalesce(sum(value::int),0) into eligible from jsonb_each_text(p_brand_totals)
      where pr.brand_ids is null or key::uuid = any(pr.brand_ids);
    if eligible <= 0 then
      if v_code <> '' then return jsonb_build_object('error', 'Promo ini tidak berlaku untuk brand di keranjangmu'); end if;
      continue;
    end if;
    if eligible < pr.min_purchase then
      if v_code <> '' then
        return jsonb_build_object('error', 'Minimal belanja Rp' || replace(to_char(pr.min_purchase, 'FM999,999,999'), ',', '.') || ' untuk promo ini');
      end if;
      continue;
    end if;
    if pr.discount_type = 'percent' then disc := floor(eligible * pr.discount_value / 100.0)::int;
    else disc := pr.discount_value; end if;
    if pr.max_discount is not null then disc := least(disc, pr.max_discount); end if;
    disc := least(disc, eligible);
    if best is null or disc > (best->>'discount')::int then
      best := jsonb_build_object('promo_id', pr.id, 'code', pr.code, 'title', pr.title, 'discount', disc);
    end if;
  end loop;
  return coalesce(best, '{}'::jsonb);
end $$;

-- ---------- Quote (dipakai keranjang untuk preview harga akurat) ----------
create or replace function public.quote_order(p_items jsonb, p_promo_code text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  lines jsonb; brand_totals jsonb; subtotal int; cups int; fee int; promo jsonb; disc int := 0; fee_per int;
begin
  with l as (select * from public._price_items(p_items))
  select coalesce(jsonb_agg(to_jsonb(l) order by l.idx), '[]'::jsonb),
         coalesce(sum(l.line_total) filter (where l.error is null), 0),
         coalesce(sum(l.quantity) filter (where l.error is null), 0)
    into lines, subtotal, cups
  from l;

  select coalesce(jsonb_object_agg(bid, tot), '{}'::jsonb) into brand_totals from (
    select (e->>'brand_id') as bid, sum((e->>'line_total')::int) as tot
    from jsonb_array_elements(lines) e
    where e->>'error' is null and e->>'brand_id' is not null
    group by 1
  ) t;

  select coalesce(service_fee_per_cup, 0) into fee_per from public.store_settings where id = 1;
  fee := coalesce(fee_per, 0) * cups;
  promo := public._eval_promo(p_promo_code, brand_totals);
  disc := coalesce((promo->>'discount')::int, 0);

  return jsonb_build_object(
    'lines', lines,
    'subtotal', subtotal,
    'service_fee', fee,
    'discount', disc,
    'total', greatest(subtotal + fee - disc, 0),
    'promo', case when promo ? 'promo_id' then promo else null end,
    'promo_error', promo->>'error',
    'has_errors', exists (select 1 from jsonb_array_elements(lines) e where e->>'error' is not null)
  );
end $$;

-- ---------- Kode order unik ----------
create or replace function public._new_order_code() returns text
language plpgsql volatile as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea := uuid_send(gen_random_uuid()); s text := ''; k int;
begin
  foreach k in array array[0,1,2,3,4] loop
    s := s || substr(alphabet, (get_byte(b, k) % 31) + 1, 1);
  end loop;
  return 'MC' || to_char(public.local_now(), 'YYMMDD') || '-' || s;
end $$;

-- ---------- Checkout ----------
create or replace function public.create_order(
  p_name text,
  p_whatsapp text,
  p_items jsonb,
  p_pickup_location_id uuid,
  p_pickup_method text,
  p_pickup_type text,
  p_pickup_time timestamptz default null,
  p_notes text default null,
  p_promo_code text default null
) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  s public.store_settings; st jsonb; q jsonb; wa text; nm text; loc public.pickup_locations;
  uid uuid; v_oid uuid; code text; pending int; tries int := 0; line text; pr jsonb;
begin
  select * into s from public.store_settings where id = 1;
  st := public.store_status();
  if not (st->>'is_open')::boolean then
    raise exception '%', coalesce(st->>'message', 'Toko sedang tutup');
  end if;

  nm := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g'));
  if char_length(nm) < 2 or char_length(nm) > 60 then raise exception 'Nama wajib diisi (2–60 karakter)'; end if;
  wa := public.normalize_wa(p_whatsapp);
  if wa is null then raise exception 'Nomor WhatsApp tidak valid. Contoh: 0812xxxxxxx'; end if;

  select * into loc from public.pickup_locations where id = p_pickup_location_id and is_active;
  if not found then raise exception 'Pilih lokasi pickup yang tersedia'; end if;
  if p_pickup_method is null or not (p_pickup_method = any(s.pickup_methods)) then
    raise exception 'Metode pickup tidak valid';
  end if;
  if p_pickup_type not in ('now','scheduled') then raise exception 'Jenis pickup tidak valid'; end if;
  if p_pickup_type = 'scheduled' then
    if p_pickup_time is null then raise exception 'Pilih jam pengambilan'; end if;
    if p_pickup_time < now() + interval '15 minutes' then raise exception 'Jadwal pickup minimal 15 menit dari sekarang'; end if;
    if p_pickup_time > now() + interval '3 days' then raise exception 'Jadwal pickup maksimal 3 hari ke depan'; end if;
  end if;

  select count(*) into pending from public.orders
  where customer_whatsapp = wa and status in ('menunggu_pembayaran','menunggu_verifikasi')
    and created_at > now() - interval '6 hours';
  if pending >= s.max_pending_per_phone then
    raise exception 'Masih ada % pesanan yang menunggu pembayaran untuk nomor ini. Selesaikan dulu ya ♡', pending;
  end if;

  q := public.quote_order(p_items, p_promo_code);
  if (q->>'has_errors')::boolean then
    select e->>'error' into line from jsonb_array_elements(q->'lines') e where e->>'error' is not null limit 1;
    raise exception '%', line;
  end if;
  if nullif(btrim(coalesce(p_promo_code,'')),'') is not null and q->>'promo_error' is not null then
    raise exception '%', q->>'promo_error';
  end if;
  pr := q->'promo';

  insert into public.users(name, whatsapp, order_count, last_order_at)
  values (nm, wa, 1, now())
  on conflict (whatsapp) do update set name = excluded.name, order_count = public.users.order_count + 1, last_order_at = now()
  returning id into uid;

  loop
    tries := tries + 1;
    code := public._new_order_code();
    begin
      insert into public.orders(order_code, user_id, customer_name, customer_whatsapp, pickup_location_id,
        pickup_location_snapshot, pickup_method, pickup_type, pickup_time, notes,
        subtotal, service_fee, discount, total, promo_id, promo_code)
      values (code, uid, nm, wa, loc.id,
        jsonb_build_object('name', loc.name, 'address', loc.address, 'maps_url', loc.maps_url),
        p_pickup_method, p_pickup_type, case when p_pickup_type = 'scheduled' then p_pickup_time end,
        nullif(left(btrim(coalesce(p_notes,'')), 300), ''),
        (q->>'subtotal')::int, (q->>'service_fee')::int, (q->>'discount')::int, (q->>'total')::int,
        nullif(pr->>'promo_id','')::uuid, pr->>'code')
      returning id into v_oid;
      exit;
    exception when unique_violation then
      if tries >= 8 then raise exception 'Gagal membuat nomor order, coba lagi'; end if;
    end;
  end loop;

  insert into public.order_items(order_id, product_id, brand_id, product_name, base_price, unit_price,
    quantity, line_total, options, options_text, notes)
  select v_oid, (e->>'product_id')::uuid, (e->>'brand_id')::uuid, e->>'product_name', (e->>'base_price')::int,
         (e->>'unit_price')::int, (e->>'quantity')::int, (e->>'line_total')::int, e->'options',
         e->>'options_text', e->>'notes'
  from jsonb_array_elements(q->'lines') e;

  insert into public.payments(order_id, amount) values (v_oid, (q->>'total')::int);
  insert into public.order_events(order_id, event, to_status, note)
  values (v_oid, 'order_created', 'menunggu_pembayaran', 'Pesanan dibuat');

  return jsonb_build_object('order_code', code, 'total', (q->>'total')::int, 'status', 'menunggu_pembayaran');
end $$;

-- ---------- Tracking publik (wajib nomor order + 4 digit terakhir WA) ----------
create or replace function public._order_payload(p_order_id uuid, p_admin boolean default false) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', case when p_admin then o.id end,
    'order_code', o.order_code,
    'customer_name', o.customer_name,
    'customer_whatsapp', case when p_admin then o.customer_whatsapp
                              else '••••' || right(o.customer_whatsapp, 4) end,
    'status', o.status,
    'payment_status', pay.status,
    'payment_method', pay.method,
    'customer_marked_paid_at', pay.customer_marked_paid_at,
    'verified_at', pay.verified_at,
    'rejected_reason', pay.rejected_reason,
    'proof_path', case when p_admin then pay.proof_path end,
    'created_at', o.created_at, 'paid_at', o.paid_at, 'completed_at', o.completed_at,
    'pickup_type', o.pickup_type, 'pickup_time', o.pickup_time, 'pickup_method', o.pickup_method,
    'pickup_location', o.pickup_location_snapshot,
    'notes', o.notes,
    'subtotal', o.subtotal, 'service_fee', o.service_fee, 'discount', o.discount, 'total', o.total,
    'promo_code', o.promo_code, 'cancel_reason', o.cancel_reason,
    'items', coalesce((select jsonb_agg(jsonb_build_object(
                 'brand_id', oi.brand_id, 'brand_name', b.name, 'brand_color', b.color,
                 'product_name', oi.product_name, 'quantity', oi.quantity, 'unit_price', oi.unit_price,
                 'line_total', oi.line_total, 'options_text', oi.options_text, 'notes', oi.notes)
                 order by b.sort_order, oi.created_at)
               from public.order_items oi join public.brands b on b.id = oi.brand_id
               where oi.order_id = o.id), '[]'::jsonb),
    'queues', coalesce((select jsonb_agg(jsonb_build_object(
                 'id', qq.id, 'brand_id', qq.brand_id, 'brand_name', b.name, 'brand_color', b.color,
                 'queue_code', qq.queue_code, 'status', qq.status,
                 'ahead', (select count(*) from public.queues a
                           where a.brand_id = qq.brand_id and a.queue_date = qq.queue_date
                             and a.seq < qq.seq and a.status in ('waiting','called','processing')),
                 'estimate_minutes', case when qq.status in ('ready','done','cancelled') then 0 else
                     b.base_wait_minutes + b.avg_minutes_per_order *
                     (select count(*) from public.queues a
                      where a.brand_id = qq.brand_id and a.queue_date = qq.queue_date
                        and a.seq < qq.seq and a.status in ('waiting','called','processing')) end)
                 order by b.sort_order)
               from public.queues qq join public.brands b on b.id = qq.brand_id
               where qq.order_id = o.id), '[]'::jsonb),
    'timeline', coalesce((select jsonb_agg(jsonb_build_object('status', e.to_status, 'at', e.created_at,
                    'note', case when p_admin or e.event in ('order_cancelled','payment_rejected') then e.note end,
                    'event', e.event) order by e.created_at)
               from public.order_events e where e.order_id = o.id), '[]'::jsonb)
  )
  from public.orders o left join public.payments pay on pay.order_id = o.id
  where o.id = p_order_id
$$;

create or replace function public.get_order_public(p_code text, p_wa_last4 text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_oid uuid;
begin
  if coalesce(p_wa_last4,'') !~ '^[0-9]{4}$' then return null; end if;
  select id into v_oid from public.orders
  where order_code = upper(btrim(coalesce(p_code,''))) and right(customer_whatsapp, 4) = p_wa_last4;
  if v_oid is null then return null; end if;
  return public._order_payload(v_oid, false);
end $$;

-- Pelanggan menandai sudah bayar (lalu kirim bukti via WhatsApp)
create or replace function public.customer_mark_paid(p_code text, p_wa_last4 text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders
  where order_code = upper(btrim(coalesce(p_code,''))) and right(customer_whatsapp, 4) = coalesce(p_wa_last4,'')
  for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.status = 'menunggu_pembayaran' then
    perform set_config('minchii.event_note', 'Pelanggan menandai sudah membayar', true);
    update public.orders set status = 'menunggu_verifikasi' where id = o.id;
    update public.payments set status = 'waiting_verification', customer_marked_paid_at = now(), rejected_reason = null
    where order_id = o.id;
  end if;
  return public._order_payload(o.id, false);
end $$;

-- ---------- Trigger: log setiap perubahan status pesanan ----------
create or replace function public.log_order_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    insert into public.order_events(order_id, event, from_status, to_status, note, actor)
    values (new.id,
            case new.status when 'dibatalkan' then 'order_cancelled' else 'status_changed' end,
            old.status, new.status, nullif(current_setting('minchii.event_note', true), ''), auth.uid());
    perform set_config('minchii.event_note', '', true);
  end if;
  return new;
end $$;
drop trigger if exists trg_log_order_status on public.orders;
create trigger trg_log_order_status after update of status on public.orders
for each row execute function public.log_order_status();

-- ---------- Trigger: riwayat & batas harga ----------
create or replace function public.guard_product_price() returns trigger
language plpgsql security definer set search_path = public as $$
declare cap boolean;
begin
  if tg_op = 'UPDATE' and new.reference_price is distinct from old.reference_price
     and auth.uid() is not null and not public.is_admin('owner') then
    raise exception 'Hanya owner yang boleh mengubah harga referensi';
  end if;
  select price_cap_enabled into cap from public.brands where id = new.brand_id;
  if coalesce(cap, false) and new.reference_price is not null and new.price > new.reference_price then
    raise exception 'Harga % (Rp%) tidak boleh melebihi harga referensi Rp%', new.name, new.price, new.reference_price;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_price on public.products;
create trigger trg_guard_price before insert or update of price, reference_price, brand_id on public.products
for each row execute function public.guard_product_price();

create or replace function public.log_price_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.price is distinct from old.price or new.reference_price is distinct from old.reference_price then
    insert into public.price_history(product_id, old_price, new_price, old_reference, new_reference, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.price end, new.price,
            case when tg_op = 'UPDATE' then old.reference_price end, new.reference_price, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists trg_log_price on public.products;
create trigger trg_log_price after insert or update of price, reference_price on public.products
for each row execute function public.log_price_change();

-- =====================================================================
-- RPC ADMIN (semua memeriksa is_admin di dalam fungsi)
-- =====================================================================

-- Sinkron status pesanan ← status antrean
create or replace function public._sync_order_from_queues(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare total int; done int; ready int; busy int; o public.orders;
begin
  select * into o from public.orders where id = p_order_id;
  if o.status in ('dibatalkan','selesai','menunggu_pembayaran','menunggu_verifikasi') then return; end if;
  select count(*) filter (where status <> 'cancelled'),
         count(*) filter (where status = 'done'),
         count(*) filter (where status in ('ready','done')),
         count(*) filter (where status in ('called','processing','ready','done'))
    into total, done, ready, busy
  from public.queues where order_id = p_order_id;
  if total = 0 then return; end if;
  if done = total then
    update public.orders set status = 'selesai', completed_at = now() where id = p_order_id;
  elsif ready = total and o.status <> 'siap_diambil' then
    update public.orders set status = 'siap_diambil' where id = p_order_id;
  elsif busy > 0 and o.status in ('pembayaran_dikonfirmasi','pesanan_diterima') then
    update public.orders set status = 'sedang_diproses' where id = p_order_id;
  end if;
end $$;

-- Konfirmasi pembayaran → buat nomor antrean per brand (atomik, tanpa duplikat)
create or replace function public.admin_confirm_payment(p_order_id uuid, p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders; b record; n int; today date := public.local_today();
begin
  perform public.require_admin('staff');
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.status not in ('menunggu_pembayaran','menunggu_verifikasi') then
    raise exception 'Pembayaran pesanan ini sudah diproses (status: %)', o.status;
  end if;

  update public.payments set status = 'paid', verified_by = auth.uid(), verified_at = now(), rejected_reason = null
  where order_id = o.id;
  perform set_config('minchii.event_note', coalesce(nullif(btrim(p_note),''), 'Pembayaran diverifikasi admin'), true);
  update public.orders set status = 'pembayaran_dikonfirmasi', paid_at = now() where id = o.id;

  if o.promo_id is not null then
    update public.promotions set used_count = used_count + 1 where id = o.promo_id;
  end if;

  for b in
    select distinct br.id, br.queue_prefix, br.sort_order
    from public.order_items oi join public.brands br on br.id = oi.brand_id
    where oi.order_id = o.id order by br.sort_order
  loop
    insert into public.queue_counters(brand_id, queue_date, last_seq) values (b.id, today, 1)
    on conflict (brand_id, queue_date) do update set last_seq = public.queue_counters.last_seq + 1
    returning last_seq into n;
    insert into public.queues(order_id, brand_id, queue_date, seq, queue_code)
    values (o.id, b.id, today, n, b.queue_prefix || case when n < 1000 then lpad(n::text, 3, '0') else n::text end)
    on conflict (order_id, brand_id) do nothing;
  end loop;

  insert into public.order_events(order_id, event, note, actor)
  values (o.id, 'queue_created', (select string_agg(queue_code, ', ' order by queue_code) from public.queues where order_id = o.id), auth.uid());

  return public._order_payload(o.id, true);
end $$;

create or replace function public.admin_reject_payment(p_order_id uuid, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders;
begin
  perform public.require_admin('staff');
  if char_length(btrim(coalesce(p_reason,''))) < 3 then raise exception 'Isi alasan penolakan'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.status not in ('menunggu_pembayaran','menunggu_verifikasi') then raise exception 'Status pesanan tidak sesuai'; end if;
  update public.payments set status = 'rejected', rejected_reason = btrim(p_reason) where order_id = o.id;
  perform set_config('minchii.event_note', 'Pembayaran ditolak: ' || btrim(p_reason), true);
  if o.status = 'menunggu_verifikasi' then
    update public.orders set status = 'menunggu_pembayaran' where id = o.id;
  else
    insert into public.order_events(order_id, event, note, actor) values (o.id, 'payment_rejected', btrim(p_reason), auth.uid());
  end if;
  return public._order_payload(o.id, true);
end $$;

create or replace function public.admin_set_order_status(p_order_id uuid, p_status public.order_status, p_note text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders; qs public.queue_status;
begin
  perform public.require_admin('staff');
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if p_status in ('menunggu_pembayaran','menunggu_verifikasi','pembayaran_dikonfirmasi','dibatalkan') then
    raise exception 'Gunakan tombol konfirmasi / batalkan untuk status ini';
  end if;
  if o.status in ('menunggu_pembayaran','menunggu_verifikasi') then
    raise exception 'Konfirmasi pembayaran terlebih dahulu';
  end if;
  if o.status = 'dibatalkan' then raise exception 'Pesanan sudah dibatalkan'; end if;

  perform set_config('minchii.event_note', coalesce(nullif(btrim(p_note),''), ''), true);
  update public.orders set status = p_status,
         completed_at = case when p_status = 'selesai' then now() else null end
  where id = o.id;

  qs := case p_status when 'pesanan_diterima' then 'waiting' when 'sedang_diproses' then 'processing'
                      when 'siap_diambil' then 'ready' when 'selesai' then 'done' end;
  update public.queues set status = qs,
         called_at = case when qs in ('processing','ready','done') then coalesce(called_at, now()) else called_at end,
         done_at = case when qs = 'done' then now() else null end
  where order_id = o.id and status <> 'cancelled';
  return public._order_payload(o.id, true);
end $$;

create or replace function public.admin_cancel_order(p_order_id uuid, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders;
begin
  perform public.require_admin('staff');
  if char_length(btrim(coalesce(p_reason,''))) < 3 then raise exception 'Alasan pembatalan wajib diisi'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.status in ('dibatalkan','selesai') then raise exception 'Pesanan tidak dapat dibatalkan (status: %)', o.status; end if;
  if o.status in ('sedang_diproses','siap_diambil') and not public.is_admin('admin') then
    raise exception 'Pesanan yang sudah diproses hanya bisa dibatalkan oleh admin/owner';
  end if;
  perform set_config('minchii.event_note', btrim(p_reason), true);
  update public.orders set status = 'dibatalkan', cancel_reason = btrim(p_reason) where id = o.id;
  update public.queues set status = 'cancelled' where order_id = o.id and status not in ('done');
  return public._order_payload(o.id, true);
end $$;

create or replace function public.admin_set_queue_status(p_queue_id uuid, p_status public.queue_status) returns void
language plpgsql volatile security definer set search_path = public as $$
declare q public.queues; ostatus public.order_status;
begin
  perform public.require_admin('staff');
  select * into q from public.queues where id = p_queue_id for update;
  if not found then raise exception 'Antrean tidak ditemukan'; end if;
  select status into ostatus from public.orders where id = q.order_id;
  if ostatus = 'dibatalkan' then raise exception 'Pesanan sudah dibatalkan'; end if;
  update public.queues set status = p_status,
         called_at = case when p_status in ('called','processing') and called_at is null then now() else called_at end,
         done_at = case when p_status = 'done' then now() else null end
  where id = q.id;
  perform public._sync_order_from_queues(q.order_id);
end $$;

-- Panggil nomor antrean berikutnya untuk satu brand (hari ini)
create or replace function public.admin_call_next(p_brand_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare q public.queues;
begin
  perform public.require_admin('staff');
  select * into q from public.queues
  where brand_id = p_brand_id and queue_date = public.local_today() and status = 'waiting'
  order by seq limit 1 for update skip locked;
  if not found then return null; end if;
  update public.queues set status = 'called', called_at = now() where id = q.id;
  perform public._sync_order_from_queues(q.order_id);
  return jsonb_build_object('queue_code', q.queue_code, 'queue_id', q.id);
end $$;

-- Staff boleh mengatur antrean brand (jeda, estimasi, ketersediaan) tanpa hak katalog penuh
create or replace function public.admin_set_brand_queue(p_brand_id uuid, p_paused boolean, p_base_wait int,
                                                        p_avg_minutes int, p_available boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.require_admin('staff');
  update public.brands set
    queue_paused = coalesce(p_paused, queue_paused),
    base_wait_minutes = coalesce(p_base_wait, base_wait_minutes),
    avg_minutes_per_order = coalesce(p_avg_minutes, avg_minutes_per_order),
    is_available = coalesce(p_available, is_available)
  where id = p_brand_id;
  if not found then raise exception 'Brand tidak ditemukan'; end if;
end $$;

create or replace function public.admin_get_order(p_order_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin('staff');
  return public._order_payload(p_order_id, true);
end $$;

create or replace function public.admin_set_payment_proof(p_order_id uuid, p_path text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.require_admin('staff');
  update public.payments set proof_path = nullif(btrim(p_path), '') where order_id = p_order_id;
end $$;

-- Ringkasan dashboard
create or replace function public.admin_overview(p_days int default 14) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare today date := public.local_today(); tz text; r jsonb;
begin
  perform public.require_admin('staff');
  select coalesce(timezone,'Asia/Jakarta') into tz from public.store_settings where id = 1;
  with od as (
    select o.*, (o.created_at at time zone tz)::date as d from public.orders o
    where o.created_at > now() - make_interval(days => greatest(p_days, 1) + 1)
  ), paid as (
    select * from od where status not in ('menunggu_pembayaran','menunggu_verifikasi','dibatalkan')
  )
  select jsonb_build_object(
    'orders_today', (select count(*) from od where d = today),
    'revenue_today', (select coalesce(sum(total),0) from paid where d = today),
    'waiting_payment', (select count(*) from public.orders where status in ('menunggu_pembayaran','menunggu_verifikasi')),
    'waiting_verification', (select count(*) from public.orders where status = 'menunggu_verifikasi'),
    'in_progress', (select count(*) from public.orders where status in ('pembayaran_dikonfirmasi','pesanan_diterima','sedang_diproses','siap_diambil')),
    'done_today', (select count(*) from od where d = today and status = 'selesai'),
    'active_queue', (select count(*) from public.queues where queue_date = today and status in ('waiting','called','processing')),
    'top_brand', (select jsonb_build_object('name', b.name, 'qty', sum(oi.quantity))
                  from public.order_items oi join paid p on p.id = oi.order_id join public.brands b on b.id = oi.brand_id
                  where p.d = today group by b.name order by sum(oi.quantity) desc limit 1),
    'daily', (select jsonb_agg(jsonb_build_object('date', g.d::date, 'revenue', coalesce(x.rev,0), 'orders', coalesce(x.cnt,0)) order by g.d)
              from generate_series(today - (greatest(p_days,1) - 1), today, interval '1 day') g(d)
              left join (select d, sum(total) rev, count(*) cnt from paid group by d) x on x.d = g.d::date),
    'recent', (select coalesce(jsonb_agg(z order by z.at desc), '[]'::jsonb) from (
                 select e.event, e.to_status, e.note, e.created_at as at, o.order_code, o.id as order_id, o.customer_name
                 from public.order_events e join public.orders o on o.id = e.order_id
                 order by e.created_at desc limit 15) z)
  ) into r;
  return r;
end $$;

create or replace function public.admin_leaderboard(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tz text; f date; t date;
begin
  perform public.require_admin('staff');
  select coalesce(timezone,'Asia/Jakarta') into tz from public.store_settings where id = 1;
  f := coalesce(p_from, public.local_today() - 29); t := coalesce(p_to, public.local_today());
  return (
    with paid_items as (
      select oi.*, o.id as oid from public.order_items oi join public.orders o on o.id = oi.order_id
      where o.status not in ('menunggu_pembayaran','menunggu_verifikasi','dibatalkan')
        and (o.created_at at time zone tz)::date between f and t
    ), per_brand as (
      select b.id, b.name, b.color, b.slug,
             coalesce(sum(pi.quantity),0) as items_sold,
             count(distinct pi.oid) as orders,
             coalesce(sum(pi.line_total),0) as revenue
      from public.brands b left join paid_items pi on pi.brand_id = b.id
      group by b.id
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'brand_id', pb.id, 'name', pb.name, 'color', pb.color, 'slug', pb.slug,
             'items_sold', pb.items_sold, 'orders', pb.orders, 'revenue', pb.revenue,
             'top_product', (select jsonb_build_object('name', pi.product_name, 'qty', sum(pi.quantity))
                             from paid_items pi where pi.brand_id = pb.id
                             group by pi.product_name order by sum(pi.quantity) desc limit 1))
           order by pb.items_sold desc, pb.revenue desc, pb.name), '[]'::jsonb)
    from per_brand pb
  );
end $$;

-- Owner: kelola admin berdasarkan email akun Supabase Auth
create or replace function public.owner_set_admin(p_email text, p_role public.admin_role, p_active boolean default true,
                                                  p_display_name text default null) returns void
language plpgsql volatile security definer set search_path = public, auth as $$
declare uid uuid;
begin
  perform public.require_admin('owner');
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then raise exception 'Akun dengan email itu belum terdaftar di Supabase Auth'; end if;
  if uid = auth.uid() and (p_role <> 'owner' or not p_active) then
    raise exception 'Kamu tidak bisa menurunkan/menonaktifkan akunmu sendiri';
  end if;
  insert into public.admins(user_id, role, is_active, display_name)
  values (uid, p_role, p_active, coalesce(nullif(btrim(p_display_name),''), split_part(p_email,'@',1)))
  on conflict (user_id) do update set role = excluded.role, is_active = excluded.is_active,
     display_name = coalesce(nullif(btrim(p_display_name),''), public.admins.display_name);
end $$;

create or replace function public.owner_list_admins() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  perform public.require_admin('admin');
  return (select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'email', u.email,
            'display_name', a.display_name, 'role', a.role, 'is_active', a.is_active) order by a.created_at), '[]'::jsonb)
          from public.admins a join auth.users u on u.id = a.user_id);
end $$;
