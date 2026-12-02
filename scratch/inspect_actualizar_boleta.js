const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8').replace(/\r\n/g, '\n');
const lines = html.split('\n');

for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('function actualizarBoletaModalEnVivo')) {
        console.log('Found at line ' + (i+1));
        console.log(lines.slice(i, i + 65).join('\n'));
        break;
    }
}
