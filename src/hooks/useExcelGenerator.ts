import { useState, useCallback } from 'react';
import ExcelJS from 'exceljs';
import type { ShippingInstruction, ShippingInstructionConcept, Quotation } from '../types/commercial';
import type { HouseBillOfLading } from '../types/bl';

async function downloadWorkbook(workbook: ExcelJS.Workbook, fileName: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  row.alignment = { vertical: 'middle', horizontal: 'left' };
  row.height = 22;
}

function styleSectionRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFF6600' } };
  row.height = 20;
}

const HEADER_CELL_MAP: Record<string, string> = {
  fecha_creacion: 'D4',
  do_number: 'D5',
  comercial: 'D6',
  oferta: 'J6',
  cliente: 'D7',
  credito: 'J7',
  contacto: 'D8',
  telefono: 'D9',
  correo: 'D10',
  incoterm: 'D14',
  via: 'D15',
  complemento: 'J15',
  ruta: 'D16',
  modalidad: 'J16',
  tipo_de_embarque: 'D17',
};

function writeCellValue(sheet: any, cellRef: string, value: any) {
  const targetCell = sheet.getCell(cellRef);
  const masterCell = targetCell.master
    ? sheet.getCell(targetCell.master.address)
    : targetCell;
  masterCell.value = value;
}

