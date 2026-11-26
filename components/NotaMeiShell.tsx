'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  FilePlus2,
  Users,
  CalendarCheck,
  CheckCircle2,
  AlertCircle,
  Info,
  ShieldCheck,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { ClientRecord, InvoiceRecord } from '@/lib/fiscal';
import { MeiStoreProvider, useMeiStore } from '@/lib/store';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { DashboardView } from '@/components/DashboardView';
import { EmitirView } from '@/components/EmitirView';
import { ClientsView } from '@/components/ClientsView';
import { DasView } from '@/components/DasView';
import { MeiProfileView } from '@/components/MeiProfileView';
import { DanfseModal } from '@/components/DanfseModal';
import { AuthModal, PrivacyPolicyModal } from '@/components/AuthAndPrivacyModals';

type AppTab = 'overview' | 'invoices' | 'emitir' | 'clients' | 'das' | 'profile';

function NotaMeiWorkspace() {
  const {
    user,
    profile,
    toastMessage,
    setPrivacyModalOpen,
    setAuthModalOpen,
    resendVerificationEmail,
    refreshAuthUser,
  } = useMeiStore();

  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [preselectedClient, setPreselectedClient] = useState<ClientRecord | null>(null);
  const [editingDraft, setEditingDraft] = useState<InvoiceRecord | null>(null);
  const [selectedDanfse, setSelectedDanfse] = useState<InvoiceRecord | null>(null);

  const handleEmitForClient = (client: ClientRecord) => {
    setEditingDraft(null);
    setPreselectedClient(client);
    setActiveTab('emitir');
  };

  const handleEditDraft = (draft: InvoiceRecord) => {
    setPreselectedClient(null);
    setEditingDraft(draft);
    setActiveTab('emitir');
  };

  const handleInvoiceIssued = (invoice: InvoiceRecord) => {
    setActiveTab('overview');
    if (invoice.status === 'authorized' || invoice.status === 'cancelled') {
      setSelectedDanfse(invoice);
    }
  };

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'overview', label: 'Visão Geral' },
    { id: 'invoices', label: 'Notas Fiscais' },
    { id: 'clients', label: 'Cadastros' },
    { id: 'das', label: 'Guias DAS' },
    { id: 'profile', label: 'Meu MEI' },
  ];

  const ambienteLabel =
    profile?.fiscalAmbiente === 'producao' ? 'Produção' : 'Homologação (Testes)';

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f9ff]">
      {/* Top Bar Contract: exatamente 3 zonas separadas por gap-8 */}
      <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zona 1: Wordmark em linha única */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="text-xl font-bold tracking-tight text-[#0b1c30] whitespace-nowrap shrink-0 cursor-pointer"
          >
            NotaMEI
          </button>

          {/* Zona 2: 5 links concisos de navegação */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 cursor-pointer ${
                    active
                      ? 'text-[#0b1c30] font-semibold border-[#006948]'
                      : 'text-[#545f73] border-transparent hover:text-[#0b1c30]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zona 3: 1 ação primária */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setPreselectedClient(null);
                setEditingDraft(null);
                setActiveTab('emitir');
              }}
              className="h-10 px-4 sm:px-5 rounded-xl bg-[#006948] hover:bg-[#005137] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Emitir Nota
            </button>
          </div>
        </div>
      </header>

      {/* Aviso discreto para contas com e-mail pendente de verificação */}
      {user && !user.emailVerified && (
        <div className="no-print bg-[#FEF3C7] border-b border-amber-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#78350F]">
            <div className="flex items-center gap-2">
              <MailCheck className="w-4 h-4 shrink-0 text-[#B45309]" />
              <span>
                Confirme seu e-mail (<strong>{user.email}</strong>) pelo link enviado para liberar a
                sincronização na nuvem.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resendVerificationEmail}
                className="h-8 px-3 rounded-lg bg-white hover:bg-amber-50 border border-amber-300 font-semibold text-[#78350F] cursor-pointer"
              >
                Reenviar link
              </button>
              <button
                type="button"
                onClick={refreshAuthUser}
                className="h-8 px-3 rounded-lg bg-[#92400E] hover:bg-[#78350F] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Já confirmei
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Conteúdo Principal */}
      <main className="no-print flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 md:pt-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'overview' && (
              <DashboardView
                initialSection="overview"
                onNavigate={setActiveTab}
                onEmitForClient={handleEmitForClient}
                onEditDraft={handleEditDraft}
                onOpenDanfse={setSelectedDanfse}
              />
            )}
            {activeTab === 'invoices' && (
              <DashboardView
                initialSection="invoices"
                onNavigate={setActiveTab}
                onEmitForClient={handleEmitForClient}
                onEditDraft={handleEditDraft}
                onOpenDanfse={setSelectedDanfse}
              />
            )}
            {activeTab === 'emitir' && (
              <EmitirView
                key={`${preselectedClient?.id || 'new'}_${editingDraft?.id || 'new'}`}
                preselectedClient={preselectedClient}
                editingDraft={editingDraft}
                onIssued={handleInvoiceIssued}
                onClearPreset={() => {
                  setPreselectedClient(null);
                  setEditingDraft(null);
                }}
              />
            )}
            {activeTab === 'clients' && (
              <ClientsView
                onEmitForClient={handleEmitForClient}
                onUseFavoriteInEmitir={() => {
                  setPreselectedClient(null);
                  setEditingDraft(null);
                  setActiveTab('emitir');
                }}
              />
            )}
            {activeTab === 'das' && <DasView />}
            {activeTab === 'profile' && <MeiProfileView />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Rodapé discreto com LGPD, Ambiente & Conta */}
      <footer className="no-print border-t border-slate-200/80 bg-white/70 mt-8 pb-20 md:pb-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#545f73]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#0b1c30]">NotaMEI</span>
            <span>·</span>
            <span>Ambiente: {ambienteLabel}</span>
            <span>·</span>
            <span>Guarda XML mínima de 5 anos</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setPrivacyModalOpen(true)}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0b1c30] hover:text-[#006948] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#006948]" />
              Política de Privacidade (LGPD)
            </button>
            {!user && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="font-semibold text-[#006948] hover:underline cursor-pointer"
              >
                Entrar / Criar conta
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Bottom Tab Bar Mobile (Thumb Zone <= 15% viewport height) */}
      <nav
        aria-label="Menu rápido mobile"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 h-16 px-2 grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`flex flex-col items-center justify-center min-h-[48px] cursor-pointer ${
            activeTab === 'overview' || activeTab === 'invoices'
              ? 'text-[#006948]'
              : 'text-[#545f73]'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[11px] font-semibold mt-0.5">Início</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPreselectedClient(null);
            setEditingDraft(null);
            setActiveTab('emitir');
          }}
          className={`flex flex-col items-center justify-center min-h-[48px] cursor-pointer ${
            activeTab === 'emitir' ? 'text-[#006948]' : 'text-[#545f73]'
          }`}
        >
          <FilePlus2 className="w-5 h-5" />
          <span className="text-[11px] font-semibold mt-0.5">Emitir</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('clients')}
          className={`flex flex-col items-center justify-center min-h-[48px] cursor-pointer ${
            activeTab === 'clients' ? 'text-[#006948]' : 'text-[#545f73]'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[11px] font-semibold mt-0.5">Cadastros</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'das' ? 'profile' : 'das')}
          className={`flex flex-col items-center justify-center min-h-[48px] cursor-pointer ${
            activeTab === 'das' || activeTab === 'profile'
              ? 'text-[#006948]'
              : 'text-[#545f73]'
          }`}
        >
          <CalendarCheck className="w-5 h-5" />
          <span className="text-[11px] font-semibold mt-0.5">DAS · MEI</span>
        </button>
      </nav>

      {/* Modais globais */}
      <DanfseModal
        invoice={selectedDanfse}
        profile={profile}
        onClose={() => setSelectedDanfse(null)}
      />
      <AuthModal />
      <PrivacyPolicyModal />

      {/* Toast de feedback */}
      {toastMessage && (
        <div
          role="status"
          className={`no-print fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:max-w-sm z-50 rounded-2xl px-4 py-3.5 shadow-[0_20px_40px_-6px_rgba(11,28,48,0.22)] flex items-center gap-3 text-xs font-semibold ${
            toastMessage.type === 'error'
              ? 'bg-[#93000a] text-white'
              : toastMessage.type === 'info'
              ? 'bg-[#0b1c30] text-white'
              : 'bg-[#006948] text-white'
          }`}
        >
          {toastMessage.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : toastMessage.type === 'info' ? (
            <Info className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}
    </div>
  );
}

export function NotaMeiShell() {
  return (
    <ErrorBoundary>
      <MeiStoreProvider>
        <NotaMeiWorkspace />
      </MeiStoreProvider>
    </ErrorBoundary>
  );
}
