'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Download,
  ExternalLink,
  CalendarCheck,
  Scale,
  ClipboardCheck,
  BellPlus,
} from 'lucide-react';
import {
  MONTH_NAMES_PT,
  SALARIO_MINIMO_2026,
  calculateDasValue,
  calculateProportionalExcess20Limit,
  calculateProportionalLimit,
  exportInvoicesToCsv,
  formatCurrencyBRL,
  generateDasIcsCalendar,
  generateDasnIcsCalendar,
} from '@/lib/fiscal';
import { useMeiStore } from '@/lib/store';

export function DasView() {
  const { profile, invoices, dasGuides, toggleDasStatus, showToast } = useMeiStore();
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;
  const currentDay = today.getDate();
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const dasCalc = useMemo(
    () => calculateDasValue(profile?.enquadramento || 'servicos'),
    [profile?.enquadramento]
  );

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

  const annualRevenue = useMemo(() => {
    return invoices
      .filter(
        (inv) => inv.status === 'authorized' && inv.competencia.startsWith(`${selectedYear}-`)
      )
      .reduce((acc, inv) => acc + inv.valorServicos, 0);
  }, [invoices, selectedYear]);

  const paidCount = useMemo(() => {
    return dasGuides.filter((g) => g.ano === selectedYear && g.status === 'paid').length;
  }, [dasGuides, selectedYear]);

  const nextDasDeadline = useMemo(() => {
    const targetMonth =
      currentDay <= 20 ? currentMonth : currentMonth === 12 ? 1 : currentMonth + 1;
    const targetYear =
      currentDay <= 20 ? currentYear : currentMonth === 12 ? currentYear + 1 : currentYear;
    const refToday = new Date(currentYear, currentMonth - 1, currentDay);
    const due = new Date(targetYear, targetMonth - 1, 20);
    const diffDays = Math.ceil((due.getTime() - refToday.getTime()) / 86400000);
    return {
      label: `20/${String(targetMonth).padStart(2, '0')}/${targetYear}`,
      diffDays: Math.max(0, diffDays),
    };
  }, [currentDay, currentMonth, currentYear]);

  const dasnInfo = useMemo(() => {
    const refToday = new Date(currentYear, currentMonth - 1, currentDay);
    const may31Current = new Date(currentYear, 4, 31);
    const targetDate =
      refToday <= may31Current ? may31Current : new Date(currentYear + 1, 4, 31);
    const diffDays = Math.ceil((targetDate.getTime() - refToday.getTime()) / 86400000);
    const anoBase = targetDate.getFullYear() - 1;
    return {
      anoBase,
      label: `31/05/${targetDate.getFullYear()}`,
      diffDays: Math.max(0, diffDays),
    };
  }, [currentDay, currentMonth, currentYear]);

  const downloadIcs = (filename: string, content: string, msg: string) => {
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(msg, 'success');
  };

  const handleExportCsv = () => {
    const yearInvoices = invoices.filter((inv) =>
      inv.competencia.startsWith(`${selectedYear}-`)
    );
    if (yearInvoices.length === 0) {
      showToast(`Nenhuma nota registrada em ${selectedYear} para exportar.`, 'info');
      return;
    }
    const csv = exportInvoicesToCsv(yearInvoices);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Extrato_Notas_MEI_${selectedYear}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Relatório CSV de ${selectedYear} exportado para seu contador / DASN-SIMEI.`, 'success');
  };

  return (
    <div className="space-y-6 pb-24 md:pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#0b1c30]">
            Guias DAS-MEI & Obrigações
          </h1>
          <p className="text-sm text-[#545f73] mt-1">
            Controle mensal do DAS, lembretes de vencimento e apuração da declaração anual (DASN-SIMEI)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200">
            {[currentYear - 1, currentYear].map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  selectedYear === yr
                    ? 'bg-[#0b1c30] text-white'
                    : 'text-[#545f73] hover:text-[#0b1c30]'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-10 px-4 rounded-xl bg-[#ECFDF5] hover:bg-[#DEF7EC] text-[#006948] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Lembretes Automáticos (DAS Mensal + DASN Anual .ics) */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-bold text-[#0b1c30]">
            Agenda de Lembretes Fiscais (DAS & DASN-SIMEI)
          </p>
          <p className="text-xs text-[#545f73]">
            Próximo DAS vence em <strong className="text-[#0b1c30]">{nextDasDeadline.label}</strong>{' '}
            ({nextDasDeadline.diffDays} dia(s)) · Declaração Anual (DASN {dasnInfo.anoBase}) até{' '}
            <strong className="text-[#0b1c30]">{dasnInfo.label}</strong> ({dasnInfo.diffDays} dia(s))
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadIcs(
                `Lembretes_DAS_MEI_${selectedYear}.ics`,
                generateDasIcsCalendar(selectedYear, dasCalc.total),
                `Agenda com os 12 vencimentos do DAS (${selectedYear}) baixada para seu calendário.`
              )
            }
            className="h-10 px-3.5 rounded-xl bg-[#ECFDF5] hover:bg-[#DEF7EC] text-[#006948] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BellPlus className="w-4 h-4" />
            Lembrete DAS (.ics)
          </button>
          <button
            type="button"
            onClick={() =>
              downloadIcs(
                `Lembrete_DASN_SIMEI_${dasnInfo.anoBase}.ics`,
                generateDasnIcsCalendar(dasnInfo.anoBase),
                `Lembrete da DASN-SIMEI (ano-base ${dasnInfo.anoBase}) baixado para seu calendário.`
              )
            }
            className="h-10 px-3.5 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0b1c30] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BellPlus className="w-4 h-4 text-[#006948]" />
            Lembrete DASN (.ics)
          </button>
        </div>
      </div>

      {/* Resumo DAS & DASN */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)]">
          <p className="text-xs font-semibold text-[#545f73]">
            Valor Mensal DAS-MEI (Base SM {formatCurrencyBRL(SALARIO_MINIMO_2026)})
          </p>
          <p className="text-2xl font-bold text-[#0b1c30] tabular-nums mt-1.5">
            {formatCurrencyBRL(dasCalc.total)}
          </p>
          <p className="text-xs text-[#545f73] mt-1 tabular-nums">
            INSS {formatCurrencyBRL(dasCalc.inss)}
            {dasCalc.iss > 0 ? ` · ISS ${formatCurrencyBRL(dasCalc.iss)}` : ''}
            {dasCalc.icms > 0 ? ` · ICMS ${formatCurrencyBRL(dasCalc.icms)}` : ''}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)]">
          <p className="text-xs font-semibold text-[#545f73]">Guias Quitadas em {selectedYear}</p>
          <p className="text-2xl font-bold text-[#006948] tabular-nums mt-1.5">
            {paidCount} de 12 meses
          </p>
          <p className="text-xs text-[#545f73] mt-1">
            Vencimento dia 20 · DASN-SIMEI até 31/mai (multa MAED mín. R$ 50)
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)]">
          <p className="text-xs font-semibold text-[#545f73]">Base Declaração Anual (DASN)</p>
          <p className="text-2xl font-bold text-[#0b1c30] tabular-nums mt-1.5">
            {formatCurrencyBRL(annualRevenue)}
          </p>
          <p className="text-xs text-[#545f73] mt-1 tabular-nums">
            Teto: {formatCurrencyBRL(annualLimit)} · +20%: {formatCurrencyBRL(excess20Limit)}
          </p>
        </div>
      </div>

      {/* Atalho oficial PGMEI */}
      <div className="bg-[#eff4ff] rounded-2xl p-4 md:p-5 flex flex-wrap items-center justify-between gap-4 border border-slate-200/60">
        <div className="flex items-start gap-3">
          <CalendarCheck className="w-5 h-5 text-[#006948] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-[#0b1c30]">
              Emitir boleto oficial no PGMEI (Receita Federal)
            </p>
            <p className="text-xs text-[#545f73] mt-0.5">
              Gere o boleto com código de barras ou Pix no portal oficial e dê baixa abaixo para manter seu controle em dia.
            </p>
          </div>
        </div>
        <a
          href="https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao"
          target="_blank"
          rel="noopener noreferrer"
          className="h-11 px-4 rounded-xl bg-white hover:bg-slate-50 text-[#0b1c30] border border-slate-200 text-xs font-semibold inline-flex items-center gap-2 shrink-0"
        >
          Abrir Portal PGMEI
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Grade dos 12 meses */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {MONTH_NAMES_PT.map((monthName, idx) => {
          const mes = idx + 1;
          const comp = `${selectedYear}-${String(mes).padStart(2, '0')}`;
          const guide = dasGuides.find((g) => g.competencia === comp);
          const isPaid = guide?.status === 'paid';

          const dueYear = mes === 12 ? selectedYear + 1 : selectedYear;
          const dueMonth = mes === 12 ? 1 : mes + 1;
          const dueDateObj = new Date(dueYear, dueMonth - 1, 20, 23, 59, 59);
          const dueDateLabel = `20/${String(dueMonth).padStart(2, '0')}/${dueYear}`;
          const isOverdue = !isPaid && today > dueDateObj;

          const monthRevenue = invoices
            .filter((i) => i.status === 'authorized' && i.competencia === comp)
            .reduce((acc, i) => acc + i.valorServicos, 0);

          return (
            <div
              key={comp}
              className={`bg-white rounded-2xl p-4 border transition-all flex flex-col justify-between gap-4 ${
                isPaid
                  ? 'border-[#006948]/30 shadow-[0_4px_20px_-2px_rgba(0,105,72,0.06)]'
                  : 'border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#0b1c30]">
                    {monthName} {selectedYear}
                  </p>
                  <p className="text-xs text-[#545f73] mt-0.5 tabular-nums">
                    Vencimento {dueDateLabel}
                  </p>
                </div>
                {isPaid ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#DEF7EC] text-[#03543F] text-[11px] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Pago
                  </span>
                ) : isOverdue ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#ffdad6] text-[#93000a] text-[11px] font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Em atraso
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FEF3C7] text-[#92400E] text-[11px] font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    Em aberto
                  </span>
                )}
              </div>

              <div className="flex items-baseline justify-between text-xs">
                <span className="text-[#545f73]">
                  Faturado: <strong className="text-[#0b1c30] tabular-nums">{formatCurrencyBRL(monthRevenue)}</strong>
                </span>
                <span className="font-bold text-[#0b1c30] tabular-nums">
                  {formatCurrencyBRL(guide?.valor || dasCalc.total)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => toggleDasStatus(selectedYear, mes)}
                className={`w-full h-11 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  isPaid
                    ? 'bg-slate-100 hover:bg-slate-200 text-[#545f73]'
                    : 'bg-[#006948] hover:bg-[#005137] text-white'
                }`}
              >
                {isPaid ? 'Reabrir guia' : 'Marcar como pago'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Premissas Fiscais & Pontos de Validação Contábil */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
        <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] space-y-3">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-[#006948]" />
            <h2 className="text-base font-bold text-[#0b1c30]">
              Premissas Fiscais Aplicadas (2026)
            </h2>
          </div>
          <ul className="space-y-2 text-xs text-[#545f73] leading-relaxed list-disc pl-4">
            <li>
              <strong className="text-[#0b1c30]">Emissor Nacional obrigatório:</strong> o MEI
              prestador de serviços deve emitir NFS-e via Portal Nacional (gov.br/nfse) sempre que
              faturar para Pessoa Jurídica (CNPJ) ou órgãos públicos; para Pessoa Física (CPF), é
              dispensado salvo solicitação do consumidor (CDC).
            </li>
            <li>
              <strong className="text-[#0b1c30]">Limites e tolerância de 20%:</strong> teto geral de
              R$ 81.000,00/ano (ou R$ 251.600,00 para MEI Caminhoneiro), proporcional aos meses de
              abertura. Excesso até 20% migra para ME em 1º/jan do ano seguinte; acima de 20%
              desenquadra retroativamente a 1º/jan do ano corrente.
            </li>
            <li>
              <strong className="text-[#0b1c30]">DAS-MEI 2026:</strong> calculado sobre o salário
              mínimo de R$ 1.621,00 (5% INSS = R$ 81,05; + R$ 1,00 ICMS e/ou R$ 5,00 ISS), devido
              todo dia 20, mesmo sem faturamento no mês. DASN-SIMEI vence em 31 de maio.
            </li>
            <li>
              <strong className="text-[#0b1c30]">Reforma Tributária (LC 214/2025 · NT 009/2026):</strong>{' '}
              o sistema já inclui o bloco &lt;IBSCBS&gt; no XML DPS v1.01 (finNFSe, cIndOp, CST,
              cClassTrib e alíquotas IBS/CBS), mantendo o MEI em CST 410 (dispensado em 2026) com
              modo de transição pronto para 2027+.
            </li>
          </ul>
        </div>

        <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] space-y-3">
          <div className="flex items-center gap-2.5">
            <ClipboardCheck className="w-5 h-5 text-[#D97706]" />
            <h2 className="text-base font-bold text-[#0b1c30]">
              Dúvidas para Validação por um Contador
            </h2>
          </div>
          <ul className="space-y-2 text-xs text-[#545f73] leading-relaxed list-disc pl-4">
            <li>
              <strong className="text-[#0b1c30]">Correlação CNAE × LC 116 × NBS / NCM:</strong>{' '}
              validar se os códigos escolhidos constam exatamente entre as atividades permitidas no
              seu CNPJ MEI e na lista municipal/estadual.
            </li>
            <li>
              <strong className="text-[#0b1c30]">Local da incidência do ISS e retenção:</strong>{' '}
              confirmar exceções do art. 3º da LC 116/2003 (obras, limpeza, eventos) e regras de
              órgãos públicos tomadores quanto à retenção pelo SIMEI.
            </li>
            <li>
              <strong className="text-[#0b1c30]">Tabelas cIndOp e cClassTrib (NT 009/2026):</strong>{' '}
              revisar o código de indicador de operação e classificação tributária caso você atue com
              regimes específicos da LC 214/2025.
            </li>
            <li>
              <strong className="text-[#0b1c30]">Emissão de NF-e/NFC-e no estado:</strong>{' '}
              conferir exigência de Inscrição Estadual (IE) e credenciamento na SEFAZ antes de mudar
              para Produção quando vender mercadorias.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
