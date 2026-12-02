const fs = require('fs');

const csvText = fs.readFileSync('scratch/analizar_csv_601_852.js', 'utf8');
const match = csvText.match(/const rawCsv = `([\s\S]*?)`;/);
const rawCsv = match[1];

function parseCSVLine(line) {
    const res = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') inQuotes = !inQuotes;
        else if (c === ',' && !inQuotes) { res.push(cur.trim()); cur = ''; }
        else cur += c;
    }
    res.push(cur.trim());
    return res;
}

function cleanStudentName(raw) {
    if (!raw) return '';
    let s = raw.trim();
    if (['ANULADO', 'NO EXISTE BOLETA', 'SIN REGISTRO (EN BLANCO)'].includes(s.toUpperCase())) return s;
    if (s.includes('I.E.S.')) return s;
    if (s.includes(',')) {
        const parts = s.split(',');
        const ape = parts[0].trim();
        const nom = parts.slice(1).join(' ').trim();
        return `${nom} ${ape}`.replace(/\s+/g, ' ');
    }
    return s.replace(/\s+/g, ' ');
}

function norm(s) {
    return (s || '').toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

const rows = rawCsv.split('\n').filter(Boolean).map(parseCSVLine);

// Merge by DNI first, then check names without DNI against existing students
const students = []; // { key, nombre, dnis: Set, cels: Set, recibos: [] }

for (const c of rows) {
    const num = c[0];
    const fecha = c[1] || 'N/A';
    const rawNom = c[2] || '';
    const prog = c[3] || '';
    const monto = parseFloat(c[4]) || 0;
    const mod = c[5] || '';
    const turno = c[6] || '';
    const dni = (c[7] || '').trim();
    const cel = (c[8] || '').trim();
    const obs = c[9] || '';

    if (!rawNom || ['ANULADO', 'NO EXISTE BOLETA'].includes(rawNom.toUpperCase())) continue;
    if (rawNom.includes('I.E.S.')) continue; // Institución

    const nombre = cleanStudentName(rawNom);
    const nKey = norm(nombre);

    let found = null;
    if (dni && dni.length >= 6) {
        found = students.find(st => st.dnis.has(dni));
    }
    if (!found) {
        found = students.find(st => norm(st.nombre) === nKey);
    }
    // Check fuzzy/abbreviated match (like "Hilasaca Colqueh." vs "Hilasaca Colquehuanca" or "Ruben Ramirez Apaza" vs "Ruben Jobel Ramirez Apaza" or "Cantuta" vs "Catunta")
    if (!found) {
        const words = nKey.split(' ');
        found = students.find(st => {
            const stWords = norm(st.nombre).split(' ');
            // Same first name & last name
            if (words.length >= 2 && stWords.length >= 2 && words[0] === stWords[0] && words[words.length - 1] === stWords[stWords.length - 1]) {
                // check if one has same second-last or middle overlap
                if (words.some(w => w.length > 3 && stWords.includes(w) && w !== words[0])) return true;
            }
            return false;
        });
    }

    if (!found) {
        found = { nombre, dnis: new Set(), cels: new Set(), recibos: [], programas: new Set() };
        students.push(found);
    } else {
        // Keep fuller name (prefer without abbreviations/dots)
        if (nombre.length > found.nombre.length && !nombre.includes('.')) {
            found.nombre = nombre;
        }
    }
    if (dni) found.dnis.add(dni);
    if (cel) found.cels.add(cel);
    found.recibos.push({ num, fecha, monto, prog, mod, obs });
    found.programas.add(prog);
}

console.log('Total estudiantes únicos consolidados:', students.length);
const cont = students.filter(s => s.recibos.length > 1);
console.log('Estudiantes continuantes (2+ recibos):', cont.length);
cont.forEach(s => {
    console.log(` - ${s.nombre} | DNI: ${Array.from(s.dnis).join('/')} | ${s.recibos.length} recibos: [${s.recibos.map(r => r.num).join(', ')}]`);
});
