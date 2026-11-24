const fs = require('fs');
const s = JSON.parse(fs.readFileSync('src/constants/strings.json', 'utf8'));

const candidates = {
  doNumber: 'Número de DO',
  creationDate: 'Fecha de Creación',
  issueDate: 'Fecha de Emisión',
  commercialAdvisor: 'Asesor Comercial',
  contactPerson: 'Contacto / Atención',
  shipperLabel: 'Exportador / Remitente',
  consigneeLabel: 'Consignatario',
  carrierLabel: 'Transportador',
  origin: 'Origen',
  destination: 'Destino',
  container: 'Contenedor / Placa',
  transportDoc: 'Doc. Transporte / BKG',
  notes: 'Observaciones',
  initialStatusLabel: 'Estado Operativo Inicial',
  bookingStatusLabel: 'Estado de Booking',
  cargoTypeLabel: 'Tipo de Carga',
  cutoffLabel: 'Cutoff Documental',
  autofillFromQuotation: 'Autocompletar con información de Cotización',
  selectQuotationPlaceholder: '-- Seleccionar cotización comercial aprobada o enviada --',
  autofillFromInstruction: 'Autocompletar con información de Instrucción de Embarque',
  selectInstructionPlaceholder: '-- Seleccionar Instrucción de Embarque --',
  autofillFromShipment: 'Autocompletar con información de Operación (Tráfico)',
  selectShipmentPlaceholder: '-- Seleccionar Operación / Carga --'
};

for (const [k, v] of Object.entries(candidates)) {
  const matches = [];
  for (const [sec, keys] of Object.entries(s)) {
    for (const [itemKey, itemVal] of Object.entries(keys)) {
      if (typeof itemVal === 'string' && itemVal.trim().toLowerCase() === v.trim().toLowerCase()) {
        matches.push(sec + '.' + itemKey);
      }
    }
  }
  console.log(`${k} ("${v}") --> ${matches.join(', ') || '[OK TO ADD]'}`);
}
