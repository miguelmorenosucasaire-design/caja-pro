const fs = require('fs');
const s = fs.readFileSync('server.js', 'utf8');
s.split('\n').forEach((l, i) => {
  if (l.includes('function generarLibroExcelActualizado') || l.includes('sheetEstudiantes') || l.includes("wb.Sheets['ESTUDIANTES']")) {
    console.log(`${i+1}: ${l.trim()}`);
  }
});
