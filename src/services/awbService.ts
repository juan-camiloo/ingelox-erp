import { supabase } from '../lib/supabase';
import type { AirWaybill } from '../types/awb';

const STORAGE_KEY = 'ingelox_air_waybills';

export const AwbService = {
  async getAwbs(): Promise<AirWaybill[]> {
    try {
      const { data, error } = await supabase
        .from('air_waybills')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        return data.map((d: any) => ({
          ...d,
          status: d.estado || d.status || 'emitida',
        })) as AirWaybill[];
      }
    } catch {}

    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {}
    }

    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as AirWaybill[];
  },

  async getAwbById(id: string): Promise<AirWaybill | null> {
    const list = await this.getAwbs();
    return list.find((a) => a.id === id) || null;
  },

  async saveAwb(awbData: Partial<AirWaybill>): Promise<AirWaybill> {
    const list = await this.getAwbs();
    const nowIso = new Date().toISOString();
    const id = awbData.id || `awb-${Date.now()}`;

    const airlineCode = (awbData.airline_code || '729').trim();
    const awbNum = (awbData.awb_number || '').trim();
    const fullAwb = `${airlineCode}-${awbNum}`;

    const completeAwb: AirWaybill = {
      id,
      do_number: awbData.do_number || '',
      airline_code: airlineCode,
      awb_number: awbNum,
      full_awb_number: fullAwb,
      airline_name: awbData.airline_name || 'Tampa Cargo S.A.S',
      status: awbData.status || 'emitida',
      created_at: awbData.created_at || nowIso,
      updated_at: nowIso,

      shipper_name: awbData.shipper_name || 'INGELOX S.A.S.',
      shipper_nit: awbData.shipper_nit || '900.526.917-1',
      shipper_address: awbData.shipper_address || 'CARRERA 61 No. 100 - 78',
      shipper_phone: awbData.shipper_phone || '(601) 4650855',
      shipper_city_country: awbData.shipper_city_country || 'Bogotá, Colombia C.P. 111211',
      shipper_email: awbData.shipper_email || 'Ingelox@ingelox.com',
      shipper_account_no: awbData.shipper_account_no || '',

      consignee_name: awbData.consignee_name || '',
      consignee_tax_id: awbData.consignee_tax_id || '',
      consignee_address: awbData.consignee_address || '',
      consignee_phone: awbData.consignee_phone || '',
      consignee_city_country: awbData.consignee_city_country || '',
      consignee_email: awbData.consignee_email || '',
      consignee_account_no: awbData.consignee_account_no || '',

      agent_name: awbData.agent_name || 'INGELOX S.A.S.',
      agent_nit: awbData.agent_nit || '900.526.917-1',
      agent_city_country: awbData.agent_city_country || 'Bogotá, Colombia',
      agent_iata_code: awbData.agent_iata_code || '76-1 0215/0003',
      agent_account_no: awbData.agent_account_no || '',

      origin_city: awbData.origin_city || 'Bogota - Colombia',
      origin_airport_code: (awbData.origin_airport_code || 'BOG').toUpperCase(),
      dest_airport_code: (awbData.dest_airport_code || '').toUpperCase(),
      first_carrier_acronym: awbData.first_carrier_acronym || '',
      to_2nd: awbData.to_2nd || '',
      by_2nd: awbData.by_2nd || '',
      to_3rd: awbData.to_3rd || '',
      by_3rd: awbData.by_3rd || '',
      dest_city: awbData.dest_city || '',
      flight_number: awbData.flight_number || '',
      flight_date: awbData.flight_date || '',

      currency: awbData.currency || 'USD',
      chgs_code: awbData.chgs_code || '',
      wt_val_payment: awbData.wt_val_payment || 'PPD',
      other_payment: awbData.other_payment || 'PPD',
      declared_value_carriage: awbData.declared_value_carriage || 'N.V.D.',
      declared_value_customs: awbData.declared_value_customs || 'N.C.V.',
      amount_insurance: awbData.amount_insurance || 'N.I.L.',
      handling_information: awbData.handling_information || 'ATTACHED DOCUMENTS',
      trm: awbData.trm || 0,
      accounting_information: awbData.accounting_information || '',

      cargo: awbData.cargo || {
        pieces: 1,
        gross_weight: 1,
        weight_unit: 'k',
        chargeable_weight: 1,
        rate_class: 'Q',
        rate_charge_type: 'as_agreed',
        rate_charge_display: 'AS AGREED',
        total_charge_display: 'AS AGREED',
        nature_and_quantity: 'GENERAL CARGO',
      },

      other_charges_line1: awbData.other_charges_line1 || '',
      other_charges_line2: awbData.other_charges_line2 || '',
      other_charges_line3: awbData.other_charges_line3 || '',
      due_agent_prepaid: awbData.due_agent_prepaid || 0,
      due_agent_collect: awbData.due_agent_collect || 0,
      due_carrier_prepaid: awbData.due_carrier_prepaid || 0,
      due_carrier_collect: awbData.due_carrier_collect || 0,
      valuation_charge_prepaid: awbData.valuation_charge_prepaid || 0,
      valuation_charge_collect: awbData.valuation_charge_collect || 0,
      tax_prepaid: awbData.tax_prepaid || 0,
      tax_collect: awbData.tax_collect || 0,
      total_prepaid: awbData.total_prepaid || 0,
      total_collect: awbData.total_collect || 0,

      shipper_certification:
        awbData.shipper_certification ||
        'WE CERTIFY TO KNOW THE EXPORTER AND HIS ACTIVITIES LIKE RESPONSIBLE ORGANIZATION / CERTIFICAMOS CONOCER AL EXPORTADOR COMO UNA ENTIDAD SERIA Y RESPONSABLE',
      executed_date: awbData.executed_date || nowIso.split('T')[0],
      executed_place: awbData.executed_place || 'Bogota, Colombia',
      carrier_signature:
        awbData.carrier_signature ||
        'WE CERTIFY TO KNOW THE EXPORTER AND HIS ACTIVITIES LIKE RESPONSIBLE ORGANIZATION / CERTIFICAMOS CONOCER AL EXPORTADOR COMO UNA ENTIDAD SERIA Y RESPONSABLE',

      hawbs: awbData.hawbs || [],
    };

    try {
      await supabase.from('air_waybills').upsert({
        ...completeAwb,
        estado: completeAwb.status || 'emitida',
        status: 'active',
      });
    } catch {}

    const index = list.findIndex((a) => a.id === id);
    if (index >= 0) {
      list[index] = completeAwb;
    } else {
      list.unshift(completeAwb);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return completeAwb;
  },

  async deleteAwb(id: string): Promise<void> {
    try {
      await supabase.from('air_waybills').delete().eq('id', id);
    } catch {}

    const list = await this.getAwbs();
    const filtered = list.filter((a) => a.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  },

  async updateAwbStatus(id: string, status: 'borrador' | 'emitida' | 'anulada'): Promise<void> {
    const list = await this.getAwbs();
    const item = list.find((a) => a.id === id);
    if (item) {
      item.status = status;
      item.updated_at = new Date().toISOString();
      await this.saveAwb(item);
    }
  },
};
