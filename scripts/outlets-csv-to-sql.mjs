#!/usr/bin/env node
// Ubah CSV outlet menjadi SQL impor yang aman diulang (upsert berdasarkan brand + ref).
//
//   node scripts/outlets-csv-to-sql.mjs <brand-slug> <file.csv> > supabase/data/<brand>_outlets.sql
//
// Kolom CSV (baris pertama = header):
//   ref        kode unik outlet per brand (mis. "chagee-pik-avenue"). Wajib, jangan diubah setelah diimpor.
//   name, province, city, address   wajib
//   district, latitude, longitude, maps_url, info   opsional
//   hours      "10:00-22:00" (berlaku tiap hari) atau kosong
//   is_active  true/false (default true)
// Kolom boleh diisi dari Excel/Google Sheets: Simpan sebagai CSV UTF-8.
import { readFileSync } from 'node:fs'

const [slug, file] = process.argv.slice(2)
if (!slug || !file) { console.error('Pemakaian: node scripts/outlets-csv-to-sql.mjs <brand-slug> <file.csv>'); process.exit(1) }

function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false
  text = text.replace(/^﻿/, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(f); f = '' }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = '' }
    else if (c !== '\r') f += c
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row) }
  return rows.filter(r => r.some(x => x.trim() !== ''))
}
const sq = v => v == null || String(v).trim() === '' ? 'null' : `'${String(v).trim().replace(/'/g, "''")}'`
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? String(n) : 'null' }
const hours = v => {
  const m = /^(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})$/.exec((v || '').trim())
  if (!m) return `'{}'`
  const pad = t => t.padStart(5, '0')
  const d = { open: pad(m[1]), close: pad(m[2]), closed: false }
  return `'${JSON.stringify(Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(k => [k, d])))}'`
}

const [head, ...data] = parseCsv(readFileSync(file, 'utf8'))
const col = Object.fromEntries(head.map((h, i) => [h.trim(), i]))
for (const need of ['ref', 'name', 'province', 'city', 'address']) if (!(need in col)) { console.error('Kolom wajib tidak ada: ' + need); process.exit(1) }
const g = (r, k) => (k in col ? (r[col[k]] ?? '') : '')
const refs = new Set(); const vals = []
data.forEach((r, i) => {
  const ref = g(r, 'ref').trim()
  if (!ref || refs.has(ref)) { console.error(`Baris ${i + 2}: ref kosong atau dobel (${ref})`); process.exit(1) }
  refs.add(ref)
  for (const k of ['name', 'province', 'city', 'address']) if (g(r, k).trim().length < 2) { console.error(`Baris ${i + 2}: kolom ${k} kosong`); process.exit(1) }
  const active = !/^(false|0|no|tidak)$/i.test(g(r, 'is_active').trim())
  vals.push(`(${sq(ref)},${sq(g(r, 'name'))},${sq(g(r, 'province'))},${sq(g(r, 'city'))},${sq(g(r, 'district'))},${sq(g(r, 'address'))},${num(g(r, 'latitude'))},${num(g(r, 'longitude'))},${sq(g(r, 'maps_url'))},${hours(g(r, 'hours'))},${sq(g(r, 'info'))},${active},${(i + 1) * 10})`)
})
const SRC = 'csv-import'
console.log(`-- Impor outlet ${slug} (${vals.length} outlet) dari ${file}.
-- Dibuat oleh scripts/outlets-csv-to-sql.mjs. Aman dijalankan berulang (upsert berdasarkan ref).
-- Pengaturan admin (delivery, ongkir, antrean, menu & harga outlet) TIDAK ditimpa.
-- Jalankan SETELAH seed.sql dan migrasi 0010_outlet_source.sql.
begin;

create temp table _imp (ref text primary key, name text, province text, city text, district text, address text,
  latitude numeric(9,6), longitude numeric(9,6), maps_url text, operating_hours jsonb, info text, is_active boolean, sort_order int) on commit drop;
${vals.length ? 'insert into _imp values\n' + vals.join(',\n') + ';' : '-- (CSV masih kosong: isi dulu lalu jalankan ulang skrip ini)'}

do $$
declare v_brand uuid; v_new int; v_upd int;
begin
  select id into v_brand from public.brands where slug = ${sq(slug)};
  if v_brand is null then raise exception 'Brand ${slug} belum ada. Jalankan seed.sql dulu.'; end if;

  update public.outlets o set
    name = i.name, province = i.province, city = i.city, district = coalesce(i.district, o.district), address = i.address,
    latitude = coalesce(i.latitude, o.latitude), longitude = coalesce(i.longitude, o.longitude), maps_url = i.maps_url,
    operating_hours = case when i.operating_hours = '{}'::jsonb then o.operating_hours else i.operating_hours end,
    info = i.info, source_synced_at = now()
  from _imp i where o.brand_id = v_brand and o.source = '${SRC}' and o.source_ref = i.ref;
  get diagnostics v_upd = row_count;

  insert into public.outlets(brand_id, name, province, city, district, address, latitude, longitude, maps_url,
    operating_hours, info, is_active, accepts_pickup, accepts_delivery, sort_order, source, source_ref, source_synced_at)
  select v_brand, i.name, i.province, i.city, i.district, i.address, i.latitude, i.longitude, i.maps_url,
    i.operating_hours, i.info, i.is_active, true, false, i.sort_order, '${SRC}', i.ref, now()
  from _imp i
  where not exists (select 1 from public.outlets o where o.brand_id = v_brand and o.source = '${SRC}' and o.source_ref = i.ref);
  get diagnostics v_new = row_count;

  raise notice '${slug}: % outlet baru, % diperbarui', v_new, v_upd;
end $$;

commit;`)
