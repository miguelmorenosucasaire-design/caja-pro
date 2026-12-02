const { DatabaseSync } = require('node:sqlite');
const dbDemo = new DatabaseSync('demo/caja_demo.db');

console.log('Demo movimientos with Yenifer or 706:');
console.log(dbDemo.prepare("SELECT * FROM movimientos WHERE comprobante LIKE '%706%' OR nombre LIKE '%Yenifer%'").all());

console.log('Demo estudiantes with Yenifer or 706:');
console.log(dbDemo.prepare("SELECT * FROM estudiantes WHERE nombre LIKE '%Yenifer%'").all());
