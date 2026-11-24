export type BlStatus = 'borrador' | 'emitido' | 'anulado';
export type FreightPayment = 'PREPAID' | 'COLLECT';
export type BlReleaseType = 'TELEX RELEASE' | 'ORIGINAL' | 'EXPRESS RELEASE' | 'SEA WAYBILL';

export interface BlContainer {
  id: string;
  container_number: string;   // e.g. "TEMU5912866"
  seal_number: string;        // e.g. "032400"
  container_type: string;     // e.g. "1 X 20 ST", "1 X 40 HC"
  num_packages: number;       // e.g. 13
  package_type: string;       // e.g. "CAJAS DE MADERA"
}

export interface HouseBillOfLading {
  id: string;
  bl_number: string;            // e.g. "X26653"
  do_number?: string;           // internal DO reference
  status: BlStatus;
  date_of_issue: string;        // e.g. "17-JULIO-2026" (free text as per document)
  booking_number?: string;      // e.g. "274335587"

  // Shipper
  shipper_name: string;
  shipper_nit?: string;
  shipper_address: string;
  shipper_zip?: string;
  shipper_city_country: string;

  // Consignee
  consignee_name: string;
  consignee_tax_id?: string;
  consignee_address: string;
  consignee_city_country: string;
  consignee_email?: string;

  // Notify Party (may differ from consignee)
  notify_name: string;
  notify_tax_id?: string;
  notify_address: string;
  notify_city_country: string;
  notify_email?: string;

  // Forwarding Agent (usually INGELOX)
  agent_name: string;
  agent_nit?: string;
  agent_address?: string;
  agent_phone?: string;

  // Routing
  place_of_receipt: string;     // e.g. "CARTAGENA, CO"
  port_of_loading?: string;     // optional, same as place_of_receipt often
  port_of_discharge: string;    // e.g. "VALPARAISO, CH"
  place_of_delivery?: string;   // optional
  ocean_vessel: string;         // e.g. "MAERSK BENGUELA"
  voyage_number: string;        // e.g. "626S"

  // Freight conditions
  freight_payment: FreightPayment;    // PREPAID / COLLECT
  release_type: BlReleaseType;        // TELEX RELEASE / ORIGINAL / etc.
  num_originals: number;              // Number of original B/L (default 0 for telex release)
  freight_amount?: number;            // e.g. 400
  freight_currency?: string;          // e.g. "USD"

  // Cargo (can be a single bulk or container list)
  containers: BlContainer[];

  // Cargo description
  marks_and_numbers?: string;         // Marks & Numbers (free text)
  description_of_goods: string;       // Full description including HS code
  hs_code?: string;                   // e.g. "68.02.93.00.00"
  gross_weight_kg: number;            // e.g. 6974.80
  measurement_cbm: number;            // e.g. 8.630

  // Shipping on board stamp
  shipped_on_board_date?: string;     // e.g. "23.JULIO.2026"

  // Header notice text (appears top right in original)
  header_notice?: string;             // e.g. "STRIPPING HANDLING AND DOCUMENTATION FEES..."

  // Timestamps
  created_at: string;
  updated_at: string;
}
