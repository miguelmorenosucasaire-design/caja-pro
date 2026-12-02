const fs = require('fs');

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
console.log('Dependencies:', Object.keys(pkg.dependencies || {}));
console.log('DevDependencies:', Object.keys(pkg.devDependencies || {}));

// Check if edge or chrome is installed on Windows
const paths = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
];

paths.forEach(p => {
  if (fs.existsSync(p)) console.log('Found browser:', p);
});
