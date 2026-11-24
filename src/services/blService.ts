import { supabase } from '../lib/supabase';
import type { HouseBillOfLading } from '../types/bl';
import { buildBlHtml } from '../templates/blPdfTemplate';

const STORAGE_KEY = 'ingelox_house_bls';

// Default example based on DRAFT HBL X26653
const DEFAULT_BLS: HouseBillOfLading[] = [
  {
    id: 'bl-X26653',
    bl_number: 'X26653',
    do_number: 'EXP-26653',
    status: 'borrador',
    date_of_issue: '17-JULIO-2026',
    booking_number: '274335587',

    // Shipper
    shipper_name: 'GRANITOS Y MARMOLES S.A.S',
    shipper_nit: '830.111.629-0',
    shipper_address: 'CRA 68 F No. 23-04 BODEGA 15',
    shipper_zip: '110931',
    shipper_city_country: 'BOGOTA, COLOMBIA',

    // Consignee
    consignee_name: 'MAGRAING CHILE SPA',
    consignee_tax_id: 'RUT: 76.950.978-5',
    consignee_address: 'SAN PABLO 898, LOCAL 1, BODEGA 11, SANTIAGO',
    consignee_city_country: 'SANTIAGO, CHILE',
    consignee_email: 'magraing@magraing.cl',

    // Notify Party
    notify_name: 'MAGRAING CHILE SPA',
    notify_tax_id: 'RUT: 76.950.978-5',
    notify_address: 'SAN PABLO 898, LOCAL 1, BODEGA 11, SANTIAGO',
    notify_city_country: 'SANTIAGO, CHILE',
    notify_email: 'magraing@magraing.cl',

    // Forwarding Agent
    agent_name: 'INGELOX S.A.S.',
    agent_nit: '900.526.917-1',
    agent_address: 'CARRERA 61 No. 100 - 78, BOGOTA, COLOMBIA',
    agent_phone: '(601) 4650855',

    // Routing
    place_of_receipt: 'CARTAGENA, CO',
    port_of_loading: 'CARTAGENA, CO',
    port_of_discharge: 'VALPARAISO, CH',
    place_of_delivery: 'VALPARAISO, CH',
    ocean_vessel: 'MAERSK BENGUELA',
    voyage_number: '626S',

    // Freight conditions
    freight_payment: 'PREPAID',
    release_type: 'TELEX RELEASE',
    num_originals: 0,
    freight_amount: 400,
    freight_currency: 'USD',

    // Containers
    containers: [
      {
        id: 'ctr-1',
        container_number: 'TEMU5912866',
        seal_number: '032400',
        container_type: '1 X 20 ST',
        num_packages: 13,
        package_type: 'CAJAS DE MADERA',
      },
    ],

    // Cargo description
    marks_and_numbers: 'N/M',
    description_of_goods:
      'BALDOSAS DE MÁRMOL, TRAVERTINO O PIEDRA CALIZA. PIEDRA NATURAL TRABAJADA. ' +
      'MARMOL BLANCO MACAEL - TABLETA 60x30x2CM / RODAPIÉ 60x10x1CM / ESCALÓN 110x33x3CM\n' +
      'HS CODE: 68.02.93.00.00',
    hs_code: '68.02.93.00.00',
    gross_weight_kg: 6974.80,
    measurement_cbm: 8.630,

    // On board
    shipped_on_board_date: '23.JULIO.2026',

    // Header notice
    header_notice:
      'STRIPPING HANDLING AND DOCUMENTATION FEES ARE FOR SHIPPER\'S ACCOUNT. ' +
      'ALL LOCAL CHARGES AT DESTINATION ARE FOR CONSIGNEE\'S ACCOUNT.',

    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const BlService = {
  async getBls(): Promise<HouseBillOfLading[]> {
    try {
      const { data, error } = await supabase
        .from('house_bills_of_lading')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        return data.map((d: any) => ({
          ...d,
          status: d.estado || d.status || 'borrador',
          containers: typeof d.containers === 'string' ? JSON.parse(d.containers) : d.containers || [],
        })) as HouseBillOfLading[];
      }
    } catch {}

    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {}
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_BLS));
    return DEFAULT_BLS;
  },

  async getBlById(id: string): Promise<HouseBillOfLading | null> {
    const list = await this.getBls();
    return list.find((b) => b.id === id) || null;
  },

  async saveBl(blData: Partial<HouseBillOfLading>): Promise<HouseBillOfLading> {
    const list = await this.getBls();
    const nowIso = new Date().toISOString();
    const id = blData.id || `bl-${Date.now()}`;

    const completeBl: HouseBillOfLading = {
      id,
      bl_number: blData.bl_number || '',
      do_number: blData.do_number || '',
      status: blData.status || 'borrador',
      date_of_issue: blData.date_of_issue || new Date().toLocaleDateString('es-CO'),
      booking_number: blData.booking_number || '',

      shipper_name: blData.shipper_name || '',
      shipper_nit: blData.shipper_nit || '',
      shipper_address: blData.shipper_address || '',
      shipper_zip: blData.shipper_zip || '',
      shipper_city_country: blData.shipper_city_country || '',

      consignee_name: blData.consignee_name || '',
      consignee_tax_id: blData.consignee_tax_id || '',
      consignee_address: blData.consignee_address || '',
      consignee_city_country: blData.consignee_city_country || '',
      consignee_email: blData.consignee_email || '',

      notify_name: blData.notify_name || '',
      notify_tax_id: blData.notify_tax_id || '',
      notify_address: blData.notify_address || '',
      notify_city_country: blData.notify_city_country || '',
      notify_email: blData.notify_email || '',

      agent_name: blData.agent_name || 'INGELOX S.A.S.',
      agent_nit: blData.agent_nit || '900.526.917-1',
      agent_address: blData.agent_address || 'CARRERA 61 No. 100 - 78, BOGOTA, COLOMBIA',
      agent_phone: blData.agent_phone || '(601) 4650855',

      place_of_receipt: blData.place_of_receipt || '',
      port_of_loading: blData.port_of_loading || '',
      port_of_discharge: blData.port_of_discharge || '',
      place_of_delivery: blData.place_of_delivery || '',
      ocean_vessel: blData.ocean_vessel || '',
      voyage_number: blData.voyage_number || '',

      freight_payment: blData.freight_payment || 'PREPAID',
      release_type: blData.release_type || 'TELEX RELEASE',
      num_originals: blData.num_originals ?? 0,
      freight_amount: blData.freight_amount,
      freight_currency: blData.freight_currency || 'USD',

      containers: blData.containers || [],
      marks_and_numbers: blData.marks_and_numbers || 'N/M',
      description_of_goods: blData.description_of_goods || '',
      hs_code: blData.hs_code || '',
      gross_weight_kg: blData.gross_weight_kg || 0,
      measurement_cbm: blData.measurement_cbm || 0,

      shipped_on_board_date: blData.shipped_on_board_date || '',
      header_notice: blData.header_notice || '',

      created_at: blData.created_at || nowIso,
      updated_at: nowIso,
    };

    // Derived field for Supabase / display
    const full_bl_number = `HBL-${completeBl.bl_number}`;

    try {
      await supabase.from('house_bills_of_lading').upsert({
        ...completeBl,
        full_bl_number,
        estado: completeBl.status || 'borrador',
        status: 'active',
        containers: completeBl.containers,
      });
    } catch {}

    const index = list.findIndex((b) => b.id === id);
    if (index >= 0) {
      list[index] = completeBl;
    } else {
      list.unshift(completeBl);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return completeBl;
  },

  async deleteBl(id: string): Promise<void> {
    try {
      await supabase.from('house_bills_of_lading').delete().eq('id', id);
    } catch {}

    const list = await this.getBls();
    const filtered = list.filter((b) => b.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  },

  async updateBlStatus(id: string, status: 'borrador' | 'emitido' | 'anulado'): Promise<void> {
    const list = await this.getBls();
    const item = list.find((b) => b.id === id);
    if (item) {
      item.status = status;
      item.updated_at = new Date().toISOString();
      await this.saveBl(item);
    }
  },

  async generateNextBlNumber(tipo: string = 'EXPORTACION'): Promise<string> {
    const list = await this.getBls();
    const isImport = (tipo || '').toUpperCase().includes('IMP') || tipo === 'M';
    const letter = isImport ? 'M' : 'X';
    const yearShort = String(new Date().getFullYear()).slice(-2);
    const prefix = `${letter}${yearShort}`;

    const currentNumbers = list
      .map((b) => {
        if (!b.bl_number) return 0;
        const upper = b.bl_number.trim().toUpperCase();
        if (upper.startsWith(prefix)) {
          const rest = upper.slice(prefix.length);
          const parsed = parseInt(rest, 10);
          return isNaN(parsed) ? 0 : parsed;
        }
        return 0;
      })
      .filter((n) => n > 0);

    const max = currentNumbers.length > 0 ? Math.max(...currentNumbers) : 653;
    const nextSeq = max + 1;
    return `${prefix}${nextSeq}`;
  },
};

export function downloadBlHtmlFile(bl: HouseBillOfLading): void {
  const html = buildBlHtml(bl);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `HBL_${bl.bl_number || 'draft'}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
