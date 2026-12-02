const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();

for (const t of tables) {
    const cols = db.prepare(`PRAGMA table_info("${t.name}")`).all();
    console.log(`Table: ${t.name} (${cols.length} cols)`);
    console.log('  ' + cols.map(c => c.name + (c.pk ? ' [PK]' : '')).join(', '));
}

const config = db.prepare("SELECT * FROM configuracion").all();
console.log('\nConfiguracion rows:');
console.log(config);

const movCount = db.prepare("SELECT COUNT(*) as count FROM movimientos").get();
const estCount = db.prepare("SELECT COUNT(*) as count FROM estudiantes").get();
console.log(`\nTotals: movimientos = ${movCount.count}, estudiantes = ${estCount.count}`);

const resAnios = db.prepare(`SELECT DISTINCT substr(fecha, 1, 4) as anio, COUNT(*) as cant, SUM(CASE WHEN tipo='Ingreso' THEN monto ELSE 0 END) as ingresos, SUM(CASE WHEN tipo='Egreso' THEN monto ELSE 0 END) as egresos FROM movimientos GROUP BY anio`).all();
console.log('\nMovimientos by year:', resAnios);
