const fs = require('fs');

const lines = fs.readFileSync('server.js', 'utf8').split('\n');

for (let i = 1865; i <= 1960; i++) {
    console.log(`${i}: ${lines[i]}`);
}
