const fs = require('fs');
const path = require('path');

const stringsPath = path.resolve(__dirname, '../src/constants/strings.json');
const strings = JSON.parse(fs.readFileSync(stringsPath, 'utf8'));

// Keys to add to common
const newCommonKeys = {
  autofillFromInstruction: "Autocompletar con información de Instrucción de Embarque",
  autofillFromQuotation: "Autocompletar con información de Cotización",
  autofillFromShipment: "Autocompletar con información de Operación (Tráfico)",
  bookingStatusLabel: "Estado de Booking",
  cargoTypeLabel: "Tipo de Carga",
  carrierLabel: "Transportador",
  commercialAdvisor: "Asesor Comercial",
  consigneeLabel: "Consignatario",
  contactPerson: "Contacto / Atención",
  container: "Contenedor / Placa",
  creationDate: "Fecha de Creación",
  cutoffLabel: "Cutoff Documental",
  destination: "Destino",
  doNumber: "Número de DO",
  initialStatusLabel: "Estado Operativo Inicial",
  issueDate: "Fecha de Emisión",
  notes: "Observaciones",
  origin: "Origen",
  selectInstructionPlaceholder: "-- Seleccionar Instrucción de Embarque --",
  selectQuotationPlaceholder: "-- Seleccionar Cotización Comercial --",
  selectShipmentPlaceholder: "-- Seleccionar Operación / Carga --",
  shipperLabel: "Exportador / Remitente",
  transportDoc: "Doc. Transporte / BKG"
};

for (const [k, v] of Object.entries(newCommonKeys)) {
  strings.common[k] = v;
}

// Write temporarily to inspect
fs.writeFileSync(stringsPath, JSON.stringify(strings, null, 2) + '\n', 'utf8');
console.log('Added new common keys to strings.json');
