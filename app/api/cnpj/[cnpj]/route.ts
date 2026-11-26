import { NextRequest, NextResponse } from 'next/server';
import { cleanDigits, validateCNPJ } from '@/lib/fiscal';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ cnpj: string }> }
) {
  const { cnpj } = await context.params;
  const digits = cleanDigits(cnpj);

  if (!validateCNPJ(digits)) {
    return NextResponse.json(
      { error: 'CNPJ inválido. Confira os 14 dígitos informados.' },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digits}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 3600 },
    });

    if (res.ok) {
      const data = await res.json();
      return NextResponse.json({
        source: 'brasilapi',
        cnpj: digits,
        razaoSocial: data.razao_social || '',
        nomeFantasia: data.nome_fantasia || data.razao_social || '',
        situacaoCadastral: data.descricao_situacao_cadastral || 'ATIVA',
        opcaoMei: Boolean(data.opcao_pelo_mei),
        cnaePrincipal: data.cnae_fiscal ? String(data.cnae_fiscal) : '',
        atividadeDescricao: data.cnae_fiscal_descricao || '',
        cep: data.cep ? String(data.cep).replace(/\D/g, '') : '',
        logradouro: [data.descricao_tipo_de_logradouro, data.logradouro]
          .filter(Boolean)
          .join(' ')
          .trim(),
        numero: data.numero || '',
        complemento: data.complemento || '',
        bairro: data.bairro || '',
        municipio: data.municipio || '',
        uf: (data.uf || '').toUpperCase(),
        codigoMunicipioIbge: data.codigo_municipio_ibge
          ? String(data.codigo_municipio_ibge).padStart(7, '0')
          : '',
        email: data.email || '',
        telefone: data.ddd_telefone_1 || '',
        dataInicioAtividade: data.data_inicio_atividade || '',
      });
    }

    // Fallback para ReceitaWS caso BrasilAPI retorne 404/429
    const fallbackRes = await fetch(`https://www.receitaws.com.br/v1/cnpj/${digits}`, {
      headers: { Accept: 'application/json' },
    });

    if (fallbackRes.ok) {
      const fb = await fallbackRes.json();
      if (fb.status === 'ERROR') {
        return NextResponse.json(
          { error: fb.message || 'CNPJ não encontrado na Receita Federal.' },
          { status: 404 }
        );
      }

      const cepClean = (fb.cep || '').replace(/\D/g, '');
      let codigoIbge = '';
      if (cepClean.length === 8) {
        try {
          const cepRes = await fetch(`https://viacep.com.br/ws/${cepClean}/json/`);
          if (cepRes.ok) {
            const cepData = await cepRes.json();
            if (!cepData.erro && cepData.ibge) {
              codigoIbge = String(cepData.ibge);
            }
          }
        } catch {
          // ignore
        }
      }

      return NextResponse.json({
        source: 'receitaws',
        cnpj: digits,
        razaoSocial: fb.nome || '',
        nomeFantasia: fb.fantasia || fb.nome || '',
        situacaoCadastral: fb.situacao || 'ATIVA',
        opcaoMei: Boolean(fb.simei?.optante),
        cnaePrincipal: fb.atividade_principal?.[0]?.code?.replace(/\D/g, '') || '',
        atividadeDescricao: fb.atividade_principal?.[0]?.text || '',
        cep: cepClean,
        logradouro: fb.logradouro || '',
        numero: fb.numero || '',
        complemento: fb.complemento || '',
        bairro: fb.bairro || '',
        municipio: fb.municipio || '',
        uf: (fb.uf || '').toUpperCase(),
        codigoMunicipioIbge: codigoIbge,
        email: fb.email || '',
        telefone: fb.telefone || '',
        dataInicioAtividade: fb.abertura || '',
      });
    }

    return NextResponse.json(
      { error: 'Não foi possível consultar o CNPJ na Receita Federal no momento.' },
      { status: 502 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Erro de comunicação com a base pública de CNPJ.' },
      { status: 502 }
    );
  }
}
