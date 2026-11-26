import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plane,
  Plus,
  Search,
  ArrowRight,
} from 'lucide-react';
import { AwbService } from '../services/awbService';
import type { AirWaybill } from '../types/awb';
import { usePdfGenerator } from '../hooks/usePdfGenerator';
import { buildAwbHtml } from '../templates/awbPdfTemplate';
import { WaybillCard } from '../components/common/WaybillCard';
import { ListActionGroup } from '../components/common/ListActionGroup';
import { STRINGS } from '../constants/strings';

export default function AwbListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [awbs, setAwbs] = useState<AirWaybill[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState<'all' | 'borrador' | 'emitida' | 'anulada'>('all');

  const { printHtml } = usePdfGenerator();

  const loadAwbs = async () => {
    setLoading(true);
    try {
      const data = await AwbService.getAwbs();
      setAwbs(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAwbs();
  }, []);

  const handleDelete = async (id: string, e?: React.SyntheticEvent) => {
    if (e) e.stopPropagation();
    if (!confirm(STRINGS.awb.confirmDeleteAwb)) return;
    await AwbService.deleteAwb(id);
    loadAwbs();
  };

  const handleStatusChange = async (
    id: string,
    newStatus: 'borrador' | 'emitida' | 'anulada',
    e?: React.SyntheticEvent
  ) => {
    if (e) e.stopPropagation();
    await AwbService.updateAwbStatus(id, newStatus);
    loadAwbs();
  };

  const handlePrintPdf = (awb: AirWaybill, e?: React.SyntheticEvent) => {
    if (e) e.stopPropagation();
    const html = buildAwbHtml(awb, undefined, 'ORIGINAL 3 (FOR SHIPPER)');
    printHtml(html, { title: `AWB_${awb.full_awb_number}`, orientation: 'portrait' });
  };

  const formatFreightDisplay = (awb: AirWaybill) => {
    if (awb.cargo?.rate_charge_type === 'as_agreed') {
      return `AS AGREED • ${awb.wt_val_payment || 'PPD'}`;
    }
    return `${awb.currency || 'USD'} ${Number(awb.total_prepaid || 0).toFixed(2)} • ${awb.wt_val_payment || 'PPD'}`;
  };

  const statusSelectStyle = (status: AirWaybill['status']): React.CSSProperties => ({
    borderColor:
      status === 'emitida'
        ? 'rgba(16, 185, 129, 0.4)'
        : status === 'anulada'
        ? 'rgba(239, 68, 68, 0.4)'
        : 'rgba(249, 115, 22, 0.4)',
    color:
      status === 'emitida'
        ? '#10b981'
        : status === 'anulada'
        ? '#ef4444'
        : '#f97316',
  });

  const statusLabel = (status: AirWaybill['status']) => {
    if (status === 'emitida') return STRINGS.awb.statusIssued;
    if (status === 'anulada') return STRINGS.awb.statusVoided;
    return STRINGS.common.statusDraft;
  };

  const filteredAwbs = awbs.filter((a) => {
    const q = searchQuery.toLowerCase();
    const matchQuery =
      a.full_awb_number.toLowerCase().includes(q) ||
      a.airline_name.toLowerCase().includes(q) ||
      a.shipper_name.toLowerCase().includes(q) ||
      a.consignee_name.toLowerCase().includes(q) ||
      (a.do_number && a.do_number.toLowerCase().includes(q)) ||
      a.origin_airport_code.toLowerCase().includes(q) ||
      a.dest_airport_code.toLowerCase().includes(q);

    const matchStatus = statusFilter === 'all' || a.status === statusFilter;
    return matchQuery && matchStatus;
  });

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="erp-page-title flex items-center gap-2">
            <Plane className="w-6 h-6 text-[#ff6600]" />
            {STRINGS.awb.title}
          </h1>
          <p className="erp-page-subtitle">
            {STRINGS.awb.subtitle}
          </p>
        </div>

        <button
          onClick={() => navigate('/awb/new')}
          className="erp-btn-primary self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{STRINGS.awb.newAwb}</span>
        </button>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="erp-filter-bar flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 sm:pb-0">
          {(['all', 'emitida', 'borrador', 'anulada'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all capitalize shrink-0 ${
                statusFilter === st ? 'erp-btn-primary' : 'erp-btn-secondary'
              }`}
            >
              {st === 'all' ? STRINGS.common.all : statusLabel(st)}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-disabled)' }}
          />
          <input
            type="text"
            placeholder={STRINGS.awb.searchPlaceholderList}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="erp-search-input"
          />
        </div>
      </div>

      {/* MOBILE AWB CARDS VIEW (< md) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="erp-card py-12 text-center" style={{ color: 'var(--text-muted)' }}>
            {STRINGS.awb.loadingAwbs}
          </div>
        ) : filteredAwbs.length === 0 ? (
          <div className="erp-card py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            {STRINGS.awb.emptyState}
          </div>
        ) : (
          filteredAwbs.map((awb) => (
            <WaybillCard
              key={awb.id}
              documentNumber={awb.full_awb_number}
              subtitle={`${awb.do_number || STRINGS.common.sinDo} · ${
                awb.hawbs && awb.hawbs.length > 0
                  ? `${awb.hawbs.length} ${awb.hawbs.length === 1 ? STRINGS.awb.houseAwb : STRINGS.awb.multipleHouseAwbs}`
                  : STRINGS.awb.directMaster
              }`}
              status={awb.status}
              onStatusChange={(newStatus) => handleStatusChange(awb.id, newStatus as any)}
              statusOptions={[
                { value: 'borrador', label: STRINGS.common.statusDraft },
                { value: 'emitida', label: STRINGS.awb.statusIssued },
                { value: 'anulada', label: STRINGS.awb.statusVoided },
              ]}
              shipperName={awb.shipper_name}
              consigneeName={awb.consignee_name}
              carrierName={awb.airline_name || '--'}
              carrierDetail={awb.flight_number ? `${STRINGS.awb.flightPrefix} ${awb.flight_number}` : null}
              routeOrigin={awb.origin_airport_code}
              routeDestination={awb.dest_airport_code}
              dateValue={awb.executed_date || awb.flight_date}
              cargoValue={`${awb.cargo?.gross_weight ? `${Number(awb.cargo.gross_weight).toLocaleString('es-CO')} kg` : '--'} • ${awb.cargo?.pieces ? `${awb.cargo.pieces} pzs` : '--'}`}
              footerInfo={formatFreightDisplay(awb)}
              onClick={() => navigate(`/awb/new?id=${awb.id}`)}
              actions={{
                onPrint: () => handlePrintPdf(awb),
                onEdit: () => navigate(`/awb/new?id=${awb.id}`),
                onDelete: () => handleDelete(awb.id),
              }}
            />
          ))
        )}
      </div>

      {/* TABLE (Desktop >= md) */}
      <div className="hidden md:block erp-table-container">
        <table className="erp-table">
          <thead>
            <tr>
              <th className="erp-th">{STRINGS.awb.awbNumber}</th>
              <th className="erp-th">{STRINGS.instructions.colDo}</th>
              <th className="erp-th">{STRINGS.shipmentCreate.carrier}</th>
              <th className="erp-th">{STRINGS.operations.colParties}</th>
              <th className="erp-th">{STRINGS.bl.weightAndMeasurement}</th>
              <th className="erp-th">{STRINGS.bl.colFreight}</th>
              <th className="erp-th">{STRINGS.common.status}</th>
              <th className="erp-th text-right">{STRINGS.common.actions}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                  {STRINGS.awb.loadingAwbs}
                </td>
              </tr>
            ) : filteredAwbs.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {STRINGS.awb.emptyState}
                </td>
              </tr>
            ) : (
              filteredAwbs.map((awb) => (
                <tr
                  key={awb.id}
                  onClick={() => navigate(`/awb/new?id=${awb.id}`)}
                  className="erp-tr cursor-pointer"
                >
                  <td className="erp-td font-mono font-bold whitespace-nowrap" style={{ color: 'var(--brand-orange)' }}>
                    <div>{awb.full_awb_number}</div>
                    <div className="text-[10px] font-sans font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {awb.hawbs && awb.hawbs.length > 0
                        ? `${awb.hawbs.length} ${awb.hawbs.length === 1 ? STRINGS.awb.houseAwb : STRINGS.awb.multipleHouseAwbs}`
                        : STRINGS.awb.directMaster}
                    </div>
                  </td>

                  <td className="erp-td font-mono text-[11px] whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    {awb.do_number || STRINGS.common.sinDo}
                  </td>

                  <td className="erp-td whitespace-nowrap">
                    <div className="text-[11px] font-bold" style={{ color: 'var(--text-primary)' }}>
                      {awb.airline_name || '--'}
                    </div>
                    <div className="text-[10px] flex items-center gap-1 mt-0.5 font-mono" style={{ color: 'var(--text-muted)' }}>
                      <span>{awb.origin_airport_code || '--'}</span>
                      <ArrowRight className="w-3 h-3" />
                      <span>{awb.dest_airport_code || '--'}</span>
                      {awb.flight_number && (
                        <span>({awb.flight_number})</span>
                      )}
                    </div>
                  </td>

                  <td className="erp-td whitespace-nowrap">
                    <div
                      className="text-[11px] font-semibold truncate max-w-[200px]"
                      style={{ color: 'var(--text-primary)' }}
                      title={awb.shipper_name}
                    >
                      {awb.shipper_name || '--'}
                    </div>
                    <div
                      className="text-[10px] truncate max-w-[200px]"
                      style={{ color: 'var(--text-muted)' }}
                      title={awb.consignee_name}
                    >
                      {awb.consignee_name || STRINGS.common.sinConsignatario}
                    </div>
                  </td>

                  <td className="erp-td whitespace-nowrap">
                    <div className="font-mono text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                      {awb.cargo?.gross_weight ? `${Number(awb.cargo.gross_weight).toLocaleString('es-CO')} kg` : '--'}
                    </div>
                    <div className="text-[10px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {awb.cargo?.pieces ? `${awb.cargo.pieces} pzs` : '--'}
                    </div>
                  </td>

                  <td className="erp-td whitespace-nowrap">
                    <div className="font-mono font-bold text-[11px]" style={{ color: 'var(--text-primary)' }}>
                      {awb.cargo?.rate_charge_type === 'as_agreed'
                        ? 'AS AGREED'
                        : `${awb.currency || 'USD'} ${Number(awb.total_prepaid || 0).toFixed(2)}`}
                    </div>
                    <div className="text-[10px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {awb.wt_val_payment || 'PPD'} • {awb.executed_date || awb.flight_date || '--'}
                    </div>
                  </td>

                  <td className="erp-td whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={awb.status}
                      onChange={(e) => handleStatusChange(awb.id, e.target.value as any, e)}
                      className="erp-select text-[11px] py-1 px-2.5 w-auto font-medium cursor-pointer shrink-0"
                      style={statusSelectStyle(awb.status)}
                    >
                      <option value="borrador">{STRINGS.common.statusDraft}</option>
                      <option value="emitida">{STRINGS.awb.statusIssued}</option>
                      <option value="anulada">{STRINGS.awb.statusVoided}</option>
                    </select>
                  </td>

                  <td className="erp-td text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <ListActionGroup
                      onEdit={() => navigate(`/awb/new?id=${awb.id}`)}
                      editTitle={STRINGS.awb.editAwb}
                      onPdf={(e) => handlePrintPdf(awb, e)}
                      pdfTitle={STRINGS.common.exportPdf}
                      onDelete={(e) => handleDelete(awb.id, e)}
                      deleteTitle={STRINGS.common.delete}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
