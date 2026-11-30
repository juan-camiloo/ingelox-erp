import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  Plus,
  Building2,
  Phone,
  MapPin,
  X,
  UserCheck,
  Briefcase,
  Save,
} from 'lucide-react';
import { ListFilterBar } from '../components/common/ListFilterBar';
import type { ThirdParty, TipoPersona, TipoId } from '../types/commercial';
import { ThirdPartyService } from '../services/commercialService';
import { calculateNitDv, formatNit } from '../lib/nitUtils';
import { DraftStorage, saveFormDraft, getFormDraft, clearFormDraft, type FormDraft } from '../lib/draftStorage';
import DraftNoticeBanner from '../components/common/DraftNoticeBanner';
import { MarqueeText } from '../components/common/MarqueeText';
import { PreviewPill } from '../components/common/PreviewPill';
import { ListActionGroup } from '../components/common/ListActionGroup';
import { STRINGS } from '../constants/strings';

export const ThirdPartiesPage: React.FC = () => {
  const [parties, setParties] = useState<ThirdParty[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTabFilter, setActiveTabFilter] = useState<'all' | 'clientes' | 'proveedores'>('all');

  // Modal / Form state
  const [showModal, setShowModal] = useState(false);
  const [editingParty, setEditingParty] = useState<ThirdParty | null>(null);
  const [pendingDraft, setPendingDraft] = useState<FormDraft<any> | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [lastSavedDraft, setLastSavedDraft] = useState<string | null>(null);
  const initialSnapshotRef = useRef<string | null>(null);
  const isSubmittedRef = useRef(false);

  // Form fields
  const [tipoPersona, setTipoPersona] = useState<TipoPersona>('' as any);
  const [tipoId, setTipoId] = useState<TipoId>('' as any);
  const [identificacion, setIdentificacion] = useState('');
  const [dv, setDv] = useState('');
  const [razonSocial, setRazonSocial] = useState('');
  const [primerApellido, setPrimerApellido] = useState('');
  const [segundoApellido, setSegundoApellido] = useState('');
  const [primerNombre, setPrimerNombre] = useState('');
  const [segundoNombre, setSegundoNombre] = useState('');
  const [fechaRegistro, setFechaRegistro] = useState('');

  // Ubicación y contacto
  const [direccion, setDireccion] = useState('');
  const [telefono, setTelefono] = useState('');
  const [pais, setPais] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [correoFe, setCorreoFe] = useState('');
  const [nombreSucursal, setNombreSucursal] = useState('');
  const [nombreContacto, setNombreContacto] = useState('');

  // Datos adicionales
  const [vendedor, setVendedor] = useState('');
  const [diasCredito, setDiasCredito] = useState(0);
  const [email, setEmail] = useState('');
  const [autorizaEmail, setAutorizaEmail] = useState(false);

  // Clasificación de tercero
  const [esCliente, setEsCliente] = useState(false);
  const [esProveedor, setEsProveedor] = useState(false);
  const [esEmpleado, setEsEmpleado] = useState(false);
  const [esSocio, setEsSocio] = useState(false);
  const [esVendedor, setEsVendedor] = useState(false);
  const [otros, setOtros] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadParties = async () => {
    setLoading(true);
    try {
      const data = await ThirdPartyService.getThirdParties();
      setParties(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadParties();
  }, []);

  // Auto-guardado de borrador únicamente tras cambios reales del usuario en el modal de creación
  useEffect(() => {
    if (!showModal || editingParty || isSubmittedRef.current) return;
    const payload = {
      tipoPersona, tipoId, identificacion, dv, razonSocial,
      primerApellido, segundoApellido, primerNombre, segundoNombre,
      fechaRegistro, direccion, telefono, pais, ciudad, correoFe, nombreSucursal, nombreContacto,
      vendedor, diasCredito, email, autorizaEmail,
      esCliente, esProveedor, esEmpleado, esVendedor,
    };
    const serialized = JSON.stringify(payload);
    if (initialSnapshotRef.current === null) {
      initialSnapshotRef.current = serialized;
      return;
    }
    if (serialized === initialSnapshotRef.current) return;

    const hasUserInput = Boolean(
      identificacion ||
        razonSocial ||
        primerNombre ||
        primerApellido ||
        direccion ||
        telefono ||
        correoFe ||
        email
    );
    if (!hasUserInput) return;

    if (pendingDraft) setPendingDraft(null);

    const timer = setTimeout(() => {
      if (isSubmittedRef.current) return;
      const savedAt = saveFormDraft('third_party_create', payload);
      if (savedAt) setLastSavedDraft(DraftStorage.formatSavedTime(savedAt));
    }, 1000);

    return () => clearTimeout(timer);
  }, [
    showModal, editingParty, tipoPersona, tipoId, identificacion, dv, razonSocial,
    primerApellido, segundoApellido, primerNombre, segundoNombre, fechaRegistro,
    direccion, telefono, pais, ciudad, correoFe, nombreSucursal, nombreContacto,
    vendedor, diasCredito, email, autorizaEmail,
    esCliente, esProveedor, esEmpleado, esVendedor,
  ]);

  const handleIdentificacionChange = (val: string) => {
    setIdentificacion(val);
    if (tipoId === 'NIT' && val.trim().length >= 5) {
      const computedDv = calculateNitDv(val.trim());
      setDv(computedDv);
    }
  };

  const resetCreateFormFields = () => {
    setTipoPersona('' as any);
    setTipoId('' as any);
    setIdentificacion('');
    setDv('');
    setRazonSocial('');
    setPrimerApellido('');
    setSegundoApellido('');
    setPrimerNombre('');
    setSegundoNombre('');
    setFechaRegistro('');
    setDireccion('');
    setTelefono('');
    setPais('');
    setCiudad('');
    setCorreoFe('');
    setNombreSucursal('');
    setNombreContacto('');
    setVendedor('');
    setDiasCredito(0);
    setEmail('');
    setAutorizaEmail(false);
    setEsCliente(false);
    setEsProveedor(false);
    setEsEmpleado(false);
    setEsSocio(false);
    setEsVendedor(false);
    setOtros(false);
  };

  const handleOpenCreateModal = () => {
    setEditingParty(null);
    isSubmittedRef.current = false;
    initialSnapshotRef.current = null;
    setDraftRestored(false);
    setLastSavedDraft(null);
    resetCreateFormFields();

    // Modo Opt-In: detectar borrador reciente sin rellenar automáticamente
    const draft = getFormDraft<any>('third_party_create');
    const d = draft?.data;
    const hasDraftData = Boolean(
      d &&
        (d.identificacion ||
          d.razonSocial ||
          d.primerNombre ||
          d.primerApellido ||
          d.direccion ||
          d.telefono ||
          d.correoFe ||
          d.email)
    );
    if (draft && hasDraftData) {
      setPendingDraft(draft);
    } else {
      if (draft) clearFormDraft('third_party_create');
      setPendingDraft(null);
    }
    setFeedbackMsg(null);
    setShowModal(true);
  };

  const handleRestoreDraft = () => {
    const d = pendingDraft?.data;
    if (!d) return;
    setTipoPersona(d.tipoPersona || ('' as any));
    setTipoId(d.tipoId || ('' as any));
    setIdentificacion(d.identificacion || '');
    setDv(d.dv || '');
    setRazonSocial(d.razonSocial || '');
    setPrimerApellido(d.primerApellido || '');
    setSegundoApellido(d.segundoApellido || '');
    setPrimerNombre(d.primerNombre || '');
    setSegundoNombre(d.segundoNombre || '');
    setFechaRegistro(d.fechaRegistro || '');
    setDireccion(d.direccion || '');
    setTelefono(d.telefono || '');
    setPais(d.pais || '');
    setCiudad(d.ciudad || '');
    setCorreoFe(d.correoFe || '');
    setNombreSucursal(d.nombreSucursal || '');
    setNombreContacto(d.nombreContacto || '');
    setVendedor(d.vendedor || '');
    setDiasCredito(d.diasCredito ?? 0);
    setEmail(d.email || '');
    setAutorizaEmail(d.autorizaEmail ?? false);
    setEsCliente(d.esCliente ?? false);
    setEsProveedor(d.esProveedor ?? false);
    setEsEmpleado(d.esEmpleado ?? false);
    setEsVendedor(d.esVendedor ?? false);
    setLastSavedDraft(DraftStorage.formatSavedTime(pendingDraft.savedAt));
    setPendingDraft(null);
    setDraftRestored(true);
    initialSnapshotRef.current = null;
  };

  const handleDiscardDraft = () => {
    clearFormDraft('third_party_create');
    setPendingDraft(null);
    setLastSavedDraft(null);
    if (draftRestored) {
      setDraftRestored(false);
      resetCreateFormFields();
      initialSnapshotRef.current = null;
    }
  };

  const handleOpenEditModal = (p: ThirdParty) => {
    setEditingParty(p);
    setTipoPersona(p.tipo_persona);
    setTipoId(p.tipo_id);
    setIdentificacion(p.identificacion);
    setDv(p.dv || '');
    setRazonSocial(p.razon_social);
    setPrimerApellido(p.primer_apellido || '');
    setSegundoApellido(p.segundo_apellido || '');
    setPrimerNombre(p.primer_nombre || '');
    setSegundoNombre(p.segundo_nombre || '');
    setFechaRegistro(p.fecha_registro || '');
    setDireccion(p.direccion || '');
    setTelefono(p.telefono || '');
    setPais(p.pais || 'Colombia');
    setCiudad(p.ciudad || 'Bogotá D.C.');
    setCorreoFe(p.correo_fe || '');
    setNombreSucursal(p.nombre_sucursal || 'PRINCIPAL');
    setNombreContacto(p.contact_name || p.nombre_contacto || '');
    setVendedor(p.vendedor || '');
    setDiasCredito(p.dias_credito || 0);
    setEmail(p.email || '');
    setAutorizaEmail(p.autoriza_email);
    setEsCliente(p.es_cliente);
    setEsProveedor(p.es_proveedor);
    setEsEmpleado(p.es_empleado);
    setEsSocio(p.es_socio);
    setEsVendedor(p.es_vendedor);
    setOtros(p.otros);
    setFeedbackMsg(null);
    setShowModal(true);
  };

  const handleSaveThirdParty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identificacion.trim()) {
      setFeedbackMsg({ type: 'error', text: STRINGS.thirdParties.alertIdRequired });
      return;
    }

    const calculatedRazonSocial =
      tipoPersona === 'natural'
        ? `${primerApellido} ${segundoApellido} ${primerNombre} ${segundoNombre}`.trim().toUpperCase()
        : razonSocial.trim().toUpperCase();

    if (!calculatedRazonSocial) {
      setFeedbackMsg({ type: 'error', text: STRINGS.thirdParties.alertNameRequired });
      return;
    }

    setSaving(true);
    setFeedbackMsg(null);

    const payload: Omit<ThirdParty, 'id'> = {
      tipo_persona: tipoPersona || 'juridica',
      tipo_id: tipoId || 'NIT',
      identificacion: identificacion.trim(),
      dv: dv.trim() || '',
      razon_social: calculatedRazonSocial,
      primer_apellido: primerApellido.trim() || null,
      segundo_apellido: segundoApellido.trim() || null,
      primer_nombre: primerNombre.trim() || null,
      segundo_nombre: segundoNombre.trim() || null,
      fecha_registro: fechaRegistro || new Date().toISOString().split('T')[0],
      direccion: direccion.trim() || '',
      telefono: telefono.trim() || '',
      pais: pais.trim() || '',
      ciudad: ciudad.trim() || '',
      correo_fe: correoFe.trim() || '',
      nombre_sucursal: nombreSucursal.trim() || '',
      contact_name: nombreContacto.trim() || null,
      nombre_contacto: nombreContacto.trim() || null,
      vendedor: vendedor.trim() || null,
      dias_credito: Number(diasCredito) || 0,
      email: email.trim() || '',
      autoriza_email: autorizaEmail,
      es_cliente: esCliente,
      es_proveedor: esProveedor,
      es_empleado: esEmpleado,
      es_socio: esSocio,
      es_vendedor: esVendedor,
      otros,
      status: 'active',
    };

    try {
      await ThirdPartyService.saveThirdParty({
        ...payload,
        id: editingParty?.id,
      });

      isSubmittedRef.current = true;
      setShowModal(false);
      setPendingDraft(null);
      setDraftRestored(false);
      setLastSavedDraft(null);
      clearFormDraft('third_party_create');
      await loadParties();
    } catch (err: any) {
      isSubmittedRef.current = false;
      setFeedbackMsg({ type: 'error', text: err.message || STRINGS.common.errorSaving });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteParty = async (party: ThirdParty) => {
    if (!confirm(`${STRINGS.thirdParties.confirmDelete} (${party.razon_social})`)) return;
    await ThirdPartyService.deleteThirdParty(party.id);
    await loadParties();
  };

  const filteredParties = parties.filter((p) => {
    if (activeTabFilter === 'clientes' && !p.es_cliente) return false;
    if (activeTabFilter === 'proveedores' && !p.es_proveedor) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.razon_social.toLowerCase().includes(q) ||
      p.identificacion.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      p.ciudad.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="erp-page-title">{STRINGS.navigation.thirdParties}</h1>
          <p className="erp-page-subtitle">
            {STRINGS.thirdParties.subtitle}
          </p>
        </div>

        <button onClick={handleOpenCreateModal} className="erp-btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          <span>{STRINGS.thirdParties.newThirdParty}</span>
        </button>
      </div>

      {/* FILTROS Y BÚSQUEDA */}
      <ListFilterBar
        tabs={[
          { value: 'all', label: STRINGS.common.all },
          { value: 'clientes', label: STRINGS.common.client },
          { value: 'proveedores', label: STRINGS.common.provider },
        ]}
        activeTab={activeTabFilter}
        onTabChange={setActiveTabFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={STRINGS.thirdParties.searchPlaceholder}
      />

      {/* MOBILE CARDS VIEW (< md) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="erp-card py-12 text-center" style={{ color: 'var(--text-muted)' }}>
            {STRINGS.thirdParties.loadingParties}
          </div>
        ) : filteredParties.length === 0 ? (
          <div className="erp-card py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            {STRINGS.thirdParties.emptyState}
          </div>
        ) : (
          filteredParties.map((party) => (
            <div
              key={party.id}
              className="erp-card erp-card-interactive p-4 space-y-3"
              onClick={() => handleOpenEditModal(party)}
            >
              {/* Header: Name, Tipo and Edit */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Building2 className="w-4 h-4 shrink-0" style={{ color: 'var(--brand-orange)' }} />
                  <span className="font-bold text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                    {party.razon_social}
                  </span>
                </div>
                <div onClick={(e) => e.stopPropagation()}>
                  <ListActionGroup
                    onEdit={() => handleOpenEditModal(party)}
                    editTitle={STRINGS.thirdParties.editTooltip}
                    onDelete={() => handleDeleteParty(party)}
                    deleteTitle={STRINGS.thirdParties.deleteTooltip}
                  />
                </div>
              </div>

              {/* Subheader: NIT + Pills */}
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="font-mono font-bold" style={{ color: 'var(--brand-orange-text)' }}>
                  {formatNit(party.identificacion, party.dv)}
                  <span className="ml-1 text-[10px] font-sans" style={{ color: 'var(--text-muted)' }}>({party.tipo_id})</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {party.es_cliente && (
                    <span className="erp-badge-orange text-[9px] px-2 py-0.5">{STRINGS.common.client}</span>
                  )}
                  {party.es_proveedor && (
                    <span className="erp-badge-blue text-[9px] px-2 py-0.5">{STRINGS.common.provider}</span>
                  )}
                </div>
              </div>

              {/* Location & Contact */}
              <div className="grid grid-cols-2 gap-2 text-xs pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <div>
                  <span className="erp-label text-[9px] mb-0.5">{STRINGS.thirdParties.fieldLocation}</span>
                  <div className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                    {party.ciudad || '--'}, {party.pais || '--'}
                  </div>
                </div>
                <div>
                  <span className="erp-label text-[9px] mb-0.5">{STRINGS.common.phone}</span>
                  <div className="text-[11px] truncate flex items-center gap-1 font-mono" style={{ color: 'var(--text-secondary)' }}>
                    <Phone className="w-3 h-3 text-muted" />
                    {party.telefono || '--'}
                  </div>
                </div>
              </div>

              {/* Email & Terms */}
              <div className="grid grid-cols-2 gap-2 text-xs pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <div>
                  <span className="erp-label text-[9px] mb-0.5">{STRINGS.thirdParties.fieldBillingEmail}</span>
                  <div className="text-[11px] truncate font-mono" style={{ color: 'var(--text-muted)' }} title={party.correo_fe || party.email}>
                    {party.correo_fe || party.email || '--'}
                  </div>
                </div>
                <div>
                  <span className="erp-label text-[9px] mb-0.5">{STRINGS.thirdParties.fieldPaymentTerm}</span>
                  <div>
                    {party.dias_credito > 0 ? (
                      <span className="erp-badge-emerald text-[9px]">{party.dias_credito} {STRINGS.shipmentDetail.freeDaysBadgeDays}</span>
                    ) : (
                      <span className="erp-badge-slate text-[9px]">{STRINGS.thirdParties.termCash}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* TABLA DE TERCEROS (Desktop >= md) */}
      <div className="hidden md:block erp-table-container">
        <table className="erp-table">
          <thead>
            <tr>
              <th className="erp-th">{STRINGS.common.nit}</th>
              <th className="erp-th">{STRINGS.common.clientName}</th>
              <th className="erp-th">{STRINGS.thirdParties.colContact}</th>
              <th className="erp-th">{STRINGS.thirdParties.fieldBillingEmail}</th>
              <th className="erp-th">{STRINGS.quotationCreate.seller}</th>
              <th className="erp-th">{STRINGS.thirdParties.termCredit}</th>
              <th className="erp-th">{STRINGS.thirdParties.colType}</th>
              <th className="erp-th text-right">{STRINGS.common.actions}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                  {STRINGS.common.loading}
                </td>
              </tr>
            ) : filteredParties.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {STRINGS.thirdParties.emptyState}
                </td>
              </tr>
            ) : (
              filteredParties.map((party) => (
                <tr
                  key={party.id}
                  className="erp-tr group cursor-pointer"
                  onClick={() => handleOpenEditModal(party)}
                >
                  <td className="erp-td font-mono font-bold whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                    {formatNit(party.identificacion, party.dv)}
                    <span className="ml-1 text-[10px] font-sans" style={{ color: 'var(--text-muted)' }}>({party.tipo_id})</span>
                  </td>
                  <td className="erp-td font-semibold" style={{ color: 'var(--text-primary)' }}>
                    <div className="flex items-center gap-1.5 max-w-[240px]">
                      <Building2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--brand-orange)' }} />
                      <MarqueeText
                        text={party.razon_social}
                        containerClassName="max-w-[210px]"
                        className="font-semibold"
                      />
                    </div>
                  </td>
                  <td className="erp-td whitespace-nowrap">
                    <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{party.ciudad}, {party.pais}</div>
                    <div className="text-[10px] flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                      <Phone className="w-3 h-3" /> {party.telefono || '--'}
                    </div>
                  </td>
                  <td className="erp-td font-mono text-[11px] whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    {party.correo_fe || party.email || '--'}
                  </td>
                  <td className="erp-td text-[11px] whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    {party.vendedor || '--'}
                  </td>
                  <td className="erp-td whitespace-nowrap">
                    {party.dias_credito > 0 ? (
                      <span className="erp-badge-emerald whitespace-nowrap">{party.dias_credito} {party.dias_credito === 1 ? STRINGS.thirdParties.daySingle : STRINGS.shipmentDetail.freeDaysBadgeDays}</span>
                    ) : (
                      <span className="erp-badge-slate whitespace-nowrap">{STRINGS.thirdParties.termCash}</span>
                    )}
                  </td>
                  <td className="erp-td whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center gap-1.5">
                      {party.es_cliente && (
                        <PreviewPill
                          label={STRINGS.common.client}
                          icon={UserCheck}
                          variant="orange"
                          title={`${STRINGS.thirdParties.commercialSheetPrefix} — ${party.razon_social}`}
                          subtitle={`NIT: ${formatNit(party.identificacion, party.dv)}`}
                          modalTitle={`${STRINGS.thirdParties.clientProfilePrefix} — ${party.razon_social}`}
                          emptyMessage={STRINGS.thirdParties.noExtraParams}
                          items={[
                            {
                              id: 'vendedor',
                              title: party.vendedor || STRINGS.thirdParties.noAdvisorAssigned,
                              subtitle: STRINGS.common.commercialAdvisor,
                              badge: { text: STRINGS.instructions.colCommercial, variant: 'orange' },
                              icon: Briefcase,
                            },
                            {
                              id: 'credito',
                              title: party.dias_credito > 0 ? `${party.dias_credito} ${STRINGS.shipmentDetail.freeDaysBadgeDays}` : STRINGS.thirdParties.termCash,
                              subtitle: STRINGS.instructionCreate.paymentCondition,
                              badge: { text: party.dias_credito > 0 ? STRINGS.thirdParties.termCredit : STRINGS.thirdParties.termCash, variant: 'emerald' },
                            },
                            {
                              id: 'correo',
                              title: party.correo_fe || party.email || STRINGS.thirdParties.noEmailRegistered,
                              subtitle: STRINGS.thirdParties.billingAndNotificationsSub,
                              badge: { text: STRINGS.common.email, variant: 'blue' },
                            },
                            {
                              id: 'contacto',
                              title: party.contact_name || party.nombre_contacto || party.telefono || STRINGS.thirdParties.noDirectContact,
                              subtitle: (party.contact_name || party.nombre_contacto) ? `${STRINGS.common.phone}: ${party.telefono || '--'}` : `${party.ciudad || ''}, ${party.pais || ''}`,
                              badge: { text: STRINGS.thirdParties.colContact, variant: 'slate' },
                              icon: Phone,
                            },
                          ]}
                        />
                      )}
                      {party.es_proveedor && (
                        <PreviewPill
                          label={STRINGS.common.provider}
                          icon={Building2}
                          variant="blue"
                          title={`${STRINGS.thirdParties.providerSheetPrefix} — ${party.razon_social}`}
                          subtitle={`NIT: ${formatNit(party.identificacion, party.dv)}`}
                          modalTitle={`${STRINGS.thirdParties.providerProfilePrefix} — ${party.razon_social}`}
                          emptyMessage={STRINGS.thirdParties.noExtraParams}
                          items={[
                            {
                              id: 'correo',
                              title: party.correo_fe || party.email || STRINGS.thirdParties.noEmailRegistered,
                              subtitle: STRINGS.thirdParties.billingAndNotificationsSub,
                              badge: { text: STRINGS.common.email, variant: 'blue' },
                            },
                            {
                              id: 'credito',
                              title: party.dias_credito > 0 ? `${party.dias_credito} ${STRINGS.shipmentDetail.freeDaysBadgeDays}` : STRINGS.thirdParties.termCash,
                              subtitle: STRINGS.thirdParties.fieldPaymentTerm,
                              badge: { text: party.dias_credito > 0 ? STRINGS.thirdParties.termCredit : STRINGS.thirdParties.termCash, variant: 'emerald' },
                            },
                            {
                              id: 'contacto',
                              title: party.contact_name || party.nombre_contacto || party.telefono || STRINGS.thirdParties.noDirectContact,
                              subtitle: (party.contact_name || party.nombre_contacto) ? `${STRINGS.common.phone}: ${party.telefono || '--'}` : `${party.ciudad || ''}, ${party.pais || ''}`,
                              badge: { text: STRINGS.thirdParties.colContact, variant: 'slate' },
                              icon: Phone,
                            },
                          ]}
                        />
                      )}
                    </div>
                  </td>
                  <td className="erp-td text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <ListActionGroup
                      onEdit={() => handleOpenEditModal(party)}
                      editTitle={STRINGS.thirdParties.editTooltip}
                      onDelete={() => handleDeleteParty(party)}
                      deleteTitle={STRINGS.thirdParties.deleteTooltip}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL CREAR / EDITAR TERCERO */}
      {showModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="erp-modal-overlay" onClick={() => setShowModal(false)}>
            <div className="erp-modal w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
            {/* 1. HEADER PINNED */}
            <div className="erp-modal-header">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
                  style={{ backgroundColor: 'var(--brand-orange-dim)', color: 'var(--brand-orange)' }}
                >
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="erp-page-title text-base font-bold">
                    {editingParty ? STRINGS.thirdParties.editModalTitle : STRINGS.thirdParties.newThirdParty}
                  </h2>
                  <p className="erp-page-subtitle">
                    {STRINGS.thirdParties.modalSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="erp-icon-btn p-2"
                aria-label={STRINGS.common.closeModalAria}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* FORM WRAPPER WITH PINNED FOOTER & SCROLLABLE BODY */}
            <form onSubmit={handleSaveThirdParty} className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {/* 2. BODY SCROLLABLE */}
              <div className="erp-modal-body space-y-4">
                {!editingParty && (
                  <DraftNoticeBanner
                    lastSavedAt={lastSavedDraft}
                    pendingDraftSavedAt={pendingDraft ? DraftStorage.formatSavedTime(pendingDraft.savedAt) : null}
                    onRestore={handleRestoreDraft}
                    draftNotice={draftRestored ? STRINGS.common.draftRestored : null}
                    onDiscard={handleDiscardDraft}
                  />
                )}
                {feedbackMsg && (
                  <div
                    className={`p-3 rounded-xl text-xs font-semibold ${
                      feedbackMsg.type === 'error'
                        ? 'erp-badge-danger w-full justify-start'
                        : 'erp-badge-emerald w-full justify-start'
                    }`}
                  >
                    {feedbackMsg.text}
                  </div>
                )}

                {/* SECCIÓN 1: IDENTIFICACIÓN Y TIPO DE PERSONA */}
                <div className="erp-card-subtle p-3.5 sm:p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--brand-orange-text)' }}>
                      <UserCheck className="w-4 h-4" /> {STRINGS.thirdParties.section1Title}
                    </span>

                    {/* Segmented Switch for Persona */}
                    <div className="flex items-center gap-1 p-0.5 rounded-lg border" style={{ backgroundColor: 'var(--surface-raised)', borderColor: 'var(--border-default)' }}>
                      <button
                        type="button"
                        onClick={() => setTipoPersona('juridica')}
                        className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                          tipoPersona === 'juridica'
                            ? 'bg-[#F35815] text-white shadow-sm'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {STRINGS.thirdParties.personLegal}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTipoPersona('natural')}
                        className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                          tipoPersona === 'natural'
                            ? 'bg-[#F35815] text-white shadow-sm'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {STRINGS.thirdParties.personNatural}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-3">
                      <label className="erp-label">{STRINGS.thirdParties.idTypeLabel}</label>
                      <select
                        value={tipoId}
                        onChange={(e) => setTipoId(e.target.value as TipoId)}
                        className="erp-select py-1.5 text-xs"
                      >
                        <option value=""></option>
                        <option value="NIT">{STRINGS.thirdParties.idTypeNIT}</option>
                        <option value="CC">{STRINGS.thirdParties.idTypeCC}</option>
                        <option value="CE">{STRINGS.thirdParties.idTypeCE}</option>
                        <option value="PA">{STRINGS.thirdParties.idTypePassport}</option>
                        <option value="TI">{STRINGS.thirdParties.idTypeTI}</option>
                      </select>
                    </div>

                    <div className="sm:col-span-5 grid grid-cols-4 gap-2">
                      <div className="col-span-3">
                        <label className="erp-label">{STRINGS.common.nit} *</label>
                        <input
                          type="text"
                          placeholder={STRINGS.thirdParties.placeholderNitExample}
                          value={identificacion}
                          onChange={(e) => handleIdentificacionChange(e.target.value)}
                          required
                          className="erp-input py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div className="col-span-1">
                        <label className="erp-label" title={STRINGS.thirdParties.dvTooltip}>{STRINGS.thirdParties.dvLabel}</label>
                        <input
                          type="text"
                          maxLength={1}
                          value={dv}
                          onChange={(e) => setDv(e.target.value)}
                          className="erp-input py-1.5 text-xs text-center font-mono font-bold"
                        />
                      </div>
                    </div>

                    {tipoPersona === 'natural' ? (
                      <div className="sm:col-span-4">
                        <label className="erp-label">{STRINGS.thirdParties.registrationDateLabel}</label>
                        <input
                          type="date"
                          value={fechaRegistro}
                          onChange={(e) => setFechaRegistro(e.target.value)}
                          className="erp-input py-1.5 text-xs"
                        />
                      </div>
                    ) : (
                      <div className="sm:col-span-4">
                        <label className="erp-label">{STRINGS.common.clientName} *</label>
                        <input
                          type="text"
                          placeholder={STRINGS.thirdParties.placeholderRazonSocialExample}
                          value={razonSocial}
                          onChange={(e) => setRazonSocial(e.target.value)}
                          required
                          className="erp-input py-1.5 text-xs uppercase"
                        />
                      </div>
                    )}
                  </div>

                  {tipoPersona === 'natural' && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                      <div>
                        <label className="erp-label">{STRINGS.thirdParties.firstLastNameLabel}</label>
                        <input
                          type="text"
                          value={primerApellido}
                          onChange={(e) => setPrimerApellido(e.target.value)}
                          required
                          className="erp-input py-1.5 text-xs uppercase"
                        />
                      </div>
                      <div>
                        <label className="erp-label">{STRINGS.thirdParties.secondLastNameLabel}</label>
                        <input
                          type="text"
                          value={segundoApellido}
                          onChange={(e) => setSegundoApellido(e.target.value)}
                          className="erp-input py-1.5 text-xs uppercase"
                        />
                      </div>
                      <div>
                        <label className="erp-label">{STRINGS.thirdParties.firstNameLabel}</label>
                        <input
                          type="text"
                          value={primerNombre}
                          onChange={(e) => setPrimerNombre(e.target.value)}
                          required
                          className="erp-input py-1.5 text-xs uppercase"
                        />
                      </div>
                      <div>
                        <label className="erp-label">{STRINGS.thirdParties.secondNameLabel}</label>
                        <input
                          type="text"
                          value={segundoNombre}
                          onChange={(e) => setSegundoNombre(e.target.value)}
                          className="erp-input py-1.5 text-xs uppercase"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* SECCIÓN 2: UBICACIÓN Y CONTACTO */}
                <div className="erp-card-subtle p-3.5 sm:p-4 space-y-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 pb-2" style={{ color: 'var(--brand-orange-text)', borderBottom: '1px solid var(--border-subtle)' }}>
                    <MapPin className="w-4 h-4" /> {STRINGS.thirdParties.section2Title}
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-6">
                      <label className="erp-label">{STRINGS.common.address}</label>
                      <input
                        type="text"
                        placeholder={STRINGS.thirdParties.placeholderAddressExample}
                        value={direccion}
                        onChange={(e) => setDireccion(e.target.value)}
                        className="erp-input py-1.5 text-xs uppercase"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="erp-label">{STRINGS.thirdParties.fieldCity}</label>
                      <input
                        type="text"
                        placeholder={STRINGS.thirdParties.placeholderCityExample}
                        value={ciudad}
                        onChange={(e) => setCiudad(e.target.value)}
                        className="erp-input py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="erp-label">{STRINGS.thirdParties.fieldCountry}</label>
                      <input
                        type="text"
                        placeholder={STRINGS.thirdParties.placeholderCountryExample}
                        value={pais}
                        onChange={(e) => setPais(e.target.value)}
                        className="erp-input py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-6">
                      <label className="erp-label">{STRINGS.common.contactPerson}</label>
                      <input
                        type="text"
                        placeholder={STRINGS.thirdParties.placeholderContactExample}
                        value={nombreContacto}
                        onChange={(e) => setNombreContacto(e.target.value)}
                        className="erp-input py-1.5 text-xs uppercase"
                      />
                    </div>
                    <div className="sm:col-span-6">
                      <label className="erp-label">{STRINGS.thirdParties.electronicBillingEmailLabel}</label>
                      <input
                        type="email"
                        placeholder={STRINGS.thirdParties.placeholderEmailExample}
                        value={correoFe}
                        onChange={(e) => setCorreoFe(e.target.value)}
                        className="erp-input py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-6">
                      <label className="erp-label">{STRINGS.common.phone}</label>
                      <input
                        type="text"
                        placeholder="573192156833"
                        value={telefono}
                        onChange={(e) => setTelefono(e.target.value)}
                        className="erp-input py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div className="sm:col-span-6">
                      <label className="erp-label">{STRINGS.thirdParties.fieldBranch}</label>
                      <input
                        type="text"
                        placeholder={STRINGS.thirdParties.placeholderBranchExample}
                        value={nombreSucursal}
                        onChange={(e) => setNombreSucursal(e.target.value)}
                        className="erp-input py-1.5 text-xs uppercase"
                      />
                    </div>
                  </div>
                </div>

                {/* SECCIÓN 3: DATOS COMERCIALES */}
                <div className="erp-card-subtle p-3.5 sm:p-4 space-y-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 pb-2" style={{ color: 'var(--brand-orange-text)', borderBottom: '1px solid var(--border-subtle)' }}>
                    <Briefcase className="w-4 h-4" /> {STRINGS.thirdParties.section3Title}
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-5">
                      <label className="erp-label">{STRINGS.common.commercialAdvisor}</label>
                      <input
                        type="text"
                        placeholder={STRINGS.thirdParties.placeholderSellerExample}
                        value={vendedor}
                        onChange={(e) => setVendedor(e.target.value)}
                        className="erp-input py-1.5 text-xs uppercase"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="erp-label">{STRINGS.thirdParties.creditDaysLabel}</label>
                      <input
                        type="number"
                        min={0}
                        value={diasCredito || ''}
                        onChange={(e) => setDiasCredito(parseInt(e.target.value, 10) || 0)}
                        className="erp-input py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="erp-label">{STRINGS.common.notificationEmail}</label>
                      <input
                        type="email"
                        placeholder={STRINGS.blCreate.fieldConsigneeEmailPlaceholder}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="erp-input py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="pt-0.5">
                    <label className="flex items-center gap-2 text-xs cursor-pointer select-none" style={{ color: 'var(--text-secondary)' }}>
                      <input
                        type="checkbox"
                        checked={autorizaEmail}
                        onChange={(e) => setAutorizaEmail(e.target.checked)}
                        className="rounded accent-[#F35815]"
                      />
                      <span>{STRINGS.thirdParties.authEmailNotificationsCheckbox}</span>
                    </label>
                  </div>
                </div>

                {/* SECCIÓN 4: CLASIFICACIÓN DE TERCERO (INTERACTIVE CHIPS) */}
                <div className="erp-card-subtle p-3.5 sm:p-4 space-y-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 pb-2" style={{ color: 'var(--brand-orange-text)', borderBottom: '1px solid var(--border-subtle)' }}>
                    <Users className="w-4 h-4" /> {STRINGS.thirdParties.section4Title}
                  </span>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: STRINGS.common.client, checked: esCliente, setter: setEsCliente },
                      { label: STRINGS.common.provider, checked: esProveedor, setter: setEsProveedor },
                      { label: STRINGS.thirdParties.roleEmployee, checked: esEmpleado, setter: setEsEmpleado },
                      { label: STRINGS.quotationCreate.seller, checked: esVendedor, setter: setEsVendedor },
                    ].map((item) => (
                      <label
                        key={item.label}
                        className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer border transition-all select-none ${
                          item.checked
                            ? 'border-[#F35815] bg-[#F35815]/10 text-[var(--brand-orange-text)] font-bold'
                            : 'border-[var(--border-default)] bg-[var(--surface-input)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={(e) => item.setter(e.target.checked)}
                          className="rounded accent-[#F35815]"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3. FOOTER PINNED */}
              <div className="erp-modal-footer flex-col sm:flex-row gap-2 sm:gap-3">
                <span className="text-[11px] mr-auto hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
                  {STRINGS.thirdParties.requiredFieldsHint}
                </span>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="erp-btn-secondary flex-1 sm:flex-initial"
                  >
                    {STRINGS.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="erp-btn-primary flex-1 sm:flex-initial"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? STRINGS.common.saving : STRINGS.thirdParties.saveBtn}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
