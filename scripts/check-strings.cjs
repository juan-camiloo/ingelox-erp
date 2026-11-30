#!/usr/bin/env node
/**
 * Script de validación estricta de textos UI, terminología y diccionario central para Ingelox ERP.
 * 
 * Reglas auditadas:
 * 1. Cero textos hardcodeados en JSX/HTML (etiquetas y atributos placeholder, title, aria-label).
 * 2. 100% terminología normalizada (sinónimos prohibidos bloqueados).
 * 3. Cero claves huérfanas / dead code en strings.json (toda clave debe estar en uso real).
 * 4. Cero duplicados en strings.json (mismo texto no puede existir bajo nombres diferentes).
 * 5. Orden alfabético estricto de secciones y claves en strings.json.
 */

const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const srcDir = path.resolve(__dirname, '../src');
const stringsJsonPath = path.resolve(srcDir, 'constants/strings.json');

// 1. Validar existencia y sintaxis de strings.json
if (!fs.existsSync(stringsJsonPath)) {
  console.error('❌ ERROR CRÍTICO: No se encontró src/constants/strings.json');
  process.exit(1);
}

let strings;
try {
  strings = JSON.parse(fs.readFileSync(stringsJsonPath, 'utf8'));
  console.log('✅ src/constants/strings.json es un JSON válido.');
} catch (err) {
  console.error('❌ ERROR: src/constants/strings.json tiene errores de sintaxis:', err.message);
  process.exit(1);
}

const violations = [];

// 2. Términos prohibidos (Normalización obligatoria)
const FORBIDDEN_TERMS = [
  { pattern: /\bconsignee\b/i, term: 'consignee', canonical: 'Consignatario' },
  { pattern: /\bcarrier\b/i, term: 'carrier', canonical: 'Transportador' },
  { pattern: /\be-?mail\b/i, term: 'email/e-mail', canonical: 'Correo Electrónico' },
  { pattern: /\boferta\b/i, term: 'oferta', canonical: 'Cotización' },
  { pattern: /\bshipping instruction\b/i, term: 'shipping instruction', canonical: 'Instrucción de Embarque' },
  { pattern: /\bhawb\b/i, term: 'HAWB', canonical: 'Guía Hija' },
  { pattern: /\bmawb\b/i, term: 'MAWB', canonical: 'Guía Master' },
];

// Caracteres y símbolos técnicos permitidos como literales directos
const ALLOWED_LITERALS = new Set([
  'USD', 'COP', 'EUR', 'BKG', 'KG', 'CBM', 'N/A', 'ID', 'DO', 'BL', 'AWB', 'HBL', 'MBL',
  'TERRESTRE', 'AEREO', 'MARITIMO', 'EXPORTACION', 'IMPORTACION', 'NACIONAL',
  'NIT', 'CC', 'CE', 'PA', 'TI', 'S', 'N', 'PPD', 'COLL', 'DRAFT', 'OP', 'FILE', 'KB',
  'AS AGREED', 'PREPAID', 'COLLECT', 'HBL-', 'DO:', 'NIT:', 'ATD:', 'ATA:', '(NIT:', '(kg)', '/kg)',
  '1 USD = $', '1 EUR = $', 'kg', 'pzs'
]);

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
const fileContents = codeFiles.map(f => ({
  file: f,
  relPath: path.relative(srcDir, f).replace(/\\/g, '/'),
  content: fs.readFileSync(f, 'utf8')
}));
const concatenatedCode = fileContents.map(f => f.content).join('\n');

