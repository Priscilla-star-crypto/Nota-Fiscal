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
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '@/lib/firebase';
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

interface LocalWorkspaceState {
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

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function mapFirebaseAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Login por e-mail/senha ainda não ativado no Firebase Console (Authentication > Sign-in method). Use o Google ou ative o provedor.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'Este e-mail já está cadastrado. Tente entrar ou recuperar sua senha.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password') || msg.includes('auth/user-not-found')) {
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

export function MeiStoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(true);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  const [cloudProfile, setCloudProfile] = useState<MeiProfile | null>(null);
  const [cloudClients, setCloudClients] = useState<ClientRecord[]>([]);
  const [cloudCatalog, setCloudCatalog] = useState<CatalogItemRecord[]>([]);
  const [cloudInvoices, setCloudInvoices] = useState<InvoiceRecord[]>([]);
  const [cloudDasGuides, setCloudDasGuides] = useState<DasGuideRecord[]>([]);
  const [cloudAuditLogs, setCloudAuditLogs] = useState<AuditLogRecord[]>([]);

  const [localSnapshot, setLocalSnapshot] = useState<LocalWorkspaceState>({
    profile: null,
    clients: [],
    catalog: [],
    invoices: [],
    dasGuides: [],
    auditLogs: [],
  });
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

  const persistLocal = useCallback((next: LocalWorkspaceState) => {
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
    testFirestoreConnection();
    const timer = window.setTimeout(() => {
      try {
        const raw =
          window.localStorage.getItem(LOCAL_STORAGE_KEY) ||
          window.localStorage.getItem('notamei_workspace_v1');
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<LocalWorkspaceState>;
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
    });
    return () => {
      window.clearTimeout(timer);
      unsub();
    };
  }, []);

  // Sync Firestore only when authenticated and email is verified
  useEffect(() => {
    if (authLoading || !user || !user.emailVerified) return;

    const uid = user.uid;

    const profilePath = `users/${uid}/profile/mei`;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid, 'profile', 'mei'),
      (snap) => {
        setCloudProfile(snap.exists() ? (snap.data() as MeiProfile) : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, profilePath)
    );

    const clientsPath = `users/${uid}/clients`;
    const unsubClients = onSnapshot(
      query(collection(db, 'users', uid, 'clients'), where('ownerId', '==', uid)),
      (snap) => {
        const list: ClientRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<ClientRecord, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => a.nomeRazaoSocial.localeCompare(b.nomeRazaoSocial, 'pt-BR'));
        setCloudClients(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, clientsPath)
    );

    const catalogPath = `users/${uid}/catalog`;
    const unsubCatalog = onSnapshot(
      query(collection(db, 'users', uid, 'catalog'), where('ownerId', '==', uid)),
      (snap) => {
        const list: CatalogItemRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<CatalogItemRecord, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
        setCloudCatalog(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, catalogPath)
    );

    const invoicesPath = `users/${uid}/invoices`;
    const unsubInvoices = onSnapshot(
      query(collection(db, 'users', uid, 'invoices'), where('ownerId', '==', uid)),
      (snap) => {
        const list: InvoiceRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<InvoiceRecord, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => (b.dataEmissao || '').localeCompare(a.dataEmissao || ''));
        setCloudInvoices(list);
        setDataLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, invoicesPath)
    );

    const dasPath = `users/${uid}/das`;
    const unsubDas = onSnapshot(
      query(collection(db, 'users', uid, 'das'), where('ownerId', '==', uid)),
      (snap) => {
        const list: DasGuideRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<DasGuideRecord, 'id'>),
          id: d.id,
        }));
        setCloudDasGuides(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, dasPath)
    );

    const auditPath = `users/${uid}/auditLogs`;
    const unsubAudit = onSnapshot(
      query(collection(db, 'users', uid, 'auditLogs'), where('ownerId', '==', uid)),
      (snap) => {
        const list: AuditLogRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<AuditLogRecord, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
        setCloudAuditLogs(list.slice(0, 50));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, auditPath)
    );

    return () => {
      unsubProfile();
      unsubClients();
      unsubCatalog();
      unsubInvoices();
      unsubDas();
      unsubAudit();
    };
  }, [user, authLoading]);

  const isCloudSynced = Boolean(user && user.emailVerified);
  const profile = isCloudSynced ? cloudProfile : localSnapshot.profile;
  const clients = isCloudSynced ? cloudClients : localSnapshot.clients;
  const catalog = isCloudSynced ? cloudCatalog : localSnapshot.catalog;
  const invoices = isCloudSynced ? cloudInvoices : localSnapshot.invoices;
  const dasGuides = isCloudSynced ? cloudDasGuides : localSnapshot.dasGuides;
  const auditLogs = isCloudSynced ? cloudAuditLogs : localSnapshot.auditLogs;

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

      if (!user || !user.emailVerified) {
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

      const path = `users/${user.uid}/auditLogs/${logId}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'auditLogs', logId), {
          ownerId: user.uid,
          acao: cleanAcao,
          recurso: cleanRecurso,
          detalhes: cleanDetalhes,
          ambiente,
          criadoEm: nowIso,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, profile?.fiscalAmbiente]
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
          showToast('Entre na sua caixa de entrada para confirmar o e-mail antes da sincronização.', 'info');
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
    setUser(auth.currentUser ? { ...auth.currentUser } : null);
    if (auth.currentUser?.emailVerified) {
      showToast('E-mail verificado! Sincronização em nuvem liberada.', 'success');
    } else {
      showToast('O link de confirmação ainda não foi clicado.', 'info');
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    showToast('Sessão encerrada.', 'info');
  }, [showToast]);

  const syncLocalToCloud = useCallback(async () => {
    if (!user || !user.emailVerified) return;
    setSyncingCloud(true);
    const uid = user.uid;
    try {
      const batch = writeBatch(db);

      if (localSnapshot.profile && !profile) {
        const p = localSnapshot.profile;
        batch.set(doc(db, 'users', uid, 'profile', 'mei'), {
          ownerId: uid,
          cnpj: cleanDigits(p.cnpj).slice(0, 14),
          razaoSocial: p.razaoSocial.slice(0, 160),
          nomeFantasia: (p.nomeFantasia || '').slice(0, 120),
          inscricaoMunicipal: (p.inscricaoMunicipal || '').slice(0, 30),
          cnaePrincipal: (p.cnaePrincipal || '').slice(0, 20),
          atividadeDescricao: (p.atividadeDescricao || '').slice(0, 200),
          municipio: p.municipio.slice(0, 100),
          uf: p.uf.toUpperCase().slice(0, 2),
          codigoMunicipioIbge: cleanDigits(p.codigoMunicipioIbge || '3550308').padStart(7, '0').slice(0, 7),
          cep: (p.cep || '').slice(0, 9),
          logradouro: (p.logradouro || '').slice(0, 160),
          numero: (p.numero || '').slice(0, 20),
          bairro: (p.bairro || '').slice(0, 100),
          email: (p.email || '').slice(0, 160),
          telefone: (p.telefone || '').slice(0, 25),
          enquadramento: p.enquadramento,
          mesAberturaAno: p.mesAberturaAno || 1,
          proximoNumeroNfse: p.proximoNumeroNfse || 1,
          fiscalAmbiente: p.fiscalAmbiente || 'homologacao',
          fiscalProvedor: p.fiscalProvedor || 'sandbox_homologacao',
          certificadoA1Configurado: Boolean(p.certificadoA1Configurado),
          certificadoA1Titular: (p.certificadoA1Titular || '').slice(0, 100),
          certificadoA1Validade: (p.certificadoA1Validade || '').slice(0, 20),
          lgpdConsentimentoEm: (p.lgpdConsentimentoEm || new Date().toISOString()).slice(0, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const c of localSnapshot.clients) {
        const safeId = c.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
        batch.set(doc(db, 'users', uid, 'clients', safeId), {
          ownerId: uid,
          tipoDocumento: c.tipoDocumento,
          documento: cleanDigits(c.documento).slice(0, 14),
          nomeRazaoSocial: c.nomeRazaoSocial.slice(0, 160),
          nomeFantasia: (c.nomeFantasia || '').slice(0, 120),
          email: (c.email || '').slice(0, 160),
          telefone: (c.telefone || '').slice(0, 25),
          cep: (c.cep || '').slice(0, 9),
          logradouro: (c.logradouro || '').slice(0, 160),
          numero: (c.numero || '').slice(0, 20),
          complemento: (c.complemento || '').slice(0, 80),
          bairro: (c.bairro || '').slice(0, 100),
          municipio: (c.municipio || '').slice(0, 100),
          uf: (c.uf || '').toUpperCase().slice(0, 2),
          codigoMunicipioIbge: (c.codigoMunicipioIbge || '').slice(0, 7),
          ultimoServicoDescricao: (c.ultimoServicoDescricao || '').slice(0, 500),
          ultimoCodigoLc116: (c.ultimoCodigoLc116 || '').slice(0, 10),
          ultimoValor: Number(c.ultimoValor) || 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const item of localSnapshot.catalog) {
        const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
        batch.set(doc(db, 'users', uid, 'catalog', safeId), {
          ownerId: uid,
          tipoItem: item.tipoItem,
          titulo: item.titulo.slice(0, 120),
          descricao: (item.descricao || '').slice(0, 1000),
          valorPadrao: Math.max(0, Number(item.valorPadrao) || 0),
          cnaeRelacionado: (item.cnaeRelacionado || '').slice(0, 20),
          codigoLc116: (item.codigoLc116 || '').slice(0, 10),
          codigoNbs: (item.codigoNbs || '').slice(0, 20),
          codigoNcm: (item.codigoNcm || '').slice(0, 12),
          cfop: (item.cfop || '').slice(0, 10),
          csosn: (item.csosn || '').slice(0, 10),
          aliquotaIss: Math.min(5, Math.max(0, Number(item.aliquotaIss) || 0)),
          cIndOpSugerido: (item.cIndOpSugerido || '100301').slice(0, 10),
          cClassTribSugerido: (item.cClassTribSugerido || '000001').slice(0, 10),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const inv of localSnapshot.invoices) {
        if (inv.status === 'cancelled') continue;
        const safeId = inv.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
        batch.set(doc(db, 'users', uid, 'invoices', safeId), {
          ownerId: uid,
          numeroNfse: inv.numeroNfse,
          serieDps: inv.serieDps || '1',
          numeroDps: inv.numeroDps || 1,
          chaveAcesso: (inv.chaveAcesso || '').slice(0, 60),
          codigoVerificacao: (inv.codigoVerificacao || '').slice(0, 20),
          status: inv.status,
          tipoDocumentoFiscal: inv.tipoDocumentoFiscal || 'NFSe',
          ambiente: inv.ambiente || 'homologacao',
          provedorFiscal: inv.provedorFiscal || 'sandbox_homologacao',
          competencia: inv.competencia,
          dataEmissao: inv.dataEmissao.slice(0, 40),
          tomadorId: (inv.tomadorId || '').slice(0, 128),
          tomadorTipoDoc: inv.tomadorTipoDoc,
          tomadorDocumento: cleanDigits(inv.tomadorDocumento).slice(0, 14),
          tomadorNome: inv.tomadorNome.slice(0, 160),
          tomadorEmail: (inv.tomadorEmail || '').slice(0, 160),
          tomadorEndereco: (inv.tomadorEndereco || '').slice(0, 240),
          tomadorMunicipio: (inv.tomadorMunicipio || '').slice(0, 100),
          tomadorUf: (inv.tomadorUf || '').toUpperCase().slice(0, 2),
          codigoLc116: inv.codigoLc116.slice(0, 10),
          codigoNbs: (inv.codigoNbs || '').slice(0, 20),
          atividadeTitulo: (inv.atividadeTitulo || '').slice(0, 160),
          discriminacao: inv.discriminacao.slice(0, 2000),
          valorServicos: inv.valorServicos,
          descontoIncondicionado: inv.descontoIncondicionado,
          aliquotaIss: inv.aliquotaIss,
          issRetido: inv.issRetido,
          inssRetido: inv.inssRetido,
          valorIssRetido: inv.valorIssRetido,
          valorInssRetido: inv.valorInssRetido,
          valorLiquido: inv.valorLiquido,
          ibsCbsModo: inv.ibsCbsModo || 'dispensado_mei',
          finNFSe: inv.finNFSe || '0',
          cIndOp: (inv.cIndOp || '100301').slice(0, 10),
          cstIbsCbs: (inv.cstIbsCbs || '410').slice(0, 6),
          cClassTrib: (inv.cClassTrib || '410001').slice(0, 10),
          aliquotaIbs: Number(inv.aliquotaIbs) || 0,
          aliquotaCbs: Number(inv.aliquotaCbs) || 0,
          valorIbs: Number(inv.valorIbs) || 0,
          valorCbs: Number(inv.valorCbs) || 0,
          erroCodigo: (inv.erroCodigo || '').slice(0, 40),
          erroMensagemOriginal: (inv.erroMensagemOriginal || '').slice(0, 500),
          erroTraduzido: (inv.erroTraduzido || '').slice(0, 500),
          erroSugestao: (inv.erroSugestao || '').slice(0, 500),
          xmlRetencaoAte: (inv.xmlRetencaoAte || '').slice(0, 20),
          xmlHashSha256: (inv.xmlHashSha256 || '').slice(0, 128),
          cancelamentoMotivo: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const das of localSnapshot.dasGuides) {
        const safeId = das.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
        batch.set(doc(db, 'users', uid, 'das', safeId), {
          ownerId: uid,
          competencia: das.competencia,
          ano: das.ano,
          mes: das.mes,
          valor: das.valor,
          vencimento: das.vencimento,
          status: das.status,
          dataPagamento: das.dataPagamento || '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      persistLocal({
        profile: null,
        clients: [],
        catalog: [],
        invoices: [],
        dasGuides: [],
        auditLogs: [],
      });
      await recordAuditLog('SINCRONIZAR_NUVEM', 'workspace', 'Dados locais importados para conta autenticada');
      showToast('Dados locais importados para sua conta com sucesso!', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    } finally {
      setSyncingCloud(false);
    }
  }, [user, localSnapshot, profile, persistLocal, recordAuditLog, showToast]);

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

      const path = `users/${user.uid}/profile/mei`;
      const ref = doc(db, 'users', user.uid, 'profile', 'mei');
      try {
        if (profile) {
          await updateDoc(ref, {
            cnpj: normalized.cnpj,
            razaoSocial: normalized.razaoSocial,
            nomeFantasia: normalized.nomeFantasia,
            inscricaoMunicipal: normalized.inscricaoMunicipal,
            cnaePrincipal: normalized.cnaePrincipal,
            atividadeDescricao: normalized.atividadeDescricao,
            municipio: normalized.municipio,
            uf: normalized.uf,
            codigoMunicipioIbge: normalized.codigoMunicipioIbge,
            cep: normalized.cep,
            logradouro: normalized.logradouro,
            numero: normalized.numero,
            bairro: normalized.bairro,
            email: normalized.email,
            telefone: normalized.telefone,
            enquadramento: normalized.enquadramento,
            mesAberturaAno: normalized.mesAberturaAno,
            proximoNumeroNfse: normalized.proximoNumeroNfse,
            fiscalAmbiente: normalized.fiscalAmbiente,
            fiscalProvedor: normalized.fiscalProvedor,
            certificadoA1Configurado: normalized.certificadoA1Configurado,
            certificadoA1Titular: normalized.certificadoA1Titular,
            certificadoA1Validade: normalized.certificadoA1Validade,
            lgpdConsentimentoEm: normalized.lgpdConsentimentoEm,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...normalized,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await recordAuditLog(
          'ATUALIZAR_PERFIL',
          'MeiProfile',
          `CNPJ ${normalized.cnpj} · Ambiente ${normalized.fiscalAmbiente}`
        );
        showToast('Dados do seu MEI atualizados na nuvem.', 'success');
      } catch (err) {
        handleFirestoreError(err, profile ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [isCloudSynced, user, profile, localSnapshot, persistLocal, recordAuditLog, showToast]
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

      const path = `users/${user.uid}/clients/${clientId}`;
      const ref = doc(db, 'users', user.uid, 'clients', clientId);
      const exists = clients.some((c) => c.id === clientId);
      try {
        if (exists) {
          await updateDoc(ref, {
            tipoDocumento: normalized.tipoDocumento,
            documento: normalized.documento,
            nomeRazaoSocial: normalized.nomeRazaoSocial,
            nomeFantasia: normalized.nomeFantasia,
            email: normalized.email,
            telefone: normalized.telefone,
            cep: normalized.cep,
            logradouro: normalized.logradouro,
            numero: normalized.numero,
            complemento: normalized.complemento,
            bairro: normalized.bairro,
            municipio: normalized.municipio,
            uf: normalized.uf,
            codigoMunicipioIbge: normalized.codigoMunicipioIbge,
            ultimoServicoDescricao: normalized.ultimoServicoDescricao,
            ultimoCodigoLc116: normalized.ultimoCodigoLc116,
            ultimoValor: normalized.ultimoValor,
            updatedAt: serverTimestamp(),
          });
        } else {
          const { id: _ignored, ...payload } = normalized;
          void _ignored;
          await setDoc(ref, {
            ...payload,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        showToast(exists ? 'Tomador atualizado.' : 'Tomador salvo na sua base.', 'success');
        return normalized;
      } catch (err) {
        handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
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

      const path = `users/${user.uid}/clients/${clientId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'clients', clientId));
        showToast('Tomador removido.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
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

      const path = `users/${user.uid}/catalog/${itemId}`;
      const ref = doc(db, 'users', user.uid, 'catalog', itemId);
      const exists = catalog.some((i) => i.id === itemId);
      try {
        if (exists) {
          await updateDoc(ref, {
            tipoItem: normalized.tipoItem,
            titulo: normalized.titulo,
            descricao: normalized.descricao,
            valorPadrao: normalized.valorPadrao,
            cnaeRelacionado: normalized.cnaeRelacionado,
            codigoLc116: normalized.codigoLc116,
            codigoNbs: normalized.codigoNbs,
            codigoNcm: normalized.codigoNcm,
            cfop: normalized.cfop,
            csosn: normalized.csosn,
            aliquotaIss: normalized.aliquotaIss,
            cIndOpSugerido: normalized.cIndOpSugerido,
            cClassTribSugerido: normalized.cClassTribSugerido,
            updatedAt: serverTimestamp(),
          });
        } else {
          const { id: _ignored, ...payload } = normalized;
          void _ignored;
          await setDoc(ref, {
            ...payload,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        showToast(exists ? 'Favorito atualizado.' : 'Favorito salvo na nuvem.', 'success');
        return normalized;
      } catch (err) {
        handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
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

      const path = `users/${user.uid}/catalog/${itemId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'catalog', itemId));
        showToast('Item removido dos favoritos.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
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

      const nextNum = profile?.proximoNumeroNfse || invoices.filter((i) => i.numeroNfse > 0).length + 1;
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
              erroMensagemOriginal: (adapterRes.errorRawMessage || 'Falha de transmissão').slice(0, 500),
              erroTraduzido: (
                adapterRes.errorTranslated ||
                'O órgão emissor recusou a transmissão desta nota.'
              ).slice(0, 500),
              erroSugestao: (
                adapterRes.errorSuggestion ||
                'Revise os dados cadastrais e tente reenviar.'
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
          showToast(`${record.tipoDocumentoFiscal} Nº ${String(record.numeroNfse).padStart(4, '0')} autorizada (${ambiente})!`, 'success');
        }
        return record;
      }

      const path = `users/${user.uid}/invoices/${invoiceId}`;
      const invRef = doc(db, 'users', user.uid, 'invoices', invoiceId);
      const isEditingExisting = Boolean(input.draftId && invoices.some((i) => i.id === input.draftId));

      try {
        const { id: _ignored, ...payload } = record;
        void _ignored;

        if (isEditingExisting) {
          await updateDoc(invRef, {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(invRef, {
            ...payload,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (record.status === 'authorized' && profile) {
          await updateDoc(doc(db, 'users', user.uid, 'profile', 'mei'), {
            proximoNumeroNfse: nextNum + 1,
            updatedAt: serverTimestamp(),
          });
        }

        if (
          record.status === 'authorized' &&
          input.tomadorId &&
          clients.some((c) => c.id === input.tomadorId)
        ) {
          await updateDoc(doc(db, 'users', user.uid, 'clients', input.tomadorId), {
            ultimoServicoDescricao: record.discriminacao.slice(0, 500),
            ultimoCodigoLc116: record.codigoLc116,
            ultimoValor: record.valorServicos,
            updatedAt: serverTimestamp(),
          });
        }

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
            `${record.tipoDocumentoFiscal} Nº ${String(record.numeroNfse).padStart(4, '0')} emitida e arquivada (5 anos)!`,
            'success'
          );
        }
        return record;
      } catch (err) {
        handleFirestoreError(
          err,
          isEditingExisting ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    },
    [isCloudSynced, user, profile, invoices, clients, localSnapshot, persistLocal, recordAuditLog, showToast]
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

      const path = `users/${user.uid}/invoices/${invoiceId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'invoices', invoiceId), {
          status: 'cancelled',
          cancelamentoMotivo: cleanMotivo,
          updatedAt: serverTimestamp(),
        });
        await recordAuditLog('CANCELAMENTO_NOTA', 'Invoice', `Nota ${invoiceId} cancelada`);
        showToast('Nota fiscal cancelada definitivamente.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [isCloudSynced, user, localSnapshot, persistLocal, recordAuditLog, showToast]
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

      const path = `users/${user.uid}/invoices/${invoiceId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'invoices', invoiceId));
        showToast('Registro excluído.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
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

      const path = `users/${user.uid}/das/${competencia}`;
      const ref = doc(db, 'users', user.uid, 'das', competencia);
      try {
        if (existing) {
          await updateDoc(ref, {
            status: newStatus,
            dataPagamento,
            valor: existing.valor || dasCalc.total,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId: user.uid,
            competencia,
            ano,
            mes,
            valor: dasCalc.total,
            vencimento,
            status: newStatus,
            dataPagamento,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        showToast(
          newStatus === 'paid' ? `DAS ${competencia} marcado como pago.` : `DAS ${competencia} reaberto.`,
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [isCloudSynced, user, dasGuides, profile, localSnapshot, persistLocal, showToast]
  );

  const exportAllUserDataJson = useCallback(async () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      lgpdNotice: 'Exportação de dados pessoais e fiscais conforme Art. 18, V da LGPD (Lei 13.709/2018).',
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
    await recordAuditLog('LGPD_EXPORTACAO', 'Usuario', 'Exportação JSON completa solicitada pelo titular');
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
    await recordAuditLog('ARQUIVO_XML_5ANOS', 'Invoice', `Download pacote com ${records.length} XML(s)`);
    showToast(`Pacote com ${records.length} XML(s) e hashes SHA-256 baixado.`, 'success');
  }, [invoices, profile, recordAuditLog, showToast]);

  const deleteAllUserData = useCallback(async () => {
    if (!isCloudSynced || !user) {
      persistLocal({
        profile: null,
        clients: [],
        catalog: [],
        invoices: [],
        dasGuides: [],
        auditLogs: [],
      });
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(LOCAL_STORAGE_KEY);
        window.localStorage.removeItem('notamei_workspace_v1');
      }
      showToast('Dados locais excluídos conforme solicitação LGPD.', 'info');
      return;
    }

    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      if (profile) batch.delete(doc(db, 'users', uid, 'profile', 'mei'));
      for (const c of clients) batch.delete(doc(db, 'users', uid, 'clients', c.id));
      for (const item of catalog) batch.delete(doc(db, 'users', uid, 'catalog', item.id));
      for (const das of dasGuides) batch.delete(doc(db, 'users', uid, 'das', das.id));
      for (const inv of invoices) {
        if (inv.status === 'draft' || inv.status === 'error') {
          batch.delete(doc(db, 'users', uid, 'invoices', inv.id));
        }
      }
      for (const log of auditLogs) batch.delete(doc(db, 'users', uid, 'auditLogs', log.id));
      await batch.commit();
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(LOCAL_STORAGE_KEY);
      }
      showToast(
        'Dados pessoais cadastrais excluídos (LGPD). XMLs de notas autorizadas permanecem protegidos pelo prazo legal de 5 anos.',
        'info'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  }, [isCloudSynced, user, profile, clients, catalog, dasGuides, invoices, auditLogs, persistLocal, showToast]);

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

    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', uid, 'profile', 'mei'), {
        ...sampleProfile,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      for (const c of sampleClients) {
        const { id, ...rest } = c;
        batch.set(doc(db, 'users', uid, 'clients', id), {
          ...rest,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const item of sampleCatalog) {
        const { id, ...rest } = item;
        batch.set(doc(db, 'users', uid, 'catalog', id), {
          ...rest,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const inv of sampleInvoices) {
        const { id, ...rest } = inv;
        batch.set(doc(db, 'users', uid, 'invoices', id), {
          ...rest,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await recordAuditLog('AMBIENTE_DEMO_CARREGADO', 'Workspace', 'Dados de exemplo gravados na nuvem');
      showToast('Dados de demonstração salvos na sua conta.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  }, [isCloudSynced, user, persistLocal, recordAuditLog, showToast]);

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
