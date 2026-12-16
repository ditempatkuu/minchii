-- =====================================================================
-- 0011 — Tampilkan harga asli (dicoret) di halaman pelanggan
-- products.reference_price dipakai sebagai "harga asli". Jika lebih besar
-- dari harga jual (price / harga outlet), website menampilkannya dicoret
-- di samping harga promo. Tidak mengubah tabel; hanya menambah field
-- 'reference_price' di JSON katalog publik. Aman dijalankan ulang.
-- =====================================================================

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
                    'price', coalesce(op.price, p.price), 'reference_price', p.reference_price,
                    'category_id', p.category_id, 'is_popular', p.is_popular,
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
              'reference_price', p.reference_price,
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
                   select jsonb_build_object('id', p.id, 'name', p.name, 'price', p.price, 'reference_price', p.reference_price,
                          'image_url', p.image_url, 'art_color', p.art_color,
                          'is_sample', p.is_sample, 'brand_slug', b.slug, 'brand_name', b.name, 'brand_color', b.color,
                          'category', c.name) as x
                   from public.products p join public.brands b on b.id = p.brand_id and b.is_active
                   left join public.product_categories c on c.id = p.category_id, q
                   where p.is_active and (p.name ilike q.pat or coalesce(p.description,'') ilike q.pat or coalesce(c.name,'') ilike q.pat)
                   order by b.sort_order, p.sort_order limit 40) s), '[]'::jsonb)
  )
  where char_length(btrim(coalesce(p_q,''))) >= 2
$$;

create or replace function public.popular_products(p_limit int default 8) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select p.id, p.name, p.price, p.reference_price, p.image_url, p.is_sample, p.art_color,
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