// 3. Auditoría de Componentes JSX (.tsx)
fileContents.filter(f => f.file.endsWith('.tsx')).forEach(({ relPath, content }) => {
  const lines = content.split('\n');

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const trimmed = line.trim();

    // Ignorar comentarios, imports y tipos TS
    if (
      trimmed.startsWith('//') ||
      trimmed.startsWith('/*') ||
      trimmed.startsWith('*') ||
      trimmed.startsWith('import ') ||
      trimmed.includes('Promise<') ||
      trimmed.includes(': () =>') ||
      trimmed.includes('interface ') ||
      trimmed.includes('type ')
    ) {
      return;
    }

    // A. Detectar texto directo en JSX: >Texto Visible<
    const jsxTextMatches = line.match(/>([^<>{}\n]+)</g);
    if (jsxTextMatches) {
      jsxTextMatches.forEach(m => {
        const text = m.slice(1, -1).trim();
        if (text.length > 2 && /[a-zA-ZáéíóúñÁÉÍÓÚÑ]/.test(text)) {
          if (!ALLOWED_LITERALS.has(text) && !/^\d+([.,]\d+)?\s*(d|kg|lb|%)?$/i.test(text)) {
            violations.push({
              source: `${relPath}:${lineNum}`,
              type: 'Texto JSX Hardcodeado',
              detail: `"${text}"`,
              code: trimmed,
            });
          }
        }
      });
    }

    // B. Detectar atributos hardcodeados en JSX: placeholder="...", title="...", aria-label="..."
    const attrRegex = /\b(placeholder|title|aria-label)="([^"{}\n]+)"/g;
    let attrMatch;
    while ((attrMatch = attrRegex.exec(line)) !== null) {
      const attrName = attrMatch[1];
      const attrVal = attrMatch[2].trim();
      if (attrVal.length > 1 && /[a-zA-ZáéíóúñÁÉÍÓÚÑ]/.test(attrVal)) {
        if (!ALLOWED_LITERALS.has(attrVal) && !attrVal.startsWith('#') && !attrVal.startsWith('/') && !attrVal.startsWith('http')) {
          violations.push({
            source: `${relPath}:${lineNum}`,
            type: `Atributo ${attrName} Hardcodeado`,
            detail: `${attrName}="${attrVal}"`,
            code: trimmed,
          });
        }
      }
    }

    // C. Detectar términos no normalizados en cadenas UI visibles
    // Se excluyen identificadores técnicos (STRINGS.*, props de objetos .email, atributos técnicos value="...")
    let lineToTest = line
      .replace(/value="[^"]*"/g, '')
      .replace(/STRINGS\.[a-zA-Z0-9_$.]+/g, '')
      .replace(/\.[a-zA-Z0-9_$]+/g, '');

    if (jsxTextMatches || attrMatch) {
      FORBIDDEN_TERMS.forEach(({ pattern, term, canonical }) => {
        if (pattern.test(lineToTest)) {
          violations.push({
            source: `${relPath}:${lineNum}`,
            type: 'Terminología No Normalizada',
            detail: `Uso de "${term}" en lugar de "${canonical}"`,
            code: trimmed,
          });
        }
      });
    }
  });

  // D. Auditoría AST (TypeScript Compiler API) para textos JSX multilínea y atributos UI
  const sf = ts.createSourceFile(relPath, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  function visitAst(node) {
    if (ts.isJsxText(node)) {
      const text = node.getText(sf).replace(/\s+/g, ' ').trim();
      if (text && /[a-zA-ZáéíóúñÁÉÍÓÚÑ]/.test(text) && !ALLOWED_LITERALS.has(text) && !/^\d+([.,]\d+)?\s*(d|kg|lb|%)?$/i.test(text)) {
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        violations.push({
          source: `${relPath}:${line + 1}`,
          type: 'Texto JSX Hardcodeado (AST)',
          detail: `"${text}"`,
          code: text,
        });
      }
    } else if (ts.isJsxAttribute(node)) {
      const attrName = node.name.getText(sf);
      if (['placeholder', 'title', 'aria-label', 'label', 'subtitle', 'emptyMessage', 'editTitle', 'deleteTitle', 'pdfTitle'].includes(attrName)) {
        if (node.initializer && ts.isStringLiteral(node.initializer)) {
          const val = node.initializer.text.trim();
          if (val.length > 1 && /[a-zA-ZáéíóúñÁÉÍÓÚÑ]/.test(val) && !ALLOWED_LITERALS.has(val)) {
            const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
            violations.push({
              source: `${relPath}:${line + 1}`,
              type: `Atributo ${attrName} Hardcodeado (AST)`,
              detail: `${attrName}="${val}"`,
              code: `${attrName}="${val}"`,
            });
          }
        }
      }
    }
    ts.forEachChild(node, visitAst);
  }
  visitAst(sf);
});

// 3.1. Auditoría de Invocaciones de STRINGS (Claves Inexistentes en strings.json)
fileContents.forEach(({ relPath, content }) => {
  const matches = content.matchAll(/STRINGS\.([a-zA-Z0-9_$]+)\.([a-zA-Z0-9_$]+)/g);
  for (const match of matches) {
    const sec = match[1];
    const key = match[2];
    if (!strings[sec]) {
      violations.push({
        source: `${relPath}`,
        type: 'Sección Inexistente en strings.json',
        detail: `Se invoca "STRINGS.${sec}.${key}", pero la sección "${sec}" no existe en strings.json.`,
        code: `STRINGS.${sec}.${key}`
      });
    } else if (strings[sec][key] === undefined) {
      violations.push({
        source: `${relPath}`,
        type: 'Clave Inexistente en strings.json',
        detail: `Se invoca "STRINGS.${sec}.${key}", pero la clave "${key}" no existe en la sección [${sec}] de strings.json.`,
        code: `STRINGS.${sec}.${key}`
      });
    }
  }
});

