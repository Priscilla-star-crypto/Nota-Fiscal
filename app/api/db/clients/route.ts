import { NextRequest, NextResponse } from 'next/server';
import { ClientRecord } from '@/lib/fiscal';
import { requireFirebaseAuth } from '@/src/lib/api-auth';
import { deleteClientForUser, upsertClientForUser } from '@/src/db/workspace';

export async function POST(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  try {
    const body = (await req.json()) as Partial<Omit<ClientRecord, 'ownerId'>>;
    if (!body || !body.nomeRazaoSocial || !body.documento) {
      return NextResponse.json(
        { error: 'Nome/Razão social e CPF/CNPJ do tomador são obrigatórios.' },
        { status: 400 }
      );
    }

    const saved = await upsertClientForUser(
      authResult.caller.uid,
      authResult.caller.email,
      body as Omit<ClientRecord, 'ownerId' | 'id'> & { id?: string }
    );
    return NextResponse.json(saved, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao salvar tomador.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  const clientId = req.nextUrl.searchParams.get('id')?.trim() || '';
  if (!clientId) {
    return NextResponse.json({ error: 'Identificador do tomador ausente.' }, { status: 400 });
  }

  try {
    await deleteClientForUser(authResult.caller.uid, clientId);
    return NextResponse.json({ deleted: true, id: clientId }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao remover tomador.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
