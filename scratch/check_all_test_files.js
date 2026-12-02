const fs = require('fs');

const testFiles = [
  'tests/verify_baseline.js',
  'tests/audit_database.js',
  'tests/audit_all_endpoints.js',
  'tests/audit_mutations.js',
  'tests/audit_excel_sync.js',
  'tests/audit_navigation_sections.js',
  'tests/audit_frontend_actions.js',
  'tests/run_100_percent_tests.js',
  'orchestrate.js'
];

testFiles.forEach(tf => {
  if (fs.existsSync(tf)) {
    const c = fs.readFileSync(tf, 'utf8');
    const lines = c.split('\n');
    lines.forEach((l, i) => {
      if (l.includes('190') || l.includes('estCount') || l.includes('estudiantes.length')) {
        console.log(`${tf}:${i+1}: ${l.trim()}`);
      }
    });
  }
});
