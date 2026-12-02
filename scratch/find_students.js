const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

const names = ['HUAMAN LAURA, Yenifer Meliza', 'HANCCO RAMOS, Braulio Alipio', 'NUÑEZ MAMANI, Yeny Erika'];
for (const n of names) {
  const row = db.prepare("SELECT * FROM estudiantes WHERE LOWER(nombre) LIKE ?").get(`%${n.toLowerCase()}%`);
  console.log(n, '->', row);
}
