'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  FileText,
  CheckCircle2,
  Clock,
  Ban,
  FileEdit,
  ArrowUpRight,
  Trash2,
  Building2,
  Sparkles,
  Cloud,
  Calendar,
  AlertTriangle,
  Archive,
  RefreshCw,
} from 'lucide-react';
import {
  ClientRecord,
  InvoiceRecord,
  InvoiceStatus,
  MONTH_SHORT_PT,
  calculateDasValue,
  calculateProportionalExcess20Limit,
  calculateProportionalLimit,
  formatCurrencyBRL,
  getInitials,
  maskDocument,
} from '@/lib/fiscal';
import { useMeiStore } from '@/lib/store';

interface DashboardViewProps {
  initialSection?: 'overview' | 'invoices';
  onNavigate: (tab: 'overview' | 'invoices' | 'emitir' | 'clients' | 'das' | 'profile') => void;
  onEmitForClient: (client: ClientRecord) => void;
  onEditDraft: (draft: InvoiceRecord) => void;
  onOpenDanfse: (invoice: InvoiceRecord) => void;
}

export function DashboardView({
  initialSection = 'overview',
  onNavigate,
  onEmitForClient,
  onEditDraft,
  onOpenDanfse,
}: DashboardViewProps) {
  const {
    user,
    profile,
    clients,
    invoices,
    dasGuides,
    hasLocalPendingSync,
    syncingCloud,
    setAuthModalOpen,
    syncLocalToCloud,
    deleteDraftInvoice,
    downloadAllXmlArchive,
    loadSampleWorkspace,
    dataLoading,
  } = useMeiStore();

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();
  const currentCompetencia = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const annualLimit = useMemo(
    () =>
      calculateProportionalLimit(
        profile?.mesAberturaAno || 1,
        profile?.enquadramento || 'servicos'
      ),
    [profile?.mesAberturaAno, profile?.enquadramento]
  );

  const excess20Limit = useMemo(
    () =>
      calculateProportionalExcess20Limit(
        profile?.mesAberturaAno || 1,
        profile?.enquadramento || 'servicos'
      ),
    [profile?.mesAberturaAno, profile?.enquadramento]
  );

  const authorizedYearInvoices = useMemo(
    () =>
      invoices.filter(
        (inv) => inv.status === 'authorized' && inv.competencia.startsWith(`${currentYear}-`)
      ),
    [invoices, currentYear]
  );

  const annualRevenue = useMemo(
    () => authorizedYearInvoices.reduce((acc, inv) => acc + inv.valorServicos, 0),
    [authorizedYearInvoices]
  );

  const monthRevenue = useMemo(
    () =>
      authorizedYearInvoices
        .filter((inv) => inv.competencia === currentCompetencia)
        .reduce((acc, inv) => acc + inv.valorServicos, 0),
    [authorizedYearInvoices, currentCompetencia]
  );

  const limitPercent = Math.min(100, Math.round((annualRevenue / annualLimit) * 1000) / 10);
  const rawPercent = (annualRevenue / annualLimit) * 100;
  const remainingLimit = Math.max(0, annualLimit - annualRevenue);

  const thermometerColor =
    rawPercent >= 100
      ? 'bg-[#ba1a1a]'
      : rawPercent >= 80
      ? 'bg-[#D97706]'
      : 'bg-[#006948]';

  const currentDas = dasGuides.find((d) => d.competencia === currentCompetencia);
  const dasValue = calculateDasValue(profile?.enquadramento || 'servicos').total;
  const daysToDasDue = 20 - currentDay;
  const showDasAlert =
    currentDas?.status !== 'paid' && daysToDasDue <= 7;

  const filteredInvoices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (selectedMonthFilter !== 'all' && inv.competencia !== selectedMonthFilter) {
        return false;
      }
      if (statusFilter !== 'all' && inv.status !== statusFilter) {
        return false;
      }
      if (q) {
        const numStr = String(inv.numeroNfse || '');
        return (
          inv.tomadorNome.toLowerCase().includes(q) ||
          inv.tomadorDocumento.includes(q) ||
          numStr.includes(q) ||
          inv.chaveAcesso.toLowerCase().includes(q) ||
          inv.atividadeTitulo.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [invoices, selectedMonthFilter, statusFilter, searchTerm]);

  const monthOptions = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const comp = `${currentYear}-${String(m).padStart(2, '0')}`;
      return {
        comp,
        label: `${MONTH_SHORT_PT[idx]} ${String(currentYear).slice(2)}`,
      };
    });
  }, [currentYear]);

  const renderStatusLabel = (status: InvoiceStatus) => {
    if (status === 'authorized') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#DEF7EC] text-[#03543F] text-xs font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Autorizada
        </span>
      );
    }
    if (status === 'error') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#ffdad6] text-[#93000a] text-xs font-semibold">
          <AlertTriangle className="w-3.5 h-3.5" />
          Com erro
        </span>
      );
    }
    if (status === 'processing') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FEF3C7] text-[#92400E] text-xs font-semibold">
          <Clock className="w-3.5 h-3.5" />
          Processando
        </span>
      );
    }
    if (status === 'cancelled') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-200 text-[#0b1c30] text-xs font-semibold">
          <Ban className="w-3.5 h-3.5" />
          Cancelada
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-[#545f73] text-xs font-semibold">
        <FileEdit className="w-3.5 h-3.5" />
        Rascunho
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-24 md:pb-8">
      {/* Barra de sincronização / Conta */}
      {(!user || hasLocalPendingSync) && (
        <div className="bg-white rounded-2xl px-4 py-3.5 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.04)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Cloud className="w-5 h-5 text-[#006948] shrink-0" />
            <p className="text-xs md:text-sm text-[#0b1c30]">
              {user && hasLocalPendingSync
                ? 'Você possui notas ou clientes criados antes do login neste navegador.'
                : 'Entre com sua conta Google ou e-mail e senha para salvar suas notas e XMLs na nuvem.'}
            </p>
          </div>
          {user && hasLocalPendingSync ? (
            <button
              type="button"
              disabled={syncingCloud}
              onClick={syncLocalToCloud}
              className="h-10 px-4 rounded-xl bg-[#006948] text-white text-xs font-semibold cursor-pointer"
            >
              {syncingCloud ? 'Sincronizando...' : 'Importar para minha conta'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="h-10 px-4 rounded-xl bg-[#006948] hover:bg-[#005137] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Entrar ou Criar Conta
            </button>
          )}
        </div>
      )}

      {/* Alerta inteligente DAS-MEI */}
      {showDasAlert && initialSection === 'overview' && (
        <div className="rounded-2xl bg-[#FEF3C7] border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#78350F]">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-4 h-4 text-[#B45309] shrink-0" />
            <span>
              {daysToDasDue < 0
                ? `Guia DAS de ${MONTH_SHORT_PT[currentMonth - 1]} venceu em 20/${String(currentMonth).padStart(2, '0')} (${formatCurrencyBRL(dasValue)}). Regularize no PGMEI.`
                : daysToDasDue === 0
                ? `Sua guia DAS de ${MONTH_SHORT_PT[currentMonth - 1]} (${formatCurrencyBRL(dasValue)}) vence hoje!`
                : `Lembrete DAS-MEI: faltam ${daysToDasDue} dia(s) para o vencimento em 20/${String(currentMonth).padStart(2, '0')} (${formatCurrencyBRL(dasValue)}).`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('das')}
            className="h-9 px-3.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 font-semibold text-[#78350F] cursor-pointer"
          >
            Ver Guias & Agenda (.ics)
          </button>
        </div>
      )}

      {/* Boas-vindas / Onboarding */}
      {!dataLoading && !profile && initialSection === 'overview' && (
        <section className="bg-white rounded-2xl p-6 md:p-8 border border-slate-200/80 shadow-[0_12px_32px_-4px_rgba(30,41,59,0.06)]">
          <div className="max-w-2xl space-y-4">
            <h1 className="text-2xl md:text-4xl font-bold tracking-tight text-[#0b1c30] text-balance">
              Emita sua nota fiscal em 3 passos e acompanhe o limite do MEI sem planilhas
            </h1>
            <p className="text-sm md:text-base text-[#545f73] leading-relaxed">
              Consulte o CNPJ do seu MEI na Receita Federal para preencher CNAE, município e
              numeração automática em menos de 1 minuto.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="h-12 px-6 rounded-2xl bg-[#006948] hover:bg-[#005137] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Building2 className="w-4 h-4" />
                Configurar meu CNPJ agora
              </button>
              <button
                type="button"
                onClick={loadSampleWorkspace}
                className="h-12 px-5 rounded-2xl bg-[#ECFDF5] hover:bg-[#DEF7EC] text-[#006948] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Carregar exemplo para testar
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Visão Geral: Termômetro MEI + KPIs */}
      {initialSection === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-6">
            <section className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#545f73]">
                    Termômetro do Limite Anual MEI · {currentYear}
                  </p>
                  <div className="flex items-baseline gap-2.5 mt-1">
                    <h2 className="text-2xl md:text-3xl font-bold text-[#0b1c30] tabular-nums">
                      {formatCurrencyBRL(annualRevenue)}
                    </h2>
                    <span className="text-xs font-medium text-[#545f73] tabular-nums">
                      de {formatCurrencyBRL(annualLimit)}
                    </span>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      rawPercent >= 100
                        ? 'text-[#ba1a1a]'
                        : rawPercent >= 80
                        ? 'text-[#D97706]'
                        : 'text-[#006948]'
                    }`}
                  >
                    {limitPercent.toFixed(1)}% utilizado
                  </span>
                  <p className="text-xs text-[#545f73] tabular-nums mt-0.5">
                    Restam {formatCurrencyBRL(remainingLimit)} no teto
                  </p>
                </div>
              </div>

              <div
                className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden"
                role="progressbar"
                aria-label="Percentual do limite anual do MEI utilizado"
                aria-valuenow={Math.round(limitPercent)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ${thermometerColor}`}
                  style={{ width: `${Math.max(limitPercent > 0 ? 2 : 0, limitPercent)}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#545f73] tabular-nums">
                <span>
                  Tolerância até 20%: <strong className="text-[#0b1c30]">{formatCurrencyBRL(excess20Limit)}</strong>
                </span>
                <span>
                  Regra 2026 vigente · Guarda XML mínima: 5 anos
                </span>
              </div>

              {rawPercent >= 80 && (
                <p
                  className={`text-xs font-medium px-3.5 py-2.5 rounded-xl ${
                    annualRevenue > excess20Limit
                      ? 'text-[#93000a] bg-[#ffdad6]'
                      : 'text-[#92400E] bg-[#FEF3C7]'
                  }`}
                >
                  {annualRevenue > excess20Limit
                    ? `Excesso superior a 20% (${formatCurrencyBRL(excess20Limit)}): o desenquadramento ocorre retroativamente a 1º de janeiro de ${currentYear}, exigindo apuração pelo Simples Nacional (PGDAS-D). Procure um contador imediatamente.`
                    : rawPercent >= 100
                    ? `Excesso de até 20% (entre ${formatCurrencyBRL(annualLimit)} e ${formatCurrencyBRL(excess20Limit)}): você continua no MEI até dezembro e passa a ME em 1º de janeiro de ${currentYear + 1}.`
                    : 'Alerta preventivo: você já ultrapassou 80% do teto anual do MEI. Monitore suas próximas emissões.'}
                </p>
              )}
            </section>

            {/* Strip de 3 KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)]">
                <p className="text-xs font-medium text-[#545f73]">Faturado no Mês</p>
                <p className="text-xl font-bold text-[#0b1c30] tabular-nums mt-1">
                  {formatCurrencyBRL(monthRevenue)}
                </p>
                <p className="text-xs text-[#545f73] mt-1">
                  Competência {MONTH_SHORT_PT[currentMonth - 1]}/{currentYear}
                </p>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)]">
                <p className="text-xs font-medium text-[#545f73]">Notas Autorizadas</p>
                <p className="text-xl font-bold text-[#0b1c30] tabular-nums mt-1">
                  {authorizedYearInvoices.length}
                </p>
                <p className="text-xs text-[#545f73] mt-1">
                  {invoices.filter((i) => i.status === 'error').length} com erro ·{' '}
                  {invoices.filter((i) => i.status === 'draft').length} rascunhos
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('das')}
                className="text-left bg-white rounded-2xl p-4 border border-slate-200/80 hover:border-[#006948]/40 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-[#545f73]">DAS {MONTH_SHORT_PT[currentMonth - 1]}</p>
                  <Calendar className="w-4 h-4 text-[#006948]" />
                </div>
                <p className="text-xl font-bold text-[#0b1c30] tabular-nums mt-1">
                  {formatCurrencyBRL(dasValue)}
                </p>
                <p
                  className={`text-xs font-semibold mt-1 ${
                    currentDas?.status === 'paid' ? 'text-[#006948]' : 'text-[#B45309]'
                  }`}
                >
                  {currentDas?.status === 'paid' ? 'Guia quitada' : 'Em aberto · Dia 20'}
                </p>
              </button>
            </div>
          </div>

          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-[#0b1c30] text-white rounded-2xl p-5 shadow-[0_12px_32px_-4px_rgba(11,28,48,0.20)] space-y-3">
              <p className="text-xs font-medium text-[#d8e3fb]">Emissão guiada em 3 passos</p>
              <h3 className="text-lg font-bold">
                {profile?.nomeFantasia || profile?.razaoSocial || 'Pronto para faturar?'}
              </h3>
              <p className="text-xs text-[#d8e3fb] leading-relaxed">
                Ambiente: {profile?.fiscalAmbiente === 'producao' ? 'Produção' : 'Homologação'} · Decisão
                automática NFS-e / NF-e / NFC-e.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('emitir')}
                className="w-full h-12 rounded-xl bg-[#00855d] hover:bg-[#006948] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                Emitir Nova Nota
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0b1c30]">Replicar última nota</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('clients')}
                  className="text-xs font-semibold text-[#006948] hover:underline cursor-pointer"
                >
                  Ver cadastros
                </button>
              </div>

              {clients.length === 0 ? (
                <p className="text-xs text-[#545f73] py-2">
                  Seus tomadores frequentes aparecerão aqui para emissão em 1 toque.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {clients.slice(0, 4).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onEmitForClient(c)}
                      className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#f8f9ff] rounded-xl px-2 -mx-2 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#e5eeff] text-[#0b1c30] text-xs font-bold flex items-center justify-center shrink-0">
                          {getInitials(c.nomeRazaoSocial)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0b1c30] truncate">
                            {c.nomeFantasia || c.nomeRazaoSocial}
                          </p>
                          <p className="text-[11px] text-[#545f73] font-mono">
                            {maskDocument(c.documento, c.tipoDocumento)}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#006948] tabular-nums shrink-0">
                        {c.ultimoValor > 0 ? formatCurrencyBRL(c.ultimoValor) : 'Emitir'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Extrato Fiscal */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#0b1c30]">
              {initialSection === 'invoices' ? 'Histórico Completo de Notas' : 'Notas Fiscais Recentes'}
            </h2>
            <p className="text-xs text-[#545f73]">
              Baixe PDF, XML (guarda mínima de 5 anos), reenvie por e-mail/WhatsApp ou corrija rejeições
            </p>
          </div>
          <div className="flex items-center gap-3">
            {invoices.some((i) => i.status === 'authorized' || i.status === 'cancelled') && (
              <button
                type="button"
                onClick={downloadAllXmlArchive}
                className="h-9 px-3.5 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0b1c30] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5 text-[#006948]" />
                Pacote XMLs (5 anos)
              </button>
            )}
            {initialSection === 'overview' && invoices.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('invoices')}
                className="text-xs font-semibold text-[#006948] hover:underline cursor-pointer"
              >
                Ver todas ({invoices.length})
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#545f73] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Buscar notas fiscais"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por cliente, número da nota, serviço ou chave..."
                className="w-full h-11 pl-11 pr-4 rounded-xl bg-white border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
              />
            </div>

            <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'authorized', label: 'Autorizadas' },
                  { id: 'error', label: 'Com erro' },
                  { id: 'draft', label: 'Rascunhos' },
                  { id: 'cancelled', label: 'Canceladas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-[#0b1c30] text-white'
                      : 'text-[#545f73] hover:text-[#0b1c30]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setSelectedMonthFilter('all')}
              className={`h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedMonthFilter === 'all'
                  ? 'bg-[#0b1c30] text-white'
                  : 'bg-white border border-slate-200 text-[#545f73] hover:text-[#0b1c30]'
              }`}
            >
              Todo o ano ({currentYear})
            </button>
            {monthOptions.map((opt) => (
              <button
                key={opt.comp}
                type="button"
                onClick={() => setSelectedMonthFilter(opt.comp)}
                className={`h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  selectedMonthFilter === opt.comp
                    ? 'bg-[#0b1c30] text-white'
                    : 'bg-white border border-slate-200 text-[#545f73] hover:text-[#0b1c30]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {dataLoading ? (
          <div className="bg-white rounded-2xl p-6 border border-slate-200/80 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)]">
            <div className="w-12 h-12 rounded-2xl bg-[#eff4ff] text-[#0b1c30] flex items-center justify-center mx-auto mb-3">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#0b1c30]">Nenhuma nota encontrada</h3>
            <p className="text-sm text-[#545f73] mt-1 max-w-md mx-auto">
              {invoices.length === 0
                ? 'Emita sua primeira nota fiscal para acompanhar seu faturamento.'
                : 'Ajuste os filtros de mês, status ou busca.'}
            </p>
            {invoices.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('emitir')}
                className="mt-5 h-11 px-5 rounded-xl bg-[#006948] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                Emitir primeira nota
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] divide-y divide-slate-100 overflow-hidden">
            {filteredInvoices.map((inv) => {
              const dateLabel = inv.dataEmissao
                ? new Date(inv.dataEmissao).toLocaleDateString('pt-BR')
                : inv.competencia;
              const modeloLabel = inv.tipoDocumentoFiscal || 'NFSe';
              const ambLabel = inv.ambiente === 'producao' ? 'Produção' : 'Homologação';

              return (
                <div key={inv.id} className="p-4 md:px-5 hover:bg-[#f8f9ff]/80 transition-colors space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (inv.status === 'draft' || inv.status === 'error') {
                          onEditDraft(inv);
                        } else {
                          onOpenDanfse(inv);
                        }
                      }}
                      className="flex items-start sm:items-center gap-3.5 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-xl bg-[#e5eeff] text-[#0b1c30] font-bold text-xs flex items-center justify-center shrink-0">
                        {getInitials(inv.tomadorNome)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-[#0b1c30] truncate">
                            {inv.tomadorNome}
                          </p>
                          {renderStatusLabel(inv.status)}
                        </div>
                        <p className="text-xs text-[#545f73] mt-1 truncate">
                          {inv.numeroNfse > 0
                            ? `${modeloLabel} ${String(inv.numeroNfse).padStart(4, '0')}`
                            : `${modeloLabel} pendente`}
                          {' · '}
                          {dateLabel}
                          {' · '}
                          {ambLabel}
                          {inv.codigoLc116 ? ` · LC 116 ${inv.codigoLc116}` : ''}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pl-14 sm:pl-0 shrink-0">
                      <div className="text-left sm:text-right">
                        <p
                          className={`text-base font-bold tabular-nums ${
                            inv.status === 'cancelled'
                              ? 'text-[#545f73] line-through'
                              : 'text-[#0b1c30]'
                          }`}
                        >
                          {formatCurrencyBRL(inv.valorLiquido)}
                        </p>
                        {inv.valorServicos !== inv.valorLiquido && (
                          <p className="text-[11px] text-[#545f73] tabular-nums">
                            Bruto {formatCurrencyBRL(inv.valorServicos)}
                          </p>
                        )}
                      </div>

                      {inv.status === 'draft' || inv.status === 'error' ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditDraft(inv)}
                            className={`h-10 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                              inv.status === 'error'
                                ? 'bg-[#ffdad6] text-[#93000a] hover:bg-rose-200'
                                : 'bg-[#ECFDF5] text-[#006948]'
                            }`}
                          >
                            {inv.status === 'error' && <RefreshCw className="w-3.5 h-3.5" />}
                            {inv.status === 'error' ? 'Corrigir e reenviar' : 'Continuar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteDraftInvoice(inv.id)}
                            aria-label="Excluir registro"
                            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#545f73] hover:bg-rose-50 hover:text-[#ba1a1a] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenDanfse(inv)}
                          className="h-10 px-3.5 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0b1c30] text-xs font-semibold cursor-pointer"
                        >
                          DANFSe / XML
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Explicação simples de erro da Prefeitura/SEFAZ */}
                  {inv.status === 'error' && inv.erroTraduzido && (
                    <div className="ml-0 sm:ml-14 rounded-xl bg-rose-50/80 border border-rose-200 p-3 text-xs text-[#93000a] space-y-1">
                      <p className="font-bold">
                        {inv.erroCodigo ? `[${inv.erroCodigo}] ` : ''}
                        {inv.erroTraduzido}
                      </p>
                      {inv.erroSugestao && (
                        <p className="text-[#7f1d1d]">
                          <strong>Sugestão:</strong> {inv.erroSugestao}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
