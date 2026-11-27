'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth, googleProvider } from '@/lib/firebase';
import {
  AuditLogRecord,
  CatalogItemRecord,
  ClientRecord,
  DasGuideRecord,
  FiscalDocumentModel,
  FiscalEnvironment,
  FiscalProviderId,
  InvoiceRecord,
  MeiProfile,
  calculateDasValue,
  cleanDigits,
  computeSha256Hex,
  computeXmlRetentionDate,
  generateChaveAcesso,
  generateDpsXml,
} from '@/lib/fiscal';
import { EmitFiscalResult } from '@/lib/fiscal-adapter/types';

const LOCAL_STORAGE_KEY = 'notamei_workspace_v2';

interface WorkspaceState {
  profile: MeiProfile | null;
  clients: ClientRecord[];
  catalog: CatalogItemRecord[];
  invoices: InvoiceRecord[];
  dasGuides: DasGuideRecord[];
  auditLogs: AuditLogRecord[];
}

export interface EmitInvoiceInput {
  draftId?: string;
  tomadorId: string;
  tomadorTipoDoc: 'CNPJ' | 'CPF';
  tomadorDocumento: string;
  tomadorNome: string;
  tomadorEmail: string;
  tomadorEndereco: string;
  tomadorMunicipio: string;
  tomadorUf: string;
  competencia: string;
  tipoDocumentoFiscal?: FiscalDocumentModel;
  codigoLc116: string;
  codigoNbs: string;
  atividadeTitulo: string;
  discriminacao: string;
  valorServicos: number;
  descontoIncondicionado: number;
  aliquotaIss: number;
  issRetido: boolean;
  inssRetido: boolean;
  ibsCbsModo?: 'dispensado_mei' | 'transicao_2026' | 'destaque_manual';
  finNFSe?: '0' | '1' | '2';
  cIndOp?: string;
  cstIbsCbs?: string;
  cClassTrib?: string;
  aliquotaIbs?: number;
  aliquotaCbs?: number;
  simulateErrorCode?: string;
  asDraft?: boolean;
}

interface MeiStoreContextValue {
  user: User | null;
  authLoading: boolean;
  dataLoading: boolean;
  syncingCloud: boolean;
  hasLocalPendingSync: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  privacyModalOpen: boolean;
  setPrivacyModalOpen: (open: boolean) => void;
  profile: MeiProfile | null;
  clients: ClientRecord[];
  catalog: CatalogItemRecord[];
  invoices: InvoiceRecord[];
  dasGuides: DasGuideRecord[];
  auditLogs: AuditLogRecord[];
  toastMessage: { text: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (email: string, password: string, name: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  signOut: () => Promise<void>;
  syncLocalToCloud: () => Promise<void>;
  saveMeiProfile: (data: Omit<MeiProfile, 'ownerId'>) => Promise<void>;
  upsertClient: (data: Omit<ClientRecord, 'ownerId' | 'id'> & { id?: string }) => Promise<ClientRecord>;
  deleteClient: (clientId: string) => Promise<void>;
  upsertCatalogItem: (
    data: Omit<CatalogItemRecord, 'ownerId' | 'id'> & { id?: string }
  ) => Promise<CatalogItemRecord>;
  deleteCatalogItem: (itemId: string) => Promise<void>;
  emitOrSaveInvoice: (input: EmitInvoiceInput) => Promise<InvoiceRecord>;
  cancelInvoice: (invoiceId: string, motivo: string) => Promise<void>;
  deleteDraftInvoice: (invoiceId: string) => Promise<void>;
  toggleDasStatus: (ano: number, mes: number) => Promise<void>;
  recordAuditLog: (acao: string, recurso: string, detalhes: string) => Promise<void>;
  exportAllUserDataJson: () => Promise<void>;
  downloadAllXmlArchive: () => Promise<void>;
  deleteAllUserData: () => Promise<void>;
  loadSampleWorkspace: () => Promise<void>;
}

const MeiStoreContext = createContext<MeiStoreContextValue | null>(null);

const EMPTY_WORKSPACE: WorkspaceState = {
  profile: null,
  clients: [],
  catalog: [],
  invoices: [],
  dasGuides: [],
  auditLogs: [],
};

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function mapFirebaseAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Login por e-mail/senha ainda não ativado no projeto. Use o login com Google.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'Este e-mail já está cadastrado. Tente entrar ou recuperar sua senha.';
  }
  if (
    msg.includes('auth/invalid-credential') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/user-not-found')
  ) {
    return 'E-mail ou senha incorretos.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Escolha uma senha mais forte (mínimo de 6 caracteres).';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Muitas tentativas em sequência. Aguarde alguns minutos.';
  }
  return 'Não foi possível concluir a autenticação. Tente novamente.';
}

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Usuário não autenticado.');
  }
  const token = await currentUser.getIdToken();
  const headers = new Headers(init?.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || 'Falha na comunicação com o servidor.');
  }
  return data;
}

