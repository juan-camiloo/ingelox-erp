import React from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Eye,
  Printer,
  FileSpreadsheet,
  Trash2,
  Save,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { STRINGS } from '../../constants/strings';

export interface ToolbarExtraAction {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  title?: string;
}

export interface ToolbarStepNavigation {
  currentStep: number;
  totalSteps: number;
  onPrev: () => void;
  onNext: () => void;
}

export interface DocumentDetailToolbarProps {
  onPreview?: () => void;
  onPrintPdf?: () => void;
  onExportExcel?: () => void;
  isExportingExcel?: boolean;
  onDelete?: () => void;
  onSave: () => void;
  isSaving?: boolean;
  /** Acciones de flujo (ej: Generar Operación de Tráfico / Generar Instrucción). */
  extraActions?: ToolbarExtraAction[];
  /** Navegación opcional entre pasos para formularios multipaso (AWB / BL). */
  stepNavigation?: ToolbarStepNavigation;
  className?: string;
}

/**
 * Barra inferior flotante (Sticky Action Dock) para vistas de detalle y edición de documentos.
 * Mantiene siempre accesibles las acciones del documento (Vista Previa, Generar PDF, Exportar Excel,
 * acciones de flujo, navegación entre pasos, Eliminar y Guardar) durante el desplazamiento por la página,
 * sin menús desplegables que se oculten tras el panel lateral ni saturar el encabezado superior.
 */
export const DocumentDetailToolbar: React.FC<DocumentDetailToolbarProps> = ({
  onPreview,
  onPrintPdf,
  onExportExcel,
  isExportingExcel = false,
  onDelete,
  onSave,
  isSaving = false,
  extraActions = [],
  stepNavigation,
  className = '',
}) => {
  return (
    <div
      className={`sticky bottom-2 sm:bottom-3 z-30 mt-4 erp-card p-2.5 sm:px-4 sm:py-3 shadow-2xl backdrop-blur-md transition-all ${className}`}
      style={{
        backgroundColor: 'var(--surface-default)',
        borderColor: 'var(--border-default)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Grupo izquierdo: utilidades del documento y flujo */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {onPreview && (
            <button
              type="button"
              onClick={onPreview}
              className="erp-btn-secondary text-xs py-2 px-2.5 sm:px-3"
              title={STRINGS.common.preview}
              aria-label={STRINGS.common.preview}
            >
              <Eye className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="hidden md:inline">{STRINGS.common.preview}</span>
            </button>
          )}

          {onPrintPdf && (
            <button
              type="button"
              onClick={onPrintPdf}
              className="erp-btn-secondary text-xs py-2 px-2.5 sm:px-3"
              title={STRINGS.common.printPdf}
              aria-label={STRINGS.common.printPdf}
            >
              <Printer className="w-4 h-4 text-indigo-400 shrink-0" />
              <span className="hidden md:inline">{STRINGS.common.printPdf}</span>
            </button>
          )}

          {onExportExcel && (
            <button
              type="button"
              onClick={onExportExcel}
              disabled={isExportingExcel}
              className="erp-btn-secondary text-xs py-2 px-2.5 sm:px-3 disabled:opacity-40"
              title={STRINGS.common.exportExcel}
              aria-label={STRINGS.common.exportExcel}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="hidden md:inline">{STRINGS.common.exportExcel}</span>
            </button>
          )}

          {extraActions.map((a) => (
            <button
              key={a.label}
              type="button"
              onClick={a.onClick}
              className="erp-btn-secondary text-xs py-2 px-2.5 sm:px-3"
              title={a.title || a.label}
              aria-label={a.title || a.label}
            >
              <a.icon className="w-4 h-4 text-[#ff6600] shrink-0" />
              <span className="hidden lg:inline">{a.label}</span>
            </button>
          ))}
        </div>

        {/* Grupo derecho: navegación por pasos + eliminar + guardar */}
        <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
          {stepNavigation && (
            <>
              <button
                type="button"
                onClick={stepNavigation.onPrev}
                disabled={stepNavigation.currentStep === 1}
                className="erp-btn-secondary text-xs py-2 px-2.5 sm:px-3 disabled:opacity-40 disabled:cursor-not-allowed"
                title={STRINGS.common.prev}
                aria-label={STRINGS.common.prev}
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{STRINGS.common.prev}</span>
              </button>

              <span
                className="text-[11px] font-mono font-semibold px-1.5 hidden lg:inline whitespace-nowrap"
                style={{ color: 'var(--text-muted)' }}
              >
                {STRINGS.common.step} {stepNavigation.currentStep} {STRINGS.common.of} {stepNavigation.totalSteps}
              </span>

              {stepNavigation.currentStep < stepNavigation.totalSteps && (
                <button
                  type="button"
                  onClick={stepNavigation.onNext}
                  className="erp-btn-secondary text-xs py-2 px-2.5 sm:px-3"
                  title={STRINGS.common.next}
                  aria-label={STRINGS.common.next}
                >
                  <span className="hidden sm:inline">{STRINGS.common.next}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              )}

              <div
                className="w-px h-5 mx-0.5 hidden sm:block"
                style={{ backgroundColor: 'var(--border-default)' }}
              />
            </>
          )}

          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="erp-btn-danger text-xs py-2 px-2.5 sm:px-3"
              title={STRINGS.common.delete}
              aria-label={STRINGS.common.delete}
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">{STRINGS.common.delete}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="erp-btn-primary text-xs py-2 px-3.5 sm:px-4"
          >
            <Save className="w-4 h-4 shrink-0" />
            <span>{isSaving ? STRINGS.common.saving : STRINGS.common.save}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default DocumentDetailToolbar;
