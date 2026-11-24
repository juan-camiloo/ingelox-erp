import React from 'react';
import { Clock } from 'lucide-react';
import { STRINGS } from '../../constants/strings';

export interface DraftNoticeBannerProps {
  lastSavedAt?: string | null;
  draftNotice?: string | null;
  onDiscard?: () => void;
  className?: string;
  children?: React.ReactNode;
}

export const DraftNoticeBanner: React.FC<DraftNoticeBannerProps> = ({
  lastSavedAt,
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

      {/* Notificación de Borrador Restaurado o Slot Opcional (ej: precarga de tráfico) */}
      {draftNotice ? (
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