export function MeiStoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authRevision, setAuthRevision] = useState(0);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(true);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  const [cloudState, setCloudState] = useState<WorkspaceState>(EMPTY_WORKSPACE);
  const [localSnapshot, setLocalSnapshot] = useState<WorkspaceState>(EMPTY_WORKSPACE);
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const persistLocal = useCallback((next: WorkspaceState) => {
    setLocalSnapshot(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw =
          window.localStorage.getItem(LOCAL_STORAGE_KEY) ||
          window.localStorage.getItem('notamei_workspace_v1');
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
          setLocalSnapshot({
            profile: parsed.profile || null,
            clients: Array.isArray(parsed.clients) ? parsed.clients : [],
            catalog: Array.isArray(parsed.catalog) ? parsed.catalog : [],
            invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
            dasGuides: Array.isArray(parsed.dasGuides) ? parsed.dasGuides : [],
            auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
          });
        }
      } catch {
        // ignore parse errors
      }
      setDataLoading(false);
    }, 0);

    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
      if (firebaseUser?.emailVerified) {
        setDataLoading(true);
      } else {
        setCloudState(EMPTY_WORKSPACE);
      }
    });

    return () => {
      window.clearTimeout(timer);
      unsub();
    };
  }, []);

  const isEmailVerified = Boolean(user?.emailVerified);
  const userUid = user?.uid || '';

  const refreshCloudWorkspace = useCallback(async () => {
    if (!auth.currentUser || !auth.currentUser.emailVerified) return;
    try {
      const bundle = await apiRequest<WorkspaceState>('/api/db/workspace', { method: 'GET' });
      setCloudState({
        profile: bundle.profile || null,
        clients: Array.isArray(bundle.clients) ? bundle.clients : [],
        catalog: Array.isArray(bundle.catalog) ? bundle.catalog : [],
        invoices: Array.isArray(bundle.invoices) ? bundle.invoices : [],
        dasGuides: Array.isArray(bundle.dasGuides) ? bundle.dasGuides : [],
        auditLogs: Array.isArray(bundle.auditLogs) ? bundle.auditLogs : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Não foi possível carregar dados da nuvem.';
      showToast(message, 'error');
    } finally {
      setDataLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (authLoading || !userUid || !isEmailVerified) return;
    let cancelled = false;
    apiRequest<WorkspaceState>('/api/db/workspace', { method: 'GET' })
      .then((bundle) => {
        if (cancelled) return;
        setCloudState({
          profile: bundle.profile || null,
          clients: Array.isArray(bundle.clients) ? bundle.clients : [],
          catalog: Array.isArray(bundle.catalog) ? bundle.catalog : [],
          invoices: Array.isArray(bundle.invoices) ? bundle.invoices : [],
          dasGuides: Array.isArray(bundle.dasGuides) ? bundle.dasGuides : [],
          auditLogs: Array.isArray(bundle.auditLogs) ? bundle.auditLogs : [],
        });
      })
      .catch((err) => {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : 'Não foi possível carregar dados da nuvem.';
        showToast(message, 'error');
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, userUid, isEmailVerified, authRevision, showToast]);

  const isCloudSynced = Boolean(user && user.emailVerified);
  const profile = isCloudSynced ? cloudState.profile : localSnapshot.profile;
  const clients = isCloudSynced ? cloudState.clients : localSnapshot.clients;
  const catalog = isCloudSynced ? cloudState.catalog : localSnapshot.catalog;
  const invoices = isCloudSynced ? cloudState.invoices : localSnapshot.invoices;
  const dasGuides = isCloudSynced ? cloudState.dasGuides : localSnapshot.dasGuides;
  const auditLogs = isCloudSynced ? cloudState.auditLogs : localSnapshot.auditLogs;

  const hasLocalPendingSync = useMemo(() => {
    if (!isCloudSynced) return false;
    return Boolean(
      localSnapshot.profile ||
        localSnapshot.clients.length > 0 ||
        localSnapshot.catalog.length > 0 ||
        localSnapshot.invoices.length > 0 ||
        localSnapshot.dasGuides.length > 0
    );
  }, [isCloudSynced, localSnapshot]);

  const recordAuditLog = useCallback(
    async (acao: string, recurso: string, detalhes: string) => {
      const ambiente: FiscalEnvironment = profile?.fiscalAmbiente || 'homologacao';
      const nowIso = new Date().toISOString();
      const logId = generateId('aud');
      const cleanAcao = acao.slice(0, 60);
      const cleanRecurso = recurso.slice(0, 60);
      const cleanDetalhes = detalhes.slice(0, 300);

      if (!isCloudSynced || !user) {
        const entry: AuditLogRecord = {
          id: logId,
          ownerId: 'local',
          acao: cleanAcao,
          recurso: cleanRecurso,
          detalhes: cleanDetalhes,
          ambiente,
          criadoEm: nowIso,
        };
        setLocalSnapshot((prev) => {
          const next = { ...prev, auditLogs: [entry, ...prev.auditLogs].slice(0, 50) };
          if (typeof window !== 'undefined') {
            try {
              window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // ignore quota
            }
          }
          return next;
        });
        return;
      }

      try {
        const created = await apiRequest<AuditLogRecord>('/api/db/audit', {
          method: 'POST',
          body: JSON.stringify({
            acao: cleanAcao,
            recurso: cleanRecurso,
            detalhes: cleanDetalhes,
            ambiente,
          }),
        });
        setCloudState((prev) => ({
          ...prev,
          auditLogs: [created, ...prev.auditLogs].slice(0, 50),
        }));
      } catch {
        // Falha silenciosa em trilha secundária para manter UX isolada
      }
    },
    [isCloudSynced, user, profile?.fiscalAmbiente]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
      showToast('Conta Google conectada. Seus dados sincronizam na nuvem.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast(mapFirebaseAuthError(err), 'error');
      }
    }
  }, [showToast]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        setAuthModalOpen(false);
        if (!cred.user.emailVerified) {
          showToast(
            'Entre na sua caixa de entrada para confirmar o e-mail antes da sincronização.',
            'info'
          );
        } else {
          showToast('Login realizado com sucesso!', 'success');
        }
        return true;
      } catch (err) {
        showToast(mapFirebaseAuthError(err), 'error');
        return false;
      }
    },
    [showToast]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, name: string): Promise<boolean> => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim().slice(0, 80) });
        }
        await sendEmailVerification(cred.user);
        setAuthModalOpen(false);
        showToast('Conta criada! Enviamos um link de verificação para seu e-mail.', 'success');
        return true;
      } catch (err) {
        showToast(mapFirebaseAuthError(err), 'error');
        return false;
      }
    },
    [showToast]
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<boolean> => {
      try {
        await sendPasswordResetEmail(auth, email.trim());
        showToast('E-mail de redefinição de senha enviado.', 'success');
        return true;
      } catch (err) {
        showToast(mapFirebaseAuthError(err), 'error');
        return false;
      }
    },
    [showToast]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Novo e-mail de verificação enviado.', 'success');
    } catch {
      showToast('Aguarde um instante antes de solicitar outro e-mail.', 'error');
    }
  }, [showToast]);

  const refreshAuthUser = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
    if (auth.currentUser.emailVerified) {
      setDataLoading(true);
      setAuthRevision((prev) => prev + 1);
      showToast('E-mail verificado! Sincronização em nuvem liberada.', 'success');
    } else {
      setAuthRevision((prev) => prev + 1);
      showToast('O link de confirmação ainda não foi clicado.', 'info');
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setCloudState(EMPTY_WORKSPACE);
    showToast('Sessão encerrada.', 'info');
  }, [showToast]);

  const syncLocalToCloud = useCallback(async () => {
    if (!user || !user.emailVerified) return;
    setSyncingCloud(true);
    try {
      const updated = await apiRequest<WorkspaceState>('/api/db/workspace', {
        method: 'POST',
        body: JSON.stringify({
          profile: localSnapshot.profile,
          clients: localSnapshot.clients,
          catalog: localSnapshot.catalog,
          invoices: localSnapshot.invoices.filter((inv) => inv.status !== 'cancelled'),
          dasGuides: localSnapshot.dasGuides,
          overwriteProfile: false,
          auditAction: 'SINCRONIZAR_NUVEM',
          auditDetails: 'Dados locais importados para conta autenticada',
        }),
      });
      setCloudState(updated);
      persistLocal(EMPTY_WORKSPACE);
      showToast('Dados locais importados para sua conta com sucesso!', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Falha ao importar dados locais para a nuvem.',
        'error'
      );
    } finally {
      setSyncingCloud(false);
    }
  }, [user, localSnapshot, persistLocal, showToast]);

  const saveMeiProfile = useCallback(
    async (data: Omit<MeiProfile, 'ownerId'>) => {
      const normalized: MeiProfile = {
        ...data,
        ownerId: isCloudSynced && user ? user.uid : 'local',
        cnpj: cleanDigits(data.cnpj).slice(0, 14),
        uf: data.uf.toUpperCase().slice(0, 2),
        codigoMunicipioIbge: cleanDigits(data.codigoMunicipioIbge || '3550308')
          .padStart(7, '0')
          .slice(0, 7),
        razaoSocial: data.razaoSocial.trim().slice(0, 160),
        nomeFantasia: (data.nomeFantasia || '').trim().slice(0, 120),
        inscricaoMunicipal: (data.inscricaoMunicipal || '').trim().slice(0, 30),
        cnaePrincipal: (data.cnaePrincipal || '').trim().slice(0, 20),
        atividadeDescricao: (data.atividadeDescricao || '').trim().slice(0, 200),
        municipio: data.municipio.trim().slice(0, 100),
        cep: (data.cep || '').trim().slice(0, 9),
        logradouro: (data.logradouro || '').trim().slice(0, 160),
        numero: (data.numero || '').trim().slice(0, 20),
        bairro: (data.bairro || '').trim().slice(0, 100),
        email: (data.email || '').trim().slice(0, 160),
        telefone: (data.telefone || '').trim().slice(0, 25),
        mesAberturaAno: Math.min(12, Math.max(1, Number(data.mesAberturaAno) || 1)),
        proximoNumeroNfse: Math.max(1, Number(data.proximoNumeroNfse) || 1),
        fiscalAmbiente: data.fiscalAmbiente || profile?.fiscalAmbiente || 'homologacao',
        fiscalProvedor: data.fiscalProvedor || profile?.fiscalProvedor || 'sandbox_homologacao',
        certificadoA1Configurado: Boolean(
          data.certificadoA1Configurado ?? profile?.certificadoA1Configurado
        ),
        certificadoA1Titular: (
          data.certificadoA1Titular ??
          profile?.certificadoA1Titular ??
          ''
        ).slice(0, 100),
        certificadoA1Validade: (
          data.certificadoA1Validade ??
          profile?.certificadoA1Validade ??
          ''
        ).slice(0, 20),
        lgpdConsentimentoEm: (
          data.lgpdConsentimentoEm ||
          profile?.lgpdConsentimentoEm ||
          new Date().toISOString()
        ).slice(0, 40),
      };

      if (!isCloudSynced || !user) {
        persistLocal({ ...localSnapshot, profile: normalized });
        await recordAuditLog(
          'ATUALIZAR_PERFIL',
          'MeiProfile',
          `CNPJ ${normalized.cnpj} · Ambiente ${normalized.fiscalAmbiente}`
        );
        showToast('Perfil do MEI salvo neste navegador.', 'success');
        return;
      }

      try {
        const saved = await apiRequest<MeiProfile>('/api/db/profile', {
          method: 'PUT',
          body: JSON.stringify(normalized),
        });
        setCloudState((prev) => ({ ...prev, profile: saved }));
        await refreshCloudWorkspace();
        showToast('Dados do seu MEI atualizados na nuvem.', 'success');
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Erro ao salvar perfil do MEI.',
          'error'
        );
      }
    },
    [
      isCloudSynced,
      user,
      profile,
      localSnapshot,
      persistLocal,
      recordAuditLog,
      refreshCloudWorkspace,
      showToast,
    ]
  );

  const upsertClient = useCallback(
    async (data: Omit<ClientRecord, 'ownerId' | 'id'> & { id?: string }): Promise<ClientRecord> => {
      const clientId = data.id || generateId('cli');
      const normalized: ClientRecord = {
        id: clientId,
        ownerId: isCloudSynced && user ? user.uid : 'local',
        tipoDocumento: data.tipoDocumento,
        documento: cleanDigits(data.documento).slice(0, 14),
        nomeRazaoSocial: data.nomeRazaoSocial.trim().slice(0, 160),
        nomeFantasia: (data.nomeFantasia || '').trim().slice(0, 120),
        email: (data.email || '').trim().slice(0, 160),
        telefone: (data.telefone || '').trim().slice(0, 25),
        cep: (data.cep || '').trim().slice(0, 9),
        logradouro: (data.logradouro || '').trim().slice(0, 160),
        numero: (data.numero || '').trim().slice(0, 20),
        complemento: (data.complemento || '').trim().slice(0, 80),
        bairro: (data.bairro || '').trim().slice(0, 100),
        municipio: (data.municipio || '').trim().slice(0, 100),
        uf: (data.uf || '').toUpperCase().slice(0, 2),
        codigoMunicipioIbge: (data.codigoMunicipioIbge || '').slice(0, 7),
        ultimoServicoDescricao: (data.ultimoServicoDescricao || '').slice(0, 500),
        ultimoCodigoLc116: (data.ultimoCodigoLc116 || '').slice(0, 10),
        ultimoValor: Math.max(0, Number(data.ultimoValor) || 0),
      };

      if (!isCloudSynced || !user) {
        const exists = localSnapshot.clients.some((c) => c.id === clientId);
        const nextClients = exists
          ? localSnapshot.clients.map((c) => (c.id === clientId ? normalized : c))
          : [...localSnapshot.clients, normalized];
        nextClients.sort((a, b) => a.nomeRazaoSocial.localeCompare(b.nomeRazaoSocial, 'pt-BR'));
        persistLocal({ ...localSnapshot, clients: nextClients });
        showToast(exists ? 'Tomador atualizado.' : 'Tomador cadastrado.', 'success');
        return normalized;
      }

      const exists = clients.some((c) => c.id === clientId);
      try {
        const saved = await apiRequest<ClientRecord>('/api/db/clients', {
          method: 'POST',
          body: JSON.stringify(normalized),
        });
        setCloudState((prev) => {
          const next = exists
            ? prev.clients.map((c) => (c.id === saved.id ? saved : c))
            : [...prev.clients, saved];
          next.sort((a, b) => a.nomeRazaoSocial.localeCompare(b.nomeRazaoSocial, 'pt-BR'));
          return { ...prev, clients: next };
        });
        showToast(exists ? 'Tomador atualizado.' : 'Tomador salvo na sua base.', 'success');
        return saved;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro ao salvar tomador.';
        showToast(message, 'error');
        throw err;
      }
    },
    [isCloudSynced, user, clients, localSnapshot, persistLocal, showToast]
  );

  const deleteClient = useCallback(
    async (clientId: string) => {
      if (!isCloudSynced || !user) {
        persistLocal({
          ...localSnapshot,
          clients: localSnapshot.clients.filter((c) => c.id !== clientId),
        });
        showToast('Tomador removido.', 'info');
        return;
      }

      try {
        await apiRequest(`/api/db/clients?id=${encodeURIComponent(clientId)}`, {
          method: 'DELETE',
        });
        setCloudState((prev) => ({
          ...prev,
          clients: prev.clients.filter((c) => c.id !== clientId),
        }));
        showToast('Tomador removido.', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao remover tomador.', 'error');
      }
    },
    [isCloudSynced, user, localSnapshot, persistLocal, showToast]
  );

  const upsertCatalogItem = useCallback(
    async (
      data: Omit<CatalogItemRecord, 'ownerId' | 'id'> & { id?: string }
    ): Promise<CatalogItemRecord> => {
      const itemId = data.id || generateId('cat');
      const normalized: CatalogItemRecord = {
        id: itemId,
        ownerId: isCloudSynced && user ? user.uid : 'local',
        tipoItem: data.tipoItem,
        titulo: data.titulo.trim().slice(0, 120),
        descricao: (data.descricao || '').trim().slice(0, 1000),
        valorPadrao: Math.max(0, Number(data.valorPadrao) || 0),
        cnaeRelacionado: (data.cnaeRelacionado || '').trim().slice(0, 20),
        codigoLc116: (data.codigoLc116 || '').trim().slice(0, 10),
        codigoNbs: (data.codigoNbs || '').trim().slice(0, 20),
        codigoNcm: (data.codigoNcm || '').trim().slice(0, 12),
        cfop: (data.cfop || '').trim().slice(0, 10),
        csosn: (data.csosn || '').trim().slice(0, 10),
        aliquotaIss: Math.min(5, Math.max(0, Number(data.aliquotaIss) || 0)),
        cIndOpSugerido: (data.cIndOpSugerido || '100301').trim().slice(0, 10),
        cClassTribSugerido: (data.cClassTribSugerido || '000001').trim().slice(0, 10),
      };

      if (!isCloudSynced || !user) {
        const exists = localSnapshot.catalog.some((i) => i.id === itemId);
        const nextCatalog = exists
          ? localSnapshot.catalog.map((i) => (i.id === itemId ? normalized : i))
          : [...localSnapshot.catalog, normalized];
        nextCatalog.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
        persistLocal({ ...localSnapshot, catalog: nextCatalog });
        showToast(exists ? 'Item favorito atualizado.' : 'Item salvo nos favoritos.', 'success');
        return normalized;
      }

      const exists = catalog.some((i) => i.id === itemId);
      try {
        const saved = await apiRequest<CatalogItemRecord>('/api/db/catalog', {
          method: 'POST',
          body: JSON.stringify(normalized),
        });
        setCloudState((prev) => {
          const next = exists
            ? prev.catalog.map((i) => (i.id === saved.id ? saved : i))
            : [...prev.catalog, saved];
          next.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
          return { ...prev, catalog: next };
        });
        showToast(exists ? 'Favorito atualizado.' : 'Favorito salvo na nuvem.', 'success');
        return saved;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro ao salvar favorito.';
        showToast(message, 'error');
        throw err;
      }
    },
    [isCloudSynced, user, catalog, localSnapshot, persistLocal, showToast]
  );

  const deleteCatalogItem = useCallback(
    async (itemId: string) => {
      if (!isCloudSynced || !user) {
        persistLocal({
          ...localSnapshot,
          catalog: localSnapshot.catalog.filter((i) => i.id !== itemId),
        });
        showToast('Item removido dos favoritos.', 'info');
        return;
      }

      try {
        await apiRequest(`/api/db/catalog?id=${encodeURIComponent(itemId)}`, {
          method: 'DELETE',
        });
        setCloudState((prev) => ({
          ...prev,
          catalog: prev.catalog.filter((i) => i.id !== itemId),
        }));
        showToast('Item removido dos favoritos.', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao remover item.', 'error');
      }
    },
    [isCloudSynced, user, localSnapshot, persistLocal, showToast]
  );

  const emitOrSaveInvoice = useCallback(
    async (input: EmitInvoiceInput): Promise<InvoiceRecord> => {
      const invoiceId = input.draftId || generateId('nfse');
      const isDraft = Boolean(input.asDraft);
      const valorServicos = Math.max(0.01, Number(input.valorServicos) || 0);
      const desconto = Math.min(valorServicos, Math.max(0, Number(input.descontoIncondicionado) || 0));
      const baseCalculo = Math.max(0, valorServicos - desconto);
      const aliquotaIss = Math.min(5, Math.max(0, Number(input.aliquotaIss) || 0));

      const valorIssRetido = input.issRetido
        ? Math.round(baseCalculo * (aliquotaIss / 100) * 100) / 100
        : 0;
      const valorInssRetido = input.inssRetido
        ? Math.round(baseCalculo * 0.11 * 100) / 100
        : 0;
      const valorLiquido = Math.max(
        0,
        Math.round((baseCalculo - valorIssRetido - valorInssRetido) * 100) / 100
      );

      const nextNum =
        profile?.proximoNumeroNfse || invoices.filter((i) => i.numeroNfse > 0).length + 1;
      const nowIso = new Date().toISOString();

      const ibsCbsModo = input.ibsCbsModo || 'dispensado_mei';
      const aliquotaIbs =
        ibsCbsModo === 'dispensado_mei'
          ? 0
          : Math.min(30, Math.max(0, Number(input.aliquotaIbs) ?? 0.1));
      const aliquotaCbs =
        ibsCbsModo === 'dispensado_mei'
          ? 0
          : Math.min(30, Math.max(0, Number(input.aliquotaCbs) ?? 0.9));
      const valorIbs = Math.round(baseCalculo * (aliquotaIbs / 100) * 100) / 100;
      const valorCbs = Math.round(baseCalculo * (aliquotaCbs / 100) * 100) / 100;
      const tipoDocumentoFiscal: FiscalDocumentModel = input.tipoDocumentoFiscal || 'NFSe';
      const ambiente: FiscalEnvironment = profile?.fiscalAmbiente || 'homologacao';
      const provedorFiscal: FiscalProviderId = profile?.fiscalProvedor || 'sandbox_homologacao';

      const baseRecord: InvoiceRecord = {
        id: invoiceId,
        ownerId: isCloudSynced && user ? user.uid : 'local',
        numeroNfse: isDraft ? 0 : nextNum,
        serieDps: '1',
        numeroDps: nextNum,
        chaveAcesso: '',
        codigoVerificacao: '',
        status: isDraft ? 'draft' : 'processing',
        tipoDocumentoFiscal,
        ambiente,
        provedorFiscal,
        competencia: input.competencia,
        dataEmissao: nowIso,
        tomadorId: input.tomadorId || '',
        tomadorTipoDoc: input.tomadorTipoDoc,
        tomadorDocumento: cleanDigits(input.tomadorDocumento).slice(0, 14),
        tomadorNome: input.tomadorNome.trim().slice(0, 160),
        tomadorEmail: (input.tomadorEmail || '').trim().slice(0, 160),
        tomadorEndereco: (input.tomadorEndereco || '').trim().slice(0, 240),
        tomadorMunicipio: (input.tomadorMunicipio || '').trim().slice(0, 100),
        tomadorUf: (input.tomadorUf || '').toUpperCase().slice(0, 2),
        codigoLc116: input.codigoLc116.slice(0, 10),
        codigoNbs: (input.codigoNbs || '').slice(0, 20),
        atividadeTitulo: (input.atividadeTitulo || '').slice(0, 160),
        discriminacao: input.discriminacao.trim().slice(0, 2000),
        valorServicos,
        descontoIncondicionado: desconto,
        aliquotaIss,
        issRetido: input.issRetido,
        inssRetido: input.inssRetido,
        valorIssRetido,
        valorInssRetido,
        valorLiquido,
        ibsCbsModo,
        finNFSe: input.finNFSe || '0',
        cIndOp: (input.cIndOp || '100301').slice(0, 10),
        cstIbsCbs: (input.cstIbsCbs || (ibsCbsModo === 'dispensado_mei' ? '410' : '000')).slice(
          0,
          6
        ),
        cClassTrib: (
          input.cClassTrib || (ibsCbsModo === 'dispensado_mei' ? '410001' : '000001')
        ).slice(0, 10),
        aliquotaIbs,
        aliquotaCbs,
        valorIbs,
        valorCbs,
        erroCodigo: '',
        erroMensagemOriginal: '',
        erroTraduzido: '',
        erroSugestao: '',
        xmlRetencaoAte: '',
        xmlHashSha256: '',
        cancelamentoMotivo: '',
      };

      let record = baseRecord;

      if (!isDraft) {
        const effectiveProfile: MeiProfile = profile || {
          ownerId: baseRecord.ownerId,
          cnpj: '00000000000000',
          razaoSocial: 'MEI PRESTADOR NÃO CONFIGURADO',
          nomeFantasia: 'MEI Prestador',
          inscricaoMunicipal: '',
          cnaePrincipal: '',
          atividadeDescricao: '',
          municipio: 'São Paulo',
          uf: 'SP',
          codigoMunicipioIbge: '3550308',
          cep: '01001000',
          logradouro: '',
          numero: '',
          bairro: '',
          email: '',
          telefone: '',
          enquadramento: 'servicos',
          mesAberturaAno: 1,
          proximoNumeroNfse: nextNum,
          fiscalAmbiente: ambiente,
          fiscalProvedor: provedorFiscal,
          certificadoA1Configurado: false,
        };

        try {
          const res = await fetch('/api/fiscal/emit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              invoice: baseRecord,
              profile: effectiveProfile,
              providerId: provedorFiscal,
              environment: ambiente,
              simulateErrorCode: input.simulateErrorCode || '',
            }),
          });
          const adapterRes = (await res.json()) as EmitFiscalResult;

          if (res.ok && adapterRes.success) {
            record = {
              ...baseRecord,
              status: 'authorized',
              numeroNfse: adapterRes.numeroNfse,
              chaveAcesso: adapterRes.chaveAcesso,
              codigoVerificacao: adapterRes.codigoVerificacao,
              xmlRetencaoAte: adapterRes.xmlRetencaoAte,
              xmlHashSha256: adapterRes.xmlHashSha256,
            };
          } else {
            record = {
              ...baseRecord,
              status: 'error',
              numeroNfse: 0,
              erroCodigo: (adapterRes.errorCode || 'E0000').slice(0, 40),
              erroMensagemOriginal: (adapterRes.errorRawMessage || 'Falha de transmissão').slice(
                0,
                500
              ),
              erroTraduzido: (
                adapterRes.errorTranslated || 'O órgão emissor recusou a transmissão desta nota.'
              ).slice(0, 500),
              erroSugestao: (
                adapterRes.errorSuggestion || 'Revise os dados cadastrais e tente reenviar.'
              ).slice(0, 500),
            };
          }
        } catch {
          record = {
            ...baseRecord,
            status: 'error',
            numeroNfse: 0,
            erroCodigo: 'E0999',
            erroMensagemOriginal: 'TIMEOUT_REDE',
            erroTraduzido: 'Falha de comunicação com o servidor fiscal.',
            erroSugestao: 'Verifique sua conexão com a internet e clique em Corrigir e Reenviar.',
          };
        }
      }

      if (!isCloudSynced || !user) {
        const exists = localSnapshot.invoices.some((inv) => inv.id === invoiceId);
        const nextInvoices = exists
          ? localSnapshot.invoices.map((inv) => (inv.id === invoiceId ? record : inv))
          : [record, ...localSnapshot.invoices];

        const nextProfile =
          record.status === 'authorized' && localSnapshot.profile
            ? { ...localSnapshot.profile, proximoNumeroNfse: nextNum + 1 }
            : localSnapshot.profile;

        const nextClients =
          record.status === 'authorized'
            ? localSnapshot.clients.map((c) =>
                c.id === input.tomadorId
                  ? {
                      ...c,
                      ultimoServicoDescricao: record.discriminacao.slice(0, 500),
                      ultimoCodigoLc116: record.codigoLc116,
                      ultimoValor: record.valorServicos,
                    }
                  : c
              )
            : localSnapshot.clients;

        persistLocal({
          ...localSnapshot,
          profile: nextProfile,
          clients: nextClients,
          invoices: nextInvoices,
        });

        await recordAuditLog(
          record.status === 'authorized'
            ? 'EMISSAO_AUTORIZADA'
            : record.status === 'error'
            ? 'EMISSAO_REJEITADA'
            : 'RASCUNHO_SALVO',
          record.tipoDocumentoFiscal || 'NFSe',
          `${record.tomadorNome} · ${record.erroCodigo || `Nº ${record.numeroNfse}`}`
        );

        if (record.status === 'error') {
          showToast(record.erroTraduzido || 'Nota rejeitada pelo órgão fiscal.', 'error');
        } else if (isDraft) {
          showToast('Rascunho salvo com sucesso.', 'success');
        } else {
          showToast(
            `${record.tipoDocumentoFiscal} Nº ${String(record.numeroNfse).padStart(4, '0')} autorizada (${ambiente})!`,
            'success'
          );
        }
        return record;
      }

      try {
        const saved = await apiRequest<InvoiceRecord>('/api/db/invoices', {
          method: 'POST',
          body: JSON.stringify(record),
        });
        await refreshCloudWorkspace();

        if (saved.status === 'error') {
          showToast(saved.erroTraduzido || 'Nota rejeitada pelo órgão fiscal.', 'error');
        } else if (isDraft) {
          showToast('Rascunho salvo com sucesso.', 'success');
        } else {
          showToast(
            `${saved.tipoDocumentoFiscal} Nº ${String(saved.numeroNfse).padStart(4, '0')} emitida e arquivada (5 anos)!`,
            'success'
          );
        }
        return saved;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro ao salvar nota fiscal.';
        showToast(message, 'error');
        throw err;
      }
    },
    [
      isCloudSynced,
      user,
      profile,
      invoices,
      localSnapshot,
      persistLocal,
      recordAuditLog,
      refreshCloudWorkspace,
      showToast,
    ]
  );

  const cancelInvoice = useCallback(
    async (invoiceId: string, motivo: string) => {
      const cleanMotivo = motivo.trim().slice(0, 300);
      if (cleanMotivo.length < 5) {
        showToast('Informe um motivo com pelo menos 5 caracteres.', 'error');
        return;
      }

      if (!isCloudSynced || !user) {
        const next = localSnapshot.invoices.map((inv) =>
          inv.id === invoiceId
            ? { ...inv, status: 'cancelled' as const, cancelamentoMotivo: cleanMotivo }
            : inv
        );
        persistLocal({ ...localSnapshot, invoices: next });
        await recordAuditLog('CANCELAMENTO_NOTA', 'Invoice', `Nota ${invoiceId} cancelada`);
        showToast('Nota fiscal cancelada.', 'info');
        return;
      }

      try {
        await apiRequest('/api/db/invoices', {
          method: 'PATCH',
          body: JSON.stringify({ id: invoiceId, motivo: cleanMotivo }),
        });
        await refreshCloudWorkspace();
        showToast('Nota fiscal cancelada definitivamente.', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao cancelar nota fiscal.', 'error');
      }
    },
    [isCloudSynced, user, localSnapshot, persistLocal, recordAuditLog, refreshCloudWorkspace, showToast]
  );

  const deleteDraftInvoice = useCallback(
    async (invoiceId: string) => {
      if (!isCloudSynced || !user) {
        persistLocal({
          ...localSnapshot,
          invoices: localSnapshot.invoices.filter((inv) => inv.id !== invoiceId),
        });
        showToast('Registro excluído.', 'info');
        return;
      }

      try {
        await apiRequest(`/api/db/invoices?id=${encodeURIComponent(invoiceId)}`, {
          method: 'DELETE',
        });
        setCloudState((prev) => ({
          ...prev,
          invoices: prev.invoices.filter((inv) => inv.id !== invoiceId),
        }));
        showToast('Registro excluído.', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao excluir registro.', 'error');
      }
    },
    [isCloudSynced, user, localSnapshot, persistLocal, showToast]
  );

  const toggleDasStatus = useCallback(
    async (ano: number, mes: number) => {
      const competencia = `${ano}-${String(mes).padStart(2, '0')}`;
      const existing = dasGuides.find((d) => d.competencia === competencia);
      const dasCalc = calculateDasValue(profile?.enquadramento || 'servicos');

      const nextMonth = mes === 12 ? 1 : mes + 1;
      const nextYear = mes === 12 ? ano + 1 : ano;
      const vencimento = `20/${String(nextMonth).padStart(2, '0')}/${nextYear}`;
      const newStatus: 'paid' | 'pending' = existing?.status === 'paid' ? 'pending' : 'paid';
      const dataPagamento = newStatus === 'paid' ? new Date().toISOString().slice(0, 10) : '';

      if (!isCloudSynced || !user) {
        const nextGuide: DasGuideRecord = {
          id: competencia,
          ownerId: 'local',
          competencia,
          ano,
          mes,
          valor: existing?.valor || dasCalc.total,
          vencimento,
          status: newStatus,
          dataPagamento,
        };
        const nextList = existing
          ? localSnapshot.dasGuides.map((d) => (d.competencia === competencia ? nextGuide : d))
          : [...localSnapshot.dasGuides, nextGuide];
        persistLocal({ ...localSnapshot, dasGuides: nextList });
        showToast(
          newStatus === 'paid' ? `DAS ${competencia} marcado como pago.` : `DAS ${competencia} reaberto.`,
          'success'
        );
        return;
      }

      try {
        const updated = await apiRequest<DasGuideRecord>('/api/db/das', {
          method: 'POST',
          body: JSON.stringify({ ano, mes }),
        });
        setCloudState((prev) => {
          const exists = prev.dasGuides.some((d) => d.competencia === updated.competencia);
          return {
            ...prev,
            dasGuides: exists
              ? prev.dasGuides.map((d) => (d.competencia === updated.competencia ? updated : d))
              : [...prev.dasGuides, updated],
          };
        });
        showToast(
          updated.status === 'paid'
            ? `DAS ${competencia} marcado como pago.`
            : `DAS ${competencia} reaberto.`,
          'success'
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao atualizar guia DAS.', 'error');
      }
    },
    [isCloudSynced, user, dasGuides, profile, localSnapshot, persistLocal, showToast]
  );

  const exportAllUserDataJson = useCallback(async () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      lgpdNotice:
        'Exportação de dados pessoais e fiscais conforme Art. 18, V da LGPD (Lei 13.709/2018).',
      profile,
      clients,
      catalog,
      invoices,
      dasGuides,
      auditLogs,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NotaMEI_Portabilidade_LGPD_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    await recordAuditLog(
      'LGPD_EXPORTACAO',
      'Usuario',
      'Exportação JSON completa solicitada pelo titular'
    );
    showToast('Seus dados foram exportados em formato JSON (LGPD).', 'success');
  }, [profile, clients, catalog, invoices, dasGuides, auditLogs, recordAuditLog, showToast]);

  const downloadAllXmlArchive = useCallback(async () => {
    const validInvoices = invoices.filter(
      (i) => i.status === 'authorized' || i.status === 'cancelled'
    );
    if (validInvoices.length === 0) {
      showToast('Ainda não há notas emitidas para gerar o pacote XML de 5 anos.', 'info');
      return;
    }

    const fallbackProfile: MeiProfile = profile || {
      ownerId: 'local',
      cnpj: '00000000000000',
      razaoSocial: 'MEI PRESTADOR',
      nomeFantasia: 'MEI',
      inscricaoMunicipal: '',
      cnaePrincipal: '',
      atividadeDescricao: '',
      municipio: 'São Paulo',
      uf: 'SP',
      codigoMunicipioIbge: '3550308',
      cep: '01001000',
      logradouro: '',
      numero: '',
      bairro: '',
      email: '',
      telefone: '',
      enquadramento: 'servicos',
      mesAberturaAno: 1,
      proximoNumeroNfse: 1,
    };

    const records = await Promise.all(
      validInvoices.map(async (inv) => {
        const xml = generateDpsXml(inv, fallbackProfile);
        const sha256 = inv.xmlHashSha256 || (await computeSha256Hex(xml));
        return {
          numero: inv.numeroNfse,
          modelo: inv.tipoDocumentoFiscal || 'NFSe',
          status: inv.status,
          competencia: inv.competencia,
          chaveAcesso: inv.chaveAcesso,
          retencaoObrigatoriaAte: inv.xmlRetencaoAte || computeXmlRetentionDate(inv.dataEmissao),
          sha256,
          xml,
        };
      })
    );

    const archiveBundle = {
      geradoEm: new Date().toISOString(),
      regraRetencao: 'Guarda obrigatória mínima de 5 anos (CTN art. 173/195 e LC 123/2006 art. 26).',
      totalDocumentos: records.length,
      documentos: records,
    };

    const blob = new Blob([JSON.stringify(archiveBundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NotaMEI_Arquivo_Fiscal_XML_5Anos_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    await recordAuditLog(
      'ARQUIVO_XML_5ANOS',
      'Invoice',
      `Download pacote com ${records.length} XML(s)`
    );
    showToast(`Pacote com ${records.length} XML(s) e hashes SHA-256 baixado.`, 'success');
  }, [invoices, profile, recordAuditLog, showToast]);

  const deleteAllUserData = useCallback(async () => {
    if (!isCloudSynced || !user) {
      persistLocal(EMPTY_WORKSPACE);
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(LOCAL_STORAGE_KEY);
        window.localStorage.removeItem('notamei_workspace_v1');
      }
      showToast('Dados locais excluídos conforme solicitação LGPD.', 'info');
      return;
    }

    try {
      const remaining = await apiRequest<WorkspaceState>('/api/db/workspace', {
        method: 'DELETE',
      });
      setCloudState(remaining);
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(LOCAL_STORAGE_KEY);
      }
      showToast(
        'Dados pessoais cadastrais excluídos (LGPD). XMLs de notas autorizadas permanecem protegidos pelo prazo legal de 5 anos.',
        'info'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao excluir dados pessoais.',
        'error'
      );
    }
  }, [isCloudSynced, user, persistLocal, showToast]);

  const loadSampleWorkspace = useCallback(async () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const compCurrent = `${year}-${String(month).padStart(2, '0')}`;
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const compPrev = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
    const nowIso = now.toISOString();

    const sampleProfile: Omit<MeiProfile, 'ownerId'> = {
      cnpj: '45997418000153',
      razaoSocial: '45.997.418 STUDIO DIGITAL E SERVICOS MEI',
      nomeFantasia: 'Studio Digital MEI',
      inscricaoMunicipal: '5849201',
      cnaePrincipal: '6201501',
      atividadeDescricao: 'Desenvolvimento de programas de computador sob encomenda',
      municipio: 'São Paulo',
      uf: 'SP',
      codigoMunicipioIbge: '3550308',
      cep: '01310100',
      logradouro: 'Avenida Paulista',
      numero: '1578',
      bairro: 'Bela Vista',
      email: user?.email || 'contato@studiodigitalmei.com.br',
      telefone: '(11) 98421-3310',
      enquadramento: 'servicos',
      mesAberturaAno: 1,
      proximoNumeroNfse: 45,
      fiscalAmbiente: 'homologacao',
      fiscalProvedor: 'sandbox_homologacao',
      certificadoA1Configurado: false,
      certificadoA1Titular: '',
      certificadoA1Validade: '',
      lgpdConsentimentoEm: nowIso,
    };

    const sampleClients: Omit<ClientRecord, 'ownerId'>[] = [
      {
        id: 'cli_exemplo_1',
        tipoDocumento: 'CNPJ',
        documento: '33000167000101',
        nomeRazaoSocial: 'AGENCIA HORIZONTE COMUNICACAO LTDA',
        nomeFantasia: 'Horizonte Digital',
        email: 'financeiro@horizontedigital.com.br',
        telefone: '(11) 3044-1120',
        cep: '04543011',
        logradouro: 'Av. Presidente Juscelino Kubitschek',
        numero: '1400',
        complemento: 'Conj. 82',
        bairro: 'Vila Nova Conceição',
        municipio: 'São Paulo',
        uf: 'SP',
        codigoMunicipioIbge: '3550308',
        ultimoServicoDescricao:
          'Desenvolvimento de landing page responsiva e integração de formulário comercial.',
        ultimoCodigoLc116: '01.08',
        ultimoValor: 3800,
      },
      {
        id: 'cli_exemplo_2',
        tipoDocumento: 'CNPJ',
        documento: '11222333000181',
        nomeRazaoSocial: 'CLINICA BEM ESTAR INTEGRADO LTDA',
        nomeFantasia: 'Clínica Bem Estar',
        email: 'contas@clinicabemestar.com.br',
        telefone: '(11) 99120-4455',
        cep: '01415000',
        logradouro: 'Rua Bela Cintra',
        numero: '900',
        complemento: 'Sala 4',
        bairro: 'Consolação',
        municipio: 'São Paulo',
        uf: 'SP',
        codigoMunicipioIbge: '3550308',
        ultimoServicoDescricao:
          'Consultoria de presença digital, identidade visual e manutenção mensal de portal.',
        ultimoCodigoLc116: '23.01',
        ultimoValor: 2450,
      },
    ];

    const sampleCatalog: Omit<CatalogItemRecord, 'ownerId'>[] = [
      {
        id: 'cat_exemplo_1',
        tipoItem: 'servico',
        titulo: 'Desenvolvimento de Landing Page',
        descricao:
          'Planejamento, design responsivo e publicação de página institucional de alta conversão.',
        valorPadrao: 2800,
        cnaeRelacionado: '6201501',
        codigoLc116: '01.08',
        codigoNbs: '1.1502.20.00',
        codigoNcm: '',
        cfop: '',
        csosn: '',
        aliquotaIss: 2,
        cIndOpSugerido: '100301',
        cClassTribSugerido: '000001',
      },
      {
        id: 'cat_exemplo_2',
        tipoItem: 'servico',
        titulo: 'Manutenção Mensal de Software',
        descricao:
          'Suporte evolutivo, correções preventivas e monitoramento de aplicação web na competência.',
        valorPadrao: 1650,
        cnaeRelacionado: '6201501',
        codigoLc116: '01.01',
        codigoNbs: '1.1502.10.00',
        codigoNcm: '',
        cfop: '',
        csosn: '',
        aliquotaIss: 2,
        cIndOpSugerido: '100301',
        cClassTribSugerido: '000001',
      },
    ];

    const c1 = generateChaveAcesso({
      codigoMunicipioIbge: '3550308',
      cnpjPrestador: sampleProfile.cnpj,
      numeroNfse: 43,
      competencia: compPrev,
    });
    const c2 = generateChaveAcesso({
      codigoMunicipioIbge: '3550308',
      cnpjPrestador: sampleProfile.cnpj,
      numeroNfse: 44,
      competencia: compCurrent,
    });

    const retentionDate = computeXmlRetentionDate(nowIso);

    const sampleInvoices: Omit<InvoiceRecord, 'ownerId'>[] = [
      {
        id: 'nfse_exemplo_44',
        numeroNfse: 44,
        serieDps: '1',
        numeroDps: 44,
        chaveAcesso: c2.chaveAcesso,
        codigoVerificacao: c2.codigoVerificacao,
        status: 'authorized',
        tipoDocumentoFiscal: 'NFSe',
        ambiente: 'homologacao',
        provedorFiscal: 'sandbox_homologacao',
        competencia: compCurrent,
        dataEmissao: new Date(now.getTime() - 2 * 86400000).toISOString(),
        tomadorId: 'cli_exemplo_1',
        tomadorTipoDoc: 'CNPJ',
        tomadorDocumento: '33000167000101',
        tomadorNome: 'AGENCIA HORIZONTE COMUNICACAO LTDA',
        tomadorEmail: 'financeiro@horizontedigital.com.br',
        tomadorEndereco: 'Av. Presidente Juscelino Kubitschek, 1400 - São Paulo/SP',
        tomadorMunicipio: 'São Paulo',
        tomadorUf: 'SP',
        codigoLc116: '01.08',
        codigoNbs: '1.1502.20.00',
        atividadeTitulo: 'Criação de Sites, Portais e Conteúdo Web',
        discriminacao:
          'Desenvolvimento de landing page responsiva e integração de formulário comercial.',
        valorServicos: 3800,
        descontoIncondicionado: 0,
        aliquotaIss: 2,
        issRetido: false,
        inssRetido: false,
        valorIssRetido: 0,
        valorInssRetido: 0,
        valorLiquido: 3800,
        ibsCbsModo: 'dispensado_mei',
        finNFSe: '0',
        cIndOp: '100301',
        cstIbsCbs: '410',
        cClassTrib: '410001',
        aliquotaIbs: 0,
        aliquotaCbs: 0,
        valorIbs: 0,
        valorCbs: 0,
        erroCodigo: '',
        erroMensagemOriginal: '',
        erroTraduzido: '',
        erroSugestao: '',
        xmlRetencaoAte: retentionDate,
        xmlHashSha256: 'e3b0c44298fc1c149afbf4c8996fb924',
        cancelamentoMotivo: '',
      },
      {
        id: 'nfse_exemplo_43',
        numeroNfse: 43,
        serieDps: '1',
        numeroDps: 43,
        chaveAcesso: c1.chaveAcesso,
        codigoVerificacao: c1.codigoVerificacao,
        status: 'authorized',
        tipoDocumentoFiscal: 'NFSe',
        ambiente: 'homologacao',
        provedorFiscal: 'sandbox_homologacao',
        competencia: compPrev,
        dataEmissao: new Date(now.getTime() - 25 * 86400000).toISOString(),
        tomadorId: 'cli_exemplo_2',
        tomadorTipoDoc: 'CNPJ',
        tomadorDocumento: '11222333000181',
        tomadorNome: 'CLINICA BEM ESTAR INTEGRADO LTDA',
        tomadorEmail: 'contas@clinicabemestar.com.br',
        tomadorEndereco: 'Rua Bela Cintra, 900 - São Paulo/SP',
        tomadorMunicipio: 'São Paulo',
        tomadorUf: 'SP',
        codigoLc116: '23.01',
        codigoNbs: '1.1404.10.00',
        atividadeTitulo: 'Design Gráfico, Identidade Visual e UI/UX',
        discriminacao:
          'Consultoria de presença digital, identidade visual e manutenção mensal de portal.',
        valorServicos: 2450,
        descontoIncondicionado: 0,
        aliquotaIss: 2,
        issRetido: false,
        inssRetido: false,
        valorIssRetido: 0,
        valorInssRetido: 0,
        valorLiquido: 2450,
        ibsCbsModo: 'dispensado_mei',
        finNFSe: '0',
        cIndOp: '100301',
        cstIbsCbs: '410',
        cClassTrib: '410001',
        aliquotaIbs: 0,
        aliquotaCbs: 0,
        valorIbs: 0,
        valorCbs: 0,
        erroCodigo: '',
        erroMensagemOriginal: '',
        erroTraduzido: '',
        erroSugestao: '',
        xmlRetencaoAte: retentionDate,
        xmlHashSha256: '8f434346648f6b96df89dda901c5176b',
        cancelamentoMotivo: '',
      },
    ];

    if (!isCloudSynced || !user) {
      persistLocal({
        profile: { ...sampleProfile, ownerId: 'local' },
        clients: sampleClients.map((c) => ({ ...c, ownerId: 'local' })),
        catalog: sampleCatalog.map((cat) => ({ ...cat, ownerId: 'local' })),
        invoices: sampleInvoices.map((i) => ({ ...i, ownerId: 'local' })),
        dasGuides: [],
        auditLogs: [
          {
            id: 'aud_exemplo_1',
            ownerId: 'local',
            acao: 'AMBIENTE_DEMO_CARREGADO',
            recurso: 'Workspace',
            detalhes: 'Base demonstrativa em homologação iniciada com 2 NFS-e e 2 favoritos',
            ambiente: 'homologacao',
            criadoEm: nowIso,
          },
        ],
      });
      showToast('Ambiente de demonstração carregado! Teste a emissão em 3 passos.', 'success');
      return;
    }

    try {
      const updated = await apiRequest<WorkspaceState>('/api/db/workspace', {
        method: 'POST',
        body: JSON.stringify({
          profile: sampleProfile,
          clients: sampleClients,
          catalog: sampleCatalog,
          invoices: sampleInvoices,
          dasGuides: [],
          overwriteProfile: true,
          auditAction: 'AMBIENTE_DEMO_CARREGADO',
          auditDetails: 'Dados de exemplo gravados na nuvem',
        }),
      });
      setCloudState(updated);
      showToast('Dados de demonstração salvos na sua conta.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao salvar dados de demonstração.',
        'error'
      );
    }
  }, [isCloudSynced, user, persistLocal, showToast]);

  return (
    <MeiStoreContext.Provider
      value={{
        user,
        authLoading,
        dataLoading,
        syncingCloud,
        hasLocalPendingSync,
        authModalOpen,
        setAuthModalOpen,
        privacyModalOpen,
        setPrivacyModalOpen,
        profile,
        clients,
        catalog,
        invoices,
        dasGuides,
        auditLogs,
        toastMessage,
        showToast,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshAuthUser,
        signOut,
        syncLocalToCloud,
        saveMeiProfile,
        upsertClient,
        deleteClient,
        upsertCatalogItem,
        deleteCatalogItem,
        emitOrSaveInvoice,
        cancelInvoice,
        deleteDraftInvoice,
        toggleDasStatus,
        recordAuditLog,
        exportAllUserDataJson,
        downloadAllXmlArchive,
        deleteAllUserData,
        loadSampleWorkspace,
      }}
    >
      {children}
    </MeiStoreContext.Provider>
  );
}

export function useMeiStore() {
  const ctx = useContext(MeiStoreContext);
  if (!ctx) throw new Error('useMeiStore must be used within MeiStoreProvider');
  return ctx;
}
