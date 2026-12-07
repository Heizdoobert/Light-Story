#!/usr/bin/env node
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');

const { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const roles = ['user', 'user', 'employee', 'admin', 'superadmin'];
const privateTables = ['bookmarks', 'reading_history'];
const runId = randomUUID();
const authOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
let checks = 0;

function unwrap(result, operation) {
  if (result.error) {
    throw new Error(`${operation} failed (${result.error.code || result.status || 'API error'})`);
  }
  return result.data;
}

function equal(actual, expected, message) {
  assert.deepEqual(actual, expected, message);
  checks++;
}

async function run() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Local Supabase URL, anonymous key and service role key are required');
  }
  const url = new URL(SUPABASE_URL);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('Disposable fixtures require a loopback Supabase URL');
  }
  const publicClient = () => createClient(url.href, SUPABASE_ANON_KEY, authOptions);
  const service = createClient(url.href, SUPABASE_SERVICE_ROLE_KEY, authOptions);
  const users = [];
  const accountIds = [];
  let storyCreated = false;
  try {
    unwrap(await service.from('stories').insert({ id: runId, title: `RLS fixture ${runId}`, author: 'Test' }), 'seed story');
    storyCreated = true;
    const chapter = unwrap(await service.from('chapters').insert({
      story_id: runId, chapter_number: 1, title: 'Test', content: 'Test', status: 'published',
      published_at: new Date().toISOString()
    }).select('id').single(), 'seed chapter');

    for (const [index, role] of roles.entries()) {
      const email = `rls-${runId}-${index}@example.test`;
      const password = randomUUID();
      const { user } = unwrap(await service.auth.admin.createUser({ email, password, email_confirm: true }), 'create fixture account');
      accountIds.push(user.id);
      const profile = unwrap(await service.from('profiles').update({ role }).eq('id', user.id).select('role').single(), 'assign fixture role');
      equal(profile.role, role, 'fixture profile role');
      const client = publicClient();
      const login = unwrap(await client.auth.signInWithPassword({ email, password }), 'sign in fixture account');
      equal(login.user.app_metadata.role, role, 'session application role');
      equal(login.user.id, user.id, 'session user ID');
      users.push({ id: user.id, client, role });
      for (const table of privateTables) {
        const row = { user_id: user.id, comic_id: runId };
        if (table === 'reading_history') row.chapter_id = chapter.id;
        const saved = unwrap(await client.from(table).insert(row).select('user_id').single(), `owner insert ${table}`);
        equal(saved.user_id, user.id, `${role} saved own ${table}`);
      }
    }

    let readerComment;
    for (const { id, role, client } of [...users, { role: 'anonymous', client: publicClient() }]) {
      const visible = unwrap(await client.from('chapters').select('id').eq('id', chapter.id), 'read published chapter');
      equal(visible, [{ id: chapter.id }], `${role} can read seeded published chapter`);
      for (const table of privateTables) {
        const rows = unwrap(await client.from(table).select('user_id').eq('comic_id', runId), `read ${table}`);
        equal(rows, id ? [{ user_id: id }] : [], `${role} sees only own ${table}`);
      }
      if (id) {
        const comment = unwrap(await client.from('comments').insert({
          story_id: runId, author_id: id, body: 'Fixture comment'
        }).select('id,author_id').single(), 'insert comment');
        equal(comment.author_id, id, `${role} posted comment`);
        readerComment ??= comment.id;
        if (role === 'admin' || role === 'superadmin') {
          const body = `Moderated by ${role}`;
          const changed = unwrap(await client.from('comments').update({ body }).eq('id', readerComment).select('body').single(), 'moderate comment');
          equal(changed.body, body, `${role} moderated reader comment`);
        }
      }
    }
  } finally {
    const cleanupErrors = [];
    if (storyCreated) {
      const { error } = await service.from('stories').delete().eq('id', runId);
      if (error) cleanupErrors.push('story');
    }
    for (const id of accountIds) {
      const { error } = await service.auth.admin.deleteUser(id);
      if (error) cleanupErrors.push('account');
    }
    if (cleanupErrors.length) throw new Error(`Cleanup failed for: ${cleanupErrors.join(', ')}`);
  }
  console.log(`${checks} assertions passed for anonymous access and ${roles.length} signed-in accounts; fixtures removed.`);
}

run().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
