#!/usr/bin/env node

/**
 * Jukebox Admin CLI - Saltar Canción
 * 
 * Permite al administrador saltar la canción que suena actualmente en la pantalla pública del centro comercial.
 * Auto-detecta si el servidor de Next.js está corriendo en los puertos 3000, 3001, o 3002.
 */

const ports = [3000, 3001, 3002];
let baseUrl = '';

async function findActivePort() {
  for (const port of ports) {
    // Try IPv4 loopback (127.0.0.1) first to avoid Node 18+ IPv6 resolution issues on localhost
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/queue`);
      if (res.ok) {
        baseUrl = `http://127.0.0.1:${port}`;
        return port;
      }
    } catch (e) {
      // Ignorar y probar localhost
    }

    try {
      const res = await fetch(`http://localhost:${port}/api/queue`);
      if (res.ok) {
        baseUrl = `http://localhost:${port}`;
        return port;
      }
    } catch (e) {
      // Ignorar fallas de conexión de puertos
    }
  }
  return null;
}

async function run() {
  console.log('\n=============================================');
  console.log('⚡ PASEO MUSIC - ADMINISTRADOR');
  console.log('⏭️  Saltar Canción Actual');
  console.log('=============================================\n');
  
  const port = await findActivePort();
  if (!port) {
    console.error('❌ Error: No se pudo conectar con el servidor de la Rockola.');
    console.error('👉 Asegúrate de que "npm run dev" esté corriendo actualmente.\n');
    process.exit(1);
  }
  
  console.log(`📡 Conectado al servidor en: ${baseUrl}`);
  
  try {
    // 1. Obtener la cola actual para ver qué está sonando
    const queueRes = await fetch(`${baseUrl}/api/queue`);
    const queueData = await queueRes.json();
    
    if (!queueData.success || !queueData.queue) {
      console.error('❌ Error al comunicarse con la base de datos de la cola.');
      process.exit(1);
    }
    
    const queue = queueData.queue;
    const currentPlaying = queue.find(item => item.status === 'reproduciendo');
    
    if (!currentPlaying) {
      console.log('ℹ️  No hay ninguna canción reproduciéndose en este momento en la pantalla.');
      console.log('🤖 Solicitando avanzar al siguiente elemento de la cola o activar el piloto automático...');
    } else {
      console.log(`🎵 Canción actual: "${currentPlaying.title}"`);
      console.log(`👤 Pedido por: ${currentPlaying.submittedBy === 'autopilot' ? '🤖 Piloto Automático' : '👤 Público'}`);
      console.log(`⏭️  Saltando canción...`);
    }
    
    // 2. Llamar a la API de Next para avanzar
    const nextRes = await fetch(`${baseUrl}/api/queue/next`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentQueueId: currentPlaying?.id || null }),
    });
    
    const nextData = await nextRes.json();
    if (!nextRes.ok) {
      throw new Error(nextData.error || 'Error al procesar la petición en la API.');
    }
    
    console.log('\n---------------------------------------------');
    if (nextData.nextVideo) {
      console.log(`✅ ¡Saltado con éxito!`);
      console.log(`▶️  Sonando ahora: "${nextData.nextVideo.title}"`);
      console.log(`👤 Tipo: ${nextData.nextVideo.submittedBy === 'autopilot' ? '🤖 Piloto Automático' : '👤 Público'}`);
    } else {
      console.log('✅ ¡Saltado con éxito! La cola está vacía y no hay autopiloto configurado.');
    }
    console.log('---------------------------------------------\n');
    
  } catch (error) {
    console.error('❌ Error al realizar el salto:', error.message);
  }
}

run();
