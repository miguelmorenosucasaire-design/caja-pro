const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('caja_institucional.db');

// Check current rows
const currentDeudores = db.prepare("SELECT * FROM deudas_estudiantes WHERE estado = 'Pendiente'").all();
console.log('Current pending debtors:', currentDeudores.length);

const debtorsToInsert = [
    {
        estudiante_id: 380,
        nombre: 'Yenifer Meliza HUAMAN LAURA',
        dni: '73424123',
        telefono: '951840856',
        carrera: 'Peluquería y Barbería',
        grupo: 'Peluquería y Barbería - Turno Mañana',
        concepto: 'Saldo Módulo I (Marcado en Rojo en Excel)',
        monto_total: 100.00,
        monto_abonado: 50.00,
        monto_pendiente: 50.00,
        fecha_limite: '2026-12-15',
        estado: 'Pendiente',
        notas: 'Marcada en rojo en Excel original - Saldo pendiente Módulo I'
    },
    {
        estudiante_id: 470,
        nombre: 'Braulio Alipio Hancco Ramos',
        dni: '44607835',
        telefono: '956331757',
        carrera: 'Carpintería Metálica',
        grupo: 'Carpintería Metálica - Turno Tarde',
        concepto: 'Saldo Módulo I-II (Recibo N° 830)',
        monto_total: 200.00,
        monto_abonado: 150.00,
        monto_pendiente: 50.00,
        fecha_limite: '2026-12-15',
        estado: 'Pendiente',
        notas: 'Debe 50. Recib. N° 750 S/ 50.00'
    },
    {
        estudiante_id: 651,
        nombre: 'Yeny Erika Nuñez Mamani',
        dni: '',
        telefono: '',
        carrera: 'Computación e Informática',
        grupo: 'Computación e Informática - Turno Tarde',
        concepto: 'Saldo Módulo I-II (Recibo N° 837)',
        monto_total: 200.00,
        monto_abonado: 100.00,
        monto_pendiente: 100.00,
        fecha_limite: '2026-12-15',
        estado: 'Pendiente',
        notas: 'A cuenta - Saldo pendiente Módulo I y Módulo 2'
    }
];

const insertStmt = db.prepare(`
    INSERT INTO deudas_estudiantes 
    (estudiante_id, nombre, dni, telefono, carrera, grupo, concepto, monto_total, monto_abonado, monto_pendiente, fecha_limite, estado, notas)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

for (const d of debtorsToInsert) {
    const existing = db.prepare("SELECT id FROM deudas_estudiantes WHERE estudiante_id = ? AND estado = 'Pendiente'").get(d.estudiante_id);
    if (!existing) {
        insertStmt.run(
            d.estudiante_id,
            d.nombre,
            d.dni,
            d.telefono,
            d.carrera,
            d.grupo,
            d.concepto,
            d.monto_total,
            d.monto_abonado,
            d.monto_pendiente,
            d.fecha_limite,
            d.estado,
            d.notas
        );
        console.log(`✔ Inserted debtor: ${d.nombre}`);
    } else {
        console.log(`ℹ Debtor already present: ${d.nombre}`);
    }
}

const allPending = db.prepare("SELECT * FROM deudas_estudiantes WHERE estado = 'Pendiente'").all();
console.log('Total pending debtors now:', allPending.length);
console.log(allPending);
