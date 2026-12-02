const fs = require('fs');
const path = require('path');

const backupsDir = path.resolve('backups');
if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDbPath = path.join(backupsDir, `RESPALDO_COMPLETO_SEGURIDAD_INSTITUCIONAL_${timestamp}.db`);
const backupXlsxPath = path.join(backupsDir, `RESPALDO_COMPLETO_SEGURIDAD_INSTITUCIONAL_${timestamp}.xlsx`);

fs.copyFileSync('caja_institucional.db', backupDbPath);
fs.copyFileSync('CEPRO_Control_MICAELA_BASTIDAS_ACTUALIZADO.xlsx', backupXlsxPath);

console.log('✔ Respaldo completo de seguridad guardado en:');
console.log('  DB:', backupDbPath, `(${fs.statSync(backupDbPath).size} bytes)`);
console.log('  Excel:', backupXlsxPath, `(${fs.statSync(backupXlsxPath).size} bytes)`);
