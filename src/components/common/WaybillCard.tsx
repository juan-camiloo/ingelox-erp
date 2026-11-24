import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight, Eye, Printer, FileSpreadsheet, Download, Edit, Trash2 } from 'lucide-react';
import { STRINGS } from '../../constants/strings';

export interface WaybillCardProps {
  id: string;
  icon: LucideIcon;
  iconColorClass?: string;
  documentNumber: string;
  doNumber?: string | null;
  subBadge?: {
    text: string;
    icon?: LucideIcon;
    colorClass?: string;
  } | null;
  status: string;
  statusBadgeClass: string;
  onStatusChange: (newStatus: string) => void;
  statusOptions: { value: string; label: string }[];
  shipperName?: string | null;
  consigneeName?: string | null;
  carrierLabel: string;
  carrierName: string;
  carrierDetail?: string | null;
  routeOrigin: string;
  routeDestination: string;
  dateLabel: string;
  dateValue?: string | null;
  cargoLabel: string;
  cargoValue?: string | null;
  footerInfo?: string | null;
  onClick: () => void;
  actions: {
    onPreview?: () => void;
    onPrint?: () => void;
    onExcel?: () => void;
    onDownloadHtml?: () => void;
    onEdit: () => void;
    onDelete: () => void;
  };
}

export const WaybillCard: React.FC<WaybillCardProps> = ({
  icon: Icon,
  iconColorClass = 'text-sky-400',
  documentNumber,
  doNumber,
  subBadge,
  status,
  statusBadgeClass,
  onStatusChange,
  statusOptions,
  shipperName,
  consigneeName,
  carrierLabel,
  carrierName,
  carrierDetail,
  routeOrigin,
  routeDestination,
  dateLabel,
  dateValue,
  cargoLabel,
  cargoValue,
  footerInfo,
  onClick,
  actions,
}) => {
  return (
    <div
      className="erp-card erp-card-interactive p-4 space-y-3"
      onClick={onClick}
    >
      {/* Encabezado: Icono, Número de Documento, DO y Selector de Estado */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="p-1.5 rounded-lg shrink-0"
            style={{ backgroundColor: 'var(--surface-raised)' }}
          >
            <Icon className={`w-4 h-4 ${iconColorClass}`} />
          </span>
          <div className="min-w-0">
            <div
              className="font-mono font-bold text-sm tracking-wide truncate"
              style={{ color: 'var(--brand-orange-text)' }}
            >
              {documentNumber}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              {doNumber && (
                <span className="erp-badge-slate font-mono text-[9px] px-1.5 py-0.2 shrink-0">
                  DO: {doNumber}
                </span>
              )}
              {subBadge && (
                <span
                  className={`font-mono text-[9px] px-1.5 py-0.2 shrink-0 flex items-center gap-1 ${
                    subBadge.colorClass || 'erp-badge-slate'
                  }`}
                >
                  {subBadge.icon && <subBadge.icon className="w-2.5 h-2.5" />}
                  <span>{subBadge.text}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div onClick={(e) => e.stopPropagation()}>
          <select
            value={status}
            onChange={(e) => onStatusChange(e.target.value)}
            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase cursor-pointer ${statusBadgeClass}`}
            style={{ border: 'none', outline: 'none' }}
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Partes del contrato: Consignatario y Exportador / Remitente */}
      <div className="space-y-0.5 text-xs">
        <div className="font-semibold text-xs truncate text-primary">
          {consigneeName || STRINGS.common.noResults}
        </div>
        {shipperName && (
          <div className="text-[10px] text-muted truncate">
            {STRINGS.common.shipperPrefix} {shipperName}
          </div>
        )}
      </div>

      {/* Grid 2x2: Transportador, Ruta, Fecha y Especificación de Carga */}
      <div
        className="grid grid-cols-2 gap-2 text-xs pt-2"
        style={{ borderTop: '1px solid var(--border-subtle)' }}
      >
        <div className="min-w-0">
          <span className="erp-label text-[9px] mb-0.5">{carrierLabel}</span>
          <div className="font-medium text-[11px] truncate text-primary">
            {carrierName || '--'}
          </div>
          {carrierDetail && (
            <div className="text-[10px] text-muted font-mono truncate">
              {carrierDetail}
            </div>
          )}
        </div>
        <div className="min-w-0">
          <span className="erp-label text-[9px] mb-0.5">{STRINGS.common.route}</span>
          <div className="font-mono text-[11px] font-bold text-primary flex items-center gap-1 truncate">
            <span className="truncate">{routeOrigin || '--'}</span>
            <ArrowRight className="w-3 h-3 text-muted shrink-0" />
            <span className="truncate">{routeDestination || '--'}</span>
          </div>
        </div>
      </div>

      <div
        className="grid grid-cols-2 gap-2 text-xs pt-2"
        style={{ borderTop: '1px solid var(--border-subtle)' }}
      >
        <div>
          <span className="erp-label text-[9px] mb-0.5">{dateLabel}</span>
          <div className="font-mono text-[11px] font-medium text-primary">
            {dateValue || '--'}
          </div>
        </div>
        <div>
          <span className="erp-label text-[9px] mb-0.5">{cargoLabel}</span>
          <div className="font-medium text-[11px] truncate text-primary">
            {cargoValue || '--'}
          </div>
        </div>
      </div>

      {/* Footer: Metadata / Contenedor / Hijas y Botones de Acción */}
      <div
        className="flex items-center justify-between gap-1 pt-2"
        style={{ borderTop: '1px solid var(--border-subtle)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-[10px] text-muted font-mono truncate max-w-[160px]">
          {footerInfo || '--'}
        </div>
        <div className="erp-action-group">
          {actions.onPreview && (
            <button
              type="button"
              onClick={actions.onPreview}
              className="erp-action-btn erp-action-btn-view"
              title={STRINGS.common.preview}
              aria-label={STRINGS.common.preview}
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          )}
          {actions.onPrint && (
            <button
              type="button"
              onClick={actions.onPrint}
              className="erp-action-btn erp-action-btn-print"
              title={STRINGS.common.printPdf}
              aria-label={STRINGS.common.printPdf}
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          )}
          {actions.onExcel && (
            <button
              type="button"
              onClick={actions.onExcel}
              className="erp-action-btn erp-action-btn-excel"
              title={STRINGS.common.exportExcel}
              aria-label={STRINGS.common.exportExcel}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
            </button>
          )}
          {actions.onDownloadHtml && (
            <button
              type="button"
              onClick={actions.onDownloadHtml}
              className="erp-action-btn erp-action-btn-excel"
              title={STRINGS.blCreate.btnDownloadHtml}
              aria-label={STRINGS.blCreate.btnDownloadHtml}
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={actions.onEdit}
            className="erp-action-btn erp-action-btn-edit"
            title={STRINGS.common.edit}
            aria-label={STRINGS.common.edit}
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={actions.onDelete}
            className="erp-action-btn erp-action-btn-delete"
            title={STRINGS.common.delete}
            aria-label={STRINGS.common.delete}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default WaybillCard;
