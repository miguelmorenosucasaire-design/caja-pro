import openpyxl, re
from collections import defaultdict

wb = openpyxl.load_workbook('19-NOV-2026_INGRESO_RECURSOS_PROPIOS.xlsx', data_only=True)
ws = wb['RECAUDOS  INGRESOS CETPRO MICAE']

rows = []
for row in ws.iter_rows(min_row=5, max_row=256, values_only=True):
    r_num = row[0]
    if r_num is None: continue
    try:
        r_int = int(r_num)
        if 601 <= r_int <= 852:
            rows.append({
                'recibo': r_int,
                'fecha': str(row[1]) if row[1] is not None else '',
                'nombre': str(row[2]).strip() if row[2] is not None else '',
                'programa': str(row[3]).strip() if row[3] is not None else '',
                'monto': float(row[4]) if row[4] is not None and str(row[4]).strip() != '' else 0.0,
                'modulo': str(row[5]).strip() if row[5] is not None else '',
                'turno': str(row[6]).strip() if row[6] is not None else '',
                'dni': str(row[7]).strip() if row[7] is not None else '',
                'cel': str(row[8]).strip() if row[8] is not None else '',
                'obs': str(row[9]).strip() if row[9] is not None else ''
            })
    except ValueError:
        pass

print(f"Total filas procesadas (recibos 601 a 852): {len(rows)}")
total_general = sum(r['monto'] for r in rows)
print(f"Monto total general en libro: S/ {total_general:,.2f}")

# Detalle de anulados / no validos
anulados = [r for r in rows if r['recibo'] in [607, 651, 706, 812]]
print("\nRecibos anulados / sin registro:")
for a in anulados:
    print(f"  Recibo {a['recibo']}: {a['nombre']} - {a['programa']} - S/ {a['monto']}")

convenios = [r for r in rows if r['recibo'] == 851]
print("\nIngresos institucionales / convenios:")
for c in convenios:
    print(f"  Recibo {c['recibo']}: {c['nombre']} - {c['programa']} - S/ {c['monto']}")

valid_student_rows = [r for r in rows if r['recibo'] not in [607, 651, 706, 812, 851]]
print(f"\nTotal recibos de personas/estudiantes: {len(valid_student_rows)}")
monto_personas = sum(r['monto'] for r in valid_student_rows)
print(f"Monto total aportado por personas/estudiantes: S/ {monto_personas:,.2f}")

def clean_name(n):
    # normalize spaces, uppercase
    n = re.sub(r'\s+', ' ', n.upper().strip())
    return n

# Check duplicates and variants
student_records = defaultdict(list)
for r in valid_student_rows:
    cn = clean_name(r['nombre'])
    student_records[cn].append(r)

print(f"Cantidad de nombres únicos (limpios): {len(student_records)}")

# Check DNIS
dni_map = defaultdict(set)
for r in valid_student_rows:
    dni = str(r['dni']).strip()
    if dni and dni != 'None' and dni != '':
        dni_map[dni].add(clean_name(r['nombre']))

print(f"DNIs únicos registrados: {len(dni_map)}")

# Breakdown by program in the main sheet
prog_counts = defaultdict(lambda: {'count': 0, 'monto': 0.0, 'students': set()})
for r in valid_student_rows:
    p = r['programa'].upper()
    prog_counts[p]['count'] += 1
    prog_counts[p]['monto'] += r['monto']
    prog_counts[p]['students'].add(clean_name(r['nombre']))

print("\n--- DESGLOSE POR PROGRAMA (Hoja Principal) ---")
for p, d in sorted(prog_counts.items(), key=lambda x: x[1]['monto'], reverse=True):
    print(f"{p:35} | Recibos: {d['count']:3} | Estudiantes únicos: {len(d['students']):3} | Monto: S/ {d['monto']:8.2f}")

# Also check individual sheets in workbook
print("\n--- VERIFICACIÓN CON LAS OTRAS HOJAS DEL EXCEL ---")
for sheet in wb.sheetnames:
    if sheet == 'RECAUDOS  INGRESOS CETPRO MICAE': continue
    ws_prog = wb[sheet]
    s_rows = 0
    s_monto = 0.0
    s_students = set()
    for row in ws_prog.iter_rows(min_row=5, values_only=True):
        if row[0] is not None and str(row[0]).strip().isdigit():
            m = float(row[4]) if row[4] is not None and str(row[4]).strip() != '' else 0.0
            nom = clean_name(str(row[2])) if row[2] is not None else ''
            s_rows += 1
            s_monto += m
            if nom: s_students.add(nom)
    print(f"Hoja '{sheet}': {s_rows} recibos, {len(s_students)} estudiantes únicos, Monto: S/ {s_monto:,.2f}")
