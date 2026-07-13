import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// GET /api/playlist - Returns the trained mall playlist library (lista_reproduccion_mall)
export async function GET() {
  try {
    const library = await prisma.mallPlaylistItem.findMany({
      orderBy: {
        playCount: 'desc',
      },
    });

    return NextResponse.json({ success: true, library });
  } catch (error: any) {
    console.error('Error fetching mall library:', error);
    return NextResponse.json(
      { error: 'Error al obtener la biblioteca de canciones' },
      { status: 500 }
    );
  }
}
