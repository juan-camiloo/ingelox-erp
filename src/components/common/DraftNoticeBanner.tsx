import React from 'react';
import { Clock, RotateCcw, Trash2 } from 'lucide-react';
import { STRINGS } from '../../constants/strings';

export interface DraftNoticeBannerProps {
  lastSavedAt?: string | null;
  /** Hora formateada de un borrador previo pendiente de restauración (Opt-In). */
  pendingDraftSavedAt?: string | null;
  /** Acción para restaurar el borrador pendiente. */
  onRestore?: () => void;
  /** Mensaje cuando el borrador ya fue restaurado. */
  draftNotice?: string | null;
  /** Acción para descartar el borrador (pendiente o restaurado). */
  onDiscard?: () => void;
  className?: string;
  children?: React.ReactNode;
}

export const DraftNoticeBanner: React.FC<DraftNoticeBannerProps> = ({
  lastSavedAt,
  pendingDraftSavedAt,
  onRestore,
  draftNotice,
  onDiscard,
  className = '',
  children,
}) => {
  return (
    <div
      className={`flex flex-col md:flex-row md:items-center justify-between gap-2.5 p-3 rounded-xl border bg-surface-raised text-xs ${className}`}
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      {/* Indicador de Autoguardado con Icono de Reloj */}
      <div className="flex items-center gap-2 min-w-0">
        <Clock className="w-4 h-4 text-emerald-500 shrink-0" />
        <span className="text-muted truncate">
          {lastSavedAt
            ? `${STRINGS.common.autoSaveSavedAt} ${lastSavedAt}`
            : STRINGS.common.autoSaveActive}
        </span>
      </div>

      {/* Estado 1: Borrador previo disponible (Restauración Opt-In bajo demanda) */}
      {pendingDraftSavedAt && onRestore ? (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="erp-badge-amber py-0.5 px-2.5 text-[11px] font-semibold">
            {`${STRINGS.common.draftAvailableAt} (${pendingDraftSavedAt})`}
          </span>
          <button
            type="button"
            onClick={onRestore}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ff6600] hover:bg-[#e55a00] text-white text-[11px] font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{STRINGS.common.restoreDraft}</span>
          </button>
          {onDiscard && (
            <button
              type="button"
              onClick={onDiscard}
              className="inline-flex items-center gap-1 text-rose-500 hover:text-rose-600 underline text-[11px] font-bold ml-0.5 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>{STRINGS.common.discardDraft}</span>
            </button>
          )}
        </div>
      ) : draftNotice ? (
        /* Estado 2: Borrador ya restaurado por el usuario */
        <div className="flex items-center gap-2 flex-wrap">
          <span className="erp-badge-emerald py-0.5 px-2.5 text-[11px] font-semibold">
            {draftNotice}
          </span>
          {onDiscard && (
            <button
              type="button"
              onClick={onDiscard}
              className="text-rose-500 hover:text-rose-600 underline text-[11px] font-bold ml-1 cursor-pointer"
            >
              {STRINGS.common.discardDraft}
            </button>
          )}
        </div>
      ) : (
        children && <div className="flex items-center gap-1.5 shrink-0">{children}</div>
      )}
    </div>
  );
};

export default DraftNoticeBanner;
