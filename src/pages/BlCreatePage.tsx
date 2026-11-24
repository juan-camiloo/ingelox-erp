import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Anchor,
  ArrowLeft,
  ArrowRight,
  Save,
  Printer,
  Eye,
  Download,
  Plus,
  Trash2,
  Copy,
  RotateCcw,
  Container,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import type {
  HouseBillOfLading,
  BlContainer,
  FreightPayment,
  BlReleaseType,
  BlStatus,
} from '../types/bl';
import type { ThirdParty } from '../types/commercial';
import type { Shipment } from '../types/shipment';
import { BlService, downloadBlHtmlFile } from '../services/blService';
import { ThirdPartyService } from '../services/commercialService';
import { supabase } from '../lib/supabase';
import { DraftStorage } from '../lib/draftStorage';
import { usePdfGenerator } from '../hooks/usePdfGenerator';
import { buildBlHtml } from '../templates/blPdfTemplate';
import { STRINGS } from '../constants/strings';
import DraftNoticeBanner from '../components/common/DraftNoticeBanner';
import FormStepper from '../components/common/FormStepper';
import TrafficPrefillCard from '../components/common/TrafficPrefillCard';

const FREIGHT_PAYMENT_OPTIONS: FreightPayment[] = ['PREPAID', 'COLLECT'];
const RELEASE_TYPE_OPTIONS: BlReleaseType[] = [
  'TELEX RELEASE',
  'ORIGINAL',
  'EXPRESS RELEASE',
  'SEA WAYBILL',
];
const STATUS_OPTIONS: BlStatus[] = ['borrador', 'emitido', 'anulado'];
const CONTAINER_TYPE_PRESETS = [
  '1 X 20 ST',
  '1 X 40 ST',
  '1 X 40 HC',
  '1 X 20 REEFER',
  '1 X 40 REEFER',
  '1 X 20 OT',
  '1 X 40 OT',
  '1 X 40 FR',
  'LCL / CONSOLIDADO',
];
const PACKAGE_TYPE_PRESETS = [
  'CAJAS DE MADERA',
  'CAJAS DE CARTÓN',
  'PALLETS',
  'TAMBORES / DRUMS',
  'BULTOS',
  'BIG BAGS',
  'BIDONES',
  'ATADOS / BUNDLES',
];

