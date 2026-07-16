const https = require('https');
const urls = [
  'https://images.unsplash.com/photo-1496181130204-7552cc14ac1a?w=300&h=300&fit=crop&q=80',
  'https://images.unsplash.com/photo-1608248597481-496100c80836?w=300&h=300&fit=crop&q=80',
  'https://images.unsplash.com/photo-1565849906461-0e443307986c?w=300&h=300&fit=crop&q=80'
];

urls.forEach(url => {
  https.get(url, (res) => {
    console.log(`${url} -> status: ${res.statusCode}`);
  }).on('error', (err) => {
    console.error(err);
  });
});
