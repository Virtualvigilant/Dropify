const { createClient } = require('@supabase/supabase-js');
const url = 'https://cdeaizqvqxhdjyjdepox.supabase.co';
const fs = require('fs');
const path = require('path');
const envContent = fs.readFileSync(path.join(__dirname, '.env.local'), 'utf8');
const anonKeyMatch = envContent.match(/NEXT_PUBLIC_SUPABASE_ANON_KEY=(.*)/);
const anonKey = anonKeyMatch ? anonKeyMatch[1].trim() : '';

const supabase = createClient(url, anonKey);

async function check() {
  const { data, error } = await supabase.from('categories').select('name, slug');
  if (error) {
    console.error(error);
  } else {
    console.log(JSON.stringify(data, null, 2));
  }
}
check();
