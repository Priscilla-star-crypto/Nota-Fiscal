'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  Building2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldAlert,
  Sparkles,
  FileText,
  ArrowRight,
  ArrowLeft,
  Save,
  X,
  ChevronDown,
  ChevronUp,
  Info,
  Scale,
  Star,
  AlertTriangle,
  Briefcase,
  Package,
} from 'lucide-react';
import {
  CatalogItemRecord,
  CatalogItemType,
  ClientRecord,
  DocumentType,
  FinNfse,
  IbsCbsModo,
  InvoiceRecord,
  MEI_SERVICE_CATALOG,
  REFORMA_TRIBUTARIA_2026,
  ServiceCatalogItem,
  cleanDigits,
  decideFiscalDocumentType,
  formatCurrencyBRL,
  formatDocument,
  getInitials,
  maskDocument,
  suggestFiscalCodesFromCnae,
  validateCNPJ,
  validateCPF,
} from '@/lib/fiscal';
import { SIMULATABLE_ERRORS } from '@/lib/fiscal-adapter/error-translator';
import { useMeiStore } from '@/lib/store';

interface EmitirViewProps {
  preselectedClient?: ClientRecord | null;
  editingDraft?: InvoiceRecord | null;
  onIssued: (invoice: InvoiceRecord) => void;
  onClearPreset: () => void;
}

type WizardStep = 1 | 2 | 3;

