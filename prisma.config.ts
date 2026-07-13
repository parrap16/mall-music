import { defineConfig } from 'prisma/config';
import fs from 'fs';
import path from 'path';

// Manual .env loader for Prisma CLI execution context
let databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      const match = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
      if (match && match[1]) {
        databaseUrl = match[1];
      }
    }
  } catch (e) {
    console.error('Error loading local .env file in prisma config:', e);
  }
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: databaseUrl,
  },
});
