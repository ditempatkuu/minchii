-- =====================================================================
-- MINCHII — 0007 fungsi platform (v2)
-- Fungsi lama (create_order, admin_confirm_payment, dst.) TIDAK dihapus;
-- UI baru memakai fungsi *_v2 di bawah ini.
-- =====================================================================

-- ---------- Hak akses data sensitif (pass, Wi-Fi, brand information) ----------
create or replace function public.has_secret_access() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admins a
    where a.user_id = auth.uid() and a.is_active
      and (a.role = 'owner' or (public.role_rank(a.role) >= 2 and a.can_view_secrets))
  )
$$;

-- Jam operasional (format sama dgn store_settings). NULL jika tidak diatur.
create or replace function public._hours_open(p_hours jsonb) returns boolean
language plpgsql stable as $$
declare lt timestamp := public.local_now(); d jsonb;
begin
  if p_hours is null or p_hours = '{}'::jsonb then return null; end if;
  d := p_hours -> extract(isodow from lt)::int::text;
  if d is null or coalesce((d->>'closed')::boolean, false) then return false; end if;
  return lt::time >= (d->>'open')::time and lt::time < (d->>'close')::time;
end $$;

-- ---------- Info antrean outlet (publik, tanpa data pribadi) ----------
create or replace function public._outlet_queue_info(p_outlet uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'active_count', count(*) filter (where q.status in ('waiting','confirmed','processing')),
    'now_serving', (select q2.queue_number from public.order_queues q2
                    where q2.outlet_id = p_outlet and q2.queue_date = public.local_today()
                      and q2.status in ('processing','ready','completed')
                    order by coalesce(q2.processing_at, q2.updated_at) desc limit 1),
    'estimate_minutes', (select o.base_wait_minutes + o.avg_minutes_per_order *
                          count(*) filter (where q.status in ('waiting','confirmed','processing'))
                         from public.outlets o where o.id = p_outlet)
  )
  from public.order_queues q
  where q.outlet_id = p_outlet and q.queue_date = public.local_today()
$$;

create or replace function public._outlet_json(o public.outlets) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', o.id, 'brand_id', o.brand_id, 'name', o.name, 'province', o.province, 'city', o.city,
    'district', o.district, 'address', o.address, 'latitude', o.latitude, 'longitude', o.longitude,
    'maps_url', o.maps_url, 'phone', o.phone, 'info', o.info, 'operating_hours', o.operating_hours,
    'open_now', public._hours_open(o.operating_hours),
    'accepts_pickup', o.accepts_pickup, 'accepts_delivery', o.accepts_delivery, 'queue_paused', o.queue_paused,
    'delivery_areas', coalesce((select jsonb_agg(jsonb_build_object('city', s.city, 'district', s.district, 'fee', s.fee, 'eta_minutes', s.eta_minutes) order by s.city, s.district)
                                from public.shipping_fees s where s.outlet_id = o.id and s.is_active), '[]'::jsonb)
  ) || public._outlet_queue_info(o.id)
$$;

-- ---------- Katalog publik ----------
create or replace function public.get_brand_outlets(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'brand', jsonb_build_object('id', b.id, 'slug', b.slug, 'name', b.name, 'tagline', b.tagline, 'description', b.description,
                                'logo_url', b.logo_url, 'banner_url', b.banner_url, 'color', b.color, 'is_available', b.is_available),
    'outlets', coalesce((select jsonb_agg(public._outlet_json(o) order by o.province, o.city, o.sort_order, o.name)
                         from public.outlets o where o.brand_id = b.id and o.is_active), '[]'::jsonb)
  )
  from public.brands b where b.slug = p_slug and b.is_active
$$;

create or replace function public.get_outlet_catalog(p_outlet_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'brand', jsonb_build_object('id', b.id, 'slug', b.slug, 'name', b.name, 'color', b.color, 'logo_url', b.logo_url,
                                'banner_url', b.banner_url, 'tagline', b.tagline, 'is_available', b.is_available),
    'outlet', public._outlet_json(o),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.sort_order, c.name)
                            from public.product_categories c where c.brand_id = b.id), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(jsonb_build_object(
                    'id', p.id, 'name', p.name, 'description', p.description, 'image_url', p.image_url,
                    'price', coalesce(op.price, p.price), 'category_id', p.category_id, 'is_popular', p.is_popular,
                    'is_sample', p.is_sample, 'art_color', p.art_color,
                    'available', coalesce(op.is_available, true)) order by p.sort_order, p.name)
                  from public.products p left join public.outlet_products op on op.outlet_id = o.id and op.product_id = p.id
                  where p.brand_id = b.id and p.is_active), '[]'::jsonb)
  )
  from public.outlets o join public.brands b on b.id = o.brand_id
  where o.id = p_outlet_id and o.is_active and b.is_active
$$;

create or replace function public.get_product_detail_v2(p_product_id uuid, p_outlet_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.get_product_detail(p.id)
         || jsonb_build_object(
              'outlet', jsonb_build_object('id', o.id, 'name', o.name, 'city', o.city, 'queue_paused', o.queue_paused),
              'price', coalesce(op.price, p.price),
              'available', coalesce(op.is_available, true))
  from public.products p
  join public.outlets o on o.id = p_outlet_id and o.brand_id = p.brand_id and o.is_active
  left join public.outlet_products op on op.outlet_id = o.id and op.product_id = p.id
  where p.id = p_product_id and p.is_active
$$;

create or replace function public.search_catalog(p_q text) returns jsonb
language sql stable security definer set search_path = public as $$
  with q as (select '%' || replace(replace(btrim(coalesce(p_q,'')), '%', ''), '_', '') || '%' as pat)
  select jsonb_build_object(
    'brands', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'slug', b.slug, 'name', b.name, 'color', b.color, 'logo_url', b.logo_url, 'tagline', b.tagline) order by b.sort_order)
                        from public.brands b, q where b.is_active and (b.name ilike q.pat or coalesce(b.tagline,'') ilike q.pat)), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(x) from (
                   select jsonb_build_object('id', p.id, 'name', p.name, 'price', p.price, 'image_url', p.image_url, 'art_color', p.art_color,
                          'is_sample', p.is_sample, 'brand_slug', b.slug, 'brand_name', b.name, 'brand_color', b.color,
                          'category', c.name) as x
                   from public.products p join public.brands b on b.id = p.brand_id and b.is_active
                   left join public.product_categories c on c.id = p.category_id, q
                   where p.is_active and (p.name ilike q.pat or coalesce(p.description,'') ilike q.pat or coalesce(c.name,'') ilike q.pat)
                   order by b.sort_order, p.sort_order limit 40) s), '[]'::jsonb)
  )
  where char_length(btrim(coalesce(p_q,''))) >= 2
$$;

create or replace function public.home_categories() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'products', n) order by n desc, name), '[]'::jsonb) from (
    select c.name, count(*) as n
    from public.product_categories c
    join public.products p on p.category_id = c.id and p.is_active
    join public.brands b on b.id = c.brand_id and b.is_active
    group by c.name
  ) t
$$;

-- ---------- Harga item (v2: per outlet) ----------
create or replace function public._price_items_v2(p_items jsonb)
returns table(idx int, outlet_id uuid, outlet_name text, brand_id uuid, brand_name text, product_id uuid, product_name text,
              base_price int, unit_price int, quantity int, line_total int, options jsonb, options_text text, notes text, error text)
