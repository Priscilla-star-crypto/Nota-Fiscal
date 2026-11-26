import { NextRequest, NextResponse } from 'next/server';
import { cleanDigits } from '@/lib/fiscal';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ cep: string }> }
) {
  const { cep } = await context.params;
  const digits = cleanDigits(cep);

  if (digits.length !== 8) {
    return NextResponse.json(
      { error: 'CEP inválido. Informe 8 dígitos.' },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 86400 },
    });

    if (res.ok) {
      const data = await res.json();
      if (data.erro) {
        return NextResponse.json({ error: 'CEP não encontrado.' }, { status: 404 });
      }
      return NextResponse.json({
        cep: digits,
        logradouro: data.logradouro || '',
        complemento: data.complemento || '',
        bairro: data.bairro || '',
        municipio: data.localidade || '',
        uf: (data.uf || '').toUpperCase(),
        codigoMunicipioIbge: data.ibge ? String(data.ibge).padStart(7, '0') : '',
      });
    }

    return NextResponse.json({ error: 'Falha ao consultar CEP.' }, { status: 502 });
  } catch {
    return NextResponse.json({ error: 'Erro ao consultar serviço de CEP.' }, { status: 502 });
  }
}
