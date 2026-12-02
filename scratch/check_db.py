import sqlite3
import openpyxl

conn = sqlite3.connect('caja_institucional.db')
cursor = conn.cursor()
cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
print("Tables in DB:", cursor.fetchall())

for t in ['estudiantes', 'ingresos', 'recursos_propios', 'movimientos']:
    try:
        cursor.execute(f"SELECT count(*) FROM {t}")
        print(f"Count in {t}:", cursor.fetchone()[0])
    except Exception as e:
        pass
