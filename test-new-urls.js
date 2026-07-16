const https = require('https');
const ids = [
  'photo-1603302576837-37561b2e2302',
  'photo-1588872657578-7efd1f1555ed',
  'photo-1542744094-3a31f103e35f',
  'photo-1484788913781-063dbbe0e1a6',
  'photo-1601049541289-9b1b7bbbfe19',
  'photo-1556228720-195a672e8a03',
  'photo-1570172619644-dfd03ed5d881',
  'photo-1580910051074-3eb694886505',
  'photo-1598327105666-5b89351aff97',
  'photo-1605236453806-6ff36851218e'
];

ids.forEach(id => {
  const url = `https://images.unsplash.com/${id}?w=300&h=300&fit=crop&q=80`;
  https.get(url, (res) => {
    console.log(`${id} -> status: ${res.statusCode}`);
  }).on('error', (err) => {
    console.error(err);
  });
});
