import { NextRequest, NextResponse } from 'next/server';
import { MeiProfile } from '@/lib/fiscal';
import { requireFirebaseAuth } from '@/src/lib/api-auth';
import { saveMeiProfileForUser } from '@/src/db/workspace';

export async function PUT(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  try {
    const body = (await req.json()) as Partial<Omit<MeiProfile, 'ownerId'>>;
    if (!body || !body.cnpj || !body.razaoSocial || !body.municipio || !body.uf) {
      return NextResponse.json(
        { error: 'CNPJ, razão social, município e UF são obrigatórios.' },
        { status: 400 }
      );
    }

    const saved = await saveMeiProfileForUser(
      authResult.caller.uid,
      authResult.caller.email,
      body as Omit<MeiProfile, 'ownerId'>
    );
    return NextResponse.json(saved, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao salvar perfil MEI.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
