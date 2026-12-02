const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
for (let i = 5120; i < 5210; i++) {
    const l = lines[i];
    if (l.length < 150) {
        console.log(`${i+1}: ${l}`);
    } else {
        console.log(`${i+1}: [long line: ${l.substring(0, 50)}...]`);
    }
}
