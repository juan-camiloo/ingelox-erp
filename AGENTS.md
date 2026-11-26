# Reglas de Proyecto: Ingelox ERP

> **Ámbito de Aplicación:** Todo el repositorio `ingelox_erp`. Aplica obligatoriamente a cualquier agente de Antigravity en cada intervención, generación o refactorización de código.

---

## 1. Regla de Oro: Prohibido Textos Hardcodeados en Interfaz (Cero Hardcoding)

Está **estrictamente prohibido** escribir cadenas literales en lenguaje natural directamente en el código de componentes de React, funciones de eventos o plantillas de interfaz gráfica.

### Lo que NUNCA se debe hacer:
* ❌ Escribir textos directos en JSX: `<label>Razón Social</label>`, `<button>Guardar</button>`, `<p>No hay datos</p>`, `<span>Cargando...</span>`.
* ❌ Escribir mensajes en diálogos nativos del navegador: `alert("Operación guardada")`, `confirm("¿Desea eliminar?")`.
* ❌ Escribir placeholders o tooltips literales: `placeholder="Buscar por DO..."`, `title="Ver detalles"`, `aria-label="Cerrar modal"`.

### Lo que SIEMPRE se debe hacer:
* ✅ Importar el objeto centralizado de cadenas:
  ```typescript
  import { STRINGS } from '../constants/strings'; // o ruta relativa correspondiente
  ```
* ✅ Consumir la clave semántica correspondiente:
  ```tsx
  <label className="erp-label">{STRINGS.shipmentCreate.clientName}</label>
  <button className="erp-btn-primary">{STRINGS.common.save}</button>
  <input placeholder={STRINGS.operations.searchPlaceholder} />
  ```
* ✅ Si se requiere un nuevo texto o mensaje que aún no existe en el diccionario:
  1. Agregar la clave en el módulo correspondiente dentro de `src/constants/strings.json`.
  2. Debido a que `src/constants/strings.ts` exporta `type AppStrings = typeof stringsJson;`, TypeScript actualizará automáticamente el autocompletado y validación de tipos.
  3. Consumir la nueva clave `{STRINGS.modulo.clave}` en el componente.

---

## 2. Regla de Cero Textos Duplicados, Cero Claves Huérfanas y Orden Alfabético en `strings.json`

Está **estrictamente prohibido** degradar la calidad o coherencia del archivo central de textos:

1. **Cero Duplicados:** Nunca crear una clave con el mismo valor textual que otra ya existente (ej: `realArrivalAta: "ATA"` y `ataLabel: "ATA"`). Si un texto ya existe en `STRINGS.common.*` o en cualquier módulo, DEBE reutilizarse o promoverse a `STRINGS.common.*`.
2. **Cero Claves Huérfanas (Dead Code):** Toda clave declarada en `src/constants/strings.json` debe estar en uso activo en componentes (`.tsx` o `.ts`). Está prohibido dejar claves declaradas sin utilizar.
3. **Limpieza Obligatoria al Borrar Código:** Al eliminar o refactorizar cualquier bloque de código que contenga llamadas a `STRINGS.modulo.clave`, se debe comprobar de inmediato si dicha clave se utiliza en al menos una ocasión más en el proyecto. De lo contrario (si era su único uso), DEBE eliminarse inmediatamente de `src/constants/strings.json`.
4. **Orden Alfabético:** Las secciones y las claves dentro de cada sección en `strings.json` deben mantenerse en riguroso orden alfabético de la `A` a la `Z`.

---

## 3. Normalización de Términos (Vocabulario Obligatorio del ERP)

Todo agente debe mantener estricta consistencia léxica. Nunca se deben usar sinónimos o mezclas de idiomas para referirse a la misma entidad operativa:

