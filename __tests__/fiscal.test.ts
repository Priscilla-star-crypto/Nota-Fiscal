import { describe, it, expect } from 'vitest';
import {
  validateCPF,
  validateCNPJ,
  calculateProportionalLimit,
  calculateProportionalExcess20Limit,
  calculateDasValue,
  decideFiscalDocumentType,
  suggestFiscalCodesFromCnae,
  isWithinCancellationWindow,
  computeXmlRetentionDate,
  generateDasIcsCalendar,
  generateDasnIcsCalendar,
  generateDpsXml,
  InvoiceRecord,
  MeiProfile,
} from '../lib/fiscal';

describe('Regras Fiscais MEI — Validações, Teto, DAS e Decisão de Nota', () => {
  it('valida CPFs e CNPJs corretamente e rejeita sequências repetidas', () => {
    expect(validateCNPJ('45.997.418/0001-53')).toBe(true);
    expect(validateCNPJ('11.111.111/1111-11')).toBe(false);
    expect(validateCNPJ('45.997.418/0001-54')).toBe(false);

    expect(validateCPF('111.111.111-11')).toBe(false);
    expect(validateCPF('52998224725')).toBe(true);
    expect(validateCPF('52998224726')).toBe(false);
  });

  it('calcula limite anual proporcional e tolerância de 20% corretamente', () => {
    expect(calculateProportionalLimit(1, 'servicos')).toBe(81000);
    expect(calculateProportionalExcess20Limit(1, 'servicos')).toBe(97200);
    expect(calculateProportionalLimit(7, 'servicos')).toBe(40500);
    expect(calculateProportionalLimit(1, 'caminhoneiro')).toBe(251600);
  });

  it('calcula guia DAS-MEI 2026 com base no Salário Mínimo R$ 1.621,00', () => {
    const srv = calculateDasValue('servicos');
    expect(srv.inss).toBe(81.05);
    expect(srv.iss).toBe(5);
    expect(srv.icms).toBe(0);
    expect(srv.total).toBe(86.05);

    const com = calculateDasValue('comercio');
    expect(com.total).toBe(82.05);

    const ambos = calculateDasValue('ambos');
    expect(ambos.total).toBe(87.05);
  });

  it('decide automaticamente entre NFS-e, NF-e e NFC-e com explicação simples', () => {
    const servicoPj = decideFiscalDocumentType({
      tipoItem: 'servico',
      tomadorTipoDoc: 'CNPJ',
    });
    expect(servicoPj.modelo).toBe('NFSe');

    const mercadoriaPj = decideFiscalDocumentType({
      tipoItem: 'mercadoria',
      tomadorTipoDoc: 'CNPJ',
    });
    expect(mercadoriaPj.modelo).toBe('NFe');

    const mercadoriaPfBalcao = decideFiscalDocumentType({
      tipoItem: 'mercadoria',
      tomadorTipoDoc: 'CPF',
      vendaPresencialVarejo: true,
    });
    expect(mercadoriaPfBalcao.modelo).toBe('NFCe');

    const mercadoriaPfEntrega = decideFiscalDocumentType({
      tipoItem: 'mercadoria',
      tomadorTipoDoc: 'CPF',
      vendaPresencialVarejo: false,
    });
    expect(mercadoriaPfEntrega.modelo).toBe('NFe');
  });

  it('sugere códigos fiscais LC 116 / NBS ou NCM / CFOP / CSOSN a partir do CNAE', () => {
    const dev = suggestFiscalCodesFromCnae('6201-5/01', 'servico');
    expect(dev.codigoLc116).toBe('01.01');
    expect(dev.codigoNbs).toBeTruthy();

    const mkt = suggestFiscalCodesFromCnae('7319-0/02', 'servico');
    expect(mkt.codigoLc116).toBe('17.06');

    const prod = suggestFiscalCodesFromCnae('4781-4/00', 'mercadoria');
    expect(prod.cfop).toBe('5102');
    expect(prod.csosn).toBe('102');
    expect(prod.codigoNcm).toBe('61091000');
  });

  it('verifica janela de cancelamento de 30 dias e retenção XML de 5 anos', () => {
    const recent = new Date(Date.now() - 2 * 86400000).toISOString();
    expect(isWithinCancellationWindow(recent, 30).allowed).toBe(true);

    const expired = new Date(Date.now() - 45 * 86400000).toISOString();
    expect(isWithinCancellationWindow(expired, 30).allowed).toBe(false);

    expect(computeXmlRetentionDate('2026-05-10T12:00:00Z')).toBe('2032-12-31');
  });

  it('gera XML DPS v1.01 com bloco IBS/CBS e calendário .ics válido', () => {
    const mei: MeiProfile = {
      ownerId: 'u1',
      cnpj: '45997418000153',
      razaoSocial: 'MEI TESTE',
      nomeFantasia: 'MEI TESTE',
      inscricaoMunicipal: '123',
      cnaePrincipal: '6201501',
      atividadeDescricao: 'Dev',
      municipio: 'São Paulo',
      uf: 'SP',
      codigoMunicipioIbge: '3550308',
      cep: '01310100',
      logradouro: 'Av Paulista',
      numero: '100',
      bairro: 'Bela Vista',
      email: 'a@b.com',
      telefone: '11999999999',
      enquadramento: 'servicos',
      mesAberturaAno: 1,
      proximoNumeroNfse: 1,
    };
    const inv: InvoiceRecord = {
      id: 'inv1',
      ownerId: 'u1',
      numeroNfse: 1,
      serieDps: '1',
      numeroDps: 1,
      chaveAcesso: '3550308124599741800015300000000000012611355030812',
      codigoVerificacao: 'ABCD1234',
      status: 'authorized',
      competencia: '2026-11',
      dataEmissao: '2026-11-26T10:00:00Z',
      tomadorId: 'cli1',
      tomadorTipoDoc: 'CNPJ',
      tomadorDocumento: '33000167000101',
      tomadorNome: 'CLIENTE TESTE LTDA',
      tomadorEmail: 'c@t.com',
      tomadorEndereco: 'Rua X',
      tomadorMunicipio: 'São Paulo',
      tomadorUf: 'SP',
      codigoLc116: '01.01',
      codigoNbs: '1.1502.10.00',
      atividadeTitulo: 'Software',
      discriminacao: 'Desenvolvimento',
      valorServicos: 1000,
      descontoIncondicionado: 0,
      aliquotaIss: 2,
      issRetido: false,
      inssRetido: false,
      valorIssRetido: 0,
      valorInssRetido: 0,
      valorLiquido: 1000,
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

    const xml = generateDpsXml(inv, mei);
    expect(xml).toContain('<IBSCBS>');
    expect(xml).toContain('<CST>410</CST>');
    expect(xml).toContain('<cClassTrib>410001</cClassTrib>');

    const dasIcs = generateDasIcsCalendar(2026, 86.05);
    expect(dasIcs).toContain('BEGIN:VCALENDAR');
    expect(dasIcs).toContain('20260220');

    const dasnIcs = generateDasnIcsCalendar(2025);
    expect(dasnIcs).toContain('20260531');
  });
});
