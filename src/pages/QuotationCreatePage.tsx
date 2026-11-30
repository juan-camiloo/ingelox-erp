import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Trash2,
  ArrowLeft,
  FileText,
  DollarSign,
  TrendingUp,
} from 'lucide-react';
import type { Quotation, QuotationItem, ThirdParty, BillingConcept } from '../types/commercial';
import {
  QuotationService,
  ThirdPartyService,
  BillingConceptService,
} from '../services/commercialService';
import { usePdfGenerator } from '../hooks/usePdfGenerator';
import { useExcelGenerator } from '../hooks/useExcelGenerator';
import { buildQuotationHtml } from '../templates/quotationPdfTemplate';
import { DraftStorage, saveFormDraft, getFormDraft, clearFormDraft, type FormDraft } from '../lib/draftStorage';
import { STRINGS } from '../constants/strings';
import DraftNoticeBanner from '../components/common/DraftNoticeBanner';
import DocumentDetailToolbar from '../components/common/DocumentDetailToolbar';

export const QuotationCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('id');
  const { printHtml, previewHtml } = usePdfGenerator();
  const { exportQuotationToExcel, isExporting } = useExcelGenerator();

  const [quotationId, setQuotationId] = useState(() => editId || `quote-${Date.now()}`);
  const [isEditing, setIsEditing] = useState(Boolean(editId));
  const [draftRestored, setDraftRestored] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<FormDraft<any> | null>(null);
  const [lastSavedDraft, setLastSavedDraft] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const initialSnapshotRef = useRef<string | null>(null);
  const isSubmittedRef = useRef(false);
  const [consecutivo, setConsecutivo] = useState('');
  const [fecha, setFecha] = useState('');
  const [validez, setValidez] = useState('');
  const [formaPago, setFormaPago] = useState('');
  const [vendedor, setVendedor] = useState('');
  const [atencion, setAtencion] = useState('');
  const [estado, setEstado] = useState<Quotation['estado']>('' as any);

  // Segmentación según tipo y vía de embarque (X - expo, M - impo, N - nacional)
  const [tipoEmbarque, setTipoEmbarque] = useState<'EXPORTACION' | 'IMPORTACION' | 'NACIONAL'>('' as any);
  const [via, setVia] = useState<'TERRESTRE' | 'AEREO' | 'MARITIMO'>('' as any);
  const [isConsecutivoManual, setIsConsecutivoManual] = useState(false);

  // Cliente / Tercero
  const [thirdParties, setThirdParties] = useState<ThirdParty[]>([]);
  const [selectedThirdPartyId, setSelectedThirdPartyId] = useState('');
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteNit, setClienteNit] = useState('');
  const [clienteDireccion, setClienteDireccion] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');

  // Catálogo de conceptos
  const [billingConcepts, setBillingConcepts] = useState<BillingConcept[]>([]);

  // Ítems cotizados (cada uno con su moneda independiente)
  const [items, setItems] = useState<QuotationItem[]>([]);

  const [moneda, setMoneda] = useState<'USD' | 'COP' | 'EUR'>('' as any);
  const [observaciones, setObservaciones] = useState('');
  const [saving, setSaving] = useState(false);

  // Normalización multimoneda y TRM
  const [monedasMostrar, setMonedasMostrar] = useState<('USD' | 'COP' | 'EUR')[]>([]);
  const [trmUsd, setTrmUsd] = useState<number>(0);
  const [trmEur, setTrmEur] = useState<number>(0);

  const applyThirdParty = useCallback((p: ThirdParty) => {
    setSelectedThirdPartyId(p.id);
    setClienteNombre(p.razon_social);
    setClienteNit(p.identificacion ? `${p.identificacion}${p.dv ? '-' + p.dv : ''}` : '');
    setClienteDireccion(p.direccion || '');
    setClienteTelefono(p.telefono || '');
    if (p.vendedor) setVendedor(p.vendedor);
    if (p.dias_credito > 0) {
      setFormaPago(`A ${p.dias_credito} DIAS`);
    } else {
      setFormaPago('CONTADO');
    }
  }, []);

  useEffect(() => {
    async function init() {
      const parties = await ThirdPartyService.getThirdParties();
      setThirdParties(parties);

      const concepts = await BillingConceptService.getConcepts();
      setBillingConcepts(concepts);

      if (editId) {
        const existing = await QuotationService.getQuotationById(editId);
        if (existing) {
          setIsEditing(true);
          setQuotationId(existing.id);
          setConsecutivo(existing.consecutivo || '');
          setFecha(existing.fecha || '');
          setValidez(existing.validez || '');
          setFormaPago(existing.forma_pago || '');
          setVendedor(existing.vendedor || '');
          setAtencion(existing.atencion || '');
          setSelectedThirdPartyId(existing.tercero_id || '');
          setClienteNombre(existing.cliente_nombre || '');
          setClienteNit(existing.cliente_nit || '');
          setClienteDireccion(existing.cliente_direccion || '');
          setClienteTelefono(existing.cliente_telefono || '');
          setMoneda(existing.moneda || 'USD');
          setObservaciones(existing.observaciones || '');
          setEstado(existing.estado || 'borrador');

          if (existing.tipo_embarque) setTipoEmbarque(existing.tipo_embarque);
          if (existing.via) setVia(existing.via);

          if (existing.trm_usd) setTrmUsd(existing.trm_usd);
          if (existing.trm_eur) setTrmEur(existing.trm_eur);
          if (existing.monedas_mostrar && existing.monedas_mostrar.length > 0) {
            setMonedasMostrar(existing.monedas_mostrar);
          } else if (existing.moneda) {
            setMonedasMostrar([existing.moneda]);
          }

          if (existing.items && existing.items.length > 0) {
            setItems(existing.items.map((it) => ({
              ...it,
              moneda: it.moneda || existing.moneda || 'USD',
            })));
          }
          return;
        }
      }

      // Cotización nueva: restaurar borrador únicamente si existe información guardada
      if (!editId) {
        const thirdPartyIdParam = searchParams.get('thirdPartyId');
        if (thirdPartyIdParam) {
          const found = parties.find((p) => p.id === thirdPartyIdParam);
          if (found) {
            handleSelectThirdParty(found);
          }
        } else {
          // Modo Opt-In: detectar si existe un borrador reciente con datos reales sin rellenar automáticamente
          const draft = getFormDraft<any>('quotation_create');
          const d = draft?.data;
          const hasDraftData = Boolean(
            d &&
              (d.clienteNombre ||
                d.observaciones ||
                (Array.isArray(d.items) && d.items.length > 0) ||
                d.consecutivo ||
                d.tipoEmbarque)
          );
          if (draft && hasDraftData) {
            setPendingDraft(draft);
          } else if (draft) {
            clearFormDraft('quotation_create');
          }
        }
      }
      setIsInitialized(true);
    }
    init();
  }, [editId, applyThirdParty]);

  const handleRestoreDraft = () => {
    const draft = pendingDraft?.data;
    if (!draft) return;
    if (draft.clienteNombre) setClienteNombre(draft.clienteNombre);
    if (draft.clienteNit) setClienteNit(draft.clienteNit);
    if (draft.clienteDireccion) setClienteDireccion(draft.clienteDireccion);
    if (draft.clienteTelefono) setClienteTelefono(draft.clienteTelefono);
    if (draft.selectedThirdPartyId) setSelectedThirdPartyId(draft.selectedThirdPartyId);
    if (draft.vendedor) setVendedor(draft.vendedor);
    if (draft.atencion) setAtencion(draft.atencion);
    if (draft.formaPago) setFormaPago(draft.formaPago);
    if (draft.items && draft.items.length > 0) setItems(draft.items);
    if (draft.moneda) setMoneda(draft.moneda);
    if (draft.observaciones) setObservaciones(draft.observaciones);
    if (draft.estado) setEstado(draft.estado);
    if (draft.trmUsd) setTrmUsd(draft.trmUsd);
    if (draft.trmEur) setTrmEur(draft.trmEur);
    if (draft.monedasMostrar) setMonedasMostrar(draft.monedasMostrar);
    if (draft.tipoEmbarque) setTipoEmbarque(draft.tipoEmbarque);
    if (draft.via) setVia(draft.via);
    if (draft.fecha) setFecha(draft.fecha);
    if (draft.consecutivo) {
      setConsecutivo(draft.consecutivo);
      setIsConsecutivoManual(true);
    }
    setLastSavedDraft(DraftStorage.formatSavedTime(pendingDraft.savedAt));
    setPendingDraft(null);
    setDraftRestored(true);
    initialSnapshotRef.current = null;
  };

  const handleDiscardDraft = () => {
    clearFormDraft('quotation_create');
    setPendingDraft(null);
    setLastSavedDraft(null);
    if (draftRestored) {
      setDraftRestored(false);
      setSelectedThirdPartyId('');
      setClienteNombre('');
      setClienteNit('');
      setClienteDireccion('');
      setClienteTelefono('');
      setVendedor('');
      setAtencion('');
      setFormaPago('');
      setItems([]);
      setMoneda('' as any);
      setObservaciones('');
      setEstado('' as any);
      setTrmUsd(0);
      setTrmEur(0);
      setMonedasMostrar([]);
      setTipoEmbarque('' as any);
      setVia('' as any);
      setFecha('');
      setConsecutivo('');
      setIsConsecutivoManual(false);
      initialSnapshotRef.current = null;
    }
  };

  // Auto-guardado de borrador únicamente tras cambios reales del usuario (con debounce)
  useEffect(() => {
    if (editId || !isInitialized || isSubmittedRef.current) return;
    const payload = {
      consecutivo,
      fecha,
      tipoEmbarque,
      via,
      clienteNombre,
      clienteNit,
      clienteDireccion,
      clienteTelefono,
      selectedThirdPartyId,
      vendedor,
      atencion,
      formaPago,
      items,
      moneda,
      observaciones,
      estado,
      trmUsd,
      trmEur,
      monedasMostrar,
    };
    const serialized = JSON.stringify(payload);
    if (initialSnapshotRef.current === null) {
      initialSnapshotRef.current = serialized;
      return;
    }
    if (serialized === initialSnapshotRef.current) return;
    if (!clienteNombre && !observaciones && items.length === 0 && !consecutivo && !tipoEmbarque) return;

    if (pendingDraft) setPendingDraft(null);

    const timer = setTimeout(() => {
      if (isSubmittedRef.current) return;
      const savedAt = saveFormDraft('quotation_create', payload);
      if (savedAt) setLastSavedDraft(DraftStorage.formatSavedTime(savedAt));
    }, 1200);

    return () => clearTimeout(timer);
  }, [editId, isInitialized, consecutivo, fecha, tipoEmbarque, via, clienteNombre, clienteNit, clienteDireccion, clienteTelefono, selectedThirdPartyId, vendedor, atencion, formaPago, items, moneda, observaciones, estado, trmUsd, trmEur, monedasMostrar]);

  const handleTipoEmbarqueChange = async (newTipo: 'EXPORTACION' | 'IMPORTACION' | 'NACIONAL' | '') => {
    setTipoEmbarque(newTipo as any);
    if (!newTipo) return;
    // Sugerencia de vía habitual
    if (newTipo === 'NACIONAL' && via !== 'TERRESTRE') {
      setVia('TERRESTRE');
    }
    if (!isEditing || !isConsecutivoManual) {
      const next = await QuotationService.generateNextConsecutive(
        newTipo,
        fecha || new Date().toISOString().split('T')[0]
      );
      setConsecutivo(next);
      setIsConsecutivoManual(false);
    }
  };

  const handleFechaChange = async (newFecha: string) => {
    setFecha(newFecha);
    if (!isEditing && !isConsecutivoManual && tipoEmbarque) {
      const next = await QuotationService.generateNextConsecutive(tipoEmbarque, newFecha);
      setConsecutivo(next);
    }
  };

  const handleSelectThirdParty = (p: ThirdParty) => {
    applyThirdParty(p);
  };

  const handleToggleMonedaMostrar = (curr: 'USD' | 'COP' | 'EUR') => {
    if (monedasMostrar.includes(curr)) {
      if (monedasMostrar.length === 1) return; // Mantener al menos una moneda seleccionada
      setMonedasMostrar(monedasMostrar.filter((m) => m !== curr));
    } else {
      setMonedasMostrar([...monedasMostrar, curr]);
    }
  };

  const handleAddItem = () => {
    const newItem: QuotationItem = {
      id: String(Date.now()),
      orden: items.length + 1,
      cantidad: 0,
      concepto: '',
      valor_unitario: 0,
      subtotal: 0,
      iva: 0,
      total: 0,
      moneda: '' as any,
    };
    setItems([...items, newItem]);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof QuotationItem, val: any) => {
    const updated = [...items];
    const item = { ...updated[index], [field]: val };

    if (field === 'concepto') {
      const match = billingConcepts.find((c) => c.codigo === val || c.nombre === val);
      if (match) {
        item.valor_unitario = match.valor_sugerido || item.valor_unitario;
        if (match.moneda_default) {
          item.moneda = match.moneda_default;
        }
        item.subtotal = (Number(item.cantidad) || 0) * (Number(item.valor_unitario) || 0);
        item.iva = match.aplica_iva ? item.subtotal * ((match.porcentaje_iva || 19) / 100) : 0;
        item.total = item.subtotal + item.iva;
        updated[index] = item;
        setItems(updated);
        return;
      }
    }

    const qty = Number(item.cantidad) || 0;
    const unitPrice = Number(item.valor_unitario) || 0;
    item.subtotal = qty * unitPrice ;

    const currentConcept = billingConcepts.find((c) => c.codigo === item.concepto);
    const appliesIva = currentConcept ? currentConcept.aplica_iva : item.iva > 0;
    const ivaRate = currentConcept?.porcentaje_iva ? currentConcept.porcentaje_iva / 100 : 0.19;

    if (field === 'iva') {
      item.iva = Number(val) || 0;
    } else if (appliesIva) {
      item.iva = Math.round(item.subtotal * ivaRate * 100) / 100;
    } else {
      item.iva = 0;
    }

    item.total = item.subtotal + item.iva;
    updated[index] = item;
    setItems(updated);
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // NORMALIZACIÓN MULTIMONEDA Y CONVERSIÓN A COP BASE
  // ─────────────────────────────────────────────────────────────────────────────
  const toCOP = (amount: number, fromMoneda: 'USD' | 'COP' | 'EUR'): number => {
    if (fromMoneda === 'COP') return amount;
    if (fromMoneda === 'USD') return amount * (trmUsd > 0 ? trmUsd : 1);
    if (fromMoneda === 'EUR') return amount * (trmEur > 0 ? trmEur : 1);
    return amount;
  };

  const fromCOP = (amountCop: number, toMoneda: 'USD' | 'COP' | 'EUR'): number => {
    if (toMoneda === 'COP') return amountCop;
    if (toMoneda === 'USD') return trmUsd > 0 ? amountCop / trmUsd : 0;
    if (toMoneda === 'EUR') return trmEur > 0 ? amountCop / trmEur : 0;
    return amountCop;
  };

  // Consolidado total en COP (tasa base 1:1)
  const totalSubtotalCOP = items.reduce((acc, it) => acc + toCOP(it.subtotal || 0, it.moneda || 'USD'), 0);
  const totalIvaCOP = items.reduce((acc, it) => acc + toCOP(it.iva || 0, it.moneda || 'USD'), 0);

  const activeMonedas = monedasMostrar.length > 0 ? monedasMostrar : [moneda || 'USD'];

  // Totales normalizados con 2 decimales para cada moneda seleccionada
  const totalesNormalizados: Record<string, { subtotal: number; total_iva: number; total: number; trm?: number }> = {};
  for (const curr of activeMonedas) {
    const s = fromCOP(totalSubtotalCOP, curr);
    const i = fromCOP(totalIvaCOP, curr);
    totalesNormalizados[curr] = {
      subtotal: Math.round(s * 100) / 100,
      total_iva: Math.round(i * 100) / 100,
      total: Math.round((s + i) * 100) / 100,
      trm: curr === 'USD' ? trmUsd : curr === 'EUR' ? trmEur : 1,
    };
  }

  // Moneda principal para compatibilidad con campos legados
  const primaryMoneda = activeMonedas[0] || 'USD';
  const primaryTotals = totalesNormalizados[primaryMoneda] || {
    subtotal: 0,
    total_iva: 0,
    total: 0,
  };

  const currentQuotationObject: Quotation = {
    id: quotationId,
    consecutivo,
    fecha,
    validez,
    forma_pago: formaPago,
    vendedor,
    atencion,
    tercero_id: selectedThirdPartyId || null,
    cliente_nombre: clienteNombre,
    cliente_nit: clienteNit,
    cliente_direccion: clienteDireccion,
    cliente_telefono: clienteTelefono,
    observaciones,
    condiciones: [],
    subtotal: primaryTotals.subtotal,
    total_iva: primaryTotals.total_iva,
    total: primaryTotals.total,
    moneda: primaryMoneda,
    estado: estado || 'borrador',
    items,
    trm_usd: trmUsd,
    trm_eur: trmEur,
    monedas_mostrar: activeMonedas,
    totales_normalizados: totalesNormalizados,
  };

  const handleSave = async () => {
    if (!clienteNombre.trim() || items.length === 0) {
      alert(STRINGS.quotationCreate.alertClientAndConceptsRequired);
      return;
    }

    if (monedasMostrar.includes('USD') && (!trmUsd || trmUsd <= 0)) {
      alert(STRINGS.quotationCreate.alertValidUsdTrmRequired);
      return;
    }

    if (monedasMostrar.includes('EUR') && (!trmEur || trmEur <= 0)) {
      alert(STRINGS.quotationCreate.alertValidEurTrmRequired);
      return;
    }

    setSaving(true);
    try {
      await QuotationService.saveQuotation(currentQuotationObject);
      isSubmittedRef.current = true;
      setIsEditing(true);
      clearFormDraft('quotation_create');
      navigate('/quotations');
    } catch (err: any) {
      isSubmittedRef.current = false;
      alert(err.message || STRINGS.common.errorSaving);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateInstruction = () => {
    navigate(`/instructions/new?quotationId=${encodeURIComponent(quotationId)}`);
  };

  const handlePreviewPdf = () => {
    const html = buildQuotationHtml(currentQuotationObject);
    previewHtml(html, `${STRINGS.navigation.quotations} ${consecutivo}`);
  };

  const handlePrintPdf = () => {
    const html = buildQuotationHtml(currentQuotationObject);
    printHtml(html, { title: `${STRINGS.navigation.quotations} ${consecutivo}` });
  };

  const handleDeleteCurrent = async () => {
    if (!isEditing) return;
    if (!confirm(`${STRINGS.quotations.confirmDelete} (${consecutivo})`)) return;
    await QuotationService.deleteQuotation(quotationId);
    navigate('/quotations');
  };

  return (
    <div className="space-y-5 sm:space-y-6 max-w-5xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <button
            onClick={() => navigate('/quotations')}
            className="erp-btn-secondary p-2 shrink-0 mt-0.5 sm:mt-0"
            aria-label={STRINGS.quotationCreate.backToQuotationsTooltip}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="erp-page-title truncate">
              {isEditing ? `${STRINGS.quotationCreate.titleEdit} ${consecutivo}` : STRINGS.quotationCreate.titleNew}
            </h1>
          </div>
        </div>

        <DraftNoticeBanner
          lastSavedAt={lastSavedDraft}
          pendingDraftSavedAt={pendingDraft ? DraftStorage.formatSavedTime(pendingDraft.savedAt) : null}
          onRestore={handleRestoreDraft}
          draftNotice={draftRestored ? STRINGS.common.draftRestored : null}
          onDiscard={handleDiscardDraft}
          className="lg:w-auto shrink-0"
        />
      </div>

      {/* 1. FORMULARIO ENCABEZADO */}
      <div className="erp-card space-y-4">
        <div className="flex items-center justify-between pb-2" style={{ borderBottom: '1px solid var(--border-default)' }}>
          <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--brand-orange-text)' }}>
            {STRINGS.quotationCreate.section1Title}
          </h2>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>{STRINGS.quotationCreate.statusLabel}</label>
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value as any)}
              className="erp-select text-xs font-bold uppercase py-1 px-2"
            >
              <option value=""></option>
              <option value="borrador">{STRINGS.common.statusDraft}</option>
              <option value="enviada">{STRINGS.quotationCreate.statusSent}</option>
              <option value="aprobada">{STRINGS.quotationCreate.statusApproved}</option>
              <option value="rechazada">{STRINGS.quotationCreate.statusRejected}</option>
            </select>
          </div>
        </div>

        {/* SELECTOR DE TERCERO */}
        <div className="erp-card-subtle space-y-2">
          <label className="erp-label">{STRINGS.quotationCreate.selectClientFromDirectory}</label>
          <select
            value={selectedThirdPartyId}
            onChange={(e) => {
              const found = thirdParties.find((p) => p.id === e.target.value);
              if (found) handleSelectThirdParty(found);
            }}
            className="erp-select font-semibold"
          >
            <option value="">{STRINGS.quotationCreate.selectOrTypeClientPlaceholder}</option>
            {thirdParties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.razon_social} (NIT: {p.identificacion}-{p.dv})
              </option>
            ))}
          </select>
        </div>

        {/* PARÁMETROS DE OPERACIÓN Y CONSECUTIVO SEGMENTADO */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg" style={{ background: 'var(--surface-sunken)', border: '1px solid var(--border-default)' }}>
          <div>
            <label className="erp-label">{STRINGS.common.operationTypeLabel}</label>
            <select
              value={tipoEmbarque}
              onChange={(e) => handleTipoEmbarqueChange(e.target.value as any)}
              className="erp-select font-bold"
            >
              <option value=""></option>
              <option value="NACIONAL">{STRINGS.quotationCreate.operationTypeNational}</option>
              <option value="EXPORTACION">{STRINGS.quotationCreate.opExport}</option>
              <option value="IMPORTACION">{STRINGS.quotationCreate.opImport}</option>
            </select>
          </div>

          <div>
            <label className="erp-label">{STRINGS.common.viaLabel}</label>
            <select
              value={via}
              onChange={(e) => setVia(e.target.value as any)}
              className="erp-select font-bold"
            >
              <option value=""></option>
              <option value="TERRESTRE">{STRINGS.common.transportLand}</option>
              <option value="AEREO">{STRINGS.common.transportAir}</option>
              <option value="MARITIMO">{STRINGS.common.transportMaritime}</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="erp-label">{STRINGS.quotationCreate.consecutiveQuotation}</label>
            </div>
            <div className="relative">
              <input
                type="text"
                value={consecutivo}
                onChange={(e) => {
                  setConsecutivo(e.target.value.toUpperCase());
                  setIsConsecutivoManual(true);
                }}
                className="erp-select font-mono font-bold tracking-wider"
                style={{ color: 'var(--brand-orange)' }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="erp-label">{STRINGS.common.creationDate}</label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => handleFechaChange(e.target.value)}
              className="erp-input"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.quotationCreate.validity}</label>
            <input
              type="date"
              value={validez}
              onChange={(e) => setValidez(e.target.value)}
              className="erp-input"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.common.paymentTerm}</label>
            <input
              type="text"
              placeholder={STRINGS.quotationCreate.placeholder30Days}
              value={formaPago}
              onChange={(e) => setFormaPago(e.target.value)}
              className="erp-input uppercase font-semibold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="erp-label">{STRINGS.common.commercialAdvisor}</label>
            <input
              type="text"
              value={vendedor}
              onChange={(e) => setVendedor(e.target.value)}
              className="erp-input uppercase"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.common.contactPerson}</label>
            <input
              type="text"
              placeholder={STRINGS.quotationCreate.placeholderAdvisorExample}
              value={atencion}
              onChange={(e) => setAtencion(e.target.value)}
              className="erp-input uppercase"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2" style={{ borderTop: '1px solid var(--border-default)' }}>
          <div className="sm:col-span-2">
            <label className="erp-label">{STRINGS.common.client} *</label>
            <input
              type="text"
              value={clienteNombre}
              onChange={(e) => setClienteNombre(e.target.value)}
              className="erp-input uppercase font-semibold"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.common.nit}</label>
            <input
              type="text"
              value={clienteNit}
              onChange={(e) => setClienteNit(e.target.value)}
              className="erp-input font-mono"
            />
          </div>
          <div>
            <label className="erp-label">{STRINGS.common.phone}</label>
            <input
              type="text"
              value={clienteTelefono}
              onChange={(e) => setClienteTelefono(e.target.value)}
              className="erp-input font-mono"
            />
          </div>
        </div>
      </div>

      {/* 2. TABLA DE CONCEPTOS COTIZADOS (CONCURRENCIA / MULTIMONEDA POR CONCEPTO) */}
      <div className="erp-card space-y-4">
        <div className="flex items-center justify-between pb-2" style={{ borderBottom: '1px solid var(--border-default)' }}>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--brand-orange-text)' }}>
              {STRINGS.quotationCreate.section2Title}
            </h2>
          </div>
          <button onClick={handleAddItem} className="erp-btn-primary py-1 px-3 text-[11px]">
            <Plus className="w-3.5 h-3.5" />
            <span>{STRINGS.common.addConcept}</span>
          </button>
        </div>

        {/* MOBILE CONCEPTS CARDS (< md) */}
        <div className="md:hidden space-y-3">
          {items.map((item, index) => (
            <div
              key={item.id}
              className="p-3.5 rounded-xl border space-y-3"
              style={{ backgroundColor: 'var(--surface-raised)', borderColor: 'var(--border-default)' }}
            >
              {/* Header row: Index & Delete */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold font-mono px-2 py-0.5 rounded" style={{ backgroundColor: 'var(--surface-base)', color: 'var(--brand-orange-text)' }}>
                  #{index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveItem(index)}
                  className="erp-action-btn erp-action-btn-delete"
                  title={STRINGS.common.delete}
                  aria-label={STRINGS.common.delete}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Concept input */}
              <div>
                <label className="erp-label text-[9px] mb-1">{STRINGS.quotationCreate.conceptName} *</label>
                <input
                  type="text"
                  list={`concepts-list-m-${index}`}
                  value={item.concepto}
                  onChange={(e) => handleItemChange(index, 'concepto', e.target.value)}
                  className="erp-input font-bold uppercase text-xs"
                  placeholder={STRINGS.quotationCreate.placeholderTypeOrSelectConcept}
                />
                <datalist id={`concepts-list-m-${index}`}>
                  {billingConcepts.map((bc) => (
                    <option key={bc.id} value={bc.codigo}>
                      {bc.nombre}
                    </option>
                  ))}
                </datalist>
              </div>

              {/* Quantities & Currency */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="erp-label text-[9px] mb-1">{STRINGS.quotationCreate.quantity}</label>
                  <input
                    type="number"
                    min={1}
                    value={item.cantidad || ''}
                    onChange={(e) => handleItemChange(index, 'cantidad', parseFloat(e.target.value) || 0)}
                    className="erp-input text-center font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="erp-label text-[9px] mb-1">{STRINGS.quotationCreate.currency}</label>
                  <select
                    value={item.moneda || ''}
                    onChange={(e) => handleItemChange(index, 'moneda', e.target.value)}
                    className="erp-select text-center font-mono font-bold text-xs"
                  >
                    <option value=""></option>
                    <option value="USD">USD</option>
                    <option value="COP">COP</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>
                <div>
                  <label className="erp-label text-[9px] mb-1">{STRINGS.quotationCreate.unitPrice}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={item.valor_unitario || ''}
                    onChange={(e) => handleItemChange(index, 'valor_unitario', parseFloat(e.target.value) || 0)}
                    className="erp-input text-right font-mono text-xs"
                  />
                </div>
              </div>

              {/* IVA and Total Breakdown */}
              <div className="grid grid-cols-2 gap-2 pt-2 items-center" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <div>
                  <label className="erp-label text-[9px] mb-0.5">{STRINGS.common.vat} {item.moneda ? `(${item.moneda})` : ''}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={item.iva || ''}
                    onChange={(e) => handleItemChange(index, 'iva', parseFloat(e.target.value) || 0)}
                    className="erp-input text-right font-mono text-xs"
                  />
                </div>
                <div className="text-right">
                  <span className="erp-label text-[9px] mb-0.5">{STRINGS.common.total}</span>
                  <div className="font-mono font-bold text-sm" style={{ color: 'var(--brand-orange-text)' }}>
                    {item.moneda || ''} {item.total.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                    {STRINGS.quotationCreate.subtotalSummary} {item.subtotal.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                <th className="erp-th text-center w-12">{STRINGS.quotationCreate.quantity}</th>
                <th className="erp-th text-left">{STRINGS.quotationCreate.conceptName}</th>
                <th className="erp-th text-center w-24">{STRINGS.quotationCreate.currency}</th>
                <th className="erp-th text-right w-28">{STRINGS.quotationCreate.unitPrice}</th>
                <th className="erp-th text-right w-32">{STRINGS.common.subtotal}</th>
                <th className="erp-th text-right w-28">{STRINGS.common.vat}</th>
                <th className="erp-th text-right w-32">{STRINGS.common.total}</th>
                <th className="erp-th text-center w-10"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id} className="erp-tr">
                  {/* CANTIDAD */}
                  <td className="erp-td text-center">
                    <input
                      type="number"
                      min={1}
                      value={item.cantidad || ''}
                      onChange={(e) => handleItemChange(index, 'cantidad', parseFloat(e.target.value) || 0)}
                      className="erp-input p-1 text-center font-mono w-14"
                    />
                  </td>

                  {/* CONCEPTO */}
                  <td className="erp-td">
                    <input
                      type="text"
                      list={`concepts-list-${index}`}
                      value={item.concepto}
                      onChange={(e) => handleItemChange(index, 'concepto', e.target.value)}
                      className="erp-input font-bold uppercase text-xs"
                      placeholder={STRINGS.quotationCreate.placeholderTypeOrSelectConcept}
                    />
                    <datalist id={`concepts-list-${index}`}>
                      {billingConcepts.map((bc) => (
                        <option key={bc.id} value={bc.codigo}>
                          {bc.nombre}
                        </option>
                      ))}
                    </datalist>
                  </td>

                  {/* MONEDA INDEPENDIENTE POR CONCEPTO */}
                  <td className="erp-td text-center">
                    <select
                      value={item.moneda || ''}
                      onChange={(e) => handleItemChange(index, 'moneda', e.target.value)}
                      className="erp-select p-1 text-center font-mono font-bold text-xs"
                    >
                      <option value=""></option>
                      <option value="USD">USD</option>
                      <option value="COP">COP</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </td>

                  {/* VALOR UNITARIO */}
                  <td className="erp-td text-right">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.valor_unitario || ''}
                      onChange={(e) => handleItemChange(index, 'valor_unitario', parseFloat(e.target.value) || 0)}
                      className="erp-input p-1 text-right font-mono text-xs"
                    />
                  </td>

                  {/* SUBTOTAL (2 DECIMALES) */}
                  <td className="erp-td text-right font-mono font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    <span className="text-[10px] text-muted mr-1">{item.moneda || ''}</span>
                    {item.subtotal.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>

                  {/* IVA (2 DECIMALES) */}
                  <td className="erp-td text-right">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.iva || ''}
                      onChange={(e) => handleItemChange(index, 'iva', parseFloat(e.target.value) || 0)}
                      className="erp-input p-1 text-right font-mono text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    />
                  </td>

                  {/* TOTAL (2 DECIMALES) */}
                  <td className="erp-td text-right font-mono font-bold" style={{ color: 'var(--text-primary)' }}>
                    <span className="text-[10px] text-muted mr-1">{item.moneda || ''}</span>
                    {item.total.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>

                  {/* ELIMINAR */}
                  <td className="erp-td text-center">
                    <button
                      onClick={() => handleRemoveItem(index)}
                      className="erp-icon-btn hover:text-rose-500"
                      title={STRINGS.quotationCreate.deleteRowTitle}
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

      {/* 3. NORMALIZACIÓN MULTIMONEDA & LIQUIDACIÓN DE TOTALES (CHECKBOXES + TRM) */}
      <div className="erp-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2" style={{ borderBottom: '1px solid var(--border-default)' }}>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--brand-orange-text)' }}>
              {STRINGS.quotationCreate.section3Title}
            </h2>
          </div>

          {/* CHECKBOXES DE MONEDAS A MOSTRAR */}
          <div className="flex items-center gap-2">
            {(['COP', 'USD', 'EUR'] as const).map((curr) => {
              const isChecked = monedasMostrar.includes(curr);
              return (
                <label
                  key={curr}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                    isChecked
                      ? 'border-[#F35815] bg-[#F35815]/10 text-[var(--brand-orange-text)] shadow-sm'
                      : 'border-[var(--border-default)] text-[var(--text-muted)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => handleToggleMonedaMostrar(curr)}
                    className="rounded accent-[#F35815] cursor-pointer"
                  />
                  <span>{curr}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* CAMPOS DE INGRESO DE TRM (CONDICIONALES SEGÚN MONEDAS SELECCIONADAS O USADAS) */}
        {(monedasMostrar.includes('USD') || monedasMostrar.includes('EUR') || items.some(i => i.moneda === 'USD' || i.moneda === 'EUR')) && (
          <div className="erp-card-subtle p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--brand-orange-text)' }}>
                <TrendingUp className="w-4 h-4" /> {STRINGS.quotationCreate.referenceExchangeRatesTitle}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              {/* TRM USD */}
              {(monedasMostrar.includes('USD') || items.some(i => i.moneda === 'USD')) && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="erp-label mb-0">{STRINGS.quotationCreate.trmUsdLabel}</label>
                    <span className="text-[10px] font-mono text-muted">1 USD = ${trmUsd.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} COP</span>
                  </div>
                  <div className="relative">
                    <DollarSign className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted" />
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={trmUsd || ''}
                      onChange={(e) => setTrmUsd(parseFloat(e.target.value) || 0)}
                      className="erp-input pl-9 font-mono font-bold text-xs"
                      placeholder={STRINGS.quotationCreate.placeholderTrmUsd}
                      required
                    />
                  </div>
                </div>
              )}

              {/* TRM EUR */}
              {(monedasMostrar.includes('EUR') || items.some(i => i.moneda === 'EUR')) && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="erp-label mb-0">{STRINGS.quotationCreate.trmEurLabel}</label>
                    <span className="text-[10px] font-mono text-muted">1 EUR = ${trmEur.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} COP</span>
                  </div>
                  <div className="relative">
                    <DollarSign className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted" />
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={trmEur || ''}
                      onChange={(e) => setTrmEur(parseFloat(e.target.value) || 0)}
                      className="erp-input pl-9 font-mono font-bold text-xs"
                      placeholder={STRINGS.quotationCreate.placeholderTrmEur}
                      required
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TARJETAS DE TOTALIZACIÓN NORMALIZADA (TODOS CON DOS DECIMALES) */}
        <div className={`grid grid-cols-1 ${monedasMostrar.length === 1 ? 'sm:grid-cols-1' : monedasMostrar.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-3 pt-2`}>
          {monedasMostrar.map((curr) => {
            const tot = totalesNormalizados[curr] || { subtotal: 0, total_iva: 0, total: 0 };
            return (
              <div
                key={curr}
                className="p-4 rounded-xl border space-y-2.5 font-mono text-xs relative overflow-hidden transition-all shadow-sm"
                style={{
                  backgroundColor: 'var(--surface-raised)',
                  borderColor: curr === 'USD' ? 'rgba(243,88,21,0.5)' : curr === 'COP' ? 'rgba(16,185,129,0.5)' : 'rgba(59,130,246,0.5)',
                }}
              >
                <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span className="font-bold text-xs uppercase flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                    {STRINGS.quotationCreate.valueInPrefix} {curr}
                  </span>

                </div>

                <div className="flex justify-between" style={{ color: 'var(--text-secondary)' }}>
                  <span>{STRINGS.quotationCreate.subtotalSummary}</span>
                  <span className="font-semibold">{tot.subtotal.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>

                <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                  <span>{STRINGS.quotationCreate.vatSummary}</span>
                  <span className="font-semibold">{tot.total_iva.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>

                <div className="flex justify-between font-bold text-sm pt-2 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--brand-orange)' }}>
                  <span>{STRINGS.quotationCreate.totalSummary}</span>
                  <span>{tot.total.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. OBSERVACIONES DEL EMBARQUE */}
      <div className="erp-card space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--brand-orange-text)' }}>
          {STRINGS.quotationCreate.section4Title}
        </h2>
        <label className="erp-label">{STRINGS.common.notes}</label>
        <textarea
          rows={3}
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          placeholder={STRINGS.quotationCreate.notesPlaceholder}
          className="erp-textarea font-mono uppercase"
        />
      </div>

      <DocumentDetailToolbar
        onPreview={handlePreviewPdf}
        onPrintPdf={handlePrintPdf}
        onExportExcel={() => exportQuotationToExcel(currentQuotationObject)}
        isExportingExcel={isExporting}
        onDelete={isEditing ? handleDeleteCurrent : undefined}
        onSave={handleSave}
        isSaving={saving}
        extraActions={[
          {
            label: STRINGS.common.generateInstruction,
            icon: FileText,
            onClick: handleGenerateInstruction,
            title: STRINGS.quotationCreate.generateInstructionTooltip,
          },
        ]}
      />
    </div>
  );
};
