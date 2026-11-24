import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Printer,
  Eye,
  Edit2,
  Trash2,
  FileSpreadsheet,
} from 'lucide-react';
import type { Quotation } from '../types/commercial';
import { QuotationService } from '../services/commercialService';
import { usePdfGenerator } from '../hooks/usePdfGenerator';
import { buildQuotationHtml } from '../templates/quotationPdfTemplate';
import { MarqueeText } from '../components/common/MarqueeText';
import { STRINGS } from '../constants/strings';

export const QuotationsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const navigate = useNavigate();
  const { printHtml, previewHtml } = usePdfGenerator();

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

  const handlePreview = (q: Quotation) => {
    const html = buildQuotationHtml(q);
    previewHtml(html, `Cotización ${q.consecutivo} — INGELOX`);
  };

  const handleChangeStatus = async (q: Quotation, nextStatus: Quotation['estado']) => {
    await QuotationService.updateQuotationStatus(q.id, nextStatus);
    await loadQuotations();
  };

  const handleDelete = async (q: Quotation) => {
    if (!confirm(`¿Eliminar la cotización ${q.consecutivo} de ${q.cliente_nombre}?`)) return;
    await QuotationService.deleteQuotation(q.id);
    await loadQuotations();
  };

  const filtered = quotations.filter((q) => {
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
      <div className="erp-filter-bar">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-disabled)' }} />
          <input
            type="text"
            placeholder={STRINGS.quotations.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="erp-search-input"
          />
        </div>
      </div>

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
                        ? 'X · Expo'
                        : quote.tipo_embarque === 'IMPORTACION'
                        ? 'M · Impo'
                        : 'N · Nacional'
                      : quote.consecutivo.startsWith('X')
                      ? 'X · Expo'
                      : quote.consecutivo.startsWith('M')
                      ? 'M · Impo'
                      : 'N · Nacional'}
                  </div>
                </div>

                <div onClick={(e) => e.stopPropagation()}>
                  <select
                    value={quote.estado}
                    onChange={(e) => handleChangeStatus(quote, e.target.value as any)}
                    className="erp-select text-[11px] py-1 px-2 font-bold w-auto"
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
                <div className="erp-action-group">
                  <button
                    onClick={() => handlePreview(quote)}
                    title={STRINGS.common.preview}
                    className="erp-action-btn erp-action-btn-view"
                    aria-label={STRINGS.common.preview}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handlePrint(quote)}
                    title={STRINGS.common.exportPdf}
                    className="erp-action-btn erp-action-btn-print"
                    aria-label={STRINGS.common.printPdf}
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => navigate(`/instructions/new?quotationId=${quote.id}`)}
                    title={STRINGS.common.generateInstruction}
                    className="erp-action-btn erp-action-btn-excel"
                    aria-label={STRINGS.common.generateInstruction}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => navigate(`/quotations/new?id=${quote.id}`)}
                    title={STRINGS.quotations.editTooltip}
                    className="erp-action-btn erp-action-btn-edit"
                    aria-label={STRINGS.common.edit}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(quote)}
                    title={STRINGS.quotations.deleteTooltip}
                    className="erp-action-btn erp-action-btn-delete"
                    aria-label={STRINGS.common.delete}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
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
                  Cargando cotizaciones...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
                  No hay cotizaciones registradas. Crea una nueva para comenzar.
                </td>
              </tr>
            ) : (
              filtered.map((quote) => (
                <tr key={quote.id} className="erp-tr">
                  <td className="erp-td font-mono font-bold whitespace-nowrap" style={{ color: 'var(--brand-orange)' }}>
                    <div>{quote.consecutivo}</div>
                    <div className="text-[9px] font-sans font-medium uppercase mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {quote.tipo_embarque
                        ? quote.tipo_embarque === 'EXPORTACION'
                          ? 'X · Expo'
                          : quote.tipo_embarque === 'IMPORTACION'
                          ? 'M · Impo'
                          : 'N · Nacional'
                        : quote.consecutivo.startsWith('X')
                        ? 'X · Expo'
                        : quote.consecutivo.startsWith('M')
                        ? 'M · Impo'
                        : quote.consecutivo.startsWith('N')
                        ? 'N · Nacional'
                        : ''}
                    </div>
                  </td>
                  <td className="erp-td whitespace-nowrap">
                    <div className="text-[11px]" style={{ color: 'var(--text-primary)' }}>{quote.fecha}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Val: {quote.validez}</div>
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
                  <td className="erp-td whitespace-nowrap">
                    <select
                      value={quote.estado}
                      onChange={(e) => handleChangeStatus(quote, e.target.value as any)}
                      className={`text-[10px] font-bold uppercase rounded-lg px-2 py-1 cursor-pointer transition-colors border-0 shrink-0 whitespace-nowrap ${
                        quote.estado === 'aprobada'
                          ? 'erp-badge-emerald'
                          : quote.estado === 'rechazada'
                          ? 'erp-badge-danger'
                          : quote.estado === 'borrador'
                          ? 'erp-badge-slate'
                          : 'erp-badge-orange'
                      }`}
                      style={{ background: 'var(--surface-raised)' }}
                    >
                      <option value="borrador">{STRINGS.common.statusDraft}</option>
                      <option value="enviada">{STRINGS.quotationCreate.statusSent}</option>
                      <option value="aprobada">{STRINGS.quotationCreate.statusApproved}</option>
                      <option value="rechazada">{STRINGS.quotationCreate.statusRejected}</option>
                    </select>
                  </td>
                  <td className="erp-td text-right whitespace-nowrap">
                    <div className="erp-action-group">
                      <button
                        onClick={() => handlePreview(quote)}
                        title={STRINGS.quotations.previewModalTooltip}
                        className="erp-action-btn erp-action-btn-view"
                        aria-label={STRINGS.common.preview}
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => navigate(`/quotations/new?id=${quote.id}`)}
                        title={STRINGS.quotations.editTooltip}
                        className="erp-action-btn erp-action-btn-edit"
                        aria-label={STRINGS.quotations.editTooltip}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handlePrint(quote)}
                        title={STRINGS.common.exportPdf}
                        className="erp-action-btn erp-action-btn-print"
                        aria-label={STRINGS.common.printPdf}
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => navigate(`/instructions/new?quotationId=${quote.id}`)}
                        title={STRINGS.common.generateInstruction}
                        className="erp-action-btn erp-action-btn-excel"
                        aria-label={STRINGS.common.generateInstruction}
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(quote)}
                        title={STRINGS.quotations.deleteTooltip}
                        className="erp-action-btn erp-action-btn-delete"
                        aria-label={STRINGS.common.delete}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
