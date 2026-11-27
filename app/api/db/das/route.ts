import { NextRequest, NextResponse } from 'next/server';
import { requireFirebaseAuth } from '@/src/lib/api-auth';
import { toggleDasStatusForUser } from '@/src/db/workspace';

export async function POST(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  try {
    const body = (await req.json()) as { ano?: number; mes?: number };
    const ano = Number(body?.ano);
    const mes = Number(body?.mes);

    if (!Number.isInteger(ano) || ano < 2000 || ano > 2100 || !Number.isInteger(mes) || mes < 1 || mes > 12) {
      return NextResponse.json(
        { error: 'Competência do DAS inválida.' },
        { status: 400 }
      );
    }

    const updated = await toggleDasStatusForUser(
      authResult.caller.uid,
      authResult.caller.email,
      ano,
      mes
    );
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao atualizar guia DAS.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
