---
title: Regla Mandatoria de Diseño Responsivo y Breakpoints Estrictos (Cero Roturas de UI)
description: Regla de cumplimiento obligatorio y permanente para cualquier sesión de Antigravity en Ingelox ERP. Exige total adaptabilidad visual desde 320px hasta 4K, prohibiendo desbordamientos horizontales, solapamiento o compresión ilegible de textos y controles.
always_on: true
---

# REGLA OBLIGATORIA: DISEÑO RESPONSIVO Y GOBIERNO DE BREAKPOINTS (CERO ROTURAS DE UI)

> [!IMPORTANT]
> **ESTA REGLA ES DE CUMPLIMIENTO OBLIGATORIO Y PERMANENTE PARA CUALQUIER AGENTE DE ANTIGRAVITY EN CUALQUIER INTERVENCIÓN SOBRE ESTE REPOSITORIO.**
> Ninguna pantalla, modal, formulario, barra de herramientas o tarjeta puede romperse, desbordarse horizontalmente (`overflow-x` no deseado), comprimir textos hasta hacerlos ilegibles o superponer controles en ninguna resolución de pantalla (desde móviles ultra-compactos de 320px hasta monitores 4K).

---

## 1. Escala Canónica de Breakpoints del Proyecto

Todas las vistas e implementaciones deben diseñarse bajo enfoque *Mobile-First*, respetando estrictamente los siguientes rangos de resolución basados en Tailwind CSS:

| Breakpoint | Ancho Mínimo | Dispositivos Objetivo | Comportamiento Obligatorio |
| :--- | :--- | :--- | :--- |
| **Mobile Ultra-Compacto** | `Base (< 640px)` (320px - 639px) | iPhone SE, Galaxy S, dispositivos de 320px a 414px | Disposición vertical en columna (`flex-col w-full`). Títulos con `break-words` o `truncate min-w-0`. Prohibido anchos fijos (`min-w-[...]`) mayores a 260px. Selects y botones en ancho completo o `grid grid-cols-2 gap-2`. |
| **Tablet / Móvil Horizontal (`sm`)** | `sm: (>= 640px)` | Pantallas móviles grandes y phablets | Emparejamiento de controles de filtro en 2 columnas, toolbars en `flex-wrap`. |
| **Tablet Vertical / Laptop Compacta (`md`)** | `md: (>= 768px)` | iPads, tablets, paneles divididos | Controles de búsqueda y filtros pasan a fila flexible (`md:flex md:items-center`). Grids de datos se muestran en 2 columnas. |
| **Laptop / Escritorio Estándar (`lg`)** | `lg: (>= 1024px)` | Laptops de 13"-14", monitores estándar | Encabezados de página con hasta 3 botones pueden alinearse en fila (`lg:flex-row lg:items-center`). |
| **Escritorio Amplio (`xl` / `2xl`)** | `xl: (>= 1280px)` | Pantallas de 15"+, monitores de escritorio y ultra-wide | Encabezados complejos (más de 3 botones o selectores múltiples) pasan a fila horizontal con espaciado amplio. |

---

## 2. Patrones Arquitecturales de UI Obligatorios

### A. Encabezados de Página (Page Headers)
* **Problema prohibido:** Títulos colisionando o aplastándose horizontalmente contra botones de acción.
* **Patrón obligatorio:**
  - Si el encabezado tiene **hasta 3 botones**: usar `flex flex-col lg:flex-row lg:items-center justify-between gap-4`.
  - Si el encabezado tiene **más de 3 botones o selectores** (ej. Guía Aérea, Instrucción de Embarque): usar `flex flex-col xl:flex-row xl:items-center justify-between gap-4`.
  - El contenedor del título **SIEMPRE** debe llevar `min-w-0 flex-1`:
    ```tsx
    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <h1 className="text-xl sm:text-2xl font-bold text-erp-text-primary truncate">
          {STRINGS.modulo.titulo}
        </h1>
      </div>
      <div className="flex items-center gap-2 flex-wrap shrink-0">
        {/* Botones de acción */}
      </div>
    </div>
    ```
  - **PROHIBIDO** usar `sm:flex-nowrap` o `whitespace-nowrap` en toolbars que contengan más de 2 botones sin permitir envoltura (`flex-wrap`).