language plpgsql stable security definer set search_path = public as $$
declare
  it jsonb; i int := 0; v_p public.products; v_b public.brands; v_o public.outlets; v_op public.outlet_products;
  v_opts uuid[]; v_bad int; g record; v_cnt int; v_delta int; v_json jsonb; v_text text;
  uuid_re constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Format keranjang tidak valid'; end if;
  if jsonb_array_length(p_items) = 0 then raise exception 'Keranjang masih kosong'; end if;
  if jsonb_array_length(p_items) > 40 then raise exception 'Maksimal 40 item per pesanan'; end if;

  for it in select value from jsonb_array_elements(p_items) loop
    i := i + 1;
    idx := i; outlet_id := null; outlet_name := null; brand_id := null; brand_name := null; product_id := null; product_name := null;
    base_price := 0; unit_price := 0; quantity := 0; line_total := 0; options := '[]'::jsonb; options_text := ''; notes := null; error := null;

    if coalesce(it->>'product_id','') !~* uuid_re or coalesce(it->>'outlet_id','') !~* uuid_re then
      error := 'Produk atau outlet tidak dikenal'; return next; continue;
    end if;
    if coalesce(it->>'quantity','') !~ '^[0-9]{1,3}$' then error := 'Jumlah tidak valid'; return next; continue; end if;
    quantity := (it->>'quantity')::int;
    notes := nullif(left(btrim(coalesce(it->>'notes','')), 140), '');

    select * into v_o from public.outlets o where o.id = (it->>'outlet_id')::uuid;
    if not found or not v_o.is_active then error := 'Outlet sudah tidak tersedia'; return next; continue; end if;
    outlet_id := v_o.id; outlet_name := v_o.name;
    select * into v_p from public.products p where p.id = (it->>'product_id')::uuid;
    if not found then error := 'Produk sudah tidak tersedia'; return next; continue; end if;
    select * into v_b from public.brands b where b.id = v_p.brand_id;
    brand_id := v_b.id; brand_name := v_b.name; product_id := v_p.id; product_name := v_p.name;
    if v_o.brand_id <> v_p.brand_id then error := 'Produk tidak dijual di outlet ini'; return next; continue; end if;

    select * into v_op from public.outlet_products op where op.outlet_id = v_o.id and op.product_id = v_p.id;
    base_price := coalesce(v_op.price, v_p.price);

    if quantity < 1 or quantity > 20 then error := 'Jumlah per item 1–20'; return next; continue; end if;
    if not v_p.is_active or not v_b.is_active or (v_op.outlet_id is not null and not v_op.is_available) then
      error := v_p.name || ' sedang tidak tersedia di ' || v_o.name; return next; continue;
    end if;
    if not v_b.is_available then error := v_b.name || ' sedang tidak menerima pesanan'; return next; continue; end if;
    if v_o.queue_paused then error := 'Antrean ' || v_o.name || ' sedang dijeda sementara'; return next; continue; end if;

    begin
      select coalesce(array_agg(distinct x::uuid), '{}') into v_opts from jsonb_array_elements_text(coalesce(it->'option_ids','[]'::jsonb)) x;
    exception when others then error := 'Pilihan varian tidak valid'; return next; continue;
    end;

    select count(*) into v_bad from unnest(v_opts) as u(xid)
    where not exists (
      select 1 from public.product_variants v join public.variant_groups vg on vg.id = v.group_id
      where v.id = u.xid and v.is_active and vg.is_active and vg.brand_id = v_p.brand_id
        and (v.product_id is null or v.product_id = v_p.id) and not (vg.id = any(v_p.excluded_group_ids)));
    if v_bad > 0 then error := 'Pilihan customisasi ' || v_p.name || ' sudah berubah, pilih ulang ya'; return next; continue; end if;

    for g in
      select vg.* from public.variant_groups vg
      where vg.brand_id = v_p.brand_id and vg.is_active and not (vg.id = any(v_p.excluded_group_ids))
        and exists (select 1 from public.product_variants v where v.group_id = vg.id and v.is_active and (v.product_id is null or v.product_id = v_p.id))
      order by vg.sort_order, vg.name
    loop
      select count(*) into v_cnt from public.product_variants v where v.group_id = g.id and v.id = any(v_opts);
      if g.is_required and v_cnt = 0 then error := 'Pilih ' || g.name || ' untuk ' || v_p.name; exit; end if;
      if g.selection = 'single' and v_cnt > 1 then error := 'Pilih satu ' || g.name || ' saja'; exit; end if;
      if g.selection = 'multi' and g.max_select is not null and v_cnt > g.max_select then error := 'Maksimal ' || g.max_select || ' ' || g.name; exit; end if;
    end loop;
    if error is not null then return next; continue; end if;

    select coalesce(jsonb_agg(jsonb_build_object('option_id', v.id, 'group', vg.name, 'label', v.label, 'price_delta', v.price_delta) order by vg.sort_order, v.sort_order), '[]'::jsonb),
           coalesce(sum(v.price_delta), 0),
           coalesce(string_agg(vg.name || ': ' || v.label, ', ' order by vg.sort_order, v.sort_order), '')
      into v_json, v_delta, v_text
    from public.product_variants v join public.variant_groups vg on vg.id = v.group_id where v.id = any(v_opts);
    options := v_json; options_text := v_text;
    unit_price := greatest(base_price + v_delta, 0);
    line_total := unit_price * quantity;
    return next;
  end loop;
end $$;

-- Aturan biaya paling spesifik
create or replace function public._fee_rule(p_brand uuid, p_outlet uuid, p_fulfillment public.fulfillment_type) returns public.fee_rules
language sql stable security definer set search_path = public as $$
  select r.* from public.fee_rules r
  where r.is_active and (r.brand_id is null or r.brand_id = p_brand) and (r.outlet_id is null or r.outlet_id = p_outlet)
    and (r.fulfillment is null or r.fulfillment = p_fulfillment)
  order by (r.outlet_id is not null) desc, (r.brand_id is not null) desc, (r.fulfillment is not null) desc, r.created_at
  limit 1
$$;

create or replace function public._shipping(p_outlet uuid, p_city text, p_district text) returns public.shipping_fees
language sql stable security definer set search_path = public as $$
  select s.* from public.shipping_fees s
  where s.outlet_id = p_outlet and s.is_active and lower(btrim(s.city)) = lower(btrim(coalesce(p_city,'')))
    and (s.district is null or lower(btrim(s.district)) = lower(btrim(coalesce(p_district,''))))
  order by (s.district is not null) desc limit 1
$$;

