const fs = require('fs');
const html = fs.readFileSync('templates/index.html', 'utf8');
const lines = html.split('\n');
let inDashboard = false;
for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('id="section-dashboard"')) inDashboard = true;
    if (inDashboard && lines[i].includes('id="section-')) {
        if (!lines[i].includes('id="section-dashboard"')) inDashboard = false;
    }
    if (inDashboard) {
        if (lines[i].includes('S/.') || lines[i].includes('id="') || lines[i].includes('Saldo') || lines[i].includes('Ingreso')) {
            console.log((i+1) + ': ' + lines[i].trim());
        }
    }
}
