import sqlite3

conn = sqlite3.connect('caja_institucional.db')
cursor = conn.cursor()

print("\n--- STATS MOVIMIENTOS ---")
cursor.execute("SELECT sum(monto), count(*), count(distinct nombre) FROM movimientos;")
print("Sum, count, distinct nombre:", cursor.fetchone())

cursor.execute("SELECT tipo, count(*), sum(monto) FROM movimientos GROUP BY tipo;")
print("Por tipo:", cursor.fetchall())

cursor.execute("SELECT estado, count(*), sum(monto) FROM movimientos GROUP BY estado;")
print("Por estado:", cursor.fetchall())

cursor.execute("SELECT carrera, count(*), count(distinct nombre), sum(monto) FROM movimientos GROUP BY carrera ORDER BY sum(monto) DESC;")
print("\nMovimientos por carrera:")
for r in cursor.fetchall():
    print(" ", r)

cursor.execute("SELECT concepto, count(*), sum(monto) FROM movimientos GROUP BY concepto ORDER BY sum(monto) DESC;")
print("\nPor concepto:")
for r in cursor.fetchall():
    print(" ", r)

print("\n--- STATS ESTUDIANTES ---")
cursor.execute("SELECT count(*), count(distinct nombre), count(distinct dni) FROM estudiantes;")
print("Total estudiantes, distinct nombre, distinct dni:", cursor.fetchone())

cursor.execute("SELECT carrera, count(*) FROM estudiantes GROUP BY carrera ORDER BY count(*) DESC;")
print("\nEstudiantes registrados por carrera:")
for r in cursor.fetchall():
    print(" ", r)

cursor.execute("SELECT estado_academico, count(*) FROM estudiantes GROUP BY estado_academico;")
print("\nPor estado academico:", cursor.fetchall())
