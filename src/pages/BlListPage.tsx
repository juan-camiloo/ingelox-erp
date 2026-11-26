import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Anchor,
  Plus,
  Search,
  ArrowRight,
} from 'lucide-react';
import { BlService } from '../services/blService';
import type { HouseBillOfLading } from '../types/bl';
import { usePdfGenerator } from '../hooks/usePdfGenerator';
import { buildBlHtml } from '../templates/blPdfTemplate';
import { WaybillCard } from '../components/common/WaybillCard';
import { ListActionGroup } from '../components/common/ListActionGroup';
import { STRINGS } from '../constants/strings';

export default function BlListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [bls, setBls] = useState<HouseBillOfLading[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState<'all' | 'borrador' | 'emitido' | 'anulado'>('all');

  const { printHtml } = usePdfGenerator();

  const loadBls = async () => {
    setLoading(true);
    try {
      const data = await BlService.getBls();
      setBls(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBls();
  }, []);

  const handleDelete = async (id: string, e?: React.SyntheticEvent) => {
    if (e) e.stopPropagation();
    if (!confirm(STRINGS.bl.confirmDelete)) return;
    await BlService.deleteBl(id);
    loadBls();
  };

  const handleStatusChange = async (
    id: string,
    newStatus: 'borrador' | 'emitido' | 'anulado',
    e?: React.SyntheticEvent
  ) => {
    if (e) e.stopPropagation();
    await BlService.updateBlStatus(id, newStatus);
    loadBls();
  };

  const handlePrintPdf = (bl: HouseBillOfLading, e?: React.SyntheticEvent) => {
    if (e) e.stopPropagation();
    const html = buildBlHtml(bl);
    printHtml(html, { title: `HBL_${bl.bl_number}`, orientation: 'landscape' });
  };

  const formatFreightDisplay = (bl: HouseBillOfLading) => {
    if (bl.freight_amount && Number(bl.freight_amount) > 0) {
      return `${bl.freight_currency || 'USD'} ${Number(bl.freight_amount).toFixed(2)} • ${bl.freight_payment || 'PREPAID'}`;
    }
    return `${bl.freight_payment || 'PREPAID'} • ${bl.release_type || 'TELEX RELEASE'}`;
  };

  const filteredBls = bls.filter((b) => {
    const q = searchQuery.toLowerCase();
    const matchQuery =
      b.bl_number.toLowerCase().includes(q) ||
      (b.booking_number && b.booking_number.toLowerCase().includes(q)) ||
      b.ocean_vessel.toLowerCase().includes(q) ||
      b.shipper_name.toLowerCase().includes(q) ||
      b.consignee_name.toLowerCase().includes(q) ||
      (b.do_number && b.do_number.toLowerCase().includes(q));

    const matchStatus = statusFilter === 'all' || b.status === statusFilter;
    return matchQuery && matchStatus;
  });

  const statusSelectStyle = (status: HouseBillOfLading['status']): React.CSSProperties => ({
    borderColor:
      status === 'emitido'
        ? 'rgba(16, 185, 129, 0.4)'
        : status === 'anulado'
        ? 'rgba(239, 68, 68, 0.4)'
        : 'rgba(249, 115, 22, 0.4)',
    color:
      status === 'emitido'
        ? '#10b981'
        : status === 'anulado'
        ? '#ef4444'
        : '#f97316',
  });

  const statusLabel = (status: HouseBillOfLading['status']) => {
    if (status === 'emitido') return STRINGS.bl.statusIssued;
    if (status === 'anulado') return STRINGS.bl.statusVoided;
    return STRINGS.common.statusDraft;
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="erp-page-title flex items-center gap-2">
            <Anchor className="w-6 h-6 text-[#ff6600]" />
            {STRINGS.bl.title}
          </h1>
          <p className="erp-page-subtitle">{STRINGS.bl.subtitle}</p>
        </div>

        <button
          onClick={() => navigate('/bl/new')}
          className="erp-btn-primary self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{STRINGS.bl.newBl}</span>
        </button>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="erp-filter-bar flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 sm:pb-0">
          {(['all', 'emitido', 'borrador', 'anulado'] as const).map((st) => (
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
            placeholder={STRINGS.bl.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="erp-search-input"
          />
        </div>
      </div>

      {/* VISTA MÓVIL (TARJETAS) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="erp-card py-12 text-center" style={{ color: 'var(--text-muted)' }}>
            {STRINGS.bl.loadingBls}
          </div>
        ) : filteredBls.length === 0 ? (
          <div className="erp-card py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            {STRINGS.bl.emptyState}
          </div>
        ) : (
          filteredBls.map((bl) => (
            <WaybillCard
              key={bl.id}
              documentNumber={`HBL-${bl.bl_number}`}
              subtitle={`${bl.do_number || STRINGS.common.sinDo} · ${
                bl.booking_number ? `BKG: ${bl.booking_number}` : STRINGS.bl.maritimeDoc
              }`}
              status={bl.status}
              onStatusChange={(newStatus: string) => handleStatusChange(bl.id, newStatus as any)}
              statusOptions={[
                { value: 'borrador', label: STRINGS.common.statusDraft },
                { value: 'emitido', label: STRINGS.bl.statusIssued },
                { value: 'anulado', label: STRINGS.bl.statusVoided },
              ]}
              shipperName={bl.shipper_name}
              consigneeName={bl.consignee_name}
              carrierName={bl.ocean_vessel || '--'}
              carrierDetail={bl.voyage_number ? `VOY: ${bl.voyage_number}` : null}
              routeOrigin={bl.place_of_receipt}
              routeDestination={bl.port_of_discharge}
              dateValue={bl.date_of_issue}
              cargoValue={`${bl.gross_weight_kg ? `${Number(bl.gross_weight_kg).toLocaleString('es-CO')} kg` : '--'} • ${bl.measurement_cbm ? `${bl.measurement_cbm} CBM` : '--'}`}
              footerInfo={formatFreightDisplay(bl)}
              onClick={() => navigate(`/bl/${bl.id}`)}
              actions={{
                onPrint: () => handlePrintPdf(bl),
                onEdit: () => navigate(`/bl/${bl.id}`),
                onDelete: () => handleDelete(bl.id),
              }}
            />
          ))
        )}
      </div>

      {/* TABLE (ESCRITORIO) */}
      <div className="hidden md:block erp-table-container">
        <table className="erp-table">
          <thead>
            <tr>
              <th className="erp-th">{STRINGS.bl.colBlNumber}</th>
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
                  {STRINGS.bl.loadingBls}
                </td>
              </tr>
            ) : filteredBls.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {STRINGS.bl.emptyState}
                </td>
              </tr>
            ) : (
              filteredBls.map((bl) => (
                <tr
                  key={bl.id}
                  onClick={() => navigate(`/bl/${bl.id}`)}
                  className="erp-tr cursor-pointer"
                >
                  <td className="erp-td font-mono font-bold whitespace-nowrap" style={{ color: 'var(--brand-orange)' }}>
                    <div>HBL-{bl.bl_number}</div>
                    <div className="text-[10px] font-sans font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {bl.booking_number ? `BKG: ${bl.booking_number}` : STRINGS.bl.maritimeDoc}
                    </div>
                  </td>

                  <td className="erp-td font-mono text-[11px] whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    {bl.do_number || STRINGS.common.sinDo}
                  </td>

                  <td className="erp-td whitespace-nowrap">
                    <div className="text-[11px] font-bold" style={{ color: 'var(--text-primary)' }}>
                      {bl.ocean_vessel || '--'}
                    </div>
                    <div className="text-[10px] flex items-center gap-1 mt-0.5 font-mono" style={{ color: 'var(--text-muted)' }}>
                      <span>{bl.place_of_receipt || '--'}</span>
                      <ArrowRight className="w-3 h-3" />
                      <span>{bl.port_of_discharge || '--'}</span>
                      {bl.voyage_number && (
                        <span>({bl.voyage_number})</span>
                      )}
                    </div>
                  </td>

                  <td className="erp-td whitespace-nowrap">
                    <div
                      className="text-[11px] font-semibold truncate max-w-[200px]"
                      style={{ color: 'var(--text-primary)' }}
                      title={bl.shipper_name}
                    >
                      {bl.shipper_name || '--'}
                    </div>
                    <div
                      className="text-[10px] truncate max-w-[200px]"
                      style={{ color: 'var(--text-muted)' }}
                      title={bl.consignee_name}
                    >
                      {bl.consignee_name || STRINGS.common.sinConsignatario}
                    </div>
                  </td>

                  <td className="erp-td whitespace-nowrap">
                    <div className="font-mono text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                      {bl.gross_weight_kg ? `${Number(bl.gross_weight_kg).toLocaleString('es-CO')} kg` : '--'}
                    </div>
                    <div className="text-[10px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {bl.measurement_cbm ? `${bl.measurement_cbm} CBM` : '--'}
                    </div>
                  </td>

                  <td className="erp-td whitespace-nowrap">
                    <div className="font-mono font-bold text-[11px]" style={{ color: 'var(--text-primary)' }}>
                      {bl.freight_amount && Number(bl.freight_amount) > 0
                        ? `${bl.freight_currency || 'USD'} ${Number(bl.freight_amount).toFixed(2)}`
                        : bl.freight_payment || 'PREPAID'}
                    </div>
                    <div className="text-[10px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {bl.freight_payment || 'PREPAID'} • {bl.date_of_issue || '--'}
                    </div>
                  </td>

                  <td className="erp-td whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={bl.status}
                      onChange={(e) => handleStatusChange(bl.id, e.target.value as any, e)}
                      className="erp-select text-[11px] py-1 px-2.5 w-auto font-medium cursor-pointer shrink-0"
                      style={statusSelectStyle(bl.status)}
                    >
                      <option value="borrador">{STRINGS.common.statusDraft}</option>
                      <option value="emitido">{STRINGS.bl.statusIssued}</option>
                      <option value="anulado">{STRINGS.bl.statusVoided}</option>
                    </select>
                  </td>

                  <td className="erp-td text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <ListActionGroup
                      onEdit={() => navigate(`/bl/${bl.id}`)}
                      editTitle={STRINGS.bl.editBl}
                      onPdf={(e) => handlePrintPdf(bl, e)}
                      pdfTitle={STRINGS.common.exportPdf}
                      onDelete={(e) => handleDelete(bl.id, e)}
                      deleteTitle={STRINGS.bl.deleteBl}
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