export default function BlCreatePage() {
  const navigate = useNavigate();
  const { id: paramId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const queryId = searchParams.get('id');
  const targetId = paramId || queryId;
  const isEditMode = Boolean(targetId);
  const shipmentId = searchParams.get('shipmentId');

  const { printHtml } = usePdfGenerator();

  // Loading & Feedback
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [lastSavedDraft, setLastSavedDraft] = useState<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // Third Parties & Tráfico marítimo disponible
  const [thirdParties, setThirdParties] = useState<ThirdParty[]>([]);
  const [availableShipments, setAvailableShipments] = useState<Shipment[]>([]);

  // STEPPER: 4 Pasos Intuitivos (Equivalente al de AWB)
  const totalSteps = 4;
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [visitedSteps, setVisitedSteps] = useState<Set<number>>(() =>
    isEditMode ? new Set([1, 2, 3, 4]) : new Set([1])
  );

  useEffect(() => {
    setVisitedSteps((prev) => {
      if (prev.has(currentStep)) return prev;
      const next = new Set(prev);
      next.add(currentStep);
      return next;
    });
  }, [currentStep]);

  const stepTitles = [
    { num: 1, title: STRINGS.common.stepPartiesTitle, desc: STRINGS.blCreate.step1Desc },
    { num: 2, title: STRINGS.blCreate.step2Title, desc: STRINGS.blCreate.step2Desc },
    { num: 3, title: STRINGS.blCreate.step3Title, desc: STRINGS.blCreate.step3Desc },
    { num: 4, title: STRINGS.blCreate.step4Title, desc: STRINGS.blCreate.step4Desc },
  ];

  // 1. Identificación y Control
  const [blId, setBlId] = useState(() => targetId || `bl-${Date.now()}`);
  const [blNumber, setBlNumber] = useState('');
  const [operationType, setOperationType] = useState<'EXPORTACION' | 'IMPORTACION'>('EXPORTACION');
  const [doNumber, setDoNumber] = useState('');
  const [bookingNumber, setBookingNumber] = useState('');
  const [dateOfIssue, setDateOfIssue] = useState('');
  const [status, setStatus] = useState<BlStatus>('borrador');
  const [headerNotice, setHeaderNotice] = useState(
    "STRIPPING HANDLING AND DOCUMENTATION FEES ARE FOR SHIPPER'S ACCOUNT. ALL LOCAL CHARGES AT DESTINATION ARE FOR CONSIGNEE'S ACCOUNT."
  );

  // 2. Shipper (Exportador / Remitente)
  const [shipperName, setShipperName] = useState('');
  const [shipperNit, setShipperNit] = useState('');
  const [shipperAddress, setShipperAddress] = useState('');
  const [shipperZip, setShipperZip] = useState('');
  const [shipperCityCountry, setShipperCityCountry] = useState('');

  // 3. Consignee (Consignatario)
  const [consigneeName, setConsigneeName] = useState('');
  const [consigneeTaxId, setConsigneeTaxId] = useState('');
  const [consigneeAddress, setConsigneeAddress] = useState('');
  const [consigneeCityCountry, setConsigneeCityCountry] = useState('');
  const [consigneeEmail, setConsigneeEmail] = useState('');

  // 4. Notify Party
  const [notifyName, setNotifyName] = useState('');
  const [notifyTaxId, setNotifyTaxId] = useState('');
  const [notifyAddress, setNotifyAddress] = useState('');
  const [notifyCityCountry, setNotifyCityCountry] = useState('');
  const [notifyEmail, setNotifyEmail] = useState('');

  // 5. Forwarding Agent (Agente de Carga)
  const [agentName, setAgentName] = useState('INGELOX S.A.S.');
  const [agentNit, setAgentNit] = useState('900.526.917-1');
  const [agentAddress, setAgentAddress] = useState('CARRERA 61 No. 100 - 78, BOGOTA, COLOMBIA');
  const [agentPhone, setAgentPhone] = useState('(601) 4650855');

  // 6. Routing (Ruta y Motonave)
  const [placeOfReceipt, setPlaceOfReceipt] = useState('');
  const [portOfLoading, setPortOfLoading] = useState('');
  const [portOfDischarge, setPortOfDischarge] = useState('');
  const [placeOfDelivery, setPlaceOfDelivery] = useState('');
  const [oceanVessel, setOceanVessel] = useState('');
  const [voyageNumber, setVoyageNumber] = useState('');

  // 7. Contenedores y Carga
  const [containers, setContainers] = useState<BlContainer[]>([
    {
      id: `ctr-${Date.now()}`,
      container_number: '',
      seal_number: '',
      container_type: '1 X 20 ST',
      num_packages: 1,
      package_type: 'CAJAS DE MADERA',
    },
  ]);
  const [marksAndNumbers, setMarksAndNumbers] = useState('N/M');
  const [descriptionOfGoods, setDescriptionOfGoods] = useState('');
  const [hsCode, setHsCode] = useState('');
  const [grossWeightKg, setGrossWeightKg] = useState<number | ''>('');
  const [measurementCbm, setMeasurementCbm] = useState<number | ''>('');
  const [shippedOnBoardDate, setShippedOnBoardDate] = useState('');

  // 8. Flete y Condiciones
  const [freightPayment, setFreightPayment] = useState<FreightPayment>('PREPAID');
  const [releaseType, setReleaseType] = useState<BlReleaseType>('TELEX RELEASE');
  const [numOriginals, setNumOriginals] = useState<number>(0);
  const [freightAmount, setFreightAmount] = useState<number | ''>('');
  const [freightCurrency, setFreightCurrency] = useState('USD');

  // Objeto HouseBillOfLading actual para guardar y renderizar
  const currentBlObject: HouseBillOfLading = useMemo(() => {
    return {
      id: blId,
      bl_number: blNumber.trim(),
      do_number: doNumber.trim(),
      status,
      date_of_issue: dateOfIssue.trim(),
      booking_number: bookingNumber.trim(),
      shipper_name: shipperName.trim(),
      shipper_nit: shipperNit.trim(),
      shipper_address: shipperAddress.trim(),
      shipper_zip: shipperZip.trim(),
      shipper_city_country: shipperCityCountry.trim(),
      consignee_name: consigneeName.trim(),
      consignee_tax_id: consigneeTaxId.trim(),
      consignee_address: consigneeAddress.trim(),
      consignee_city_country: consigneeCityCountry.trim(),
      consignee_email: consigneeEmail.trim(),
      notify_name: notifyName.trim(),
      notify_tax_id: notifyTaxId.trim(),
      notify_address: notifyAddress.trim(),
      notify_city_country: notifyCityCountry.trim(),
      notify_email: notifyEmail.trim(),
      agent_name: agentName.trim(),
      agent_nit: agentNit.trim(),
      agent_address: agentAddress.trim(),
      agent_phone: agentPhone.trim(),
      place_of_receipt: placeOfReceipt.trim(),
      portOfLoading: portOfLoading.trim() || placeOfReceipt.trim(),
      port_of_loading: portOfLoading.trim() || placeOfReceipt.trim(),
      port_of_discharge: portOfDischarge.trim(),
      place_of_delivery: placeOfDelivery.trim() || portOfDischarge.trim(),
      ocean_vessel: oceanVessel.trim(),
      voyage_number: voyageNumber.trim(),
      freight_payment: freightPayment,
      release_type: releaseType,
      num_originals: Number(numOriginals) || 0,
      freight_amount: freightAmount === '' ? undefined : Number(freightAmount),
      freight_currency: freightCurrency.trim(),
      containers,
      marks_and_numbers: marksAndNumbers.trim(),
      description_of_goods: descriptionOfGoods.trim(),
      hs_code: hsCode.trim(),
      gross_weight_kg: Number(grossWeightKg) || 0,
      measurement_cbm: Number(measurementCbm) || 0,
      shipped_on_board_date: shippedOnBoardDate.trim(),
      header_notice: headerNotice.trim(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }, [
    blId,
    blNumber,
    doNumber,
    status,
    dateOfIssue,
    bookingNumber,
    shipperName,
    shipperNit,
    shipperAddress,
    shipperZip,
    shipperCityCountry,
    consigneeName,
    consigneeTaxId,
    consigneeAddress,
    consigneeCityCountry,
    consigneeEmail,
    notifyName,
    notifyTaxId,
    notifyAddress,
    notifyCityCountry,
    notifyEmail,
    agentName,
    agentNit,
    agentAddress,
    agentPhone,
    placeOfReceipt,
    portOfLoading,
    portOfDischarge,
    placeOfDelivery,
    oceanVessel,
    voyageNumber,
    freightPayment,
    releaseType,
    numOriginals,
    freightAmount,
    freightCurrency,
    containers,
    marksAndNumbers,
    descriptionOfGoods,
    hsCode,
    grossWeightKg,
    measurementCbm,
    shippedOnBoardDate,
    headerNotice,
  ]);

  // Load Initial Data
  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const [parties, shipsRes] = await Promise.all([
          ThirdPartyService.getThirdParties(),
          supabase
            .from('shipments')
            .select('id, do_number, carrier, flight_vessel, origin, destination, exporter, consignee, status, shipment_type, container_number, air_waybill, incoterm, cargo_type, etd, eta, atd, ata')
            .order('created_at', { ascending: false })
            .limit(30),
        ]);

        setThirdParties(parties);
        if (shipsRes.data) {
          setAvailableShipments(shipsRes.data as unknown as Shipment[]);
        }

        if (targetId) {
          const existing = await BlService.getBlById(targetId);
          if (existing) {
            setBlId(existing.id);
            setBlNumber(existing.bl_number);
            setOperationType(existing.bl_number.startsWith('M') ? 'IMPORTACION' : 'EXPORTACION');
            setDoNumber(existing.do_number || '');
            setBookingNumber(existing.booking_number || '');
            setDateOfIssue(existing.date_of_issue || '');
            setStatus(existing.status || 'borrador');
            setHeaderNotice(existing.header_notice || '');

            setShipperName(existing.shipper_name || '');
            setShipperNit(existing.shipper_nit || '');
            setShipperAddress(existing.shipper_address || '');
            setShipperZip(existing.shipper_zip || '');
            setShipperCityCountry(existing.shipper_city_country || '');

            setConsigneeName(existing.consignee_name || '');
            setConsigneeTaxId(existing.consignee_tax_id || '');
            setConsigneeAddress(existing.consignee_address || '');
            setConsigneeCityCountry(existing.consignee_city_country || '');
            setConsigneeEmail(existing.consignee_email || '');

            setNotifyName(existing.notify_name || '');
            setNotifyTaxId(existing.notify_tax_id || '');
            setNotifyAddress(existing.notify_address || '');
            setNotifyCityCountry(existing.notify_city_country || '');
            setNotifyEmail(existing.notify_email || '');

            setAgentName(existing.agent_name || 'INGELOX S.A.S.');
            setAgentNit(existing.agent_nit || '900.526.917-1');
            setAgentAddress(existing.agent_address || 'CARRERA 61 No. 100 - 78, BOGOTA, COLOMBIA');
            setAgentPhone(existing.agent_phone || '(601) 4650855');

            setPlaceOfReceipt(existing.place_of_receipt || '');
            setPortOfLoading(existing.port_of_loading || '');
            setPortOfDischarge(existing.port_of_discharge || '');
            setPlaceOfDelivery(existing.place_of_delivery || '');
            setOceanVessel(existing.ocean_vessel || '');
            setVoyageNumber(existing.voyage_number || '');

            if (existing.containers && existing.containers.length > 0) {
              setContainers(existing.containers);
            }
            setMarksAndNumbers(existing.marks_and_numbers || 'N/M');
            setDescriptionOfGoods(existing.description_of_goods || '');
            setHsCode(existing.hs_code || '');
            setGrossWeightKg(existing.gross_weight_kg ?? '');
            setMeasurementCbm(existing.measurement_cbm ?? '');
            setShippedOnBoardDate(existing.shipped_on_board_date || '');

            setFreightPayment(existing.freight_payment || 'PREPAID');
            setReleaseType(existing.release_type || 'TELEX RELEASE');
            setNumOriginals(existing.num_originals ?? 0);
            setFreightAmount(existing.freight_amount ?? '');
            setFreightCurrency(existing.freight_currency || 'USD');
            return;
          }
        }

        // Si viene con shipmentId en la URL, precargar
        if (shipmentId && shipsRes.data) {
          const match = shipsRes.data.find((s) => s.id === shipmentId);
          if (match) {
            handleApplyShipment(match as unknown as Shipment);
          }
        }

        // Modo nuevo BL: revisar si existe borrador guardado en localStorage
        const draftObj = DraftStorage.getDraft<Partial<HouseBillOfLading>>('bl_new');
        if (draftObj && draftObj.data && draftObj.data.bl_number) {
          const draft = draftObj.data;
          if (draft.bl_number) setBlNumber(draft.bl_number);
          if (draft.do_number) setDoNumber(draft.do_number);
          if (draft.booking_number) setBookingNumber(draft.booking_number);
          if (draft.date_of_issue) setDateOfIssue(draft.date_of_issue);
          if (draft.status) setStatus(draft.status);
          if (draft.header_notice) setHeaderNotice(draft.header_notice);
          if (draft.shipper_name) setShipperName(draft.shipper_name);
          if (draft.shipper_nit) setShipperNit(draft.shipper_nit);
          if (draft.shipper_address) setShipperAddress(draft.shipper_address);
          if (draft.shipper_zip) setShipperZip(draft.shipper_zip);
          if (draft.shipper_city_country) setShipperCityCountry(draft.shipper_city_country);
          if (draft.consignee_name) setConsigneeName(draft.consignee_name);
          if (draft.consignee_tax_id) setConsigneeTaxId(draft.consignee_tax_id);
          if (draft.consignee_address) setConsigneeAddress(draft.consignee_address);
          if (draft.consignee_city_country) setConsigneeCityCountry(draft.consignee_city_country);
          if (draft.consignee_email) setConsigneeEmail(draft.consignee_email);
          if (draft.notify_name) setNotifyName(draft.notify_name);
          if (draft.notify_tax_id) setNotifyTaxId(draft.notify_tax_id);
          if (draft.notify_address) setNotifyAddress(draft.notify_address);
          if (draft.notify_city_country) setNotifyCityCountry(draft.notify_city_country);
          if (draft.notify_email) setNotifyEmail(draft.notify_email);
          if (draft.place_of_receipt) setPlaceOfReceipt(draft.place_of_receipt);
          if (draft.port_of_loading) setPortOfLoading(draft.port_of_loading);
          if (draft.port_of_discharge) setPortOfDischarge(draft.port_of_discharge);
          if (draft.place_of_delivery) setPlaceOfDelivery(draft.place_of_delivery);
          if (draft.ocean_vessel) setOceanVessel(draft.ocean_vessel);
          if (draft.voyage_number) setVoyageNumber(draft.voyage_number);
          if (draft.containers && draft.containers.length > 0) setContainers(draft.containers);
          if (draft.marks_and_numbers) setMarksAndNumbers(draft.marks_and_numbers);
          if (draft.description_of_goods) setDescriptionOfGoods(draft.description_of_goods);
          if (draft.hs_code) setHsCode(draft.hs_code);
          if (draft.gross_weight_kg) setGrossWeightKg(draft.gross_weight_kg);
          if (draft.measurement_cbm) setMeasurementCbm(draft.measurement_cbm);
          if (draft.shipped_on_board_date) setShippedOnBoardDate(draft.shipped_on_board_date);
          if (draft.freight_payment) setFreightPayment(draft.freight_payment);
          if (draft.release_type) setReleaseType(draft.release_type);
          if (draft.num_originals !== undefined) setNumOriginals(draft.num_originals);
          if (draft.freight_amount) setFreightAmount(draft.freight_amount);
          if (draft.freight_currency) setFreightCurrency(draft.freight_currency);

          if (draftObj.savedAt) {
            const timeStr = new Date(draftObj.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            setLastSavedDraft(timeStr);
          }
          setDraftNotice(STRINGS.blCreate.draftRestoredNotice);
        } else {
          const nextNum = await BlService.generateNextBlNumber('EXPORTACION');
          setBlNumber(nextNum);
          const today = new Date();
          const months = [
            'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
            'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'
          ];
          const formattedDate = `${String(today.getDate()).padStart(2, '0')}-${months[today.getMonth()]}-${today.getFullYear()}`;
          setDateOfIssue(formattedDate);
          setShippedOnBoardDate(formattedDate.replace(/-/g, '.'));
        }
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [targetId, shipmentId]);

  // Auto-guardado de borrador cada 1.5s
  useEffect(() => {
    if (isEditMode) return;
    if (!blNumber && !shipperName && !consigneeName) return;

    const timer = setTimeout(() => {
      DraftStorage.saveDraft('bl_new', currentBlObject);
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLastSavedDraft(timeStr);
    }, 1500);

    return () => clearTimeout(timer);
  }, [isEditMode, currentBlObject, blNumber, shipperName, consigneeName]);

  // Protección ante recarga accidental de página
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (blNumber.trim()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [blNumber]);

  // Precargar datos desde Tráfico Marítimo
  const handleApplyShipment = async (ship: Shipment) => {
    if (ship.do_number) {
      setDoNumber(ship.do_number);
      const doUpper = ship.do_number.toUpperCase();
      const isImpo = doUpper.startsWith('M') || doUpper.startsWith('I') || doUpper.includes('IMPO');
      const detectedType: 'EXPORTACION' | 'IMPORTACION' = isImpo ? 'IMPORTACION' : 'EXPORTACION';
      setOperationType(detectedType);
      if (!isEditMode) {
        const nextNum = await BlService.generateNextBlNumber(detectedType);
        setBlNumber(nextNum);
      }
    }

    if (ship.origin) {
      setPortOfLoading(ship.origin);
      setPlaceOfReceipt(ship.origin);
    }
    if (ship.destination) {
      setPortOfDischarge(ship.destination);
      setPlaceOfDelivery(ship.destination);
    }

    if (ship.flight_vessel || ship.carrier) {
      setOceanVessel(ship.flight_vessel || ship.carrier || '');
    }

    const anyShip = ship as any;
    const shipRef = ship.air_waybill || anyShip.booking_number;
    if (shipRef) {
      setBookingNumber(shipRef);
    }

    if (ship.container_number) {
      setContainers([
        {
          id: `cnt-${Date.now()}`,
          container_number: ship.container_number,
          seal_number: '',
          container_type: '40HC',
          num_packages: anyShip.total_pieces ? Number(anyShip.total_pieces) : 1,
          package_type: ship.cargo_type || 'CONTAINER',
        },
      ]);
    }

    if (anyShip.total_weight) {
      setGrossWeightKg(Number(anyShip.total_weight) || 0);
    }
    if (anyShip.measurement_cbm) {
      setMeasurementCbm(Number(anyShip.measurement_cbm) || 0);
    }

    if (ship.cargo_type) {
      setDescriptionOfGoods(ship.cargo_type);
    }

    const boardDateVal = ship.atd || ship.etd;
    if (boardDateVal) {
      const d = new Date(boardDateVal);
      if (!isNaN(d.getTime())) {
        const months = [
          'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
          'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'
        ];
        const formattedDate = `${String(d.getDate()).padStart(2, '0')}.${months[d.getMonth()]}.${d.getFullYear()}`;
        setShippedOnBoardDate(formattedDate);
      }
    }

    if (ship.incoterm) {
      const inc = ship.incoterm.toUpperCase();
      if (['EXW', 'FCA', 'FAS', 'FOB'].some((term) => inc.includes(term))) {
        setFreightPayment('COLLECT');
      } else if (['CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP'].some((term) => inc.includes(term))) {
        setFreightPayment('PREPAID');
      }
    }

    if (ship.exporter) {
      setShipperName(ship.exporter);
      const tp = thirdParties.find(
        (p) =>
          p.razon_social.toLowerCase().trim() === ship.exporter?.toLowerCase().trim() ||
          ship.exporter?.toLowerCase().includes(p.razon_social.toLowerCase().trim())
      );
      if (tp) {
        if (tp.direccion) setShipperAddress(tp.direccion);
        if (tp.identificacion) setShipperNit(tp.identificacion + (tp.dv ? `-${tp.dv}` : ''));
        if (tp.ciudad && tp.pais) setShipperCityCountry(`${tp.ciudad}, ${tp.pais}`);
      }
    }

    if (ship.consignee) {
      setConsigneeName(ship.consignee);
      const tp = thirdParties.find(
        (p) =>
          p.razon_social.toLowerCase().trim() === ship.consignee?.toLowerCase().trim() ||
          ship.consignee?.toLowerCase().includes(p.razon_social.toLowerCase().trim())
      );
      if (tp) {
        if (tp.direccion) setConsigneeAddress(tp.direccion);
        if (tp.identificacion) setConsigneeTaxId(tp.identificacion + (tp.dv ? `-${tp.dv}` : ''));
        if (tp.ciudad && tp.pais) setConsigneeCityCountry(`${tp.ciudad}, ${tp.pais}`);
        if (tp.email || tp.correo_fe) setConsigneeEmail(tp.email || tp.correo_fe || '');
      }
    }

    setFeedback({
      type: 'success',
      message: `${STRINGS.common.autofillFromShipment}: DO ${ship.do_number}`,
    });
  };

  // Descartar borrador
  const handleDiscardDraft = () => {
    DraftStorage.clearDraft('bl_new');
    setDraftNotice(null);
    window.location.reload();
  };

  // Regenerar consecutivo según tipo de operación
  const handleOperationTypeChange = async (newType: 'EXPORTACION' | 'IMPORTACION') => {
    setOperationType(newType);
    if (!isEditMode) {
      const nextNum = await BlService.generateNextBlNumber(newType);
      setBlNumber(nextNum);
    }
  };

  const handleRegenerateConsecutive = async () => {
    const nextNum = await BlService.generateNextBlNumber(operationType);
    setBlNumber(nextNum);
  };

  // Copiar datos del Consignatario a Notify Party
  const handleCopyConsigneeToNotify = () => {
    setNotifyName(consigneeName);
    setNotifyTaxId(consigneeTaxId);
    setNotifyAddress(consigneeAddress);
    setNotifyCityCountry(consigneeCityCountry);
    setNotifyEmail(consigneeEmail);
  };

  // Autollenar Shipper desde Terceros
  const handleSelectShipperThirdParty = (tp: ThirdParty) => {
    setShipperName(tp.razon_social);
    setShipperNit(tp.identificacion ? `${tp.identificacion}${tp.dv ? '-' + tp.dv : ''}` : '');
    setShipperAddress(tp.direccion || '');
    setShipperCityCountry(`${tp.ciudad || ''}, ${tp.pais || 'COLOMBIA'}`.trim());
  };

  // Autollenar Consignee desde Terceros
  const handleSelectConsigneeThirdParty = (tp: ThirdParty) => {
    setConsigneeName(tp.razon_social);
    setConsigneeTaxId(tp.identificacion ? `${tp.identificacion}${tp.dv ? '-' + tp.dv : ''}` : '');
    setConsigneeAddress(tp.direccion || '');
    setConsigneeCityCountry(`${tp.ciudad || ''}, ${tp.pais || ''}`.trim());
    setConsigneeEmail(tp.correo_fe || tp.email || '');
  };

  // Gestión de Contenedores
  const handleAddContainer = () => {
    const newCtr: BlContainer = {
      id: `ctr-${Date.now()}`,
      container_number: '',
      seal_number: '',
      container_type: '1 X 20 ST',
      num_packages: 1,
      package_type: 'CAJAS DE MADERA',
    };
    setContainers([...containers, newCtr]);
  };

  const handleRemoveContainer = (index: number) => {
    if (containers.length === 1) {
      setContainers([
        {
          id: `ctr-${Date.now()}`,
          container_number: '',
          seal_number: '',
          container_type: '1 X 20 ST',
          num_packages: 0,
          package_type: '',
        },
      ]);
      return;
    }
    setContainers(containers.filter((_, i) => i !== index));
  };

  const handleContainerChange = (index: number, field: keyof BlContainer, value: any) => {
    const updated = [...containers];
    updated[index] = { ...updated[index], [field]: value };
    setContainers(updated);
  };

  // Totales calculados
  const totalPackages = useMemo(() => {
    return containers.reduce((sum, c) => sum + (Number(c.num_packages) || 0), 0);
  }, [containers]);

  // Validaciones del Stepper
  const isStepComplete = useCallback(
    (step: number): boolean => {
      switch (step) {
        case 1:
          return Boolean(
            blNumber.trim() &&
            shipperName.trim() &&
            consigneeName.trim() &&
            agentName.trim()
          );
        case 2:
          return Boolean(
            portOfLoading.trim() &&
            portOfDischarge.trim() &&
            oceanVessel.trim()
          );
        case 3:
          return Boolean(
            containers.length > 0 &&
            containers.some((c) => c.container_number.trim()) &&
            descriptionOfGoods.trim() &&
            (Number(grossWeightKg) > 0 || Number(measurementCbm) > 0)
          );
        case 4:
          return Boolean(
            freightPayment &&
            releaseType &&
            dateOfIssue.trim()
          );
        default:
          return false;
      }
    },
    [
      blNumber,
      shipperName,
      consigneeName,
      agentName,
      portOfLoading,
      portOfDischarge,
      oceanVessel,
      containers,
      descriptionOfGoods,
      grossWeightKg,
      measurementCbm,
      freightPayment,
      releaseType,
      dateOfIssue,
    ]
  );

  const handleNextStep = () => {
    setFeedback(null);
    setCurrentStep((prev) => Math.min(prev + 1, totalSteps));
  };

  const handlePrevStep = () => {
    setFeedback(null);
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  // Guardar BL
  const handleSave = async (forceStatus?: BlStatus) => {
    if (!blNumber.trim()) {
      setFeedback({ type: 'error', message: STRINGS.blCreate.alertBlNumberRequired });
      setCurrentStep(1);
      return;
    }
    if (!shipperName.trim()) {
      setFeedback({ type: 'error', message: STRINGS.blCreate.alertShipperRequired });
      setCurrentStep(1);
      return;
    }
    if (!consigneeName.trim()) {
      setFeedback({ type: 'error', message: STRINGS.blCreate.alertConsigneeRequired });
      setCurrentStep(1);
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const payload: HouseBillOfLading = {
        ...currentBlObject,
        status: forceStatus || status,
      };
      await BlService.saveBl(payload);
      DraftStorage.clearDraft('bl_new');
      setDraftNotice(null);
      setFeedback({ type: 'success', message: STRINGS.blCreate.alertSavedSuccess });
      setTimeout(() => {
        navigate('/bl');
      }, 1200);
    } catch {
      setFeedback({ type: 'error', message: STRINGS.common.errorSaving });
    } finally {
      setSaving(false);
    }
  };

  // Imprimir / Exportar PDF
  const handlePrintPdf = () => {
    const html = buildBlHtml(currentBlObject);
    printHtml(html, { title: `HBL_${blNumber || 'draft'}`, orientation: 'landscape' });
  };

  // Descargar archivo HTML
  const handleDownloadHtml = () => {
    downloadBlHtmlFile(currentBlObject);
  };

  // Vista Previa Modal
  const previewHtmlContent = useMemo(() => {
    return buildBlHtml(currentBlObject);
  }, [currentBlObject]);

  if (loading) {
    return (
      <div className="erp-card p-12 text-center" style={{ color: 'var(--text-secondary)' }}>
        {STRINGS.common.loading}
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* ─────────────────────────────────────────────────────────────────────────────
          ENCABEZADO DE PÁGINA CON ACCIONES (IDÉNTICO A AWB)
         ───────────────────────────────────────────────────────────────────────────── */}
      <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => navigate('/bl')}
            className="erp-btn-secondary p-2 shrink-0 mt-0.5 sm:mt-0"
            title={STRINGS.blCreate.backToList}
            aria-label={STRINGS.blCreate.backToList}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="erp-page-title truncate whitespace-normal sm:whitespace-nowrap flex items-center gap-2">
              <Anchor className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 text-[#ff6600]" />
              <span className="truncate">
                {isEditMode ? `${STRINGS.bl.editBl} ${blNumber}` : STRINGS.bl.newBl}
              </span>
              {blNumber && (
                <span className="erp-badge-orange font-mono text-xs shrink-0 tracking-wider">
                  {blNumber}
                </span>
              )}
            </h1>
            <p className="erp-page-subtitle max-w-2xl truncate">
              {STRINGS.blCreate.subtitle}
            </p>
          </div>
        </div>

        {/* Action Buttons Toolbar */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
          {/* Status selector */}
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as BlStatus)}
            className="erp-select text-xs py-1.5 px-2 sm:px-3 w-auto font-bold shrink-0"
          >
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st === 'borrador'
                  ? STRINGS.common.statusDraft
                  : st === 'emitido'
                  ? STRINGS.bl.statusIssued
                  : STRINGS.bl.statusVoided}
              </option>
            ))}
          </select>

          {/* Vista Previa */}
          <button
            type="button"
            onClick={() => setShowPreviewModal(true)}
            className="erp-btn-secondary text-xs p-2 sm:px-3 sm:py-2"
            title={STRINGS.common.preview}
          >
            <Eye className="w-3.5 h-3.5 text-sky-500" />
            <span className="hidden md:inline">{STRINGS.common.preview}</span>
          </button>

          {/* Descargar HTML */}
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="erp-btn-secondary text-xs p-2 sm:px-3 sm:py-2"
            title={STRINGS.blCreate.btnDownloadHtml}
          >
            <Download className="w-3.5 h-3.5 text-emerald-500" />
            <span className="hidden md:inline">{STRINGS.blCreate.btnDownloadHtmlShort}</span>
          </button>

          {/* Imprimir PDF */}
          <button
            type="button"
            onClick={handlePrintPdf}
            className="erp-btn-secondary text-xs p-2 sm:px-3 sm:py-2"
            title={STRINGS.common.printPdf}
          >
            <Printer className="w-3.5 h-3.5 text-indigo-500" />
            <span className="hidden md:inline">{STRINGS.common.printPdf}</span>
          </button>

          {/* Guardar directo */}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave()}
            className="erp-btn-primary text-xs px-3 sm:px-4 py-2"
            title={STRINGS.blCreate.btnSave}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? STRINGS.common.saving : STRINGS.common.save}</span>
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────────
          DRAFT ALERT / AUTO-SAVE & TRÁFICO INDICATOR (IDÉNTICO A AWB)
         ───────────────────────────────────────────────────────────────────────────── */}
      <DraftNoticeBanner
        lastSavedAt={lastSavedDraft}
        draftNotice={draftNotice}
        onDiscard={handleDiscardDraft}
      />

      {/* SELECTOR DE OPERACIÓN PARA AUTOCOMPLETAR EL HOUSE B/L */}
      <TrafficPrefillCard
        shipments={availableShipments}
        selectedDo={doNumber}
        onSelectShipment={handleApplyShipment}
        defaultCarrierText={STRINGS.common.transportMaritime}
      />

      {/* FEEDBACK ALERT */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold ${
            feedback.type === 'success' ? 'erp-badge-emerald w-full justify-start' : 'erp-badge-danger w-full justify-start'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span className="flex-1">{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} className="shrink-0 p-1">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* STEPPER INTUITIVO & BARRA DE PROGRESO */}
      <FormStepper
        currentStep={currentStep}
        totalSteps={totalSteps}
        steps={stepTitles}
        onStepClick={setCurrentStep}
        onPrevStep={handlePrevStep}
        onNextStep={handleNextStep}
        isStepComplete={isStepComplete}
        visitedSteps={visitedSteps}
      />

      {/* ─────────────────────────────────────────────────────────────────────────────
          PASO 1: IDENTIFICACIÓN & PARTES DEL HOUSE B/L
         ───────────────────────────────────────────────────────────────────────────── */}
      {currentStep === 1 && (
        <div className="space-y-5 animate-fadeIn">
          {/* 1. Identificación y Control Marítimo */}
          <div className="erp-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="min-w-0">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">1</span>
                  <span className="truncate">{STRINGS.blCreate.section1General}</span>
                </h3>
                <p className="text-[11px] text-muted mt-0.5 truncate">
                  {STRINGS.blCreate.section1GeneralDesc}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* TIPO DE OPERACIÓN */}
              <div>
                <label className="erp-label">{STRINGS.common.operationTypeLabel}</label>
                <select
                  value={operationType}
                  onChange={(e) => handleOperationTypeChange(e.target.value as any)}
                  className="erp-select font-bold text-base sm:text-xs py-2.5 sm:py-2"
                >
                  <option value="EXPORTACION">{STRINGS.blCreate.opExport}</option>
                  <option value="IMPORTACION">{STRINGS.blCreate.opImport}</option>
                </select>
              </div>

              {/* NÚMERO DE BL */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="erp-label">{STRINGS.blCreate.fieldBlNumber}</label>
                  {!isEditMode && (
                    <button
                      type="button"
                      onClick={handleRegenerateConsecutive}
                      title={STRINGS.blCreate.btnAutoConsecutiveTitle}
                      className="text-[10px] flex items-center gap-1 hover:underline cursor-pointer text-[#ff6600]"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{STRINGS.blCreate.btnAutoConsecutive}</span>
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={blNumber}
                  onChange={(e) => setBlNumber(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldBlNumberPlaceholder}
                  className="erp-input font-mono font-bold tracking-wider text-[#ff6600] text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              {/* REFERENCIA DO */}
              <div>
                <label className="erp-label">{STRINGS.common.doNumber}</label>
                <input
                  type="text"
                  value={doNumber}
                  onChange={(e) => setDoNumber(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldDoNumberPlaceholder}
                  className="erp-input font-mono text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              {/* BOOKING NUMBER */}
              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldBookingNumber}</label>
                <input
                  type="text"
                  value={bookingNumber}
                  onChange={(e) => setBookingNumber(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldBookingNumberPlaceholder}
                  className="erp-input font-mono font-semibold text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* FECHA DE EMISIÓN */}
              <div>
                <label className="erp-label">{STRINGS.common.issueDate}</label>
                <input
                  type="text"
                  value={dateOfIssue}
                  onChange={(e) => setDateOfIssue(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldDateOfIssuePlaceholder}
                  className="erp-input font-semibold text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              {/* ESTADO DEL DOCUMENTO */}
              <div>
                <label className="erp-label">{STRINGS.common.status}</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BlStatus)}
                  className="erp-select font-bold text-base sm:text-xs py-2.5 sm:py-2"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st === 'borrador'
                        ? STRINGS.common.statusDraft
                        : st === 'emitido'
                        ? STRINGS.bl.statusIssued
                        : STRINGS.bl.statusVoided}
                    </option>
                  ))}
                </select>
              </div>

              {/* AVISO LEGAL EN ENCABEZADO */}
              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldHeaderNotice}</label>
                <input
                  type="text"
                  value={headerNotice}
                  onChange={(e) => setHeaderNotice(e.target.value)}
                  placeholder={STRINGS.blCreate.fieldHeaderNoticePlaceholder}
                  className="erp-input text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>
            </div>
          </div>

          {/* 2 & 3. Shipper y Consignee (Grid 2 Columnas idéntico a AWB) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* 2. Remitente / Shipper */}
            <div className="erp-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">2</span>
                  <span className="truncate">{STRINGS.common.shipperInfoTitle}</span>
                </h3>
                {thirdParties.length > 0 && (
                  <select
                    onChange={(e) => {
                      const found = thirdParties.find((p) => p.id === e.target.value);
                      if (found) handleSelectShipperThirdParty(found);
                    }}
                    defaultValue=""
                    className="erp-select text-[11px] py-1 px-2.5 w-full xl:w-auto xl:max-w-[170px] shrink-0"
                  >
                    <option value="">{STRINGS.common.selectThirdParty}</option>
                    {thirdParties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.razon_social}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="erp-label">{STRINGS.common.shipperLabel} *</label>
                <input
                  type="text"
                  value={shipperName}
                  onChange={(e) => setShipperName(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldShipperNamePlaceholder}
                  required
                  className="erp-input font-bold uppercase text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="erp-label">{STRINGS.common.nit}</label>
                  <input
                    type="text"
                    value={shipperNit}
                    onChange={(e) => setShipperNit(e.target.value.toUpperCase())}
                    placeholder={STRINGS.blCreate.fieldShipperNitPlaceholder}
                    className="erp-input font-mono text-base sm:text-xs py-2.5 sm:py-2"
                  />
                </div>
                <div>
                  <label className="erp-label">{STRINGS.blCreate.fieldShipperZip}</label>
                  <input
                    type="text"
                    value={shipperZip}
                    onChange={(e) => setShipperZip(e.target.value.toUpperCase())}
                    placeholder={STRINGS.blCreate.fieldShipperZipPlaceholder}
                    className="erp-input font-mono text-base sm:text-xs py-2.5 sm:py-2"
                  />
                </div>
              </div>

              <div>
                <label className="erp-label">{STRINGS.common.address}</label>
                <input
                  type="text"
                  value={shipperAddress}
                  onChange={(e) => setShipperAddress(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldShipperAddressPlaceholder}
                  className="erp-input uppercase text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldNotifyCityCountry}</label>
                <input
                  type="text"
                  value={shipperCityCountry}
                  onChange={(e) => setShipperCityCountry(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldShipperCityCountryPlaceholder}
                  className="erp-input uppercase font-semibold text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>
            </div>

            {/* 3. Consignatario / Consignee */}
            <div className="erp-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">3</span>
                  <span className="truncate">{STRINGS.common.consigneeInfoTitle}</span>
                </h3>
                {thirdParties.length > 0 && (
                  <select
                    onChange={(e) => {
                      const found = thirdParties.find((p) => p.id === e.target.value);
                      if (found) handleSelectConsigneeThirdParty(found);
                    }}
                    defaultValue=""
                    className="erp-select text-[11px] py-1 px-2.5 w-full xl:w-auto xl:max-w-[170px] shrink-0"
                  >
                    <option value="">{STRINGS.common.selectThirdParty}</option>
                    {thirdParties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.razon_social}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="erp-label">{STRINGS.common.consigneeLabel} *</label>
                <input
                  type="text"
                  value={consigneeName}
                  onChange={(e) => setConsigneeName(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldConsigneeNamePlaceholder}
                  required
                  className="erp-input font-bold uppercase text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="erp-label">{STRINGS.common.nit}</label>
                  <input
                    type="text"
                    value={consigneeTaxId}
                    onChange={(e) => setConsigneeTaxId(e.target.value.toUpperCase())}
                    placeholder={STRINGS.blCreate.fieldConsigneeTaxIdPlaceholder}
                    className="erp-input font-mono text-base sm:text-xs py-2.5 sm:py-2"
                  />
                </div>
                <div>
                  <label className="erp-label">{STRINGS.common.email}</label>
                  <input
                    type="email"
                    value={consigneeEmail}
                    onChange={(e) => setConsigneeEmail(e.target.value)}
                    placeholder={STRINGS.blCreate.fieldConsigneeEmailPlaceholder}
                    className="erp-input font-mono text-base sm:text-xs py-2.5 sm:py-2"
                  />
                </div>
              </div>

              <div>
                <label className="erp-label">{STRINGS.common.address}</label>
                <input
                  type="text"
                  value={consigneeAddress}
                  onChange={(e) => setConsigneeAddress(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldConsigneeAddressPlaceholder}
                  className="erp-input uppercase text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldNotifyCityCountry}</label>
                <input
                  type="text"
                  value={consigneeCityCountry}
                  onChange={(e) => setConsigneeCityCountry(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldConsigneeCityCountryPlaceholder}
                  className="erp-input uppercase font-semibold text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>
            </div>
          </div>

          {/* 4 & 5. Notify Party y Forwarding Agent */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* 4. Notify Party */}
            <div className="erp-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">4</span>
                  <span className="truncate">{STRINGS.blCreate.fieldNotifyName}</span>
                </h3>
                <button
                  type="button"
                  onClick={handleCopyConsigneeToNotify}
                  className="text-[11px] font-semibold flex items-center gap-1 hover:underline cursor-pointer text-[#ff6600]"
                  title={STRINGS.blCreate.btnCopyConsignee}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{STRINGS.blCreate.btnCopyConsignee}</span>
                </button>
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldNotifyNameLabel}</label>
                <input
                  type="text"
                  value={notifyName}
                  onChange={(e) => setNotifyName(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldNotifyNamePlaceholder}
                  className="erp-input font-bold uppercase text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="erp-label">{STRINGS.common.nit}</label>
                  <input
                    type="text"
                    value={notifyTaxId}
                    onChange={(e) => setNotifyTaxId(e.target.value.toUpperCase())}
                    placeholder={STRINGS.blCreate.fieldNotifyTaxIdPlaceholder}
                    className="erp-input font-mono text-base sm:text-xs py-2.5 sm:py-2"
                  />
                </div>
                <div>
                  <label className="erp-label">{STRINGS.common.email}</label>
                  <input
                    type="email"
                    value={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.value)}
                    placeholder={STRINGS.blCreate.fieldNotifyEmailPlaceholder}
                    className="erp-input font-mono text-base sm:text-xs py-2.5 sm:py-2"
                  />
                </div>
              </div>

              <div>
                <label className="erp-label">{STRINGS.common.address}</label>
                <input
                  type="text"
                  value={notifyAddress}
                  onChange={(e) => setNotifyAddress(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldNotifyAddressPlaceholder}
                  className="erp-input uppercase text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldNotifyCityCountry}</label>
                <input
                  type="text"
                  value={notifyCityCountry}
                  onChange={(e) => setNotifyCityCountry(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldConsigneeCityCountryPlaceholder}
                  className="erp-input uppercase font-semibold text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>
            </div>

            {/* 5. Agente de Carga */}
            <div className="erp-card p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">5</span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] truncate">
                  {STRINGS.blCreate.fieldAgentName}
                </h3>
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldAgentName}</label>
                <input
                  type="text"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value.toUpperCase())}
                  className="erp-input font-bold uppercase text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="erp-label">{STRINGS.common.nit}</label>
                  <input
                    type="text"
                    value={agentNit}
                    onChange={(e) => setAgentNit(e.target.value.toUpperCase())}
                    className="erp-input font-mono text-base sm:text-xs py-2.5 sm:py-2"
                  />
                </div>
                <div>
                  <label className="erp-label">{STRINGS.common.phone}</label>
                  <input
                    type="text"
                    value={agentPhone}
                    onChange={(e) => setAgentPhone(e.target.value)}
                    className="erp-input font-mono text-base sm:text-xs py-2.5 sm:py-2"
                  />
                </div>
              </div>

              <div>
                <label className="erp-label">{STRINGS.common.address}</label>
                <input
                  type="text"
                  value={agentAddress}
                  onChange={(e) => setAgentAddress(e.target.value.toUpperCase())}
                  className="erp-input uppercase text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          PASO 2: RUTA, PUERTOS Y BUQUE TRANSPORTADOR
         ───────────────────────────────────────────────────────────────────────────── */}
      {currentStep === 2 && (
        <div className="space-y-5 animate-fadeIn">
          {/* 6. Ruta y Puertos */}
          <div className="erp-card p-4 sm:p-5 space-y-4">
            <div className="pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">6</span>
                <span className="truncate">{STRINGS.blCreate.section4Routing}</span>
              </h3>
              <p className="text-[11px] text-muted mt-0.5 truncate">
                {STRINGS.blCreate.section4RoutingDesc}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldPlaceOfReceipt}</label>
                <input
                  type="text"
                  value={placeOfReceipt}
                  onChange={(e) => setPlaceOfReceipt(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldPlaceOfReceiptPlaceholder}
                  className="erp-input uppercase font-semibold text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldPortOfLoading}</label>
                <input
                  type="text"
                  value={portOfLoading}
                  onChange={(e) => setPortOfLoading(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldPlaceOfReceiptPlaceholder}
                  className="erp-input uppercase font-semibold text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldPortOfDischarge}</label>
                <input
                  type="text"
                  value={portOfDischarge}
                  onChange={(e) => setPortOfDischarge(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldPlaceOfDeliveryPlaceholder}
                  className="erp-input uppercase font-semibold text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldPlaceOfDelivery}</label>
                <input
                  type="text"
                  value={placeOfDelivery}
                  onChange={(e) => setPlaceOfDelivery(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldPlaceOfDeliveryPlaceholder}
                  className="erp-input uppercase font-semibold text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>
            </div>
          </div>

          {/* 7. Buque Transportador y Viaje */}
          <div className="erp-card p-4 sm:p-5 space-y-4">
            <div className="pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">7</span>
                <span className="truncate">{STRINGS.blCreate.fieldOceanVessel}</span>
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="erp-label">{STRINGS.common.carrierLabel}</label>
                <input
                  type="text"
                  value={oceanVessel}
                  onChange={(e) => setOceanVessel(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldOceanVesselPlaceholder}
                  className="erp-input font-bold uppercase text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldVoyageNumber}</label>
                <input
                  type="text"
                  value={voyageNumber}
                  onChange={(e) => setVoyageNumber(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldVoyageNumberPlaceholder}
                  className="erp-input font-mono font-bold uppercase text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          PASO 3: CONTENEDORES, PESOS Y ESPECIFICACIÓN DE CARGA
         ───────────────────────────────────────────────────────────────────────────── */}
      {currentStep === 3 && (
        <div className="space-y-5 animate-fadeIn">
          {/* 8. Relación de Contenedores y Precintos */}
          <div className="erp-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 gap-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="min-w-0">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">8</span>
                  <Container className="w-4 h-4 shrink-0 text-[#ff6600]" />
                  <span className="truncate">{STRINGS.blCreate.tableContainersTitle}</span>
                </h3>
                <div className="flex items-center gap-2 mt-1 text-[11px] text-muted flex-wrap">
                  <span className="erp-badge-orange py-0.5 px-2 font-semibold">
                    {STRINGS.blCreate.totalContainersBadge} {containers.length}
                  </span>
                  <span className="erp-badge-emerald py-0.5 px-2 font-semibold">
                    {STRINGS.blCreate.totalPackagesBadge} {totalPackages}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddContainer}
                className="erp-btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5 self-start sm:self-auto shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{STRINGS.blCreate.btnAddContainer}</span>
              </button>
            </div>

            {/* VISTA MÓVIL DE CONTENEDORES (< md): CARDS COMPACTAS */}
            <div className="md:hidden space-y-3">
              {containers.map((ctr, idx) => (
                <div
                  key={ctr.id || idx}
                  className="p-3.5 rounded-xl border bg-surface-raised space-y-2.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between pb-1 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="text-xs font-bold text-[#ff6600]">
                      {STRINGS.common.step} {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveContainer(idx)}
                      className="p-1 rounded text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      title={STRINGS.common.delete}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="erp-label text-[10px]">{STRINGS.common.container}</label>
                      <input
                        type="text"
                        value={ctr.container_number}
                        onChange={(e) => handleContainerChange(idx, 'container_number', e.target.value.toUpperCase())}
                        placeholder={STRINGS.blCreate.placeholderContainerNumber}
                        className="erp-input font-mono font-bold text-base sm:text-xs py-2 sm:py-1"
                      />
                    </div>
                    <div>
                      <label className="erp-label text-[10px]">{STRINGS.blCreate.colSealNumber}</label>
                      <input
                        type="text"
                        value={ctr.seal_number}
                        onChange={(e) => handleContainerChange(idx, 'seal_number', e.target.value.toUpperCase())}
                        placeholder="032400"
                        className="erp-input font-mono text-base sm:text-xs py-2 sm:py-1"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="erp-label text-[10px]">{STRINGS.blCreate.colContainerType}</label>
                      <input
                        type="text"
                        list={`mobile-ctr-types-${idx}`}
                        value={ctr.container_type}
                        onChange={(e) => handleContainerChange(idx, 'container_type', e.target.value.toUpperCase())}
                        placeholder={STRINGS.blCreate.placeholderContainerType}
                        className="erp-input font-bold text-base sm:text-xs py-2 sm:py-1"
                      />
                      <datalist id={`mobile-ctr-types-${idx}`}>
                        {CONTAINER_TYPE_PRESETS.map((t) => (
                          <option key={t} value={t} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="erp-label text-[10px]">{STRINGS.blCreate.colNumPackages}</label>
                      <input
                        type="number"
                        min={0}
                        value={ctr.num_packages || ''}
                        onChange={(e) => handleContainerChange(idx, 'num_packages', parseInt(e.target.value, 10) || 0)}
                        className="erp-input font-mono text-center text-base sm:text-xs py-2 sm:py-1"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="erp-label text-[10px]">{STRINGS.blCreate.colPackageType}</label>
                    <input
                      type="text"
                      list={`mobile-pkg-types-${idx}`}
                      value={ctr.package_type}
                      onChange={(e) => handleContainerChange(idx, 'package_type', e.target.value.toUpperCase())}
                      placeholder={STRINGS.blCreate.placeholderPackageType}
                      className="erp-input text-base sm:text-xs py-2 sm:py-1"
                    />
                    <datalist id={`mobile-pkg-types-${idx}`}>
                      {PACKAGE_TYPE_PRESETS.map((p) => (
                        <option key={p} value={p} />
                      ))}
                    </datalist>
                  </div>
                </div>
              ))}
            </div>

            {/* TABLA DE CONTENEDORES (DESKTOP >= md) */}
            <div className="hidden md:block erp-table-container overflow-x-auto">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="erp-th w-36">{STRINGS.blCreate.colContainerNumber}</th>
                    <th className="erp-th w-32">{STRINGS.blCreate.colSealNumber}</th>
                    <th className="erp-th w-40">{STRINGS.blCreate.colContainerType}</th>
                    <th className="erp-th w-24 text-center">{STRINGS.blCreate.colNumPackages}</th>
                    <th className="erp-th">{STRINGS.blCreate.colPackageType}</th>
                    <th className="erp-th w-12 text-center">{STRINGS.blCreate.colActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {containers.map((ctr, idx) => (
                    <tr key={ctr.id || idx} className="erp-tr">
                      <td className="erp-td">
                        <input
                          type="text"
                          value={ctr.container_number}
                          onChange={(e) => handleContainerChange(idx, 'container_number', e.target.value.toUpperCase())}
                          placeholder={STRINGS.blCreate.placeholderContainerNumber}
                          className="erp-input font-mono font-bold text-xs p-1.5"
                        />
                      </td>
                      <td className="erp-td">
                        <input
                          type="text"
                          value={ctr.seal_number}
                          onChange={(e) => handleContainerChange(idx, 'seal_number', e.target.value.toUpperCase())}
                          placeholder="032400"
                          className="erp-input font-mono text-xs p-1.5"
                        />
                      </td>
                      <td className="erp-td">
                        <input
                          type="text"
                          list={`container-types-${idx}`}
                          value={ctr.container_type}
                          onChange={(e) => handleContainerChange(idx, 'container_type', e.target.value.toUpperCase())}
                          placeholder={STRINGS.blCreate.placeholderContainerType}
                          className="erp-input font-bold text-xs p-1.5"
                        />
                        <datalist id={`container-types-${idx}`}>
                          {CONTAINER_TYPE_PRESETS.map((t) => (
                            <option key={t} value={t} />
                          ))}
                        </datalist>
                      </td>
                      <td className="erp-td text-center">
                        <input
                          type="number"
                          min={0}
                          value={ctr.num_packages || ''}
                          onChange={(e) => handleContainerChange(idx, 'num_packages', parseInt(e.target.value, 10) || 0)}
                          className="erp-input font-mono text-center text-xs p-1.5 w-20"
                        />
                      </td>
                      <td className="erp-td">
                        <input
                          type="text"
                          list={`package-types-${idx}`}
                          value={ctr.package_type}
                          onChange={(e) => handleContainerChange(idx, 'package_type', e.target.value.toUpperCase())}
                          placeholder={STRINGS.blCreate.placeholderPackageType}
                          className="erp-input text-xs p-1.5"
                        />
                        <datalist id={`package-types-${idx}`}>
                          {PACKAGE_TYPE_PRESETS.map((p) => (
                            <option key={p} value={p} />
                          ))}
                        </datalist>
                      </td>
                      <td className="erp-td text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveContainer(idx)}
                          className="p-1 rounded text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
                          title={STRINGS.common.delete}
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

          {/* 9. Especificaciones de la Carga & Partida Arancelaria */}
          <div className="erp-card p-4 sm:p-5 space-y-4">
            <div className="pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">9</span>
                <span className="truncate">{STRINGS.blCreate.sectionCargoTitle}</span>
              </h3>
              <p className="text-[11px] text-muted mt-0.5 truncate">
                {STRINGS.blCreate.sectionCargoDesc}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldMarksAndNumbers}</label>
                <input
                  type="text"
                  value={marksAndNumbers}
                  onChange={(e) => setMarksAndNumbers(e.target.value)}
                  placeholder={STRINGS.blCreate.fieldMarksAndNumbersPlaceholder}
                  className="erp-input font-mono text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldHsCode}</label>
                <input
                  type="text"
                  value={hsCode}
                  onChange={(e) => setHsCode(e.target.value)}
                  placeholder={STRINGS.blCreate.fieldHsCodePlaceholder}
                  className="erp-input font-mono font-semibold text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>
            </div>

            <div>
              <label className="erp-label">{STRINGS.blCreate.fieldDescriptionOfGoods}</label>
              <textarea
                rows={4}
                value={descriptionOfGoods}
                onChange={(e) => setDescriptionOfGoods(e.target.value)}
                placeholder={STRINGS.blCreate.fieldDescriptionOfGoodsPlaceholder}
                className="erp-input text-base sm:text-xs p-3 leading-relaxed"
              />
            </div>
          </div>

          {/* 10. Pesos, Volumen y Puesta a Bordo */}
          <div className="erp-card p-4 sm:p-5 space-y-4">
            <div className="pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">10</span>
                <span className="truncate">{STRINGS.blCreate.sectionWeightsTitle}</span>
              </h3>
              <p className="text-[11px] text-muted mt-0.5 truncate">
                {STRINGS.blCreate.sectionWeightsDesc}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldGrossWeight}</label>
                <input
                  type="number"
                  step="0.001"
                  min={0}
                  value={grossWeightKg}
                  onChange={(e) => setGrossWeightKg(e.target.value === '' ? '' : parseFloat(e.target.value) || 0)}
                  placeholder="0.000"
                  className="erp-input font-mono font-bold text-right text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldMeasurement}</label>
                <input
                  type="number"
                  step="0.001"
                  min={0}
                  value={measurementCbm}
                  onChange={(e) => setMeasurementCbm(e.target.value === '' ? '' : parseFloat(e.target.value) || 0)}
                  placeholder="0.000"
                  className="erp-input font-mono font-bold text-right text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldShippedOnBoardDate}</label>
                <input
                  type="text"
                  value={shippedOnBoardDate}
                  onChange={(e) => setShippedOnBoardDate(e.target.value.toUpperCase())}
                  placeholder={STRINGS.blCreate.fieldShippedOnBoardDatePlaceholder}
                  className="erp-input font-semibold uppercase text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          PASO 4: FLETE, CONDICIONES & RESUMEN DE EMISIÓN
         ───────────────────────────────────────────────────────────────────────────── */}
      {currentStep === 4 && (
        <div className="space-y-5 animate-fadeIn">
          {/* 11. Flete y Condiciones de Emisión */}
          <div className="erp-card p-4 sm:p-5 space-y-4">
            <div className="pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">11</span>
                <span className="truncate">{STRINGS.blCreate.section6Freight}</span>
              </h3>
              <p className="text-[11px] text-muted mt-0.5 truncate">
                {STRINGS.blCreate.section6FreightDesc}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldFreightPayment}</label>
                <select
                  value={freightPayment}
                  onChange={(e) => setFreightPayment(e.target.value as FreightPayment)}
                  className="erp-select font-bold text-base sm:text-xs py-2.5 sm:py-2"
                >
                  {FREIGHT_PAYMENT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldReleaseType}</label>
                <select
                  value={releaseType}
                  onChange={(e) => setReleaseType(e.target.value as BlReleaseType)}
                  className="erp-select font-bold text-base sm:text-xs py-2.5 sm:py-2"
                >
                  {RELEASE_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldNumOriginals}</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={numOriginals}
                  onChange={(e) => setNumOriginals(parseInt(e.target.value, 10) || 0)}
                  className="erp-input font-mono font-bold text-center text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldFreightAmount}</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={freightAmount}
                  onChange={(e) => setFreightAmount(e.target.value === '' ? '' : parseFloat(e.target.value) || 0)}
                  placeholder="0.00"
                  className="erp-input font-mono text-right text-base sm:text-xs py-2.5 sm:py-2"
                />
              </div>

              <div>
                <label className="erp-label">{STRINGS.blCreate.fieldFreightCurrency}</label>
                <select
                  value={freightCurrency}
                  onChange={(e) => setFreightCurrency(e.target.value)}
                  className="erp-select font-mono font-bold text-base sm:text-xs py-2.5 sm:py-2"
                >
                  <option value="USD">USD</option>
                  <option value="COP">COP</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
            </div>
          </div>

          {/* Resumen Ejecutivo Previo a la Emisión */}
          <div
            className="erp-card p-4 sm:p-5 space-y-4 rounded-xl border"
            style={{ borderColor: 'var(--border-subtle)', background: 'var(--surface-raised)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <h4 className="font-bold text-xs uppercase tracking-wider text-[#ff6600]">
                  {STRINGS.bl.title}: {blNumber || 'DRAFT'}
                </h4>
                <p className="text-[11px] text-muted">
                  {operationType} • {dateOfIssue || '-'}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="erp-badge-orange text-xs font-mono font-bold">{freightPayment}</span>
                <span className="erp-badge-emerald text-xs font-bold">{releaseType}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="space-y-0.5">
                <span className="text-[10px] text-muted uppercase font-bold block">{STRINGS.common.shipperInfoTitle}</span>
                <p className="font-semibold truncate">{shipperName || '-'}</p>
                <p className="text-[11px] text-muted truncate">{shipperCityCountry || '-'}</p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-muted uppercase font-bold block">{STRINGS.common.consigneeInfoTitle}</span>
                <p className="font-semibold truncate">{consigneeName || '-'}</p>
                <p className="text-[11px] text-muted truncate">{consigneeCityCountry || '-'}</p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-muted uppercase font-bold block">{STRINGS.common.route}</span>
                <p className="font-semibold truncate">{portOfLoading || '-'} → {portOfDischarge || '-'}</p>
                <p className="text-[11px] text-muted truncate">{oceanVessel || '-'} {voyageNumber ? `(${voyageNumber})` : ''}</p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-muted uppercase font-bold block">{STRINGS.bl.weightAndMeasurement}</span>
                <p className="font-semibold truncate">{grossWeightKg ? `${grossWeightKg} KG` : '-'} • {measurementCbm ? `${measurementCbm} CBM` : '-'}</p>
                <p className="text-[11px] text-muted truncate">{containers.length} {STRINGS.blCreate.totalContainersBadge} ({totalPackages} {STRINGS.blCreate.colNumPackages})</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────────
          STEPPER NAVIGATION BUTTONS (ANTERIOR / SIGUIENTE / FINALIZAR) (IDÉNTICO A AWB)
         ───────────────────────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={handlePrevStep}
          disabled={currentStep === 1}
          className={`erp-btn-secondary ${currentStep === 1 ? 'opacity-40 cursor-not-allowed' : ''}`}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{STRINGS.common.prev}</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted font-semibold hidden sm:inline">
            {STRINGS.common.step} {currentStep} {STRINGS.common.of} {totalSteps}
          </span>

          {currentStep < totalSteps ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="erp-btn-primary"
            >
              <span>{STRINGS.common.next}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving}
              className="erp-btn-primary"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? STRINGS.common.saving : STRINGS.blCreate.finishAndSave}</span>
            </button>
          )}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────────
          MODAL DE VISTA PREVIA DEL HOUSE B/L (RENDERIZADO EXACTO)
         ───────────────────────────────────────────────────────────────────────────── */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 backdrop-blur-sm animate-fadeIn">
          <div
            className="erp-card w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
            style={{ background: 'var(--surface-default)' }}
          >
            {/* MODAL HEADER */}
            <div className="flex items-center justify-between p-3.5 border-b border-[var(--border-default)] shrink-0">
              <div className="flex items-center gap-2">
                <Anchor className="w-5 h-5 text-[#ff6600]" />
                <h3 className="font-bold text-sm tracking-wide" style={{ color: 'var(--text-primary)' }}>
                  {STRINGS.blCreate.modalPreviewTitle} — {blNumber || 'DRAFT'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="erp-btn-primary py-1 px-3 text-xs flex items-center gap-1.5"
                  title={STRINGS.common.exportPdf}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{STRINGS.common.exportPdf}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  className="erp-icon-btn p-1"
                  title={STRINGS.blCreate.modalPreviewClose}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* MODAL BODY (IFRAME HTML DOCUMENT) */}
            <div className="flex-1 overflow-auto p-2 bg-[#525659] flex items-center justify-center min-h-[480px]">
              <iframe
                title={STRINGS.blCreate.iframePreviewTitle}
                srcDoc={previewHtmlContent}
                className="w-full h-full min-h-[560px] bg-white rounded shadow-lg border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
