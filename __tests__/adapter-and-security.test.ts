import { describe, it, expect } from 'vitest';
import { getFiscalAdapter } from '../lib/fiscal-adapter';
import { translateFiscalError } from '../lib/fiscal-adapter/error-translator';
import { encryptSensitivePayload, decryptSensitivePayload } from '../lib/fiscal-adapter/crypto';
import { InvoiceRecord, MeiProfile } from '../lib/fiscal';

const mockProfile: MeiProfile = {
  ownerId: 'user_1',
  cnpj: '45997418000153',
  razaoSocial: 'MEI TESTE LTDA',
  nomeFantasia: 'MEI Teste',
  inscricaoMunicipal: '12345',
  cnaePrincipal: '6201501',
  atividadeDescricao: 'Software',
  municipio: 'São Paulo',
  uf: 'SP',
  codigoMunicipioIbge: '3550308',
  cep: '01310100',
  logradouro: 'Av Paulista',
  numero: '100',
  bairro: 'Bela Vista',
  email: 'mei@teste.com.br',
  telefone: '11999999999',
  enquadramento: 'servicos',
  mesAberturaAno: 1,
  proximoNumeroNfse: 10,
  fiscalAmbiente: 'homologacao',
  fiscalProvedor: 'sandbox_homologacao',
  certificadoA1Configurado: false,
};

const mockInvoice: InvoiceRecord = {
  id: 'inv_test_1',
  ownerId: 'user_1',
  numeroNfse: 10,
  serieDps: '1',
  numeroDps: 10,
  chaveAcesso: '',
  codigoVerificacao: '',
  status: 'processing',
  tipoDocumentoFiscal: 'NFSe',
  competencia: '2026-11',
  dataEmissao: '2026-11-26T12:00:00Z',
  tomadorId: 'cli_1',
  tomadorTipoDoc: 'CNPJ',
  tomadorDocumento: '33000167000101',
  tomadorNome: 'TOMADOR EXEMPLO SA',
  tomadorEmail: 'fin@tomador.com.br',
  tomadorEndereco: 'Rua A, 10',
  tomadorMunicipio: 'São Paulo',
  tomadorUf: 'SP',
  codigoLc116: '01.01',
  codigoNbs: '1.1502.10.00',
  atividadeTitulo: 'Software',
  discriminacao: 'Desenvolvimento web',
  valorServicos: 2000,
  descontoIncondicionado: 0,
  aliquotaIss: 2,
  issRetido: false,
  inssRetido: false,
  valorIssRetido: 0,
  valorInssRetido: 0,
  valorLiquido: 2000,
  ibsCbsModo: 'dispensado_mei',
  finNFSe: '0',
  cIndOp: '100301',
  cstIbsCbs: '410',
  cClassTrib: '410001',
  aliquotaIbs: 0,
  aliquotaCbs: 0,
  valorIbs: 0,
  valorCbs: 0,
  cancelamentoMotivo: '',
};

describe('Adapter Fiscal, Tradução de Erros e Criptografia AES-256-GCM', () => {
  it('emite com sucesso no adapter de homologação e gera SHA-256 e prazo de 5 anos', async () => {
    const adapter = getFiscalAdapter('sandbox_homologacao');
    const result = await adapter.emit({
      invoice: mockInvoice,
      profile: mockProfile,
      environment: 'homologacao',
    });

    expect(result.success).toBe(true);
    expect(result.chaveAcesso).toHaveLength(50);
    expect(result.xmlHashSha256).toBeTruthy();
    expect(result.xmlRetencaoAte).toBe('2032-12-31');
  });

  it('traduz rejeições técnicas da prefeitura/SEFAZ para português simples com sugestão', async () => {
    const adapter = getFiscalAdapter('sandbox_homologacao');
    const rejected = await adapter.emit({
      invoice: mockInvoice,
      profile: mockProfile,
      environment: 'homologacao',
      simulateErrorCode: 'E0160',
    });

    expect(rejected.success).toBe(false);
    expect(rejected.errorCode).toBe('E0160');
    expect(rejected.errorTranslated).toContain('CNAE');
    expect(rejected.errorSuggestion).toContain('Passo 2');

    const nt009 = translateFiscalError('Rejeicao cClassTrib invalido NT009');
    expect(nt009.code).toBe('NT009_IBSCBS');
    expect(nt009.translatedMessage).toContain('classificação tributária');
  });

  it('exige certificado A1 configurado ao tentar usar API Nacional Direta em Produção', async () => {
    const adapter = getFiscalAdapter('emissor_nacional_direto');
    const prodNoCert = await adapter.emit({
      invoice: mockInvoice,
      profile: { ...mockProfile, certificadoA1Configurado: false },
      environment: 'producao',
    });

    expect(prodNoCert.success).toBe(false);
    expect(prodNoCert.errorCode).toBe('CERT_EXPIRED');
  });

  it('cifra e decifra credenciais A1 via AES-256-GCM sem expor texto puro', () => {
    const secret = 'Certificado-A1-Senha-Super-Secreta';
    const envelope = encryptSensitivePayload(secret);

    expect(envelope.algorithm).toBe('aes-256-gcm');
    expect(envelope.ciphertextBase64).not.toContain(secret);
    expect(decryptSensitivePayload(envelope)).toBe(secret);
  });
});
