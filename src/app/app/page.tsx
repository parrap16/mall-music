'use client';

import { useState, useEffect, useRef } from 'react';
import { Music, AlertTriangle, Clock, Play, ListMusic, Plus, Send, X, Check } from 'lucide-react';

interface QueueItem {
  id: string;
  youtubeId: string;
  title: string;
  duration: number;
  thumbnail: string;
  status: 'en_espera' | 'reproduciendo' | 'finalizado';
  submittedBy: string;
  createdAt: string;
}

export default function UserApp() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Validation preview state
  const [preview, setPreview] = useState<{
    youtubeId: string;
    title: string;
    duration: number;
    thumbnail: string;
    channelTitle?: string;
  } | null>(null);

  // Queue state
  const [queue, setQueue] = useState<QueueItem[]>([]);
  
  // Cooldown states
  const [cooldownTime, setCooldownTime] = useState<number>(0); // Timestamp when cooldown ends
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0); // Seconds remaining
  
  // Client ID (generated on first load)
  const [clientId, setClientId] = useState<string>('');

  // SSE connection reference
  const eventSourceRef = useRef<EventSource | null>(null);

  // 1. Initialize Client ID and Cooldown on mount
  useEffect(() => {
    // Client ID
    let storedClientId = localStorage.getItem('rockola_client_id');
    if (!storedClientId) {
      storedClientId = 'user_' + Math.random().toString(36).substring(2, 15);
      localStorage.setItem('rockola_client_id', storedClientId);
    }
    setClientId(storedClientId);

    // Cooldown
    const storedCooldown = localStorage.getItem('rockola_cooldown_end');
    if (storedCooldown) {
      const endTime = parseInt(storedCooldown, 10);
      if (endTime > Date.now()) {
        setCooldownTime(endTime);
        setCooldownRemaining(Math.ceil((endTime - Date.now()) / 1000));
      }
    }
  }, []);

  // 2. Cooldown timer interval
  useEffect(() => {
    if (cooldownTime <= 0) return;

    const timer = setInterval(() => {
      const remaining = Math.ceil((cooldownTime - Date.now()) / 1000);
      if (remaining <= 0) {
        setCooldownTime(0);
        setCooldownRemaining(0);
        localStorage.removeItem('rockola_cooldown_end');
        clearInterval(timer);
      } else {
        setCooldownRemaining(remaining);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [cooldownTime]);

  // 3. Connect to Real-time SSE Queue Updates & Short Polling Fallback
  useEffect(() => {
    // A. EventSource connection (SSE)
    const eventSource = new EventSource('/api/queue/realtime');
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.queue) {
          setQueue(data.queue);
        }
      } catch (err) {
        console.error('Error parsing SSE data:', err);
      }
    };

    eventSource.onerror = (err) => {
      console.warn('SSE connection issue, relying on short polling fallback...');
    };

    // B. Short Polling fallback (every 1.5 seconds) to guarantee updates without manual refresh
    const fetchQueue = async () => {
      try {
        const res = await fetch('/api/queue');
        if (res.ok) {
          const data = await res.json();
          if (data.queue) {
            setQueue(data.queue);
          }
        }
      } catch (err) {
        console.error('Error polling queue:', err);
      }
    };

    const pollingInterval = setInterval(fetchQueue, 1500);

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      clearInterval(pollingInterval);
    };
  }, []);

  // 4. Handle Link Validation
  const handleValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setError(null);
    setSuccess(null);
    setPreview(null);
    setLoading(true);

    try {
      const response = await fetch('/api/youtube/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al validar el enlace');
      }

      setPreview(data.metadata);
    } catch (err: any) {
      setError(err.message || 'Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  // 5. Handle Final Song Submission
  const handleConfirmSubmit = async () => {
    if (!preview || !clientId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          youtubeId: preview.youtubeId,
          title: preview.title,
          duration: preview.duration,
          thumbnail: preview.thumbnail,
          submittedBy: clientId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        // Handle server-side active cooldown or other issues
        if (response.status === 429 && data.cooldownRemaining) {
          const newCooldownEnd = Date.now() + data.cooldownRemaining * 1000;
          setCooldownTime(newCooldownEnd);
          setCooldownRemaining(data.cooldownRemaining);
          localStorage.setItem('rockola_cooldown_end', newCooldownEnd.toString());
        }
        throw new Error(data.error || 'Error al enviar la canción');
      }

      // Success! Set 5-minute client cooldown
      const cooldownPeriod = 5 * 60 * 1000; // 5 minutes in ms
      const cooldownEnd = Date.now() + cooldownPeriod;
      setCooldownTime(cooldownEnd);
      setCooldownRemaining(300);
      localStorage.setItem('rockola_cooldown_end', cooldownEnd.toString());

      setSuccess('¡Canción enviada con éxito a la pantalla del Mall! 🚀');
      setUrl('');
      setPreview(null);
    } catch (err: any) {
      setError(err.message || 'Error al enviar la canción');
    } finally {
      setLoading(false);
    }
  };

  // Helper to format seconds to M:SS
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const isCooldownActive = cooldownRemaining > 0;
  const currentPlaying = queue.find(item => item.status === 'reproduciendo');
  const upcomingQueue = queue.filter(item => item.status === 'en_espera');

  return (
    <main className="min-h-screen bg-[#F9F9F9] text-[#111111] flex flex-col items-center">
      {/* Mobile Wrapper */}
      <div className="w-full max-w-md min-h-screen neo-border-thick bg-white flex flex-col shadow-[8px_8px_0px_0px_rgba(17,17,17,1)]">
        
        {/* Header */}
        <header className="bg-[#FFE600] neo-border-b p-5 flex flex-col justify-between items-center text-center">
          <div className="flex items-center gap-2">
            <Music className="w-6 h-6 stroke-[3]" />
            <h1 className="text-2xl font-black uppercase tracking-tighter text-[#111111]">
              PASEO MUSIC
            </h1>
          </div>
          <span className="text-[10px] font-black uppercase bg-[#111111] text-white px-2 py-0.5 mt-2 neo-border">
            🎙️ Rockola Digital Colaborativa
          </span>
        </header>

        {/* Content Area */}
        <div className="flex-1 p-5 space-y-6 overflow-y-auto">
          
          {/* Active Song Indicator */}
          {currentPlaying && (
            <div className="bg-[#FFE600] neo-border neo-shadow p-4">
              <span className="text-[10px] font-bold uppercase bg-black text-white px-2 py-0.5 neo-border inline-block mb-2">
                🎵 Sonando Ahora en el Mall
              </span>
              <h3 className="font-extrabold text-sm line-clamp-2 uppercase text-[#111111]">
                {currentPlaying.title}
              </h3>
              <p className="text-xs font-bold text-[#111111]/70 mt-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Duración: {formatDuration(currentPlaying.duration)}
              </p>
            </div>
          )}

          {/* Submission Form / Cooldown Banner */}
          <div className="bg-white neo-border neo-shadow p-5">
            <h2 className="text-lg font-black uppercase mb-3 flex items-center gap-2">
              <Plus className="w-5 h-5 stroke-[3]" /> Enviar Canción
            </h2>

            {isCooldownActive ? (
              <div className="bg-[#FFE600]/20 neo-border p-4 text-center space-y-2">
                <div className="flex justify-center">
                  <Clock className="w-10 h-10 stroke-[2.5] animate-pulse text-[#111111]" />
                </div>
                <h3 className="font-black uppercase text-sm">Modo de Espera Activo</h3>
                <p className="text-xs font-semibold text-[#555555]">
                  Has enviado una canción con éxito. Podrás enviar la siguiente en:
                </p>
                <div className="inline-block bg-[#111111] text-white font-black text-xl px-4 py-1.5 neo-border">
                  {Math.floor(cooldownRemaining / 60)}:{(cooldownRemaining % 60).toString().padStart(2, '0')}
                </div>
              </div>
            ) : (
              <form onSubmit={handleValidate} className="space-y-3">
                <p className="text-xs font-semibold text-[#555555]">
                  Pega un enlace de YouTube (Video de música, de 45s a 6min de duración):
                </p>
                
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    disabled={loading}
                    className="flex-1 bg-[#F9F9F9] neo-border px-3 py-2 text-xs font-semibold focus:outline-none focus:bg-[#FFE600]/10"
                    required
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="bg-[#FFE600] neo-border neo-shadow-sm px-4 py-2 font-black text-xs uppercase flex items-center gap-1 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all disabled:opacity-50"
                  >
                    {loading ? '...' : <Send className="w-4 h-4" />}
                  </button>
                </div>
              </form>
            )}

            {/* Error alerts */}
            {error && (
              <div className="bg-red-100 text-red-900 neo-border p-3 mt-3 flex items-start gap-2 text-xs font-bold uppercase">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Success alerts */}
            {success && (
              <div className="bg-green-100 text-green-900 neo-border p-3 mt-3 flex items-start gap-2 text-xs font-bold uppercase">
                <Check className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{success}</span>
              </div>
            )}

            {/* Song Preview & Confirm Module */}
            {preview && (
              <div className="mt-4 border-t-2 border-[#111111] pt-4 space-y-3">
                <h3 className="text-xs font-black bg-[#111111] text-white py-1 px-2 uppercase inline-block">
                  Vista Previa
                </h3>
                
                <div className="flex gap-3 bg-[#F9F9F9] neo-border p-2">
                  <img
                    src={preview.thumbnail}
                    alt={preview.title}
                    className="w-20 h-16 object-cover neo-border shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-xs line-clamp-2 uppercase leading-tight text-[#111111]">
                      {preview.title}
                    </p>
                    <p className="text-[10px] font-bold text-[#555555] truncate mt-1">
                      Canal: {preview.channelTitle}
                    </p>
                    <p className="text-[10px] font-bold text-[#111111] mt-0.5">
                      Duración: {formatDuration(preview.duration)}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleConfirmSubmit}
                    disabled={loading}
                    className="flex-1 bg-[#FFE600] neo-border neo-shadow-sm py-2 px-3 font-black text-xs uppercase flex items-center justify-center gap-1 cursor-pointer active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
                  >
                    Confirmar Envío 🚀
                  </button>
                  <button
                    onClick={() => setPreview(null)}
                    disabled={loading}
                    className="bg-white neo-border neo-shadow-sm py-2 px-3 font-black text-xs uppercase flex items-center justify-center cursor-pointer active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Upcoming Queue Section */}
          <div className="space-y-3">
            <h2 className="text-lg font-black uppercase flex items-center gap-2">
              <ListMusic className="w-5 h-5 stroke-[3]" /> Cola de Espera
            </h2>

            {upcomingQueue.length === 0 ? (
              <div className="neo-border bg-[#F9F9F9] p-6 text-center">
                <p className="text-xs font-bold text-[#888888] uppercase">
                  No hay canciones en espera.
                </p>
                <p className="text-[10px] font-bold text-[#888888] uppercase mt-1">
                  ¡Sé el primero en pedir una!
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingQueue.map((item, index) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 bg-white neo-border neo-shadow p-2.5"
                  >
                    {/* Index Badge */}
                    <div className="w-6 h-6 shrink-0 bg-[#FFE600] neo-border flex items-center justify-center font-black text-xs">
                      {index + 1}
                    </div>

                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      className="w-16 h-12 object-cover neo-border shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <p className="font-extrabold text-[11px] line-clamp-2 uppercase leading-tight">
                        {item.title}
                      </p>
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-[9px] font-bold text-[#888888] uppercase">
                          {item.submittedBy === 'autopilot' ? '🤖 Autopiloto' : '👤 Público'}
                        </span>
                        <span className="text-[9px] font-bold bg-[#F9F9F9] neo-border px-1.5 py-0.2">
                          {formatDuration(item.duration)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Fixed Footer with Scan Info / Credit */}
        <footer className="bg-white border-t-2 border-[#111111] p-3 text-center">
          <span className="text-[10px] font-bold text-[#888888] uppercase tracking-wide">
            Mall Paseo • Zona de Pantallas
          </span>
        </footer>

      </div>
    </main>
  );
}