// 4. Auditoría de strings.json: Claves Huérfanas (Dead Code)
let totalKeys = 0;
for (const [sec, keys] of Object.entries(strings)) {
  for (const [k, v] of Object.entries(keys)) {
    totalKeys++;
    const fullKey = `STRINGS.${sec}.${k}`;
    const regex = new RegExp(`STRINGS\\.${sec}\\.${k}(?![a-zA-Z0-9_$])`);
    if (!regex.test(concatenatedCode)) {
      violations.push({
        source: `strings.json -> [${sec}.${k}]`,
        type: 'Clave Huérfana en strings.json (Dead Code / Eliminación no sincronizada)',
        detail: `La clave "${fullKey}" ("${v}") no tiene ningún uso en el código. Si eliminaste o refactorizaste el código que la consumía y ya no tiene más usos en el proyecto, debes eliminarla de strings.json.`,
        code: `"${k}": "${v}"`
      });
    }
  }
}

// 5. Auditoría de strings.json: Textos Duplicados Redundantes
const valueMap = {};
for (const [sec, keys] of Object.entries(strings)) {
  for (const [k, v] of Object.entries(keys)) {
    if (typeof v !== 'string') continue;
    const norm = v.trim();
    if (!valueMap[norm]) valueMap[norm] = [];
    valueMap[norm].push(`${sec}.${k}`);
  }
}

for (const [val, keyList] of Object.entries(valueMap)) {
  if (keyList.length > 1) {
    violations.push({
      source: `strings.json`,
      type: 'Texto Duplicado en strings.json',
      detail: `El texto "${val}" está repetido bajo múltiples claves: [${keyList.join(', ')}]. Debe unificarse en una única clave canónica (ej: en common o sección correspondiente).`,
      code: keyList.join(' == ')
    });
  }
}

// 6. Auditoría de strings.json: Orden Alfabético
const secKeys = Object.keys(strings);
const sortedSecKeys = [...secKeys].sort();
for (let i = 0; i < secKeys.length; i++) {
  if (secKeys[i] !== sortedSecKeys[i]) {
    violations.push({
      source: `strings.json`,
      type: 'Desorden Alfabético de Secciones',
      detail: `La sección "${secKeys[i]}" no respeta el orden alfabético (se esperaba "${sortedSecKeys[i]}").`,
      code: `Sección actual: ${secKeys[i]}`
    });
    break;
  }
}

for (const [sec, keys] of Object.entries(strings)) {
  const itemKeys = Object.keys(keys);
  const sortedItemKeys = [...itemKeys].sort();
  for (let i = 0; i < itemKeys.length; i++) {
    if (itemKeys[i] !== sortedItemKeys[i]) {
      violations.push({
        source: `strings.json -> [${sec}]`,
        type: `Desorden Alfabético en Sección [${sec}]`,
        detail: `La clave "${itemKeys[i]}" no respeta el orden alfabético en [${sec}] (se esperaba "${sortedItemKeys[i]}").`,
        code: `Clave actual: ${itemKeys[i]}`
      });
      break;
    }
  }
}

// 7. Reporte Final
console.log('\n======================================================');
console.log('  REPORTE DE AUDITORÍA: TEXTOS, TERMINOLOGÍA Y DICCIONARIO');
console.log('======================================================\n');

if (violations.length === 0) {
  console.log('🎉 ¡PERFECTO! El sistema cumple al 100% todas las directrices:');
  console.log(`   - Cero textos hardcodeados en JSX.`);
  console.log(`   - 100% terminología normalizada.`);
  console.log(`   - Cero claves huérfanas / dead code en strings.json (${totalKeys} claves activas).`);
  console.log(`   - Cero textos duplicados redundantes.`);
  console.log(`   - Orden alfabético riguroso verificado.`);
  console.log(`Archivos auditados: ${codeFiles.length} archivos (.tsx, .ts).`);
  process.exit(0);
} else {
  console.error(`⚠️ Se encontraron ${violations.length} violaciones a las reglas:\n`);
  violations.forEach((v, i) => {
    console.error(`[${i + 1}] ${v.source} - ${v.type}`);
    console.error(`    Detalle: ${v.detail}`);
    if (v.code) console.error(`    Código:  ${v.code}\n`);
  });
  console.error('❌ Corrija las violaciones para mantener la integridad del diccionario central.');
  process.exit(1);
}
