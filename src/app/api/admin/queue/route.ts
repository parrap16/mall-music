import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { queueEvents } from '@/lib/sse';

export const dynamic = 'force-dynamic';

// DELETE /api/admin/queue - Remove an item from the queue
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Falta el ID del elemento' }, { status: 400 });
    }

    await prisma.queueItem.delete({
      where: { id }
    });

    // Notify all screens
    queueEvents.emit('queue_update');

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting queue item:', error);
    return NextResponse.json({ error: 'Error al eliminar el elemento de la cola' }, { status: 500 });
  }
}

// PATCH /api/admin/queue - Reorder queue items
export async function PATCH(req: NextRequest) {
  try {
    const { id, action } = await req.json();

    if (!id || !action) {
      return NextResponse.json({ error: 'Datos incompletos' }, { status: 400 });
    }

    if (action === 'move_to_top') {
      // Find the earliest item that is currently waiting 'en_espera'
      const firstItem = await prisma.queueItem.findFirst({
        where: { status: 'en_espera', id: { not: id } },
        orderBy: { createdAt: 'asc' }
      });

      // Set the target item's createdAt to 1 second earlier than the first item
      const newCreatedAt = firstItem 
        ? new Date(firstItem.createdAt.getTime() - 1000) 
        : new Date(Date.now() - 1000);

      await prisma.queueItem.update({
        where: { id },
        data: { createdAt: newCreatedAt }
      });

      // Broadcast changes
      queueEvents.emit('queue_update');

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Acción no soportada' }, { status: 400 });
  } catch (error) {
    console.error('Error updating queue order:', error);
    return NextResponse.json({ error: 'Error al reordenar la cola' }, { status: 500 });
  }
}
