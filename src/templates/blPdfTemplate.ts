import type { HouseBillOfLading } from '../types/bl';

/** HTML-escape a string for safe embedding */
function esc(s?: string | number | null): string {
  if (s === undefined || s === null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/\n/g, '<br>');
}

/** Format a numeric weight to 3 decimal places */
function formatWeight(n?: number): string {
  if (n === undefined || n === null) return '';
  return Number(n).toFixed(3);
}

/** Format measurement to 3 decimal places */
function formatCbm(n?: number): string {
  if (n === undefined || n === null) return '';
  return Number(n).toFixed(3);
}

export function buildBlHtml(bl: HouseBillOfLading, baseUrl?: string): string {
  const isDraft = bl.status === 'borrador';

  // Build containers table rows
  const containerRows = bl.containers.map((c) => `
    <tr>
      <td style="padding:4px 6px;">${esc(bl.marks_and_numbers)}</td>
      <td style="padding:4px 6px; font-weight:bold;">${esc(c.container_number)}<br><span style="font-weight:normal;font-size:7.5pt;">SEAL: ${esc(c.seal_number)}</span><br><span style="font-size:7.5pt;">${esc(c.container_type)}</span></td>
      <td style="padding:4px 6px; text-align:center;">${c.num_packages}<br><span style="font-size:7.5pt;">${esc(c.package_type)}</span></td>
      <td style="padding:4px 6px;">${esc(bl.description_of_goods)}${bl.hs_code ? '<br><span style="font-size:7.5pt;">HS: ' + esc(bl.hs_code) + '</span>' : ''}</td>
      <td style="padding:4px 6px; text-align:center;">${formatWeight(bl.gross_weight_kg)} KGS</td>
      <td style="padding:4px 6px; text-align:center;">${formatCbm(bl.measurement_cbm)} CBM</td>
    </tr>
  `).join('');

  // Totals row
  const totalPackages = bl.containers.reduce((s, c) => s + (c.num_packages || 0), 0);

  const legalText = `RECEIVED by the Carrier from the Shipper in apparent good order and condition unless otherwise indicated herein the
Goods or the Container(s) or package(s) said to contain the Goods specified below. If the Goods are received in a Container
packed by or on behalf of the Shipper, the Carrier accepts the Container as a Shipper Packed Container (SPC). The weight,
measure, quantity, condition, contents and value of the Goods being unknown to the Carrier. IN ACCEPTING THIS BILL OF
LADING, any local privileges and customs notwithstanding, the Merchant agrees to be bound by all the terms and
conditions, whether printed, stamped or written on the face or back of this Bill of Lading, as fully as if signed by the
Merchant, any law, custom or usage to the contrary notwithstanding. If this is a Negotiable (Original) Bill of Lading, one
original Bill of Lading, duly endorsed must be surrendered by the Merchant to the Carrier (at the port of discharge or place
of delivery) in exchange for the Goods or delivery order. If this is a Non-Negotiable (copy) Bill of Lading, the Goods may
be released to the Consignee named on the face of this Bill of Lading without production of this Bill of Lading, upon
Consignee signing the Carrier's Standard Receipt Form.`;

  const termsConditions = `<b>TERMS &amp; CONDITIONS (Summary):</b> (1) Definitions; (2) Carrier's Tariff; (3) Warranty; (4) Carrier's Responsibility — Port-to-Port;
(5) Carrier's Responsibility — Combined Transport; (6) Freight &amp; Charges; (7) Lien; (8) Optional Stowage; (9) Shipper Packed Containers;
(10) Inspection; (11) Description of Goods &amp; Merchant's Risk; (12) Heavy Lift, Dangerous, Perishable &amp; Special Cargo;
(13) Delivery; (14) Notify Party; (15) Both-to-Blame Collision; (16) General Average; (17) New Jason Clause;
(18) U.S. Trade; (19) Himalaya; (20) Limitation of Liability; (21) Time Limit; (22) Law and Jurisdiction;
(23) Partial Invalidity; (24) Freight Prepayable; (25) Shipper's Load &amp; Count.`;

  const shippedOnBoard = bl.shipped_on_board_date
    ? `<div style="border:2px solid #000; display:inline-block; padding:6px 12px; margin-top:6px;">
        <div style="font-size:7pt; font-weight:bold;">SHIPPED ON BOARD</div>
        <div style="font-size:9pt; font-weight:bold;">${esc(bl.shipped_on_board_date)}</div>
      </div>`
    : '';

  const freightLine = bl.freight_amount
    ? `FREIGHT: ${esc(bl.freight_currency || 'USD')} ${bl.freight_amount.toFixed(2)} — ${esc(bl.freight_payment)}`
    : `FREIGHT ${esc(bl.freight_payment)}`;

  const logoUrl = baseUrl ? `${baseUrl}/logo-ingelox.png` : '/logo-ingelox.png';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>HBL ${esc(bl.bl_number)}</title>
  <style>
    @page {
      size: letter landscape;
      margin: 10mm 8mm;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Times New Roman', Times, serif;
      font-size: 9pt;
      color: #000;
      background: #fff;
    }
    .doc-wrapper {
      width: 100%;
      position: relative;
    }
    ${isDraft ? `
    .doc-wrapper::before {
      content: 'DRAFT';
      position: fixed;
      top: 42%;
      left: 25%;
      font-size: 110pt;
      font-weight: bold;
      color: rgba(200,0,0,0.12);
      transform: rotate(-35deg);
      pointer-events: none;
      z-index: 0;
      letter-spacing: 10px;
    }
    ` : ''}
    .main-table {
      width: 100%;
      border-collapse: collapse;
      border: 1.5px solid #000;
      position: relative;
      z-index: 1;
    }
    .main-table td, .main-table th {
      border: 1px solid #000;
      vertical-align: top;
      font-size: 9pt;
    }
    .label {
      font-size: 7pt;
      font-weight: bold;
      text-transform: uppercase;
      color: #333;
      display: block;
      margin-bottom: 2px;
    }
    .cell-pad {
      padding: 4px 6px;
    }
    .header-title {
      text-align: center;
      font-size: 18pt;
      font-weight: bold;
      letter-spacing: 3px;
      text-transform: uppercase;
      padding: 4px 0 2px;
    }
    .header-sub {
      text-align: center;
      font-size: 7.5pt;
      letter-spacing: 1px;
    }
    .bl-number-box {
      font-size: 14pt;
      font-weight: bold;
      text-align: center;
      padding: 2px 0;
      letter-spacing: 2px;
    }
    .notice-box {
      font-size: 7pt;
      line-height: 1.4;
      padding: 4px 6px;
      background: #f8f8f8;
    }
    .route-label {
      background: #E8E8E8;
      font-size: 7pt;
      font-weight: bold;
      padding: 2px 4px;
      display: block;
    }
    .route-value {
      font-size: 9pt;
      font-weight: bold;
      padding: 3px 4px 4px;
      display: block;
    }
    .cargo-th {
      background: #E8E8E8;
      font-size: 7.5pt;
      font-weight: bold;
      text-align: center;
      padding: 4px 6px;
      text-transform: uppercase;
    }
    .cargo-td {
      font-size: 8.5pt;
      vertical-align: top;
    }
    .totals-row td {
      font-weight: bold;
      font-size: 8.5pt;
      background: #f5f5f5;
    }
    .freight-row td {
      padding: 4px 8px;
      font-size: 8.5pt;
    }
    .legal-text {
      font-size: 7pt;
      line-height: 1.4;
      text-align: justify;
      padding: 5px 8px;
    }
    .signature-area {
      padding: 6px 8px;
      font-size: 8pt;
    }
    .doc-header {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 4px 8px;
      border-bottom: 1.5px solid #000;
    }
    .logo-img {
      height: 42px;
      width: auto;
    }
  </style>
</head>
<body>
<div class="doc-wrapper">

  <!-- DOCUMENT HEADER: Logo + Title -->
  <div class="doc-header">
    <img src="${logoUrl}" alt="INGELOX" class="logo-img" onerror="this.style.display='none'"/>
    <div>
      <div class="header-title">BILL OF LADING</div>
      <div class="header-sub">HOUSE BILL OF LADING / CONOCIMIENTO DE EMBARQUE</div>
    </div>
  </div>

  <!-- MAIN TABLE -->
  <table class="main-table">

    <!-- ROW 1: Shipper | Header notice + booking -->
    <tr>
      <td style="width:55%;" class="cell-pad">
        <span class="label">Shipper / Exporter</span>
        <div style="font-weight:bold;">${esc(bl.shipper_name)}</div>
        ${bl.shipper_nit ? `<div>NIT: ${esc(bl.shipper_nit)}</div>` : ''}
        <div>${esc(bl.shipper_address)}</div>
        ${bl.shipper_zip ? `<div>C.P. ${esc(bl.shipper_zip)}</div>` : ''}
        <div>${esc(bl.shipper_city_country)}</div>
      </td>
      <td style="width:45%;">
        <div class="notice-box">
          <span class="label">ORIGINAL H.B.L. — EXPORT REFERENCES</span>
          ${bl.header_notice ? esc(bl.header_notice) : ''}
          ${bl.booking_number ? `<div style="margin-top:4px;"><b>BOOKING No.:</b> ${esc(bl.booking_number)}</div>` : ''}
          ${bl.do_number ? `<div><b>DO Ref.:</b> ${esc(bl.do_number)}</div>` : ''}
        </div>
      </td>
    </tr>

    <!-- ROW 2: Consignee | BL Title + Number + Date -->
    <tr>
      <td class="cell-pad">
        <span class="label">Consignee (Not Negotiable unless marked "To Order")</span>
        <div style="font-weight:bold;">${esc(bl.consignee_name)}</div>
        ${bl.consignee_tax_id ? `<div>${esc(bl.consignee_tax_id)}</div>` : ''}
        <div>${esc(bl.consignee_address)}</div>
        <div>${esc(bl.consignee_city_country)}</div>
        ${bl.consignee_email ? `<div>Email: ${esc(bl.consignee_email)}</div>` : ''}
      </td>
      <td style="text-align:center; vertical-align:middle; padding:8px;">
        <div class="bl-number-box">B/L No.: ${esc(bl.bl_number)}</div>
        <div style="font-size:8.5pt; margin-top:6px;"><b>Date of Issue:</b> ${esc(bl.date_of_issue)}</div>
        <div style="font-size:8.5pt; margin-top:3px;"><b>Release Type:</b> ${esc(bl.release_type)}</div>
        <div style="font-size:8.5pt; margin-top:3px;"><b>No. of Originals:</b> ${esc(bl.num_originals)}</div>
      </td>
    </tr>

    <!-- ROW 3: Notify Party -->
    <tr>
      <td class="cell-pad" colspan="1">
        <span class="label">Notify Party</span>
        <div style="font-weight:bold;">${esc(bl.notify_name)}</div>
        ${bl.notify_tax_id ? `<div>${esc(bl.notify_tax_id)}</div>` : ''}
        <div>${esc(bl.notify_address)}</div>
        <div>${esc(bl.notify_city_country)}</div>
        ${bl.notify_email ? `<div>Email: ${esc(bl.notify_email)}</div>` : ''}
      </td>
      <td class="cell-pad">
        <span class="label">Forwarding Agent / References</span>
        <div style="font-weight:bold;">${esc(bl.agent_name)}</div>
        ${bl.agent_nit ? `<div>NIT: ${esc(bl.agent_nit)}</div>` : ''}
        ${bl.agent_address ? `<div>${esc(bl.agent_address)}</div>` : ''}
        ${bl.agent_phone ? `<div>Tel: ${esc(bl.agent_phone)}</div>` : ''}
      </td>
    </tr>

    <!-- ROW 4: Routing cols -->
    <tr>
      <td style="padding:0; width:55%;">
        <table style="width:100%; border-collapse:collapse;">
          <tr>
            <td style="width:50%; border-right:1px solid #000; padding:0;">
              <span class="route-label">Place of Receipt</span>
              <span class="route-value">${esc(bl.place_of_receipt)}</span>
            </td>
            <td style="width:50%; padding:0;">
              <span class="route-label">Port of Loading</span>
              <span class="route-value">${esc(bl.port_of_loading || bl.place_of_receipt)}</span>
            </td>
          </tr>
        </table>
      </td>
      <td style="padding:0;">
        <table style="width:100%; border-collapse:collapse;">
          <tr>
            <td style="width:50%; border-right:1px solid #000; padding:0;">
              <span class="route-label">Port of Discharge</span>
              <span class="route-value">${esc(bl.port_of_discharge)}</span>
            </td>
            <td style="width:50%; padding:0;">
              <span class="route-label">Place of Delivery</span>
              <span class="route-value">${esc(bl.place_of_delivery || bl.port_of_discharge)}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- ROW 5: Vessel | Voyage | Freight Payable | Num Originals -->
    <tr>
      <td style="padding:0;" colspan="2">
        <table style="width:100%; border-collapse:collapse;">
          <tr>
            <td style="width:35%; border-right:1px solid #000; padding:0;">
              <span class="route-label">Ocean Vessel</span>
              <span class="route-value" style="font-weight:bold;">${esc(bl.ocean_vessel)}</span>
            </td>
            <td style="width:15%; border-right:1px solid #000; padding:0;">
              <span class="route-label">Voyage No.</span>
              <span class="route-value">${esc(bl.voyage_number)}</span>
            </td>
            <td style="width:30%; border-right:1px solid #000; padding:0;">
              <span class="route-label">Freight Payable At / Terms</span>
              <span class="route-value">${esc(bl.freight_payment)} — ${esc(bl.release_type)}</span>
            </td>
            <td style="width:20%; padding:0;">
              <span class="route-label">No. of Original B/L</span>
              <span class="route-value">${esc(bl.num_originals)} (${bl.num_originals === 0 ? 'TELEX RELEASE' : 'ORIGINAL(S)'})</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- ROW 6: Cargo Table Header -->
    <tr>
      <td colspan="2" style="padding:0;">
        <table style="width:100%; border-collapse:collapse;">
          <thead>
            <tr>
              <th class="cargo-th" style="width:12%; border-right:1px solid #000;">Marks &amp;<br>Numbers</th>
              <th class="cargo-th" style="width:20%; border-right:1px solid #000;">Container No.<br>Seal / Type</th>
              <th class="cargo-th" style="width:12%; border-right:1px solid #000;">No. of<br>Packages</th>
              <th class="cargo-th" style="width:32%; border-right:1px solid #000;">Description of Goods<br>&amp; HS Code</th>
              <th class="cargo-th" style="width:12%; border-right:1px solid #000;">Gross Weight<br>(KGS)</th>
              <th class="cargo-th" style="width:12%;">Measurement<br>(CBM)</th>
            </tr>
          </thead>
          <tbody>
            ${containerRows || `<tr>
              <td class="cargo-td" style="padding:4px 6px;">${esc(bl.marks_and_numbers)}</td>
              <td class="cargo-td" style="padding:4px 6px;">—</td>
              <td class="cargo-td" style="padding:4px 6px; text-align:center;">—</td>
              <td class="cargo-td" style="padding:4px 6px;">${esc(bl.description_of_goods)}</td>
              <td class="cargo-td" style="padding:4px 6px; text-align:center;">${formatWeight(bl.gross_weight_kg)} KGS</td>
              <td class="cargo-td" style="padding:4px 6px; text-align:center;">${formatCbm(bl.measurement_cbm)} CBM</td>
            </tr>`}
            <!-- Totals -->
            <tr class="totals-row">
              <td style="padding:4px 6px;" colspan="2" class="cargo-td">TOTAL</td>
              <td style="padding:4px 6px; text-align:center;" class="cargo-td">${totalPackages} PKGS</td>
              <td style="padding:4px 6px;" class="cargo-td"></td>
              <td style="padding:4px 6px; text-align:center;" class="cargo-td">${formatWeight(bl.gross_weight_kg)} KGS</td>
              <td style="padding:4px 6px; text-align:center;" class="cargo-td">${formatCbm(bl.measurement_cbm)} CBM</td>
            </tr>
          </tbody>
        </table>
      </td>
    </tr>

    <!-- ROW 7: Freight & Charges -->
    <tr class="freight-row">
      <td colspan="2" style="padding:0;">
        <table style="width:100%; border-collapse:collapse;">
          <tr>
            <td style="width:60%; padding:5px 8px; border-right:1px solid #000;">
              <span class="label">Freight &amp; Charges</span>
              <div style="font-weight:bold;">${freightLine}</div>
              ${bl.freight_amount ? `<div style="font-size:7.5pt;">Amount: ${esc(bl.freight_currency)} ${bl.freight_amount.toFixed(2)}</div>` : ''}
            </td>
            <td style="width:40%; padding:5px 8px;">
              <span class="label">Declared Value for Carriage</span>
              <div>N.V.D.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- ROW 8: Legal text -->
    <tr>
      <td colspan="2" class="legal-text">
        ${legalText}
        <br><br>
        ${termsConditions}
      </td>
    </tr>

    <!-- ROW 9: Signature + Shipped on Board -->
    <tr>
      <td style="padding:8px 10px; vertical-align:bottom;">
        ${shippedOnBoard}
        <div style="margin-top:12px; font-size:8pt;">
          <div>IN WITNESS WHEREOF the original Bill(s) of Lading have been signed, if not otherwise stated above in the same tenor and date, one of which being accomplished the other(s) to be void.</div>
        </div>
      </td>
      <td style="padding:8px 10px; vertical-align:bottom; text-align:right;">
        <div style="font-size:8pt; margin-bottom:4px;"><b>Place &amp; Date of Issue:</b> BOGOTA, COLOMBIA — ${esc(bl.date_of_issue)}</div>
        <div style="font-size:8pt; margin-bottom:30px;"><b>Signed for the Carrier:</b></div>
        <div style="border-top:1px solid #000; display:inline-block; min-width:200px; padding-top:4px; font-size:8pt;">
          <b>${esc(bl.agent_name)}</b><br>
          <span style="font-size:7pt;">As Agent for the Carrier</span>
        </div>
      </td>
    </tr>

  </table>
</div>
</body>
</html>`;
}