| Entidad | Término Obligatorio | Términos Prohibidos en Español |
| :--- | :--- | :--- |
| Canal de correo | **Correo Electrónico** | Email, E-mail, Correo electrónico (inconsistente) |
| Empresa de transporte | **Transportador** | Carrier, Línea Transportadora, Fletero |
| Receptor de la carga | **Consignatario** | Consignee, Destinatario final, Importador (en contexto general) |
| Remitente / Expedidor | **Exportador / Remitente** | Shipper, Despachador (en español) |
| Propuesta comercial | **Cotización** | Oferta comercial, Presupuesto, Quote |
| Documento de despacho | **Instrucción de Embarque** | Shipping Instruction, Orden de Embarque |
| Documento Aéreo Consolidado | **Guía Hija** | House Air Waybill, HAWB, Guía nieta |
| Documento Aéreo Principal | **Guía Master** | Master Air Waybill, MAWB |
| Documento Marítimo | **House B/L** o **Conocimiento de Embarque** | Bill of Lading (cuando se traduce libremente) |

---

## 4. Excepciones Técnicas y Estándares (Categoría A)

Las siguientes cadenas literales **DEBEN o PUEDEN** permanecer hardcodeadas por razones de protocolo o sintaxis del sistema:

1. **Estándares Internacionales Obligatorios en Inglés:**
   * **IATA Resolution 600a para Guías Aéreas:** `AIR WAYBILL`, `ORIGINAL 1 (FOR ISSUING CARRIER)`, `ORIGINAL 2 (FOR CONSIGNEE)`, `ORIGINAL 3 (FOR SHIPPER)`, `AS AGREED`, `N.V.D.` (No Value Declared), `N.C.V.` (No Customs Value), `N.I.L.` (No Insurance Limit).
   * **Incoterms Oficiales de la Cámara de Comercio Internacional (ICC 2020):** `EXW`, `FCA`, `FAS`, `FOB`, `CFR`, `CIF`, `CPT`, `CIP`, `DAP`, `DPU`, `DDP`.
2. **Plantillas Binarias de Excel:**
   * Coordenadas de celdas (`'B4'`, `'D4'`, `'J6'`, `'C22'`) y nombres de hojas preexistentes (`'FORMATO INSTRUCCIONES'`) en `useExcelGenerator.ts` y `useAwbExcelGenerator.ts`.
3. **Sintaxis Técnica del Backend y Enrutador:**
   * Nombres de tablas/RPCs de Supabase (`'shipments'`, `'profiles'`, `'quotations'`).
   * Rutas internas de React Router (`'/operations'`, `'/shipments/:id'`).
   * Claves técnicas de almacenamiento (`localStorage.getItem('ingelox-theme')`, `'ingelox_login_draft'`).
   * Uniones de tipos de TypeScript (`'air' | 'maritime' | 'land'`, `'expo' | 'impo'`).
   * Cadenas de configuración regional (`'es-CO'`, `'en-US'`).

---

## 5. Verificación Obligatoria Antes de Finalizar Cada Tarea

Antes de dar por concluida cualquier intervención:
1. Ejecutar `npm run check:strings` para confirmar:
   - **0 textos o atributos JSX hardcodeados**.
   - **100% de terminología normalizada**.
   - **0 claves huérfanas en strings.json**.
   - **0 textos duplicados en strings.json**.
   - **Orden alfabético riguroso de secciones y claves**.
2. Ejecutar `npm run build` (`tsc -b && vite build`) para confirmar **0 errores de compilación de TypeScript y 0 fallos de empaquetado**.
3. Verificar que la interfaz no se rompa ni desborde en ninguna resolución (desde móviles de 320px hasta desktop).

---

## 6. Regla Obligatoria de Diseño Responsivo y Breakpoints (Cero Roturas de UI)

Ningún agente o sesión de Antigravity tiene permitido entregar interfaces que se rompan, desborden horizontalmente (`overflow-x` no deseado), compriman títulos o superpongan controles en cualquier resolución:

### 1. Escala Canónica de Breakpoints:
* **Mobile Ultra-Compacto (`< 640px` / 320px - 639px):**
  - Disposición vertical (`flex-col w-full`).
  - Prohibidos anchos mínimos rígidos (`min-w-[...]`) mayores a 260px que fuercen desbordamiento.
  - Títulos con `break-words` o `truncate min-w-0`.
  - Controles y filtros agrupados en `grid grid-cols-2 gap-2` o `w-full`.
* **Tablet / Móvil Horizontal (`sm`: >= 640px):**
  - Parejas de filtros y acciones en 2 columnas, toolbars con `flex-wrap`.
* **Tablet Vertical / Laptop Compacta (`md`: >= 768px):**
  - Barras de filtro pasan a fila flexible (`md:flex md:items-center`). Grids en 2 columnas.
