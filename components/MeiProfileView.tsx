'use client';

import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Loader2,
  Cloud,
  LogOut,
  ShieldCheck,
  AlertCircle,
  Lock,
  Upload,
  ChevronDown,
  ChevronUp,
  Download,
  Archive,
  Trash2,
  AlertTriangle,
  History,
  Server,
} from 'lucide-react';
import {
  FiscalEnvironment,
  FiscalProviderId,
  MONTH_NAMES_PT,
  MeiEnquadramento,
  calculateDasValue,
  calculateProportionalLimit,
  cleanDigits,
  formatCEP,
  formatCNPJ,
  formatCurrencyBRL,
  validateCNPJ,
} from '@/lib/fiscal';
import { FISCAL_PROVIDER_COMPARISON } from '@/lib/fiscal-adapter/types';
import { useMeiStore } from '@/lib/store';

export function MeiProfileView() {
  const { profile } = useMeiStore();
  return <MeiProfileForm key={profile?.cnpj || 'empty'} initialProfile={profile} />;
}

function MeiProfileForm({
  initialProfile,
}: {
  initialProfile: ReturnType<typeof useMeiStore>['profile'];
}) {
  const {
    user,
    auditLogs,
    hasLocalPendingSync,
    syncingCloud,
    setAuthModalOpen,
    setPrivacyModalOpen,
    signOut,
    syncLocalToCloud,
    saveMeiProfile,
    exportAllUserDataJson,
    downloadAllXmlArchive,
    deleteAllUserData,
    recordAuditLog,
    showToast,
  } = useMeiStore();

  const [cnpj, setCnpj] = useState(initialProfile ? formatCNPJ(initialProfile.cnpj) : '');
  const [razaoSocial, setRazaoSocial] = useState(initialProfile?.razaoSocial || '');
  const [nomeFantasia, setNomeFantasia] = useState(initialProfile?.nomeFantasia || '');
  const [inscricaoMunicipal, setInscricaoMunicipal] = useState(
    initialProfile?.inscricaoMunicipal || ''
  );
  const [cnaePrincipal, setCnaePrincipal] = useState(initialProfile?.cnaePrincipal || '');
  const [atividadeDescricao, setAtividadeDescricao] = useState(
    initialProfile?.atividadeDescricao || ''
  );
  const [municipio, setMunicipio] = useState(initialProfile?.municipio || '');
  const [uf, setUf] = useState(initialProfile?.uf || '');
  const [codigoMunicipioIbge, setCodigoMunicipioIbge] = useState(
    initialProfile?.codigoMunicipioIbge || '3550308'
  );
  const [cep, setCep] = useState(initialProfile ? formatCEP(initialProfile.cep) : '');
  const [logradouro, setLogradouro] = useState(initialProfile?.logradouro || '');
  const [numero, setNumero] = useState(initialProfile?.numero || '');
  const [bairro, setBairro] = useState(initialProfile?.bairro || '');
  const [email, setEmail] = useState(initialProfile?.email || '');
  const [telefone, setTelefone] = useState(initialProfile?.telefone || '');
  const [enquadramento, setEnquadramento] = useState<MeiEnquadramento>(
    initialProfile?.enquadramento || 'servicos'
  );
  const [mesAberturaAno, setMesAberturaAno] = useState(initialProfile?.mesAberturaAno || 1);
  const [proximoNumeroNfse, setProximoNumeroNfse] = useState(
    initialProfile?.proximoNumeroNfse || 1
  );

  // Integração Fiscal & Certificado A1
  const [fiscalAmbiente, setFiscalAmbiente] = useState<FiscalEnvironment>(
    initialProfile?.fiscalAmbiente || 'homologacao'
  );
  const [fiscalProvedor, setFiscalProvedor] = useState<FiscalProviderId>(
    initialProfile?.fiscalProvedor || 'sandbox_homologacao'
  );
  const [certConfigurado, setCertConfigurado] = useState(
    Boolean(initialProfile?.certificadoA1Configurado)
  );
  const [certTitular, setCertTitular] = useState(initialProfile?.certificadoA1Titular || '');
  const [certValidade, setCertValidade] = useState(initialProfile?.certificadoA1Validade || '');
  const [certPassword, setCertPassword] = useState('');
  const [certFile, setCertFile] = useState<File | null>(null);
  const [uploadingCert, setUploadingCert] = useState(false);

  const [showComparison, setShowComparison] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingData, setDeletingData] = useState(false);

  const [lookingUp, setLookingUp] = useState(false);
  const [saving, setSaving] = useState(false);
  const [simeiStatus, setSimeiStatus] = useState<string | null>(null);

  // Progresso do Onboarding Guiado
  const step1Done = validateCNPJ(cleanDigits(cnpj)) && razaoSocial.trim().length >= 2;
  const step2Done = Boolean(cnaePrincipal.trim() && municipio.trim() && uf.trim().length === 2);
  const step3Done = Boolean(initialProfile?.lgpdConsentimentoEm);

  const handleLookupMeiCnpj = async () => {
    const digits = cleanDigits(cnpj);
    if (!validateCNPJ(digits)) {
      showToast('CNPJ inválido. Digite os 14 dígitos do seu MEI.', 'error');
      return;
    }
    setLookingUp(true);
    setSimeiStatus(null);
    try {
      const res = await fetch(`/api/cnpj/${digits}`);
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'CNPJ não encontrado.', 'error');
        return;
      }
      setRazaoSocial(data.razaoSocial || '');
      setNomeFantasia(data.nomeFantasia || data.razaoSocial || '');
      setCnaePrincipal(data.cnaePrincipal || '');
      setAtividadeDescricao(data.atividadeDescricao || '');
      setMunicipio(data.municipio || '');
      setUf(data.uf || '');
      if (data.codigoMunicipioIbge) setCodigoMunicipioIbge(data.codigoMunicipioIbge);
      if (data.cep) setCep(formatCEP(data.cep));
      setLogradouro(data.logradouro || '');
      setNumero(data.numero || '');
      setBairro(data.bairro || '');
      if (data.email) setEmail(data.email);
      if (data.telefone) setTelefone(data.telefone);

      setSimeiStatus(
        data.opcaoMei
          ? `Situação ${data.situacaoCadastral} · Optante pelo SIMEI confirmado`
          : `Situação ${data.situacaoCadastral} · Atenção: CNPJ não consta como optante SIMEI na base`
      );
      showToast('Dados do MEI importados da Receita Federal!', 'success');
    } catch {
      showToast('Falha ao consultar CNPJ.', 'error');
    } finally {
      setLookingUp(false);
    }
  };

  const handleUploadCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certFile) {
      showToast('Selecione um arquivo .pfx ou .p12 do Certificado A1.', 'error');
      return;
    }
    if (certPassword.length < 4) {
      showToast('Digite a senha do certificado (mínimo 4 caracteres).', 'error');
      return;
    }
    setUploadingCert(true);
    try {
      const fileBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const parts = result.split(',');
          resolve(parts[1] || parts[0] || '');
        };
        reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
        reader.readAsDataURL(certFile);
      });

      const res = await fetch('/api/fiscal/certificate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: certFile.name,
          fileBase64,
          password: certPassword,
          cnpj: cleanDigits(cnpj),
          validade: certValidade,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Não foi possível validar o certificado.', 'error');
        return;
      }

      setCertConfigurado(true);
      setCertTitular(data.titular || '');
      setCertValidade(data.validade || '');
      setCertPassword('');
      setCertFile(null);
      await recordAuditLog(
        'CERTIFICADO_A1_PROTEGIDO',
        'CertificadoA1',
        `Envelope AES-256-GCM gerado (${data.fingerprintSha256})`
      );
      showToast(
        `Certificado A1 protegido com ${data.encryptionAlgorithm}! Salve o perfil para vincular.`,
        'success'
      );
    } catch {
      showToast('Erro ao enviar certificado digital.', 'error');
    } finally {
      setUploadingCert(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cleanDigits(cnpj);
    if (!validateCNPJ(digits)) {
      showToast('Informe um CNPJ válido para salvar.', 'error');
      return;
    }
    if (razaoSocial.trim().length < 2 || municipio.trim().length < 2 || uf.trim().length !== 2) {
      showToast('Preencha Razão Social, Município e UF.', 'error');
      return;
    }

    setSaving(true);
    try {
      await saveMeiProfile({
        cnpj: digits,
        razaoSocial,
        nomeFantasia: nomeFantasia || razaoSocial,
        inscricaoMunicipal,
        cnaePrincipal,
        atividadeDescricao,
        municipio,
        uf: uf.toUpperCase(),
        codigoMunicipioIbge: cleanDigits(codigoMunicipioIbge || '3550308').padStart(7, '0'),
        cep: cleanDigits(cep),
        logradouro,
        numero,
        bairro,
        email,
        telefone,
        enquadramento,
        mesAberturaAno,
        proximoNumeroNfse,
        fiscalAmbiente,
        fiscalProvedor,
        certificadoA1Configurado: certConfigurado,
        certificadoA1Titular: certTitular,
        certificadoA1Validade: certValidade,
        lgpdConsentimentoEm: initialProfile?.lgpdConsentimentoEm || new Date().toISOString(),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAll = async () => {
    setDeletingData(true);
    try {
      await deleteAllUserData();
      setConfirmDelete(false);
    } finally {
      setDeletingData(false);
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-8">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#0b1c30]">
          Meu MEI, Integração Fiscal & LGPD
        </h1>
        <p className="text-sm text-[#545f73] mt-1">
          Onboarding guiado do CNPJ, ambiente de homologação/produção, certificado A1 e privacidade
        </p>
      </div>

      {/* Onboarding Guiado em 3 Marcos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            done: step1Done,
            title: '1. CNPJ & Receita Federal',
            desc: step1Done ? formatCNPJ(cnpj) : 'Consulte seu CNPJ para autopreencher',
          },
          {
            done: step2Done,
            title: '2. CNAE & Município IBGE',
            desc: step2Done ? `${cnaePrincipal} · ${municipio}/${uf}` : 'Defina CNAE e endereço',
          },
          {
            done: step3Done,
            title: '3. Provedor & LGPD',
            desc: `${fiscalAmbiente === 'producao' ? 'Produção' : 'Homologação'} · ${fiscalProvedor}`,
          },
        ].map((step) => (
          <div
            key={step.title}
            className={`rounded-2xl p-4 border flex items-start gap-3 ${
              step.done
                ? 'bg-[#ECFDF5]/60 border-[#006948]/30'
                : 'bg-white border-slate-200/80'
            }`}
          >
            <CheckCircle2
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                step.done ? 'text-[#006948]' : 'text-slate-300'
              }`}
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0b1c30]">{step.title}</p>
              <p className="text-[11px] text-[#545f73] truncate mt-0.5">{step.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Card Conta Segura (E-mail/Senha & Google) */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              user && user.emailVerified
                ? 'bg-[#ECFDF5] text-[#006948]'
                : 'bg-[#eff4ff] text-[#0b1c30]'
            }`}
          >
            <Cloud className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#0b1c30]">
              {user ? `Conectado como ${user.displayName || user.email}` : 'Conta Segura & Nuvem'}
            </p>
            <p className="text-xs text-[#545f73] mt-0.5">
              {user
                ? user.emailVerified
                  ? `${user.email} · E-mail verificado e sincronização ativa`
                  : `${user.email} · Aguardando confirmação do link no e-mail`
                : 'Entre com e-mail e senha ou conta Google para manter suas notas em nuvem'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user && hasLocalPendingSync && (
            <button
              type="button"
              disabled={syncingCloud}
              onClick={syncLocalToCloud}
              className="h-11 px-4 rounded-xl bg-[#ECFDF5] text-[#006948] text-xs font-semibold cursor-pointer"
            >
              {syncingCloud ? 'Importando...' : 'Importar dados locais'}
            </button>
          )}
          {user ? (
            <button
              type="button"
              onClick={signOut}
              className="h-11 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b1c30] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sair
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="h-11 px-5 rounded-xl bg-[#006948] hover:bg-[#005137] text-white text-xs font-semibold cursor-pointer"
            >
              Entrar / Criar Conta
            </button>
          )}
        </div>
      </div>

      {/* Formulário Dados do MEI + Integração Fiscal */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0b1c30]">Dados Cadastrais do Prestador MEI</h2>
          <span className="text-xs text-[#545f73] inline-flex items-center gap-1">
            <ShieldCheck className="w-4 h-4 text-[#006948]" />
            Autopreenchimento Receita Federal
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-8">
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
              CNPJ do MEI *
            </label>
            <input
              type="text"
              required
              value={cnpj}
              onChange={(e) => setCnpj(formatCNPJ(e.target.value))}
              placeholder="00.000.000/0001-00"
              className="w-full h-[52px] px-4 rounded-xl border-[1.5px] border-slate-200 text-sm font-mono text-[#0b1c30] focus:outline-none focus:border-[#006948]"
            />
          </div>
          <div className="md:col-span-4 flex items-end">
            <button
              type="button"
              onClick={handleLookupMeiCnpj}
              disabled={lookingUp}
              className="w-full h-[52px] px-4 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0b1c30] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {lookingUp ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Building2 className="w-4 h-4 text-[#006948]" />
              )}
              {lookingUp ? 'Consultando...' : 'Preencher pelo CNPJ'}
            </button>
          </div>
        </div>

        {simeiStatus && (
          <div className="rounded-xl bg-[#ECFDF5] text-[#006948] px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
            {simeiStatus.includes('Atenção') ? (
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{simeiStatus}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
              Razão Social *
            </label>
            <input
              type="text"
              required
              value={razaoSocial}
              onChange={(e) => setRazaoSocial(e.target.value)}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
              Nome Fantasia
            </label>
            <input
              type="text"
              value={nomeFantasia}
              onChange={(e) => setNomeFantasia(e.target.value)}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
              Inscrição Municipal
            </label>
            <input
              type="text"
              value={inscricaoMunicipal}
              onChange={(e) => setInscricaoMunicipal(e.target.value)}
              placeholder="Opcional / CCM"
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm text-[#0b1c30]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
              CNAE Principal
            </label>
            <input
              type="text"
              value={cnaePrincipal}
              onChange={(e) => setCnaePrincipal(e.target.value)}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm font-mono text-[#0b1c30]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
              E-mail de Contato
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm text-[#0b1c30]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
              Próximo Nº de Nota
            </label>
            <input
              type="number"
              min={1}
              value={proximoNumeroNfse}
              onChange={(e) => setProximoNumeroNfse(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm font-mono text-[#0b1c30]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">CEP</label>
            <input
              type="text"
              value={cep}
              onChange={(e) => setCep(formatCEP(e.target.value))}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm font-mono text-[#0b1c30]"
            />
          </div>
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
              Município *
            </label>
            <input
              type="text"
              required
              value={municipio}
              onChange={(e) => setMunicipio(e.target.value)}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm text-[#0b1c30]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">UF *</label>
            <input
              type="text"
              required
              maxLength={2}
              value={uf}
              onChange={(e) => setUf(e.target.value.toUpperCase())}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm uppercase text-[#0b1c30]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
              Cód. IBGE
            </label>
            <input
              type="text"
              maxLength={7}
              value={codigoMunicipioIbge}
              onChange={(e) => setCodigoMunicipioIbge(cleanDigits(e.target.value))}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm font-mono text-[#0b1c30]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
              Enquadramento Tributário (para cálculo do DAS)
            </label>
            <select
              value={enquadramento}
              onChange={(e) => setEnquadramento(e.target.value as MeiEnquadramento)}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm text-[#0b1c30] bg-white"
            >
              <option value="servicos">Prestação de Serviços (INSS 5% + ISS)</option>
              <option value="comercio">Comércio / Indústria (INSS 5% + ICMS)</option>
              <option value="ambos">Comércio e Serviços (INSS 5% + ICMS + ISS)</option>
              <option value="caminhoneiro">
                MEI Caminhoneiro (INSS 12% + ICMS/ISS · Teto R$ 251.600)
              </option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
              Mês de início no ano (teto proporcional)
            </label>
            <select
              value={mesAberturaAno}
              onChange={(e) => setMesAberturaAno(parseInt(e.target.value, 10) || 1)}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm text-[#0b1c30] bg-white"
            >
              {MONTH_NAMES_PT.map((m, i) => (
                <option key={m} value={i + 1}>
                  {i === 0
                    ? `${m} (Ano completo — ${formatCurrencyBRL(calculateProportionalLimit(1, enquadramento))})`
                    : `Aberto em ${m} (${formatCurrencyBRL(calculateProportionalLimit(i + 1, enquadramento))})`}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Camada Fiscal Desacoplada: Ambiente & Adapter */}
        <div className="pt-4 border-t border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Server className="w-5 h-5 text-[#006948]" />
              <h3 className="text-base font-bold text-[#0b1c30]">
                Integração Fiscal & Ambiente (Padrão Adapter)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowComparison((v) => !v)}
              className="text-xs font-semibold text-[#006948] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              {showComparison ? (
                <>
                  Ocultar comparativo de provedores
                  <ChevronUp className="w-4 h-4" />
                </>
              ) : (
                <>
                  Comparar API Direta vs Focus NFe / eNotas / PlugNotas
                  <ChevronDown className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#545f73] mb-1.5">
                Ambiente de Emissão
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFiscalAmbiente('homologacao')}
                  className={`h-11 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    fiscalAmbiente === 'homologacao'
                      ? 'bg-[#FEF3C7] border-amber-400 text-[#78350F]'
                      : 'bg-white border-slate-200 text-[#545f73]'
                  }`}
                >
                  Homologação (Testes)
                </button>
                <button
                  type="button"
                  onClick={() => setFiscalAmbiente('producao')}
                  className={`h-11 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    fiscalAmbiente === 'producao'
                      ? 'bg-[#ECFDF5] border-[#006948] text-[#03543F]'
                      : 'bg-white border-slate-200 text-[#545f73]'
                  }`}
                >
                  Produção (Validade Fiscal)
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="provider-adapter-select"
                className="block text-xs font-semibold text-[#545f73] mb-1.5"
              >
                Provedor Fiscal (Adapter ativo)
              </label>
              <select
                id="provider-adapter-select"
                value={fiscalProvedor}
                onChange={(e) => setFiscalProvedor(e.target.value as FiscalProviderId)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-[#0b1c30]"
              >
                <option value="sandbox_homologacao">
                  Sandbox Homologação Integrado (Gratuito · Padrão MVP)
                </option>
                <option value="emissor_nacional_direto">
                  API Emissor Nacional Direta (ADN/SEFIN Gov.br · Taxa Zero)
                </option>
                <option value="focus_nfe">Focus NFe Gateway (NFS-e + NF-e/NFC-e)</option>
                <option value="enotas">eNotas Gateway (Recorrência SaaS)</option>
                <option value="plugnotas">PlugNotas TecnoSpeed (Multi-documentos)</option>
              </select>
            </div>
          </div>

          {showComparison && (
            <div className="rounded-2xl bg-[#f8f9ff] border border-slate-200 p-4 space-y-3">
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#0b1c30]">
                  Recomendação de Arquitetura para o MVP:
                </p>
                <p className="text-xs text-[#545f73] leading-relaxed">
                  Para validar o modelo gratuito/freemium com menor custo operacional, o MVP opera com
                  camada desacoplada (<strong>FiscalProviderAdapter</strong>): inicia em Sandbox de
                  Homologação + integração direta gratuita no Emissor Nacional para NFS-e de serviços
                  (zero taxa por nota), permitindo plugar Focus NFe ou PlugNotas sem alterar a UI
                  quando o usuário precisar emitir NF-e/NFC-e em escala.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {FISCAL_PROVIDER_COMPARISON.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white rounded-xl p-3.5 border border-slate-200 space-y-2 text-xs"
                  >
                    <p className="font-bold text-[#0b1c30]">{p.nome}</p>
                    <p className="text-[11px] text-[#545f73]">
                      <strong>Custo:</strong> {p.custo} · <strong>Cobertura:</strong> {p.cobertura}
                    </p>
                    <p className="text-[11px] text-[#03543F]">
                      <strong>Prós:</strong> {p.pros.join(' | ')}
                    </p>
                    <p className="text-[11px] text-[#93000a]">
                      <strong>Contras:</strong> {p.contras.join(' | ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#f8f9ff] border border-slate-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#545f73]">
          <span>
            DAS-MEI estimado em 2026:{' '}
            <strong className="text-[#0b1c30] tabular-nums">
              {formatCurrencyBRL(calculateDasValue(enquadramento).total)}/mês
            </strong>
          </span>
          <span>
            Teto aplicável no ano:{' '}
            <strong className="text-[#006948] tabular-nums">
              {formatCurrencyBRL(calculateProportionalLimit(mesAberturaAno, enquadramento))}
            </strong>
          </span>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="h-[52px] px-7 rounded-2xl bg-[#006948] hover:bg-[#005137] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Salvando...' : 'Salvar Dados do Meu MEI'}
          </button>
        </div>
      </form>

      {/* Certificado Digital A1 Criptografado (AES-256-GCM) */}
      <form
        onSubmit={handleUploadCertificate}
        className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#006948]" />
            <h2 className="text-base font-bold text-[#0b1c30]">
              Certificado Digital A1 (.pfx / .p12)
            </h2>
          </div>
          {certConfigurado && (
            <span className="text-xs font-semibold text-[#006948] bg-[#ECFDF5] px-3 py-1 rounded-md">
              Configurado ({certTitular || 'e-CNPJ A1'} · vence {certValidade || 'em 1 ano'})
            </span>
          )}
        </div>

        <p className="text-xs text-[#545f73] leading-relaxed">
          Opcional em Homologação; exigido para transmissão automática mTLS na API Nacional ou SEFAZ
          em Produção. O arquivo e a senha são cifrados em servidor com <strong>AES-256-GCM</strong>{' '}
          e nunca são gravados em texto puro.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-[#545f73] mb-1">
              Arquivo Certificado (.pfx / .p12)
            </label>
            <input
              type="file"
              accept=".pfx,.p12"
              onChange={(e) => setCertFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-[#545f73] file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:bg-[#eff4ff] file:text-[#0b1c30] file:font-semibold cursor-pointer"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[#545f73] mb-1">
              Senha do Certificado A1
            </label>
            <input
              type="password"
              value={certPassword}
              onChange={(e) => setCertPassword(e.target.value)}
              placeholder="Nunca armazenada em texto puro"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs text-[#0b1c30]"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={uploadingCert}
              className="w-full h-11 px-4 rounded-xl bg-[#0b1c30] hover:bg-[#1a2f4d] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              {uploadingCert ? 'Cifrando...' : 'Proteger A1'}
            </button>
          </div>
        </div>
      </form>

      {/* LGPD, Exportação de Dados, Arquivo XML 5 Anos & Logs de Auditoria */}
      <section className="bg-white rounded-2xl p-5 md:p-6 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0b1c30]">
              LGPD, Guarda Fiscal de 5 Anos & Auditoria
            </h2>
            <p className="text-xs text-[#545f73] mt-0.5">
              Portabilidade JSON, pacote de XMLs com hash SHA-256 e registro imutável de ações
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPrivacyModalOpen(true)}
            className="text-xs font-semibold text-[#006948] hover:underline cursor-pointer"
          >
            Ler Política de Privacidade completa
          </button>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={exportAllUserDataJson}
            className="h-11 px-4 rounded-xl bg-[#ECFDF5] hover:bg-[#DEF7EC] text-[#006948] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar Meus Dados (JSON)
          </button>
          <button
            type="button"
            onClick={downloadAllXmlArchive}
            className="h-11 px-4 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0b1c30] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Archive className="w-4 h-4 text-[#006948]" />
            Baixar Pacote XMLs (5 anos)
          </button>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="h-11 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-[#93000a] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Excluir Dados (LGPD)
            </button>
          ) : (
            <div className="w-full rounded-xl border border-rose-200 bg-rose-50 p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#93000a] inline-flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Confirmar exclusão cadastral? (XMLs autorizados permanecem protegidos por 5 anos)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-9 px-3 rounded-lg bg-white text-[#545f73] text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deletingData}
                  onClick={handleDeleteAll}
                  className="h-9 px-3 rounded-lg bg-[#ba1a1a] text-white text-xs font-semibold cursor-pointer"
                >
                  {deletingData ? 'Excluindo...' : 'Confirmar exclusão'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Trilha de Auditoria */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0b1c30]">
            <History className="w-4 h-4 text-[#006948]" />
            Logs de Auditoria Recentes ({auditLogs.length})
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#545f73]">
              Os eventos fiscais (emissões, rejeições, cancelamentos e exportações LGPD) serão
              registrados aqui.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 border border-slate-200/70 rounded-xl">
              {auditLogs.slice(0, 15).map((log) => (
                <div
                  key={log.id}
                  className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-[#0b1c30]">{log.acao}</span>
                    <span className="text-[#545f73]"> · {log.detalhes}</span>
                  </div>
                  <span className="text-[11px] text-[#545f73] tabular-nums shrink-0">
                    {log.ambiente} · {new Date(log.criadoEm).toLocaleString('pt-BR')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
