const XLSX = require('xlsx');
const fs = require('fs');

// Check 19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx
const wb1 = XLSX.readFile('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx', { cellStyles: true });
console.log('Sheets in 19-NOV:', wb1.SheetNames);

const ws = wb1.Sheets['RECAUDOS  INGRESOS CETPRO MICAE'];
for (const cellAddress in ws) {
    if (cellAddress.startsWith('!')) continue;
    const cell = ws[cellAddress];
    if (cell.s) {
        console.log(`Cell ${cellAddress} has style:`, JSON.stringify(cell.s));
    }
}

// Let's also search for cells containing "Debe", "debe", "a cuenta", "A cuenta", or deudas
const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
rows.forEach((r, idx) => {
    const text = JSON.stringify(r);
    if (text.toLowerCase().includes('debe') || text.toLowerCase().includes('cuenta') || text.toLowerCase().includes('saldo') || text.toLowerCase().includes('rojo')) {
        console.log(`Row ${idx}:`, r);
    }
});
