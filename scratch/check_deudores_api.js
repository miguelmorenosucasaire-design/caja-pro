const fs = require('fs');
const code = fs.readFileSync('server.js', 'utf8');
const lines = code.split('\n');
for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("pathname === '/api/deudores'")) {
        console.log(lines.slice(i, i + 35).join('\n'));
        break;
    }
}
