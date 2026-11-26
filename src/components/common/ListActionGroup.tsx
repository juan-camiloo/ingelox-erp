import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Edit2, Printer, Trash2 } from 'lucide-react';
import { STRINGS } from '../../constants/strings';

export interface ListActionSecondary {
  onClick: (e: React.MouseEvent) => void;
  icon: LucideIcon;
  title: string;
  className?: string;
}

export interface ListActionGroupProps {
  onEdit?: (e: React.MouseEvent) => void;
  editTitle?: string;
  onPdf?: (e: React.MouseEvent) => void;
  pdfTitle?: string;
  secondaryAction?: ListActionSecondary;
  onDelete?: (e: React.MouseEvent) => void;
  deleteTitle?: string;
  className?: string;
}

/**
 * Grupo canónico de acciones para tarjetas y filas de tabla en listas del ERP.
 * Mantiene un máximo estricto de 3 acciones: Editar, Generar PDF (o acción secundaria) y Eliminar.
 */
export const ListActionGroup: React.FC<ListActionGroupProps> = ({
  onEdit,
  editTitle = STRINGS.common.edit,
  onPdf,
  pdfTitle = STRINGS.common.printPdf,
  secondaryAction,
  onDelete,
  deleteTitle = STRINGS.common.delete,
  className = '',
}) => {
  const SecondaryIcon = secondaryAction?.icon;

  return (
    <div
      className={`erp-action-group ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {onEdit && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit(e);
          }}
          className="erp-action-btn erp-action-btn-edit"
          title={editTitle}
          aria-label={editTitle}
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
      )}

      {secondaryAction && SecondaryIcon ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            secondaryAction.onClick(e);
          }}
          className={`erp-action-btn ${secondaryAction.className || 'erp-action-btn-print'}`}
          title={secondaryAction.title}
          aria-label={secondaryAction.title}
        >
          <SecondaryIcon className="w-3.5 h-3.5" />
        </button>
      ) : onPdf ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPdf(e);
          }}
          className="erp-action-btn erp-action-btn-print"
          title={pdfTitle}
          aria-label={pdfTitle}
        >
          <Printer className="w-3.5 h-3.5" />
        </button>
      ) : null}

      {onDelete && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(e);
          }}
          className="erp-action-btn erp-action-btn-delete"
          title={deleteTitle}
          aria-label={deleteTitle}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

export default ListActionGroup;
