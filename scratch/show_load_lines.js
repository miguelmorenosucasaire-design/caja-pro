const fs = require('fs');
const lines = fs.readFileSync('templates/index.html', 'utf8').split('\n');

for (let i = 10100; i <= 10130; i++) {
    console.log(`${i}: ${lines[i]}`);
}
