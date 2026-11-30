import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
} from 'lucide-react';
import type { ShippingInstruction } from '../types/commercial';
import { ShippingInstructionService } from '../services/commercialService';
import { usePdfGenerator } from '../hooks/usePdfGenerator';
import { buildInstructionHtml } from '../templates/instructionPdfTemplate';
import { MarqueeText } from '../components/common/MarqueeText';
import { ListActionGroup } from '../components/common/ListActionGroup';
import { ListFilterBar } from '../components/common/ListFilterBar';
import { STRINGS } from '../constants/strings';

export const InstructionsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [instructions, setInstructions] = useState<ShippingInstruction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState<'all' | 'borrador' | 'finalizada'>('all');
  const navigate = useNavigate();

  const { printHtml } = usePdfGenerator();

  const loadInstructions = async () => {
    setLoading(true);
    try {
      const data = await ShippingInstructionService.getInstructions();
      setInstructions(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInstructions();
  }, []);

  useEffect(() => {
    const urlQuery = searchParams.get('search');
    if (urlQuery !== null) {
      setSearchQuery(urlQuery);
    }
  }, [searchParams]);

  const handlePrintPdf = (inst: ShippingInstruction) => {
    const html = buildInstructionHtml(inst, inst.concepts);
    printHtml(html, {
      title: `Instrucción de Embarque ${inst.do_number} — INGELOX`,
      orientation: 'landscape',
    });
  };

  const handleChangeStatus = async (inst: ShippingInstruction, nextStatus: 'borrador' | 'finalizada') => {
    await ShippingInstructionService.updateInstructionStatus(inst.id, nextStatus);
    await loadInstructions();
  };

  const handleDelete = async (inst: ShippingInstruction) => {
    if (!confirm(`${STRINGS.instructions.confirmDelete} (${inst.do_number} — ${inst.cliente})`)) return;
    await ShippingInstructionService.deleteInstruction(inst.id);
    await loadInstructions();
  };

  const filtered = instructions.filter((i) => {
    if (statusFilter !== 'all' && i.estado !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const term = searchQuery.toLowerCase();
    return (
      i.do_number.toLowerCase().includes(term) ||
      i.cliente.toLowerCase().includes(term) ||
      i.comercial.toLowerCase().includes(term) ||
      i.ruta.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="erp-page-title">{STRINGS.instructions.title}</h1>
          <p className="erp-page-subtitle">
            {STRINGS.instructions.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            onClick={() => navigate('/instructions/new')}
            className="erp-btn-primary"
          >
            <Plus className="w-4 h-4" />
            <span>{STRINGS.instructions.newInstruction}</span>
          </button>
        </div>
      </div>

      {/* FILTROS Y BÚSQUEDA */}
      <ListFilterBar
        tabs={[
          { value: 'all', label: STRINGS.common.all },
          { value: 'borrador', label: STRINGS.common.statusDraft },
          { value: 'finalizada', label: STRINGS.instructionCreate.statusFinished },
        ]}
        activeTab={statusFilter}
        onTabChange={setStatusFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={STRINGS.instructions.searchPlaceholder}
      />

      {/* MOBILE CARDS VIEW (< md) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="erp-card py-12 text-center" style={{ color: 'var(--text-muted)' }}>
            {STRINGS.common.loading}
          </div>
        ) : filtered.length === 0 ? (
          <div className="erp-card py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            {STRINGS.instructions.emptyState}
          </div>
        ) : (
          filtered.map((inst) => (
            <div
              key={inst.id}
              className="erp-card erp-card-interactive p-4 space-y-3"
              onClick={() => navigate(`/instructions/new?id=${inst.id}`)}
            >
              {/* Header: DO, via and status selector */}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono font-bold text-sm" style={{ color: 'var(--brand-orange)' }}>
                    {inst.do_number}
                  </div>
                  <div className="text-[10px] font-sans font-medium uppercase" style={{ color: 'var(--text-muted)' }}>
                    {inst.via} · {inst.modalidad || STRINGS.common.generalCategory}
                  </div>
                </div>

                <div onClick={(e) => e.stopPropagation()}>
                  <select
                    value={inst.estado}
                    onChange={(e) => handleChangeStatus(inst, e.target.value as 'borrador' | 'finalizada')}
                    className="erp-select text-[11px] py-1 px-2.5 w-auto font-medium cursor-pointer shrink-0"
                    style={{
                      borderColor: inst.estado === 'finalizada' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(249, 115, 22, 0.4)',
                      color: inst.estado === 'finalizada' ? '#10b981' : '#f97316',
                    }}
                  >
                    <option value="borrador">{STRINGS.common.statusDraft}</option>
                    <option value="finalizada">{STRINGS.instructionCreate.statusFinished}</option>
                  </select>
                </div>
              </div>

              {/* Client & Route */}
              <div className="space-y-0.5">
                <div className="font-semibold text-xs truncate" style={{ color: 'var(--text-primary)' }}>
                  {inst.cliente}
                </div>
                {inst.ruta && (
                  <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                    {STRINGS.instructions.routePrefix} {inst.ruta}
                  </div>
                )}
              </div>

              {/* Commercial & Created Date */}
              <div className="grid grid-cols-2 gap-2 text-xs pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <div>
                  <span className="erp-label text-[9px] mb-0.5">{STRINGS.instructions.colCommercial}</span>
                  <div className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                    {inst.comercial || '--'}
                  </div>
                </div>
                <div className="text-right">
                  <span className="erp-label text-[9px] mb-0.5">{STRINGS.instructions.colCreationDate}</span>
                  <div className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {inst.fecha_creacion}
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div
                className="flex items-center justify-between gap-1 pt-2"
                style={{ borderTop: '1px solid var(--border-subtle)' }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="text-[10px] text-muted truncate">
                  {STRINGS.instructions.offerPrefix} {inst.oferta || '--'}
                </div>
                <ListActionGroup
                  onEdit={() => navigate(`/instructions/new?id=${inst.id}`)}
                  editTitle={STRINGS.instructions.editTooltip}
                  onPdf={() => handlePrintPdf(inst)}
                  pdfTitle={STRINGS.common.printPdf}
                  onDelete={() => handleDelete(inst)}
                  deleteTitle={STRINGS.instructions.deleteTooltip}
                />
              </div>
            </div>
          ))
        )}
      </div>

      {/* TABLA DE INSTRUCCIONES (Desktop >= md) */}
      <div className="hidden md:block erp-table-container">
        <table className="erp-table">
          <thead>
            <tr>
              <th className="erp-th">{STRINGS.instructions.colDo}</th>
              <th className="erp-th">{STRINGS.common.creationDate}</th>
              <th className="erp-th">{STRINGS.common.client}</th>
              <th className="erp-th">{STRINGS.instructionCreate.commercial}</th>
              <th className="erp-th">{STRINGS.instructionCreate.modality}</th>
              <th className="erp-th">{STRINGS.common.route}</th>
              <th className="erp-th">{STRINGS.common.status}</th>
              <th className="erp-th text-right">{STRINGS.common.actions}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                  {STRINGS.common.loading}
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {STRINGS.instructions.emptyState}
                </td>
              </tr>
            ) : (
              filtered.map((inst) => (
                <tr
                  key={inst.id}
                  className="erp-tr cursor-pointer"
                  onClick={() => navigate(`/instructions/new?id=${inst.id}`)}
                >
                  <td className="erp-td font-mono font-bold whitespace-nowrap" style={{ color: 'var(--brand-orange)' }}>
                    {inst.do_number}
                  </td>
                  <td className="erp-td font-mono text-[11px] whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    {inst.fecha_creacion}
                  </td>
                  <td className="erp-td font-semibold" style={{ color: 'var(--text-primary)' }}>
                    <MarqueeText
                      text={inst.cliente}
                      containerClassName="max-w-[180px] sm:max-w-[240px]"
                      className="font-semibold"
                    />
                  </td>
                  <td className="erp-td whitespace-nowrap">
                    <div className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>{inst.comercial}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{STRINGS.instructions.offerPrefix} {inst.oferta || '--'}</div>
                  </td>
                  <td className="erp-td whitespace-nowrap">
                    <div className="text-[11px] font-bold" style={{ color: 'var(--text-primary)' }}>{inst.via}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{inst.modalidad}</div>
                  </td>
                  <td className="erp-td font-mono text-[11px] whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    <MarqueeText
                      text={inst.ruta || '--'}
                      containerClassName="max-w-[140px] sm:max-w-[180px]"
                      className="font-mono text-[11px]"
                    />
                  </td>
                  <td className="erp-td whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={inst.estado}
                      onChange={(e) => handleChangeStatus(inst, e.target.value as 'borrador' | 'finalizada')}
                      className="erp-select text-[11px] py-1 px-2.5 w-auto font-medium cursor-pointer shrink-0"
                      style={{
                        borderColor: inst.estado === 'finalizada' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(249, 115, 22, 0.4)',
                        color: inst.estado === 'finalizada' ? '#10b981' : '#f97316'
                      }}
                    >
                      <option value="borrador">{STRINGS.common.statusDraft}</option>
                      <option value="finalizada">{STRINGS.instructionCreate.statusFinished}</option>
                    </select>
                  </td>
                  <td className="erp-td text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <ListActionGroup
                      onEdit={() => navigate(`/instructions/new?id=${inst.id}`)}
                      editTitle={STRINGS.instructions.editTooltip}
                      onPdf={() => handlePrintPdf(inst)}
                      pdfTitle={STRINGS.common.printPdf}
                      onDelete={() => handleDelete(inst)}
                      deleteTitle={STRINGS.instructions.deleteTooltip}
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
};
