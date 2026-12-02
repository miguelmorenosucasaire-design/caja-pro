import openpyxl

for fname in [
    'archivos_historicos_excel/CEPRO_Control_MICAELA_BASTIDAS_LLENO-5.xlsm',
    'archivos_historicos_excel/CEPRO_Micaela_Bastidas_Control_Actualizado.xlsm'
]:
    try:
        wb = openpyxl.load_workbook(fname, data_only=True)
        print(f"\n=== FILE: {fname} ===")
        for sheetname in wb.sheetnames:
            ws = wb[sheetname]
            for row_idx, row in enumerate(ws.iter_rows(values_only=False), start=1):
                row_vals = [str(c.value) for c in row if c.value is not None]
                for cell in row:
                    f_rgb = getattr(cell.font.color, 'rgb', None) if cell.font and cell.font.color else None
                    fill_rgb = getattr(cell.fill.fgColor, 'rgb', None) if cell.fill and cell.fill.fgColor else None
                    
                    is_red = False
                    for color_val in [f_rgb, fill_rgb]:
                        if color_val:
                            s = str(color_val).upper()
                            if any(k in s for k in ['FF0000', 'C00000', 'RED', 'FFC7CE', 'F8D7DA', '9C0006']):
                                is_red = True
                    if is_red:
                        print(f"Sheet: {sheetname}, Row {row_idx}, Cell {cell.coordinate}: val={cell.value}, font={f_rgb}, fill={fill_rgb} | RowData: {row_vals}")
    except Exception as e:
        print(f"Error on {fname}: {e}")
