import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import path from 'path';

async function main() {
  console.log('\n=============================================');
  console.log('🧹 PASEO MUSIC - LIMPIADOR DE BASE DE DATOS');
  console.log('=============================================\n');

  try {
    const dbPath = path.join(process.cwd(), 'prisma', 'dev.db');
    const adapter = new PrismaBetterSqlite3({
      url: `file:${dbPath}`,
    });
    
    const prisma = new PrismaClient({ adapter });
    
    console.log('🗑️  Borrando elementos de la cola (QueueItem)...');
    const deletedQueue = await prisma.queueItem.deleteMany();
    console.log(`✅ ${deletedQueue.count} elementos borrados.`);
    
    console.log('🗑️  Borrando biblioteca entrenada (MallPlaylistItem)...');
    const deletedLibrary = await prisma.mallPlaylistItem.deleteMany();
    console.log(`✅ ${deletedLibrary.count} canciones de biblioteca borradas.`);
    
    console.log('\n---------------------------------------------');
    console.log('✨ Base de datos reseteada con éxito a un estado limpio.');
    console.log('---------------------------------------------\n');
  } catch (error) {
    console.error('❌ Error al limpiar la base de datos:', error);
  }
}

main();
