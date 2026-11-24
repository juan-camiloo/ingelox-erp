import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Anchor,
  Plus,
  Search,
  Printer,
  Edit,
  Eye,
  ArrowRight,
  X,
  Trash2,
} from 'lucide-react';
import { BlService } from '../services/blService';
import type { HouseBillOfLading } from '../types/bl';
import { usePdfGenerator } from '../hooks/usePdfGenerator';
import { buildBlHtml } from '../templates/blPdfTemplate';
import { STRINGS } from '../constants/strings';
import WaybillCard from '../components/common/WaybillCard';

export default function BlListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [bls, setBls] = useState<HouseBillOfLading[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState<'all' | 'borrador' | 'emitido' | 'anulado'>('all');

  const { printHtml } = usePdfGenerator();

  // Preview modal state
  const [previewBl, setPreviewBl] = useState<HouseBillOfLading | null>(null);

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

  const handlePrintPdf = (bl: HouseBillOfLading, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const html = buildBlHtml(bl);
    printHtml(html, { title: `HBL_${bl.bl_number}`, orientation: 'landscape' });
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

  const statusBadgeClass = (status: HouseBillOfLading['status']) => {
    if (status === 'emitido') return 'erp-badge-emerald';
    if (status === 'anulado') return 'erp-badge-danger';
    return 'erp-badge-orange';
  };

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
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 shrink-0">
          {(['all', 'emitido', 'borrador', 'anulado'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all capitalize whitespace-nowrap ${
                statusFilter === st ? 'erp-btn-primary' : 'erp-btn-secondary'
              }`}
            >
              {st === 'all' ? STRINGS.common.all : statusLabel(st as HouseBillOfLading['status'])}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            placeholder={STRINGS.bl.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="erp-input pl-9 text-xs"
          />
        </div>
      </div>

      {/* VISTA MÓVIL (TARJETAS) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="erp-card p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.bl.loadingBls}
          </div>
        ) : filteredBls.length === 0 ? (
          <div className="erp-card p-10 text-center space-y-2">
            <Anchor className="w-8 h-8 mx-auto text-muted opacity-40" />
            <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {STRINGS.bl.emptyState}
            </p>
          </div>
        ) : (
          filteredBls.map((bl) => (
            <WaybillCard
              key={bl.id}
              id={bl.id}
              icon={Anchor}
              iconColorClass="text-blue-400"
              documentNumber={`HBL-${bl.bl_number}`}
              doNumber={bl.do_number}
              subBadge={
                bl.booking_number
                  ? {
                      text: `BKG: ${bl.booking_number}`,
                      colorClass: 'erp-badge-slate',
                    }
                  : null
              }
              status={bl.status}
              statusBadgeClass={statusBadgeClass(bl.status)}
              onStatusChange={(newStatus: string) => handleStatusChange(bl.id, newStatus as any)}
              statusOptions={[
                { value: 'borrador', label: STRINGS.common.statusDraft },
                { value: 'emitido', label: STRINGS.bl.statusIssued },
                { value: 'anulado', label: STRINGS.bl.statusVoided },
              ]}
              shipperName={bl.shipper_name}
              consigneeName={bl.consignee_name || STRINGS.common.sinConsignatario}
              carrierLabel={STRINGS.bl.colVessel}
              carrierName={bl.ocean_vessel || '--'}
              carrierDetail={bl.voyage_number ? `VOY: ${bl.voyage_number}` : null}
              routeOrigin={bl.place_of_receipt}
              routeDestination={bl.port_of_discharge}
              dateLabel={STRINGS.bl.colDate}
              dateValue={bl.date_of_issue}
              cargoLabel={STRINGS.bl.weightAndMeasurement}
              cargoValue={`${bl.gross_weight_kg ? `${bl.gross_weight_kg.toLocaleString('es-CO')} kg` : '--'} ${bl.measurement_cbm ? `• ${bl.measurement_cbm} CBM` : ''}`}
              footerInfo={
                bl.containers && bl.containers.length > 0
                  ? `Cont: ${bl.containers[0].container_number}`
                  : bl.freight_payment
                  ? `Flete: ${bl.freight_payment}`
                  : STRINGS.bl.maritimeDoc
              }
              onClick={() => navigate(`/bl/${bl.id}`)}
              actions={{
                onPreview: () => setPreviewBl(bl),
                onPrint: () => handlePrintPdf(bl),
                onEdit: () => navigate(`/bl/${bl.id}`),
                onDelete: () => handleDelete(bl.id),
              }}
            />
          ))
        )}
      </div>

      {/* TABLE (ESCRITORIO) */}
      <div className="hidden md:block erp-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            {STRINGS.bl.loadingBls}
          </div>
        ) : filteredBls.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Anchor className="w-10 h-10 mx-auto text-muted opacity-40" />
            <p className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {STRINGS.bl.emptyState}
            </p>
            <button onClick={() => navigate('/bl/new')} className="erp-btn-primary mx-auto text-xs">
              <Plus className="w-4 h-4" />
              <span>{STRINGS.bl.createFirst}</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>{STRINGS.bl.colBlNumber}</th>
                  <th>DO</th>
                  <th>{STRINGS.bl.colVessel}</th>
                  <th>{STRINGS.operations.colParties}</th>
                  <th>{STRINGS.bl.colFreight}</th>
                  <th>{STRINGS.common.status}</th>
                  <th className="text-right">{STRINGS.common.actions}</th>
                </tr>
              </thead>
              <tbody>
                {filteredBls.map((bl) => (
                  <tr
                    key={bl.id}
                    onClick={() => navigate(`/bl/${bl.id}`)}
                    className="cursor-pointer hover:bg-surface-raised transition-colors"
                  >
                    <td>
                      <div className="font-mono font-bold text-sm" style={{ color: 'var(--brand-orange-text)' }}>
                        HBL-{bl.bl_number}
                      </div>
                      {bl.booking_number && (
                        <div className="text-[10px] text-muted mt-0.5 font-mono">
                          BKG: {bl.booking_number}
                        </div>
                      )}
                    </td>

                    <td>
                      {bl.do_number ? (
                        <span className="erp-badge-slate font-mono text-xs">
                          {bl.do_number}
                        </span>
                      ) : (
                        <span className="text-muted text-xs font-mono">{STRINGS.common.sinDo}</span>
                      )}
                    </td>

                    <td>
                      <div className="font-semibold text-xs">{bl.ocean_vessel || '--'}</div>
                      <div className="text-[11px] text-muted flex items-center gap-1 font-mono mt-0.5">
                        <span>{bl.place_of_receipt || '--'}</span>
                        <ArrowRight className="w-3 h-3" />
                        <span>{bl.port_of_discharge || '--'}</span>
                        {bl.voyage_number && (
                          <span className="text-muted font-normal">(VOY: {bl.voyage_number})</span>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className="font-medium text-xs truncate max-w-[200px]" title={bl.shipper_name}>
                        {bl.shipper_name || '--'}
                      </div>
                      <div className="text-[11px] text-muted truncate max-w-[200px]" title={bl.consignee_name}>
                        {bl.consignee_name || STRINGS.common.sinConsignatario}
                      </div>
                    </td>

                    <td>
                      <div className="font-mono text-xs font-medium">
                        {bl.freight_payment || (bl.gross_weight_kg ? `${bl.gross_weight_kg.toLocaleString('es-CO')} kg` : '--')}
                      </div>
                      {bl.measurement_cbm && (
                        <div className="text-[10px] text-muted font-mono">
                          {bl.measurement_cbm} CBM
                        </div>
                      )}
                    </td>

                    <td onClick={(e) => e.stopPropagation()}>
                      <select
                        value={bl.status}
                        onChange={(e) => handleStatusChange(bl.id, e.target.value as any, e)}
                        className={`text-xs py-1 px-2.5 rounded-full font-bold uppercase transition-all cursor-pointer ${statusBadgeClass(bl.status)}`}
                        style={{ border: 'none', outline: 'none' }}
                      >
                        <option value="borrador">{STRINGS.common.statusDraft}</option>
                        <option value="emitido">{STRINGS.bl.statusIssued}</option>
                        <option value="anulado">{STRINGS.bl.statusVoided}</option>
                      </select>
                    </td>

                    <td className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Vista Previa PDF */}
                        <button
                          onClick={() => setPreviewBl(bl)}
                          className="erp-icon-btn"
                          title={STRINGS.bl.previewTitle}
                          aria-label={STRINGS.bl.previewTitle}
                        >
                          <Eye className="w-4 h-4 text-sky-500" />
                        </button>

                        {/* Imprimir PDF */}
                        <button
                          onClick={(e) => handlePrintPdf(bl, e)}
                          className="erp-icon-btn"
                          title={STRINGS.common.exportPdf}
                          aria-label={STRINGS.common.exportPdf}
                        >
                          <Printer className="w-4 h-4 text-indigo-500" />
                        </button>

                        {/* Editar */}
                        <button
                          onClick={() => navigate(`/bl/${bl.id}`)}
                          className="erp-icon-btn"
                          title={STRINGS.bl.editBl}
                          aria-label={STRINGS.common.edit}
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        {/* Eliminar */}
                        <button
                          onClick={(e) => handleDelete(bl.id, e)}
                          className="erp-icon-btn text-rose-500 hover:text-rose-600"
                          title={STRINGS.bl.deleteBl}
                          aria-label={STRINGS.common.delete}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL DE VISTA PREVIA */}
      {previewBl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="erp-card w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-default)' }}>
              <div>
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Anchor className="w-4 h-4 text-[#ff6600]" />
                  {STRINGS.common.preview} — HBL-{previewBl.bl_number}
                </h3>
                <p className="text-xs text-muted mt-0.5">{previewBl.ocean_vessel} / VOY {previewBl.voyage_number}</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePrintPdf(previewBl)}
                  className="erp-btn-primary text-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{STRINGS.common.printPdf}</span>
                </button>

                <button
                  onClick={() => setPreviewBl(null)}
                  className="erp-icon-btn ml-1"
                  aria-label={STRINGS.common.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body iframe */}
            <div className="flex-1 overflow-auto p-4 bg-slate-100 dark:bg-slate-900 flex justify-center">
              <iframe
                title={STRINGS.bl.previewTitle}
                srcDoc={buildBlHtml(previewBl)}
                className="w-full max-w-[1050px] h-[55vh] sm:h-[760px] bg-white shadow-xl border rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
