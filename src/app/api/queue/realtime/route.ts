import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { queueEvents } from '@/lib/sse';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      // Function to fetch queue and push to stream
      const sendQueueUpdate = async () => {
        try {
          const queue = await prisma.queueItem.findMany({
            where: {
              status: { in: ['en_espera', 'reproduciendo'] },
            },
            orderBy: {
              createdAt: 'asc',
            },
          });
          
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ queue })}\n\n`)
          );
        } catch (err) {
          console.error('SSE send error:', err);
        }
      };

      // Send initial data immediately
      await sendQueueUpdate();

      // Listen for queue updates
      const listener = () => {
        sendQueueUpdate();
      };
      
      queueEvents.on('queue_update', listener);

      // Keep connection alive with a periodic ping
      const keepAliveInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': ping\n\n'));
        } catch (err) {
          // Stream might be closed
        }
      }, 15000);

      // Clean up when client disconnects or aborts
      req.signal.addEventListener('abort', () => {
        clearInterval(keepAliveInterval);
        queueEvents.off('queue_update', listener);
        try {
          controller.close();
        } catch (e) {
          // Already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