-- ---------- Quote v2: dipisah per outlet (sub-pesanan) ----------
create or replace function public.quote_v2(p_items jsonb, p_fulfillment text default 'pickup', p_city text default null,
                                           p_district text default null, p_promo_code text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_f public.fulfillment_type; v_lines jsonb; v_outlets jsonb := '[]'::jsonb; o record; v_o public.outlets;
  v_rule public.fee_rules; v_ship public.shipping_fees; v_cups int; v_sub int; v_svc int; v_extra int; v_del int; v_eta int;
  v_errs jsonb; v_all_sub int := 0; v_all_svc int := 0; v_all_extra int := 0; v_all_del int := 0; v_needs_addr boolean := false;
  v_brand_totals jsonb; v_promo jsonb; v_disc int; v_fee_legacy int; v_has_err boolean := false;
begin
  if p_fulfillment not in ('pickup','delivery') then raise exception 'Metode penerimaan tidak valid'; end if;
  v_f := p_fulfillment::public.fulfillment_type;
  select coalesce(jsonb_agg(to_jsonb(l) order by l.idx), '[]'::jsonb) into v_lines from public._price_items_v2(p_items) l;
  if exists (select 1 from jsonb_array_elements(v_lines) e where e->>'error' is not null) then v_has_err := true; end if;
  select coalesce(service_fee_per_cup, 0) into v_fee_legacy from public.store_settings where id = 1;

  for o in
    select (e->>'outlet_id')::uuid as oid, sum((e->>'line_total')::int) as sub, sum((e->>'quantity')::int) as cups,
           jsonb_agg(e order by (e->>'idx')::int) as lines
    from jsonb_array_elements(v_lines) e
    where e->>'error' is null
    group by 1
  loop
    select * into v_o from public.outlets where id = o.oid;
    v_errs := '[]'::jsonb; v_sub := o.sub; v_cups := o.cups;
    v_rule := public._fee_rule(v_o.brand_id, v_o.id, v_f);
    if v_rule.id is null then v_svc := v_fee_legacy * v_cups; v_extra := 0;
    else v_svc := v_rule.service_fee_flat + v_rule.service_fee_per_cup * v_cups; v_extra := v_rule.extra_fee; end if;
    if v_rule.id is not null and v_sub < v_rule.min_transaction then
      v_errs := v_errs || to_jsonb('Minimum transaksi ' || v_o.name || ' Rp' || replace(to_char(v_rule.min_transaction, 'FM999,999,999'), ',', '.'));
    end if;
    v_del := 0; v_eta := null;
    if v_f = 'pickup' and not v_o.accepts_pickup then
      v_errs := v_errs || to_jsonb(v_o.name || ' tidak melayani pickup');
    elsif v_f = 'delivery' then
      if not v_o.accepts_delivery then
        v_errs := v_errs || to_jsonb(v_o.name || ' belum melayani pengiriman');
      elsif nullif(btrim(coalesce(p_city,'')), '') is null then
        v_needs_addr := true;
      else
        v_ship := public._shipping(v_o.id, p_city, p_district);
        if v_ship.id is null then
          v_errs := v_errs || to_jsonb(v_o.name || ' tidak menjangkau ' || btrim(p_city) || coalesce(' / ' || nullif(btrim(p_district),''), ''));
        else v_del := v_ship.fee; v_eta := v_ship.eta_minutes; end if;
      end if;
    end if;
    if jsonb_array_length(v_errs) > 0 then v_has_err := true; end if;
    v_outlets := v_outlets || jsonb_build_object(
      'outlet_id', v_o.id, 'outlet_name', v_o.name, 'city', v_o.city, 'brand_id', v_o.brand_id,
      'brand_name', (select name from public.brands where id = v_o.brand_id),
      'lines', o.lines, 'cups', v_cups, 'subtotal', v_sub, 'service_fee', v_svc, 'extra_fee', v_extra,
      'extra_fee_label', v_rule.extra_fee_label, 'delivery_fee', v_del, 'eta_minutes', v_eta,
      'min_transaction', coalesce(v_rule.min_transaction, 0), 'errors', v_errs);
    v_all_sub := v_all_sub + v_sub; v_all_svc := v_all_svc + v_svc; v_all_extra := v_all_extra + v_extra; v_all_del := v_all_del + v_del;
  end loop;

  select coalesce(jsonb_object_agg(bid, tot), '{}'::jsonb) into v_brand_totals from (
    select e->>'brand_id' as bid, sum((e->>'line_total')::int) as tot from jsonb_array_elements(v_lines) e
    where e->>'error' is null group by 1) t;
  v_promo := public._eval_promo(p_promo_code, v_brand_totals);
  v_disc := coalesce((v_promo->>'discount')::int, 0);

  return jsonb_build_object(
    'fulfillment', v_f, 'lines', v_lines, 'outlets', v_outlets,
    'subtotal', v_all_sub, 'service_fee', v_all_svc, 'extra_fee', v_all_extra, 'delivery_fee', v_all_del,
    'discount', v_disc, 'total', greatest(v_all_sub + v_all_svc + v_all_extra + v_all_del - v_disc, 0),
    'promo', case when v_promo ? 'promo_id' then v_promo else null end, 'promo_error', v_promo->>'error',
    'needs_address', v_needs_addr, 'has_errors', v_has_err
  );
end $$;

-- ---------- Checkout v2 ----------
create or replace function public.create_order_v2(
  p_customer jsonb, p_items jsonb, p_fulfillment text, p_delivery jsonb default null, p_pickup jsonb default null,
  p_payment_channel text default 'whatsapp', p_notes text default null, p_promo_code text default null
) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  s public.store_settings; st jsonb; q jsonb; v_name text; v_wa text; v_loc text; v_f public.fulfillment_type; v_ch public.pay_channel;
  v_rname text; v_rwa text; v_addr text; v_city text; v_dist text; v_ptype text; v_ptime timestamptz;
  v_uid uuid; v_oid uuid; v_code text; v_tries int := 0; v_pending int; v_err text; v_pr jsonb;
  v_disc int; v_left int; v_n int := 0; v_cnt int; ot jsonb; v_share int; v_sub_id uuid; v_qdate date; v_seq int;
  v_subs jsonb := '[]'::jsonb; v_status public.order_status; v_o public.outlets;
begin
  select * into s from public.store_settings where id = 1;
  st := public.store_status();
  if not (st->>'is_open')::boolean then raise exception '%', coalesce(st->>'message', 'Toko sedang tutup'); end if;

  if p_payment_channel not in ('whatsapp','online') then raise exception 'Metode pembayaran tidak valid'; end if;
  v_ch := p_payment_channel::public.pay_channel;
  if v_ch = 'online' and not s.online_payment_enabled then raise exception 'Pembayaran online belum aktif. Pilih Order via WhatsApp.'; end if;
  if v_ch = 'whatsapp' and not s.whatsapp_order_enabled then raise exception 'Order via WhatsApp sedang tidak aktif. Pilih pembayaran online.'; end if;

  v_name := btrim(regexp_replace(coalesce(p_customer->>'name',''), '\s+', ' ', 'g'));
  if char_length(v_name) < 2 or char_length(v_name) > 60 then raise exception 'Nama wajib diisi (2–60 karakter)'; end if;
  v_wa := public.normalize_wa(p_customer->>'whatsapp');
  if v_wa is null then raise exception 'Nomor WhatsApp tidak valid. Contoh: 0812xxxxxxx'; end if;
  v_loc := nullif(left(btrim(coalesce(p_customer->>'location','')), 100), '');

  if p_fulfillment not in ('pickup','delivery') then raise exception 'Pilih delivery atau pickup'; end if;
  v_f := p_fulfillment::public.fulfillment_type;
  if v_f = 'delivery' then
    v_rname := btrim(coalesce(nullif(p_delivery->>'recipient_name',''), v_name));
    v_rwa := public.normalize_wa(coalesce(nullif(p_delivery->>'recipient_whatsapp',''), v_wa));
    v_addr := btrim(coalesce(p_delivery->>'address',''));
    v_city := btrim(coalesce(p_delivery->>'city',''));
    v_dist := nullif(btrim(coalesce(p_delivery->>'district','')), '');
    if char_length(v_rname) < 2 then raise exception 'Nama penerima wajib diisi'; end if;
    if v_rwa is null then raise exception 'Nomor WhatsApp penerima tidak valid'; end if;
    if char_length(v_addr) < 10 then raise exception 'Alamat lengkap minimal 10 karakter'; end if;
    if v_city = '' then raise exception 'Pilih kota tujuan pengiriman'; end if;
  else
    v_ptype := coalesce(p_pickup->>'type', 'now');
    if v_ptype not in ('now','scheduled') then raise exception 'Waktu pickup tidak valid'; end if;
    if v_ptype = 'scheduled' then
      v_ptime := (p_pickup->>'time')::timestamptz;
      if v_ptime is null or v_ptime < now() + interval '15 minutes' then raise exception 'Jadwal pickup minimal 15 menit dari sekarang'; end if;
      if v_ptime > now() + interval '3 days' then raise exception 'Jadwal pickup maksimal 3 hari ke depan'; end if;
    end if;
  end if;

  select count(*) into v_pending from public.orders
  where customer_whatsapp = v_wa and status in ('menunggu_konfirmasi','menunggu_pembayaran','menunggu_verifikasi')
    and created_at > now() - interval '6 hours';
  if v_pending >= s.max_pending_per_phone then
    raise exception 'Masih ada % pesanan yang belum dibayar untuk nomor ini. Selesaikan dulu ya ♡', v_pending;
  end if;

  q := public.quote_v2(p_items, p_fulfillment, v_city, v_dist, p_promo_code);
  if (q->>'has_errors')::boolean then
    select coalesce((select e->>'error' from jsonb_array_elements(q->'lines') e where e->>'error' is not null limit 1),
                    (select x #>> '{}' from jsonb_array_elements(q->'outlets') ot2, jsonb_array_elements(ot2->'errors') x limit 1))
      into v_err;
    raise exception '%', coalesce(v_err, 'Keranjang tidak valid');
  end if;
  if jsonb_array_length(q->'outlets') = 0 then raise exception 'Keranjang masih kosong'; end if;
  if nullif(btrim(coalesce(p_promo_code,'')),'') is not null and q->>'promo_error' is not null then raise exception '%', q->>'promo_error'; end if;
  v_pr := q->'promo';

  insert into public.users(name, whatsapp, order_count, last_order_at) values (v_name, v_wa, 1, now())
  on conflict (whatsapp) do update set name = excluded.name, order_count = public.users.order_count + 1, last_order_at = now()
  returning id into v_uid;

  v_status := case when v_ch = 'whatsapp' then 'menunggu_konfirmasi'::public.order_status else 'menunggu_pembayaran'::public.order_status end;
  loop
    v_tries := v_tries + 1; v_code := public._new_order_code();
    begin
      insert into public.orders(order_code, user_id, customer_name, customer_whatsapp, customer_location, pickup_method, pickup_type, pickup_time,
        notes, subtotal, service_fee, extra_fee, delivery_fee, discount, total, promo_id, promo_code, status, is_v2, fulfillment, payment_channel)
      values (v_code, v_uid, v_name, v_wa, v_loc, case when v_f = 'delivery' then 'Delivery' else 'Pickup di outlet' end,
        coalesce(v_ptype, 'now'), v_ptime, nullif(left(btrim(coalesce(p_notes,'')), 300), ''),
        (q->>'subtotal')::int, (q->>'service_fee')::int, (q->>'extra_fee')::int, (q->>'delivery_fee')::int, (q->>'discount')::int, (q->>'total')::int,
        nullif(v_pr->>'promo_id','')::uuid, v_pr->>'code', v_status, true, v_f, v_ch)
      returning id into v_oid;
      exit;
    exception when unique_violation then
      if v_tries >= 8 then raise exception 'Gagal membuat nomor order, coba lagi'; end if;
    end;
  end loop;

  if v_f = 'delivery' then
    insert into public.delivery_addresses(order_id, recipient_name, recipient_whatsapp, address, city, district, notes)
    values (v_oid, v_rname, v_rwa, left(v_addr, 300), v_city, v_dist, nullif(left(btrim(coalesce(p_delivery->>'notes','')), 200), ''));
  end if;

  -- sub-pesanan per outlet + alokasi diskon proporsional
  v_disc := (q->>'discount')::int; v_left := v_disc; v_cnt := jsonb_array_length(q->'outlets');
  for ot in select value from jsonb_array_elements(q->'outlets') order by (value->>'brand_name'), (value->>'outlet_name') loop
    v_n := v_n + 1;
    v_share := case when v_n = v_cnt then v_left
                    when (q->>'subtotal')::int = 0 then 0
                    else floor(v_disc::numeric * (ot->>'subtotal')::int / (q->>'subtotal')::int)::int end;
    v_left := v_left - v_share;
    select * into v_o from public.outlets where id = (ot->>'outlet_id')::uuid;
    insert into public.order_outlets(order_id, outlet_id, brand_id, sub_code, outlet_snapshot, subtotal, service_fee, extra_fee, delivery_fee,
      discount, total, eta_minutes, pickup_type, pickup_time)
    values (v_oid, v_o.id, v_o.brand_id, v_code || '-' || v_n,
      jsonb_build_object('name', v_o.name, 'address', v_o.address, 'city', v_o.city, 'district', v_o.district, 'province', v_o.province,
                         'maps_url', v_o.maps_url, 'phone', v_o.phone),
      (ot->>'subtotal')::int, (ot->>'service_fee')::int, (ot->>'extra_fee')::int, (ot->>'delivery_fee')::int, v_share,
      (ot->>'subtotal')::int + (ot->>'service_fee')::int + (ot->>'extra_fee')::int + (ot->>'delivery_fee')::int - v_share,
      nullif(ot->>'eta_minutes','')::int, case when v_f = 'pickup' then coalesce(v_ptype,'now') end, v_ptime)
    returning id into v_sub_id;

    insert into public.order_items(order_id, order_outlet_id, outlet_id, product_id, brand_id, product_name, base_price, unit_price,
      quantity, line_total, options, options_text, notes)
    select v_oid, v_sub_id, v_o.id, (e->>'product_id')::uuid, (e->>'brand_id')::uuid, e->>'product_name', (e->>'base_price')::int,
           (e->>'unit_price')::int, (e->>'quantity')::int, (e->>'line_total')::int, e->'options', e->>'options_text', e->>'notes'
    from jsonb_array_elements(ot->'lines') e;

    -- nomor antrean otomatis: per outlet & tanggal operasional (atomik, tanpa duplikat)
    v_qdate := coalesce((v_ptime at time zone coalesce(s.timezone,'Asia/Jakarta'))::date, public.local_today());
    insert into public.order_queue_counters(outlet_id, queue_date, last_seq) values (v_o.id, v_qdate, 1)
    on conflict (outlet_id, queue_date) do update set last_seq = public.order_queue_counters.last_seq + 1
    returning last_seq into v_seq;
    insert into public.order_queues(order_id, order_outlet_id, outlet_id, brand_id, queue_date, seq, queue_number)
    values (v_oid, v_sub_id, v_o.id, v_o.brand_id, v_qdate, v_seq, '#' || case when v_seq < 1000 then lpad(v_seq::text, 3, '0') else v_seq::text end);

    v_subs := v_subs || jsonb_build_object('sub_code', v_code || '-' || v_n, 'outlet_name', v_o.name,
              'queue_number', '#' || case when v_seq < 1000 then lpad(v_seq::text, 3, '0') else v_seq::text end);
  end loop;

  insert into public.payments(order_id, amount, method, channel, provider, status)
  values (v_oid, (q->>'total')::int, case when v_ch = 'online' then 'online' else 'whatsapp' end, v_ch,
          case when v_ch = 'online' then 'midtrans' else 'manual' end, 'unpaid');
  insert into public.order_events(order_id, event, to_status, note) values (v_oid, 'order_created', v_status, 'Pesanan dibuat');
  perform public._notify_order_created(v_oid);

  return jsonb_build_object('order_code', v_code, 'total', (q->>'total')::int, 'status', v_status,
                            'payment_channel', v_ch, 'suborders', v_subs);
end $$;

-- ---------- Payload pesanan v2 ----------
create or replace function public._order_payload_v2(p_order_id uuid, p_admin boolean default false) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', case when p_admin then o.id end, 'is_v2', o.is_v2, 'order_code', o.order_code,
    'customer_name', o.customer_name,
    'customer_whatsapp', case when p_admin then o.customer_whatsapp else '••••' || right(o.customer_whatsapp, 4) end,
    'customer_location', o.customer_location, 'customer_id', case when p_admin then o.user_id end,
    'status', o.status, 'fulfillment', o.fulfillment, 'payment_channel', o.payment_channel,
    'created_at', o.created_at, 'paid_at', o.paid_at, 'confirmed_at', o.confirmed_at, 'completed_at', o.completed_at, 'wa_sent_at', o.wa_sent_at,
    'pickup_type', o.pickup_type, 'pickup_time', o.pickup_time, 'notes', o.notes,
    'subtotal', o.subtotal, 'service_fee', o.service_fee, 'extra_fee', o.extra_fee, 'delivery_fee', o.delivery_fee,
    'discount', o.discount, 'total', o.total, 'promo_code', o.promo_code, 'cancel_reason', o.cancel_reason,
    'payment', (select jsonb_build_object('status', p.status, 'channel', p.channel, 'provider', p.provider, 'payment_type', p.payment_type,
                  'amount', p.amount, 'expires_at', p.expires_at, 'paid_at', coalesce(p.paid_at, p.verified_at), 'failure_reason', coalesce(p.failure_reason, p.rejected_reason),
                  'redirect_url', case when p.status in ('unpaid','pending') and (p.expires_at is null or p.expires_at > now()) then p.redirect_url end,
                  'gateway_order_id', case when p_admin then p.gateway_order_id end, 'attempts', p.attempts,
                  'proof_path', case when p_admin then p.proof_path end)
                from public.payments p where p.order_id = o.id),
    'delivery', (select jsonb_build_object('recipient_name', d.recipient_name,
                   'recipient_whatsapp', case when p_admin then d.recipient_whatsapp else '••••' || right(d.recipient_whatsapp, 4) end,
                   'address', d.address, 'city', d.city, 'district', d.district, 'notes', d.notes)
                 from public.delivery_addresses d where d.order_id = o.id),
    'suborders', coalesce((select jsonb_agg(jsonb_build_object(
        'id', so.id, 'sub_code', so.sub_code, 'outlet_id', so.outlet_id, 'outlet', so.outlet_snapshot,
        'brand_id', so.brand_id, 'brand_name', b.name, 'brand_color', b.color,
        'subtotal', so.subtotal, 'service_fee', so.service_fee, 'extra_fee', so.extra_fee, 'delivery_fee', so.delivery_fee,
        'discount', so.discount, 'total', so.total, 'eta_minutes', so.eta_minutes,
        'items', coalesce((select jsonb_agg(jsonb_build_object('product_name', oi.product_name, 'quantity', oi.quantity, 'unit_price', oi.unit_price,
                   'line_total', oi.line_total, 'options_text', oi.options_text, 'notes', oi.notes) order by oi.created_at)
                 from public.order_items oi where oi.order_outlet_id = so.id), '[]'::jsonb),
        'queue', (select jsonb_build_object('id', q.id, 'queue_number', q.queue_number, 'queue_date', q.queue_date, 'status', q.status,
                    'ahead', (select count(*) from public.order_queues a where a.outlet_id = q.outlet_id and a.queue_date = q.queue_date
                              and a.seq < q.seq and a.status in ('waiting','confirmed','processing')),
                    'estimate_minutes', case when q.status in ('ready','completed','cancelled') then 0 else
                       ot.base_wait_minutes + ot.avg_minutes_per_order * (select count(*) from public.order_queues a
                         where a.outlet_id = q.outlet_id and a.queue_date = q.queue_date and a.seq < q.seq and a.status in ('waiting','confirmed','processing')) end)
                  from public.order_queues q join public.outlets ot on ot.id = q.outlet_id where q.order_outlet_id = so.id)
      ) order by b.sort_order, so.sub_code)
      from public.order_outlets so join public.brands b on b.id = so.brand_id where so.order_id = o.id), '[]'::jsonb),
    'notifications', coalesce((select jsonb_agg(jsonb_build_object('type', n.type, 'title', n.title, 'body', n.body, 'at', n.created_at) order by n.created_at desc)
                     from public.notifications n where n.order_id = o.id and n.audience = case when p_admin then n.audience else 'customer' end), '[]'::jsonb),
    'timeline', coalesce((select jsonb_agg(jsonb_build_object('status', e.to_status, 'at', e.created_at, 'event', e.event,
                     'note', case when p_admin or e.event in ('order_cancelled','payment_rejected') then e.note end) order by e.created_at)
                 from public.order_events e where e.order_id = o.id), '[]'::jsonb)
  )
  from public.orders o where o.id = p_order_id
$$;

create or replace function public.get_order_public_v2(p_code text, p_wa_last4 text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_id uuid;
begin
  if coalesce(p_wa_last4,'') !~ '^[0-9]{4}$' then return null; end if;
  select id into v_id from public.orders where order_code = upper(btrim(coalesce(p_code,''))) and right(customer_whatsapp, 4) = p_wa_last4;
  if v_id is null then return null; end if;
  return public._order_payload_v2(v_id, false);
end $$;

create or replace function public.customer_mark_wa_sent(p_code text, p_wa_last4 text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  update public.orders set wa_sent_at = coalesce(wa_sent_at, now())
  where order_code = upper(btrim(coalesce(p_code,''))) and right(customer_whatsapp, 4) = coalesce(p_wa_last4,'') and is_v2;
end $$;

-- ---------- Notifikasi ----------
create or replace function public._notify(p_audience text, p_order uuid, p_type text, p_title text, p_body text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare v_wa boolean; v_to text;
begin
  select coalesce(wa_notify_enabled, false) into v_wa from public.store_settings where id = 1;
  if p_audience = 'customer' then select customer_whatsapp into v_to from public.orders where id = p_order; end if;
  insert into public.notifications(audience, order_id, type, title, body, wa_status, wa_to)
  values (p_audience, p_order, p_type, p_title, p_body,
          case when p_audience = 'customer' and v_wa and v_to is not null then 'pending' else 'skipped' end,
          case when p_audience = 'customer' then v_to end);
end $$;

create or replace function public._notify_order_created(p_order uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order;
  perform public._notify('admin', o.id, 'order_new', 'Pesanan baru ' || o.order_code,
    o.customer_name || ' · Rp' || replace(to_char(o.total, 'FM999,999,999'), ',', '.') || ' · ' ||
    case o.fulfillment when 'delivery' then 'Delivery' else 'Pickup' end || ' · ' ||
    case o.payment_channel when 'online' then 'Bayar online' else 'Order via WhatsApp' end);
  if o.status = 'menunggu_konfirmasi' then
    perform public._notify('admin', o.id, 'order_waiting_confirmation', 'Menunggu konfirmasi: ' || o.order_code, 'Order via WhatsApp perlu dikonfirmasi & diberi instruksi pembayaran.');
  end if;
  perform public._notify('customer', o.id, 'order_created', 'Pesanan berhasil dibuat',
    'Halo ' || o.customer_name || ', pesanan ' || o.order_code || ' sudah kami terima. Total Rp' || replace(to_char(o.total, 'FM999,999,999'), ',', '.') || '.');
end $$;

create or replace function public.trg_notify_order_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.is_v2 or new.status is not distinct from old.status then return new; end if;
  case new.status
    when 'menunggu_pembayaran' then
      if old.status = 'menunggu_konfirmasi' then
        perform public._notify('customer', new.id, 'order_confirmed', 'Pesanan dikonfirmasi', 'Pesanan ' || new.order_code || ' sudah dikonfirmasi admin. Ikuti instruksi pembayaran dari admin ya.');
      end if;
    when 'pesanan_diterima' then perform public._notify('customer', new.id, 'order_accepted', 'Pesanan diterima', 'Pesanan ' || new.order_code || ' diterima dan masuk antrean outlet.');
    when 'sedang_diproses' then perform public._notify('customer', new.id, 'order_processing', 'Pesanan diproses', 'Pesanan ' || new.order_code || ' sedang dibuat.');
    when 'siap_diambil' then perform public._notify('customer', new.id, 'order_ready',
        case when new.fulfillment = 'pickup' then 'Pesanan siap diambil' else 'Pesanan siap dikirim' end,
        'Pesanan ' || new.order_code || case when new.fulfillment = 'pickup' then ' sudah siap. Silakan ambil di outlet ya!' else ' siap dan akan segera dikirim.' end);
    when 'sedang_dikirim' then perform public._notify('customer', new.id, 'order_shipping', 'Pesanan sedang dikirim', 'Pesanan ' || new.order_code || ' sedang dalam perjalanan.');
    when 'selesai' then perform public._notify('customer', new.id, 'order_completed', 'Pesanan selesai', 'Terima kasih sudah order di MINCHII ♡');
    when 'dibatalkan' then
      perform public._notify('customer', new.id, 'order_cancelled', 'Pesanan dibatalkan', coalesce('Alasan: ' || new.cancel_reason, 'Pesanan ' || new.order_code || ' dibatalkan.'));
      perform public._notify('admin', new.id, 'order_cancelled', 'Pesanan dibatalkan: ' || new.order_code, new.cancel_reason);
    else null;
  end case;
  return new;
end $$;
drop trigger if exists trg_notify_order_status on public.orders;
create trigger trg_notify_order_status after update of status on public.orders
for each row execute function public.trg_notify_order_status();

create or replace function public.trg_notify_payment_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  if new.status is not distinct from old.status then return new; end if;
  select * into o from public.orders where id = new.order_id;
  if not o.is_v2 then return new; end if;
  if new.status = 'paid' then
    perform public._notify('admin', o.id, 'payment_paid', 'Pembayaran berhasil: ' || o.order_code, 'Rp' || replace(to_char(new.amount, 'FM999,999,999'), ',', '.') || coalesce(' · ' || new.payment_type, ''));
    perform public._notify('customer', o.id, 'payment_paid', 'Pembayaran berhasil', 'Pembayaran pesanan ' || o.order_code || ' sudah kami terima.');
  elsif new.status = 'failed' then
    perform public._notify('admin', o.id, 'payment_failed', 'Pembayaran gagal: ' || o.order_code, new.failure_reason);
    perform public._notify('customer', o.id, 'payment_failed', 'Pembayaran gagal', 'Pembayaran pesanan ' || o.order_code || ' gagal. Silakan coba lagi.');
  elsif new.status = 'expired' then
    perform public._notify('admin', o.id, 'payment_expired', 'Pembayaran kedaluwarsa: ' || o.order_code, null);
    perform public._notify('customer', o.id, 'payment_expired', 'Pembayaran kedaluwarsa', 'Batas waktu bayar pesanan ' || o.order_code || ' habis. Kamu bisa membuat tagihan baru dari halaman pesanan.');
  end if;
  return new;
end $$;
drop trigger if exists trg_notify_payment_status on public.payments;
create trigger trg_notify_payment_status after update of status on public.payments
for each row execute function public.trg_notify_payment_status();

-- ---------- Sinkron status pesanan ← antrean ----------
create or replace function public._sync_order_v2(p_order uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders; v_total int; v_done int; v_ready int; v_busy int; v_conf int;
begin
  select * into o from public.orders where id = p_order for update;
  if o.status in ('dibatalkan','selesai','menunggu_konfirmasi','menunggu_pembayaran','menunggu_verifikasi') then return; end if;
  select count(*) filter (where status <> 'cancelled'), count(*) filter (where status = 'completed'),
         count(*) filter (where status in ('ready','completed')), count(*) filter (where status in ('processing','ready','completed')),
         count(*) filter (where status <> 'cancelled' and status <> 'waiting')
    into v_total, v_done, v_ready, v_busy, v_conf
  from public.order_queues where order_id = p_order;
  if v_total = 0 then return; end if;
  if v_done = v_total then
    update public.orders set status = 'selesai', completed_at = now() where id = p_order;
  elsif v_ready = v_total then
    if o.status not in ('siap_diambil','sedang_dikirim') then update public.orders set status = 'siap_diambil' where id = p_order; end if;
  elsif v_busy > 0 then
    if o.status in ('pembayaran_dikonfirmasi','pesanan_diterima') then update public.orders set status = 'sedang_diproses' where id = p_order; end if;
  end if;
end $$;

create or replace function public._queues_confirm(p_order uuid, p_actor uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare q record;
begin
  for q in select * from public.order_queues where order_id = p_order and status = 'waiting' for update loop
    update public.order_queues set status = 'confirmed', confirmed_at = now() where id = q.id;
    insert into public.order_queue_events(queue_id, from_status, to_status, actor, note) values (q.id, 'waiting', 'confirmed', p_actor, 'Pembayaran diterima');
  end loop;
end $$;

-- Tandai lunas (internal, dipakai webhook & admin)
create or replace function public._mark_order_paid(p_order uuid, p_source text, p_note text, p_payment_type text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders; v_pay public.payments;
begin
  select * into o from public.orders where id = p_order for update;
  select * into v_pay from public.payments where order_id = p_order for update;
  if v_pay.status = 'paid' then return; end if;
  update public.payments set status = 'paid', paid_at = now(), verified_at = now(), verified_by = auth.uid(),
         payment_type = coalesce(p_payment_type, payment_type), failure_reason = null, rejected_reason = null
  where id = v_pay.id;
  insert into public.payment_events(payment_id, source, status, gateway_order_id, payload)
  values (v_pay.id, p_source, 'paid', v_pay.gateway_order_id, jsonb_build_object('note', p_note));
  if o.promo_id is not null then update public.promotions set used_count = used_count + 1 where id = o.promo_id; end if;
  if o.status = 'dibatalkan' then
    perform public._notify('admin', o.id, 'payment_after_cancel', 'Perlu refund: ' || o.order_code, 'Pembayaran masuk untuk pesanan yang sudah dibatalkan.');
    return;
  end if;
  perform set_config('minchii.event_note', coalesce(p_note, 'Pembayaran berhasil'), true);
  update public.orders set status = 'pesanan_diterima', paid_at = now() where id = o.id;
  perform public._queues_confirm(o.id, auth.uid());
end $$;

-- ---------- Payment gateway (HANYA service_role: dipanggil API route server) ----------
create or replace function public.gateway_payment_context(p_code text, p_wa_last4 text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o public.orders; v_pay public.payments; s public.store_settings;
begin
  select * into o from public.orders where order_code = upper(btrim(coalesce(p_code,''))) and right(customer_whatsapp, 4) = coalesce(p_wa_last4,'');
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  select * into v_pay from public.payments where order_id = o.id;
  select * into s from public.store_settings where id = 1;
  if not o.is_v2 or o.payment_channel <> 'online' then raise exception 'Pesanan ini tidak memakai pembayaran online'; end if;
  if o.status <> 'menunggu_pembayaran' then raise exception 'Pesanan tidak dalam status menunggu pembayaran'; end if;
  if v_pay.status not in ('unpaid','pending','failed','expired') then raise exception 'Pembayaran tidak dapat dibuat (status %)', v_pay.status; end if;
  return jsonb_build_object(
    'order_id', o.id, 'order_code', o.order_code, 'amount', v_pay.amount, 'attempts', v_pay.attempts,
    'customer_name', o.customer_name, 'customer_whatsapp', o.customer_whatsapp, 'expiry_minutes', s.payment_expiry_minutes,
    'reuse_redirect_url', case when v_pay.status = 'pending' and v_pay.expires_at > now() + interval '2 minutes' then v_pay.redirect_url end,
    'items', (select jsonb_agg(jsonb_build_object('name', left(oi.product_name, 50), 'price', oi.unit_price, 'quantity', oi.quantity))
              from public.order_items oi where oi.order_id = o.id),
    'fees', jsonb_build_object('service', o.service_fee, 'extra', o.extra_fee, 'delivery', o.delivery_fee, 'discount', o.discount)
  );
end $$;

create or replace function public.gateway_attach(p_order_id uuid, p_gateway_order_id text, p_token text, p_redirect_url text, p_expires_at timestamptz) returns void
language plpgsql volatile security definer set search_path = public as $$
declare v_pay public.payments;
begin
  select * into v_pay from public.payments where order_id = p_order_id for update;
  update public.payments set gateway_order_id = p_gateway_order_id, snap_token = p_token, redirect_url = p_redirect_url,
         expires_at = p_expires_at, status = 'pending', attempts = attempts + 1, failure_reason = null, provider = 'midtrans'
  where id = v_pay.id;
  insert into public.payment_events(payment_id, source, status, gateway_order_id, payload)
  values (v_pay.id, 'create', 'pending', p_gateway_order_id, jsonb_build_object('redirect_url', p_redirect_url, 'expires_at', p_expires_at));
end $$;

-- Terapkan notifikasi Midtrans (sudah diverifikasi signature-nya oleh API route). Idempoten.
create or replace function public.gateway_apply(p_gateway_order_id text, p_transaction_status text, p_fraud_status text,
                                                p_payment_type text, p_gross_amount numeric, p_payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_pid uuid; v_pay public.payments; v_current boolean; v_new text;
begin
  select payment_id into v_pid from public.payment_events where gateway_order_id = p_gateway_order_id and source = 'create' limit 1;
  if v_pid is null then return jsonb_build_object('result', 'unknown_order'); end if;
  select * into v_pay from public.payments where id = v_pid for update;
  insert into public.payment_events(payment_id, source, status, gateway_order_id, payload)
  values (v_pid, 'webhook', coalesce(p_transaction_status,'?'), p_gateway_order_id, p_payload);
  v_current := v_pay.gateway_order_id = p_gateway_order_id;

  v_new := case
    when p_transaction_status = 'settlement' then 'paid'
    when p_transaction_status = 'capture' and coalesce(p_fraud_status,'accept') = 'accept' then 'paid'
    when p_transaction_status = 'capture' then 'pending'
    when p_transaction_status = 'pending' then 'pending'
    when p_transaction_status in ('deny','cancel','failure') then 'failed'
    when p_transaction_status = 'expire' then 'expired'
    when p_transaction_status in ('refund','partial_refund') then 'refunded'
    else null end;
  if v_new is null then return jsonb_build_object('result', 'ignored'); end if;

  if v_new = 'paid' then
    if round(p_gross_amount)::int <> v_pay.amount then
      update public.payments set failure_reason = 'Nominal webhook tidak sesuai (' || p_gross_amount || ')' where id = v_pid;
      perform public._notify('admin', v_pay.order_id, 'payment_mismatch', 'Cek pembayaran: nominal tidak sesuai', p_gateway_order_id);
      return jsonb_build_object('result', 'amount_mismatch');
    end if;
    perform public._mark_order_paid(v_pay.order_id, 'webhook', 'Pembayaran online terverifikasi (webhook)', p_payment_type);
    return jsonb_build_object('result', 'paid');
  end if;
  if v_pay.status = 'paid' and v_new <> 'refunded' then return jsonb_build_object('result', 'already_paid'); end if;
  if not v_current and v_new <> 'refunded' then return jsonb_build_object('result', 'stale_attempt'); end if;
  update public.payments set status = v_new::public.payment_status, payment_type = coalesce(p_payment_type, payment_type),
         failure_reason = case when v_new in ('failed','expired') then 'Midtrans: ' || p_transaction_status else failure_reason end
  where id = v_pid;
  return jsonb_build_object('result', v_new);
end $$;

create or replace function public.expire_stale_payments() returns int
language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is not null and not public.is_admin('staff') then raise exception 'Akses ditolak'; end if;
  update public.payments set status = 'expired', failure_reason = 'Melewati batas waktu pembayaran'
  where channel = 'online' and status = 'pending' and expires_at < now() - interval '5 minutes';
  get diagnostics n = row_count;
  return n;
end $$;

-- WhatsApp dispatch (service_role)
create or replace function public.notifications_claim_wa(p_limit int default 20) returns setof public.notifications
language plpgsql volatile security definer set search_path = public as $$
begin
  return query
  update public.notifications n set wa_attempts = n.wa_attempts + 1
  where n.id in (select id from public.notifications where wa_status = 'pending' and wa_attempts < 3
                 order by created_at limit least(greatest(p_limit,1), 100) for update skip locked)
  returning n.*;
end $$;

create or replace function public.notifications_mark_wa(p_id uuid, p_ok boolean, p_error text) returns void
language sql volatile security definer set search_path = public as $$
  update public.notifications set wa_status = case when p_ok then 'sent' when wa_attempts >= 3 then 'failed' else 'pending' end,
         wa_error = case when p_ok then null else left(p_error, 300) end, sent_at = case when p_ok then now() end
  where id = p_id
$$;

-- =====================================================================
-- RPC ADMIN v2
-- =====================================================================
create or replace function public.admin_get_order_v2(p_order_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin perform public.require_admin('staff'); return public._order_payload_v2(p_order_id, true); end $$;

create or replace function public.admin_confirm_order(p_order_id uuid, p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders;
begin
  perform public.require_admin('staff');
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.status <> 'menunggu_konfirmasi' then raise exception 'Pesanan tidak menunggu konfirmasi (status: %)', o.status; end if;
  perform set_config('minchii.event_note', coalesce(nullif(btrim(p_note),''), 'Dikonfirmasi admin, instruksi pembayaran dikirim'), true);
  update public.orders set status = 'menunggu_pembayaran', confirmed_at = now() where id = o.id;
  return public._order_payload_v2(o.id, true);
end $$;

create or replace function public.admin_mark_paid(p_order_id uuid, p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders; v_pay public.payments;
begin
  perform public.require_admin('staff');
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  select * into v_pay from public.payments where order_id = o.id;
  if v_pay.status = 'paid' then raise exception 'Pesanan sudah lunas'; end if;
  if o.status not in ('menunggu_konfirmasi','menunggu_pembayaran','menunggu_verifikasi') then raise exception 'Status pesanan tidak sesuai (%)', o.status; end if;
  if o.payment_channel = 'online' then
    if not public.is_admin('admin') then raise exception 'Pembayaran online diverifikasi otomatis lewat webhook. Override manual hanya untuk admin/owner.'; end if;
    if char_length(btrim(coalesce(p_note,''))) < 5 then raise exception 'Isi catatan bukti verifikasi manual (min. 5 karakter)'; end if;
  end if;
  if o.status = 'menunggu_konfirmasi' then update public.orders set confirmed_at = now() where id = o.id; end if;
  perform public._mark_order_paid(o.id, 'admin', coalesce(nullif(btrim(p_note),''), 'Pembayaran diverifikasi manual oleh admin'), 'manual');
  return public._order_payload_v2(o.id, true);
end $$;

create or replace function public.admin_payment_failed(p_order_id uuid, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_pay public.payments;
begin
  perform public.require_admin('staff');
  if char_length(btrim(coalesce(p_reason,''))) < 3 then raise exception 'Isi alasan'; end if;
  select * into v_pay from public.payments where order_id = p_order_id for update;
  if v_pay.status = 'paid' then raise exception 'Pembayaran sudah lunas'; end if;
  update public.payments set status = 'failed', failure_reason = btrim(p_reason) where id = v_pay.id;
  insert into public.payment_events(payment_id, source, status, payload) values (v_pay.id, 'admin', 'failed', jsonb_build_object('reason', btrim(p_reason)));
  return public._order_payload_v2(p_order_id, true);
end $$;

create or replace function public.admin_set_queue_state(p_queue_id uuid, p_status public.queue_state, p_note text default null) returns void
language plpgsql volatile security definer set search_path = public as $$
declare q public.order_queues; o public.orders; v_pay text;
begin
  perform public.require_admin('staff');
  select * into q from public.order_queues where id = p_queue_id for update;
  if not found then raise exception 'Antrean tidak ditemukan'; end if;
  select * into o from public.orders where id = q.order_id;
  select status::text into v_pay from public.payments where order_id = o.id;
  if o.status = 'dibatalkan' then raise exception 'Pesanan sudah dibatalkan'; end if;
  if p_status = 'cancelled' then raise exception 'Gunakan Batalkan pesanan untuk membatalkan'; end if;
  if p_status in ('confirmed','processing','ready','completed') and v_pay <> 'paid' then
    raise exception 'Pembayaran pesanan % belum lunas', o.order_code;
  end if;
  if q.status = p_status then return; end if;
  update public.order_queues set status = p_status,
    confirmed_at = case when p_status = 'confirmed' then coalesce(confirmed_at, now()) else confirmed_at end,
    processing_at = case when p_status = 'processing' then coalesce(processing_at, now()) else processing_at end,
    ready_at = case when p_status = 'ready' then coalesce(ready_at, now()) else ready_at end,
    completed_at = case when p_status = 'completed' then now() else null end
  where id = q.id;
  insert into public.order_queue_events(queue_id, from_status, to_status, actor, note) values (q.id, q.status, p_status, auth.uid(), nullif(btrim(p_note),''));
  perform public._sync_order_v2(q.order_id);
end $$;

create or replace function public.admin_set_order_status_v2(p_order_id uuid, p_status public.order_status, p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders; v_pay text; v_q public.queue_state; q record;
begin
  perform public.require_admin('staff');
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  select status::text into v_pay from public.payments where order_id = o.id;
  if o.status = 'dibatalkan' then raise exception 'Pesanan sudah dibatalkan'; end if;
  if p_status not in ('pesanan_diterima','sedang_diproses','siap_diambil','sedang_dikirim','selesai') then
    raise exception 'Gunakan tombol konfirmasi/pembayaran/batal untuk status ini';
  end if;
  if v_pay <> 'paid' then raise exception 'Pembayaran belum lunas'; end if;
  if p_status = 'sedang_dikirim' and o.fulfillment <> 'delivery' then raise exception 'Status dikirim hanya untuk pesanan delivery'; end if;
  perform set_config('minchii.event_note', coalesce(nullif(btrim(p_note),''), ''), true);
  update public.orders set status = p_status, completed_at = case when p_status = 'selesai' then now() else null end where id = o.id;
  v_q := case p_status when 'pesanan_diterima' then 'confirmed' when 'sedang_diproses' then 'processing'
                       when 'siap_diambil' then 'ready' when 'sedang_dikirim' then 'ready' when 'selesai' then 'completed' end;
  for q in select * from public.order_queues where order_id = o.id and status <> 'cancelled' and status <> v_q loop
    update public.order_queues set status = v_q,
      processing_at = case when v_q in ('processing','ready','completed') then coalesce(processing_at, now()) else processing_at end,
      ready_at = case when v_q in ('ready','completed') then coalesce(ready_at, now()) else ready_at end,
      completed_at = case when v_q = 'completed' then now() else null end
    where id = q.id;
    insert into public.order_queue_events(queue_id, from_status, to_status, actor, note) values (q.id, q.status, v_q, auth.uid(), 'Ikut status pesanan');
  end loop;
  return public._order_payload_v2(o.id, true);
end $$;

create or replace function public.admin_cancel_order_v2(p_order_id uuid, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o public.orders; q record;
begin
  perform public.require_admin('staff');
  if char_length(btrim(coalesce(p_reason,''))) < 3 then raise exception 'Alasan pembatalan wajib diisi'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.status in ('dibatalkan','selesai') then raise exception 'Pesanan tidak dapat dibatalkan (status: %)', o.status; end if;
  if o.status in ('sedang_diproses','siap_diambil','sedang_dikirim') and not public.is_admin('admin') then
    raise exception 'Pesanan yang sudah diproses hanya bisa dibatalkan oleh admin/owner';
  end if;
  perform set_config('minchii.event_note', btrim(p_reason), true);
  update public.orders set status = 'dibatalkan', cancel_reason = btrim(p_reason) where id = o.id;
  for q in select * from public.order_queues where order_id = o.id and status not in ('completed','cancelled') loop
    update public.order_queues set status = 'cancelled', cancelled_at = now() where id = q.id;
    insert into public.order_queue_events(queue_id, from_status, to_status, actor, note) values (q.id, q.status, 'cancelled', auth.uid(), btrim(p_reason));
  end loop;
  update public.payments set status = 'cancelled' where order_id = o.id and status in ('unpaid','pending','failed','expired','waiting_verification');
  return public._order_payload_v2(o.id, true);
end $$;

-- Daftar antrean (Queue Management)
create or replace function public.admin_queue_list(p_date date default null, p_brand uuid default null, p_outlet uuid default null,
                                                   p_status text default null, p_q text default null, p_include_history boolean default false) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_pat text := '%' || replace(btrim(coalesce(p_q,'')), '%', '') || '%';
begin
  perform public.require_admin('staff');
  return coalesce((select jsonb_agg(r order by r->>'queue_date' desc, r->>'outlet_name', (r->>'seq')::int) from (
    select jsonb_build_object(
      'id', q.id, 'queue_number', q.queue_number, 'seq', q.seq, 'queue_date', q.queue_date, 'status', q.status,
      'order_id', o.id, 'order_code', o.order_code, 'sub_code', so.sub_code,
      'customer_name', o.customer_name, 'customer_whatsapp', o.customer_whatsapp, 'customer_location', o.customer_location,
      'brand_id', b.id, 'brand_name', b.name, 'brand_color', b.color,
      'outlet_id', ot.id, 'outlet_name', ot.name, 'outlet_city', ot.city,
      'items', (select string_agg(oi.quantity || '× ' || oi.product_name || coalesce(' (' || nullif(oi.options_text,'') || ')', ''), '; ' order by oi.created_at)
                from public.order_items oi where oi.order_outlet_id = so.id),
      'ordered_at', o.created_at, 'fulfillment', o.fulfillment, 'notes', o.notes,
      'pickup_time', o.pickup_time, 'order_status', o.status,
      'payment_status', (select p.status from public.payments p where p.order_id = o.id)
    ) as r
    from public.order_queues q
    join public.order_outlets so on so.id = q.order_outlet_id
    join public.orders o on o.id = q.order_id
    join public.brands b on b.id = q.brand_id
    join public.outlets ot on ot.id = q.outlet_id
    where (p_date is null or q.queue_date = p_date)
      and (p_brand is null or q.brand_id = p_brand) and (p_outlet is null or q.outlet_id = p_outlet)
      and (p_status is null or p_status = '' or q.status::text = p_status)
      and (p_include_history or p_date is not null or q.status not in ('completed','cancelled'))
      and (btrim(coalesce(p_q,'')) = '' or o.customer_name ilike v_pat or o.order_code ilike v_pat or so.sub_code ilike v_pat or q.queue_number ilike v_pat)
    limit 500) t), '[]'::jsonb);
end $$;

create or replace function public.admin_queue_history(p_queue_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin('staff');
  return coalesce((select jsonb_agg(jsonb_build_object('from', e.from_status, 'to', e.to_status, 'note', e.note, 'at', e.created_at,
           'actor', (select display_name from public.admins a where a.user_id = e.actor)) order by e.created_at)
          from public.order_queue_events e where e.queue_id = p_queue_id), '[]'::jsonb);
end $$;

-- Overview dengan filter tanggal & brand
create or replace function public.admin_overview_v2(p_from date default null, p_to date default null, p_brand uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tz text; f date; t date;
begin
  perform public.require_admin('staff');
  select coalesce(timezone,'Asia/Jakarta') into tz from public.store_settings where id = 1;
  f := coalesce(p_from, public.local_today()); t := coalesce(p_to, public.local_today());
  return (
    with ord as (
      select o.*, (o.created_at at time zone tz)::date as d, p.status as pay_status,
             case when p_brand is null then o.total
                  else coalesce((select sum(so.total) from public.order_outlets so where so.order_id = o.id and so.brand_id = p_brand),
                                (select sum(oi.line_total) from public.order_items oi where oi.order_id = o.id and oi.brand_id = p_brand), 0) end as amt
      from public.orders o left join public.payments p on p.order_id = o.id
      where (o.created_at at time zone tz)::date between f and t
        and (p_brand is null or exists (select 1 from public.order_items oi where oi.order_id = o.id and oi.brand_id = p_brand))
    )
    select jsonb_build_object(
      'total_orders', (select count(*) from ord),
      'new_orders', (select count(*) from ord where status in ('menunggu_konfirmasi','menunggu_pembayaran','menunggu_verifikasi')),
      'processing', (select count(*) from ord where status in ('pembayaran_dikonfirmasi','pesanan_diterima','sedang_diproses','siap_diambil','sedang_dikirim')),
      'completed', (select count(*) from ord where status = 'selesai'),
      'cancelled', (select count(*) from ord where status = 'dibatalkan'),
      'payments_paid', (select count(*) from ord where pay_status = 'paid'),
      'payments_pending', (select count(*) from ord where pay_status in ('unpaid','pending','waiting_verification')),
      'transaction_total', (select coalesce(sum(amt),0) from ord where pay_status = 'paid'),
      'revenue', jsonb_build_object(
          'subtotal', (select coalesce(sum(subtotal),0) from ord where pay_status = 'paid' and p_brand is null),
          'service_fee', (select coalesce(sum(service_fee + extra_fee),0) from ord where pay_status = 'paid' and p_brand is null),
          'delivery_fee', (select coalesce(sum(delivery_fee),0) from ord where pay_status = 'paid' and p_brand is null),
          'discount', (select coalesce(sum(discount),0) from ord where pay_status = 'paid' and p_brand is null)),
      'active_queue', (select count(*) from public.order_queues q where q.queue_date = public.local_today()
                        and q.status in ('waiting','confirmed','processing') and (p_brand is null or q.brand_id = p_brand)),
      'waiting_confirmation', (select count(*) from public.orders where status = 'menunggu_konfirmasi'),
      'daily', (select jsonb_agg(jsonb_build_object('date', g.d::date, 'revenue', coalesce(x.rev,0), 'orders', coalesce(x.cnt,0)) order by g.d)
                from generate_series(f, t, interval '1 day') g(d)
                left join (select d, sum(amt) filter (where pay_status = 'paid') rev, count(*) cnt from ord group by d) x on x.d = g.d::date),
      'recent', (select coalesce(jsonb_agg(z order by z.at desc), '[]'::jsonb) from (
                   select n.type, n.title, n.body, n.created_at as at, n.order_id, n.read_at from public.notifications n
                   where n.audience = 'admin' order by n.created_at desc limit 12) z)
    )
  );
end $$;

create or replace function public.admin_financial_report(p_from date, p_to date, p_brand uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tz text;
begin
  perform public.require_admin('admin');
  select coalesce(timezone,'Asia/Jakarta') into tz from public.store_settings where id = 1;
  return (
    with paid as (
      select o.*, (coalesce(o.paid_at, o.created_at) at time zone tz)::date as d, p.payment_type, p.channel
      from public.orders o join public.payments p on p.order_id = o.id
      where p.status = 'paid' and (coalesce(o.paid_at, o.created_at) at time zone tz)::date between p_from and p_to
        and (p_brand is null or exists (select 1 from public.order_items oi where oi.order_id = o.id and oi.brand_id = p_brand))
    ), subs as (
      select so.*, b.name as brand_name from public.order_outlets so join paid on paid.id = so.order_id join public.brands b on b.id = so.brand_id
      where p_brand is null or so.brand_id = p_brand
    )
    select jsonb_build_object(
      'from', p_from, 'to', p_to,
      'totals', jsonb_build_object(
        'orders', (select count(*) from paid),
        'subtotal', (select coalesce(sum(subtotal),0) from subs),
        'service_fee', (select coalesce(sum(service_fee + extra_fee),0) from subs),
        'delivery_fee', (select coalesce(sum(delivery_fee),0) from subs),
        'discount', (select coalesce(sum(discount),0) from subs),
        'total', (select coalesce(sum(total),0) from subs),
        'legacy_total', (select coalesce(sum(total),0) from paid where not is_v2 and p_brand is null)),
      'daily', (select coalesce(jsonb_agg(x order by x->>'date'), '[]'::jsonb) from (
                 select jsonb_build_object('date', paid.d, 'orders', count(distinct paid.id),
                   'subtotal', coalesce(sum(s.subtotal),0), 'service_fee', coalesce(sum(s.service_fee + s.extra_fee),0),
                   'delivery_fee', coalesce(sum(s.delivery_fee),0), 'discount', coalesce(sum(s.discount),0), 'total', coalesce(sum(s.total),0)) as x
                 from paid left join subs s on s.order_id = paid.id group by paid.d) t),
      'by_brand', (select coalesce(jsonb_agg(jsonb_build_object('brand', brand_name, 'orders', n, 'total', tot, 'service_fee', svc) order by tot desc), '[]'::jsonb)
                   from (select brand_name, count(*) n, sum(total) tot, sum(service_fee + extra_fee) svc from subs group by brand_name) b),
      'by_channel', (select coalesce(jsonb_agg(jsonb_build_object('channel', channel, 'payment_type', coalesce(payment_type,'manual'), 'orders', n, 'total', tot)), '[]'::jsonb)
                     from (select channel, payment_type, count(*) n, sum(total) tot from paid group by channel, payment_type) c)
    )
  );
end $$;

create or replace function public.admin_customers(p_q text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_pat text := '%' || replace(btrim(coalesce(p_q,'')), '%', '') || '%';
begin
  perform public.require_admin('staff');
  return coalesce((select jsonb_agg(x order by x->>'last_order_at' desc nulls last) from (
    select jsonb_build_object('id', u.id, 'name', u.name, 'whatsapp', u.whatsapp, 'created_at', u.created_at, 'last_order_at', u.last_order_at,
      'orders', (select count(*) from public.orders o where o.user_id = u.id),
      'paid_total', (select coalesce(sum(o.total),0) from public.orders o join public.payments p on p.order_id = o.id where o.user_id = u.id and p.status = 'paid'),
      'last_order_code', (select o.order_code from public.orders o where o.user_id = u.id order by o.created_at desc limit 1)) as x
    from public.users u
    where btrim(coalesce(p_q,'')) = '' or u.name ilike v_pat or u.whatsapp ilike v_pat
    order by u.last_order_at desc nulls last limit 300) t), '[]'::jsonb);
end $$;

create or replace function public.admin_customer_orders(p_user_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin('staff');
  return coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'order_code', o.order_code, 'status', o.status, 'total', o.total,
            'created_at', o.created_at, 'fulfillment', o.fulfillment, 'payment_status', p.status,
            'brands', (select string_agg(distinct b.name, ', ') from public.order_items oi join public.brands b on b.id = oi.brand_id where oi.order_id = o.id))
            order by o.created_at desc)
          from public.orders o left join public.payments p on p.order_id = o.id where o.user_id = p_user_id), '[]'::jsonb);
end $$;

create or replace function public.deactivate_expired_secrets() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare a int; b int; c int; d date := public.local_today();
begin
  if not public.has_secret_access() then raise exception 'Akses ditolak' using errcode = '42501'; end if;
  update public.wifi_passwords set is_active = false where is_active and valid_date < d; get diagnostics a = row_count;
  update public.brand_passes set is_active = false where is_active and valid_until < d; get diagnostics b = row_count;
  update public.brand_information set is_active = false where is_active and valid_until < d; get diagnostics c = row_count;
  return jsonb_build_object('wifi', a, 'passes', b, 'info', c);
end $$;

create or replace function public.owner_set_admin_v2(p_email text, p_role public.admin_role, p_active boolean, p_display_name text, p_can_view_secrets boolean)
returns void language plpgsql volatile security definer set search_path = public, auth as $$
declare v_uid uuid;
begin
  perform public.owner_set_admin(p_email, p_role, p_active, p_display_name);
  select id into v_uid from auth.users where lower(email) = lower(btrim(p_email));
  update public.admins set can_view_secrets = coalesce(p_can_view_secrets, false) where user_id = v_uid;
end $$;

create or replace function public.owner_list_admins() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  perform public.require_admin('admin');
  return (select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'email', u.email, 'display_name', a.display_name,
            'role', a.role, 'is_active', a.is_active, 'can_view_secrets', a.can_view_secrets) order by a.created_at), '[]'::jsonb)
          from public.admins a join auth.users u on u.id = a.user_id);
end $$;

create or replace function public.my_admin_profile() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('user_id', a.user_id, 'display_name', a.display_name, 'role', a.role,
                            'can_view_secrets', public.has_secret_access())
  from public.admins a where a.user_id = auth.uid() and a.is_active
$$;

-- ---------- Trigger: log aktivitas admin ----------
create or replace function public.log_admin_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_old jsonb; v_new jsonb; v_id text; v_sens boolean; v_name text;
begin
  if auth.uid() is null then return coalesce(new, old); end if;
  v_old := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_new := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_id := coalesce(v_new->>'id', v_old->>'id', v_new->>'product_id', v_old->>'product_id', v_new->>'user_id', v_old->>'user_id');
  v_sens := tg_table_name in ('brand_information','brand_passes','wifi_passwords');
  select display_name into v_name from public.admins where user_id = auth.uid();
  insert into public.admin_activity_logs(actor, actor_name, action, table_name, record_id, summary, old_data, new_data, is_sensitive)
  values (auth.uid(), v_name, lower(tg_op), tg_table_name, v_id,
          coalesce(v_new->>'name', v_new->>'label', v_new->>'title', v_old->>'name', v_old->>'label', v_old->>'title', ''),
          v_old, v_new, v_sens);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['brands','products','product_categories','variant_groups','product_variants','outlets','outlet_products',
                           'shipping_fees','fee_rules','promotions','store_settings','brand_information','brand_passes','wifi_passwords','admins'] loop
    execute format('drop trigger if exists trg_admin_log on public.%I', t);
    execute format('create trigger trg_admin_log after insert or update or delete on public.%I for each row execute function public.log_admin_activity()', t);
  end loop;
end $$;

-- isi otomatis kolom pembuat/pengubah + brand Wi-Fi dari outlet
create or replace function public.trg_secret_meta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.created_by := coalesce(new.created_by, auth.uid()); end if;
  new.updated_by := auth.uid();
  if tg_table_name = 'wifi_passwords' then select brand_id into new.brand_id from public.outlets where id = new.outlet_id; end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['brand_information','brand_passes','wifi_passwords'] loop
    execute format('drop trigger if exists trg_secret_meta on public.%I', t);
    execute format('create trigger trg_secret_meta before insert or update on public.%I for each row execute function public.trg_secret_meta()', t);
  end loop;
end $$;

-- batas harga (mis. Tomoro) berlaku juga untuk harga per outlet
create or replace function public.guard_outlet_price() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_cap boolean; v_ref int; v_name text;
begin
  if new.price is null then return new; end if;
  select b.price_cap_enabled, p.reference_price, p.name into v_cap, v_ref, v_name
  from public.products p join public.brands b on b.id = p.brand_id where p.id = new.product_id;
  if coalesce(v_cap,false) and v_ref is not null and new.price > v_ref then
    raise exception 'Harga % di outlet (Rp%) tidak boleh melebihi harga referensi Rp%', v_name, new.price, v_ref;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists trg_guard_outlet_price on public.outlet_products;
create trigger trg_guard_outlet_price before insert or update on public.outlet_products
for each row execute function public.guard_outlet_price();

create or replace function public.trg_outlet_product_brand() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select brand_id from public.outlets where id = new.outlet_id) <> (select brand_id from public.products where id = new.product_id) then
    raise exception 'Produk dan outlet harus dari brand yang sama';
  end if;
  return new;
end $$;
drop trigger if exists trg_outlet_product_brand on public.outlet_products;
create trigger trg_outlet_product_brand before insert or update on public.outlet_products
for each row execute function public.trg_outlet_product_brand();
