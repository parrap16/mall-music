import { NextRequest, NextResponse } from 'next/server';
import { extractYoutubeId, getYoutubeMetadata } from '@/lib/youtube';

export async function POST(req: NextRequest) {
  try {
    const { url } = await req.json();

    if (!url) {
      return NextResponse.json(
        { error: 'Por favor ingresa una URL de YouTube' },
        { status: 400 }
      );
    }

    const youtubeId = extractYoutubeId(url);
    if (!youtubeId) {
      return NextResponse.json(
        { error: 'Enlace de YouTube no válido. Verifica el formato.' },
        { status: 400 }
      );
    }

    // Fetch video metadata (via real API or dev mock)
    const metadata = await getYoutubeMetadata(youtubeId);

    // 1. Category validation (10 = Music) with official artist tolerance
    const isMusicCategory = metadata.categoryId === '10';
    const isArtistChannel = metadata.isOfficialArtist;

    if (!isMusicCategory && !isArtistChannel) {
      return NextResponse.json(
        { 
          error: 'Solo se permiten videos musicales. Este video no pertenece a la categoría de Música ni a un canal de artista oficial.' 
        },
        { status: 400 }
      );
    }

    // 2. Duration validation (45 seconds to 6 minutes)
    const minDuration = 45;
    const maxDuration = 360; // 6 minutes in seconds

    if (metadata.duration < minDuration) {
      return NextResponse.json(
        { error: 'El video es demasiado corto. Debe durar al menos 45 segundos.' },
        { status: 400 }
      );
    }

    if (metadata.duration > maxDuration) {
      return NextResponse.json(
        { error: 'El video es demasiado largo. No debe superar los 6 minutos.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      metadata: {
        youtubeId: metadata.youtubeId,
        title: metadata.title,
        duration: metadata.duration,
        thumbnail: metadata.thumbnail,
        channelTitle: metadata.channelTitle,
      }
    });

  } catch (error: any) {
    console.error('Error in YouTube validation route:', error);
    return NextResponse.json(
      { error: error.message || 'Error al validar el video' },
      { status: 500 }
    );
  }
}
