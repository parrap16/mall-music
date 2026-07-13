import { NextResponse } from 'next/server';
import os from 'os';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const interfaces = os.networkInterfaces();
    let localIp = '127.0.0.1';

    for (const name of Object.keys(interfaces)) {
      const ifaceList = interfaces[name];
      if (ifaceList) {
        for (const iface of ifaceList) {
          // Look for IPv4 address that is not loopback
          if (iface.family === 'IPv4' && !iface.internal) {
            localIp = iface.address;
            break;
          }
        }
      }
      if (localIp !== '127.0.0.1') break;
    }

    return NextResponse.json({ ip: localIp });
  } catch (error) {
    console.error('Error fetching network IP:', error);
    return NextResponse.json({ ip: '127.0.0.1' });
  }
}
