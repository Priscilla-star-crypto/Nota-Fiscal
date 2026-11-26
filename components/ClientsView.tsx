'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Building2,
  MapPin,
  Trash2,
  Edit3,
  FilePlus2,
  Loader2,
  X,
  Users,
  Sparkles,
  Package,
  Briefcase,
} from 'lucide-react';
import {
  CatalogItemRecord,
  CatalogItemType,
  ClientRecord,
  DocumentType,
  MEI_SERVICE_CATALOG,
  cleanDigits,
  formatCEP,
  formatCurrencyBRL,
  formatDocument,
  getInitials,
  maskDocument,
  suggestFiscalCodesFromCnae,
  validateCNPJ,
  validateCPF,
} from '@/lib/fiscal';
import { useMeiStore } from '@/lib/store';

interface ClientsViewProps {
  onEmitForClient: (client: ClientRecord) => void;
  onUseFavoriteInEmitir?: () => void;
}

type CadastroSubTab = 'clientes' | 'favoritos';

export function ClientsView({ onEmitForClient, onUseFavoriteInEmitir }: ClientsViewProps) {
  const {
    profile,
    clients,
    catalog,
    upsertClient,
    deleteClient,
    upsertCatalogItem,
    deleteCatalogItem,
    showToast,
  } = useMeiStore();

  const [subTab, setSubTab] = useState<CadastroSubTab>('clientes');

  // --- Estado Clientes ---
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  const [tipoDoc, setTipoDoc] = useState<DocumentType>('CNPJ');
  const [documento, setDocumento] = useState('');
  const [nomeRazaoSocial, setNomeRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cep, setCep] = useState('');
  const [logradouro, setLogradouro] = useState('');
  const [numero, setNumero] = useState('');
  const [complemento, setComplemento] = useState('');
  const [bairro, setBairro] = useState('');
  const [municipio, setMunicipio] = useState('');
  const [uf, setUf] = useState('');
  const [codigoIbge, setCodigoIbge] = useState('');

  const [lookingUpCnpj, setLookingUpCnpj] = useState(false);
  const [lookingUpCep, setLookingUpCep] = useState(false);
  const [saving, setSaving] = useState(false);

  // --- Estado Favoritos (Serviços / Mercadorias) ---
  const [favSearch, setFavSearch] = useState('');
  const [favModalOpen, setFavModalOpen] = useState(false);
  const [editingFavId, setEditingFavId] = useState<string | undefined>(undefined);
  const [tipoItem, setTipoItem] = useState<CatalogItemType>('servico');
  const [favTitulo, setFavTitulo] = useState('');
  const [favDescricao, setFavDescricao] = useState('');
  const [favValorInput, setFavValorInput] = useState('500,00');
  const [favCnae, setFavCnae] = useState(profile?.cnaePrincipal || '');
  const [favLc116, setFavLc116] = useState('01.01');
  const [favNbs, setFavNbs] = useState('1.1502.10.00');
  const [favNcm, setFavNcm] = useState('');
  const [favCfop, setFavCfop] = useState('5102');
  const [favCsosn, setFavCsosn] = useState('102');
  const [favAliqIss, setFavAliqIss] = useState(2);
  const [favCIndOp, setFavCIndOp] = useState('100301');
  const [favCClassTrib, setFavCClassTrib] = useState('000001');
  const [cnaeHint, setCnaeHint] = useState('');
  const [savingFav, setSavingFav] = useState(false);

  const filteredClients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.nomeRazaoSocial.toLowerCase().includes(q) ||
        c.nomeFantasia.toLowerCase().includes(q) ||
        c.documento.includes(cleanDigits(q)) ||
        c.municipio.toLowerCase().includes(q)
    );
  }, [clients, searchTerm]);

  const filteredCatalog = useMemo(() => {
    const q = favSearch.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (i) =>
        i.titulo.toLowerCase().includes(q) ||
        i.descricao.toLowerCase().includes(q) ||
        i.codigoLc116.includes(q) ||
        i.codigoNcm.includes(q)
    );
  }, [catalog, favSearch]);

  const openNewModal = () => {
    setEditingId(undefined);
    setTipoDoc('CNPJ');
    setDocumento('');
    setNomeRazaoSocial('');
    setNomeFantasia('');
    setEmail('');
    setTelefone('');
    setCep('');
    setLogradouro('');
    setNumero('');
    setComplemento('');
    setBairro('');
    setMunicipio('');
    setUf('');
    setCodigoIbge('');
    setModalOpen(true);
  };

  const openEditModal = (c: ClientRecord) => {
    setEditingId(c.id);
    setTipoDoc(c.tipoDocumento);
    setDocumento(formatDocument(c.documento, c.tipoDocumento));
    setNomeRazaoSocial(c.nomeRazaoSocial);
    setNomeFantasia(c.nomeFantasia);
    setEmail(c.email);
    setTelefone(c.telefone);
    setCep(formatCEP(c.cep));
    setLogradouro(c.logradouro);
    setNumero(c.numero);
    setComplemento(c.complemento);
    setBairro(c.bairro);
    setMunicipio(c.municipio);
    setUf(c.uf);
    setCodigoIbge(c.codigoMunicipioIbge);
    setModalOpen(true);
  };

  const handleLookupCnpj = async () => {
    const d = cleanDigits(documento);
    if (!validateCNPJ(d)) {
      showToast('Informe um CNPJ válido com 14 dígitos.', 'error');
      return;
    }
    setLookingUpCnpj(true);
    try {
      const res = await fetch(`/api/cnpj/${d}`);
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'CNPJ não encontrado.', 'error');
        return;
      }
      setNomeRazaoSocial(data.razaoSocial || '');
      setNomeFantasia(data.nomeFantasia || data.razaoSocial || '');
      if (data.email) setEmail(data.email);
      if (data.telefone) setTelefone(data.telefone);
      if (data.cep) setCep(formatCEP(data.cep));
      setLogradouro(data.logradouro || '');
      setNumero(data.numero || '');
      setComplemento(data.complemento || '');
      setBairro(data.bairro || '');
      setMunicipio(data.municipio || '');
      setUf(data.uf || '');
      setCodigoIbge(data.codigoMunicipioIbge || '');
      showToast('Dados preenchidos via Receita Federal!', 'success');
    } catch {
      showToast('Erro ao consultar CNPJ.', 'error');
    } finally {
      setLookingUpCnpj(false);
    }
  };

  const handleLookupCep = async () => {
    const d = cleanDigits(cep);
    if (d.length !== 8) {
      showToast('Informe um CEP válido com 8 dígitos.', 'error');
      return;
    }
    setLookingUpCep(true);
    try {
      const res = await fetch(`/api/cep/${d}`);
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'CEP não encontrado.', 'error');
        return;
      }
      setLogradouro(data.logradouro || logradouro);
      setBairro(data.bairro || bairro);
      setMunicipio(data.municipio || municipio);
      setUf(data.uf || uf);
      setCodigoIbge(data.codigoMunicipioIbge || codigoIbge);
      showToast('Endereço preenchido pelo CEP!', 'success');
    } catch {
      showToast('Falha ao consultar CEP.', 'error');
    } finally {
      setLookingUpCep(false);
    }
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cleanDigits(documento);
    const valid = tipoDoc === 'CNPJ' ? validateCNPJ(digits) : validateCPF(digits);
    if (!valid) {
      showToast(`${tipoDoc} inválido. Confira os dígitos.`, 'error');
      return;
    }
    if (nomeRazaoSocial.trim().length < 2) {
      showToast('Informe o nome ou razão social.', 'error');
      return;
    }

    setSaving(true);
    try {
      const existing = editingId ? clients.find((c) => c.id === editingId) : undefined;
      await upsertClient({
        id: editingId,
        tipoDocumento: tipoDoc,
        documento: digits,
        nomeRazaoSocial,
        nomeFantasia: nomeFantasia || nomeRazaoSocial,
        email,
        telefone,
        cep: cleanDigits(cep),
        logradouro,
        numero,
        complemento,
        bairro,
        municipio,
        uf,
        codigoMunicipioIbge: codigoIbge,
        ultimoServicoDescricao: existing?.ultimoServicoDescricao || '',
        ultimoCodigoLc116: existing?.ultimoCodigoLc116 || '',
        ultimoValor: existing?.ultimoValor || 0,
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  // --- Handlers Favoritos ---
  const openNewFavorite = (defaultType: CatalogItemType = 'servico') => {
    const baseCnae = profile?.cnaePrincipal || '';
    const sug = suggestFiscalCodesFromCnae(baseCnae, defaultType);
    setEditingFavId(undefined);
    setTipoItem(defaultType);
    setFavTitulo('');
    setFavDescricao('');
    setFavValorInput('500,00');
    setFavCnae(baseCnae);
    setFavLc116(sug.codigoLc116 || '01.01');
    setFavNbs(sug.codigoNbs || '1.1502.10.00');
    setFavNcm(sug.codigoNcm || '');
    setFavCfop(sug.cfop || '5102');
    setFavCsosn(sug.csosn || '102');
    setFavAliqIss(2);
    setFavCIndOp(sug.cIndOpSugerido);
    setFavCClassTrib(sug.cClassTribSugerido);
    setCnaeHint(sug.justificativa);
    setFavModalOpen(true);
  };

  const openEditFavorite = (item: CatalogItemRecord) => {
    setEditingFavId(item.id);
    setTipoItem(item.tipoItem);
    setFavTitulo(item.titulo);
    setFavDescricao(item.descricao);
    setFavValorInput(item.valorPadrao.toFixed(2).replace('.', ','));
    setFavCnae(item.cnaeRelacionado || profile?.cnaePrincipal || '');
    setFavLc116(item.codigoLc116);
    setFavNbs(item.codigoNbs);
    setFavNcm(item.codigoNcm);
    setFavCfop(item.cfop);
    setFavCsosn(item.csosn);
    setFavAliqIss(item.aliquotaIss);
    setFavCIndOp(item.cIndOpSugerido || '100301');
    setFavCClassTrib(item.cClassTribSugerido || '000001');
    setCnaeHint('');
    setFavModalOpen(true);
  };

  const handleSuggestByCnae = (overrideType?: CatalogItemType) => {
    const targetType = overrideType || tipoItem;
    const cnaeToUse = favCnae || profile?.cnaePrincipal || '';
    const sug = suggestFiscalCodesFromCnae(cnaeToUse, targetType);
    if (targetType === 'servico') {
      setFavLc116(sug.codigoLc116);
      setFavNbs(sug.codigoNbs);
      setFavNcm('');
      setFavCfop('');
      setFavCsosn('');
    } else {
      setFavNcm(sug.codigoNcm);
      setFavCfop(sug.cfop);
      setFavCsosn(sug.csosn);
      setFavLc116('');
      setFavNbs('');
    }
    setFavCIndOp(sug.cIndOpSugerido);
    setFavCClassTrib(sug.cClassTribSugerido);
    setCnaeHint(sug.justificativa);
    showToast('Códigos fiscais sugeridos a partir do CNAE!', 'success');
  };

  const handleSaveFavorite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (favTitulo.trim().length < 2) {
      showToast('Informe um título para o serviço ou produto.', 'error');
      return;
    }
    const parsedVal = parseFloat(favValorInput.replace(/[^\d,]/g, '').replace(',', '.')) || 0;
    setSavingFav(true);
    try {
      await upsertCatalogItem({
        id: editingFavId,
        tipoItem,
        titulo: favTitulo,
        descricao: favDescricao || favTitulo,
        valorPadrao: parsedVal,
        cnaeRelacionado: favCnae,
        codigoLc116: tipoItem === 'servico' ? favLc116 : '',
        codigoNbs: tipoItem === 'servico' ? favNbs : '',
        codigoNcm: tipoItem === 'mercadoria' ? cleanDigits(favNcm) : '',
        cfop: tipoItem === 'mercadoria' ? cleanDigits(favCfop) : '',
        csosn: tipoItem === 'mercadoria' ? cleanDigits(favCsosn) : '',
        aliquotaIss: favAliqIss,
        cIndOpSugerido: favCIndOp,
        cClassTribSugerido: favCClassTrib,
      });
      setFavModalOpen(false);
    } finally {
      setSavingFav(false);
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-8">
      {/* Cabeçalho + Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#0b1c30]">
            {subTab === 'clientes' ? 'Tomadores de Serviço' : 'Serviços e Produtos Favoritos'}
          </h1>
          <p className="text-sm text-[#545f73] mt-1">
            {subTab === 'clientes'
              ? 'Cadastre clientes com consulta real de CNPJ e CEP para emitir notas em segundos'
              : 'Salve descrições, preços padrão e códigos fiscais sugeridos automaticamente pelo CNAE'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => (subTab === 'clientes' ? openNewModal() : openNewFavorite('servico'))}
          className="h-12 px-5 rounded-2xl bg-[#006948] hover:bg-[#005137] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {subTab === 'clientes' ? 'Novo Tomador' : 'Novo Favorito'}
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200 shadow-xs">
        <button
          type="button"
          onClick={() => setSubTab('clientes')}
          className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            subTab === 'clientes'
              ? 'bg-[#0b1c30] text-white'
              : 'text-[#545f73] hover:text-[#0b1c30]'
          }`}
        >
          <Users className="w-4 h-4" />
          Tomadores ({clients.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('favoritos')}
          className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            subTab === 'favoritos'
              ? 'bg-[#0b1c30] text-white'
              : 'text-[#545f73] hover:text-[#0b1c30]'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          Serviços e Produtos ({catalog.length})
        </button>
      </div>

      {/* ABA 1: TOMADORES */}
      {subTab === 'clientes' && (
        <>
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#545f73] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Buscar clientes"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nome, razão social, CPF ou CNPJ..."
              className="w-full h-12 pl-11 pr-4 rounded-xl bg-white border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
            />
          </div>

          {filteredClients.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)]">
              <div className="w-12 h-12 rounded-2xl bg-[#eff4ff] text-[#0b1c30] flex items-center justify-center mx-auto mb-3">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#0b1c30]">
                {clients.length === 0 ? 'Nenhum tomador cadastrado' : 'Nenhum resultado encontrado'}
              </h3>
              <p className="text-sm text-[#545f73] mt-1 max-w-md mx-auto">
                {clients.length === 0
                  ? 'Adicione seus clientes recorrentes usando o CNPJ para preencher endereço e razão social automaticamente.'
                  : 'Tente buscar por outro nome ou documento.'}
              </p>
              {clients.length === 0 && (
                <button
                  type="button"
                  onClick={openNewModal}
                  className="mt-5 h-11 px-5 rounded-xl bg-[#006948] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar primeiro cliente
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredClients.map((c) => (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-[#e5eeff] text-[#0b1c30] font-bold text-xs flex items-center justify-center shrink-0">
                          {getInitials(c.nomeRazaoSocial)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#0b1c30] truncate">
                            {c.nomeFantasia || c.nomeRazaoSocial}
                          </h3>
                          <p className="text-xs font-mono text-[#545f73]">
                            {maskDocument(c.documento, c.tipoDocumento)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          aria-label={`Editar ${c.nomeRazaoSocial}`}
                          className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#545f73] hover:bg-slate-100 hover:text-[#0b1c30] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteClient(c.id)}
                          aria-label={`Excluir ${c.nomeRazaoSocial}`}
                          className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#545f73] hover:bg-rose-50 hover:text-[#ba1a1a] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="text-xs text-[#545f73] space-y-1">
                      <p className="truncate">{c.nomeRazaoSocial}</p>
                      {(c.municipio || c.uf) && (
                        <p>
                          {c.municipio}
                          {c.uf ? `/${c.uf}` : ''}
                          {c.email ? ` · ${c.email}` : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="text-xs text-[#545f73] tabular-nums">
                      {c.ultimoValor > 0 ? (
                        <>
                          Última: <strong className="text-[#0b1c30]">{formatCurrencyBRL(c.ultimoValor)}</strong>
                        </>
                      ) : (
                        'Sem emissões ainda'
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onEmitForClient(c)}
                      className="h-10 px-3.5 rounded-xl bg-[#ECFDF5] hover:bg-[#DEF7EC] text-[#006948] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      Emitir Nota
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ABA 2: SERVIÇOS E PRODUTOS FAVORITOS */}
      {subTab === 'favoritos' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#545f73] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Buscar serviços ou produtos favoritos"
                value={favSearch}
                onChange={(e) => setFavSearch(e.target.value)}
                placeholder="Buscar por nome, descrição, LC 116 ou NCM..."
                className="w-full h-12 pl-11 pr-4 rounded-xl bg-white border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
              />
            </div>

            {profile?.cnaePrincipal && (
              <p className="text-xs text-[#545f73]">
                CNAE do seu MEI:{' '}
                <strong className="font-mono text-[#0b1c30]">{profile.cnaePrincipal}</strong>
              </p>
            )}
          </div>

          {filteredCatalog.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)]">
              <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#006948] flex items-center justify-center mx-auto mb-3">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#0b1c30]">
                {catalog.length === 0
                  ? 'Nenhum serviço ou produto favorito salvo'
                  : 'Nenhum item encontrado'}
              </h3>
              <p className="text-sm text-[#545f73] mt-1 max-w-md mx-auto">
                Cadastre o que você mais vende ou presta para preencher preço, descrição e códigos
                fiscais com 1 clique na hora de emitir a nota.
              </p>
              {catalog.length === 0 && (
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => openNewFavorite('servico')}
                    className="h-11 px-5 rounded-xl bg-[#006948] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Briefcase className="w-4 h-4" />
                    Cadastrar Serviço (NFS-e)
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewFavorite('mercadoria')}
                    className="h-11 px-5 rounded-xl bg-[#eff4ff] text-[#0b1c30] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Package className="w-4 h-4 text-[#006948]" />
                    Cadastrar Produto (NF-e / NFC-e)
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCatalog.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-[0_4px_20px_-2px_rgba(30,41,59,0.05)] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#eff4ff] text-[#0b1c30] flex items-center justify-center shrink-0">
                          {item.tipoItem === 'mercadoria' ? (
                            <Package className="w-4 h-4 text-[#006948]" />
                          ) : (
                            <Briefcase className="w-4 h-4 text-[#006948]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#0b1c30] truncate">
                            {item.titulo}
                          </h3>
                          <p className="text-[11px] font-semibold text-[#545f73]">
                            {item.tipoItem === 'mercadoria'
                              ? `Produto · NCM ${item.codigoNcm || '-'} · CFOP ${item.cfop || '5102'}`
                              : `Serviço · LC 116 ${item.codigoLc116 || '-'} · NBS ${item.codigoNbs || '-'}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditFavorite(item)}
                          aria-label={`Editar ${item.titulo}`}
                          className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#545f73] hover:bg-slate-100 hover:text-[#0b1c30] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCatalogItem(item.id)}
                          aria-label={`Excluir ${item.titulo}`}
                          className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#545f73] hover:bg-rose-50 hover:text-[#ba1a1a] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-[#545f73] line-clamp-2 leading-relaxed">
                      {item.descricao}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#0b1c30] tabular-nums">
                      {formatCurrencyBRL(item.valorPadrao)}
                    </span>
                    {onUseFavoriteInEmitir && (
                      <button
                        type="button"
                        onClick={onUseFavoriteInEmitir}
                        className="h-9 px-3.5 rounded-xl bg-[#ECFDF5] hover:bg-[#DEF7EC] text-[#006948] text-xs font-semibold cursor-pointer"
                      >
                        Usar na emissão
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Modal Cadastro / Edição de Tomador */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-client-title"
          className="fixed inset-0 z-50 bg-[#0b1c30]/55 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-6 overflow-y-auto"
        >
          <div className="bg-white w-full max-w-xl rounded-t-3xl md:rounded-2xl p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <h2 id="modal-client-title" className="text-lg font-bold text-[#0b1c30]">
                {editingId ? 'Editar Tomador' : 'Cadastrar Tomador'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fechar"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#545f73] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClient} className="space-y-4">
              <div className="inline-flex p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setTipoDoc('CNPJ');
                    setDocumento('');
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    tipoDoc === 'CNPJ' ? 'bg-white text-[#0b1c30] shadow-sm' : 'text-[#545f73]'
                  }`}
                >
                  Pessoa Jurídica (CNPJ)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTipoDoc('CPF');
                    setDocumento('');
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    tipoDoc === 'CPF' ? 'bg-white text-[#0b1c30] shadow-sm' : 'text-[#545f73]'
                  }`}
                >
                  Pessoa Física (CPF)
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  aria-label={tipoDoc}
                  value={documento}
                  onChange={(e) => setDocumento(formatDocument(e.target.value, tipoDoc))}
                  placeholder={tipoDoc === 'CNPJ' ? '00.000.000/0001-00' : '000.000.000-00'}
                  className="flex-1 h-12 px-4 rounded-xl border border-slate-200 text-sm font-mono text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                />
                {tipoDoc === 'CNPJ' && (
                  <button
                    type="button"
                    onClick={handleLookupCnpj}
                    disabled={lookingUpCnpj}
                    className="h-12 px-4 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0b1c30] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {lookingUpCnpj ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Building2 className="w-4 h-4 text-[#006948]" />
                    )}
                    Consultar
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#545f73] mb-1">
                    Razão Social / Nome *
                  </label>
                  <input
                    type="text"
                    required
                    value={nomeRazaoSocial}
                    onChange={(e) => setNomeRazaoSocial(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#545f73] mb-1">
                    Nome Fantasia / Apelido
                  </label>
                  <input
                    type="text"
                    value={nomeFantasia}
                    onChange={(e) => setNomeFantasia(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#545f73] mb-1">E-mail</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#545f73] mb-1">
                    Telefone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-6 sm:col-span-5">
                  <label className="block text-xs font-semibold text-[#545f73] mb-1">CEP</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={cep}
                      onChange={(e) => setCep(formatCEP(e.target.value))}
                      placeholder="00000-000"
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                    />
                    <button
                      type="button"
                      onClick={handleLookupCep}
                      disabled={lookingUpCep}
                      aria-label="Buscar CEP"
                      className="h-11 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b1c30] cursor-pointer shrink-0"
                    >
                      {lookingUpCep ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <MapPin className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="col-span-6 sm:col-span-5">
                  <label className="block text-xs font-semibold text-[#545f73] mb-1">
                    Município
                  </label>
                  <input
                    type="text"
                    value={municipio}
                    onChange={(e) => setMunicipio(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                  />
                </div>
                <div className="col-span-12 sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#545f73] mb-1">UF</label>
                  <input
                    type="text"
                    maxLength={2}
                    value={uf}
                    onChange={(e) => setUf(e.target.value.toUpperCase())}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm uppercase text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-8">
                  <label className="block text-xs font-semibold text-[#545f73] mb-1">
                    Logradouro
                  </label>
                  <input
                    type="text"
                    value={logradouro}
                    onChange={(e) => setLogradouro(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                  />
                </div>
                <div className="col-span-4">
                  <label className="block text-xs font-semibold text-[#545f73] mb-1">Número</label>
                  <input
                    type="text"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-12 px-5 rounded-xl text-sm font-semibold text-[#545f73] hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-12 px-6 rounded-xl bg-[#006948] hover:bg-[#005137] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Salvando...' : 'Salvar Tomador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cadastro / Edição de Serviço/Produto Favorito */}
      {favModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-fav-title"
          className="fixed inset-0 z-50 bg-[#0b1c30]/55 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-6 overflow-y-auto"
        >
          <div className="bg-white w-full max-w-xl rounded-t-3xl md:rounded-2xl p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <h2 id="modal-fav-title" className="text-lg font-bold text-[#0b1c30]">
                {editingFavId ? 'Editar Item Favorito' : 'Novo Serviço ou Produto Favorito'}
              </h2>
              <button
                type="button"
                onClick={() => setFavModalOpen(false)}
                aria-label="Fechar"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#545f73] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFavorite} className="space-y-4">
              <div className="inline-flex p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setTipoItem('servico');
                    handleSuggestByCnae('servico');
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    tipoItem === 'servico' ? 'bg-white text-[#0b1c30] shadow-sm' : 'text-[#545f73]'
                  }`}
                >
                  Serviço (NFS-e)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTipoItem('mercadoria');
                    handleSuggestByCnae('mercadoria');
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    tipoItem === 'mercadoria'
                      ? 'bg-white text-[#0b1c30] shadow-sm'
                      : 'text-[#545f73]'
                  }`}
                >
                  Produto / Mercadoria (NF-e/NFC-e)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8">
                  <label className="block text-xs font-semibold text-[#545f73] mb-1">
                    Nome / Título rápido *
                  </label>
                  <input
                    type="text"
                    required
                    value={favTitulo}
                    onChange={(e) => setFavTitulo(e.target.value)}
                    placeholder={
                      tipoItem === 'servico'
                        ? 'Ex: Consultoria Mensal de Marketing'
                        : 'Ex: Camiseta Personalizada Algodão'
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-[#545f73] mb-1">
                    Valor Padrão (R$)
                  </label>
                  <input
                    type="text"
                    value={favValorInput}
                    onChange={(e) => setFavValorInput(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#545f73] mb-1">
                  Descrição que vai impressa na nota
                </label>
                <textarea
                  rows={3}
                  value={favDescricao}
                  onChange={(e) => setFavDescricao(e.target.value)}
                  placeholder="Descreva detalhadamente o serviço ou produto..."
                  className="w-full p-3.5 rounded-xl border border-slate-200 text-sm text-[#0b1c30] focus:outline-none focus:border-[#006948]"
                />
              </div>

              {/* Sugestão automática via CNAE */}
              <div className="rounded-xl bg-[#f8f9ff] border border-slate-200 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-[#0b1c30]">CNAE Base:</label>
                    <input
                      type="text"
                      value={favCnae}
                      onChange={(e) => setFavCnae(e.target.value)}
                      placeholder="Ex: 6201501"
                      className="h-9 w-28 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono text-[#0b1c30]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSuggestByCnae()}
                    className="h-9 px-3 rounded-lg bg-[#ECFDF5] hover:bg-[#DEF7EC] text-[#006948] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Sugerir códigos pelo meu CNAE
                  </button>
                </div>
                {cnaeHint && <p className="text-[11px] text-[#545f73] leading-relaxed">{cnaeHint}</p>}
              </div>

              {tipoItem === 'servico' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#545f73] mb-1">
                      Item LC 116
                    </label>
                    <select
                      value={favLc116}
                      onChange={(e) => {
                        const code = e.target.value;
                        setFavLc116(code);
                        const match = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === code);
                        if (match) {
                          setFavNbs(match.codigoNbs);
                          setFavCIndOp(match.cIndOpSugerido);
                          setFavCClassTrib(match.cClassTribSugerido);
                        }
                      }}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-[#0b1c30]"
                    >
                      {MEI_SERVICE_CATALOG.map((s) => (
                        <option key={s.codigoLc116} value={s.codigoLc116}>
                          {s.codigoLc116} — {s.tituloPopular}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#545f73] mb-1">NBS</label>
                    <input
                      type="text"
                      value={favNbs}
                      onChange={(e) => setFavNbs(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-mono text-[#0b1c30]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#545f73] mb-1">
                      Alíquota ISS ref. (%)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={5}
                      value={favAliqIss}
                      onChange={(e) => setFavAliqIss(Math.min(5, Math.max(0, Number(e.target.value) || 0)))}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-mono text-[#0b1c30]"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#545f73] mb-1">NCM</label>
                    <input
                      type="text"
                      maxLength={8}
                      value={favNcm}
                      onChange={(e) => setFavNcm(cleanDigits(e.target.value))}
                      placeholder="84713019"
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-mono text-[#0b1c30]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#545f73] mb-1">CFOP</label>
                    <input
                      type="text"
                      maxLength={4}
                      value={favCfop}
                      onChange={(e) => setFavCfop(cleanDigits(e.target.value))}
                      placeholder="5102"
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-mono text-[#0b1c30]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#545f73] mb-1">CSOSN</label>
                    <input
                      type="text"
                      maxLength={4}
                      value={favCsosn}
                      onChange={(e) => setFavCsosn(cleanDigits(e.target.value))}
                      placeholder="102"
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-mono text-[#0b1c30]"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFavModalOpen(false)}
                  className="h-12 px-5 rounded-xl text-sm font-semibold text-[#545f73] hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingFav}
                  className="h-12 px-6 rounded-xl bg-[#006948] hover:bg-[#005137] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingFav ? 'Salvando...' : 'Salvar Favorito'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
