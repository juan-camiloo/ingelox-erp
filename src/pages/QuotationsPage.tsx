import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
} from 'lucide-react';
import type { Quotation } from '../types/commercial';
import { QuotationService } from '../services/commercialService';
import { usePdfGenerator } from '../hooks/usePdfGenerator';
import { buildQuotationHtml } from '../templates/quotationPdfTemplate';
import { MarqueeText } from '../components/common/MarqueeText';
import { ListActionGroup } from '../components/common/ListActionGroup';
import { ListFilterBar } from '../components/common/ListFilterBar';
import { STRINGS } from '../constants/strings';

export const QuotationsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState<'all' | 'borrador' | 'enviada' | 'aprobada' | 'rechazada'>('all');
  const navigate = useNavigate();
  const { printHtml } = usePdfGenerator();

  const loadQuotations = async () => {
    setLoading(true);
    try {
      const data = await QuotationService.getQuotations();
      setQuotations(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuotations();
  }, []);

  useEffect(() => {
    const urlQuery = searchParams.get('search');
    if (urlQuery !== null) {
      setSearchQuery(urlQuery);
    }
  }, [searchParams]);

  const handlePrint = (q: Quotation) => {
    const html = buildQuotationHtml(q);
    printHtml(html, { title: `Cotización ${q.consecutivo} — INGELOX` });
  };

  const handleChangeStatus = async (q: Quotation, nextStatus: Quotation['estado']) => {
    await QuotationService.updateQuotationStatus(q.id, nextStatus);
    await loadQuotations();
  };

  const handleDelete = async (q: Quotation) => {
    if (!confirm(`${STRINGS.quotations.confirmDelete} (${q.consecutivo} — ${q.cliente_nombre})`)) return;
    await QuotationService.deleteQuotation(q.id);
    await loadQuotations();
  };

  const filtered = quotations.filter((q) => {
    if (statusFilter !== 'all' && q.estado !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const term = searchQuery.toLowerCase();
    return (
      q.consecutivo.toLowerCase().includes(term) ||
      q.cliente_nombre.toLowerCase().includes(term) ||
      q.cliente_nit.toLowerCase().includes(term) ||
      q.vendedor.toLowerCase().includes(term) ||
      (q.tipo_embarque && q.tipo_embarque.toLowerCase().includes(term)) ||
      (q.via && q.via.toLowerCase().includes(term))
    );
  });

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="erp-page-title">{STRINGS.quotations.title}</h1>
          <p className="erp-page-subtitle">
            {STRINGS.quotations.subtitle}
          </p>
        </div>

        <button
          onClick={() => navigate('/quotations/new')}
          className="erp-btn-primary shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{STRINGS.quotations.newQuotation}</span>
        </button>
      </div>

      {/* FILTROS Y BÚSQUEDA */}
      <ListFilterBar
        tabs={[
          { value: 'all', label: STRINGS.common.all },
          { value: 'borrador', label: STRINGS.common.statusDraft },
          { value: 'enviada', label: STRINGS.quotationCreate.statusSent },
          { value: 'aprobada', label: STRINGS.quotationCreate.statusApproved },
          { value: 'rechazada', label: STRINGS.quotationCreate.statusRejected },
        ]}
        activeTab={statusFilter}
        onTabChange={setStatusFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={STRINGS.quotations.searchPlaceholder}
      />

      {/* MOBILE CARDS VIEW (< md) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="erp-card py-12 text-center" style={{ color: 'var(--text-muted)' }}>
            {STRINGS.common.loading}
          </div>
        ) : filtered.length === 0 ? (
          <div className="erp-card py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            {STRINGS.quotations.emptyState}
          </div>
        ) : (
          filtered.map((quote) => (
            <div
              key={quote.id}
              className="erp-card erp-card-interactive p-4 space-y-3"
              onClick={() => navigate(`/quotations/new?id=${quote.id}`)}
            >
              {/* Header: Consecutivo, Tag & Status */}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono font-bold text-sm" style={{ color: 'var(--brand-orange)' }}>
                    {quote.consecutivo}
                  </div>
                  <div className="text-[10px] font-sans font-medium uppercase" style={{ color: 'var(--text-muted)' }}>
                    {quote.tipo_embarque
                      ? quote.tipo_embarque === 'EXPORTACION'
                        ? STRINGS.quotations.badgeExpo
                        : quote.tipo_embarque === 'IMPORTACION'
                        ? STRINGS.quotations.badgeImpo
                        : STRINGS.quotations.badgeNational
                      : quote.consecutivo.startsWith('X')
                      ? STRINGS.quotations.badgeExpo
                      : quote.consecutivo.startsWith('M')
                      ? STRINGS.quotations.badgeImpo
                      : STRINGS.quotations.badgeNational}
                  </div>
                </div>

                <div onClick={(e) => e.stopPropagation()}>
                  <select
                    value={quote.estado}
                    onChange={(e) => handleChangeStatus(quote, e.target.value as any)}
                    className="erp-select text-[11px] py-1 px-2.5 w-auto font-medium cursor-pointer shrink-0"
                    style={{
                      borderColor:
                        quote.estado === 'aprobada'
                          ? 'rgba(16, 185, 129, 0.4)'
                          : quote.estado === 'rechazada'
                          ? 'rgba(239, 68, 68, 0.4)'
                          : quote.estado === 'enviada'
                          ? 'rgba(56, 189, 248, 0.4)'
                          : 'rgba(249, 115, 22, 0.4)',
                      color:
                        quote.estado === 'aprobada'
                          ? '#10b981'
                          : quote.estado === 'rechazada'
                          ? '#ef4444'
                          : quote.estado === 'enviada'
                          ? '#38bdf8'
                          : '#f97316',
                    }}
                  >
                    <option value="borrador">{STRINGS.common.statusDraft}</option>
                    <option value="enviada">{STRINGS.quotationCreate.statusSent}</option>
                    <option value="aprobada">{STRINGS.quotationCreate.statusApproved}</option>
                    <option value="rechazada">{STRINGS.quotationCreate.statusRejected}</option>
                  </select>
                </div>
              </div>

              {/* Client & NIT */}
              <div className="space-y-0.5">
                <div className="font-semibold text-xs truncate" style={{ color: 'var(--text-primary)' }}>
                  {quote.cliente_nombre}
                </div>
                {quote.cliente_nit && (
                  <div className="text-[10px] font-mono text-muted">
                    NIT: {quote.cliente_nit}
                  </div>
                )}
              </div>

              {/* Dates & Commercial */}
              <div className="grid grid-cols-2 gap-2 text-xs pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <div>
                  <span className="erp-label text-[9px] mb-0.5">{STRINGS.quotations.colDateValidity}</span>
                  <div className="text-[11px]" style={{ color: 'var(--text-primary)' }}>
                    {quote.fecha}
                  </div>
                  <div className="text-[9px]" style={{ color: 'var(--text-muted)' }}>
                    {STRINGS.quotations.validUntilPrefix} {quote.validez}
                  </div>
                </div>
                <div className="text-right">
                  <span className="erp-label text-[9px] mb-0.5">{STRINGS.quotations.colTotalQuoted}</span>
                  <div className="font-mono font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                    {quote.moneda} {quote.total.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                  {STRINGS.quotations.advisorPrefix} {quote.vendedor || '--'}
                </div>
                <ListActionGroup
                  onEdit={() => navigate(`/quotations/new?id=${quote.id}`)}
                  editTitle={STRINGS.quotations.editTooltip}
                  onPdf={() => handlePrint(quote)}
                  pdfTitle={STRINGS.common.exportPdf}
                  onDelete={() => handleDelete(quote)}
                  deleteTitle={STRINGS.quotations.deleteTooltip}
                />
              </div>
            </div>
          ))
        )}
      </div>

      {/* TABLA DE COTIZACIONES (Desktop >= md) */}
      <div className="hidden md:block erp-table-container">
        <table className="erp-table">
          <thead>
            <tr>
              <th className="erp-th">{STRINGS.quotations.colOffer}</th>
              <th className="erp-th">{STRINGS.quotations.colValidity}</th>
              <th className="erp-th">{STRINGS.common.client}</th>
              <th className="erp-th">{STRINGS.quotationCreate.seller}</th>
              <th className="erp-th text-right">{STRINGS.common.subtotal}</th>
              <th className="erp-th text-right">{STRINGS.common.vat}</th>
              <th className="erp-th text-right">{STRINGS.common.total}</th>
              <th className="erp-th">{STRINGS.common.status}</th>
              <th className="erp-th text-right">{STRINGS.common.actions}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
                  {STRINGS.common.loading}
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {STRINGS.quotations.emptyState}
                </td>
              </tr>
            ) : (
              filtered.map((quote) => (
                <tr
                  key={quote.id}
                  className="erp-tr cursor-pointer"
                  onClick={() => navigate(`/quotations/new?id=${quote.id}`)}
                >
                  <td className="erp-td font-mono font-bold whitespace-nowrap" style={{ color: 'var(--brand-orange)' }}>
                    <div>{quote.consecutivo}</div>
                    <div className="text-[9px] font-sans font-medium uppercase mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {quote.tipo_embarque
                        ? quote.tipo_embarque === 'EXPORTACION'
                          ? STRINGS.quotations.badgeExpo
                          : quote.tipo_embarque === 'IMPORTACION'
                          ? STRINGS.quotations.badgeImpo
                          : STRINGS.quotations.badgeNational
                        : quote.consecutivo.startsWith('X')
                        ? STRINGS.quotations.badgeExpo
                        : quote.consecutivo.startsWith('M')
                        ? STRINGS.quotations.badgeImpo
                        : quote.consecutivo.startsWith('N')
                        ? STRINGS.quotations.badgeNational
                        : ''}
                    </div>
                  </td>
                  <td className="erp-td whitespace-nowrap">
                    <div className="text-[11px]" style={{ color: 'var(--text-primary)' }}>{quote.fecha}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{STRINGS.quotations.validUntilPrefix} {quote.validez}</div>
                  </td>
                  <td className="erp-td">
                    <MarqueeText
                      text={quote.cliente_nombre}
                      containerClassName="max-w-[180px] sm:max-w-[240px]"
                      className="font-semibold"
                    />
                    <div className="text-[10px] font-mono whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>NIT: {quote.cliente_nit}</div>
                  </td>
                  <td className="erp-td text-[11px] whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    {quote.vendedor}
                  </td>
                  <td className="erp-td text-right font-mono whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    {quote.moneda} {quote.subtotal.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="erp-td text-right font-mono whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                    {quote.moneda} {quote.total_iva.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="erp-td text-right font-mono font-bold whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                    <div>{quote.moneda} {quote.total.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    {quote.totales_normalizados && Object.keys(quote.totales_normalizados).length > 1 && (
                      <div className="flex flex-col items-end gap-0.5 mt-1">
                        {Object.entries(quote.totales_normalizados)
                          .filter(([curr]) => curr !== quote.moneda)
                          .map(([curr, t]) => (
                            <span
                              key={curr}
                              className="text-[10px] font-normal px-1.5 py-0.5 rounded"
                              style={{ background: 'var(--surface-sunken)', color: 'var(--text-muted)' }}
                              title={`TRM: ${t.trm ? t.trm.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '1.00'}`}
                            >
                              {curr} {t.total.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          ))}
                      </div>
                    )}
                  </td>
                  <td className="erp-td whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={quote.estado}
                      onChange={(e) => handleChangeStatus(quote, e.target.value as any)}
                      className="erp-select text-[11px] py-1 px-2.5 w-auto font-medium cursor-pointer shrink-0"
                      style={{
                        borderColor:
                          quote.estado === 'aprobada'
                            ? 'rgba(16, 185, 129, 0.4)'
                            : quote.estado === 'rechazada'
                            ? 'rgba(239, 68, 68, 0.4)'
                            : quote.estado === 'enviada'
                            ? 'rgba(56, 189, 248, 0.4)'
                            : 'rgba(249, 115, 22, 0.4)',
                        color:
                          quote.estado === 'aprobada'
                            ? '#10b981'
                            : quote.estado === 'rechazada'
                            ? '#ef4444'
                            : quote.estado === 'enviada'
                            ? '#38bdf8'
                            : '#f97316',
                      }}
                    >
                      <option value="borrador">{STRINGS.common.statusDraft}</option>
                      <option value="enviada">{STRINGS.quotationCreate.statusSent}</option>
                      <option value="aprobada">{STRINGS.quotationCreate.statusApproved}</option>
                      <option value="rechazada">{STRINGS.quotationCreate.statusRejected}</option>
                    </select>
                  </td>
                  <td className="erp-td text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <ListActionGroup
                      onEdit={() => navigate(`/quotations/new?id=${quote.id}`)}
                      editTitle={STRINGS.quotations.editTooltip}
                      onPdf={() => handlePrint(quote)}
                      pdfTitle={STRINGS.common.exportPdf}
                      onDelete={() => handleDelete(quote)}
                      deleteTitle={STRINGS.quotations.deleteTooltip}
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
