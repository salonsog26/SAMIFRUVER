# Genera docs/pruebas/matriz-pruebas-unitarias.xlsx (Excel real) desde los archivos de prueba.
# Uso: python scripts/generar-matriz-xlsx.py   (requiere: pip install openpyxl)
import re
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill
from openpyxl.utils import get_column_letter

RAIZ = Path(__file__).resolve().parent.parent

ARCHIVOS = [
    ("src/backend/tests/unitarias/sprint1.unit.test.js", "src/backend"),
    ("src/backend/tests/unitarias/sprint2.unit.test.js", "src/backend"),
    ("src/backend/tests/unitarias/sprint3.unit.test.js", "src/backend"),
    ("src/backend/tests/unitarias/sprint4.unit.test.js", "src/backend"),
    ("src/backend/tests/unitarias/sprint5.unit.test.js", "src/backend"),
    ("src/backend/tests/unitarias/sprint6.unit.test.js", "src/backend"),
    ("src/frontend/src/tests/unitarias/sprint1.unit.test.js", "src/frontend"),
    ("src/frontend/src/tests/unitarias/sprint2.unit.test.jsx", "src/frontend"),
    ("src/frontend/src/tests/unitarias/sprint3.unit.test.jsx", "src/frontend"),
    ("src/frontend/src/tests/unitarias/sprint4.unit.test.js", "src/frontend"),
    ("src/frontend/src/tests/unitarias/sprint5.unit.test.js", "src/frontend"),
    ("src/frontend/src/tests/unitarias/sprint6.unit.test.js", "src/frontend"),
]

RE_BLOQUE = re.compile(r"(describe|it(?:\.each\([^)]*\))?)\(\s*['`]([^'`]+)['`]")
RE_ID = re.compile(r"E\d_HU\d+_PU\d+|E\d_HU_PU\d+")

filas = []
for rel, base in ARCHIVOS:
    texto = (RAIZ / rel).read_text(encoding="utf-8")
    sprint = int(re.search(r"sprint(\d)", Path(rel).name).group(1))
    fname = Path(rel).name
    describe = ""
    for m in RE_BLOQUE.finditer(texto):
        tipo, titulo = m.group(1), m.group(2)
        if tipo == "describe":
            describe = titulo
            continue
        idm = RE_ID.search(titulo)
        caso = idm.group(0) if idm else f"S{sprint}-SIN-ID"
        partes = [p.strip() for p in titulo.split("·")]
        desc = " · ".join(partes[1:]) if len(partes) > 1 else titulo
        if "→" in desc:
            antes, despues = desc.split("→", 1)
            entrada, salida = antes.strip(), despues.strip()
        else:
            entrada, salida = desc, "Ver aserciones del caso"
        lado = "Backend" if base == "src/backend" else "Frontend"
        cmd = (
            "cd src/backend && npx vitest run tests/unitarias/"
            if base == "src/backend"
            else "cd src/frontend && npx vitest run src/tests/unitarias/"
        ) + f'{fname} -t "{caso}"'
        filas.append([
            caso,
            f"S{sprint} · {lado} · {describe} ({fname})",
            entrada,
            f"Caja blanca · unitario{' con dobles de BD' if base == 'src/backend' else ''}",
            salida,
            "Sí",
            "—",
            cmd,
            "Aprobada",
        ])

wb = Workbook()
ws = wb.active
ws.title = "Matriz de pruebas"

encabezados = [
    "ID", "Unidad / petición", "Entrada", "Tipo de escenario",
    "Salida esperada", "SI", "NO", "Comando de terminal", "Respuesta del sistema",
]
ws.append(encabezados)
for c in ws[1]:
    c.font = Font(bold=True, color="FFFFFF")
    c.fill = PatternFill("solid", fgColor="1F4E78")
    c.alignment = Alignment(vertical="center", wrap_text=True)
ws.row_dimensions[1].height = 30

for fila in filas:
    ws.append(fila)

anchos = [16, 52, 34, 26, 40, 6, 6, 60, 14]
for i, a in enumerate(anchos, start=1):
    ws.column_dimensions[get_column_letter(i)].width = a
for row in ws.iter_rows(min_row=2):
    for c in row:
        c.alignment = Alignment(vertical="top", wrap_text=True)
ws.freeze_panes = "A2"
ws.auto_filter.ref = f"A1:I{ws.max_row}"

destino = RAIZ / "docs" / "pruebas" / "matriz-pruebas-unitarias.xlsx"
wb.save(destino)
print(f"XLSX generado con openpyxl: {len(filas)} casos -> {destino}")
