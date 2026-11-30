import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Printer,
  Plus,
  Trash2,
  Calculator,
  Layers,
  CheckCircle2,
  AlertCircle,
  Plane,
  X,
} from 'lucide-react';
import { AwbService } from '../services/awbService';
import { ThirdPartyService } from '../services/commercialService';
import { supabase } from '../lib/supabase';
import { DraftStorage, type FormDraft } from '../lib/draftStorage';
import type { AirWaybill, HouseAwb } from '../types/awb';
import type { ThirdParty } from '../types/commercial';
import type { Shipment } from '../types/shipment';
import { useAwbExcelGenerator } from '../hooks/useAwbExcelGenerator';
import { usePdfGenerator } from '../hooks/usePdfGenerator';
import { buildAwbHtml } from '../templates/awbPdfTemplate';
import { STRINGS } from '../constants/strings';
import DraftNoticeBanner from '../components/common/DraftNoticeBanner';
import FormStepper from '../components/common/FormStepper';
import TrafficPrefillCard from '../components/common/TrafficPrefillCard';
import DocumentDetailToolbar from '../components/common/DocumentDetailToolbar';

export default function AwbCreatePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('id');
  const shipmentId = searchParams.get('shipmentId');

  const draftKey = editId ? `awb_${editId}` : 'awb_new';

  const [saving, setSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [pendingDraft, setPendingDraft] = useState<FormDraft<AirWaybill> | null>(null);
  const [lastSavedDraft, setLastSavedDraft] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const initialSnapshotRef = useRef<string | null>(null);
  const isSubmittedRef = useRef(false);
  const [thirdParties, setThirdParties] = useState<ThirdParty[]>([]);
  const [availableShipments, setAvailableShipments] = useState<Shipment[]>([]);

  const { exportAwbToExcel, isExporting } = useAwbExcelGenerator();
  const { printHtml } = usePdfGenerator();
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // STEPPER: 4 Pasos Intuitivos
  const [currentStep, setCurrentStep] = useState<number>(1);
  const totalSteps = 4;
  const [visitedSteps, setVisitedSteps] = useState<Set<number>>(() =>
    editId ? new Set([1, 2, 3, 4]) : new Set([1])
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
    { num: 1, title: STRINGS.common.stepPartiesTitle, desc: STRINGS.awb.step1Desc },
    { num: 2, title: STRINGS.awb.step2Title, desc: STRINGS.awb.step2Desc },
    { num: 3, title: STRINGS.awb.step3Title, desc: STRINGS.awb.step3Desc },
    { num: 4, title: STRINGS.awb.step4Title, desc: STRINGS.awb.step4Desc },
  ];

  // FORM FIELDS
  const [id, setId] = useState<string>(editId || '');
  const [doNumber, setDoNumber] = useState('');
  const [airlineCode, setAirlineCode] = useState('');
  const [awbNumber, setAwbNumber] = useState('');
  const [airlineName, setAirlineName] = useState('');
  const [status, setStatus] = useState<'borrador' | 'emitida' | 'anulada'>('' as any);
  const [selectedCopy, setSelectedCopy] = useState<string>('');

  // 2. Shipper (Remitente Master)
  const [shipperName, setShipperName] = useState('');
  const [shipperNit, setShipperNit] = useState('');
  const [shipperAddress, setShipperAddress] = useState('');
  const [shipperPhone, setShipperPhone] = useState('');
  const [shipperCityCountry, setShipperCityCountry] = useState('');
  const [shipperEmail, setShipperEmail] = useState('');
  const [shipperAccountNo, setShipperAccountNo] = useState('');

  // 3. Consignee (Destinatario Master)
  const [consigneeName, setConsigneeName] = useState('');
  const [consigneeTaxId, setConsigneeTaxId] = useState('');
  const [consigneeAddress, setConsigneeAddress] = useState('');
  const [consigneePhone, setConsigneePhone] = useState('');
  const [consigneeCityCountry, setConsigneeCityCountry] = useState('');
  const [consigneeEmail, setConsigneeEmail] = useState('');
  const [consigneeAccountNo, setConsigneeAccountNo] = useState('');

  // 4. Agent (Transportista Emisor)
  const [agentName, setAgentName] = useState('');
  const [agentNit, setAgentNit] = useState('');
  const [agentCityCountry, setAgentCityCountry] = useState('');
  const [agentIataCode, setAgentIataCode] = useState('');
  const [agentAccountNo, setAgentAccountNo] = useState('');

  // 5-8. Routing & Flight
  const [originCity, setOriginCity] = useState('');
  const [originAirportCode, setOriginAirportCode] = useState('');
  const [destAirportCode, setDestAirportCode] = useState('');
  const [Airline, setAirline] = useState('');
  const [to2nd, setTo2nd] = useState('');
  const [by2nd, setBy2nd] = useState('');
  const [to3rd, setTo3rd] = useState('');
  const [by3rd, setBy3rd] = useState('');
  const [destCity, setDestCity] = useState('');
  const [flightNumber, setFlightNumber] = useState('');
  const [flightDate, setFlightDate] = useState('');

  // 9-15. Conditions & Accounting
  const [currency, setCurrency] = useState('');
  const [chgsCode, setChgsCode] = useState('');
  const [wtValPayment, setWtValPayment] = useState<'PPD' | 'COLL'>('' as any);
  const [otherPayment, setOtherPayment] = useState<'PPD' | 'COLL'>('' as any);
  const [declaredValueCarriage, setDeclaredValueCarriage] = useState('');
  const [declaredValueCustoms, setDeclaredValueCustoms] = useState('');
  const [amountInsurance, setAmountInsurance] = useState('');
  const [handlingInformation, setHandlingInformation] = useState('');
  const [trm, setTrm] = useState<number>();
  const [accountingInfo, setAccountingInfo] = useState('');

  // 16. Cargo & Rating (Master)
  const [pieces, setPieces] = useState<number>();
  const [grossWeight, setGrossWeight] = useState<number>();
  const [weightUnit, setWeightUnit] = useState<'k' | 'lb'>('' as any);
  const [rateClass, setRateClass] = useState('');
  const [commodityItemNo, setCommodityItemNo] = useState('');
  const [rateChargeType, setRateChargeType] = useState<any>('');
  const [rateChargeValue, setRateChargeValue] = useState<number>(0);
  const [natureAndQuantity, setNatureAndQuantity] = useState('');

  // Volumetric dimensions calculator (cm)
  const [lengthCm, setLengthCm] = useState<number>(0);
  const [widthCm, setWidthCm] = useState<number>(0);
  const [heightCm, setHeightCm] = useState<number>(0);

  // 17-18. Other Charges & Totals
  const [otherChargesLine1, setOtherChargesLine1] = useState('');
  const [otherChargesLine2, setOtherChargesLine2] = useState('');
  const [otherChargesLine3, setOtherChargesLine3] = useState('');
  const [dueCarrierPrepaid, setDueCarrierPrepaid] = useState<number>(0);
  const [dueCarrierCollect, setDueCarrierCollect] = useState<number>(0);
  const [dueAgentPrepaid, setDueAgentPrepaid] = useState<number>(0);
  const [dueAgentCollect, setDueAgentCollect] = useState<number>(0);
  const [valuationChargePrepaid, setValuationChargePrepaid] = useState<number>(0);
  const [valuationChargeCollect, setValuationChargeCollect] = useState<number>(0);
  const [taxPrepaid, setTaxPrepaid] = useState<number>(0);
  const [taxCollect, setTaxCollect] = useState<number>(0);

  // 19. Signatures
  const [shipperCert, setShipperCert] = useState('');
  const [executedDate, setExecutedDate] = useState('');
  const [executedPlace, setExecutedPlace] = useState('');
  const [carrierSignature, setCarrierSignature] = useState('');

  // Guías Hijas (HAWBs)
  const [hawbs, setHawbs] = useState<HouseAwb[]>([]);

  // ─────────────────────────────────────────────────────────────────────────────
  // CÁLCULOS AUTOMÁTICOS LEGALES & IATA
  // ─────────────────────────────────────────────────────────────────────────────
  const computedVolumetricWeight = useMemo(() => {
    if (lengthCm > 0 && widthCm > 0 && heightCm > 0) {
      const vol = (lengthCm * widthCm * heightCm) / 6000;
      return Math.round(vol * 10) / 10;
    }
    return 0;
  }, [lengthCm, widthCm, heightCm]);

  const chargeableWeight = useMemo(() => {
    const gw = Number(grossWeight) || 0;
    return Math.max(gw, computedVolumetricWeight);
  }, [grossWeight, computedVolumetricWeight]);

  const computedWeightCharge = useMemo(() => {
    if (rateChargeType === 'as_agreed') return 0;
    const rate = Number(rateChargeValue) || 0;
    return Math.round(chargeableWeight * rate * 100) / 100;
  }, [rateChargeType, rateChargeValue, chargeableWeight]);

  const computedTotalPrepaid = useMemo(() => {
    if (rateChargeType === 'as_agreed') return 0;
    const wc = wtValPayment === 'PPD' ? computedWeightCharge : 0;
    const carrier = Number(dueCarrierPrepaid) || 0;
    const agent = Number(dueAgentPrepaid) || 0;
    const val = Number(valuationChargePrepaid) || 0;
    const tax = Number(taxPrepaid) || 0;
    return Math.round((wc + carrier + agent + val + tax) * 100) / 100;
  }, [rateChargeType, wtValPayment, computedWeightCharge, dueCarrierPrepaid, dueAgentPrepaid, valuationChargePrepaid, taxPrepaid]);

  const computedTotalCollect = useMemo(() => {
    if (rateChargeType === 'as_agreed') return 0;
    const wc = wtValPayment === 'COLL' ? computedWeightCharge : 0;
    const carrier = Number(dueCarrierCollect) || 0;
    const agent = Number(dueAgentCollect) || 0;
    const val = Number(valuationChargeCollect) || 0;
    const tax = Number(taxCollect) || 0;
    return Math.round((wc + carrier + agent + val + tax) * 100) / 100;
  }, [rateChargeType, wtValPayment, computedWeightCharge, dueCarrierCollect, dueAgentCollect, valuationChargeCollect, taxCollect]);

  const handleCalcFs = (ratePerKg: number) => {
    const fs = Math.round(chargeableWeight * ratePerKg * 100) / 100;
    setDueCarrierPrepaid(fs);
    setOtherChargesLine1(`FS: ${ratePerKg} X KILO`);
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // CONSTRUCCIÓN DEL OBJETO ACTUAL
  // ─────────────────────────────────────────────────────────────────────────────
  const getCurrentAwbObject = useCallback((): AirWaybill => {
    const code = airlineCode.trim();
    const num = awbNumber.trim();
    const full = `${code}-${num}`;

    return {
      id: id || `awb-${Date.now()}`,
      do_number: doNumber,
      airline_code: code,
      awb_number: num,
      full_awb_number: full,
      airline_name: airlineName,
      status: status || 'borrador',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),

      shipper_name: shipperName,
      shipper_nit: shipperNit,
      shipper_address: shipperAddress,
      shipper_phone: shipperPhone,
      shipper_city_country: shipperCityCountry,
      shipper_email: shipperEmail,
      shipper_account_no: shipperAccountNo,

      consignee_name: consigneeName,
      consignee_tax_id: consigneeTaxId,
      consignee_address: consigneeAddress,
      consignee_phone: consigneePhone,
      consignee_city_country: consigneeCityCountry,
      consignee_email: consigneeEmail,
      consignee_account_no: consigneeAccountNo,

      agent_name: agentName,
      agent_nit: agentNit,
      agent_city_country: agentCityCountry,
      agent_iata_code: agentIataCode,
      agent_account_no: agentAccountNo,

      origin_city: originCity,
      origin_airport_code: originAirportCode.toUpperCase(),
      dest_airport_code: destAirportCode.toUpperCase(),
      first_carrier_acronym: Airline,
      to_2nd: to2nd,
      by_2nd: by2nd,
      to_3rd: to3rd,
      by_3rd: by3rd,
      dest_city: destCity,
      flight_number: flightNumber,
      flight_date: flightDate,

      currency,
      chgs_code: chgsCode,
      wt_val_payment: wtValPayment,
      other_payment: otherPayment,
      declared_value_carriage: declaredValueCarriage,
      declared_value_customs: declaredValueCustoms,
      amount_insurance: amountInsurance,
      handling_information: handlingInformation,
      trm,
      accounting_information: accountingInfo,

      cargo: {
        pieces: Number(pieces) || 0,
        gross_weight: Number(grossWeight) || 0,
        weight_unit: weightUnit,
        length_cm: lengthCm || undefined,
        width_cm: widthCm || undefined,
        height_cm: heightCm || undefined,
        volumetric_weight: computedVolumetricWeight || undefined,
        chargeable_weight: chargeableWeight,
        rate_class: rateClass,
        commodity_item_no: commodityItemNo,
        rate_charge_type: rateChargeType,
        rate_charge_value: rateChargeType === 'numeric' ? rateChargeValue : undefined,
        rate_charge_display: rateChargeType === 'as_agreed' ? 'AS AGREED' : rateChargeType === 'numeric' ? String(rateChargeValue) : '',
        total_charge_display: rateChargeType === 'as_agreed' ? 'AS AGREED' : rateChargeType === 'numeric' ? computedWeightCharge.toFixed(2) : '',
        nature_and_quantity: natureAndQuantity,
      },

      other_charges_line1: otherChargesLine1,
      other_charges_line2: otherChargesLine2,
      other_charges_line3: otherChargesLine3,
      due_agent_prepaid: Number(dueAgentPrepaid) || 0,
      due_agent_collect: Number(dueAgentCollect) || 0,
      due_carrier_prepaid: Number(dueCarrierPrepaid) || 0,
      due_carrier_collect: Number(dueCarrierCollect) || 0,
      valuation_charge_prepaid: Number(valuationChargePrepaid) || 0,
      valuation_charge_collect: Number(valuationChargeCollect) || 0,
      tax_prepaid: Number(taxPrepaid) || 0,
      tax_collect: Number(taxCollect) || 0,
      total_prepaid: computedTotalPrepaid,
      total_collect: computedTotalCollect,

      shipper_certification: shipperCert,
      executed_date: executedDate,
      executed_place: executedPlace,
      carrier_signature: carrierSignature,

      hawbs,
    };
  }, [
    id, doNumber, airlineCode, awbNumber, airlineName, status,
    shipperName, shipperNit, shipperAddress, shipperPhone, shipperCityCountry, shipperEmail, shipperAccountNo,
    consigneeName, consigneeTaxId, consigneeAddress, consigneePhone, consigneeCityCountry, consigneeEmail, consigneeAccountNo,
    agentName, agentNit, agentCityCountry, agentIataCode, agentAccountNo,
    originCity, originAirportCode, destAirportCode, Airline, to2nd, by2nd, to3rd, by3rd, destCity, flightNumber, flightDate,
    currency, chgsCode, wtValPayment, otherPayment, declaredValueCarriage, declaredValueCustoms, amountInsurance, handlingInformation, trm, accountingInfo,
    pieces, grossWeight, weightUnit, lengthCm, widthCm, heightCm, computedVolumetricWeight, chargeableWeight, rateClass, commodityItemNo, rateChargeType, rateChargeValue, computedWeightCharge, natureAndQuantity,
    otherChargesLine1, otherChargesLine2, otherChargesLine3, dueAgentPrepaid, dueAgentCollect, dueCarrierPrepaid, dueCarrierCollect, valuationChargePrepaid, valuationChargeCollect, taxPrepaid, taxCollect, computedTotalPrepaid, computedTotalCollect,
    shipperCert, executedDate, executedPlace, carrierSignature, hawbs,
  ]);

  // ─────────────────────────────────────────────────────────────────────────────
  // AUTO-SAVE DRAFT (Solo tras cambios reales del usuario, con debounce)
  // ─────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (editId || !isInitialized || isSubmittedRef.current) return;
    const current = getCurrentAwbObject();
    const { created_at: _c, updated_at: _u, ...comparable } = current;
    const serialized = JSON.stringify(comparable);
    if (initialSnapshotRef.current === null) {
      initialSnapshotRef.current = serialized;
      return;
    }
    if (serialized === initialSnapshotRef.current) return;

    const hasUserInput = Boolean(
      doNumber.trim() ||
      airlineCode.trim() ||
      awbNumber.trim() ||
      airlineName.trim() ||
      shipperName.trim() ||
      consigneeName.trim() ||
      agentName.trim() ||
      originCity.trim() ||
      destCity.trim() ||
      flightNumber.trim() ||
      natureAndQuantity.trim() ||
      hawbs.length > 0
    );
    if (!hasUserInput) return;

    if (pendingDraft) setPendingDraft(null);

    const timer = setTimeout(() => {
      if (isSubmittedRef.current) return;
      const savedAt = DraftStorage.saveDraft(draftKey, current);
      if (savedAt) setLastSavedDraft(DraftStorage.formatSavedTime(savedAt));
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    editId,
    isInitialized,
    getCurrentAwbObject,
    draftKey,
    doNumber,
    airlineCode,
    awbNumber,
    airlineName,
    shipperName,
    consigneeName,
    agentName,
    originCity,
    destCity,
    flightNumber,
    natureAndQuantity,
    hawbs.length,
  ]);

  // Protección ante cierre accidental de pestaña
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (awbNumber.trim()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [awbNumber]);

  // ─────────────────────────────────────────────────────────────────────────────
  // CARGA INICIAL & RECUPERACIÓN DE BORRADOR
  // ─────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      // 1. Cargar terceros
      try {
        const parties = await ThirdPartyService.getThirdParties();
        setThirdParties(parties);
      } catch (err) {
        console.error('Error cargando terceros:', err);
      }

      // 2. Cargar operaciones aéreas activas de tráfico para autollenado rápido
      try {
        const { data: ships } = await supabase
          .from('shipments')
          .select('id, do_number, origin, destination, carrier, exporter, consignee, air_waybill, flight_vessel, container_number, incoterm, cargo_type, etd, eta, atd, ata, status, shipment_type')
          .order('created_at', { ascending: false })
          .limit(30);
        if (ships) setAvailableShipments(ships as unknown as Shipment[]);
      } catch (err) {
        console.error('Error cargando tráficos:', err);
      }

      // 3. Modo Opt-In: detectar borrador guardado sin sobreescribir el formulario limpio
      if (!editId && !shipmentId) {
        const draft = DraftStorage.getDraft<AirWaybill>(draftKey);
        const hasDraftData = Boolean(
          draft?.data &&
          (draft.data.awb_number ||
            draft.data.do_number ||
            draft.data.shipper_name ||
            draft.data.consignee_name ||
            draft.data.cargo?.nature_and_quantity)
        );
        if (draft && hasDraftData) {
          setPendingDraft(draft);
        } else if (draft) {
          DraftStorage.clearDraft(draftKey);
        }
      }

      // 4. Edición de AWB existente
      if (editId) {
        const existing = await AwbService.getAwbById(editId);
        if (existing) {
          applyAwbData(existing);
          setIsInitialized(true);
          return;
        }
      }

      // 5. Prellenado desde tráfico
      if (shipmentId) {
        try {
          const { data: ship } = await supabase
            .from('shipments')
            .select('id, do_number, origin, destination, carrier, exporter, consignee, air_waybill, flight_vessel, container_number, incoterm, cargo_type, etd, eta, atd, ata, status, shipment_type')
            .eq('id', shipmentId)
            .single();

          if (ship) {
            handleApplyShipment(ship as unknown as Shipment);
          }
        } catch (err) {
          console.error('Error prellenando desde tráfico:', err);
        }
      }
      setIsInitialized(true);
    };

    init();
  }, [editId, shipmentId, draftKey]);

  const applyAwbData = (data: AirWaybill) => {
    setId(data.id || '');
    setDoNumber(data.do_number || '');
    setAirlineCode(data.airline_code || '');
    setAwbNumber(data.awb_number || '');
    setAirlineName(data.airline_name || '');
    setStatus(data.status || ('' as any));

    setShipperName(data.shipper_name || '');
    setShipperNit(data.shipper_nit || '');
    setShipperAddress(data.shipper_address || '');
    setShipperPhone(data.shipper_phone || '');
    setShipperCityCountry(data.shipper_city_country || '');
    setShipperEmail(data.shipper_email || '');
    setShipperAccountNo(data.shipper_account_no || '');

    setConsigneeName(data.consignee_name || '');
    setConsigneeTaxId(data.consignee_tax_id || '');
    setConsigneeAddress(data.consignee_address || '');
    setConsigneePhone(data.consignee_phone || '');
    setConsigneeCityCountry(data.consignee_city_country || '');
    setConsigneeEmail(data.consignee_email || '');
    setConsigneeAccountNo(data.consignee_account_no || '');

    setAgentName(data.agent_name || '');
    setAgentNit(data.agent_nit || '');
    setAgentCityCountry(data.agent_city_country || '');
    setAgentIataCode(data.agent_iata_code || '');
    setAgentAccountNo(data.agent_account_no || '');

    setOriginCity(data.origin_city || '');
    setOriginAirportCode(data.origin_airport_code || '');
    setDestAirportCode(data.dest_airport_code || '');
    setAirline(data.first_carrier_acronym || '');
    setTo2nd(data.to_2nd || '');
    setBy2nd(data.by_2nd || '');
    setTo3rd(data.to_3rd || '');
    setBy3rd(data.by_3rd || '');
    setDestCity(data.dest_city || '');
    setFlightNumber(data.flight_number || '');
    setFlightDate(data.flight_date || '');

    setCurrency(data.currency || '');
    setChgsCode(data.chgs_code || '');
    setWtValPayment(data.wt_val_payment || ('' as any));
    setOtherPayment(data.other_payment || ('' as any));
    setDeclaredValueCarriage(data.declared_value_carriage || '');
    setDeclaredValueCustoms(data.declared_value_customs || '');
    setAmountInsurance(data.amount_insurance || '');
    setHandlingInformation(data.handling_information || '');
    setTrm(data.trm || undefined);
    setAccountingInfo(data.accounting_information || '');

    if (data.cargo) {
      setPieces(data.cargo.pieces || undefined);
      setGrossWeight(data.cargo.gross_weight || undefined);
      setWeightUnit(data.cargo.weight_unit || ('' as any));
      setLengthCm(data.cargo.length_cm || 0);
      setWidthCm(data.cargo.width_cm || 0);
      setHeightCm(data.cargo.height_cm || 0);
      setRateClass(data.cargo.rate_class || '');
      setCommodityItemNo(data.cargo.commodity_item_no || '');
      setRateChargeType(data.cargo.rate_charge_type || '');
      setRateChargeValue(data.cargo.rate_charge_value || 0);
      setNatureAndQuantity(data.cargo.nature_and_quantity || '');
    }

    setOtherChargesLine1(data.other_charges_line1 || '');
    setOtherChargesLine2(data.other_charges_line2 || '');
    setOtherChargesLine3(data.other_charges_line3 || '');
    setDueCarrierPrepaid(data.due_carrier_prepaid || 0);
    setDueCarrierCollect(data.due_carrier_collect || 0);
    setDueAgentPrepaid(data.due_agent_prepaid || 0);
    setDueAgentCollect(data.due_agent_collect || 0);
    setValuationChargePrepaid(data.valuation_charge_prepaid || 0);
    setValuationChargeCollect(data.valuation_charge_collect || 0);
    setTaxPrepaid(data.tax_prepaid || 0);
    setTaxCollect(data.tax_collect || 0);

    setShipperCert(data.shipper_certification || '');
    setExecutedDate(data.executed_date || '');
    setExecutedPlace(data.executed_place || '');
    setCarrierSignature(data.carrier_signature || '');

    setHawbs(data.hawbs || []);
  };

  const handleApplyShipment = (ship: Shipment) => {
    setDoNumber(ship.do_number || '');
    if (ship.origin) {
      setOriginCity(ship.origin);
      const iataMatch = ship.origin.match(/\(([A-Za-z]{3})\)/) || ship.origin.match(/\b([A-Za-z]{3})\b/);
      if (iataMatch) setOriginAirportCode(iataMatch[1].toUpperCase());
    }
    if (ship.destination) {
      setDestCity(ship.destination);
      const iataMatch = ship.destination.match(/\(([A-Za-z]{3})\)/) || ship.destination.match(/\b([A-Za-z]{3})\b/);
      if (iataMatch) setDestAirportCode(iataMatch[1].toUpperCase());
    }
    if (ship.carrier) {
      setAirlineName(ship.carrier);
      setAirline(ship.carrier.substring(0, 3).toUpperCase());
    }
    if (ship.flight_vessel) {
      setFlightNumber(ship.flight_vessel);
    }
    const flightDateVal = ship.etd || ship.atd;
    if (flightDateVal) {
      setFlightDate(flightDateVal.split('T')[0]);
    }
    const anyShip = ship as any;
    if (anyShip.total_weight) setGrossWeight(Number(anyShip.total_weight));
    if (anyShip.total_pieces) setPieces(Number(anyShip.total_pieces));

    if (ship.exporter) {
      setShipperName(ship.exporter);
      const tp = thirdParties.find(
        (p) =>
          p.razon_social.toLowerCase().trim() === ship.exporter?.toLowerCase().trim() ||
          ship.exporter?.toLowerCase().includes(p.razon_social.toLowerCase().trim())
      );
      if (tp) {
        if (tp.direccion) setShipperAddress(tp.direccion);
        if (tp.telefono) setShipperPhone(tp.telefono);
        if (tp.identificacion) setShipperNit(tp.identificacion + (tp.dv ? `-${tp.dv}` : ''));
        if (tp.ciudad && tp.pais) setShipperCityCountry(`${tp.ciudad}, ${tp.pais}`);
        if (tp.email || tp.correo_fe) setShipperEmail(tp.email || tp.correo_fe || '');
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
        if (tp.telefono) setConsigneePhone(tp.telefono);
        if (tp.identificacion) setConsigneeTaxId(tp.identificacion + (tp.dv ? `-${tp.dv}` : ''));
        if (tp.ciudad && tp.pais) setConsigneeCityCountry(`${tp.ciudad}, ${tp.pais}`);
        if (tp.email || tp.correo_fe) setConsigneeEmail(tp.email || tp.correo_fe || '');
      }
    }

    const awbRef = ship.air_waybill || anyShip.booking_number;
    if (awbRef) {
      const parts = awbRef.split('-');
      if (parts.length === 2) {
        setAirlineCode(parts[0].trim());
        setAwbNumber(parts[1].trim());
      } else {
        setAwbNumber(awbRef.trim());
      }
    }

    if (ship.cargo_type) {
      setNatureAndQuantity(ship.cargo_type);
    }

    if (ship.incoterm) {
      const inc = ship.incoterm.toUpperCase();
      if (['FOB', 'EXW', 'FCA', 'FAS'].includes(inc)) {
        setChgsCode('CC');
      } else if (['CIF', 'CFR', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP'].includes(inc)) {
        setChgsCode('PP');
      }
    }

    setFeedbackMsg({ type: 'success', text: `${STRINGS.awb.prefilledFromShipment} ${ship.do_number}.` });
  };

  const handleRestoreDraft = () => {
    if (!pendingDraft?.data) return;
    applyAwbData(pendingDraft.data);
    setLastSavedDraft(DraftStorage.formatSavedTime(pendingDraft.savedAt));
    setPendingDraft(null);
    setDraftNotice(STRINGS.common.draftRestored);
    initialSnapshotRef.current = null;
  };

  const handleDiscardDraft = () => {
    const wasRestored = Boolean(draftNotice);
    DraftStorage.clearDraft(draftKey);
    setPendingDraft(null);
    setDraftNotice(null);
    setLastSavedDraft(null);
    if (wasRestored) {
      window.location.reload();
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // MANEJO DE PASOS (STEPPER & ESTADO INTERMEDIO ESTÉTICO)
  // ─────────────────────────────────────────────────────────────────────────────
  const isStepComplete = useCallback(
    (step: number): boolean => {
      switch (step) {
        case 1:
          return Boolean(
            awbNumber.trim() &&
            airlineCode.trim() &&
            airlineName.trim() &&
            shipperName.trim() &&
            consigneeName.trim() &&
            agentName.trim()
          );
        case 2:
          return Boolean(
            originAirportCode.trim() &&
            destAirportCode.trim() &&
            currency.trim() &&
            flightNumber.trim() &&
            flightDate.trim()
          );
        case 3:
          return Boolean(
            Number(pieces) > 0 &&
            Number(grossWeight) > 0 &&
            Number(chargeableWeight) > 0 &&
            natureAndQuantity.trim() &&
            (rateChargeType === 'as_agreed' || Number(rateChargeValue) > 0)
          );
        case 4:
          return Boolean(
            carrierSignature.trim() &&
            executedDate.trim() &&
            executedPlace.trim() &&
            (hawbs.length === 0 ||
              hawbs.every(
                (h) =>
                  Boolean(h.hawb_number?.trim()) &&
                  Boolean(h.shipper_name?.trim()) &&
                  Boolean(h.consignee_name?.trim()) &&
                  (Number(h.gross_weight) || 0) > 0 &&
                  (Number(h.pieces) || 0) > 0
              ))
          );
        default:
          return false;
      }
    },
    [
      awbNumber,
      airlineCode,
      airlineName,
      shipperName,
      consigneeName,
      agentName,
      originAirportCode,
      destAirportCode,
      currency,
      flightNumber,
      flightDate,
      pieces,
      grossWeight,
      chargeableWeight,
      natureAndQuantity,
      rateChargeType,
      rateChargeValue,
      carrierSignature,
      executedDate,
      executedPlace,
      hawbs,
    ]
  );

  const handleNextStep = () => {
    setFeedbackMsg(null);
    setCurrentStep((prev) => Math.min(prev + 1, totalSteps));
  };

  const handlePrevStep = () => {
    setFeedbackMsg(null);
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // GUARDAR & EXPORTAR
  // ─────────────────────────────────────────────────────────────────────────────
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!awbNumber.trim()) {
      setFeedbackMsg({ type: 'error', text: STRINGS.awb.alertAwbNumberRequired });
      setCurrentStep(1);
      return;
    }

    setSaving(true);
    setFeedbackMsg(null);

    try {
      const current = getCurrentAwbObject();
      const saved = await AwbService.saveAwb(current);
      isSubmittedRef.current = true;
      setId(saved.id);
      DraftStorage.clearDraft(draftKey);
      setPendingDraft(null);
      setDraftNotice(null);
      setLastSavedDraft(null);
      setFeedbackMsg({ type: 'success', text: `${STRINGS.awb.alertAwbSavedPrefix} ${saved.full_awb_number} ${STRINGS.awb.alertAwbSavedSuffix}` });
    } catch (err: any) {
      isSubmittedRef.current = false;
      setFeedbackMsg({ type: 'error', text: `${STRINGS.common.errorSaving}: ${err.message || STRINGS.common.unknownError}` });
    } finally {
      setSaving(false);
    }
  };

  const handleExportExcel = () => {
    const current = getCurrentAwbObject();
    exportAwbToExcel(current, selectedCopy || 'ORIGINAL 3 (FOR SHIPPER)');
  };

  const handlePrintPdf = () => {
    const current = getCurrentAwbObject();
    const copyToUse = selectedCopy || 'ORIGINAL 3 (FOR SHIPPER)';
    const html = buildAwbHtml(current, null, copyToUse);
    const title = copyToUse === 'all'
      ? `AWB_${current.full_awb_number}_JUEGO_COMPLETO`
      : `AWB_${current.full_awb_number}`;
    printHtml(html, { title, orientation: 'portrait' });
  };

  const previewHtmlContent = useMemo(() => {
    if (!showPreviewModal) return '';
    const current = getCurrentAwbObject();
    return buildAwbHtml(current, null, selectedCopy || 'ORIGINAL 3 (FOR SHIPPER)');
  }, [showPreviewModal, selectedCopy, getCurrentAwbObject]);

  const handleDeleteCurrent = async () => {
    if (!editId) return;
    if (!confirm(STRINGS.awb.confirmDeleteAwb)) return;
    await AwbService.deleteAwb(editId);
    navigate('/awb');
  };

  // Guías Hijas helpers
  const handleAddHawb = () => {
    const newHawb: HouseAwb = {
      id: `hawb-${Date.now()}`,
      hawb_number: '',
      shipper_name: '',
      shipper_nit: '',
      shipper_address: '',
      shipper_phone: '',
      shipper_city_country: '',
      consignee_name: '',
      consignee_tax_id: '',
      consignee_address: '',
      consignee_phone: '',
      consignee_city_country: '',
      handling_information: '',
      pieces: 0,
      gross_weight: 0,
      weight_unit: 'k',
      chargeable_weight: 0,
      rate_charge_display: '',
      total_charge_display: '',
      nature_and_quantity: '',
      weight_charge_display: '',
      total_charges_display: '',
    };
    setHawbs([...hawbs, newHawb]);
  };

  const handleRemoveHawb = (hawbId: string) => {
    setHawbs(hawbs.filter((h) => h.id !== hawbId));
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <button
            onClick={() => navigate('/awb')}
            className="erp-btn-secondary p-2 shrink-0 mt-0.5 sm:mt-0"
            aria-label={STRINGS.awb.backToListTooltip}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="erp-page-title truncate whitespace-normal sm:whitespace-nowrap flex items-center gap-2">
              <Plane className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 text-[#ff6600]" />
              <span className="truncate">
                {editId ? `${STRINGS.awb.editAwb} ${airlineCode}-${awbNumber}` : STRINGS.awb.newAwb}
              </span>
            </h1>
            <p className="erp-page-subtitle max-w-2xl">
              {STRINGS.awb.subtitle}
            </p>
          </div>
        </div>

        {/* DRAFT ALERT / AUTO-SAVE INDICATOR */}
        <DraftNoticeBanner
          lastSavedAt={lastSavedDraft}
          pendingDraftSavedAt={pendingDraft ? DraftStorage.formatSavedTime(pendingDraft.savedAt) : null}
          onRestore={handleRestoreDraft}
          draftNotice={draftNotice}
          onDiscard={handleDiscardDraft}
          className="lg:w-auto shrink-0"
        />
      </div>

      {feedbackMsg && (
        <div
          className={`p-4 rounded-xl flex items-start gap-3 text-xs font-semibold ${
            feedbackMsg.type === 'error' ? 'erp-badge-danger w-full justify-start' : 'erp-badge-emerald w-full justify-start'
          }`}
        >
          {feedbackMsg.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{feedbackMsg.text}</span>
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

      {/* FORM BODY */}
      <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="space-y-6">
        {/* ========================================================================= */}
        {/* PASO 1: IDENTIFICACIÓN & PARTES (GUÍA MASTER)                             */}
        {/* ========================================================================= */}
        {currentStep === 1 && (
          <div className="space-y-5 animate-fade-in">
            {/* 1. Número de Guía Aérea */}
            <div className="erp-card p-5 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px]">1</span>
                {STRINGS.awb.masterAwbNumberTitle}
              </h3>

              {/* SELECTOR DE OPERACIÓN PARA AUTOCOMPLETAR LA GUÍA AÉREA */}
              <TrafficPrefillCard
                shipments={availableShipments}
                selectedDo={doNumber}
                onSelectShipment={handleApplyShipment}
                defaultCarrierText={STRINGS.common.transportAir}
              />

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.iataCarrierCodeLabel}</label>
                  <input
                    type="text"
                    value={airlineCode}
                    onChange={(e) => setAirlineCode(e.target.value)}
                    placeholder="729"
                    maxLength={3}
                    required
                    className="erp-input font-mono font-bold"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="erp-label">{STRINGS.awb.awbNumber}</label>
                  <input
                    type="text"
                    value={awbNumber}
                    onChange={(e) => setAwbNumber(e.target.value)}
                    placeholder="45241232"
                    required
                    className="erp-input font-mono font-bold text-sm"
                  />
                </div>

                <div className="sm:col-span-5">
                  <label className="erp-label">{STRINGS.awb.airlineName}</label>
                  <input
                    type="text"
                    value={airlineName}
                    onChange={(e) => setAirlineName(e.target.value)}
                    placeholder={STRINGS.awb.airlinePlaceholder}
                    required
                    className="erp-input"
                  />
                </div>

                <div className="sm:col-span-6 lg:col-span-3">
                  <label className="erp-label">{STRINGS.common.doNumber}</label>
                  <input
                    type="text"
                    value={doNumber}
                    onChange={(e) => setDoNumber(e.target.value)}
                    placeholder={STRINGS.awb.placeholderDoExample}
                    className="erp-input font-mono"
                  />
                </div>

                <div className="sm:col-span-6 lg:col-span-3">
                  <label className="erp-label">{STRINGS.common.status}</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="erp-select font-bold"
                  >
                    <option value=""></option>
                    <option value="borrador">{STRINGS.common.statusDraft}</option>
                    <option value="emitida">{STRINGS.awb.statusIssued}</option>
                    <option value="anulada">{STRINGS.awb.statusVoided}</option>
                  </select>
                </div>

                <div className="sm:col-span-6 lg:col-span-3">
                  <label className="erp-label">{STRINGS.awb.copyLabel}</label>
                  <select
                    value={selectedCopy}
                    onChange={(e) => setSelectedCopy(e.target.value)}
                    className="erp-select font-semibold truncate"
                    title={STRINGS.awb.copySelectorTooltip}
                  >
                    <option value=""></option>
                    <option value="ORIGINAL 1 (FOR ISSUING CARRIER)">{STRINGS.awb.copyOriginal1}</option>
                    <option value="ORIGINAL 2 (FOR CONSIGNEE/RECEIVER)">{STRINGS.awb.copyOriginal2}</option>
                    <option value="ORIGINAL 3 (FOR SHIPPER)">{STRINGS.awb.copyOriginal3}</option>
                    <option value="ORIGINAL 4 (A DELIVERY RECEIPT)">{STRINGS.awb.copyOriginal4}</option>
                    <option value="COPY 5 (FOR VARIOUS PROPOUSE)">{STRINGS.awb.copy5}</option>
                    <option value="COPY 6 (FOR VARIOUS PROPOUSE)">{STRINGS.awb.copy6}</option>
                    <option value="COPY 7 (FOR VARIOUS PROPOUSE)">{STRINGS.awb.copy7}</option>
                    <option value="COPY 8 (FOR VARIOUS PROPOUSE)">{STRINGS.awb.copy8}</option>
                    <option value="all">{STRINGS.awb.copyAll}</option>
                  </select>
                </div>

                <div className="sm:col-span-6 lg:col-span-3 flex items-center p-2.5 rounded-lg bg-surface-raised border mt-auto" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <span className="text-[10px] font-bold text-muted block uppercase">{STRINGS.awb.masterAwbDocLabel}</span>
                    <span className="font-mono text-sm font-bold text-[#ff6600]">
                      {airlineCode || '---'} - {awbNumber || '--------'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* 2. Información del Remitente */}
              <div className="erp-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">2</span>
                    <span className="truncate">{STRINGS.common.shipperInfoTitle}</span>
                  </h3>
                  {thirdParties.length > 0 && (
                    <select
                      onChange={(e) => {
                        const p = thirdParties.find((t) => t.id === e.target.value);
                        if (p) {
                          setShipperName(p.razon_social);
                          setShipperNit(p.identificacion + (p.dv ? `-${p.dv}` : ''));
                          setShipperAddress(p.direccion);
                          setShipperPhone(p.telefono);
                          setShipperCityCountry(`${p.ciudad}, ${p.pais}`);
                          setShipperEmail(p.email || '');
                        }
                      }}
                      className="erp-select text-[11px] py-1 px-2.5 w-full xl:w-auto xl:max-w-[170px] shrink-0"
                      defaultValue=""
                    >
                      <option value="" disabled>{STRINGS.common.selectThirdParty}</option>
                      {thirdParties.map((tp) => (
                        <option key={tp.id} value={tp.id}>{tp.razon_social}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="erp-label">{STRINGS.common.shipperLabel} *</label>
                  <input
                    type="text"
                    value={shipperName}
                    onChange={(e) => setShipperName(e.target.value)}
                    required
                    className="erp-input text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="erp-label">{STRINGS.common.nit}</label>
                    <input
                      type="text"
                      value={shipperNit}
                      onChange={(e) => setShipperNit(e.target.value)}
                      className="erp-input text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="erp-label">{STRINGS.common.phone}</label>
                    <input
                      type="text"
                      value={shipperPhone}
                      onChange={(e) => setShipperPhone(e.target.value)}
                      className="erp-input text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="erp-label">{STRINGS.common.address}</label>
                  <input
                    type="text"
                    value={shipperAddress}
                    onChange={(e) => setShipperAddress(e.target.value)}
                    className="erp-input text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="erp-label">{STRINGS.awb.fieldCityCountryLabel}</label>
                    <input
                      type="text"
                      value={shipperCityCountry}
                      onChange={(e) => setShipperCityCountry(e.target.value)}
                      className="erp-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="erp-label">{STRINGS.common.email}</label>
                    <input
                      type="email"
                      value={shipperEmail}
                      onChange={(e) => setShipperEmail(e.target.value)}
                      className="erp-input text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Información del Consignatario */}
              <div className="erp-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px] shrink-0">3</span>
                    <span className="truncate">{STRINGS.common.consigneeInfoTitle}</span>
                  </h3>
                  {thirdParties.length > 0 && (
                    <select
                      onChange={(e) => {
                        const p = thirdParties.find((t) => t.id === e.target.value);
                        if (p) {
                          setConsigneeName(p.razon_social);
                          setConsigneeTaxId(p.identificacion);
                          setConsigneeAddress(p.direccion);
                          setConsigneePhone(p.telefono);
                          setConsigneeCityCountry(`${p.ciudad}, ${p.pais}`);
                          setConsigneeEmail(p.email || '');
                        }
                      }}
                      className="erp-select text-[11px] py-1 px-2.5 w-full xl:w-auto xl:max-w-[170px] shrink-0"
                      defaultValue=""
                    >
                      <option value="" disabled>{STRINGS.common.selectThirdParty}</option>
                      {thirdParties.map((tp) => (
                        <option key={tp.id} value={tp.id}>{tp.razon_social}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="erp-label">{STRINGS.common.consigneeLabel} *</label>
                  <input
                    type="text"
                    value={consigneeName}
                    onChange={(e) => setConsigneeName(e.target.value)}
                    placeholder={STRINGS.awb.placeholderLinkGl}
                    required
                    className="erp-input text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="erp-label">{STRINGS.common.nit}</label>
                    <input
                      type="text"
                      value={consigneeTaxId}
                      onChange={(e) => setConsigneeTaxId(e.target.value)}
                      className="erp-input text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="erp-label">{STRINGS.common.phone}</label>
                    <input
                      type="text"
                      value={consigneePhone}
                      onChange={(e) => setConsigneePhone(e.target.value)}
                      className="erp-input text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="erp-label">{STRINGS.common.address}</label>
                  <input
                    type="text"
                    value={consigneeAddress}
                    onChange={(e) => setConsigneeAddress(e.target.value)}
                    className="erp-input text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="erp-label">{STRINGS.awb.fieldCityCountryLabel}</label>
                    <input
                      type="text"
                      value={consigneeCityCountry}
                      onChange={(e) => setConsigneeCityCountry(e.target.value)}
                      className="erp-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="erp-label">{STRINGS.common.email}</label>
                    <input
                      type="email"
                      value={consigneeEmail}
                      onChange={(e) => setConsigneeEmail(e.target.value)}
                      className="erp-input text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Información de Transportador / Agente */}
              <div className="erp-card p-5 space-y-3 md:col-span-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px]">4</span>
                  {STRINGS.awb.agentInfoTitle}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="erp-label">{STRINGS.awb.fieldNameLabel}</label>
                    <input
                      type="text"
                      value={agentName}
                      onChange={(e) => setAgentName(e.target.value)}
                      className="erp-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="erp-label">{STRINGS.common.nit}</label>
                    <input
                      type="text"
                      value={agentNit}
                      onChange={(e) => setAgentNit(e.target.value)}
                      className="erp-input text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="erp-label">{STRINGS.awb.iataCarrierCodeLabel}</label>
                    <input
                      type="text"
                      value={agentIataCode}
                      onChange={(e) => setAgentIataCode(e.target.value)}
                      className="erp-input text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="erp-label">{STRINGS.awb.fieldCityCountryLabel}</label>
                    <input
                      type="text"
                      value={agentCityCountry}
                      onChange={(e) => setAgentCityCountry(e.target.value)}
                      className="erp-input text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PASO 2: RUTA, VUELOS & CONDICIONES IATA                                   */}
        {/* ========================================================================= */}
        {currentStep === 2 && (
          <div className="space-y-5 animate-fade-in">
            {/* 5-8. Rutas y Vuelos */}
            <div className="erp-card p-5 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px]">5</span>
                {STRINGS.awb.routesAndFlightsTitle}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-4">
                  <label className="erp-label">{STRINGS.awb.originCityStepLabel}</label>
                  <input
                    type="text" 
                    placeholder={STRINGS.awb.originCityStepPlaceholder}
                    value={originCity}
                    onChange={(e) => setOriginCity(e.target.value)}
                    className="erp-input text-xs"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="erp-label">{STRINGS.awb.airportCode}</label>
                  <input
                    type="text"
                    value={originAirportCode}
                    onChange={(e) => setOriginAirportCode(e.target.value)}
                    maxLength={3}
                    className="erp-input font-mono font-bold text-center"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="erp-label">{STRINGS.awb.destCodeStepLabel}</label>
                  <input
                    type="text"
                    value={destAirportCode}
                    onChange={(e) => setDestAirportCode(e.target.value)}
                    maxLength={3}
                    className="erp-input font-mono font-bold text-center"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="erp-label">{STRINGS.awb.airline}</label>
                  <input
                    type="text"
                    placeholder={STRINGS.awb.airlinePlaceholder}
                    value={Airline}
                    onChange={(e) => setAirline(e.target.value)}
                    className="erp-input text-xs"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="erp-label">{STRINGS.awb.destCityStepLabel}</label>
                  <input
                    type="text"
                    value={destCity}
                    onChange={(e) => setDestCity(e.target.value)}
                    className="erp-input text-xs"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="erp-label">{STRINGS.awb.flightRequested}</label>
                  <input
                    type="text"
                    value={flightNumber}
                    onChange={(e) => setFlightNumber(e.target.value)}
                    placeholder={STRINGS.awb.placeholderFlightExample}
                    className="erp-input font-mono font-bold text-xs"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="erp-label">{STRINGS.awb.colFlightDate}</label>
                  <input
                    type="date"
                    value={flightDate}
                    onChange={(e) => setFlightDate(e.target.value)}
                    className="erp-input text-xs"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.toSecondAirport}</label>
                  <input
                    type="text"
                    value={to2nd}
                    onChange={(e) => setTo2nd(e.target.value)}
                    placeholder={STRINGS.awb.optionalPlaceholder}
                    className="erp-input font-mono text-xs"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.bySecondCarrier}</label>
                  <input
                    type="text"
                    value={by2nd}
                    onChange={(e) => setBy2nd(e.target.value)}
                    placeholder={STRINGS.awb.optionalPlaceholder}
                    className="erp-input text-xs"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.toThirdAirport}</label>
                  <input
                    type="text"
                    value={to3rd}
                    onChange={(e) => setTo3rd(e.target.value)}
                    placeholder={STRINGS.awb.optionalPlaceholder}
                    className="erp-input font-mono text-xs"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.byThirdCarrier}</label>
                  <input
                    type="text"
                    value={by3rd}
                    onChange={(e) => setBy3rd(e.target.value)}
                    placeholder={STRINGS.awb.optionalPlaceholder}
                    className="erp-input text-xs"
                  />
                </div>
              </div>
            </div>

            {/* 9-15. Condiciones, Moneda y Valores Declarados */}
            <div className="erp-card p-5 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px]">6</span>
                {STRINGS.awb.conditionsCurrencyValuesTitle}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.trmStepLabel}</label>
                  <input
                    type="number"
                    step="0.01"
                    value={trm ?? ''}
                    onChange={(e) => setTrm(e.target.value === '' ? undefined : parseFloat(e.target.value) || 0)}
                    className="erp-input font-mono text-xs"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.currencyStepLabel}</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="erp-select text-xs font-bold"
                  >
                    <option value=""></option>
                    <option value="USD">{STRINGS.awb.usdOption}</option>
                    <option value="COP">{STRINGS.awb.copOption}</option>
                    <option value="EUR">{STRINGS.awb.eurOption}</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.wtValStepLabel}</label>
                  <select
                    value={wtValPayment}
                    onChange={(e) => setWtValPayment(e.target.value as any)}
                    className="erp-select text-xs font-bold"
                  >
                    <option value=""></option>
                    <option value="PPD">{STRINGS.awb.ppdOption}</option>
                    <option value="COLL">{STRINGS.awb.collOption}</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.otherChargesLabel}</label>
                  <select
                    value={otherPayment}
                    onChange={(e) => setOtherPayment(e.target.value as any)}
                    className="erp-select text-xs font-bold"
                  >
                    <option value=""></option>
                    <option value="PPD">{STRINGS.awb.ppdOption}</option>
                    <option value="COLL">{STRINGS.awb.collOption}</option>
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="erp-label">{STRINGS.awb.declaredValueTransport}</label>
                  <input
                    type="text"
                    value={declaredValueCarriage}
                    onChange={(e) => setDeclaredValueCarriage(e.target.value)}
                    className="erp-input font-mono text-center text-xs"
                  />
                  <span className="text-[10px] text-muted">{STRINGS.awb.hintNvd}</span>
                </div>

                <div className="sm:col-span-4">
                  <label className="erp-label">{STRINGS.awb.declaredValueCustoms}</label>
                  <input
                    type="text"
                    value={declaredValueCustoms}
                    onChange={(e) => setDeclaredValueCustoms(e.target.value)}
                    className="erp-input font-mono text-center text-xs"
                  />
                  <span className="text-[10px] text-muted">{STRINGS.awb.hintNcv}</span>
                </div>

                <div className="sm:col-span-4">
                  <label className="erp-label">{STRINGS.awb.insuranceStepLabel}</label>
                  <input
                    type="text"
                    value={amountInsurance}
                    onChange={(e) => setAmountInsurance(e.target.value)}
                    className="erp-input font-mono text-center text-xs"
                  />
                  <span className="text-[10px] text-muted">{STRINGS.awb.hintNil}</span>
                </div>

                <div className="sm:col-span-12">
                  <label className="erp-label">{STRINGS.awb.handlingInfoStepLabel}</label>
                  <input
                    type="text"
                    value={handlingInformation}
                    onChange={(e) => setHandlingInformation(e.target.value)}
                    className="erp-input text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PASO 3: MERCANCÍA, TARIFAS & LIQUIDACIÓN (GUÍA MASTER)                     */}
        {/* ========================================================================= */}
        {currentStep === 3 && (
          <div className="space-y-5 animate-fade-in">
            {/* 16. Información de Envío */}
            <div className="erp-card p-5 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600] flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#ff6600] text-white flex items-center justify-center text-[11px]">7</span>
                <span>{STRINGS.awb.cargoRateStepLabel}</span>
              </h3>
                <span className="text-xs font-mono font-bold text-emerald-500">
                  {chargeableWeight} {weightUnit} {STRINGS.awb.chargeableWeightBadge}
                </span>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.pieces}</label>
                  <input
                    type="number"
                    min="1"
                    value={pieces ?? ''}
                    onChange={(e) => setPieces(e.target.value === '' ? undefined : parseInt(e.target.value) || 0)}
                    required
                    className="erp-input font-mono font-bold text-center"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.grossWeight}</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    value={grossWeight ?? ''}
                    onChange={(e) => setGrossWeight(e.target.value === '' ? undefined : parseFloat(e.target.value) || 0)}
                    required
                    className="erp-input font-mono font-bold"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="erp-label">{STRINGS.awb.weightUnitLabel}</label>
                  <select
                    value={weightUnit}
                    onChange={(e) => setWeightUnit(e.target.value as any)}
                    className="erp-select font-bold"
                  >
                    <option value=""></option>
                    <option value="k">{STRINGS.awb.weightUnitKg}</option>
                    <option value="lb">{STRINGS.awb.weightUnitLb}</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="erp-label">{STRINGS.awb.rateClassLabel}</label>
                  <input
                    type="text"
                    value={rateClass}
                    onChange={(e) => setRateClass(e.target.value)}
                    className="erp-input font-mono font-bold text-center uppercase"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="erp-label">{STRINGS.awb.commodityItemNoLabel}</label>
                  <input
                    type="text"
                    value={commodityItemNo}
                    onChange={(e) => setCommodityItemNo(e.target.value)}
                    placeholder={STRINGS.awb.optionalPlaceholder}
                    className="erp-input font-mono text-xs"
                  />
                </div>

                {/* Calculadora Volumétrica IATA */}
                <div className="sm:col-span-12 p-3.5 rounded-xl border bg-surface-raised space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5 text-[#ff6600]" />
                      {STRINGS.awb.dimensionsTitle}
                    </span>
                    <span className="text-xs text-muted">
                      {STRINGS.awb.volumetricWeightPrefix} <strong>{computedVolumetricWeight} kg</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] text-muted font-semibold block">{STRINGS.awb.lengthCm}</label>
                      <input
                        type="number"
                        placeholder="0"
                        value={lengthCm || ''}
                        onChange={(e) => setLengthCm(parseFloat(e.target.value) || 0)}
                        className="erp-input text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted font-semibold block">{STRINGS.awb.widthCm}</label>
                      <input
                        type="number"
                        placeholder="0"
                        value={widthCm || ''}
                        onChange={(e) => setWidthCm(parseFloat(e.target.value) || 0)}
                        className="erp-input text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted font-semibold block">{STRINGS.awb.heightCm}</label>
                      <input
                        type="number"
                        placeholder="0"
                        value={heightCm || ''}
                        onChange={(e) => setHeightCm(parseFloat(e.target.value) || 0)}
                        className="erp-input text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Tarificación */}
                <div className="sm:col-span-4">
                  <label className="erp-label">{STRINGS.awb.rateChargeTypeLabel}</label>
                  <select
                    value={rateChargeType}
                    onChange={(e) => setRateChargeType(e.target.value as any)}
                    className="erp-select text-xs font-bold"
                  >
                    <option value=""></option>
                    <option value="numeric">{STRINGS.awb.ratePerKiloOption} ({currency || 'USD'}/kg)</option>
                    <option value="as_agreed">{STRINGS.awb.rateChargeAsAgreed}</option>
                  </select>
                </div>

                {rateChargeType === 'numeric' && (
                  <div className="sm:col-span-4">
                    <label className="erp-label">{STRINGS.awb.rateChargePerKgLabel} ({currency}/kg)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={rateChargeValue || ''}
                      onChange={(e) => setRateChargeValue(parseFloat(e.target.value) || 0)}
                      className="erp-input font-mono font-bold"
                    />
                  </div>
                )}

                <div className="sm:col-span-4 flex items-center p-3 rounded-lg bg-surface-raised border mt-auto" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <span className="text-[10px] font-bold text-muted block uppercase">{STRINGS.awb.weightChargeTotal}</span>
                    <span className="font-mono text-sm font-bold text-emerald-500">
                      {rateChargeType === 'as_agreed' ? 'AS AGREED' : `${currency} ${computedWeightCharge.toFixed(2)}`}
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-12">
                  <label className="erp-label">{STRINGS.awb.natureAndQuantityGoods}</label>
                  <textarea
                    rows={4}
                    value={natureAndQuantity}
                    onChange={(e) => setNatureAndQuantity(e.target.value)}
                    className="erp-input font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            {/* 17 y 18. Otros Cargos & Costos */}
            <div className="erp-card p-5 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600]">
                {STRINGS.awb.otherChargesSectionTitle}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-6">
                  <div className="flex items-center justify-between">
                    <label className="erp-label">{STRINGS.awb.otherChargesLabel}</label>
                    <button
                      type="button"
                      onClick={() => handleCalcFs(0.26)}
                      className="text-[10px] text-[#ff6600] underline font-bold"
                    >
                      {STRINGS.awb.calcFsBtn}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={otherChargesLine1}
                    onChange={(e) => setOtherChargesLine1(e.target.value)}
                    placeholder={STRINGS.awb.placeholderFsExample}
                    className="erp-input text-xs font-mono"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.dueCarrierTotal}</label>
                  <input
                    type="number"
                    step="0.01"
                    value={dueCarrierPrepaid || ''}
                    onChange={(e) => setDueCarrierPrepaid(parseFloat(e.target.value) || 0)}
                    className="erp-input font-mono text-xs"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="erp-label">{STRINGS.awb.dueAgentTotal}</label>
                  <input
                    type="number"
                    step="0.01"
                    value={dueAgentPrepaid || ''}
                    onChange={(e) => setDueAgentPrepaid(parseFloat(e.target.value) || 0)}
                    className="erp-input font-mono text-xs"
                  />
                </div>

                {/* 19. Firmas */}
                <div className="sm:col-span-4">
                  <label className="erp-label">{STRINGS.awb.executionPlaceStepLabel}</label>
                  <input
                    type="text"
                    value={executedPlace}
                    onChange={(e) => setExecutedPlace(e.target.value)}
                    className="erp-input text-xs"
                  />
                </div>

                <div className="sm:col-span-8">
                  <label className="erp-label">{STRINGS.awb.carrierSignatureLabel}</label>
                  <textarea
                    rows={2}
                    value={carrierSignature}
                    onChange={(e) => setCarrierSignature(e.target.value)}
                    className="erp-input text-xs font-bold resize-none leading-relaxed"
                  />
                </div>

                {/* Gran Total */}
                <div className="sm:col-span-12 p-4 rounded-xl bg-surface-raised border flex items-center justify-between" style={{ borderColor: 'var(--border-default)' }}>
                  <div>
                    <span className="text-xs font-bold uppercase text-muted">{STRINGS.awb.masterSettlementTotalTitle} ({currency})</span>
                    <span className="text-xl font-mono font-bold block text-[#ff6600]">
                      {rateChargeType === 'as_agreed' ? 'AS AGREED' : `${currency} ${computedTotalPrepaid.toFixed(2)}`}
                    </span>
                  </div>
                  <div className="text-right text-xs text-muted">
                    <span>{STRINGS.awb.paymentModePrefix} <strong>{wtValPayment === 'PPD' ? STRINGS.awb.paymentModePpd : STRINGS.awb.paymentModeColl}</strong></span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PASO 4: GUÍAS HIJAS (CONSOLIDADOS)                                       */}
        {/* ========================================================================= */}
        {currentStep === 4 && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff6600]">
                  {STRINGS.awb.consolidatedHouseAwbsTitle}
                </h3>
                <p className="text-xs text-muted">
                  {STRINGS.awb.consolidatedHouseAwbsDesc}
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddHawb}
                className="erp-btn-primary text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{STRINGS.awb.addHouseAwb}</span>
              </button>
            </div>

            {hawbs.length === 0 ? (
              <div className="erp-card p-8 text-center space-y-2">
                <Layers className="w-8 h-8 mx-auto text-muted opacity-40" />
                <p className="text-xs text-muted font-semibold">
                  {STRINGS.awb.emptyHouseAwbs}
                </p>
                <button
                  type="button"
                  onClick={handleAddHawb}
                  className="erp-btn-secondary text-xs mx-auto"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{STRINGS.awb.addHouseAwb}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {hawbs.map((h, idx) => (
                  <div key={h.id} className="erp-card p-5 space-y-4 relative border-l-4 border-l-[#ff6600]">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="flex items-center gap-2 flex-wrap text-xs font-mono font-bold text-[#ff6600]">
                        <span>{STRINGS.awb.houseAwbDataPrefix} {idx + 1} {STRINGS.awb.houseAwbNumberPrefix}</span>
                        <input
                          type="text"
                          value={h.hawb_number}
                          onChange={(e) => {
                            const updated = [...hawbs];
                            updated[idx].hawb_number = e.target.value;
                            setHawbs(updated);
                          }}
                          className="erp-input w-36 py-0.5 px-2 text-xs font-mono font-bold"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveHawb(h.id)}
                        className="erp-icon-btn text-rose-500 self-end sm:self-auto"
                        title={STRINGS.awb.removeHouseAwb}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Remitente Guía Hija */}
                      <div className="space-y-2">
                        <label className="text-[11px] font-bold uppercase text-muted">{STRINGS.awb.houseAwbShipperTitle}</label>
                        <input
                          type="text"
                          placeholder={STRINGS.awb.houseAwbShipperName}
                          value={h.shipper_name}
                          onChange={(e) => {
                            const updated = [...hawbs];
                            updated[idx].shipper_name = e.target.value;
                            setHawbs(updated);
                          }}
                          className="erp-input text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder={STRINGS.common.nit}
                            value={h.shipper_nit}
                            onChange={(e) => {
                              const updated = [...hawbs];
                              updated[idx].shipper_nit = e.target.value;
                              setHawbs(updated);
                            }}
                            className="erp-input text-xs font-mono"
                          />
                          <input
                            type="text"
                            placeholder={STRINGS.awb.fieldCityCountryLabel}
                            value={h.shipper_city_country}
                            onChange={(e) => {
                              const updated = [...hawbs];
                              updated[idx].shipper_city_country = e.target.value;
                              setHawbs(updated);
                            }}
                            className="erp-input text-xs"
                          />
                        </div>
                      </div>

                      {/* Consignatario Guía Hija */}
                      <div className="space-y-2">
                        <label className="text-[11px] font-bold uppercase text-muted">{STRINGS.awb.houseAwbConsigneeTitle}</label>
                        <input
                          type="text"
                          placeholder={STRINGS.awb.houseAwbConsigneeName}
                          value={h.consignee_name}
                          onChange={(e) => {
                            const updated = [...hawbs];
                            updated[idx].consignee_name = e.target.value;
                            setHawbs(updated);
                          }}
                          className="erp-input text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder={STRINGS.common.nit}
                            value={h.consignee_tax_id}
                            onChange={(e) => {
                              const updated = [...hawbs];
                              updated[idx].consignee_tax_id = e.target.value;
                              setHawbs(updated);
                            }}
                            className="erp-input text-xs font-mono"
                          />
                          <input
                            type="text"
                            placeholder={STRINGS.awb.fieldCityCountryLabel}
                            value={h.consignee_city_country}
                            onChange={(e) => {
                              const updated = [...hawbs];
                              updated[idx].consignee_city_country = e.target.value;
                              setHawbs(updated);
                            }}
                            className="erp-input text-xs"
                          />
                        </div>
                      </div>

                      {/* Carga Guía Hija */}
                      <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="text-[10px] text-muted font-bold block">{STRINGS.awb.houseAwbPiecesTitle}</label>
                          <input
                            type="number"
                            value={h.pieces || ''}
                            onChange={(e) => {
                              const updated = [...hawbs];
                              updated[idx].pieces = parseInt(e.target.value) || 0;
                              setHawbs(updated);
                            }}
                            className="erp-input text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted font-bold block">{STRINGS.awb.grossWeight} (kg)</label>
                          <input
                            type="number"
                            step="0.1"
                            value={h.gross_weight || ''}
                            onChange={(e) => {
                              const updated = [...hawbs];
                              updated[idx].gross_weight = parseFloat(e.target.value) || 0;
                              setHawbs(updated);
                            }}
                            className="erp-input text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted font-bold block">{STRINGS.awb.rateChargeDisplayLabel}</label>
                          <input
                            type="text"
                            value={h.rate_charge_display}
                            onChange={(e) => {
                              const updated = [...hawbs];
                              updated[idx].rate_charge_display = e.target.value;
                              setHawbs(updated);
                            }}
                            className="erp-input text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted font-bold block">{STRINGS.awb.totalDisplayLabel}</label>
                          <input
                            type="text"
                            value={h.total_charge_display}
                            onChange={(e) => {
                              const updated = [...hawbs];
                              updated[idx].total_charge_display = e.target.value;
                              setHawbs(updated);
                            }}
                            className="erp-input text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-[10px] text-muted font-bold block">{STRINGS.awb.natureAndQuantityGoods}</label>
                        <textarea
                          rows={2}
                          value={h.nature_and_quantity}
                          onChange={(e) => {
                            const updated = [...hawbs];
                            updated[idx].nature_and_quantity = e.target.value;
                            setHawbs(updated);
                          }}
                          className="erp-input text-xs font-mono"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* BARRA INFERIOR FLOTANTE DE ACCIONES Y NAVEGACIÓN DE PASOS                 */}
        {/* ========================================================================= */}
        <DocumentDetailToolbar
          onPreview={() => setShowPreviewModal(true)}
          onPrintPdf={handlePrintPdf}
          onExportExcel={handleExportExcel}
          isExportingExcel={isExporting}
          onDelete={editId ? handleDeleteCurrent : undefined}
          onSave={() => handleSave()}
          isSaving={saving}
          stepNavigation={{
            currentStep,
            totalSteps,
            onPrev: handlePrevStep,
            onNext: handleNextStep,
          }}
        />
      </form>

      {/* MODAL DE VISTA PREVIA (IDÉNTICO A BL) */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 backdrop-blur-sm animate-fadeIn">
          <div
            className="erp-card w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
            style={{ background: 'var(--surface-default)' }}
          >
            {/* MODAL HEADER */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 border-b border-[var(--border-default)] shrink-0">
              <div className="flex items-center gap-2">
                <Plane className="w-5 h-5 text-[#ff6600]" />
                <h3 className="font-bold text-sm tracking-wide" style={{ color: 'var(--text-primary)' }}>
                  {STRINGS.common.preview} — {airlineCode ? `${airlineCode}-${awbNumber}` : 'DRAFT'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedCopy}
                  onChange={(e) => setSelectedCopy(e.target.value)}
                  className="erp-select text-xs py-1 px-2.5 w-auto max-w-[200px] sm:max-w-[240px] font-semibold truncate"
                  title={STRINGS.awb.copySelectorTooltip}
                >
                  <option value=""></option>
                  <option value="ORIGINAL 1 (FOR ISSUING CARRIER)">{STRINGS.awb.copyOriginal1}</option>
                  <option value="ORIGINAL 2 (FOR CONSIGNEE/RECEIVER)">{STRINGS.awb.copyOriginal2}</option>
                  <option value="ORIGINAL 3 (FOR SHIPPER)">{STRINGS.awb.copyOriginal3}</option>
                  <option value="ORIGINAL 4 (A DELIVERY RECEIPT)">{STRINGS.awb.copyOriginal4}</option>
                  <option value="COPY 5 (FOR VARIOUS PROPOUSE)">{STRINGS.awb.copy5}</option>
                  <option value="COPY 6 (FOR VARIOUS PROPOUSE)">{STRINGS.awb.copy6}</option>
                  <option value="COPY 7 (FOR VARIOUS PROPOUSE)">{STRINGS.awb.copy7}</option>
                  <option value="COPY 8 (FOR VARIOUS PROPOUSE)">{STRINGS.awb.copy8}</option>
                  <option value="all">{STRINGS.awb.copyAll}</option>
                </select>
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
                  title={STRINGS.common.close}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* MODAL BODY (IFRAME HTML DOCUMENT) */}
            <div className="flex-1 overflow-auto p-2 bg-[#525659] flex items-center justify-center min-h-[480px]">
              <iframe
                title={STRINGS.common.preview}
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
