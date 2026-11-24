const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const srcDir = path.resolve(__dirname, '../src');
const stringsJsonPath = path.resolve(srcDir, 'constants/strings.json');

function getAllFiles(dir, exts = ['.ts', '.tsx']) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      if (file !== 'node_modules' && file !== 'dist') {
        results = results.concat(getAllFiles(fullPath, exts));
      }
    } else if (exts.some(ext => fullPath.endsWith(ext))) {
      if (!fullPath.includes('strings.json') && !fullPath.includes('strings.ts')) {
        results.push(fullPath);
      }
    }
  });
  return results;
}

const codeFiles = getAllFiles(srcDir);
const fileData = codeFiles.map(f => ({
  path: f,
  rel: path.relative(srcDir, f).replace(/\\/g, '/'),
  content: fs.readFileSync(f, 'utf8'),
  changed: false
}));

let strings = JSON.parse(fs.readFileSync(stringsJsonPath, 'utf8'));

// 1. Ensure essential missing common keys exist
if (!strings.common) strings.common = {};
const essentialCommon = {
  addConcept: "Agregar Concepto",
  address: "Dirección",
  ata: "ATA",
  atd: "ATD",
  autoSaveActive: "Autoguardado activo",
  autoSaveSavedAt: "Guardado a las",
  client: "Cliente",
  clientName: "Razón Social / Nombre",
  consigneeInfoTitle: "Información del Consignatario",
  deleteConceptTooltip: "Eliminar concepto",
  discardDraft: "Descartar borrador",
  email: "Correo Electrónico",
  eta: "ETA",
  etd: "ETD",
  exportPdf: "Exportar PDF",
  incoterm: "Incoterm",
  nit: "Identificación",
  notificationEmail: "Correo de Notificaciones",
  operationTypeLabel: "Tipo de Operación",
  paymentTerm: "Forma de Pago",
  phone: "Teléfono",
  preview: "Vista Previa",
  provider: "Proveedor",
  route: "Ruta",
  selectThirdParty: "Seleccionar Tercero",
  shipperInfoTitle: "Información del Embarcador / Remitente",
  statusDraft: "Borrador",
  step: "Paso",
  stepPartiesTitle: "Identificación & Partes",
  stepStatusComplete: "Completo",
  stepStatusEditing: "En edición",
  stepStatusIncomplete: "Incompleto",
  stepStatusPending: "Pendiente",
  stepStatusReady: "Listo",
  subtotal: "Subtotal",
  trackingPortal: "Portal de Clientes",
  transportAir: "Aéreo",
  transportLand: "Terrestre",
  transportMaritime: "Marítimo",
  vat: "IVA",
  viaLabel: "Vía de Transporte"
};

for (const [k, v] of Object.entries(essentialCommon)) {
  if (!strings.common[k]) {
    strings.common[k] = v;
  }
}

// 2. Ensure missing blCreate keys exist
if (!strings.blCreate) strings.blCreate = {};
const essentialBlCreate = {
  finishAndSave: "Emitir House B/L",
  sectionCargoDesc: "Detalle de mercancía, marcas y contenedor",
  sectionCargoTitle: "Especificaciones de Carga",
  sectionWeightsDesc: "Peso bruto y volumen CBM",
  sectionWeightsTitle: "Pesos y Medidas",
  step1Desc: "Identificación, Naviera, Shipper & Consignee",
  step2Desc: "Puertos, Fechas & Navegación",
  step2Title: "Ruta & Motonave",
  step3Desc: "Detalle de Mercancía, Pesos & Sellos",
  step3Title: "Contenedores & Carga",
  step4Desc: "Condiciones de Pago & Liberación",
  step4Title: "Flete & Emisión"
};

for (const [k, v] of Object.entries(essentialBlCreate)) {
  if (!strings.blCreate[k]) {
    strings.blCreate[k] = v;
  }
}

// 3. Iterative Unification of duplicate values
for (let pass = 0; pass < 15; pass++) {
  const valMap = {};
  for (const [sec, keys] of Object.entries(strings)) {
    for (const [k, v] of Object.entries(keys)) {
      if (typeof v !== 'string') continue;
      const norm = v.trim();
      if (!valMap[norm]) valMap[norm] = [];
      valMap[norm].push({ sec, k, full: `${sec}.${k}` });
    }
  }

  let dupesFound = 0;
  for (const [val, keyList] of Object.entries(valMap)) {
    if (keyList.length > 1) {
      dupesFound++;
      // Priority 1: key in common
      // Priority 2: first sorted
      let canonical = keyList.find(k => k.sec === 'common');
      if (!canonical) {
        canonical = keyList.slice().sort((a, b) => a.full.localeCompare(b.full))[0];
      }

      for (const other of keyList) {
        if (other.full === canonical.full) continue;

        const newAccess = `STRINGS.${canonical.sec}.${canonical.k}`;
        const regex = new RegExp(`STRINGS\\.${other.sec}\\.${other.k}(?![a-zA-Z0-9_$])`, 'g');

        fileData.forEach(f => {
          if (regex.test(f.content)) {
            f.content = f.content.replace(regex, newAccess);
            f.changed = true;
          }
        });

        delete strings[other.sec][other.k];
      }
    }
  }

  if (dupesFound === 0) break;
}

// 4. Remove orphan keys
const concatenatedCode = fileData.map(f => f.content).join('\n');
let orphansRemoved = 0;
for (const [sec, keys] of Object.entries(strings)) {
  for (const [k, v] of Object.entries(keys)) {
    const regex = new RegExp(`STRINGS\\.${sec}\\.${k}(?![a-zA-Z0-9_$])`);
    if (!regex.test(concatenatedCode)) {
      delete strings[sec][k];
      orphansRemoved++;
    }
  }
}
console.log(`Orphans removed: ${orphansRemoved}`);

// 5. Remove empty sections
for (const [sec, keys] of Object.entries(strings)) {
  if (Object.keys(keys).length === 0) {
    delete strings[sec];
  }
}

// 6. Sort sections and keys alphabetically
const sortedStrings = {};
const sortedSecNames = Object.keys(strings).sort();
for (const sec of sortedSecNames) {
  sortedStrings[sec] = {};
  const sortedKeys = Object.keys(strings[sec]).sort();
  for (const k of sortedKeys) {
    sortedStrings[sec][k] = strings[sec][k];
  }
}

// 7. Write modified code files
let filesChangedCount = 0;
fileData.forEach(f => {
  if (f.changed) {
    fs.writeFileSync(f.path, f.content, 'utf8');
    filesChangedCount++;
  }
});
console.log(`Code files updated: ${filesChangedCount}`);

// 8. Write sorted strings.json
fs.writeFileSync(stringsJsonPath, JSON.stringify(sortedStrings, null, 2) + '\n', 'utf8');
console.log('Finished updating strings.json');
