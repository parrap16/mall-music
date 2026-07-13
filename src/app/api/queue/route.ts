import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { queueEvents } from '@/lib/sse';

// GET /api/queue - Returns active queue items (en_espera and reproduciendo)
export async function GET() {
  try {
    const queue = await prisma.queueItem.findMany({
      where: {
        status: { in: ['en_espera', 'reproduciendo'] },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    return NextResponse.json({ success: true, queue });
  } catch (error: any) {
    console.error('Error fetching queue:', error);
    return NextResponse.json(
      { error: 'Error al obtener la cola de reproducción' },
      { status: 500 }
    );
  }
}

// POST /api/queue - Submits a new song to the queue
export async function POST(req: NextRequest) {
  try {
    const { youtubeId, title, duration, thumbnail, submittedBy } = await req.json();

    if (!youtubeId || !title || !duration || !thumbnail || !submittedBy) {
      return NextResponse.json(
        { error: 'Datos de canción incompletos' },
        { status: 400 }
      );
    }

    // Get client IP address
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0] || 
                     req.headers.get('x-real-ip') || 
                     (req as any).ip || 
                     '127.0.0.1';

    // IP Ban check
    const isBanned = await prisma.bannedIp.findUnique({
      where: { ip: clientIp }
    });

    if (isBanned) {
      return NextResponse.json(
        { error: 'Tu dirección IP ha sido bloqueada en esta Rockola por el administrador.' },
        { status: 403 }
      );
    }

    // Server-side Cooldown Enforcement (5 minutes)
    // Cooldown is bypassed for admin terminal or admin screen submissions
    const isTerminalAdmin = submittedBy.startsWith('admin_terminal') || submittedBy.startsWith('admin_screen');

    if (!isTerminalAdmin) {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const recentSubmission = await prisma.queueItem.findFirst({
        where: {
          submittedBy,
          createdAt: {
            gte: fiveMinutesAgo,
          },
        },
      });

      if (recentSubmission) {
        const msLeft = recentSubmission.createdAt.getTime() + 5 * 60 * 1000 - Date.now();
        const secondsLeft = Math.ceil(msLeft / 1000);
        return NextResponse.json(
          { 
            error: `Debes esperar antes de enviar otra canción. Cooldown activo: ${secondsLeft} segundos.`,
            cooldownRemaining: secondsLeft
          },
          { status: 429 }
        );
      }
    }

    // Check if the song is already in the active queue to avoid duplicates
    const duplicate = await prisma.queueItem.findFirst({
      where: {
        youtubeId,
        status: { in: ['en_espera', 'reproduciendo'] }
      }
    });

    if (duplicate) {
      return NextResponse.json(
        { error: 'Esta canción ya está en la cola de reproducción.' },
        { status: 400 }
      );
    }

    // Insert into QueueItem DB
    const newItem = await prisma.queueItem.create({
      data: {
        youtubeId,
        title,
        duration: parseInt(duration, 10),
        thumbnail,
        status: 'en_espera',
        submittedBy,
        clientIp, // Store the client's IP address
      },
    });

    // Notify all connected clients in real-time
    queueEvents.emit('queue_update');

    return NextResponse.json({ success: true, queueItem: newItem });
  } catch (error: any) {
    console.error('Error adding to queue:', error);
    return NextResponse.json(
      { error: 'Error al agregar a la cola' },
      { status: 500 }
    );
  }
}
