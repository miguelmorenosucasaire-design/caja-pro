const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

console.log('=== INICIANDO LLENADO COMPLETO DEL SISTEMA ===');

// 1. Respaldar DB actual
fs.copyFileSync('caja_institucional.db', 'backups/Backup_Pre_Llenado_2026-11-23.db');
console.log('✔ Respaldo previo creado en backups/Backup_Pre_Llenado_2026-11-23.db');

const srcDb = new DatabaseSync('backups/cierres_anuales/caja_institucional_2026_CIERRE_OFICIAL.db');
const dstDb = new DatabaseSync('caja_institucional.db');

dstDb.exec('BEGIN TRANSACTION;');

try {
    // 2. Limpiar tablas transaccionales en destino
    dstDb.exec('DELETE FROM movimientos;');
    dstDb.exec('DELETE FROM estudiantes;');
    dstDb.exec('DELETE FROM deudas_estudiantes;');

    // 3. Copiar carreras si falta alguna
    const srcCarreras = srcDb.prepare('SELECT * FROM carreras').all();
    const insertCarrera = dstDb.prepare('INSERT OR IGNORE INTO carreras (id, nombre, codigo, descripcion, activo) VALUES (?, ?, ?, ?, ?)');
    for (const c of srcCarreras) {
        insertCarrera.run(c.id, c.nombre, c.codigo, c.descripcion, c.activo);
    }
    console.log(`✔ Carreras sincronizadas: ${srcCarreras.length} carreras`);

    // 4. Copiar estudiantes
    const srcEstudiantes = srcDb.prepare('SELECT * FROM estudiantes').all();
    const insertEst = dstDb.prepare(`
        INSERT INTO estudiantes (id, codigo, nombre, carrera, ciclo, email, telefono, estado_academico, grupo, dni, turno, notas)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const e of srcEstudiantes) {
        insertEst.run(e.id, e.codigo, e.nombre, e.carrera, e.ciclo, e.email, e.telefono, e.estado_academico, e.grupo, e.dni, e.turno, e.notas);
    }
    console.log(`✔ Estudiantes insertados: ${srcEstudiantes.length} alumnos`);

    // 5. Copiar movimientos (241 comprobantes)
    const srcMovimientos = srcDb.prepare('SELECT * FROM movimientos').all();
    const insertMov = dstDb.prepare(`
        INSERT INTO movimientos (
            id, fecha, tipo, estado, rol, nombre, carrera, concepto, monto, monto_total, monto_abonado,
            metodo_pago, fecha_vencimiento, comprobante, notas, created_at, grupo, encargado, dni, turno, anio
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        )
    `);
    for (const m of srcMovimientos) {
        insertMov.run(
            m.id, m.fecha, m.tipo, m.estado, m.rol, m.nombre, m.carrera, m.concepto, m.monto, m.monto_total, m.monto_abonado,
            m.metodo_pago, m.fecha_vencimiento, m.comprobante, m.notas, m.created_at, m.grupo, m.encargado, m.dni, m.turno, m.anio || 2026
        );
    }
    console.log(`✔ Movimientos insertados: ${srcMovimientos.length} operaciones (Recibos 601 a 841)`);

    // 6. Copiar deudas_estudiantes
    const srcDeudas = srcDb.prepare('SELECT * FROM deudas_estudiantes').all();
    const insertDeuda = dstDb.prepare(`
        INSERT INTO deudas_estudiantes (id, estudiante_id, nombre, dni, telefono, carrera, grupo, concepto, monto_total, monto_abonado, monto_pendiente, fecha_limite, estado, notas, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const d of srcDeudas) {
        insertDeuda.run(d.id, d.estudiante_id, d.nombre, d.dni, d.telefono, d.carrera, d.grupo, d.concepto, d.monto_total, d.monto_abonado, d.monto_pendiente, d.fecha_limite, d.estado, d.notas, d.created_at);
    }
    console.log(`✔ Deudas sincronizadas: ${srcDeudas.length} registros`);

    // 7. Actualizar anios_lectivos
    dstDb.prepare(`
        INSERT INTO anios_lectivos (anio, estado, fecha_apertura, fecha_cierre, saldo_inicial, saldo_final, total_ingresos, total_egresos, total_estudiantes, total_movimientos, backup_archivo, notas)
        VALUES (2026, 'ACTIVO', '2026-01-01', NULL, 0, 29920, 29920, 0, 213, 241, NULL, 'Año Lectivo y Fiscal 2026 Oficial')
        ON CONFLICT(anio) DO UPDATE SET
            estado = 'ACTIVO',
            saldo_inicial = 0,
            saldo_final = 29920,
            total_ingresos = 29920,
            total_egresos = 0,
            total_estudiantes = 213,
            total_movimientos = 241,
            notas = 'Año Lectivo y Fiscal 2026 Oficial'
    `).run();
    console.log('✔ Año lectivo 2026 actualizado con totales oficiales.');

    dstDb.exec('COMMIT;');
    console.log('🎉 Transacción SQLite confirmada exitosamente.');
} catch (err) {
    dstDb.exec('ROLLBACK;');
    console.error('❌ Error en transacción, rollback ejecutado:', err);
    throw err;
} finally {
    srcDb.close();
    dstDb.close();
}