* **Laptop / Escritorio Estándar (`lg`: >= 1024px):**
  - Encabezados de página con hasta 3 botones pueden alinearse en fila (`lg:flex-row lg:items-center`).
* **Escritorio Amplio (`xl` / `2xl`: >= 1280px):**
  - Encabezados con más de 3 botones o selectores pasan a fila (`xl:flex-row xl:items-center`).

### 2. Patrones de Maquetación Obligatorios:
* **Encabezados con Acciones (Toolbars):**
  - Título SIEMPRE con contenedor `min-w-0 flex-1` y `truncate`.
  - Botones con `flex-wrap shrink-0`. PROHIBIDO usar `sm:flex-nowrap` con más de 2 botones.
  - Para páginas con múltiples acciones/selectores (Guía Aérea, Instrucción, Cotización), mantener `flex-col` hasta `lg:` o `xl:`.
* **Cabeceras de Secciones en Grids:**
  - En tarjetas divididas (`grid md:grid-cols-2`), los encabezados con selectores o botones auxiliares DEBEN usar `flex-col sm:flex-row sm:items-center justify-between gap-2` para evitar aplastar el título.
* **Filtros y Selects:**
  - En pantallas móviles, los selects deben usar `grid grid-cols-2 gap-2` o `w-full`.
  - Todo `<select>` en barra de filtros debe incluir `w-full min-w-0 max-w-full truncate`.
* **Avisos de Estado / Autoguardado:**
  - Banners con texto y botón deben usar `flex-col md:flex-row md:items-center justify-between gap-2.5`.
* **Regla Anti-Zoom Móvil (iOS / Android):**
  - Todo input, select o textarea debe usar tamaño base mínimo de 16px en móvil: `text-base sm:text-xs py-2.5 sm:py-2`.
* **Vistas de Lista / Datos:**
  - En móviles (`< md`), la información densa debe presentarse mediante tarjetas compactas (cards) con métricas clave y badges semánticos en lugar de tablas comprimidas ilegibles.

---

## 7. Estándar Canónico de Acciones en Listas y Vistas de Detalle

Todo módulo del ERP DEBE respetar la separación estricta entre acciones de lista y acciones de detalle/edición utilizando los componentes reutilizables oficiales:

### 1. Listas y Tarjetas (Máximo 3 Acciones):
* Toda fila de tabla (`>= md`) y tarjeta móvil (`< md`) DEBE usar el componente [`ListActionGroup`](file:///c:/Users/usuario/ingelox_erp/src/components/common/ListActionGroup.tsx).
* Solo se permiten un máximo de **3 acciones**:
  1. **Editar** (`onEdit`): abre el editor o detalle de la entidad.
  2. **Generar PDF** (`onPdf`) — o acción secundaria equivalente (`secondaryAction`, ej: Actualización Rápida en Control de Tráfico), o bien omitida si la entidad no genera PDF/acción secundaria (ej: Terceros, Conceptos, Empresas en Tracking, Usuarios).
  3. **Eliminar** (`onDelete`): elimina o desactiva lógicamente el registro tras confirmación explícita.
* **Prohibido** colocar botones de *Vista Previa*, *Exportar Excel* o *Generar otro documento* dentro de las filas/tarjetas de lista.

### 2. Vistas de Detalle / Edición de Documentos:
* Todo formulario/detalle de documento editable DEBE usar el componente [`DocumentDetailToolbar`](file:///c:/Users/usuario/ingelox_erp/src/components/common/DocumentDetailToolbar.tsx).
* Debe mostrar en orden coherente: selectores/flujo específicos (como `children`), **Vista Previa** (`onPreview`), **Generar PDF** (`onPrintPdf`), **Exportar en Excel** (`onExportExcel` en todo documento editable), **Eliminar** (`onDelete`, opcional cuando se edita un registro existente) y **Guardar** (`onSave`).
* Las guías de transporte (`AwbListPage` / `BlListPage` y `WaybillCard`) DEBEN presentar exactamente la misma estructura de columnas y métricas normalizadas (Número/Sub-badge, DO, Transportador y Ruta, Exportador/Consignatario, Peso/Volumen, Flete/Tarifa y Estado).


