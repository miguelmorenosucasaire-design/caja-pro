const fs = require('fs');

const code = fs.readFileSync('server.js', 'utf8');

const postIdx = code.indexOf("req.method === 'POST' && req.url === '/api/movimientos'");
console.log('Found POST /api/movimientos at:', postIdx);

if (postIdx !== -1) {
    console.log(code.substring(postIdx, postIdx + 2000));
} else {
    // search for /api/movimientos
    const lines = code.split('\n');
    lines.forEach((l, idx) => {
        if (l.includes('/api/movimientos') && l.includes('POST')) {
            console.log(`Line ${idx+1}: ${l}`);
        }
    });
}
