const fs = require('fs');

const code = fs.readFileSync('server.js', 'utf8');

const lines = code.split('\n');
lines.forEach((l, idx) => {
    if (l.includes('/api/backups') || l.includes('generarRespaldo')) {
        console.log(`Line ${idx+1}: ${l}`);
    }
});
