'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  Download,
  Copy,
  Check,
  Share2,
  Ban,
  ShieldCheck,
  AlertTriangle,
  Mail,
  Archive,
} from 'lucide-react';
import {
  InvoiceRecord,
  MeiProfile,
  computeXmlRetentionDate,
  formatCEP,
  formatCurrencyBRL,
  formatDocument,
  generateDpsXml,
  isWithinCancellationWindow,
} from '@/lib/fiscal';
import { useMeiStore } from '@/lib/store';

interface DanfseModalProps {
  invoice: InvoiceRecord | null;
  profile: MeiProfile | null;
  onClose: () => void;
}

export function DanfseModal({ invoice, profile, onClose }: DanfseModalProps) {
  const { cancelInvoice, showToast } = useMeiStore();
  const [qrState, setQrState] = useState<{ chave: string; url: string }>({ chave: '', url: '' });
  const [copied, setCopied] = useState(false);
  const [showCancelBox, setShowCancelBox] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const chaveAcesso = invoice?.chaveAcesso || '';

  useEffect(() => {
    if (!chaveAcesso) return;
    let cancelled = false;
    const verifyUrl = `https://www.nfse.gov.br/consultapublica?chave=${chaveAcesso}`;
    QRCode.toDataURL(verifyUrl, {
      width: 140,
      margin: 1,
      color: { dark: '#0b1c30', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) {
          setQrState({ chave: chaveAcesso, url });
        }
      })
      .catch(() => {
        // ignore QR generation failure
      });
    return () => {
      cancelled = true;
    };
  }, [chaveAcesso]);

  const qrDataUrl = qrState.chave === chaveAcesso ? qrState.url : '';

  if (!invoice) return null;

  const docModelo = invoice.tipoDocumentoFiscal || 'NFSe';
  const docNomeCurto =
    docModelo === 'NFe'
      ? 'NF-e (Mod. 55)'
      : docModelo === 'NFCe'
      ? 'NFC-e (Mod. 65)'
      : 'NFS-e Nacional';
  const cancelCheck = isWithinCancellationWindow(invoice.dataEmissao, 30);
  const retentionDate = invoice.xmlRetencaoAte || computeXmlRetentionDate(invoice.dataEmissao);

  const meiDisplay: MeiProfile = profile || {
    ownerId: 'local',
    cnpj: '00000000000000',
    razaoSocial: 'PRESTADOR MEI NÃO CONFIGURADO',
    nomeFantasia: 'Configure em Meu MEI',
    inscricaoMunicipal: '-',
    cnaePrincipal: '-',
    atividadeDescricao: '-',
    municipio: 'São Paulo',
    uf: 'SP',
    codigoMunicipioIbge: '3550308',
    cep: '00000000',
    logradouro: 'Endereço não configurado',
    numero: 'S/N',
    bairro: '',
    email: '',
    telefone: '',
    enquadramento: 'servicos',
    mesAberturaAno: 1,
    proximoNumeroNfse: 1,
  };

  const handleCopyKey = async () => {
    if (!invoice.chaveAcesso) return;
    try {
      await navigator.clipboard.writeText(invoice.chaveAcesso);
      setCopied(true);
      showToast('Chave de acesso copiada!', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Não foi possível copiar a chave.', 'error');
    }
  };

  const handleDownloadXml = () => {
    const xml = generateDpsXml(invoice, meiDisplay);
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${docModelo}_${String(invoice.numeroNfse || invoice.numeroDps).padStart(4, '0')}_${invoice.competencia}.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Arquivo XML baixado (guarda obrigatória de 5 anos).', 'success');
  };

  const numFormatted = String(invoice.numeroNfse || invoice.numeroDps).padStart(4, '0');
  const shareSummary = [
    `Olá ${invoice.tomadorNome}, segue o resumo da sua ${docNomeCurto}:`,
    ``,
    `• Documento Nº ${numFormatted} (${invoice.competencia})`,
    `• Prestador: ${meiDisplay.nomeFantasia || meiDisplay.razaoSocial}`,
    `• Valor Líquido: ${formatCurrencyBRL(invoice.valorLiquido)}`,
    `• Código de Verificação: ${invoice.codigoVerificacao || 'Rascunho'}`,
    invoice.chaveAcesso
      ? `• Consulta Nacional: https://www.nfse.gov.br/consultapublica?chave=${invoice.chaveAcesso}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareSummary)}`;
  const emailSubject = `${docNomeCurto} Nº ${numFormatted} - ${meiDisplay.nomeFantasia || meiDisplay.razaoSocial}`;
  const mailtoHref = `mailto:${encodeURIComponent(invoice.tomadorEmail || '')}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(shareSummary)}`;

  const handlePrint = () => {
    window.print();
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelCheck.allowed || cancelReason.trim().length < 5) return;
    setCancelling(true);
    try {
      await cancelInvoice(invoice.id, cancelReason);
      setShowCancelBox(false);
      setCancelReason('');
    } finally {
      setCancelling(false);
    }
  };

  const emittedDateStr = invoice.dataEmissao
    ? new Date(invoice.dataEmissao).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="danfse-modal-title"
      className="fixed inset-0 z-50 bg-[#0b1c30]/55 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-6 overflow-y-auto"
    >
      <div className="bg-white w-full max-w-3xl rounded-t-3xl md:rounded-2xl shadow-[0_20px_40px_-6px_rgba(11,28,48,0.22)] max-h-[94vh] flex flex-col overflow-hidden print-only-container">
        {/* Header de ações */}
        <div className="no-print flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-[#f8f9ff]">
          <div>
            <h2 id="danfse-modal-title" className="text-base font-bold text-[#0b1c30]">
              DANFSe · {docNomeCurto}
            </h2>
            <p className="text-xs text-[#545f73]">
              Competência {invoice.competencia} · Ambiente{' '}
              {invoice.ambiente === 'producao' ? 'Produção' : 'Homologação'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar visualização"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#545f73] hover:bg-slate-200/60 hover:text-[#0b1c30] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo do documento */}
        <div className="flex-1 overflow-y-auto p-5 md:p-8 space-y-6">
          {invoice.status === 'cancelled' && (
            <div className="rounded-xl bg-[#ffdad6] text-[#93000a] p-4 flex items-start gap-3">
              <Ban className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold">Nota Fiscal Cancelada</p>
                <p className="text-xs mt-0.5">
                  Motivo registrado: {invoice.cancelamentoMotivo || 'Cancelamento administrativo'}
                </p>
              </div>
            </div>
          )}

          {/* Cabeçalho Oficial */}
          <div className="border border-slate-300 rounded-xl overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-12 border-b border-slate-300 bg-slate-50/70">
              <div className="md:col-span-8 p-4 border-b md:border-b-0 md:border-r border-slate-300">
                <p className="text-[11px] font-semibold text-[#545f73] tracking-wide">
                  Documento Auxiliar — {docNomeCurto}
                </p>
                <h3 className="text-base font-bold text-[#0b1c30] mt-1">
                  {meiDisplay.razaoSocial}
                </h3>
                <p className="text-xs text-[#545f73] mt-1">
                  CNPJ {formatDocument(meiDisplay.cnpj, 'CNPJ')} · IM {meiDisplay.inscricaoMunicipal || 'Isento'} ·{' '}
                  {meiDisplay.municipio}/{meiDisplay.uf}
                </p>
                <p className="text-xs text-[#545f73] mt-0.5">
                  {meiDisplay.logradouro}, {meiDisplay.numero} {meiDisplay.bairro ? `· ${meiDisplay.bairro}` : ''} · CEP{' '}
                  {formatCEP(meiDisplay.cep)}
                </p>
              </div>
              <div className="md:col-span-4 p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-[#545f73]">Número da Nota</p>
                  <p className="text-2xl font-bold text-[#0b1c30] font-mono tabular-nums">
                    {invoice.numeroNfse > 0
                      ? String(invoice.numeroNfse).padStart(6, '0')
                      : 'PENDENTE'}
                  </p>
                  <p className="text-[11px] text-[#545f73] mt-1">Emissão: {emittedDateStr}</p>
                  <p className="text-[11px] font-mono text-[#006948] font-semibold mt-0.5">
                    Cód. Verif: {invoice.codigoVerificacao || 'PENDENTE'}
                  </p>
                </div>
                {qrDataUrl && (
                  <Image
                    src={qrDataUrl}
                    alt="QR Code de verificação fiscal"
                    width={80}
                    height={80}
                    className="w-20 h-20 rounded border border-slate-200 bg-white p-1 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                )}
              </div>
            </div>

            {invoice.chaveAcesso && (
              <div className="px-4 py-2.5 bg-white border-b border-slate-300 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold text-[#545f73] block">
                    Chave de Acesso Nacional
                  </span>
                  <span className="text-xs font-mono text-[#0b1c30] break-all tabular-nums">
                    {invoice.chaveAcesso}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyKey}
                  className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#006948] bg-[#ECFDF5] hover:bg-[#DEF7EC] transition-colors cursor-pointer shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copiada' : 'Copiar chave'}
                </button>
              </div>
            )}

            <div className="p-4 border-b border-slate-300">
              <p className="text-[11px] font-semibold text-[#545f73] mb-1">
                Tomador / Destinatário
              </p>
              <p className="text-sm font-bold text-[#0b1c30]">{invoice.tomadorNome}</p>
              <p className="text-xs text-[#545f73] mt-0.5">
                {invoice.tomadorTipoDoc}: {formatDocument(invoice.tomadorDocumento, invoice.tomadorTipoDoc)}
                {invoice.tomadorEmail ? ` · ${invoice.tomadorEmail}` : ''}
              </p>
              {(invoice.tomadorEndereco || invoice.tomadorMunicipio) && (
                <p className="text-xs text-[#545f73] mt-0.5">
                  {invoice.tomadorEndereco}
                  {invoice.tomadorMunicipio ? ` · ${invoice.tomadorMunicipio}/${invoice.tomadorUf}` : ''}
                </p>
              )}
            </div>

            <div className="p-4 border-b border-slate-300 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[#545f73]">
                  Discriminação
                </p>
                <p className="text-xs font-mono text-[#545f73]">
                  {docModelo === 'NFSe'
                    ? `Item LC 116: ${invoice.codigoLc116} · NBS: ${invoice.codigoNbs || '-'}`
                    : `Modelo Fiscal: ${docModelo}`}
                </p>
              </div>
              <p className="text-xs font-semibold text-[#0b1c30]">{invoice.atividadeTitulo}</p>
              <p className="text-sm text-[#0b1c30] whitespace-pre-wrap leading-relaxed bg-slate-50/70 p-3 rounded-lg border border-slate-200/80">
                {invoice.discriminacao}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-300 bg-slate-50/50">
              <div className="p-3.5">
                <p className="text-[11px] text-[#545f73]">Valor Bruto</p>
                <p className="text-sm font-bold text-[#0b1c30] tabular-nums mt-0.5">
                  {formatCurrencyBRL(invoice.valorServicos)}
                </p>
              </div>
              <div className="p-3.5">
                <p className="text-[11px] text-[#545f73]">Desconto</p>
                <p className="text-sm font-semibold text-[#0b1c30] tabular-nums mt-0.5">
                  {formatCurrencyBRL(invoice.descontoIncondicionado)}
                </p>
              </div>
              <div className="p-3.5">
                <p className="text-[11px] text-[#545f73]">Retenções (ISS/INSS)</p>
                <p className="text-sm font-semibold text-[#0b1c30] tabular-nums mt-0.5">
                  {formatCurrencyBRL(invoice.valorIssRetido + invoice.valorInssRetido)}
                </p>
              </div>
              <div className="p-3.5 bg-[#ECFDF5]/60">
                <p className="text-[11px] font-semibold text-[#006948]">Valor Líquido</p>
                <p className="text-base font-bold text-[#006948] tabular-nums mt-0.5">
                  {formatCurrencyBRL(invoice.valorLiquido)}
                </p>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-300 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-[#545f73]">
                <span className="font-semibold text-[#0b1c30]">IBS / CBS (LC 214/2025 · NT 009): </span>
                {(!invoice.ibsCbsModo || invoice.ibsCbsModo === 'dispensado_mei') ? (
                  <span>Dispensado de destaque MEI (SIMEI)</span>
                ) : (
                  <span className="tabular-nums">
                    IBS {(invoice.aliquotaIbs || 0).toFixed(2)}% ({formatCurrencyBRL(invoice.valorIbs || 0)}) · CBS{' '}
                    {(invoice.aliquotaCbs || 0).toFixed(2)}% ({formatCurrencyBRL(invoice.valorCbs || 0)})
                  </span>
                )}
              </div>
              <span className="font-mono text-[11px] text-[#545f73] tabular-nums">
                finNFSe {invoice.finNFSe || '0'} · cIndOp {invoice.cIndOp || '100301'} · CST{' '}
                {invoice.cstIbsCbs || '410'} · cClassTrib {invoice.cClassTrib || '410001'}
              </span>
            </div>
          </div>

          {/* Retenção legal XML 5 anos + Nota SIMEI */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#545f73]">
            <div className="flex items-start gap-2.5 bg-slate-50 rounded-xl p-3.5 border border-slate-200/80">
              <ShieldCheck className="w-4 h-4 text-[#006948] shrink-0 mt-0.5" />
              <p>
                Emitido por MEI optante pelo SIMEI. Recolhimento mensal unificado via DAS-MEI,
                dispensada retenção de IRRF/CSLL/PIS/COFINS.
              </p>
            </div>
            <div className="flex items-start gap-2.5 bg-[#eff4ff] rounded-xl p-3.5 border border-slate-200/80">
              <Archive className="w-4 h-4 text-[#006948] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#0b1c30]">
                  XML arquivado até {retentionDate} (5 anos mínimos)
                </p>
                {invoice.xmlHashSha256 && (
                  <p className="font-mono text-[11px] mt-0.5 truncate">
                    SHA-256: {invoice.xmlHashSha256.slice(0, 24)}...
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Formulário de Cancelamento com Regra de Prazo */}
          {showCancelBox && invoice.status === 'authorized' && (
            <form
              onSubmit={handleConfirmCancel}
              className="no-print rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-rose-900 font-semibold text-sm">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                Cancelamento dentro do prazo legal
              </div>
              <p className="text-xs text-[#7f1d1d] leading-relaxed">{cancelCheck.guidance}</p>

              {cancelCheck.allowed && (
                <input
                  type="text"
                  required
                  minLength={5}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Informe o motivo do cancelamento (ex: erro de digitação no valor)..."
                  className="w-full h-11 px-3.5 rounded-xl border border-rose-300 bg-white text-sm text-[#0b1c30]"
                />
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCancelBox(false)}
                  className="px-4 h-10 rounded-xl text-xs font-semibold text-[#545f73] hover:bg-white cursor-pointer"
                >
                  Voltar
                </button>
                {cancelCheck.allowed && (
                  <button
                    type="submit"
                    disabled={cancelling || cancelReason.trim().length < 5}
                    className="px-4 h-10 rounded-xl bg-[#ba1a1a] text-white text-xs font-semibold hover:bg-[#93000a] disabled:opacity-50 cursor-pointer"
                  >
                    {cancelling ? 'Cancelando...' : 'Confirmar cancelamento'}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Barra inferior de ações */}
        <div className="no-print px-5 py-4 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {invoice.status === 'authorized' && !showCancelBox && (
              <button
                type="button"
                onClick={() => setShowCancelBox(true)}
                className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-[#ba1a1a] hover:bg-rose-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Ban className="w-4 h-4" />
                Cancelar Nota
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadXml}
              className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b1c30] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Baixar XML
            </button>
            <a
              href={mailtoHref}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0b1c30] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Mail className="w-4 h-4 text-[#006948]" />
              Reenviar E-mail
            </a>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3.5 rounded-xl bg-[#ECFDF5] hover:bg-[#DEF7EC] text-[#006948] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[44px] px-4 rounded-xl bg-[#006948] hover:bg-[#005137] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              PDF / Imprimir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
