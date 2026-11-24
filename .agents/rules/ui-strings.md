---
title: Regla Estricta de UI Strings, Unificación, Cero Duplicados y Diccionario Central
description: Regla de cumplimiento mandatorio y permanente para todos los agentes de Antigravity en Ingelox ERP. Prohíbe textos directos en JSX/HTML, prohíbe duplicados y claves huérfanas en strings.json, exige orden alfabético y normalización léxica.
always_on: true
---

# REGLA OBLIGATORIA: UI STRINGS, UNIFICACIÓN, CERO DUPLICADOS Y DICCIONARIO CENTRAL

> [!IMPORTANT]
> **ESTA REGLA ES DE CUMPLIMIENTO OBLIGATORIO Y PERMANENTE PARA CUALQUIER AGENTE DE ANTIGRAVITY EN CUALQUIER INTERVENCIÓN SOBRE ESTE REPOSITORIO.**
> NINGÚN agente tiene permitido agregar texto visible para el usuario final directamente en archivos `.tsx`, `.jsx`, `.html` o `.ts`.
> Asimismo, NINGÚN agente tiene permitido introducir cadenas duplicadas, claves huérfanas o desorden en `src/constants/strings.json`.

---

## 1. Regla de Oro: Centralización en `src/constants/strings.json`

1. **PROHIBICIÓN TOTAL DE TEXTOS HARDCODEADOS EN UI:**
   - Queda terminantemente prohibido incluir cadenas de texto visibles (literales en etiquetas JSX, atributos `placeholder`, `title`, `aria-label`, mensajes de alerta, títulos de modales, nombres de columnas de tablas, opciones de selects) en el código fuente de los componentes.
   
2. **CENTRALIZACIÓN OBLIGATORIA:**
   - TODO texto nuevo o modificado debe residir en `src/constants/strings.json`.
   - Se debe importar el diccionario semántico:
     ```tsx
     import { STRINGS } from '../constants/strings'; // o strings.json
     ```
   - Y referenciar la clave correspondiente:
     ```tsx
     <label>{STRINGS.common.clientName}</label>
     <input placeholder={STRINGS.common.placeholderEmailExample} />
     <button title={STRINGS.common.delete}>{STRINGS.common.delete}</button>
     ```

---

## 2. Regla de No Duplicación y Unificación de Strings

1. **PROHIBICIÓN DE TEXTOS REPETIDOS BAJO DISTINTAS CLAVES:**
   - Queda prohibido declarar valores de texto idénticos bajo diferentes nombres de clave (por ejemplo: `realArrivalAta: "ATA"` y `ataLabel: "ATA"`).
   - Si un texto representa el mismo concepto o literal (como `"Borrador"`, `"ATA"`, `"ATD"`, `"ETD"`, `"ETA"`, `"Teléfono"`, `"Correo Electrónico"`, `"Dirección"`, `"Exportar PDF"`, `"Exportar Excel"`), **DEBE reutilizarse la clave existente o promoverse a `STRINGS.common.*`**.

2. **REUTILIZACIÓN TRANSVERSAL EN `common.*`:**
   - Términos comunes a múltiples módulos (acciones, estados de flujo, siglas de transporte IATA/marítimo, encabezados estándar) deben residir exclusivamente en la sección `common` de `strings.json`.

---

## 3. Regla de Cero Claves Huérfanas (Dead Code), Limpieza al Borrar Código y Orden Alfabético

1. **CERO CLAVES HUÉRFANAS:**
   - Toda clave declarada en `src/constants/strings.json` debe estar en uso activo en el código (`.tsx`, `.ts`).
   - Está prohibido registrar claves "por si acaso" o mantener claves obsoletas tras una refactorización.

2. **LIMPIEZA OBLIGATORIA AL BORRAR O REFACTORIZAR CÓDIGO:**
   - Al eliminar o refactorizar cualquier bloque de código, componente, formulario o plantilla que contenga llamadas a `STRINGS.modulo.clave`, el agente **DEBE verificar si dicha clave se utiliza en al menos una ocasión más en el proyecto**.
   - Si la clave ya **no se utiliza en ninguna otra parte**, el agente **DEBE eliminar inmediatamente dicha clave de `src/constants/strings.json`**.
   - Queda estrictamente prohibido dejar claves residuales cuyo consumidor único haya sido borrado.

3. **ORDEN ALFABÉTICO ESTRICTO:**
   - Las secciones de `src/constants/strings.json` deben mantenerse en estricto orden alfabético (`app`, `auth`, `awb`, `billingConcepts`, `bl`, `blCreate`, `clients`, `common`, `instructionCreate`, `instructions`, `navigation`, `operations`, `previewPill`, `quotationCreate`, `quotations`, `shipmentCreate`, `shipmentDetail`, `thirdParties`, `users`).
   - Las claves dentro de cada sección deben mantenerse siempre ordenadas alfabéticamente de la `A` a la `Z`.

---

## 4. Normalización Terminológica No Negociable

Se debe usar de manera inequívoca y consistente el término canónico en español institucional:

| Concepto | Término Canónico Obligatorio | Expresiones Prohibidas (NO USAR) |
| :--- | :--- | :--- |
| Persona que recibe la carga | **Consignatario** | Consignee, destinatario de carga |
| Línea transportadora / Naviera / Aerolínea | **Transportador** | Carrier, línea transportadora, fletador |
| Mensaje electrónico | **Correo Electrónico** | Correo, email, e-mail, mail |
| Propuesta económica para cliente | **Cotización** | Oferta, presupuesto, quote, estimación |
| Instrucción para coordinar embarque | **Instrucción de Embarque** | Shipping instruction, SI, orden de embarque, minuta |
| Guía aérea individual/hija | **Guía Hija** | HAWB, House Air Waybill, guía interna |
| Guía aérea principal/aerolínea | **Guía Master** | MAWB, Master Air Waybill, guía madre |
| Documento marítimo para cliente | **House B/L** | Libre traducción de Bill of Lading, BL Hija |
| Documento marítimo naviera | **Master B/L** | BL Madre, Ocean Bill of Lading |

---

## 5. Excepciones Técnicas Permitidas (Categoría A)

Las únicas cadenas que pueden permanecer como literales en el código son aquellas requeridas por la sintaxis y estándares técnicos:
- Nombres de columnas o tablas de bases de datos (ej. `'shipments'`, `'do_number'`, `'created_at'`).
- Códigos de moneda ISO 4217 (ej. `'USD'`, `'COP'`, `'EUR'`).
- Coordenadas o fórmulas en librerías de documentos (ej. `'A1'`, `'B2'`, `exceljs`, `docx`).
- Claves de eventos o nombres de componentes / iconos de Lucide (ej. `'ArrowLeft'`, `'Save'`).
- Rutas de navegación URL (ej. `'/operations'`, `'/shipments/:id'`).
- Códigos IATA oficiales estrictos (ej. `'N.V.D.'`, `'N.C.V.'`, `'N.I.L.'`).

---

## 6. Verificación y Validación Automática Obligatoria

Al finalizar cualquier intervención que modifique componentes, vistas o textos, el agente DEBE ejecutar:
```powershell
npm run check:strings
```
El validador audita y bloquea con código de salida `1` ante:
- Textos JSX o atributos UI hardcodeados.
- Términos no normalizados.
- Claves huérfanas en `strings.json`.
- Textos duplicados entre distintas claves en `strings.json`.
- Desorden alfabético en secciones o claves de `strings.json`.

Si el validador reporta alguna violación, el agente tiene la obligación inexcusable de corregirla antes de dar por terminada su respuesta.