### B. Cabeceras de Secciones y Tarjetas en Grids (`md:grid-cols-2`)
* **Problema prohibido:** Título de sección ("INFORMACIÓN DEL REMITENTE") aplastado contra un selector o botón auxiliar ("Autollenar Tercero...").
* **Patrón obligatorio:**
  ```tsx
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-erp-border/40">
    <h3 className="font-semibold text-xs sm:text-sm text-erp-text-primary truncate min-w-0">
      {STRINGS.modulo.seccion}
    </h3>
    <select className="w-full sm:w-auto sm:max-w-[180px] truncate text-xs">
      {/* Opciones */}
    </select>
  </div>
  ```

### C. Barras de Búsqueda y Filtros (`erp-filter-bar`)
* **Problema prohibido:** Selectores de filtro desbordando o cortando su texto sin elipsis.
* **Patrón obligatorio:**
  - El contenedor de filtros secundarios en mobile debe usar `grid grid-cols-2 gap-2 flex-1 md:flex md:items-center md:gap-2.5`.
  - Todo `<select>` en barra de filtros debe incluir `w-full min-w-0 max-w-full truncate`.
  - La barra contenedora debe usar `flex flex-col md:flex-row items-stretch md:items-center gap-2.5`.

### D. Avisos de Estado y Autoguardado (Alert / Status Banners)
* **Problema prohibido:** Textos de alerta encimándose con botones de acción ("Descartar borrador").
* **Patrón obligatorio:**
  ```tsx
  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 p-3 rounded-lg">
    <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1 text-xs sm:text-sm">
      {/* Texto de estado */}
    </div>
    <div className="shrink-0 flex items-center gap-2">
      {/* Botón de acción */}
    </div>
  </div>
  ```

### E. Prevención de Zoom Indeseado en Dispositivos Móviles (iOS / Android)
* En todo `input`, `select` o `textarea`, la tipografía base en móviles debe ser de al menos 16px para evitar que iOS Safari active el zoom forzado al hacer foco:
  ```css
  /* Clase estándar del ERP */
  text-base sm:text-xs py-2.5 sm:py-2
  ```

### F. Visualización de Datos en Listas (Cards vs Tablas)
* En resoluciones móviles (`< md`), la información tabular densa debe alternar a formato de **tarjetas compactas (cards)** que prioricen la información más relevante (ej. DO, Cliente, Estado, Fechas clave) con badges semánticos, reservando tablas completas únicamente para resoluciones donde haya espacio suficiente o habilitando contenedor con desplazamiento horizontal explícito (`overflow-x-auto`).

---

## 3. Lista de Chequeo Obligatoria Pre-Finalización

Antes de dar por concluida cualquier tarea de desarrollo o diseño:
1. **Comprobación en Resoluciones Críticas:**
   - [ ] Móvil estrecho (320px - 360px): ¿Hay desbordamiento horizontal en la página? ¿Se leen los títulos?
   - [ ] Móvil estándar (375px - 414px): ¿Los filtros y botones se apilan armónicamente?
   - [ ] Tablet (768px - 1024px): ¿Los encabezados con más de 3 botones evitan aplastar el título?
   - [ ] Desktop (>= 1280px): ¿El layout aprovecha el ancho sin deformar elementos?
2. **Cero Textos Hardcodeados:** Mantener estricto cumplimiento de `src/constants/strings.json`.
3. **Compilación Limpia:** Ejecutar `npm run build` confirmando **0 errores de TypeScript y empaquetado exitoso**.
