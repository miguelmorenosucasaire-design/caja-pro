const fs = require('fs');
const files = [
  'orchestrate.js',
  'tests/run_100_percent_tests.js',
  'tests/verify_baseline.js',
  'tests/audit_database.js',
  'tests/audit_excel_sync.js'
];

files.forEach(f => {
  if (fs.existsSync(f)) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((l, i) => {
      if (l.includes('190') || l.includes('total_estudiantes') || l.includes('continuantes')) {
        console.log(`${f}:${i+1}: ${l.trim()}`);
      }
    });
  }
});
