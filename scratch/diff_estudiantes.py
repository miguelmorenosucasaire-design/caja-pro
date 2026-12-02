import sqlite3

conn = sqlite3.connect('caja_institucional.db')
cursor = conn.cursor()

cursor.execute("SELECT id, nombre, carrera, dni FROM estudiantes;")
estudiantes = cursor.fetchall()
est_nombres = {e[1].strip().upper() for e in estudiantes}

cursor.execute("SELECT comprobante, nombre, carrera, concepto, monto FROM movimientos WHERE estado = 'Pagado';")
movimientos = cursor.fetchall()

no_en_est = []
for m in movimientos:
    nom = m[1].strip().upper()
    if nom not in est_nombres:
        no_en_est.append(m)

print(f"Total movimientos pagados: {len(movimientos)}")
print(f"Movimientos pagados cuyo nombre no está en la tabla estudiantes ({len(no_en_est)}):")
for m in no_en_est:
    print(f"  Recibo {m[0]}: {m[1]} | {m[2]} | {m[3]} | S/ {m[4]}")
