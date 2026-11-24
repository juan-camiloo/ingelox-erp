import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileSpreadsheet,
  Save,
  Printer,
  Eye,
  Plus,
  Trash2,
  ArrowLeft,
  Sparkles,
  Truck,
} from 'lucide-react';
import type { ShippingInstruction, ShippingInstructionConcept, ThirdParty, Quotation } from '../types/commercial';
import { ShippingInstructionService, ThirdPartyService, QuotationService } from '../services/commercialService';
import { usePdfGenerator } from '../hooks/usePdfGenerator';
import { useExcelGenerator } from '../hooks/useExcelGenerator';
import { buildInstructionHtml } from '../templates/instructionPdfTemplate';
import { STRINGS } from '../constants/strings';
import DraftNoticeBanner from '../components/common/DraftNoticeBanner';

const INCOTERMS = ['EXW', 'FCA', 'FAS', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP'];
const VIAS = ['MARITIMO', 'AEREO', 'TERRESTRE'];
const TIPOS_EMBARQUE = ['EXPORTACION', 'IMPORTACION', 'NACIONAL', 'TRANSITO'];
const MODALIDADES = [
  'FCL / FCL', 'LCL / FCL', 'FCL / LCL', 'LCL / LCL',
  'Avión carguero', 'Avión de Pasajeros', 'RO-RO', 'Break Bulk',
  'Reefer 40’', 'FTL / FTL', 'LTL / LTL', 'OTM', 'DTA',
  'Carga nacionalizada', 'Solo liberación', 'Solo seguro', 'Solo aduana'
];
const CREDITOS = [
  { val: 'SI-7', label: 'Sí - 7 días' },
  { val: 'SI-15', label: 'Sí - 15 días' },
  { val: 'SI-30', label: 'Sí - 30 días' },
  { val: 'NO', label: 'No' },
  { val: 'PENDIENTE', label: 'Pendiente de aprobación' },
];

import { useSearchParams } from 'react-router-dom';
import { saveFormDraft, loadFormDraft, clearFormDraft } from '../lib/draftStorage';

export const InstructionCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('id');
  const quotationId = searchParams.get('quotationId');

  const { printHtml, previewHtml } = usePdfGenerator();
  const { exportInstructionToExcel, isExporting } = useExcelGenerator();

  const [instructionId, setInstructionId] = useState(() => editId || `inst-${Date.now()}`);
  const [isEditing, setIsEditing] = useState(Boolean(editId));
  const [draftRestored, setDraftRestored] = useState(false);

  const [doNumber, setDoNumber] = useState('');
  const [fechaCreacion, setFechaCreacion] = useState(new Date().toISOString().split('T')[0]);
  const [comercial, setComercial] = useState('');
  const [oferta, setOferta] = useState('');
  const [cliente, setCliente] = useState('');
  const [credito, setCredito] = useState('SI-30');
  const [contacto, setContacto] = useState('');
  const [facturarA, setFacturarA] = useState('CLIENTE');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');

  // Embarque
  const [incoterm, setIncoterm] = useState('FOB');
  const [complemento, setComplemento] = useState('');
  const [modalidad, setModalidad] = useState('FCL / FCL');
  const [ruta, setRuta] = useState('');
  const [via, setVia] = useState('MARITIMO');
  const [tipoEmbarque, setTipoEmbarque] = useState('EXPORTACION');
  const [comentarios, setComentarios] = useState('');
  const [estado, setEstado] = useState<'borrador' | 'finalizada'>('borrador');

  // Terceros y Cotizaciones para autocompletar
  const [thirdParties, setThirdParties] = useState<ThirdParty[]>([]);
  const [availableQuotations, setAvailableQuotations] = useState<Quotation[]>([]);
  const [selectedQuotationId, setSelectedQuotationId] = useState<string>(quotationId || '');

  // Conceptos
  const [concepts, setConcepts] = useState<ShippingInstructionConcept[]>([]);

  const [saving, setSaving] = useState(false);

  const handleApplyQuotation = (quote: Quotation, partiesList: ThirdParty[] = thirdParties) => {
    setSelectedQuotationId(quote.id);
    setOferta(quote.consecutivo);
    setCliente(quote.cliente_nombre);
    setFacturarA(quote.cliente_nombre);
    setComercial(quote.vendedor || 'LUENGAS ACOSTA DANIEL ARTURO');
    setContacto(quote.atencion || '');
    setTelefono(quote.cliente_telefono || '');
    setComentarios(quote.observaciones || '');

    if (quote.tipo_embarque) setTipoEmbarque(quote.tipo_embarque);
    if (quote.via) setVia(quote.via);

    // Resolver tercero vinculado para obtener correo y condición de crédito
    const linkedParty = partiesList.find(
      (p) =>
        (quote.tercero_id && p.id === quote.tercero_id) ||
        (quote.cliente_nit && p.identificacion && quote.cliente_nit.includes(p.identificacion)) ||
        p.razon_social.toLowerCase().trim() === quote.cliente_nombre.toLowerCase().trim()
    );

    if (linkedParty) {
      if (linkedParty.correo_fe || linkedParty.email) {
        setCorreo(linkedParty.correo_fe || linkedParty.email || '');
      }
      if (linkedParty.dias_credito > 0) {
        if (linkedParty.dias_credito >= 30) setCredito('SI-30');
        else if (linkedParty.dias_credito >= 15) setCredito('SI-15');
        else if (linkedParty.dias_credito >= 7) setCredito('SI-7');
      } else {
        setCredito('NO');
      }
    } else if (quote.forma_pago) {
      if (quote.forma_pago.includes('30')) setCredito('SI-30');
      else if (quote.forma_pago.includes('15')) setCredito('SI-15');
      else if (quote.forma_pago.includes('7')) setCredito('SI-7');
      else if (quote.forma_pago.toUpperCase().includes('CONTADO')) setCredito('NO');
    }

    // Parsear Incoterm de las observaciones si existe
    if (quote.observaciones) {
      const incMatch = quote.observaciones.match(/\b(EXW|FCA|FAS|FOB|CFR|CIF|CPT|CIP|DAP|DPU|DDP)\b/i);
      if (incMatch) setIncoterm(incMatch[1].toUpperCase());

      const routeMatch = quote.observaciones.match(/\b([A-Z]{3,}\s*[-/➔>]\s*[A-Z]{3,})\b/i);
      if (routeMatch) setRuta(routeMatch[1].toUpperCase());
    }

    // Sugerir número de DO si no está diligenciado
    if (!doNumber) {
      const pfx = quote.tipo_embarque === 'IMPORTACION' ? 'IMP' : quote.tipo_embarque === 'NACIONAL' ? 'NAC' : 'EXP';
      setDoNumber(`${pfx}-${quote.consecutivo}`);
    }

    // Generar conceptos desde los ítems de la cotización
    if (quote.items && quote.items.length > 0) {
      const mappedConcepts: ShippingInstructionConcept[] = quote.items.map((it, idx) => ({
        id: `c-${Date.now()}-${idx}`,
        orden: idx + 1,
        concepto: it.concepto,
        vendido: 1,
        proveedor: it.concepto.toLowerCase().includes('ingelox') ? 'Ingelox Logistics SAS' : '',
        forma_pago: 'Prepaid',
        costo: '',
        moneda_costo: it.moneda || quote.moneda || 'USD',
        venta: String(it.valor_unitario),
        moneda_venta: it.moneda || quote.moneda || 'USD',
        facturar_a: quote.cliente_nombre,
      }));
      setConcepts(mappedConcepts);
    }
  };

  useEffect(() => {
    async function load() {
      const [parties, quotes] = await Promise.all([
        ThirdPartyService.getThirdParties(),
        QuotationService.getQuotations(),
      ]);
      setThirdParties(parties);
      setAvailableQuotations(quotes);

      // Si viene desde una Cotización, autocompletar datos y conceptos
      if (quotationId) {
        const quote = quotes.find((q) => q.id === quotationId) || (await QuotationService.getQuotationById(quotationId));
        if (quote) {
          handleApplyQuotation(quote, parties);
        }
      } else if (editId) {
        // Cargar instrucción para edición
        const existing = await ShippingInstructionService.getInstructionById(editId);
        if (existing) {
          setIsEditing(true);
          setInstructionId(existing.id);
          setDoNumber(existing.do_number);
          setFechaCreacion(existing.fecha_creacion);
          setComercial(existing.comercial);
          setOferta(existing.oferta);
          setCliente(existing.cliente);
          setCredito(existing.credito);
          setContacto(existing.contacto);
          setFacturarA(existing.facturar_a);
          setTelefono(existing.telefono);
          setCorreo(existing.correo);
          setIncoterm(existing.incoterm);
          setComplemento(existing.complemento);
          setModalidad(existing.modalidad);
          setRuta(existing.ruta);
          setVia(existing.via);
          setTipoEmbarque(existing.tipo_de_embarque);
          setComentarios(existing.comentarios);
          setEstado(existing.estado);
          if (existing.concepts && existing.concepts.length > 0) {
            setConcepts(existing.concepts);
          }
        }
      } else {
        // Restaurar borrador de instrucción si existe
        const draft = loadFormDraft<any>('instruction_create');
        if (draft) {
          if (draft.doNumber) setDoNumber(draft.doNumber);
          if (draft.fechaCreacion) setFechaCreacion(draft.fechaCreacion);
          if (draft.comercial) setComercial(draft.comercial);
          if (draft.oferta) setOferta(draft.oferta);
          if (draft.cliente) setCliente(draft.cliente);
          if (draft.credito) setCredito(draft.credito);
          if (draft.contacto) setContacto(draft.contacto);
          if (draft.facturarA) setFacturarA(draft.facturarA);
          if (draft.telefono) setTelefono(draft.telefono);
          if (draft.correo) setCorreo(draft.correo);
          if (draft.incoterm) setIncoterm(draft.incoterm);
          if (draft.complemento) setComplemento(draft.complemento);
          if (draft.modalidad) setModalidad(draft.modalidad);
          if (draft.ruta) setRuta(draft.ruta);
          if (draft.via) setVia(draft.via);
          if (draft.tipoEmbarque) setTipoEmbarque(draft.tipoEmbarque);
          if (draft.comentarios) setComentarios(draft.comentarios);
          if (draft.estado) setEstado(draft.estado);
          if (draft.concepts && draft.concepts.length > 0) setConcepts(draft.concepts);
          setDraftRestored(true);
        }
      }
    }
    load();
  }, [quotationId, editId]);

  // Auto-guardado de borrador en sessionStorage
  useEffect(() => {
    if (editId || quotationId) return;
    if (!doNumber && !cliente && !ruta) return;
    saveFormDraft('instruction_create', {
      doNumber,
      fechaCreacion,
      comercial,
      oferta,
      cliente,
      credito,
      contacto,
      facturarA,
      telefono,
      correo,
      incoterm,
      complemento,
      modalidad,
      ruta,
      via,
      tipoEmbarque,
      comentarios,
      estado,
      concepts,
    });
  }, [editId, quotationId, doNumber, fechaCreacion, comercial, oferta, cliente, credito, contacto, facturarA, telefono, correo, incoterm, complemento, modalidad, ruta, via, tipoEmbarque, comentarios, estado, concepts]);

  const handleAddConcept = () => {
    const newConcept: ShippingInstructionConcept = {
      id: String(Date.now()),
      orden: concepts.length + 1,
      concepto: '',
      vendido: 1,
      proveedor: '',
      forma_pago: 'Prepaid',
      costo: '',
      moneda_costo: 'USD',
      venta: '',
      moneda_venta: 'USD',
      facturar_a: 'CLIENTE',
    };
    setConcepts([...concepts, newConcept]);
  };

  const handleRemoveConcept = (idx: number) => {
    setConcepts(concepts.filter((_, i) => i !== idx));
  };

  const handleConceptChange = (idx: number, field: keyof ShippingInstructionConcept, val: any) => {
    const updated = [...concepts];
    updated[idx] = { ...updated[idx], [field]: val };
    setConcepts(updated);
  };

  const currentInstructionObject: ShippingInstruction = {
    id: instructionId,
    do_number: doNumber,
    fecha_creacion: fechaCreacion,
    comercial,
    oferta,
    cliente,
    credito,
    contacto,
    facturar_a: facturarA,
    telefono,
    correo,
    incoterm,
    complemento,
    modalidad,
    ruta,
    via,
    tipo_de_embarque: tipoEmbarque,
    comentarios,
    estado,
    concepts,
  };

  const handleSave = async () => {
    if (!doNumber.trim() || !cliente.trim()) {
      alert(STRINGS.instructionCreate.alertDoAndClientRequired);
      return;
    }

    setSaving(true);
    try {
      await ShippingInstructionService.saveInstruction(currentInstructionObject);
      clearFormDraft('instruction_create');
      navigate('/instructions');
    } catch (err: any) {
      alert(err.message || 'Error al guardar la instrucción');
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewPdf = () => {
    const html = buildInstructionHtml(currentInstructionObject, concepts);
    previewHtml(html, `Instrucción ${doNumber}`);
  };

  const handlePrintPdf = () => {
    const html = buildInstructionHtml(currentInstructionObject, concepts);
    printHtml(html, { title: `Instrucción ${doNumber}`, orientation: 'landscape' });
  };

  const handleExportExcel = async () => {
    await exportInstructionToExcel(currentInstructionObject, concepts);
  };

  return (
    <div className="space-y-5 sm:space-y-6 max-w-5xl mx-auto pb-16">
      {/* HEADER */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <button
            onClick={() => navigate('/instructions')}
            className="erp-btn-secondary p-2 shrink-0 mt-0.5 sm:mt-0"
            aria-label={STRINGS.instructionCreate.backToInstructionsTooltip}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="erp-page-title truncate">
              {isEditing ? `${STRINGS.instructionCreate.titleEdit} ${doNumber || ''}` : `${STRINGS.instructionCreate.titleNew} ${doNumber ? doNumber : ''}`.trim()}
            </h1>
            <p className="erp-page-subtitle max-w-2xl">
              {STRINGS.instructionCreate.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => navigate(`/shipments/new?instructionId=${encodeURIComponent(instructionId)}`)}
            className="erp-btn-secondary p-2 sm:px-4 sm:py-2"
            title={STRINGS.instructionCreate.trafficTooltip}
          >
            <span className="text-blue-500 font-bold">DO</span>
            <span className="hidden md:inline">{STRINGS.instructionCreate.openInTrafficBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(`/shipments/new?instructionId=${instructionId}`)}
            className="erp-btn-secondary p-2 sm:px-4 sm:py-2"
            title={STRINGS.common.generateShipment}
          >
            <Truck className="w-4 h-4 text-[#ff6600]" />
            <span className="hidden md:inline">{STRINGS.common.generateShipment}</span>
          </button>
          <button onClick={handlePreviewPdf} className="erp-btn-secondary p-2 sm:px-4 sm:py-2" title={STRINGS.common.view}>
            <Eye className="w-4 h-4" />
            <span className="hidden md:inline">{STRINGS.common.view}</span>
          </button>
          <button onClick={handlePrintPdf} className="erp-btn-secondary p-2 sm:px-4 sm:py-2" title={STRINGS.common.printPdf}>
            <Printer className="w-4 h-4" />
            <span className="hidden md:inline">{STRINGS.common.printPdf}</span>
          </button>
          <button onClick={handleExportExcel} disabled={isExporting} className="erp-btn-secondary p-2 sm:px-4 sm:py-2" title={STRINGS.common.exportExcel}>
            <FileSpreadsheet className="w-4 h-4" style={{ color: 'var(--color-success)' }} />
            <span className="hidden md:inline">{STRINGS.common.exportExcel}</span>
          </button>
          <button onClick={handleSave} disabled={saving} className="erp-btn-primary px-3 sm:px-4 py-2">
            <Save className="w-4 h-4" />
            <span>{saving ? STRINGS.common.saving : isEditing ? STRINGS.common.save : STRINGS.common.save}</span>
          </button>
        </div>
      </div>

      <DraftNoticeBanner
        draftNotice={draftRestored ? STRINGS.instructionCreate.draftRestoredMsg : null}
        onDiscard={() => {
          clearFormDraft('instruction_create');
          setDraftRestored(false);
        }}
      />

      {/* SECCIÓN 1: DATOS GENERALES */}
      <div className="erp-card space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider pb-2" style={{ color: 'var(--brand-orange-text)', borderBottom: '1px solid var(--border-default)' }}>
          1. Datos Generales de la Instrucción
        </h2>

        <div className="erp-card-subtle space-y-2">
          <div className="flex items-center justify-between">
            <label className="erp-label flex items-center gap-1.5 font-bold" style={{ color: 'var(--brand-orange-text)' }}>
              <Sparkles className="w-3.5 h-3.5 text-[#ff6600]" />
              {STRINGS.common.autofillFromQuotation}
            </label>
            {selectedQuotationId && (
              <span className="text-[10px] erp-badge-emerald px-2 py-0.5">
                Cotización: {oferta}
              </span>
            )}
          </div>
          <select
            value={selectedQuotationId}
            onChange={(e) => {
              setSelectedQuotationId(e.target.value);
              const found = availableQuotations.find((q) => q.id === e.target.value);
              if (found) handleApplyQuotation(found);
            }}
            className="erp-select font-mono text-xs"
          >
            <option value="">{STRINGS.common.selectQuotationPlaceholder}</option>
            {availableQuotations.map((q) => (
              <option key={q.id} value={q.id}>
                {q.consecutivo} — {q.cliente_nombre} ({q.tipo_embarque || 'OP'} · {q.moneda || 'USD'})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="erp-label">{STRINGS.common.doNumber} *</label>
            <input
              type="text"
              value={doNumber}
              onChange={(e) => setDoNumber(e.target.value.toUpperCase())}
              required
              className="erp-input font-mono font-bold"
              style={{ color: 'var(--brand-orange)' }}
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.common.creationDate}</label>
            <input
              type="date"
              value={fechaCreacion}
              onChange={(e) => setFechaCreacion(e.target.value)}
              className="erp-input"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.instructionCreate.offerNumber}</label>
            <input
              type="text"
              placeholder={STRINGS.instructionCreate.placeholderOffer}
              value={oferta}
              onChange={(e) => setOferta(e.target.value)}
              className="erp-input font-mono"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.common.status}</label>
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value as any)}
              className="erp-select font-semibold"
            >
              <option value="borrador">{STRINGS.common.statusDraft}</option>
              <option value="finalizada">{STRINGS.instructionCreate.statusFinished}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="erp-label">{STRINGS.common.client} *</label>
            <input
              type="text"
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              required
              className="erp-input uppercase font-semibold"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.instructionCreate.credit}</label>
            <select
              value={credito}
              onChange={(e) => setCredito(e.target.value)}
              className="erp-select"
            >
              {CREDITOS.map((c) => (
                <option key={c.val} value={c.val}>{c.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2" style={{ borderTop: '1px solid var(--border-default)' }}>
          <div>
            <label className="erp-label">{STRINGS.instructionCreate.operativeContactLabel}</label>
            <input
              type="text"
              value={contacto}
              onChange={(e) => setContacto(e.target.value)}
              className="erp-input"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.common.commercialAdvisor}</label>
            <input
              type="text"
              value={comercial}
              onChange={(e) => setComercial(e.target.value)}
              className="erp-input uppercase"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.common.phone}</label>
            <input
              type="text"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className="erp-input font-mono"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.common.notificationEmail}</label>
            <input
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              className="erp-input"
            />
          </div>
        </div>
      </div>

      {/* SECCIÓN 2: INFORMACIÓN DEL EMBARQUE */}
      <div className="erp-card space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider pb-2" style={{ color: 'var(--brand-orange-text)', borderBottom: '1px solid var(--border-default)' }}>
          2. Parámetros de Embarque y Transporte
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="erp-label">{STRINGS.common.incoterm}</label>
            <select
              value={incoterm}
              onChange={(e) => setIncoterm(e.target.value)}
              className="erp-select font-bold"
            >
              {INCOTERMS.map((inc) => (
                <option key={inc} value={inc}>{inc}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="erp-label">{STRINGS.common.viaLabel}</label>
            <select
              value={via}
              onChange={(e) => setVia(e.target.value)}
              className="erp-select font-bold"
            >
              {VIAS.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="erp-label">{STRINGS.instructionCreate.shippingType}</label>
            <select
              value={tipoEmbarque}
              onChange={(e) => setTipoEmbarque(e.target.value)}
              className="erp-select font-bold"
            >
              {TIPOS_EMBARQUE.map((te) => (
                <option key={te} value={te}>{te}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="erp-label">{STRINGS.instructionCreate.modalityTitle}</label>
            <select
              value={modalidad}
              onChange={(e) => setModalidad(e.target.value)}
              className="erp-select font-semibold"
            >
              {MODALIDADES.map((mod) => (
                <option key={mod} value={mod}>{mod}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="erp-label">{STRINGS.instructionCreate.routeTitle}</label>
            <input
              type="text"
              placeholder={STRINGS.instructionCreate.routePlaceholder}
              value={ruta}
              onChange={(e) => setRuta(e.target.value.toUpperCase())}
              className="erp-input uppercase font-mono font-semibold"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.instructionCreate.deliveryPlaceComplement}</label>
            <input
              type="text"
              placeholder={STRINGS.instructionCreate.deliveryPlacePlaceholder}
              value={complemento}
              onChange={(e) => setComplemento(e.target.value)}
              className="erp-input uppercase"
            />
          </div>
        </div>

        <div>
          <label className="erp-label">{STRINGS.instructionCreate.billTo}</label>
          <input
            type="text"
            value={facturarA}
            onChange={(e) => setFacturarA(e.target.value)}
            className="erp-input uppercase font-semibold"
          />
        </div>
      </div>

      {/* SECCIÓN 3: TABLA DE CONCEPTOS DE OPERACIONES */}
      <div className="erp-card space-y-4">
        <div className="flex items-center justify-between pb-2" style={{ borderBottom: '1px solid var(--border-default)' }}>
          <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--brand-orange-text)' }}>
            3. Instrucciones de Operaciones & Costeo
          </h2>
          <button onClick={handleAddConcept} className="erp-btn-primary py-1 px-3 text-[11px]">
            <Plus className="w-3.5 h-3.5" />
            <span>{STRINGS.common.addConcept}</span>
          </button>
        </div>

        {/* MOBILE CONCEPTS CARDS (< md) */}
        <div className="md:hidden space-y-3">
          {concepts.map((item, index) => (
            <div
              key={item.id}
              className="p-3.5 rounded-xl border space-y-3"
              style={{ backgroundColor: 'var(--surface-raised)', borderColor: 'var(--border-default)' }}
            >
              {/* Header row: Index & Delete */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold font-mono px-2 py-0.5 rounded" style={{ backgroundColor: 'var(--surface-base)', color: 'var(--brand-orange-text)' }}>
                  Concepto #{index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveConcept(index)}
                  className="erp-action-btn erp-action-btn-delete"
                  title={STRINGS.common.deleteConceptTooltip}
                  aria-label={STRINGS.common.deleteConceptTooltip}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Concept name */}
              <div>
                <label className="erp-label text-[9px] mb-1">{STRINGS.instructionCreate.conceptMandatory}</label>
                <input
                  type="text"
                  placeholder={STRINGS.instructionCreate.placeholderConceptDetails}
                  value={item.concepto}
                  onChange={(e) => handleConceptChange(index, 'concepto', e.target.value)}
                  className="erp-input font-bold text-xs"
                />
              </div>

              {/* Proveedor & Facturar A */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="erp-label text-[9px] mb-1">{STRINGS.instructionCreate.providerShippingLine}</label>
                  <input
                    type="text"
                    placeholder={STRINGS.common.carrierLabel}
                    value={item.proveedor || ''}
                    onChange={(e) => handleConceptChange(index, 'proveedor', e.target.value)}
                    className="erp-input text-xs"
                  />
                </div>
                <div>
                  <label className="erp-label text-[9px] mb-1">{STRINGS.instructionCreate.billTo}</label>
                  <input
                    type="text"
                    placeholder={STRINGS.common.client}
                    value={item.facturar_a || ''}
                    onChange={(e) => handleConceptChange(index, 'facturar_a', e.target.value)}
                    className="erp-input text-xs"
                  />
                </div>
              </div>

              {/* Vendido & Forma de pago */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="erp-label text-[9px] mb-1">{STRINGS.instructionCreate.soldLabel}</label>
                  <select
                    value={item.vendido}
                    onChange={(e) => handleConceptChange(index, 'vendido', parseInt(e.target.value, 10))}
                    className="erp-select font-bold text-xs"
                  >
                    <option value={1}>{STRINGS.instructionCreate.soldYes}</option>
                    <option value={0}>{STRINGS.instructionCreate.soldNo}</option>
                  </select>
                </div>
                <div>
                  <label className="erp-label text-[9px] mb-1">{STRINGS.instructionCreate.paymentCondition}</label>
                  <select
                    value={item.forma_pago || 'Prepaid'}
                    onChange={(e) => handleConceptChange(index, 'forma_pago', e.target.value)}
                    className="erp-select font-semibold text-xs"
                  >
                    <option value="Prepaid">{STRINGS.instructionCreate.paymentPrepaid}</option>
                    <option value="Collect">{STRINGS.instructionCreate.paymentCollect}</option>
                    <option value="N/A">N/A</option>
                  </select>
                </div>
              </div>

              {/* Costo & Venta */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-subtle">
                <div>
                  <label className="erp-label text-[9px] mb-0.5">{STRINGS.instructionCreate.costValue}</label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      placeholder="0.00"
                      value={item.costo || ''}
                      onChange={(e) => handleConceptChange(index, 'costo', e.target.value)}
                      className="erp-input font-mono text-xs text-right flex-1"
                    />
                    <select
                      value={item.moneda_costo || 'USD'}
                      onChange={(e) => handleConceptChange(index, 'moneda_costo', e.target.value)}
                      className="erp-select font-mono text-xs w-16 p-1 text-center"
                    >
                      <option value="USD">USD</option>
                      <option value="COP">COP</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="erp-label text-[9px] mb-0.5">{STRINGS.instructionCreate.saleValue}</label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      placeholder="0.00"
                      value={item.venta || ''}
                      onChange={(e) => handleConceptChange(index, 'venta', e.target.value)}
                      className="erp-input font-mono font-bold text-xs text-right flex-1"
                      style={{ color: 'var(--color-success)' }}
                    />
                    <span className="p-1.5 rounded-lg border font-mono text-xs shrink-0 bg-surface-base text-muted">
                      {item.moneda_venta || 'USD'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* DESKTOP TABLE (>= md) */}
        <div className="hidden md:block erp-table-container">
          <table className="erp-table">
            <thead>
              <tr>
                <th className="erp-th text-left">{STRINGS.quotationCreate.conceptName}</th>
                <th className="erp-th text-center w-14">{STRINGS.instructionCreate.soldLabel}</th>
                <th className="erp-th text-left">{STRINGS.common.provider}</th>
                <th className="erp-th text-center w-24">{STRINGS.common.paymentTerm}</th>
                <th className="erp-th text-right w-24">{STRINGS.instructionCreate.costValue}</th>
                <th className="erp-th text-center w-16">{STRINGS.quotationCreate.currency}</th>
                <th className="erp-th text-right w-24">{STRINGS.instructionCreate.saleValue}</th>
                <th className="erp-th text-left w-36">{STRINGS.instructionCreate.billTo}</th>
                <th className="erp-th text-center w-10"></th>
              </tr>
            </thead>
            <tbody>
              {concepts.map((item, index) => (
                <tr key={item.id} className="erp-tr">
                  <td className="erp-td">
                    <input
                      type="text"
                      placeholder={STRINGS.instructionCreate.placeholderConceptDetails}
                      value={item.concepto}
                      onChange={(e) => handleConceptChange(index, 'concepto', e.target.value)}
                      className="erp-input p-1 font-bold text-xs"
                    />
                  </td>
                  <td className="erp-td text-center">
                    <select
                      value={item.vendido}
                      onChange={(e) => handleConceptChange(index, 'vendido', parseInt(e.target.value, 10))}
                      className="erp-select p-1 text-center font-bold text-xs"
                    >
                      <option value={1}>S</option>
                      <option value={0}>N</option>
                    </select>
                  </td>
                  <td className="erp-td">
                    <input
                      type="text"
                      placeholder={STRINGS.common.carrierLabel}
                      value={item.proveedor || ''}
                      onChange={(e) => handleConceptChange(index, 'proveedor', e.target.value)}
                      className="erp-input p-1 text-xs"
                    />
                  </td>
                  <td className="erp-td text-center">
                    <select
                      value={item.forma_pago || 'Prepaid'}
                      onChange={(e) => handleConceptChange(index, 'forma_pago', e.target.value)}
                      className="erp-select p-1 text-center font-semibold text-xs"
                    >
                      <option value="Prepaid">{STRINGS.instructionCreate.paymentPrepaid}</option>
                      <option value="Collect">{STRINGS.instructionCreate.paymentCollect}</option>
                      <option value="N/A">N/A</option>
                    </select>
                  </td>
                  <td className="erp-td text-right">
                    <input
                      type="text"
                      placeholder="0.00"
                      value={item.costo || ''}
                      onChange={(e) => handleConceptChange(index, 'costo', e.target.value)}
                      className="erp-input p-1 text-right font-mono text-xs"
                    />
                  </td>
                  <td className="erp-td text-center">
                    <select
                      value={item.moneda_costo || 'USD'}
                      onChange={(e) => handleConceptChange(index, 'moneda_costo', e.target.value)}
                      className="erp-select p-1 font-mono text-center text-xs"
                    >
                      <option value="USD">USD</option>
                      <option value="COP">COP</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </td>
                  <td className="erp-td text-right">
                    <input
                      type="text"
                      placeholder="0.00"
                      value={item.venta || ''}
                      onChange={(e) => handleConceptChange(index, 'venta', e.target.value)}
                      className="erp-input p-1 text-right font-mono font-bold text-xs"
                      style={{ color: 'var(--color-success)' }}
                    />
                  </td>
                  <td className="erp-td">
                    <input
                      type="text"
                      value={item.facturar_a || ''}
                      onChange={(e) => handleConceptChange(index, 'facturar_a', e.target.value)}
                      className="erp-input p-1 text-xs"
                    />
                  </td>
                  <td className="erp-td text-center">
                    <button
                      onClick={() => handleRemoveConcept(index)}
                      className="erp-icon-btn hover:text-rose-500"
                      title={STRINGS.common.deleteConceptTooltip}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECCIÓN 4: COMENTARIOS ADICIONALES */}
      <div className="erp-card space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--brand-orange-text)' }}>
          4. Observaciones e Instrucciones Adicionales
        </h2>
        <textarea
          rows={4}
          value={comentarios}
          onChange={(e) => setComentarios(e.target.value)}
          placeholder={STRINGS.instructionCreate.commentsPlaceholder}
          className="erp-textarea font-mono"
        />
      </div>
    </div>
  );
};
