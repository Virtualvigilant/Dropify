const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const url = 'https://cdeaizqvqxhdjyjdepox.supabase.co';
const envContent = fs.readFileSync(path.join(__dirname, '.env.local'), 'utf8');
const keyMatch = envContent.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/);
const serviceRoleKey = keyMatch ? keyMatch[1].trim() : '';

const supabase = createClient(url, serviceRoleKey);

const requiredCategories = [
  { name: 'Earphones', slug: 'earphones' },
  { name: 'Men Shoes', slug: 'men-shoes' },
  { name: 'Personal Care', slug: 'personal-care' },
  { name: 'Women Bags', slug: 'women-bags' },
  { name: 'Appliances', slug: 'appliances' },
  { name: 'Phones', slug: 'phones' },
  { name: 'Women Accessories', slug: 'women-accessories' },
  { name: 'Kitchen', slug: 'kitchen' },
  { name: 'Refurbished Phones', slug: 'refurbished-phones' },
  { name: 'Laptops & Tablets', slug: 'laptops-tablets' },
  { name: 'Smartwatches', slug: 'smartwatches' },
  { name: 'Beauty', slug: 'beauty' },
  { name: 'Home', slug: 'home' },
  { name: 'Health Care', slug: 'health-care' },
  { name: 'TVs', slug: 'tvs' },
  { name: 'Wigs and Tools', slug: 'wigs-and-tools' },
  { name: 'Women Shoes', slug: 'women-shoes' },
  { name: 'Women Clothes', slug: 'women-clothes' },
  { name: 'Men Accessories', slug: 'men-accessories' },
  { name: 'Men Clothes', slug: 'men-clothes' }
];

async function seed() {
  console.log('Fetching existing categories...');
  const { data: existing, error: getError } = await supabase.from('categories').select('*');
  if (getError) {
    console.error('Error fetching:', getError);
    return;
  }
  
  console.log(`Found ${existing.length} existing categories.`);
  const existingSlugs = existing.map(c => c.slug);
  const toInsert = requiredCategories.filter(rc => !existingSlugs.includes(rc.slug));
  
  if (toInsert.length > 0) {
    console.log(`Inserting ${toInsert.length} new categories...`);
    const { data: inserted, error: insertError } = await supabase.from('categories').insert(toInsert).select();
    if (insertError) {
      console.error('Error inserting:', insertError);
    } else {
      console.log('Inserted categories:', inserted);
    }
  } else {
    console.log('All categories already exist.');
  }

  // Also print all categories in the database now
  const { data: allCats } = await supabase.from('categories').select('*').order('name');
  console.log('All categories in DB now:');
  console.log(allCats);
}

seed();
