import { NextRequest, NextResponse } from 'next/server';
import { FiscalEnvironment } from '@/lib/fiscal';
import { requireFirebaseAuth } from '@/src/lib/api-auth';
import { recordAuditLogForUser } from '@/src/db/workspace';

export async function POST(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  try {
    const body = (await req.json()) as {
      acao?: string;
      recurso?: string;
      detalhes?: string;
      ambiente?: FiscalEnvironment;
    };

    if (!body?.acao || !body?.recurso) {
      return NextResponse.json(
        { error: 'Ação e recurso de auditoria são obrigatórios.' },
        { status: 400 }
      );
    }

    const created = await recordAuditLogForUser(
      authResult.caller.uid,
      authResult.caller.email,
      {
        acao: body.acao,
        recurso: body.recurso,
        detalhes: body.detalhes || '',
        ambiente: body.ambiente === 'producao' ? 'producao' : 'homologacao',
      }
    );
    return NextResponse.json(created, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao registrar auditoria.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
