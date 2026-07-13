import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { queueEvents } from '@/lib/sse';

export const dynamic = 'force-dynamic';

// DELETE /api/admin/library - Delete an item from the trained playlist library (lista_reproduccion_mall)
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const youtubeId = searchParams.get('youtubeId');

    if (!youtubeId) {
      return NextResponse.json({ error: 'Falta la ID de YouTube' }, { status: 400 });
    }

    await prisma.mallPlaylistItem.delete({
      where: { youtubeId }
    });

    // Notify screens
    queueEvents.emit('queue_update');

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting library item:', error);
    return NextResponse.json({ error: 'Error al eliminar el video de la biblioteca' }, { status: 500 });
  }
}

// PATCH /api/admin/library - Edit video title in the library
export async function PATCH(req: NextRequest) {
  try {
    const { youtubeId, title } = await req.json();

    if (!youtubeId || !title) {
      return NextResponse.json({ error: 'Datos incompletos' }, { status: 400 });
    }

    await prisma.mallPlaylistItem.update({
      where: { youtubeId },
      data: { title }
    });

    // Notify screens
    queueEvents.emit('queue_update');

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating library item:', error);
    return NextResponse.json({ error: 'Error al actualizar el título de la canción' }, { status: 500 });
  }
}
