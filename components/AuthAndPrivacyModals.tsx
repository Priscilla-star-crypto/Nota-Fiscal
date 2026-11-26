'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  ShieldCheck,
  Loader2,
  Download,
  Trash2,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useMeiStore } from '@/lib/store';

type AuthTab = 'login' | 'signup' | 'reset';

export function AuthModal() {
  const {
    authModalOpen,
    setAuthModalOpen,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    setPrivacyModalOpen,
  } = useMeiStore();

  const [tab, setTab] = useState<AuthTab>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedLgpd, setAcceptedLgpd] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAuthModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, setAuthModalOpen]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (tab === 'login') {
        await signInWithEmail(email, password);
      } else if (tab === 'signup') {
        if (!acceptedLgpd) return;
        await signUpWithEmail(email, password, name);
      } else {
        const ok = await sendPasswordReset(email);
        if (ok) setTab('login');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 bg-[#0b1c30]/60 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-6 overflow-y-auto"
    >
      <div className="bg-white w-full max-w-md rounded-t-3xl md:rounded-2xl p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-bold text-[#0b1c30]">
              {tab === 'login'
                ? 'Entrar na sua conta NotaMEI'
                : tab === 'signup'
                ? 'Criar conta segura'
                : 'Recuperar acesso'}
            </h2>
            <p className="text-xs text-[#545f73] mt-0.5">
              Sincronize suas notas, clientes e XMLs com criptografia em nuvem
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            aria-label="Fechar janela de autenticação"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#545f73] hover:bg-slate-100 hover:text-[#0b1c30] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Seletor de abas */}
        <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-100 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`min-h-[38px] rounded-lg cursor-pointer transition-colors ${
              tab === 'login' ? 'bg-white text-[#0b1c30] shadow-sm' : 'text-[#545f73]'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => setTab('signup')}
            className={`min-h-[38px] rounded-lg cursor-pointer transition-colors ${
              tab === 'signup' ? 'bg-white text-[#0b1c30] shadow-sm' : 'text-[#545f73]'
            }`}
          >
            Criar conta
          </button>
          <button
            type="button"
            onClick={() => setTab('reset')}
            className={`min-h-[38px] rounded-lg cursor-pointer transition-colors ${
              tab === 'reset' ? 'bg-white text-[#0b1c30] shadow-sm' : 'text-[#545f73]'
            }`}
          >
            Senha
          </button>
        </div>

        {/* Botão Google */}
        {tab !== 'reset' && (
          <>
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0b1c30] text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#006948]" />
              Continuar com Google
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200" />
              <span className="px-3 text-[11px] font-semibold text-[#545f73]">
                ou use seu e-mail
              </span>
              <div className="flex-grow border-t border-slate-200" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {tab === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-[#545f73] mb-1">
                Seu nome completo
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#545f73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-300 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-[#545f73] mb-1">
              E-mail profissional ou pessoal *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#545f73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@seudominio.com.br"
                className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-300 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
              />
            </div>
          </div>

          {tab !== 'reset' && (
            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-[#545f73] mb-1"
              >
                Senha {tab === 'signup' ? '(mínimo 6 caracteres)' : ''} *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#545f73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-300 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                />
              </div>
            </div>
          )}

          {tab === 'signup' && (
            <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={acceptedLgpd}
                onChange={(e) => setAcceptedLgpd(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded accent-[#006948] cursor-pointer"
              />
              <span className="text-xs text-[#545f73] leading-relaxed">
                Li e concordo com a{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalOpen(false);
                    setPrivacyModalOpen(true);
                  }}
                  className="font-semibold text-[#006948] underline cursor-pointer"
                >
                  Política de Privacidade (LGPD)
                </button>{' '}
                e com a guarda segura dos XMLs fiscais por 5 anos.
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={submitting || (tab === 'signup' && !acceptedLgpd)}
            className="w-full min-h-[48px] rounded-xl bg-[#006948] hover:bg-[#005137] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : tab === 'reset' ? (
              <KeyRound className="w-4 h-4" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            {submitting
              ? 'Processando...'
              : tab === 'login'
              ? 'Entrar com E-mail'
              : tab === 'signup'
              ? 'Criar Conta e Enviar Verificação'
              : 'Enviar Link de Redefinição'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function PrivacyPolicyModal() {
  const {
    privacyModalOpen,
    setPrivacyModalOpen,
    exportAllUserDataJson,
    downloadAllXmlArchive,
    deleteAllUserData,
  } = useMeiStore();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!privacyModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPrivacyModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [privacyModalOpen, setPrivacyModalOpen]);

  if (!privacyModalOpen) return null;

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteAllUserData();
      setConfirmDelete(false);
      setPrivacyModalOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lgpd-modal-title"
      className="fixed inset-0 z-50 bg-[#0b1c30]/60 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-6 overflow-y-auto"
    >
      <div className="bg-white w-full max-w-2xl rounded-t-3xl md:rounded-2xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#f8f9ff]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#006948]" />
            <h2 id="lgpd-modal-title" className="text-base font-bold text-[#0b1c30]">
              Política de Privacidade, Segurança & LGPD (Lei nº 13.709/2018)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setPrivacyModalOpen(false)}
            aria-label="Fechar política de privacidade"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#545f73] hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs text-[#545f73] leading-relaxed">
          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#0b1c30]">1. Finalidade e Base Legal (Art. 7º)</h3>
            <p>
              Os dados do seu MEI (CNPJ, endereço, CNAE) e de seus clientes (CPF/CNPJ, e-mail) são
              tratados exclusivamente para: (a) <strong>execução do serviço</strong> de emissão e gestão
              de notas fiscais e guias DAS (Art. 7º, V); e (b) <strong>cumprimento de obrigação legal e
              regulatória</strong> perante a Receita Federal, Secretarias de Fazenda e Prefeituras
              (Art. 7º, II).
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#0b1c30]">
              2. Guarda Obrigatória de XMLs (Mínimo de 5 Anos)
            </h3>
            <p>
              Conforme o Código Tributário Nacional (art. 173 e 195) e a Lei Complementar nº 123/2006
              (art. 26), os XMLs de NFS-e, NF-e e NFC-e emitidas ou canceladas devem ser mantidos à
              disposição do Fisco por pelo menos <strong>5 anos</strong> após o exercício de emissão.
              Cada documento emitido no NotaMEI recebe carimbo de retenção e hash SHA-256 de
              integridade.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#0b1c30]">
              3. Segurança da Informação & Certificado A1
            </h3>
            <p>
              Todo tráfego é protegido por TLS em trânsito e criptografia em repouso no banco de dados.
              Cada conta possui segregação estrita por usuário autenticado e trilha de auditoria.
              Arquivos de Certificado Digital A1 (.pfx/.p12) e sua senha nunca são armazenados em
              texto puro: passam por envelope criptográfico AES-256-GCM exclusivamente no servidor.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#0b1c30]">4. Direitos do Titular (Art. 18 LGPD)</h3>
            <p>
              Você pode consultar, corrigir, exportar em formato portátil (JSON) ou solicitar a
              eliminação de seus dados cadastrais a qualquer momento abaixo (respeitada a guarda legal
              obrigatória de 5 anos para notas fiscais já autorizadas).
            </p>
          </section>

          <div className="pt-2 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={exportAllUserDataJson}
              className="min-h-[44px] px-4 rounded-xl bg-[#ECFDF5] hover:bg-[#DEF7EC] text-[#006948] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Exportar Meus Dados (JSON)
            </button>
            <button
              type="button"
              onClick={downloadAllXmlArchive}
              className="min-h-[44px] px-4 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0b1c30] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Baixar Pacote XMLs (5 anos)
            </button>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[44px] px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-[#93000a] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Excluir Meus Dados
              </button>
            ) : (
              <div className="w-full rounded-xl border border-rose-200 bg-rose-50 p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#93000a] inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Confirmar exclusão dos dados cadastrais e rascunhos?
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
                    disabled={deleting}
                    onClick={handleDelete}
                    className="h-9 px-3 rounded-lg bg-[#ba1a1a] text-white text-xs font-semibold cursor-pointer"
                  >
                    {deleting ? 'Excluindo...' : 'Sim, excluir'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
