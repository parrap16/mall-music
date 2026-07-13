import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { queueEvents } from '@/lib/sse';

// POST /api/queue/next - Handles transitioning to the next video, training, and autopilot fallback
export async function POST(req: NextRequest) {
  try {
    const { currentQueueId } = await req.json();

    // 1. Training system: if a video ended, mark it 'finalizado' and upsert it to MallPlaylistItem
    if (currentQueueId) {
      const completedItem = await prisma.queueItem.findUnique({
        where: { id: currentQueueId },
      });

      if (completedItem) {
        // Update current item status to 'finalizado'
        await prisma.queueItem.update({
          where: { id: currentQueueId },
          data: { status: 'finalizado' },
        });

        // ONLY upsert if it was submitted by a real user (not autopilot) to avoid polluting the library with autopilot repeats
        if (completedItem.submittedBy !== 'autopilot') {
          await prisma.mallPlaylistItem.upsert({
            where: { youtubeId: completedItem.youtubeId },
            update: {
              playCount: { increment: 1 },
              title: completedItem.title,
              duration: completedItem.duration,
              thumbnail: completedItem.thumbnail,
            },
            create: {
              youtubeId: completedItem.youtubeId,
              title: completedItem.title,
              duration: completedItem.duration,
              thumbnail: completedItem.thumbnail,
              playCount: 1,
            },
          });
        }
      }
    }

    // 2. Fetch the next song in line ('en_espera')
    let nextItem = await prisma.queueItem.findFirst({
      where: { status: 'en_espera' },
      orderBy: { createdAt: 'asc' },
    });

    // 3. Autopilot Disabled: If queue is empty, enter standby mode by returning null
    if (!nextItem) {
      // Set all playing items to finished to clean up active states
      await prisma.queueItem.updateMany({
        where: { status: 'reproduciendo' },
        data: { status: 'finalizado' },
      });

      // Broadcast changes
      queueEvents.emit('queue_update');

      return NextResponse.json({ 
        success: true, 
        nextVideo: null 
      });
    }

    // 3.5 Clean up any other active videos to prevent multiple 'reproduciendo' items in the database
    await prisma.queueItem.updateMany({
      where: {
        status: 'reproduciendo',
        id: { not: nextItem.id }
      },
      data: { status: 'finalizado' },
    });

    // 4. Transition the next item to 'reproduciendo'
    const updatedNextItem = await prisma.queueItem.update({
      where: { id: nextItem.id },
      data: { status: 'reproduciendo' },
    });

    // Notify all connected clients in real-time
    queueEvents.emit('queue_update');

    return NextResponse.json({ 
      success: true, 
      nextVideo: updatedNextItem 
    });

  } catch (error: any) {
    console.error('Error transitioning to next video:', error);
    return NextResponse.json(
      { error: 'Error al cambiar de canción' },
      { status: 500 }
    );
  }
}
