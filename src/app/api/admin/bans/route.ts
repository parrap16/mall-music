import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { queueEvents } from '@/lib/sse';

export const dynamic = 'force-dynamic';

// GET /api/admin/bans - List all banned IPs
export async function GET() {
  try {
    const bans = await prisma.bannedIp.findMany({
      orderBy: { createdAt: 'desc' }
    });
    return NextResponse.json({ success: true, bans });
  } catch (error) {
    console.error('Error fetching bans:', error);
    return NextResponse.json({ error: 'Error al obtener bloqueos de IP' }, { status: 500 });
  }
}

// POST /api/admin/bans - Ban a new IP
export async function POST(req: NextRequest) {
  try {
    const { ip, reason } = await req.json();
    if (!ip) {
      return NextResponse.json({ error: 'Falta la dirección IP' }, { status: 400 });
    }

    const ban = await prisma.bannedIp.upsert({
      where: { ip },
      update: { reason },
      create: { ip, reason }
    });

    return NextResponse.json({ success: true, ban });
  } catch (error) {
    console.error('Error banning IP:', error);
    return NextResponse.json({ error: 'Error al bloquear IP' }, { status: 500 });
  }
}

// DELETE /api/admin/bans - Unban an IP
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const ip = searchParams.get('ip');

    if (!ip) {
      return NextResponse.json({ error: 'Falta la dirección IP' }, { status: 400 });
    }

    await prisma.bannedIp.delete({
      where: { ip }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error unbanning IP:', error);
    return NextResponse.json({ error: 'Error al desbloquear IP' }, { status: 500 });
  }
}
