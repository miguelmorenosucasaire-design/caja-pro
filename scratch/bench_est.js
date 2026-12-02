const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

console.time('N+1 approach (213 queries)');
const ests1 = db.prepare('SELECT * FROM estudiantes ORDER BY nombre ASC').all();
for (const e of ests1) {
  const movs = db.prepare("SELECT id FROM movimientos WHERE LOWER(nombre) = LOWER(?) AND rol = 'Estudiante'").all(e.nombre);
}
console.timeEnd('N+1 approach (213 queries)');

console.time('Single query approach (1 query)');
const ests2 = db.prepare('SELECT * FROM estudiantes ORDER BY nombre ASC').all();
const allMovs = db.prepare("SELECT id, LOWER(nombre) as norm_name FROM movimientos WHERE rol = 'Estudiante'").all();
const movsByEst = new Map();
for (const m of allMovs) {
  if (!movsByEst.has(m.norm_name)) movsByEst.set(m.norm_name, []);
  movsByEst.get(m.norm_name).push(m);
}
for (const e of ests2) {
  const movs = movsByEst.get(e.nombre.toLowerCase()) || [];
}
console.timeEnd('Single query approach (1 query)');
