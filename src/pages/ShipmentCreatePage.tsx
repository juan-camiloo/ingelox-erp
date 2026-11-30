import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Loader2,
  AlertCircle,
  Building,
  Calendar,
  FileText,
  Tag,
  Layers,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { ShippingInstructionService } from '../services/commercialService';
import type { ShippingInstruction } from '../types/commercial';
import {
  INCOTERMS,
  CARGO_TYPES,
  BOOKING_STATUSES,
  INSPECTION_STATUSES,
  STATUS_OPTIONS_BY_OPERATION,
  inferShipmentOperationType,
  type ShipmentTypeValue
} from '../types/shipment';
import {
  serializeDateForDb,
  serializeDateTimeForDb
} from '../lib/dateUtils';
import { STRINGS } from '../constants/strings';
import DraftNoticeBanner from '../components/common/DraftNoticeBanner';
import { useAuth } from '../context/AuthContext';
import { DraftStorage, saveFormDraft, getFormDraft, clearFormDraft, type FormDraft } from '../lib/draftStorage';

export const ShipmentCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const instructionId = searchParams.get('instructionId');
  const { profile } = useAuth();

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<FormDraft<any> | null>(null);
  const [lastSavedDraft, setLastSavedDraft] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const initialSnapshotRef = useRef<string | null>(null);
  const isSubmittedRef = useRef(false);

  // Companies for tracking portal assignment
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');

  // Instrucciones disponibles para autorellenar la operación
  const [availableInstructions, setAvailableInstructions] = useState<ShippingInstruction[]>([]);
  const [selectedInstructionId, setSelectedInstructionId] = useState<string>(instructionId || '');

  // Form state
  const [doNumber, setDoNumber] = useState('');
  const [shipmentType, setShipmentType] = useState<ShipmentTypeValue>('' as any);
  const [currentStatus, setCurrentStatus] = useState('');
  const [exporter, setExporter] = useState('');
  const [consignee, setConsignee] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [carrier, setCarrier] = useState('');
  const [flightVessel, setFlightVessel] = useState('');
  const [airWaybill, setAirWaybill] = useState('');
  const [containerNumber, setContainerNumber] = useState('');
  const [incoterm, setIncoterm] = useState('');
  const [cargoType, setCargoType] = useState('');
  const [freeDays, setFreeDays] = useState<string>('');
  const [bookingStatus, setBookingStatus] = useState('');
  const [inspectionStatus, setInspectionStatus] = useState('');

  // Dates
  const [etd, setEtd] = useState('');
  const [eta, setEta] = useState('');
  const [atd, setAtd] = useState('');
  const [ata, setAta] = useState('');
  const [documentaryCutoff, setDocumentaryCutoff] = useState('');

  // Observation
  const [initialObservation, setInitialObservation] = useState('');

  const handleApplyInstruction = (inst: ShippingInstruction, comps?: { id: string; name: string }[]) => {
    setSelectedInstructionId(inst.id);
    setDoNumber(inst.do_number || '');

    const viaUpper = (inst.via || '').toUpperCase();
    if (viaUpper.includes('AER') || viaUpper.includes('AIR')) {
      setShipmentType('air');
    } else if (viaUpper.includes('TERR') || viaUpper.includes('LAND')) {
      setShipmentType('land');
    } else {
      setShipmentType('maritime');
    }

    if (inst.incoterm) {
      setIncoterm(inst.incoterm);
    }

    if (inst.tipo_de_embarque === 'EXPORTACION') {
      setExporter(inst.cliente);
      if (inst.complemento) setConsignee(inst.complemento);
    } else {
      setConsignee(inst.cliente);
    }

    const compList = comps || companies;
    if (inst.cliente) {
      const clientLower = inst.cliente.toLowerCase().trim();
      const matched = compList.find(
        (c) =>
          c.name.toLowerCase().trim() === clientLower ||
          clientLower.includes(c.name.toLowerCase().trim()) ||
          c.name.toLowerCase().trim().includes(clientLower)
      );
      if (matched) {
        setSelectedCompanyId(matched.id);
      }
    }

    if (inst.ruta) {
      const parts = inst.ruta.split(/[-–/]/);
      if (parts.length >= 2) {
        setOrigin(parts[0].trim());
        setDestination(parts[1].trim());
      } else {
        setOrigin(inst.ruta.trim());
      }
    }

    if (inst.concepts && inst.concepts.length > 0) {
      const firstCarrier =
        inst.concepts.find((c) => c.proveedor && !c.proveedor.toLowerCase().includes('ingelox'))?.proveedor ||
        inst.concepts.find((c) => c.proveedor)?.proveedor;
      if (firstCarrier) {
        setCarrier(firstCarrier);
      }
    }

    if (inst.modalidad) {
      const matchedCt = CARGO_TYPES.find(
        (ct) =>
          inst.modalidad.toLowerCase().includes(ct.value.toLowerCase()) ||
          ct.label.toLowerCase().includes(inst.modalidad.toLowerCase())
      );
      if (matchedCt) setCargoType(matchedCt.value);
    }

    let obs = `Apertura de tráfico desde Instrucción de Embarque DO: ${inst.do_number}.\nVía: ${inst.via} | Modalidad: ${inst.modalidad || '--'} | Comercial: ${inst.comercial || '--'}.`;
    if (inst.comentarios) {
      obs += `\nNotas operativas: ${inst.comentarios}`;
    }
    if (inst.concepts && inst.concepts.length > 0) {
      obs +=
        `\nConceptos instruidos:\n` +
        inst.concepts
          .map(
            (c) =>
              `• ${c.concepto}: Venta ${c.moneda_venta || 'USD'} ${c.venta || '0'} | Costo ${c.moneda_costo || 'USD'} ${c.costo || '0'} (${c.proveedor || 'S/P'})`
          )
          .join('\n');
    }
    setInitialObservation(obs);
  };

  // Load companies and instructions
  useEffect(() => {
    const initData = async () => {
      let loadedComps: { id: string; name: string }[] = [];
      try {
        const [compRes, instList] = await Promise.all([
          supabase.from('companies').select('id, name').order('name', { ascending: true }),
          ShippingInstructionService.getInstructions(),
        ]);
        loadedComps = (compRes.data as { id: string; name: string }[]) || [];
        setCompanies(loadedComps);
        setAvailableInstructions(instList);

        if (instructionId) {
          const inst = instList.find((i) => i.id === instructionId) || (await ShippingInstructionService.getInstructionById(instructionId));
          if (inst) {
            handleApplyInstruction(inst, loadedComps);
          }
        } else {
          // Modo Opt-In: detectar borrador previo con datos reales sin rellenar automáticamente
          const draft = getFormDraft<any>('shipment_create');
          const d = draft?.data;
          const hasDraftData = Boolean(
            d &&
              (d.doNumber ||
                d.exporter ||
                d.consignee ||
                d.origin ||
                d.destination ||
                d.carrier)
          );
          if (draft && hasDraftData) {
            setPendingDraft(draft);
          } else if (draft) {
            clearFormDraft('shipment_create');
          }
        }
      } catch (err) {
        console.error('Error cargando datos iniciales:', err);
      } finally {
        setIsInitialized(true);
      }
    };

    initData();
  }, [instructionId]);

  const handleRestoreDraft = () => {
    const draft = pendingDraft?.data;
    if (!draft) return;
    if (draft.doNumber) setDoNumber(draft.doNumber);
    if (draft.shipmentType) setShipmentType(draft.shipmentType);
    if (draft.currentStatus) setCurrentStatus(draft.currentStatus);
    if (draft.exporter) setExporter(draft.exporter);
    if (draft.consignee) setConsignee(draft.consignee);
    if (draft.origin) setOrigin(draft.origin);
    if (draft.destination) setDestination(draft.destination);
    if (draft.carrier) setCarrier(draft.carrier);
    if (draft.flightVessel) setFlightVessel(draft.flightVessel);
    if (draft.airWaybill) setAirWaybill(draft.airWaybill);
    if (draft.containerNumber) setContainerNumber(draft.containerNumber);
    if (draft.incoterm) setIncoterm(draft.incoterm);
    if (draft.cargoType) setCargoType(draft.cargoType);
    if (draft.freeDays) setFreeDays(draft.freeDays);
    if (draft.bookingStatus) setBookingStatus(draft.bookingStatus);
    if (draft.inspectionStatus) setInspectionStatus(draft.inspectionStatus);
    if (draft.etd) setEtd(draft.etd);
    if (draft.eta) setEta(draft.eta);
    if (draft.atd) setAtd(draft.atd);
    if (draft.ata) setAta(draft.ata);
    if (draft.documentaryCutoff) setDocumentaryCutoff(draft.documentaryCutoff);
    if (draft.initialObservation) setInitialObservation(draft.initialObservation);
    if (draft.selectedCompanyId) setSelectedCompanyId(draft.selectedCompanyId);
    setLastSavedDraft(DraftStorage.formatSavedTime(pendingDraft.savedAt));
    setPendingDraft(null);
    setDraftRestored(true);
    initialSnapshotRef.current = null;
  };

  const handleDiscardDraft = () => {
    clearFormDraft('shipment_create');
    setPendingDraft(null);
    setLastSavedDraft(null);
    if (draftRestored) {
      setDraftRestored(false);
      setDoNumber('');
      setShipmentType('' as any);
      setCurrentStatus('');
      setExporter('');
      setConsignee('');
      setOrigin('');
      setDestination('');
      setCarrier('');
      setFlightVessel('');
      setAirWaybill('');
      setContainerNumber('');
      setIncoterm('');
      setCargoType('');
      setFreeDays('');
      setBookingStatus('');
      setInspectionStatus('');
      setEtd('');
      setEta('');
      setAtd('');
      setAta('');
      setDocumentaryCutoff('');
      setInitialObservation('');
      setSelectedCompanyId('');
      initialSnapshotRef.current = null;
    }
  };

  // Auto-guardado de borrador únicamente tras cambios reales del usuario (con debounce)
  useEffect(() => {
    if (instructionId || !isInitialized || isSubmittedRef.current) return;
    const payload = {
      doNumber,
      shipmentType,
      currentStatus,
      exporter,
      consignee,
      origin,
      destination,
      carrier,
      flightVessel,
      airWaybill,
      containerNumber,
      incoterm,
      cargoType,
      freeDays,
      bookingStatus,
      inspectionStatus,
      etd,
      eta,
      atd,
      ata,
      documentaryCutoff,
      initialObservation,
      selectedCompanyId,
    };
    const serialized = JSON.stringify(payload);
    if (initialSnapshotRef.current === null) {
      initialSnapshotRef.current = serialized;
      return;
    }
    if (serialized === initialSnapshotRef.current) return;
    if (!doNumber && !consignee && !origin && !destination && !carrier && !exporter) return;

    if (pendingDraft) setPendingDraft(null);

    const timer = setTimeout(() => {
      if (isSubmittedRef.current) return;
      const savedAt = saveFormDraft('shipment_create', payload);
      if (savedAt) setLastSavedDraft(DraftStorage.formatSavedTime(savedAt));
    }, 1200);

    return () => clearTimeout(timer);
  }, [
    instructionId, isInitialized, doNumber, shipmentType, currentStatus, exporter, consignee,
    origin, destination, carrier, flightVessel, airWaybill, containerNumber,
    incoterm, cargoType, freeDays, bookingStatus, inspectionStatus, etd, eta,
    atd, ata, documentaryCutoff, initialObservation, selectedCompanyId,
  ]);

  const opType = inferShipmentOperationType(doNumber) || 'expo';
  const statusOptions = STATUS_OPTIONS_BY_OPERATION[opType];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanDo = doNumber.trim().toUpperCase();
    if (!cleanDo) {
      setErrorMsg(STRINGS.shipmentCreate.alertDoRequired);
      return;
    }
    if (!origin.trim() || !destination.trim()) {
      setErrorMsg(STRINGS.shipmentCreate.alertOriginDestRequired);
      return;
    }

    try {
      setSaving(true);
      const nowIso = new Date().toISOString();

      const newShipmentPayload = {
        do_number: cleanDo,
        shipment_type: shipmentType || 'maritime',
        current_status: currentStatus || statusOptions[0].value,
        exporter: exporter.trim() || null,
        consignee: consignee.trim() || null,
        origin: origin.trim(),
        destination: destination.trim(),
        carrier: carrier.trim() || null,
        flight_vessel: flightVessel.trim() || null,
        air_waybill: airWaybill.trim() || null,
        container_number: containerNumber.trim().toUpperCase() || null,
        incoterm: incoterm || null,
        cargo_type: cargoType || null,
        free_days: freeDays ? parseInt(freeDays, 10) : null,
        booking_status: bookingStatus || null,
        inspection_status: inspectionStatus || null,
        etd: serializeDateForDb(etd),
        eta: serializeDateForDb(eta),
        atd: serializeDateTimeForDb(atd),
        ata: serializeDateTimeForDb(ata),
        documentary_cutoff: serializeDateTimeForDb(documentaryCutoff),
        status: 'active',
        created_by: profile?.id,
        created_at: nowIso,
        updated_at: nowIso,
      };

      const { data: createdShipment, error: insertError } = await supabase
        .from('shipments')
        .insert(newShipmentPayload)
        .select()
        .single();

      if (insertError) throw insertError;

      if (initialObservation.trim() && createdShipment?.id) {
        await supabase.from('shipment_updates').insert({
          shipment_id: createdShipment.id,
          status: newShipmentPayload.current_status,
          observation: initialObservation.trim(),
          updated_by: profile?.id,
          event_type: 'status_update',
          created_at: nowIso,
        });
      }

      if (selectedCompanyId && createdShipment?.id) {
        await supabase.from('company_shipment').insert({
          company_id: selectedCompanyId,
          shipment_id: createdShipment.id,
        });
      }

      isSubmittedRef.current = true;
      clearFormDraft('shipment_create');
      navigate(`/shipments/${createdShipment.id}`);
    } catch (err: any) {
      isSubmittedRef.current = false;
      console.error('Error al registrar carga:', err);
      setErrorMsg(err.message || STRINGS.common.errorSaving);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/operations')}
            className="erp-btn-secondary p-2"
            aria-label={STRINGS.shipmentDetail.backToOperations}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="erp-page-title">{STRINGS.shipmentCreate.titleNew}</h1>
            <p className="erp-page-subtitle">{STRINGS.shipmentCreate.subtitleNew}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={saving}
          className="erp-btn-primary self-start sm:self-auto"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{STRINGS.shipmentCreate.savingShipment}</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>{STRINGS.shipmentCreate.saveShipment}</span>
            </>
          )}
        </button>
      </div>

      <DraftNoticeBanner
        lastSavedAt={lastSavedDraft}
        pendingDraftSavedAt={pendingDraft ? DraftStorage.formatSavedTime(pendingDraft.savedAt) : null}
        onRestore={handleRestoreDraft}
        draftNotice={draftRestored ? STRINGS.common.draftRestored : null}
        onDiscard={handleDiscardDraft}
      />

      {errorMsg && (
        <div className="erp-badge-danger w-full p-4 rounded-xl flex items-start gap-3 text-xs justify-start">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1 font-medium">{errorMsg}</div>
        </div>
      )}

      {/* Main form grid */}
      <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
        {/* SECCIÓN 1: Identificación y Modo */}
        <div className="erp-card">
          <h2 className="text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2" style={{ color: 'var(--brand-orange-text)' }}>
            <Tag className="w-4 h-4" /> {STRINGS.shipmentCreate.generalSection}
          </h2>

          {/* Autocompletar con información de Instrucción de Embarque */}
          <div className="erp-card-subtle space-y-2 mb-4">
            <div className="flex items-center justify-between">
              <label className="erp-label mb-0 flex items-center gap-1.5 font-bold" style={{ color: 'var(--brand-orange-text)' }}>
                <FileText className="w-4 h-4 text-orange-500" />
                {STRINGS.common.autofillFromInstruction}
              </label>
              {selectedInstructionId && (
                <span className="text-[10px] erp-badge-emerald px-2 py-0.5">
                  {STRINGS.shipmentCreate.instructionDoPrefix} {doNumber}
                </span>
              )}
            </div>
            <select
              value={selectedInstructionId}
              onChange={(e) => {
                const found = availableInstructions.find((i) => i.id === e.target.value);
                if (found) handleApplyInstruction(found);
              }}
              className="erp-select font-mono text-xs"
            >
              <option value="">{STRINGS.common.selectInstructionPlaceholder}</option>
              {availableInstructions.map((i) => (
                <option key={i.id} value={i.id}>
                  DO: {i.do_number} - {i.cliente} ({i.via} | {i.ruta || STRINGS.shipmentCreate.noRoute} | {i.tipo_de_embarque || 'OP'})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="erp-label">
                {STRINGS.common.doNumber} *
              </label>
              <input
                type="text"
                required
                value={doNumber}
                onChange={(e) => setDoNumber(e.target.value)}
                placeholder={STRINGS.shipmentCreate.doPlaceholder}
                className="erp-input font-mono font-bold uppercase"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.viaLabel} *
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setShipmentType('maritime')}
                  className={`flex flex-col items-center justify-center p-2 rounded-xl text-xs font-semibold transition-all border ${
                    shipmentType === 'maritime'
                      ? 'erp-badge-blue'
                      : 'erp-btn-secondary'
                  }`}
                >
                  <span>{STRINGS.common.transportMaritime}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShipmentType('air')}
                  className={`flex flex-col items-center justify-center p-2 rounded-xl text-xs font-semibold transition-all border ${
                    shipmentType === 'air'
                      ? 'erp-badge-blue'
                      : 'erp-btn-secondary'
                  }`}
                >
                  <span>{STRINGS.common.transportAir}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShipmentType('land')}
                  className={`flex flex-col items-center justify-center p-2 rounded-xl text-xs font-semibold transition-all border ${
                    shipmentType === 'land'
                      ? 'erp-badge-warning'
                      : 'erp-btn-secondary'
                  }`}
                >
                  <span>{STRINGS.common.transportLand}</span>
                </button>
              </div>
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.initialStatusLabel}
              </label>
              <select
                value={currentStatus}
                onChange={(e) => setCurrentStatus(e.target.value)}
                className="erp-select"
              >
                <option value=""></option>
                {statusOptions.map((st) => (
                  <option key={st.value} value={st.value}>
                    {STRINGS.common.step} {st.step}: {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* SECCIÓN 2: Partes y Ruta */}
        <div className="erp-card">
          <h2 className="text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2" style={{ color: 'var(--brand-orange-text)' }}>
            <Building className="w-4 h-4" /> {STRINGS.shipmentCreate.section2Title}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="erp-label">
                {STRINGS.common.shipperLabel}
              </label>
              <input
                type="text"
                value={exporter}
                onChange={(e) => setExporter(e.target.value)}
                placeholder={STRINGS.shipmentCreate.shipperPlaceholder}
                className="erp-input"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.consigneeLabel}
              </label>
              <input
                type="text"
                value={consignee}
                onChange={(e) => setConsignee(e.target.value)}
                placeholder={STRINGS.shipmentCreate.consigneePlaceholder}
                className="erp-input"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.origin} *
              </label>
              <input
                type="text"
                required
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder={STRINGS.shipmentCreate.originPlaceholder}
                className="erp-input"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.destination} *
              </label>
              <input
                type="text"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={STRINGS.shipmentCreate.destinationPlaceholder}
                className="erp-input"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4 pt-3 mt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <label className="erp-label mb-0.5">
                    {STRINGS.shipmentCreate.assignPortalCompanyLabel}
                  </label>
                </div>
                <select
                  value={selectedCompanyId}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                  className="erp-select sm:w-80 text-xs"
                >
                  <option value="">{STRINGS.shipmentCreate.noPortalAssignedOption}</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* SECCIÓN 3: Transportador y Equipos */}
        <div className="erp-card">
          <h2 className="text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2" style={{ color: 'var(--brand-orange-text)' }}>
            <Layers className="w-4 h-4" /> {STRINGS.shipmentCreate.section3Title}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="erp-label">
                {STRINGS.common.carrierLabel}
              </label>
              <input
                type="text"
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
                placeholder={STRINGS.shipmentCreate.carrierPlaceholder}
                className="erp-input"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.shipmentDetail.vesselFlightPlateLabel}
              </label>
              <input
                type="text"
                value={flightVessel}
                onChange={(e) => setFlightVessel(e.target.value)}
                placeholder={STRINGS.shipmentCreate.placeholderVessel}
                className="erp-input"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.transportDoc}
              </label>
              <input
                type="text"
                value={airWaybill}
                onChange={(e) => setAirWaybill(e.target.value)}
                placeholder={STRINGS.shipmentCreate.placeholderDoc}
                className="erp-input font-mono"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.container}
              </label>
              <input
                type="text"
                value={containerNumber}
                onChange={(e) => setContainerNumber(e.target.value)}
                placeholder={STRINGS.shipmentCreate.containerPlaceholder}
                className="erp-input font-mono uppercase"
              />
            </div>
          </div>
        </div>

        {/* SECCIÓN 4: Fechas y Tiempos */}
        <div className="erp-card">
          <h2 className="text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2" style={{ color: 'var(--brand-orange-text)' }}>
            <Calendar className="w-4 h-4" /> {STRINGS.shipmentCreate.section4Title}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <div>
              <label className="erp-label">
                {STRINGS.common.etd}
              </label>
              <input
                type="date"
                value={etd}
                onChange={(e) => setEtd(e.target.value)}
                className="erp-input font-mono"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.eta}
              </label>
              <input
                type="date"
                value={eta}
                onChange={(e) => setEta(e.target.value)}
                className="erp-input font-mono"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.atd}
              </label>
              <input
                type="datetime-local"
                value={atd}
                onChange={(e) => setAtd(e.target.value)}
                className="erp-input font-mono"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.ata}
              </label>
              <input
                type="datetime-local"
                value={ata}
                onChange={(e) => setAta(e.target.value)}
                className="erp-input font-mono"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.cutoffLabel}
              </label>
              <input
                type="datetime-local"
                value={documentaryCutoff}
                onChange={(e) => setDocumentaryCutoff(e.target.value)}
                className="erp-input font-mono"
              />
            </div>
          </div>
        </div>

        {/* SECCIÓN 5: Condiciones Comerciales y Aduaneras */}
        <div className="erp-card">
          <h2 className="text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2" style={{ color: 'var(--brand-orange-text)' }}>
            <FileText className="w-4 h-4" /> {STRINGS.shipmentCreate.section5Title}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
            <div>
              <label className="erp-label">
                {STRINGS.common.incoterm}
              </label>
              <select
                value={incoterm}
                onChange={(e) => setIncoterm(e.target.value)}
                className="erp-select font-mono"
              >
                <option value=""></option>
                {INCOTERMS.map((term) => (
                  <option key={term} value={term}>{term}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.cargoTypeLabel}
              </label>
              <select
                value={cargoType}
                onChange={(e) => setCargoType(e.target.value)}
                className="erp-select"
              >
                <option value=""></option>
                {CARGO_TYPES.map((ct) => (
                  <option key={ct.value} value={ct.value}>{ct.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.common.bookingStatusLabel}
              </label>
              <select
                value={bookingStatus}
                onChange={(e) => setBookingStatus(e.target.value)}
                className="erp-select"
              >
                <option value=""></option>
                {BOOKING_STATUSES.map((bs) => (
                  <option key={bs.value} value={bs.value}>{bs.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.operations.tabFreeDaysAlert}
              </label>
              <input
                type="number"
                min="0"
                value={freeDays}
                onChange={(e) => setFreeDays(e.target.value)}
                placeholder={STRINGS.shipmentCreate.placeholderFreeDays}
                className="erp-input font-mono"
              />
            </div>

            <div>
              <label className="erp-label">
                {STRINGS.shipmentDetail.customsInspectionLabel}
              </label>
              <select
                value={inspectionStatus}
                onChange={(e) => setInspectionStatus(e.target.value)}
                className="erp-select"
              >
                <option value=""></option>
                {INSPECTION_STATUSES.map((is) => (
                  <option key={is.value} value={is.value}>{is.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="erp-label">
              {STRINGS.common.notes}
            </label>
            <textarea
              rows={3}
              value={initialObservation}
              onChange={(e) => setInitialObservation(e.target.value)}
              placeholder={STRINGS.shipmentCreate.placeholderNotes}
              className="erp-textarea"
            />
          </div>
        </div>

        {/* Submit bottom bar */}
        <div className="flex items-center justify-end gap-3 pb-8">
          <button
            type="button"
            onClick={() => navigate('/operations')}
            className="erp-btn-secondary"
          >
            {STRINGS.common.cancel}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="erp-btn-primary"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{STRINGS.shipmentCreate.savingShipment}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{STRINGS.shipmentCreate.saveShipment}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
