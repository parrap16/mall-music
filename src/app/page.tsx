import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F9F9F9] flex flex-col items-center justify-center p-4">
      <div className="max-w-xl w-full neo-border neo-shadow-lg bg-white p-8 md:p-12 text-center">
        {/* Header/Title Badge */}
        <div className="inline-block bg-[#FFE600] neo-border px-4 py-2 font-black text-xs uppercase tracking-wider mb-6">
          🛍️ Centro Comercial Paseo
        </div>

        {/* App Title */}
        <h1 className="text-4xl md:text-5xl font-black tracking-tighter mb-4 text-[#111111] uppercase leading-none">
          Rockola Digital<br />
          <span className="bg-[#FFE600] px-2">Colaborativa</span>
        </h1>

        <p className="text-base font-semibold text-[#555555] mb-8 max-w-md mx-auto leading-snug">
          Una experiencia interactiva en tiempo real. Controla la música del centro comercial desde tu celular o monta el reproductor en las pantallas públicas.
        </p>

        {/* Grid of Views */}
        <div className="grid grid-cols-1 gap-6">
          {/* User App Button Card */}
          <Link href="/app" className="group">
            <div className="bg-[#FFE600] neo-border neo-shadow p-6 text-left hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(17,17,17,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_rgba(17,17,17,1)] transition-all cursor-pointer">
              <div className="flex justify-between items-start mb-2">
                <span className="text-3xl ios-emoji">📲</span>
                <span className="font-bold text-xs uppercase bg-[#111111] text-[#FFE600] px-2 py-0.5 neo-border">
                  Móvil
                </span>
              </div>
              <h2 className="text-xl font-black uppercase text-[#111111] group-hover:underline">
                App del Usuario
              </h2>
              <p className="text-sm font-semibold text-[#111111] mt-1 opacity-80">
                Escanea el código QR, valida tus videos de YouTube y agrégalos a la cola con cooldown de 5 minutos.
              </p>
            </div>
          </Link>

          {/* Mall Screen Button Card */}
          <Link href="/pantalla" className="group">
            <div className="bg-white neo-border neo-shadow p-6 text-left hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(17,17,17,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_rgba(17,17,17,1)] transition-all cursor-pointer">
              <div className="flex justify-between items-start mb-2">
                <span className="text-3xl ios-emoji">📺</span>
                <span className="font-bold text-xs uppercase bg-[#111111] text-white px-2 py-0.5 neo-border">
                  Pantalla Gigante
                </span>
              </div>
              <h2 className="text-xl font-black uppercase text-[#111111] group-hover:underline">
                Pantalla del Mall
              </h2>
              <p className="text-sm font-semibold text-[#555555] mt-1">
                Dashboard para monitores gigantes. Reproductor de YouTube sin controles, cola en tiempo real y autopiloto inteligente.
              </p>
            </div>
          </Link>

          {/* Admin Control Panel Button Card */}
          <Link href="/admin" className="group">
            <div className="bg-[#FF4545]/10 neo-border neo-shadow p-6 text-left hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(17,17,17,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_rgba(17,17,17,1)] transition-all cursor-pointer">
              <div className="flex justify-between items-start mb-2">
                <span className="text-3xl ios-emoji">🛠️</span>
                <span className="font-bold text-xs uppercase bg-black text-white px-2 py-0.5 neo-border">
                  Moderador
                </span>
              </div>
              <h2 className="text-xl font-black uppercase text-[#111111] group-hover:underline">
                Panel de Administración
              </h2>
              <p className="text-sm font-semibold text-[#555555] mt-1">
                Herramienta privada para reordenar la cola, saltar tracks, editar el catálogo de la biblioteca y banear direcciones IP.
              </p>
            </div>
          </Link>
        </div>

        {/* Footer info */}
        <div className="mt-8 pt-6 border-t border-[#111111]/10 text-xs font-bold text-[#888888] uppercase tracking-wider flex items-center justify-center gap-2">
          <span>Hecho con Next.js + Tailwind v4 + SQLite</span>
          <span className="ios-emoji">⚡</span>
        </div>
      </div>
    </main>
  );
}
