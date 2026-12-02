const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const AdmZip = require('adm-zip');

const ROOT_DIR = process.cwd();
const DB_PATH = path.join(ROOT_DIR, 'caja_institucional.db');
const BACKUPS_DIR = path.join(ROOT_DIR, 'backups');
const CIERRES_ANUALES_DIR = path.join(BACKUPS_DIR, 'cierres_anuales');

const db = new DatabaseSync(DB_PATH);

function calcSHA256(filePath) {
    if (!fs.existsSync(filePath)) return null;
    const buf = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(buf).digest('hex');
}

console.log('Testing Cierre Anual logic...');
if (!fs.existsSync(CIERRES_ANUALES_DIR)) fs.mkdirSync(CIERRES_ANUALES_DIR, { recursive: true });

const stats = db.prepare(`
    SELECT 
        COALESCE(SUM(CASE WHEN tipo='Ingreso' AND estado='Pagado' THEN monto ELSE 0 END), 0) as total_ingresos,
        COALESCE(SUM(CASE WHEN tipo='Egreso' AND estado='Pagado' THEN monto ELSE 0 END), 0) as total_egresos,
        COUNT(*) as total_movimientos
    FROM movimientos WHERE anio = 2026 OR substr(fecha, 1, 4) = '2026'
`).get();

console.log('Stats 2026:', stats);
const estCount = db.prepare("SELECT COUNT(*) as c FROM estudiantes").get().c;
console.log('Total Estudiantes:', estCount);

const zip = new AdmZip();
zip.addFile('TEST.txt', Buffer.from('Test Cierre Anual 2026', 'utf-8'));
const testZipPath = path.join(CIERRES_ANUALES_DIR, 'test_cierre_2026.zip');
zip.writeZip(testZipPath);
console.log('Zip created successfully. Hash:', calcSHA256(testZipPath));
fs.unlinkSync(testZipPath);
console.log('Test passed successfully!');