export function EmitirView({
  preselectedClient,
  editingDraft,
  onIssued,
  onClearPreset,
}: EmitirViewProps) {
  const {
    clients,
    catalog,
    profile,
    emitOrSaveInvoice,
    upsertClient,
    upsertCatalogItem,
    showToast,
  } = useMeiStore();

  const now = new Date();
  const defaultCompetencia = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const matchedInitialService = editingDraft
    ? MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === editingDraft.codigoLc116) ||
      MEI_SERVICE_CATALOG[0]
    : preselectedClient?.ultimoCodigoLc116
    ? MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === preselectedClient.ultimoCodigoLc116) ||
      MEI_SERVICE_CATALOG[0]
    : MEI_SERVICE_CATALOG[0];

  const [step, setStep] = useState<WizardStep>(1);

  // Passo 1 — Tomador
  const [selectedClientId, setSelectedClientId] = useState<string>(
    editingDraft?.tomadorId || preselectedClient?.id || ''
  );
  const [tipoDoc, setTipoDoc] = useState<DocumentType>(
    editingDraft?.tomadorTipoDoc || preselectedClient?.tipoDocumento || 'CNPJ'
  );
  const [documento, setDocumento] = useState(
    editingDraft
      ? formatDocument(editingDraft.tomadorDocumento, editingDraft.tomadorTipoDoc)
      : preselectedClient
      ? formatDocument(preselectedClient.documento, preselectedClient.tipoDocumento)
      : ''
  );
  const [tomadorNome, setTomadorNome] = useState(
    editingDraft?.tomadorNome || preselectedClient?.nomeRazaoSocial || ''
  );
  const [tomadorEmail, setTomadorEmail] = useState(
    editingDraft?.tomadorEmail || preselectedClient?.email || ''
  );
  const [tomadorEndereco, setTomadorEndereco] = useState(
    editingDraft?.tomadorEndereco ||
      (preselectedClient
        ? [preselectedClient.logradouro, preselectedClient.numero, preselectedClient.bairro]
            .filter(Boolean)
            .join(', ')
        : '')
  );
  const [tomadorMunicipio, setTomadorMunicipio] = useState(
    editingDraft?.tomadorMunicipio || preselectedClient?.municipio || profile?.municipio || ''
  );
  const [tomadorUf, setTomadorUf] = useState(
    editingDraft?.tomadorUf || preselectedClient?.uf || profile?.uf || ''
  );
  const [saveNewClient, setSaveNewClient] = useState(true);
  const [lookingUpCnpj, setLookingUpCnpj] = useState(false);
  const [lookupFeedback, setLookupFeedback] = useState<string | null>(null);

  // Passo 2 — Serviço / Mercadoria & Valor
  const [tipoItem, setTipoItem] = useState<CatalogItemType>(
    editingDraft?.tipoDocumentoFiscal === 'NFe' || editingDraft?.tipoDocumentoFiscal === 'NFCe'
      ? 'mercadoria'
      : 'servico'
  );
  const [vendaPresencialVarejo, setVendaPresencialVarejo] = useState(true);
  const [valorInput, setValorInput] = useState(
    editingDraft
      ? editingDraft.valorServicos.toFixed(2).replace('.', ',')
      : preselectedClient && preselectedClient.ultimoValor > 0
      ? preselectedClient.ultimoValor.toFixed(2).replace('.', ',')
      : '1500,00'
  );
  const [descontoInput, setDescontoInput] = useState(
    editingDraft ? editingDraft.descontoIncondicionado.toFixed(2).replace('.', ',') : '0,00'
  );
  const [competencia, setCompetencia] = useState(
    editingDraft?.competencia || defaultCompetencia
  );
  const [activitySearch, setActivitySearch] = useState('');
  const [showActivityList, setShowActivityList] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceCatalogItem>(
    matchedInitialService
  );
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>('');
  const [discriminacao, setDiscriminacao] = useState(
    editingDraft?.discriminacao ||
      preselectedClient?.ultimoServicoDescricao ||
      matchedInitialService.templateDiscriminacao
  );
  const [savingFavorite, setSavingFavorite] = useState(false);

  const [issRetido, setIssRetido] = useState(editingDraft?.issRetido || false);
  const [inssRetido, setInssRetido] = useState(editingDraft?.inssRetido || false);
  const [aliquotaIss, setAliquotaIss] = useState(editingDraft?.aliquotaIss ?? 2);

  // Reforma Tributária NT 009/2026
  const [ibsCbsModo, setIbsCbsModo] = useState<IbsCbsModo>(
    editingDraft?.ibsCbsModo || 'dispensado_mei'
  );
  const [finNFSe, setFinNFSe] = useState<FinNfse>(editingDraft?.finNFSe || '0');
  const [cIndOp, setCIndOp] = useState(
    editingDraft?.cIndOp ||
      matchedInitialService.cIndOpSugerido ||
      REFORMA_TRIBUTARIA_2026.cIndOpPadrao
  );
  const [cstIbsCbs, setCstIbsCbs] = useState(
    editingDraft?.cstIbsCbs || REFORMA_TRIBUTARIA_2026.cstDispensado
  );
  const [cClassTrib, setCClassTrib] = useState(
    editingDraft?.cClassTrib || REFORMA_TRIBUTARIA_2026.cClassTribDispensado
  );
  const [aliquotaIbs, setAliquotaIbs] = useState(editingDraft?.aliquotaIbs ?? 0);
  const [aliquotaCbs, setAliquotaCbs] = useState(editingDraft?.aliquotaCbs ?? 0);
  const [showIbsCbsDetails, setShowIbsCbsDetails] = useState(
    Boolean(editingDraft?.ibsCbsModo && editingDraft.ibsCbsModo !== 'dispensado_mei')
  );

  // Passo 3 — Confirmação & Homologação
  const [simulateErrorCode, setSimulateErrorCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isHomologacao = profile?.fiscalAmbiente !== 'producao';

  const docDecision = useMemo(
    () =>
      decideFiscalDocumentType({
        tipoItem,
        tomadorTipoDoc: tipoDoc,
        vendaPresencialVarejo,
      }),
    [tipoItem, tipoDoc, vendaPresencialVarejo]
  );

  const applyClient = (client: ClientRecord) => {
    setSelectedClientId(client.id);
    setTipoDoc(client.tipoDocumento);
    setDocumento(formatDocument(client.documento, client.tipoDocumento));
    setTomadorNome(client.nomeRazaoSocial);
    setTomadorEmail(client.email || '');
    setTomadorEndereco(
      [client.logradouro, client.numero, client.bairro].filter(Boolean).join(', ')
    );
    setTomadorMunicipio(client.municipio || '');
    setTomadorUf(client.uf || '');
    setLookupFeedback(null);

    if (client.ultimoValor > 0) {
      setValorInput(client.ultimoValor.toFixed(2).replace('.', ','));
    }
    if (client.ultimoCodigoLc116) {
      const matched = MEI_SERVICE_CATALOG.find(
        (s) => s.codigoLc116 === client.ultimoCodigoLc116
      );
      if (matched) setSelectedService(matched);
    }
    if (client.ultimoServicoDescricao) {
      setDiscriminacao(client.ultimoServicoDescricao);
    }
  };

  const applyCatalogFavorite = (fav: CatalogItemRecord) => {
    setSelectedCatalogId(fav.id);
    setTipoItem(fav.tipoItem);
    setDiscriminacao(fav.descricao || fav.titulo);
    if (fav.valorPadrao > 0) {
      setValorInput(fav.valorPadrao.toFixed(2).replace('.', ','));
    }
    setAliquotaIss(fav.aliquotaIss ?? 2);
    setCIndOp(fav.cIndOpSugerido || REFORMA_TRIBUTARIA_2026.cIndOpPadrao);
    if (ibsCbsModo !== 'dispensado_mei' && fav.cClassTribSugerido) {
      setCClassTrib(fav.cClassTribSugerido);
    }
    if (fav.codigoLc116) {
      const match = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === fav.codigoLc116);
      if (match) setSelectedService(match);
    }
    showToast(`Favorito "${fav.titulo}" aplicado.`, 'info');
  };

  const handleSaveAsFavorite = async () => {
    if (discriminacao.trim().length < 5) {
      showToast('Preencha a descrição antes de salvar nos favoritos.', 'error');
      return;
    }
    setSavingFavorite(true);
    try {
      const sug = suggestFiscalCodesFromCnae(profile?.cnaePrincipal || '', tipoItem);
      const created = await upsertCatalogItem({
        tipoItem,
        titulo:
          tipoItem === 'servico'
            ? selectedService.tituloPopular.slice(0, 80)
            : discriminacao.slice(0, 60),
        descricao: discriminacao.trim(),
        valorPadrao: valorServicos,
        cnaeRelacionado: profile?.cnaePrincipal || '',
        codigoLc116: tipoItem === 'servico' ? selectedService.codigoLc116 : '',
        codigoNbs: tipoItem === 'servico' ? selectedService.codigoNbs : '',
        codigoNcm: tipoItem === 'mercadoria' ? sug.codigoNcm : '',
        cfop: tipoItem === 'mercadoria' ? sug.cfop : '',
        csosn: tipoItem === 'mercadoria' ? sug.csosn : '',
        aliquotaIss,
        cIndOpSugerido: cIndOp,
        cClassTribSugerido: sug.cClassTribSugerido,
      });
      setSelectedCatalogId(created.id);
    } finally {
      setSavingFavorite(false);
    }
  };

  const parseCurrency = (raw: string): number => {
    const cleaned = raw.replace(/[^\d,]/g, '').replace(',', '.');
    const num = parseFloat(cleaned);
    return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
  };

  const handleCurrencyChange = (value: string, setter: (v: string) => void) => {
    const digits = cleanDigits(value);
    if (!digits) {
      setter('0,00');
      return;
    }
    const num = parseInt(digits, 10) / 100;
    setter(num.toFixed(2).replace('.', ','));
  };

  const valorServicos = parseCurrency(valorInput);
  const desconto = Math.min(valorServicos, parseCurrency(descontoInput));
  const baseCalculo = Math.max(0, valorServicos - desconto);
  const valorIssRetido = issRetido
    ? Math.round(baseCalculo * (aliquotaIss / 100) * 100) / 100
    : 0;
  const valorInssRetido = inssRetido ? Math.round(baseCalculo * 0.11 * 100) / 100 : 0;
  const valorLiquido = Math.max(
    0,
    Math.round((baseCalculo - valorIssRetido - valorInssRetido) * 100) / 100
  );
  const valorIbsEstimado =
    ibsCbsModo === 'dispensado_mei'
      ? 0
      : Math.round(baseCalculo * (aliquotaIbs / 100) * 100) / 100;
  const valorCbsEstimado =
    ibsCbsModo === 'dispensado_mei'
      ? 0
      : Math.round(baseCalculo * (aliquotaCbs / 100) * 100) / 100;

  const handleSelectIbsCbsModo = (modo: IbsCbsModo) => {
    setIbsCbsModo(modo);
    if (modo === 'dispensado_mei') {
      setCstIbsCbs(REFORMA_TRIBUTARIA_2026.cstDispensado);
      setCClassTrib(REFORMA_TRIBUTARIA_2026.cClassTribDispensado);
      setAliquotaIbs(0);
      setAliquotaCbs(0);
    } else if (modo === 'transicao_2026') {
      setCstIbsCbs(REFORMA_TRIBUTARIA_2026.cstTributado);
      setCClassTrib(
        selectedService.cClassTribSugerido || REFORMA_TRIBUTARIA_2026.cClassTribTributado
      );
      setAliquotaIbs(REFORMA_TRIBUTARIA_2026.aliquotaIbsTeste);
      setAliquotaCbs(REFORMA_TRIBUTARIA_2026.aliquotaCbsTeste);
      setShowIbsCbsDetails(true);
    } else {
      setCstIbsCbs(REFORMA_TRIBUTARIA_2026.cstTributado);
      setCClassTrib(
        selectedService.cClassTribSugerido || REFORMA_TRIBUTARIA_2026.cClassTribTributado
      );
      setShowIbsCbsDetails(true);
    }
  };

  const docDigits = cleanDigits(documento);
  const isDocValid =
    tipoDoc === 'CNPJ' ? validateCNPJ(docDigits) : validateCPF(docDigits);

  const canAdvanceStep1 = isDocValid && tomadorNome.trim().length >= 2;
  const canAdvanceStep2 = discriminacao.trim().length >= 5 && valorServicos > 0;
  const canReview = canAdvanceStep1 && canAdvanceStep2;

  const handleLookupTomadorCnpj = async () => {
    if (!validateCNPJ(docDigits)) {
      showToast('Digite um CNPJ válido com 14 dígitos para consultar.', 'error');
      return;
    }
    setLookingUpCnpj(true);
    setLookupFeedback(null);
    try {
      const res = await fetch(`/api/cnpj/${docDigits}`);
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'CNPJ não encontrado.', 'error');
        return;
      }
      setTomadorNome(data.razaoSocial || data.nomeFantasia || '');
      if (data.email) setTomadorEmail(data.email);
      setTomadorEndereco(
        [data.logradouro, data.numero, data.bairro].filter(Boolean).join(', ')
      );
      setTomadorMunicipio(data.municipio || '');
      setTomadorUf(data.uf || '');
      setSelectedClientId('');
      setLookupFeedback(
        `Receita Federal: ${data.situacaoCadastral || 'ATIVA'} · ${data.municipio}/${data.uf}`
      );
      showToast('Dados do tomador preenchidos pela Receita Federal!', 'success');
    } catch {
      showToast('Falha ao consultar CNPJ.', 'error');
    } finally {
      setLookingUpCnpj(false);
    }
  };

  const filteredServices = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    if (!q) return MEI_SERVICE_CATALOG;
    return MEI_SERVICE_CATALOG.filter(
      (item) =>
        item.tituloPopular.toLowerCase().includes(q) ||
        item.codigoLc116.includes(q) ||
        item.descricaoFiscal.toLowerCase().includes(q) ||
        item.palavrasChave.some((kw) => kw.includes(q))
    );
  }, [activitySearch]);

  const handleSubmitInvoice = async (asDraft: boolean) => {
    if (!canReview) {
      showToast('Preencha CPF/CNPJ válido, tomador, descrição e valor maior que zero.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      let resolvedClientId = selectedClientId;
      if (!resolvedClientId && saveNewClient && !asDraft) {
        const existingByDoc = clients.find((c) => c.documento === docDigits);
        if (existingByDoc) {
          resolvedClientId = existingByDoc.id;
        } else {
          const created = await upsertClient({
            tipoDocumento: tipoDoc,
            documento: docDigits,
            nomeRazaoSocial: tomadorNome,
            nomeFantasia: tomadorNome,
            email: tomadorEmail,
            telefone: '',
            cep: '',
            logradouro: tomadorEndereco,
            numero: '',
            complemento: '',
            bairro: '',
            municipio: tomadorMunicipio,
            uf: tomadorUf,
            codigoMunicipioIbge: '',
            ultimoServicoDescricao: discriminacao.slice(0, 500),
            ultimoCodigoLc116: selectedService.codigoLc116,
            ultimoValor: valorServicos,
          });
          resolvedClientId = created.id;
        }
      }

      const issued = await emitOrSaveInvoice({
        draftId: editingDraft?.id,
        tomadorId: resolvedClientId,
        tomadorTipoDoc: tipoDoc,
        tomadorDocumento: docDigits,
        tomadorNome,
        tomadorEmail,
        tomadorEndereco,
        tomadorMunicipio,
        tomadorUf,
        competencia,
        tipoDocumentoFiscal: docDecision.modelo,
        codigoLc116: selectedService.codigoLc116,
        codigoNbs: selectedService.codigoNbs,
        atividadeTitulo:
          tipoItem === 'mercadoria' ? 'Venda de Mercadoria' : selectedService.tituloPopular,
        discriminacao,
        valorServicos,
        descontoIncondicionado: desconto,
        aliquotaIss,
        issRetido,
        inssRetido,
        ibsCbsModo,
        finNFSe,
        cIndOp,
        cstIbsCbs,
        cClassTrib,
        aliquotaIbs: ibsCbsModo === 'dispensado_mei' ? 0 : aliquotaIbs,
        aliquotaCbs: ibsCbsModo === 'dispensado_mei' ? 0 : aliquotaCbs,
        simulateErrorCode: asDraft ? '' : simulateErrorCode,
        asDraft,
      });

      onClearPreset();
      onIssued(issued);
    } finally {
      setSubmitting(false);
    }
  };

  const stepsMeta = [
    { num: 1 as WizardStep, title: '1. Escolher Cliente' },
    { num: 2 as WizardStep, title: '2. Serviço/Produto e Valor' },
    { num: 3 as WizardStep, title: '3. Confirmar e Emitir' },
  ];

  return (
    <div className="space-y-6 pb-24 md:pb-8">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#0b1c30]">
            {editingDraft?.status === 'error'
              ? 'Corrigir e Reenviar Nota Rejeitada'
              : editingDraft
              ? 'Continuar Rascunho de Nota'
              : 'Emitir Nota Fiscal em 3 Passos'}
          </h1>
          <p className="text-sm text-[#545f73] mt-1">
            Ambiente: <strong className="text-[#0b1c30]">{isHomologacao ? 'Homologação (Testes)' : 'Produção'}</strong> · O modelo (NFS-e, NF-e ou NFC-e) é escolhido automaticamente
          </p>
        </div>
        {(preselectedClient || editingDraft) && (
          <button
            type="button"
            onClick={() => {
              onClearPreset();
              setSelectedClientId('');
              setDocumento('');
              setTomadorNome('');
              setTomadorEmail('');
              setTomadorEndereco('');
            }}
            className="text-xs font-semibold text-[#545f73] hover:text-[#0b1c30] underline underline-offset-4 cursor-pointer"
          >
            Limpar preenchimento
          </button>
        )}
      </div>

      {/* Banner de correção se estiver editando nota rejeitada */}
      {editingDraft?.status === 'error' && (
        <div className="rounded-2xl bg-[#ffdad6] text-[#93000a] p-4 border border-rose-200 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-bold text-sm">
              Motivo da rejeição ({editingDraft.erroCodigo || 'Fiscal'}): {editingDraft.erroTraduzido}
            </p>
            <p className="leading-relaxed">
              <strong>Como corrigir:</strong> {editingDraft.erroSugestao}
            </p>
          </div>
        </div>
      )}

      {/* Stepper Visual de 3 Passos */}
      <nav aria-label="Passos da emissão" className="grid grid-cols-3 gap-2 sm:gap-3">
        {stepsMeta.map((s) => {
          const active = step === s.num;
          const completed =
            (s.num === 1 && canAdvanceStep1 && step > 1) ||
            (s.num === 2 && canAdvanceStep2 && step > 2);
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                active
                  ? 'bg-[#0b1c30] text-white border-[#0b1c30]'
                  : completed
                  ? 'bg-[#ECFDF5] text-[#03543F] border-[#006948]/30'
                  : 'bg-white text-[#545f73] border-slate-200 hover:border-slate-300'
              }`}
            >
              {completed && !active && <CheckCircle2 className="w-4 h-4 text-[#006948] shrink-0" />}
              <span className="text-xs font-semibold truncate">{s.title}</span>
            </button>
          );
        })}
      </nav>

      {/* Grid Principal: Passos (8 cols) + Prévia Fixa (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* PASSO 1: ESCOLHER CLIENTE */}
          {step === 1 && (
            <div className="space-y-5">
              {clients.length > 0 && (
                <section aria-label="Clientes recorrentes" className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold text-[#545f73]">
                      Atalho de 1 toque · Clientes cadastrados
                    </h2>
                    <span className="text-xs text-[#545f73]">{clients.length} disponíveis</span>
                  </div>
                  <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                    {clients.slice(0, 8).map((c) => {
                      const active = selectedClientId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => applyClient(c)}
                          className={`min-w-[220px] max-w-[250px] text-left p-3.5 rounded-2xl border transition-all shrink-0 cursor-pointer ${
                            active
                              ? 'bg-[#ECFDF5] border-[#006948] shadow-[0_4px_16px_-2px_rgba(0,105,72,0.14)]'
                              : 'bg-white border-slate-200/80 hover:border-[#006948]/40 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)]'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
                                active ? 'bg-[#006948] text-white' : 'bg-[#e5eeff] text-[#0b1c30]'
                              }`}
                            >
                              {getInitials(c.nomeRazaoSocial)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[#0b1c30] truncate">
                                {c.nomeFantasia || c.nomeRazaoSocial}
                              </p>
                              <p className="text-xs text-[#545f73] font-mono truncate">
                                {maskDocument(c.documento, c.tipoDocumento)}
                              </p>
                            </div>
                          </div>
                          {c.ultimoValor > 0 && (
                            <p className="text-xs font-semibold text-[#006948] mt-2 tabular-nums">
                              Última nota · {formatCurrencyBRL(c.ultimoValor)}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              <div className="bg-white rounded-2xl p-5 md:p-6 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] border border-slate-200/80 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#0b1c30]">
                    Passo 1 · Dados do Tomador (Cliente)
                  </h2>
                  <div className="inline-flex p-1 rounded-xl bg-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setTipoDoc('CNPJ');
                        setDocumento('');
                        setSelectedClientId('');
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        tipoDoc === 'CNPJ'
                          ? 'bg-white text-[#0b1c30] shadow-sm'
                          : 'text-[#545f73] hover:text-[#0b1c30]'
                      }`}
                    >
                      Empresa (CNPJ)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTipoDoc('CPF');
                        setDocumento('');
                        setSelectedClientId('');
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        tipoDoc === 'CPF'
                          ? 'bg-white text-[#0b1c30] shadow-sm'
                          : 'text-[#545f73] hover:text-[#0b1c30]'
                      }`}
                    >
                      Pessoa Física (CPF)
                    </button>
                  </div>
                </div>

                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2.5 ${
                    tipoDoc === 'CNPJ'
                      ? 'bg-[#ECFDF5] text-[#03543F]'
                      : 'bg-[#eff4ff] text-[#0b1c30]'
                  }`}
                >
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#006948]" />
                  <p className="leading-relaxed">
                    {tipoDoc === 'CNPJ' ? (
                      <>
                        <strong>Emissão obrigatória:</strong> o MEI sempre deve emitir nota fiscal ao
                        vender ou prestar serviços para Pessoa Jurídica (CNPJ) ou órgão público.
                      </>
                    ) : (
                      <>
                        <strong>Dispensada para Pessoa Física (CPF):</strong> o MEI é dispensado por
                        lei de emitir nota para consumidor final pessoa física, salvo se o cliente
                        solicitar (CDC) ou para comprovação de renda.
                      </>
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className={tipoDoc === 'CNPJ' ? 'md:col-span-7' : 'md:col-span-12'}>
                    <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
                      {tipoDoc === 'CNPJ' ? 'CNPJ do Tomador *' : 'CPF do Tomador *'}
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={documento}
                        onChange={(e) => {
                          setDocumento(formatDocument(e.target.value, tipoDoc));
                          setSelectedClientId('');
                        }}
                        placeholder={
                          tipoDoc === 'CNPJ' ? '00.000.000/0001-00' : '000.000.000-00'
                        }
                        className={`w-full h-[52px] px-4 pr-10 rounded-xl border-[1.5px] text-sm font-mono text-[#0b1c30] focus:outline-none ${
                          docDigits.length === 0
                            ? 'border-slate-200 focus:border-[#006948]'
                            : isDocValid
                            ? 'border-[#006948]'
                            : 'border-amber-400'
                        }`}
                      />
                      {docDigits.length > 0 && (
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2">
                          {isDocValid ? (
                            <CheckCircle2 className="w-4 h-4 text-[#006948]" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-amber-500" />
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {tipoDoc === 'CNPJ' && (
                    <div className="md:col-span-5 flex items-end">
                      <button
                        type="button"
                        onClick={handleLookupTomadorCnpj}
                        disabled={lookingUpCnpj || !isDocValid}
                        className="w-full h-[52px] px-4 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0b1c30] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {lookingUpCnpj ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Building2 className="w-4 h-4 text-[#006948]" />
                        )}
                        {lookingUpCnpj ? 'Consultando...' : 'Buscar na Receita'}
                      </button>
                    </div>
                  )}
                </div>

                {lookupFeedback && (
                  <p className="text-xs font-medium text-[#006948] bg-[#ECFDF5] px-3 py-2 rounded-lg">
                    {lookupFeedback}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
                      Razão Social ou Nome Completo *
                    </label>
                    <input
                      type="text"
                      value={tomadorNome}
                      onChange={(e) => setTomadorNome(e.target.value)}
                      placeholder="Ex: Empresa Exemplo Ltda"
                      className="w-full h-[52px] px-4 rounded-xl border-[1.5px] border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
                      E-mail para envio da nota (opcional)
                    </label>
                    <input
                      type="email"
                      value={tomadorEmail}
                      onChange={(e) => setTomadorEmail(e.target.value)}
                      placeholder="financeiro@cliente.com.br"
                      className="w-full h-[52px] px-4 rounded-xl border-[1.5px] border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-6">
                    <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
                      Endereço
                    </label>
                    <input
                      type="text"
                      value={tomadorEndereco}
                      onChange={(e) => setTomadorEndereco(e.target.value)}
                      placeholder="Rua, número e bairro"
                      className="w-full h-[52px] px-4 rounded-xl border-[1.5px] border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
                      Município
                    </label>
                    <input
                      type="text"
                      value={tomadorMunicipio}
                      onChange={(e) => setTomadorMunicipio(e.target.value)}
                      placeholder="Cidade"
                      className="w-full h-[52px] px-4 rounded-xl border-[1.5px] border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-[#545f73] mb-1.5">UF</label>
                    <input
                      type="text"
                      maxLength={2}
                      value={tomadorUf}
                      onChange={(e) => setTomadorUf(e.target.value.toUpperCase())}
                      placeholder="SP"
                      className="w-full h-[52px] px-4 rounded-xl border-[1.5px] border-slate-200 text-sm uppercase text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                    />
                  </div>
                </div>

                {!selectedClientId && (
                  <label className="flex items-center gap-3 min-h-[44px] cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={saveNewClient}
                      onChange={(e) => setSaveNewClient(e.target.checked)}
                      className="w-5 h-5 rounded-md accent-[#006948] cursor-pointer"
                    />
                    <span className="text-xs font-medium text-[#545f73]">
                      Salvar este cliente na minha lista para replicar notas futuras em 1 toque
                    </span>
                  </label>
                )}

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!canAdvanceStep1) {
                        showToast('Informe CPF/CNPJ válido e nome do tomador para avançar.', 'error');
                        return;
                      }
                      setStep(2);
                    }}
                    className="h-12 px-6 rounded-xl bg-[#006948] hover:bg-[#005137] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    Avançar para Serviço & Valor
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PASSO 2: SERVIÇO / PRODUTO & VALOR */}
          {step === 2 && (
            <div className="space-y-6">
              {/* Favoritos salvos pelo MEI */}
              {catalog.length > 0 && (
                <section aria-label="Serviços e produtos favoritos" className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold text-[#545f73]">
                      Aplicar item favorito em 1 clique
                    </h2>
                    <span className="text-xs text-[#545f73]">{catalog.length} salvos</span>
                  </div>
                  <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                    {catalog.map((fav) => {
                      const active = selectedCatalogId === fav.id;
                      return (
                        <button
                          key={fav.id}
                          type="button"
                          onClick={() => applyCatalogFavorite(fav)}
                          className={`min-w-[210px] max-w-[250px] text-left p-3.5 rounded-2xl border shrink-0 cursor-pointer transition-all ${
                            active
                              ? 'bg-[#ECFDF5] border-[#006948]'
                              : 'bg-white border-slate-200/80 hover:border-[#006948]/40'
                          }`}
                        >
                          <p className="text-xs font-bold text-[#0b1c30] truncate">{fav.titulo}</p>
                          <p className="text-[11px] text-[#545f73] mt-0.5">
                            {fav.tipoItem === 'mercadoria'
                              ? `Produto · NCM ${fav.codigoNcm || '-'}`
                              : `Serviço · LC 116 ${fav.codigoLc116 || '-'}`}
                          </p>
                          <p className="text-xs font-bold text-[#006948] tabular-nums mt-1.5">
                            {formatCurrencyBRL(fav.valorPadrao)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Tipo de Operação + Valor */}
              <div className="bg-white rounded-2xl p-5 md:p-6 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] border border-slate-200/80 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-[#0b1c30]">
                    Passo 2 · O que você está cobrando?
                  </h2>
                  <div className="inline-flex p-1 rounded-xl bg-slate-100">
                    <button
                      type="button"
                      onClick={() => setTipoItem('servico')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        tipoItem === 'servico'
                          ? 'bg-white text-[#0b1c30] shadow-sm'
                          : 'text-[#545f73]'
                      }`}
                    >
                      <Briefcase className="w-3.5 h-3.5" />
                      Serviço (NFS-e)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTipoItem('mercadoria')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        tipoItem === 'mercadoria'
                          ? 'bg-white text-[#0b1c30] shadow-sm'
                          : 'text-[#545f73]'
                      }`}
                    >
                      <Package className="w-3.5 h-3.5" />
                      Produto (NF-e/NFC-e)
                    </button>
                  </div>
                </div>

                {tipoItem === 'mercadoria' && tipoDoc === 'CPF' && (
                  <label className="flex items-center gap-3 rounded-xl bg-[#eff4ff] px-3.5 py-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vendaPresencialVarejo}
                      onChange={(e) => setVendaPresencialVarejo(e.target.checked)}
                      className="w-4 h-4 accent-[#006948]"
                    />
                    <span className="text-xs text-[#0b1c30]">
                      Venda presencial no balcão/varejo para consumidor final (emite{' '}
                      <strong>NFC-e Mod. 65</strong>; desmarque se houver frete/entrega via{' '}
                      <strong>NF-e Mod. 55</strong>)
                    </span>
                  </label>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label htmlFor="valor-nota" className="text-sm font-semibold text-[#0b1c30]">
                    Valor Total
                  </label>
                  <div className="flex items-center gap-2">
                    <label htmlFor="competencia-input" className="text-xs font-medium text-[#545f73]">
                      Competência
                    </label>
                    <input
                      id="competencia-input"
                      type="month"
                      value={competencia}
                      onChange={(e) => setCompetencia(e.target.value)}
                      className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-[#0b1c30] bg-[#f8f9ff] focus:outline-none focus:border-[#006948]"
                    />
                  </div>
                </div>

                <div className="flex items-baseline gap-3 pb-4 border-b border-slate-100">
                  <span className="text-2xl md:text-3xl font-bold text-[#545f73] select-none">
                    R$
                  </span>
                  <input
                    id="valor-nota"
                    type="text"
                    inputMode="numeric"
                    value={valorInput}
                    onChange={(e) => handleCurrencyChange(e.target.value, setValorInput)}
                    className="w-full text-3xl md:text-4xl font-bold text-[#0b1c30] tabular-nums bg-transparent focus:outline-none"
                    placeholder="0,00"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="desconto-nota"
                      className="block text-xs font-semibold text-[#545f73] mb-1.5"
                    >
                      Desconto Incondicionado (opcional)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#545f73]">
                        R$
                      </span>
                      <input
                        id="desconto-nota"
                        type="text"
                        inputMode="numeric"
                        value={descontoInput}
                        onChange={(e) => handleCurrencyChange(e.target.value, setDescontoInput)}
                        className="w-full h-12 pl-10 pr-4 rounded-xl border-[1.5px] border-slate-200 text-sm font-semibold text-[#0b1c30] tabular-nums focus:outline-none focus:border-[#006948]"
                      />
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#eff4ff] p-3.5 flex items-center justify-between">
                    <span className="text-xs font-medium text-[#545f73]">Valor Líquido</span>
                    <span className="text-lg font-bold text-[#006948] tabular-nums">
                      {formatCurrencyBRL(valorLiquido)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Atividade & Discriminação */}
              <div className="bg-white rounded-2xl p-5 md:p-6 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] border border-slate-200/80 space-y-4">
                {tipoItem === 'servico' && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#0b1c30]">
                        Código de Serviço (LC 116 / CNAE)
                      </h3>
                      <span className="text-xs font-mono text-[#006948] font-semibold">
                        Item {selectedService.codigoLc116} · NBS {selectedService.codigoNbs}
                      </span>
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 text-[#545f73] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={activitySearch}
                        onFocus={() => setShowActivityList(true)}
                        onChange={(e) => {
                          setActivitySearch(e.target.value);
                          setShowActivityList(true);
                        }}
                        placeholder="Busque pelo serviço (ex: software, design, aula, consultoria, fotografia)..."
                        className="w-full h-[52px] pl-11 pr-10 rounded-xl border-[1.5px] border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                      />
                      {showActivityList && (
                        <button
                          type="button"
                          onClick={() => setShowActivityList(false)}
                          aria-label="Fechar busca"
                          className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#545f73] hover:text-[#0b1c30] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}

                      {showActivityList && (
                        <div className="mt-2 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100">
                          {filteredServices.length === 0 ? (
                            <p className="p-4 text-xs text-[#545f73]">
                              Nenhuma atividade encontrada para &ldquo;{activitySearch}&rdquo;.
                            </p>
                          ) : (
                            filteredServices.map((srv) => (
                              <button
                                key={srv.codigoLc116}
                                type="button"
                                onClick={() => {
                                  setSelectedService(srv);
                                  setAliquotaIss(srv.aliquotaSugerida);
                                  setCIndOp(srv.cIndOpSugerido || REFORMA_TRIBUTARIA_2026.cIndOpPadrao);
                                  if (ibsCbsModo !== 'dispensado_mei') {
                                    setCClassTrib(
                                      srv.cClassTribSugerido ||
                                        REFORMA_TRIBUTARIA_2026.cClassTribTributado
                                    );
                                  }
                                  setActivitySearch('');
                                  setShowActivityList(false);
                                }}
                                className="w-full text-left px-4 py-3 hover:bg-[#f8f9ff] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-[#0b1c30]">
                                    {srv.tituloPopular}
                                  </p>
                                  <p className="text-xs text-[#545f73] truncate">
                                    {srv.descricaoFiscal}
                                  </p>
                                </div>
                                <span className="text-xs font-mono font-semibold text-[#006948] shrink-0">
                                  {srv.codigoLc116}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl bg-[#f8f9ff] px-4 py-3 border border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#0b1c30]">
                          {selectedService.tituloPopular}
                        </p>
                        <p className="text-xs text-[#545f73]">{selectedService.descricaoFiscal}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDiscriminacao(selectedService.templateDiscriminacao)}
                        className="text-xs font-semibold text-[#006948] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Usar texto padrão
                      </button>
                    </div>
                  </>
                )}

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="discriminacao-text"
                      className="text-xs font-semibold text-[#545f73]"
                    >
                      Discriminação (aparece na nota fiscal) *
                    </label>
                    <button
                      type="button"
                      disabled={savingFavorite}
                      onClick={handleSaveAsFavorite}
                      className="text-xs font-semibold text-[#006948] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5" />
                      {savingFavorite ? 'Salvando...' : 'Salvar nos favoritos'}
                    </button>
                  </div>
                  <textarea
                    id="discriminacao-text"
                    rows={4}
                    value={discriminacao}
                    onChange={(e) => setDiscriminacao(e.target.value)}
                    placeholder="Descreva claramente o serviço prestado ou produto vendido..."
                    className="w-full p-4 rounded-xl border-[1.5px] border-slate-200 text-sm text-[#0b1c30] leading-relaxed focus:outline-none focus:border-[#006948]"
                  />
                </div>
              </div>

              {/* Proteção contra Bitributação (ISS / INSS) */}
              {tipoItem === 'servico' && (
                <div className="bg-white rounded-2xl p-5 md:p-6 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] border border-slate-200/80 space-y-4">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-base font-bold text-[#0b1c30]">
                        Retenção de Tributos (Proteção MEI)
                      </h3>
                      <p className="text-xs text-[#545f73] mt-0.5">
                        Como MEI, você já recolhe ISS e INSS na guia fixa mensal (DAS). Só ative
                        retenção se houver exigência legal específica.
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100">
                    <label className="flex items-center justify-between gap-4 py-3 min-h-[56px] cursor-pointer">
                      <div>
                        <p className="text-sm font-semibold text-[#0b1c30]">
                          ISS Retido pelo Tomador ({aliquotaIss}%)
                        </p>
                        <p className="text-xs text-[#545f73]">
                          Padrão MEI: Desativado para evitar bitributação
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={issRetido}
                        onClick={() => setIssRetido((v) => !v)}
                        className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                          issRetido ? 'bg-[#D97706]' : 'bg-slate-200'
                        }`}
                      >
                        <span
                          className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                            issRetido ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </label>

                    <label className="flex items-center justify-between gap-4 py-3 min-h-[56px] cursor-pointer">
                      <div>
                        <p className="text-sm font-semibold text-[#0b1c30]">
                          Retenção de INSS (11%)
                        </p>
                        <p className="text-xs text-[#545f73]">
                          Aplicável apenas a serviços específicos de cessão de mão de obra
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={inssRetido}
                        onClick={() => setInssRetido((v) => !v)}
                        className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                          inssRetido ? 'bg-[#D97706]' : 'bg-slate-200'
                        }`}
                      >
                        <span
                          className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                            inssRetido ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </label>
                  </div>
                </div>
              )}

              {/* Reforma Tributária IBS/CBS (NT 009/2026) */}
              <div className="bg-white rounded-2xl p-5 md:p-6 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] border border-slate-200/80 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Scale className="w-5 h-5 text-[#006948] shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-base font-bold text-[#0b1c30]">
                        Reforma Tributária · IBS e CBS (LC 214/2025)
                      </h3>
                      <p className="text-xs text-[#545f73] mt-0.5">
                        Em 2026, o MEI permanece dispensado do destaque de IBS/CBS (CST 410), mas o
                        XML já sai compatível com as próximas etapas.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowIbsCbsDetails((v) => !v)}
                    className="text-xs font-semibold text-[#006948] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {showIbsCbsDetails ? (
                      <>
                        Ocultar campos XML
                        <ChevronUp className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        Configurar campos NT 009
                        <ChevronDown className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'dispensado_mei',
                        title: 'Dispensado MEI (2026)',
                        subtitle: 'Padrão SIMEI · CST 410',
                      },
                      {
                        id: 'transicao_2026',
                        title: 'Transição IBS/CBS',
                        subtitle: 'Teste 0,1% IBS + 0,9% CBS',
                      },
                      {
                        id: 'destaque_manual',
                        title: 'Personalizado (2027+)',
                        subtitle: 'Alíquotas e CST manuais',
                      },
                    ] as const
                  ).map((opt) => {
                    const active = ibsCbsModo === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectIbsCbsModo(opt.id)}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#ECFDF5] border-[#006948]'
                            : 'bg-[#f8f9ff] border-slate-200/80 hover:border-slate-300'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#0b1c30]">{opt.title}</p>
                        <p className="text-[11px] text-[#545f73] mt-0.5">{opt.subtitle}</p>
                      </button>
                    );
                  })}
                </div>

                {showIbsCbsDetails && (
                  <div className="pt-2 border-t border-slate-100 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#545f73] mb-1">
                          Finalidade (finNFSe)
                        </label>
                        <select
                          value={finNFSe}
                          onChange={(e) => setFinNFSe(e.target.value as FinNfse)}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-[#0b1c30] bg-white focus:outline-none focus:border-[#006948]"
                        >
                          <option value="0">0 — NFS-e Regular</option>
                          <option value="1">1 — Nota de Crédito</option>
                          <option value="2">2 — Nota de Débito</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#545f73] mb-1">
                          Indicador (cIndOp)
                        </label>
                        <input
                          type="text"
                          maxLength={10}
                          value={cIndOp}
                          onChange={(e) => setCIndOp(cleanDigits(e.target.value))}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-mono text-[#0b1c30]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#545f73] mb-1">
                          CST IBS/CBS
                        </label>
                        <input
                          type="text"
                          maxLength={6}
                          value={cstIbsCbs}
                          onChange={(e) => setCstIbsCbs(cleanDigits(e.target.value))}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-mono text-[#0b1c30]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#545f73] mb-1">
                          cClassTrib
                        </label>
                        <input
                          type="text"
                          maxLength={10}
                          value={cClassTrib}
                          onChange={(e) => setCClassTrib(cleanDigits(e.target.value))}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-mono text-[#0b1c30]"
                        />
                      </div>
                    </div>

                    {ibsCbsModo !== 'dispensado_mei' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#545f73] mb-1">
                            Alíquota IBS (%)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            max={30}
                            value={aliquotaIbs}
                            onChange={(e) =>
                              setAliquotaIbs(Math.max(0, parseFloat(e.target.value) || 0))
                            }
                            className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-mono text-[#0b1c30]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#545f73] mb-1">
                            Alíquota CBS (%)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            max={30}
                            value={aliquotaCbs}
                            onChange={(e) =>
                              setAliquotaCbs(Math.max(0, parseFloat(e.target.value) || 0))
                            }
                            className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-mono text-[#0b1c30]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="h-12 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b1c30] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Voltar ao Tomador
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!canAdvanceStep2) {
                      showToast('Informe descrição com ao menos 5 caracteres e valor maior que zero.', 'error');
                      return;
                    }
                    setStep(3);
                  }}
                  className="h-12 px-6 rounded-xl bg-[#006948] hover:bg-[#005137] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  Avançar para Confirmação
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* PASSO 3: CONFIRMAÇÃO E DECISÃO AUTOMÁTICA DE DOCUMENTO */}
          {step === 3 && (
            <div className="space-y-5">
              {/* Card Decisão Automática de Nota */}
              <div className="rounded-2xl bg-[#ECFDF5] border border-[#006948]/30 p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#006948]">
                  <FileText className="w-4 h-4" />
                  Tipo de Nota Decidido Automaticamente
                </div>
                <h2 className="text-lg font-bold text-[#0b1c30]">{docDecision.titulo}</h2>
                <p className="text-xs text-[#03543F] leading-relaxed">
                  {docDecision.explicacaoSimples}
                </p>
                <p className="text-[11px] font-semibold text-[#0b1c30]">
                  Autorizador: {docDecision.orgaoAutorizador}
                </p>
              </div>

              {/* Resumo Conferência Final */}
              <div className="bg-white rounded-2xl p-5 md:p-6 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] border border-slate-200/80 space-y-4">
                <h3 className="text-base font-bold text-[#0b1c30]">
                  Passo 3 · Conferência Final antes da Transmissão
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl bg-[#f8f9ff] p-3.5 border border-slate-200/70 space-y-1">
                    <p className="font-semibold text-[#545f73]">Cliente / Tomador</p>
                    <p className="text-sm font-bold text-[#0b1c30]">{tomadorNome || 'Não informado'}</p>
                    <p className="font-mono text-[#545f73]">
                      {tipoDoc}: {formatDocument(docDigits, tipoDoc) || '-'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#f8f9ff] p-3.5 border border-slate-200/70 space-y-1">
                    <p className="font-semibold text-[#545f73]">Competência & Valores</p>
                    <p className="text-sm font-bold text-[#006948] tabular-nums">
                      Líquido: {formatCurrencyBRL(valorLiquido)}
                    </p>
                    <p className="text-[#545f73] tabular-nums">
                      Bruto {formatCurrencyBRL(valorServicos)} · Comp. {competencia}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#f8f9ff] p-3.5 border border-slate-200/70 text-xs space-y-1">
                  <p className="font-semibold text-[#545f73]">Discriminação na Nota</p>
                  <p className="text-[#0b1c30] leading-relaxed whitespace-pre-wrap">
                    {discriminacao || '-'}
                  </p>
                </div>

                {isHomologacao && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
                    <label
                      htmlFor="simular-erro-select"
                      className="block text-xs font-bold text-[#78350F]"
                    >
                      Teste em Homologação: Simular rejeição da Prefeitura/SEFAZ (opcional)
                    </label>
                    <select
                      id="simular-erro-select"
                      value={simulateErrorCode}
                      onChange={(e) => setSimulateErrorCode(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-[#0b1c30]"
                    >
                      {SIMULATABLE_ERRORS.map((err) => (
                        <option key={err.code || 'ok'} value={err.code}>
                          {err.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="h-12 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b1c30] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Voltar e Editar
                  </button>

                  <button
                    type="button"
                    disabled={submitting || !canReview}
                    onClick={() => handleSubmitInvoice(false)}
                    className="h-[52px] px-7 rounded-2xl bg-[#006948] hover:bg-[#005137] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Transmitindo...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Emitir {docDecision.modelo} Agora
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Coluna Lateral: Resumo Ao Vivo & Ação (Desktop) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="bg-white rounded-2xl p-5 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] border border-slate-200/80 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0b1c30]">Prévia da Emissão</h3>
              <span className="text-xs font-mono font-semibold text-[#006948]">
                {docDecision.modelo}
              </span>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[#545f73]">Tomador</span>
                <span className="font-semibold text-[#0b1c30] text-right truncate max-w-[180px]">
                  {tomadorNome || 'Não informado'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#545f73]">Operação</span>
                <span className="font-mono text-[#0b1c30] text-xs">
                  {tipoItem === 'mercadoria'
                    ? docDecision.modelo
                    : `LC 116 ${selectedService.codigoLc116}`}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#545f73]">Valor Bruto</span>
                <span className="font-semibold text-[#0b1c30] tabular-nums">
                  {formatCurrencyBRL(valorServicos)}
                </span>
              </div>
              {desconto > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#545f73]">Desconto</span>
                  <span className="text-[#ba1a1a] tabular-nums">
                    - {formatCurrencyBRL(desconto)}
                  </span>
                </div>
              )}
              {(valorIssRetido > 0 || valorInssRetido > 0) && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#545f73]">Retenções</span>
                  <span className="text-[#D97706] tabular-nums">
                    - {formatCurrencyBRL(valorIssRetido + valorInssRetido)}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-[#545f73]">IBS / CBS (NT 009)</span>
                <span className="font-mono text-[#0b1c30] tabular-nums">
                  {ibsCbsModo === 'dispensado_mei'
                    ? `Dispensado · CST ${cstIbsCbs}`
                    : `${formatCurrencyBRL(valorIbsEstimado + valorCbsEstimado)}`}
                </span>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#545f73]">Valor Líquido</span>
                <span className="text-2xl font-bold text-[#006948] tabular-nums">
                  {formatCurrencyBRL(valorLiquido)}
                </span>
              </div>
            </div>

            {!profile && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                Dica: configure o CNPJ do seu MEI na aba <strong>Meu MEI</strong> para emitir notas
                com sua Razão Social oficial.
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (step === 1) {
                      if (!canAdvanceStep1) {
                        showToast('Informe CPF/CNPJ válido e nome do tomador.', 'error');
                        return;
                      }
                      setStep(2);
                    } else {
                      if (!canAdvanceStep2) {
                        showToast('Informe descrição e valor maior que zero.', 'error');
                        return;
                      }
                      setStep(3);
                    }
                  }}
                  className="w-full h-[52px] rounded-2xl bg-[#006948] hover:bg-[#005137] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {step === 1 ? 'Ir para Passo 2' : 'Revisar no Passo 3'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting || !canReview}
                  onClick={() => handleSubmitInvoice(false)}
                  className="w-full h-[52px] rounded-2xl bg-[#006948] hover:bg-[#005137] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Transmitindo...' : `Emitir ${docDecision.modelo}`}
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmitInvoice(true)}
                className="w-full h-12 rounded-2xl bg-[#ECFDF5] hover:bg-[#DEF7EC] text-[#006948] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Salvar como Rascunho
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
