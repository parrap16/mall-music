#!/usr/bin/env node

/**
 * Jukebox Admin CLI - Subir Canción (Sin Cooldown)
 * 
 * Permite al administrador insertar canciones directamente en la cola sin cooldown temporal.
 * Uso: npm run subir <youtube_url>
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
      // Ignorar
    }
  }
  return null;
}

async function run() {
  const url = process.argv[2];
  
  console.log('\n=============================================');
  console.log('⚡ PASEO MUSIC - ADMINISTRADOR');
  console.log('📥 Subir Canción (Sin Cooldown)');
  console.log('=============================================\n');

  if (!url) {
    console.error('❌ Error: Falta el enlace de YouTube.');
    console.log('👉 Uso correcto: npm run subir <url_de_youtube>');
    console.log('👉 Ejemplo: npm run subir https://youtu.be/X2MGCIDOMZ4?si=VFykLK-Kkd7Bm_gz\n');
    process.exit(1);
  }
  
  const port = await findActivePort();
  if (!port) {
    console.error('❌ Error: No se pudo conectar con el servidor de la Rockola.');
    console.error('👉 Asegúrate de que "npm run dev" esté corriendo actualmente.\n');
    process.exit(1);
  }
  
  console.log(`📡 Conectado al servidor en: ${baseUrl}`);
  console.log(`🔍 Validando enlace: "${url}"...`);
  
  try {
    // 1. Validar el enlace en el backend
    const validateRes = await fetch(`${baseUrl}/api/youtube/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    
    const validateData = await validateRes.json();
    
    if (!validateRes.ok) {
      console.error(`❌ Error de validación: ${validateData.error}`);
      process.exit(1);
    }
    
    const metadata = validateData.metadata;
    console.log(`✅ Video válido: "${metadata.title}"`);
    console.log(`⏳ Duración: ${Math.floor(metadata.duration / 60)}:${(metadata.duration % 60).toString().padStart(2, '0')}`);
    
    // 2. Enviar a la cola omitiendo cooldown
    console.log(`📥 Añadiendo a la cola de reproducción...`);
    const submitRes = await fetch(`${baseUrl}/api/queue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        youtubeId: metadata.youtubeId,
        title: metadata.title,
        duration: metadata.duration,
        thumbnail: metadata.thumbnail,
        submittedBy: `admin_terminal_${Date.now()}` // Bypass client flag prefix
      }),
    });
    
    const submitData = await submitRes.json();
    if (!submitRes.ok) {
      console.error(`❌ Error al subir: ${submitData.error}`);
      process.exit(1);
    }
    
    console.log('\n---------------------------------------------');
    console.log('✅ ¡Canción agregada a la cola con éxito!');
    console.log(`🎵 Título: "${metadata.title}"`);
    console.log(`🚀 Modo: Administrador (Omitiendo Cooldown)`);
    console.log('---------------------------------------------\n');
    
  } catch (error) {
    console.error('❌ Error de comunicación con el servidor:', error.message);
  }
}

run();
