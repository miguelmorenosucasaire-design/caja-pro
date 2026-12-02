const fs = require('fs');

const lines = fs.readFileSync('templates/index.html', 'utf8').split('\n');

for (let i = 12430; i <= 12520; i++) {
    console.log(`${i}: ${lines[i]}`);
}
