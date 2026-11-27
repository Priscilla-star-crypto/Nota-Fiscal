import { NextRequest, NextResponse } from 'next/server';
import { adminAuth } from './firebase-admin.ts';

export interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export async function requireFirebaseAuth(
  req: NextRequest
): Promise<{ caller: VerifiedCaller } | { response: NextResponse }> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      response: NextResponse.json(
        { error: 'Não autorizado: token de autenticação ausente.' },
        { status: 401 }
      ),
    };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return {
      response: NextResponse.json(
        { error: 'Não autorizado: token inválido.' },
        { status: 401 }
      ),
    };
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      return {
        response: NextResponse.json(
          { error: 'E-mail ainda não verificado para sincronização em nuvem.' },
          { status: 403 }
        ),
      };
    }

    return {
      caller: {
        uid: decoded.uid,
        email: decoded.email || `${decoded.uid}@notamei.local`,
        emailVerified: Boolean(decoded.email_verified),
      },
    };
  } catch (error) {
    console.error('Erro ao verificar token Firebase:', error);
    return {
      response: NextResponse.json(
        { error: 'Não autorizado: sessão expirada ou token inválido.' },
        { status: 401 }
      ),
    };
  }
}
