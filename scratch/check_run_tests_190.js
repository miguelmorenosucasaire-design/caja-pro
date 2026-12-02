const fs = require('fs');
const lines = fs.readFileSync('tests/run_100_percent_tests.js', 'utf8').split('\n');
lines.forEach((l, i) => {
  if (l.includes('190') || l.includes('estudiantes') && l.includes('assert')) {
    console.log(`${i+1}: ${l.trim()}`);
  }
});
