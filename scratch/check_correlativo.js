const fs = require('fs');
const code = fs.readFileSync('server.js', 'utf8');
const lines = code.split('\n');
for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('correlativo') || lines[i].includes('siguienteComprobante') || lines[i].includes('siguiente_comprobante')) {
        console.log((i+1) + ': ' + lines[i].trim());
    }
}
