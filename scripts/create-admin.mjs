#!/usr/bin/env node
/**
 * Membuat akun admin pertama (owner) dengan aman — dijalankan SEKALI di komputer kamu.
 * Password diketik saat diminta (tidak disimpan di kode/HTML/JS frontend).
 *
 *   1. Isi .env.local: NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY
 *   2. npm run create-admin
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'node:fs';
import readline from 'node:readline';

for (const f of ['.env.local', '.env']) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error('✗ Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local'); process.exit(1); }

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((r) => rl.question(q, r));
const askHidden = (q) => new Promise((resolve) => {
  process.stdout.write(q);
  const stdin = process.stdin;
  let value = '';
  const onData = (buf) => {
    const s = buf.toString();
    if (s === '\r' || s === '\n' || s === '\r\n') { stdin.removeListener('data', onData); stdin.setRawMode?.(false); process.stdout.write('\n'); resolve(value); }
    else if (s === '\u0003') process.exit(1);
    else if (s === '\u007f') value = value.slice(0, -1);
    else value += s;
  };
  stdin.setRawMode?.(true); stdin.resume(); stdin.on('data', onData);
});

const email = (await ask('Email admin: ')).trim();
const name = (await ask('Nama tampilan [Dhea]: ')).trim() || 'Dhea';
rl.pause();
const password = await askHidden('Password (min 10 karakter): ');
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { console.error('✗ Email tidak valid'); process.exit(1); }
if (password.length < 10) { console.error('✗ Password minimal 10 karakter'); process.exit(1); }

const sb = createClient(url, key, { auth: { persistSession: false } });
let userId;
const created = await sb.auth.admin.createUser({ email, password, email_confirm: true });
if (created.error) {
  if (!/already|registered|exists/i.test(created.error.message)) { console.error('✗', created.error.message); process.exit(1); }
  const { data } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
  userId = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
  console.log('• Akun sudah ada, dijadikan owner.');
} else userId = created.data.user.id;

const { error } = await sb.from('admins').upsert({ user_id: userId, role: 'owner', is_active: true, display_name: name });
if (error) { console.error('✗', error.message); process.exit(1); }
console.log(`✓ ${email} sekarang owner. Login di /admin/login`);
process.exit(0);
