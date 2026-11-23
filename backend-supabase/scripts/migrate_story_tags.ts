import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';

// Load env variables (Supabase URL & service role key should be set in CI/local env)
const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function ensureTag(name: string): Promise<string> {
  // Trim & lower case for consistency
  const cleanName = name.trim();
  const { data, error } = await supabase
    .from('tags')
    .select('id')
    .eq('name', cleanName)
    .single();
  if (error && error.code !== 'PGRST116') { // no row
    console.error('Error fetching tag', error);
    throw error;
  }
  if (data) return data.id as string;
  // Insert new tag if not exist
  const { data: insertData, error: insertErr } = await supabase
    .from('tags')
    .insert({ name: cleanName })
    .select('id')
    .single();
  if (insertErr) {
    console.error('Error inserting tag', insertErr);
    throw insertErr;
  }
  return insertData.id as string;
}

async function migrateStoryTags() {
  const { data: stories, error } = await supabase
    .from('stories')
    .select('id, tags')
    .neq('tags', null);
  if (error) {
    console.error('Failed to fetch stories', error);
    process.exit(1);
  }
  for (const story of stories) {
    const rawTags = (story as any).tags as string;
    if (!rawTags) continue;
    const tagNames = rawTags.split(',').map(t => t.trim()).filter(Boolean);
    for (const tagName of tagNames) {
      try {
        const tagId = await ensureTag(tagName);
        // Insert into story_tags, ignore duplicates
        await supabase
          .from('story_tags')
          .insert({ story_id: story.id, tag_id: tagId })
          .onConflict('story_id,tag_id')
          .ignore();
      } catch (e) {
        console.error(`Failed processing tag '${tagName}' for story ${story.id}`, e);
      }
    }
  }
  console.log('Story tag migration completed');
}

(async () => {
  try {
    await migrateStoryTags();
  } catch (e) {
    console.error('Migration failed', e);
    process.exit(1);
  }
})();
