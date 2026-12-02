const fs = require('fs');
const code = fs.readFileSync('server.js', 'utf8');
const lines = code.split('\n');
lines.forEach((l, i) => {
    if (l.includes("strftime('%Y', fecha)") || l.includes('strftime("%Y", fecha)')) {
        console.log((i+1) + ': ' + l.trim());
    }
});
