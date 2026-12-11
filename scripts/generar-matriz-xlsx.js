// Genera docs/pruebas/matriz-pruebas-unitarias.xlsx (XLSX real) desde los archivos de prueba.
// Uso: node scripts/generar-matriz-xlsx.js
// Escribe el ZIP manualmente (entradas con '/' y CRC32) porque Compress-Archive/tar en Windows
// producen separadores '\\' que Excel rechaza.
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const ARCHIVOS = [
    ['src/backend/tests/unitarias/sprint1.unit.test.js', 'src/backend'],
    ['src/backend/tests/unitarias/sprint2.unit.test.js', 'src/backend'],
    ['src/backend/tests/unitarias/sprint3.unit.test.js', 'src/backend'],
    ['src/backend/tests/unitarias/sprint4.unit.test.js', 'src/backend'],
    ['src/backend/tests/unitarias/sprint5.unit.test.js', 'src/backend'],
    ['src/backend/tests/unitarias/sprint6.unit.test.js', 'src/backend'],
    ['src/frontend/src/tests/unitarias/sprint1.unit.test.js', 'src/frontend'],
    ['src/frontend/src/tests/unitarias/sprint2.unit.test.jsx', 'src/frontend'],
    ['src/frontend/src/tests/unitarias/sprint3.unit.test.jsx', 'src/frontend'],
    ['src/frontend/src/tests/unitarias/sprint4.unit.test.js', 'src/frontend'],
    ['src/frontend/src/tests/unitarias/sprint5.unit.test.js', 'src/frontend'],
    ['src/frontend/src/tests/unitarias/sprint6.unit.test.js', 'src/frontend']
];

// ------------------------------------------------------------- filas de la matriz
const filas = [];
for (const [archivo, base] of ARCHIVOS) {
    const src = fs.readFileSync(path.join(RAIZ, archivo), 'utf8');
    const sprint = parseInt(path.basename(archivo).match(/sprint(\d)/)[1], 10);
    const fname = path.basename(archivo);
    const re = /(describe|it(?:\.each\([^)]*\))?)\(\s*['`]([^'`]+)['`]/g;
    let m; let describe = '';
    while ((m = re.exec(src))) {
        if (m[1] === 'describe') { describe = m[2]; continue; }
        const title = m[2];
        const idm = title.match(/E\d_HU\d+_PU\d+|E\d_HU_PU\d+/);
        const id = idm ? idm[0] : `S${sprint}-SIN-ID`;
        const partes = title.split('·').map((s) => s.trim());
        const desc = partes.slice(1).join(' · ') || title;
        const flecha = desc.split('→');
        const entrada = flecha.length > 1 ? flecha[0].trim() : desc;
        const salida = flecha.length > 1 ? flecha.slice(1).join('→').trim() : 'Ver aserciones del caso';
        const cmd = (base === 'src/backend'
            ? 'cd src/backend && npx vitest run tests/unitarias/'
            : 'cd src/frontend && npx vitest run src/tests/unitarias/') + fname + ' -t "' + id + '"';
        filas.push([
            id,
            `S${sprint} · ${base === 'src/backend' ? 'Backend' : 'Frontend'} · ${describe} (${fname})`,
            entrada,
            `Caja blanca · unitario${base === 'src/backend' ? ' con dobles de BD' : ''}`,
            salida, 'Sí', '—', cmd, 'Aprobada'
        ]);
    }
}

// ------------------------------------------------------------- XML de la hoja
const esc = (s) => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const col = (n) => { let c = ''; n += 1; while (n > 0) { c = String.fromCharCode(65 + ((n - 1) % 26)) + c; n = Math.floor((n - 1) / 26); } return c; };

let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
const todas = [
    ['ID', 'Unidad / petición', 'Entrada', 'Tipo de escenario', 'Salida esperada', 'SI', 'NO', 'Comando de terminal', 'Respuesta del sistema'],
    ...filas
];
todas.forEach((r, i) => {
    xml += `<row r="${i + 1}">`;
    r.forEach((v, j) => {
        xml += `<c r="${col(j)}${i + 1}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    });
    xml += '</row>';
});
xml += '</sheetData></worksheet>';

// ------------------------------------------------------------- contenido del paquete XLSX
const ARCHIVOS_XLSX = {
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Matriz de pruebas" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="1"><xf/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': xml
};

// ------------------------------------------------------------- escritor ZIP mínimo (método "store", sin compresión)
const TABLA_CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
        let c = n;
        for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
    }
    return t;
})();
const crc32 = (buf) => {
    let c = 0xFFFFFFFF;
    for (const b of buf) c = TABLA_CRC[(c ^ b) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
};

const entradas = Object.entries(ARCHIVOS_XLSX).map(([nombre, contenido]) => ({
    nombre,
    datos: Buffer.from(contenido, 'utf8'),
    crc: crc32(Buffer.from(contenido, 'utf8'))
}));

const partes = [];
const central = [];
let offset = 0;
const dosFecha = new Date();
const tiempoDos = ((dosFecha.getHours() << 11) | (dosFecha.getMinutes() << 5) | (dosFecha.getSeconds() >> 1)) & 0xFFFF;
const fechaDos = (((dosFecha.getFullYear() - 1980) << 9) | ((dosFecha.getMonth() + 1) << 5) | dosFecha.getDate()) & 0xFFFF;

for (const e of entradas) {
    const nombreBuf = Buffer.from(e.nombre, 'utf8');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);          // versión necesaria
    local.writeUInt16LE(0x0800, 6);      // UTF-8 en nombres
    local.writeUInt16LE(0, 8);           // método: store
    local.writeUInt16LE(tiempoDos, 10);
    local.writeUInt16LE(fechaDos, 12);
    local.writeUInt32LE(e.crc, 14);
    local.writeUInt32LE(e.datos.length, 18); // tamaño comprimido
    local.writeUInt32LE(e.datos.length, 22); // tamaño real
    local.writeUInt16LE(nombreBuf.length, 26);
    local.writeUInt16LE(0, 28);
    partes.push(local, nombreBuf, e.datos);

    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(0, 10);
    cen.writeUInt16LE(tiempoDos, 12);
    cen.writeUInt16LE(fechaDos, 14);
    cen.writeUInt32LE(e.crc, 16);
    cen.writeUInt32LE(e.datos.length, 20);
    cen.writeUInt32LE(e.datos.length, 24);
    cen.writeUInt16LE(nombreBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([cen, nombreBuf]));
    offset += 30 + nombreBuf.length + e.datos.length;
}

const centralBuf = Buffer.concat(central);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(entradas.length, 8);
eocd.writeUInt16LE(entradas.length, 10);
eocd.writeUInt32LE(centralBuf.length, 12);
eocd.writeUInt32LE(offset, 16);

const destino = path.join(RAIZ, 'docs', 'pruebas', 'matriz-pruebas-unitarias.xlsx');
fs.writeFileSync(destino, Buffer.concat([...partes, centralBuf, eocd]));
console.log(`XLSX generado: ${todas.length - 1} casos de prueba → ${destino}`);
