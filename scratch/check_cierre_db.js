const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');

const dbPath = 'backups/cierres_anuales/caja_institucional_2026_CIERRE_OFICIAL.db';
const db = new DatabaseSync(dbPath);

const movs = db.prepare('SELECT * FROM movimientos ORDER BY id ASC').all();
console.log('Total movs in CIERRE_OFICIAL:', movs.length);

const sumMonto = db.prepare('SELECT SUM(monto) as s FROM movimientos').get().s;
console.log('Total sum monto in CIERRE_OFICIAL:', sumMonto);

const ests = db.prepare('SELECT * FROM estudiantes ORDER BY id ASC').all();
console.log('Total estudiantes in CIERRE_OFICIAL:', ests.length);

console.log('First 3 movs:', JSON.stringify(movs.slice(0, 3), null, 2));
console.log('Last 3 movs:', JSON.stringify(movs.slice(-3), null, 2));