export function useExcelGenerator() {
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  /**
   * Genera y descarga el archivo Excel oficial (.xlsx) de Instrucciones de Embarque
   * utilizando la plantilla original plantilla-instrucciones.xlsx.
   */
  const exportInstructionToExcel = useCallback(async (
    instruction: ShippingInstruction,
    concepts: ShippingInstructionConcept[] = instruction.concepts || []
  ) => {
    setIsExporting(true);
    setExportError(null);

    try {
      // 1. Obtener la plantilla oficial desde /plantilla-instrucciones.xlsx
      const response = await fetch('/plantilla-instrucciones.xlsx');
      if (!response.ok) {
        throw new Error('No se pudo cargar la plantilla oficial de Excel');
      }
      const arrayBuffer = await response.arrayBuffer();

      // 2. Cargar en ExcelJS
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);

      const sheet = workbook.getWorksheet('FORMATO INSTRUCCIONES') || workbook.worksheets[0];
      if (!sheet) {
        throw new Error('La plantilla no contiene la hoja de instrucciones requerida');
      }

      // 3. Escribir campos del encabezado
      const fields: Record<string, string> = {
        fecha_creacion: instruction.fecha_creacion || '',
        do_number: instruction.do_number || '',
        comercial: instruction.comercial || '',
        oferta: instruction.oferta || '',
        cliente: instruction.cliente || '',
        credito: instruction.credito || '',
        contacto: instruction.contacto || '',
        telefono: instruction.telefono || '',
        correo: instruction.correo || '',
        incoterm: instruction.incoterm || '',
        via: instruction.via || '',
        complemento: instruction.complemento || '',
        ruta: instruction.ruta || '',
        modalidad: instruction.modalidad || '',
        tipo_de_embarque: instruction.tipo_de_embarque || '',
      };

      for (const [key, cell] of Object.entries(HEADER_CELL_MAP)) {
        if (fields[key] !== undefined) {
          writeCellValue(sheet, cell, fields[key]);
        }
      }

      // 4. Escribir conceptos de operaciones (filas 22 en adelante)
      concepts.forEach((concept, index) => {
        const rowNum = 22 + index;
        if (rowNum <= 41) {
          // Filas preformateadas en la plantilla
          let formaPago = concept.forma_pago || '';
          if (formaPago === 'CONTADO') formaPago = 'Prepaid';
          if (formaPago === 'CREDITO') formaPago = 'Collect';
          if (formaPago === 'CONSIGNACION') formaPago = 'N/A';

          writeCellValue(sheet, `C${rowNum}`, concept.concepto || '');
          writeCellValue(sheet, `D${rowNum}`, concept.proveedor || '');
          writeCellValue(sheet, `F${rowNum}`, formaPago);

          // Costo con moneda correcta
          const costoNum = concept.costo ? Number(String(concept.costo).replace(/[^\d.-]/g, '')) : NaN;
          writeCellValue(sheet, `H${rowNum}`, !isNaN(costoNum) && costoNum !== 0 ? costoNum : concept.costo || '');

          // Venta con moneda correcta
          const ventaNum = concept.venta ? Number(String(concept.venta).replace(/[^\d.-]/g, '')) : NaN;
          writeCellValue(sheet, `J${rowNum}`, !isNaN(ventaNum) && ventaNum !== 0 ? ventaNum : concept.venta || '');

          writeCellValue(sheet, `K${rowNum}`, concept.facturar_a || '');
        }
      });

      // 5. Escribir comentarios en el bloque de observaciones (C44)
      if (instruction.comentarios) {
        writeCellValue(sheet, 'C44', instruction.comentarios);
      }

      // 6. Generar buffer binario y descargar
      const cleanDo = (instruction.do_number || 'INSTRUCCION').replace(/[^a-zA-Z0-9_-]/g, '_');
      await downloadWorkbook(workbook, `Instruccion_Embarque_${cleanDo}.xlsx`);
    } catch (err: any) {
      console.error('Error al generar Excel de instrucción:', err);
      setExportError(err.message || 'Error al exportar a Excel');
    } finally {
      setIsExporting(false);
    }
  }, []);

  /**
   * Genera y descarga un libro Excel (.xlsx) estructurado para un House B/L marítimo.
   */
  const exportBlToExcel = useCallback(async (bl: HouseBillOfLading) => {
    setIsExporting(true);
    setExportError(null);
    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('HOUSE BILL OF LADING');
      sheet.columns = [
        { width: 26 },
        { width: 38 },
        { width: 24 },
        { width: 24 },
        { width: 24 },
      ];

      const titleRow = sheet.addRow([`INGELOX S.A.S. — HOUSE BILL OF LADING (HBL-${bl.bl_number || ''})`]);
      styleHeaderRow(titleRow);
      sheet.mergeCells(1, 1, 1, 5);

      sheet.addRow(['No. House B/L', `HBL-${bl.bl_number || ''}`, 'No. DO', bl.do_number || '--', '']);
      sheet.addRow(['No. Reserva (BKG)', bl.booking_number || '--', 'Fecha de Emisión', bl.date_of_issue || '--', bl.status?.toUpperCase() || 'BORRADOR']);

      styleSectionRow(sheet.addRow(['PARTES DEL CONTRATO']));
      sheet.addRow(['Exportador / Remitente', bl.shipper_name || '', 'Identificación', bl.shipper_nit || '', bl.shipper_city_country || '']);
      sheet.addRow(['Dirección Exportador', bl.shipper_address || '', 'ZIP', bl.shipper_zip || '', '']);
      sheet.addRow(['Consignatario', bl.consignee_name || '', 'Identificación', bl.consignee_tax_id || '', bl.consignee_city_country || '']);
      sheet.addRow(['Dirección Consignatario', bl.consignee_address || '', 'Correo Electrónico', bl.consignee_email || '', '']);
      sheet.addRow(['Notificante', bl.notify_name || '', 'Identificación', bl.notify_tax_id || '', bl.notify_city_country || '']);
      sheet.addRow(['Agente de Carga', bl.agent_name || '', 'Identificación', bl.agent_nit || '', bl.agent_phone || '']);

      styleSectionRow(sheet.addRow(['RUTA Y MOTONAVE']));
      sheet.addRow(['Motonave / Buque', bl.ocean_vessel || '', 'Viaje', bl.voyage_number || '', '']);
      sheet.addRow(['Lugar de Recepción', bl.place_of_receipt || '', 'Puerto de Carga', bl.port_of_loading || '', '']);
      sheet.addRow(['Puerto de Descarga', bl.port_of_discharge || '', 'Lugar de Entrega', bl.place_of_delivery || '', '']);

      styleSectionRow(sheet.addRow(['CONTENEDORES Y CARGA']));
      const containerHeader = sheet.addRow(['No. Contenedor', 'No. Precinto', 'Tipo Contenedor', 'Bultos', 'Tipo de Bulto']);
      styleHeaderRow(containerHeader);
      (bl.containers || []).forEach((c) => {
        sheet.addRow([c.container_number, c.seal_number, c.container_type, c.num_packages, c.package_type]);
      });

      styleSectionRow(sheet.addRow(['ESPECIFICACIONES Y FLETE']));
      sheet.addRow(['Descripción de Mercancía', bl.description_of_goods || '', 'Subpartida HS', bl.hs_code || '', '']);
      sheet.addRow(['Marcas y Números', bl.marks_and_numbers || '', 'Peso Bruto (kg)', bl.gross_weight_kg || 0, `Volumen (CBM): ${bl.measurement_cbm || 0}`]);
      sheet.addRow(['Pago de Flete', bl.freight_payment || '', 'Monto Flete', `${bl.freight_currency || 'USD'} ${bl.freight_amount || 0}`, `Liberación: ${bl.release_type || ''}`]);
      sheet.addRow(['Originales', bl.num_originals ?? 0, 'Fecha Abordo', bl.shipped_on_board_date || '--', '']);

      const cleanBl = (bl.bl_number || 'BL').replace(/[^a-zA-Z0-9_-]/g, '_');
      await downloadWorkbook(workbook, `HBL_${cleanBl}.xlsx`);
    } catch (err: any) {
      console.error('Error al generar Excel de BL:', err);
      setExportError(err.message || 'Error al exportar BL a Excel');
    } finally {
      setIsExporting(false);
    }
  }, []);

  /**
   * Genera y descarga un libro Excel (.xlsx) estructurado para una Cotización Comercial.
   */
  const exportQuotationToExcel = useCallback(async (quotation: Quotation) => {
    setIsExporting(true);
    setExportError(null);
    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('COTIZACION');
      sheet.columns = [
        { width: 10 },
        { width: 42 },
        { width: 14 },
        { width: 12 },
        { width: 18 },
        { width: 16 },
        { width: 18 },
      ];

      const titleRow = sheet.addRow([`INGELOX S.A.S. — COTIZACIÓN COMERCIAL ${quotation.consecutivo || ''}`]);
      styleHeaderRow(titleRow);
      sheet.mergeCells(1, 1, 1, 7);

      sheet.addRow(['Consecutivo', quotation.consecutivo || '', 'Fecha', quotation.fecha || '', 'Validez', quotation.validez || '', quotation.estado?.toUpperCase() || 'BORRADOR']);
      sheet.addRow(['Cliente', quotation.cliente_nombre || '', 'NIT', quotation.cliente_nit || '', 'Asesor', quotation.vendedor || '', quotation.forma_pago || '']);
      sheet.addRow(['Dirección', quotation.cliente_direccion || '', 'Teléfono', quotation.cliente_telefono || '', 'Vía / Modalidad', `${quotation.via || ''} · ${quotation.tipo_embarque || ''}`, `Moneda: ${quotation.moneda || 'USD'}`]);

      sheet.addRow([]);
      const itemsHeader = sheet.addRow(['#', 'Concepto', 'Cantidad', 'Moneda', 'Valor Unitario', 'IVA', 'Total']);
      styleHeaderRow(itemsHeader);

      (quotation.items || []).forEach((item, idx) => {
        sheet.addRow([
          idx + 1,
          item.concepto || '',
          item.cantidad || 1,
          item.moneda || quotation.moneda || 'USD',
          Number(item.valor_unitario) || 0,
          Number(item.iva) || 0,
          Number(item.total) || 0,
        ]);
      });

      sheet.addRow([]);
      sheet.addRow(['', '', '', '', 'Subtotal', quotation.moneda, Number(quotation.subtotal) || 0]);
      sheet.addRow(['', '', '', '', 'IVA Total', quotation.moneda, Number(quotation.total_iva) || 0]);
      const totalRow = sheet.addRow(['', '', '', '', 'TOTAL COTIZACIÓN', quotation.moneda, Number(quotation.total) || 0]);
      totalRow.font = { bold: true };

      if (quotation.observaciones) {
        sheet.addRow([]);
        sheet.addRow(['Observaciones', quotation.observaciones]);
      }

      const cleanQuote = (quotation.consecutivo || 'COTIZACION').replace(/[^a-zA-Z0-9_-]/g, '_');
      await downloadWorkbook(workbook, `Cotizacion_${cleanQuote}.xlsx`);
    } catch (err: any) {
      console.error('Error al generar Excel de cotización:', err);
      setExportError(err.message || 'Error al exportar cotización a Excel');
    } finally {
      setIsExporting(false);
    }
  }, []);

  return {
    exportInstructionToExcel,
    exportBlToExcel,
    exportQuotationToExcel,
    isExporting,
    exportError,
  };
}
