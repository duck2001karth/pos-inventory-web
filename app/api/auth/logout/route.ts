
import { NextResponse } from 'next/server';
import {
  isSameOrigin,
  getCurrentUser,
  SESSION_COOKIE,
} from '@/lib/auth';
import {prisma} from '@/lib/prisma';

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: 'Origen no autorizado' },
      { status: 403 },
    );
  }

  // Always clear the session, even if recording the logout is unavailable.
  try { const user=await getCurrentUser(); if(user)await prisma.auditLog.create({data:{action:'LOGOUT',entityType:'UserSession',entityId:user.id,actorId:user.id,details:{name:user.name,role:user.role}}}); } catch(error){console.error('No se pudo registrar cierre de sesión',error);}
  const response = NextResponse.json({ success: true },{headers:{'Cache-Control':'no-store'}});

  response.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });

  return response;
}
