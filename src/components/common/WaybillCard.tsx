import React from 'react';
import { ArrowRight } from 'lucide-react';
import { STRINGS } from '../../constants/strings';
import { ListActionGroup } from './ListActionGroup';

export interface WaybillCardProps {
  documentNumber: string;
  subtitle: string;
  status: string;
  onStatusChange: (newStatus: string) => void;
  statusOptions: { value: string; label: string }[];
  shipperName?: string | null;
  consigneeName?: string | null;
  carrierName: string;
  carrierDetail?: string | null;
  routeOrigin: string;
  routeDestination: string;
  dateValue?: string | null;
  cargoValue?: string | null;
  footerInfo?: string | null;
  onClick: () => void;
  actions: {
    onPrint: () => void;
    onEdit: () => void;
    onDelete: () => void;
  };
}

/**
 * Tarjeta móvil de guías (AWB / BL). Usa la misma estructura que el resto de tarjetas de lista:
 * encabezado (número + subtítulo + estado), partes, grid de métricas y pie con texto + acciones.
 */
export const WaybillCard: React.FC<WaybillCardProps> = ({
  documentNumber,
  subtitle,
  status,
  onStatusChange,
  statusOptions,
  shipperName,
  consigneeName,
  carrierName,
  carrierDetail,
  routeOrigin,
  routeDestination,
  dateValue,
  cargoValue,
  footerInfo,
  onClick,
  actions,
}) => {
  return (
    <div className="erp-card erp-card-interactive p-4 space-y-3" onClick={onClick}>
      {/* Encabezado: número, subtítulo y estado */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono font-bold text-sm truncate" style={{ color: 'var(--brand-orange)' }}>
            {documentNumber}
          </div>
          <div className="text-[10px] font-sans font-medium uppercase truncate" style={{ color: 'var(--text-muted)' }}>
            {subtitle}
          </div>
        </div>

        <div onClick={(e) => e.stopPropagation()}>
          <select
            value={status}
            onChange={(e) => onStatusChange(e.target.value)}
            className="erp-select text-[11px] py-1 px-2.5 w-auto font-medium cursor-pointer shrink-0"
            style={{
              borderColor:
                status === 'emitida' || status === 'emitido'
                  ? 'rgba(16, 185, 129, 0.4)'
                  : status === 'anulada' || status === 'anulado'
                  ? 'rgba(239, 68, 68, 0.4)'
                  : 'rgba(249, 115, 22, 0.4)',
              color:
                status === 'emitida' || status === 'emitido'
                  ? '#10b981'
                  : status === 'anulada' || status === 'anulado'
                  ? '#ef4444'
                  : '#f97316',
            }}
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Partes */}
      <div className="space-y-0.5">
        <div className="font-semibold text-xs truncate" style={{ color: 'var(--text-primary)' }}>
          {consigneeName || STRINGS.common.sinConsignatario}
        </div>
        <div className="text-[10px] truncate text-muted">
          {STRINGS.common.shipperPrefix} {shipperName || '--'}
        </div>
      </div>

      {/* Transportador y ruta */}
      <div className="grid grid-cols-2 gap-2 text-xs pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
        <div className="min-w-0">
          <span className="erp-label text-[9px] mb-0.5">{STRINGS.shipmentCreate.carrier}</span>
          <div className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
            {carrierName || '--'}
          </div>
          {carrierDetail && <div className="text-[10px] text-muted font-mono truncate">{carrierDetail}</div>}
        </div>
        <div className="min-w-0 text-right">
          <span className="erp-label text-[9px] mb-0.5">{STRINGS.common.route}</span>
          <div className="font-mono text-[11px] flex items-center justify-end gap-1 truncate" style={{ color: 'var(--text-primary)' }}>
            <span className="truncate">{routeOrigin || '--'}</span>
            <ArrowRight className="w-3 h-3 text-muted shrink-0" />
            <span className="truncate">{routeDestination || '--'}</span>
          </div>
        </div>
      </div>

      {/* Peso / volumen y fecha */}
      <div className="grid grid-cols-2 gap-2 text-xs pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
        <div className="min-w-0">
          <span className="erp-label text-[9px] mb-0.5">{STRINGS.bl.weightAndMeasurement}</span>
          <div className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
            {cargoValue || '--'}
          </div>
        </div>
        <div className="text-right">
          <span className="erp-label text-[9px] mb-0.5">{STRINGS.bl.colDate}</span>
          <div className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {dateValue || '--'}
          </div>
        </div>
      </div>

      {/* Pie: flete + acciones */}
      <div
        className="flex items-center justify-between gap-1 pt-2"
        style={{ borderTop: '1px solid var(--border-subtle)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-[10px] text-muted truncate">{footerInfo || '--'}</div>
        <ListActionGroup onEdit={actions.onEdit} onPdf={actions.onPrint} onDelete={actions.onDelete} />
      </div>
    </div>
  );
};

export default WaybillCard;
