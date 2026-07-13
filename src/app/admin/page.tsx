'use client';

import { useState, useEffect } from 'react';
import { 
  ShieldAlert, Trash2, ArrowUp, AlertOctagon, 
  Ban, ShieldCheck, RefreshCw, Edit2, Play, Search,
  Music, ListMusic, Plus, Clock, ExternalLink
} from 'lucide-react';

interface QueueItem {
  id: string;
  youtubeId: string;
  title: string;
  duration: number;
  thumbnail: string;
  status: 'en_espera' | 'reproduciendo' | 'finalizado';
  submittedBy: string;
  clientIp: string;
  createdAt: string;
}

interface LibraryItem {
  youtubeId: string;
  title: string;
  duration: number;
  thumbnail: string;
  playCount: number;
  createdAt: string;
}

interface BannedIp {
  ip: string;
  reason: string | null;
  createdAt: string;
}

export default function AdminDashboard() {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [bans, setBans] = useState<BannedIp[]>([]);
  
  // IP banning form
  const [banIp, setBanIp] = useState('');
  const [banReason, setBanReason] = useState('');
  
  // Library editing & search
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [librarySearch, setLibrarySearch] = useState('');
  const [adminUrl, setAdminUrl] = useState('');
  const [adminSubmitting, setAdminSubmitting] = useState(false);

  // Status flags
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // 1. Fetch data from endpoints
  const fetchData = async () => {
    try {
      // Queue
      const queueRes = await fetch('/api/queue');
      const queueData = await queueRes.json();
      if (queueData.success) setQueue(queueData.queue || []);

      // Library
      const libraryRes = await fetch('/api/playlist');
      const libraryData = await libraryRes.json();
      if (libraryData.success) setLibrary(libraryData.library || []);

      // Bans
      const bansRes = await fetch('/api/admin/bans');
      const bansData = await bansRes.json();
      if (bansData.success) setBans(bansData.bans || []);
    } catch (error) {
      console.error('Error fetching admin data:', error);
    }
  };

  // Poll for updates every 2 seconds
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 2000);
    return () => clearInterval(interval);
  }, []);

  // 2. Queue Operations
  const handleSkip = async (currentQueueId: string | null) => {
    try {
      const res = await fetch('/api/queue/next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentQueueId }),
      });
      if (res.ok) {
        showMsg('Canción saltada con éxito.', 'success');
        fetchData();
      } else {
        showMsg('Error al saltar la canción.', 'error');
      }
    } catch (e) {
      showMsg('Error de conexión.', 'error');
    }
  };

  const handleMoveToTop = async (id: string) => {
    try {
      const res = await fetch('/api/admin/queue', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: 'move_to_top' }),
      });
      if (res.ok) {
        showMsg('Canción movida al inicio de la cola.', 'success');
        fetchData();
      } else {
        showMsg('Error al reordenar la cola.', 'error');
      }
    } catch (e) {
      showMsg('Error de conexión.', 'error');
    }
  };

  const handleDeleteQueue = async (id: string) => {
    if (!confirm('¿Seguro que deseas eliminar esta canción de la cola?')) return;
    try {
      const res = await fetch(`/api/admin/queue?id=${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showMsg('Eliminado de la cola.', 'success');
        fetchData();
      } else {
        showMsg('Error al eliminar.', 'error');
      }
    } catch (e) {
      showMsg('Error de conexión.', 'error');
    }
  };

  // 3. Library Operations
  const handleDeleteLibrary = async (youtubeId: string) => {
    if (!confirm('¿Seguro que deseas eliminar esta canción de la biblioteca del centro comercial?')) return;
    try {
      const res = await fetch(`/api/admin/library?youtubeId=${youtubeId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showMsg('Eliminado de la biblioteca.', 'success');
        fetchData();
      } else {
        showMsg('Error al eliminar de la biblioteca.', 'error');
      }
    } catch (e) {
      showMsg('Error de conexión.', 'error');
    }
  };

  const handleStartEditLibrary = (item: LibraryItem) => {
    setEditingId(item.youtubeId);
    setEditingTitle(item.title);
  };

  const handleSaveEditLibrary = async (youtubeId: string) => {
    if (!editingTitle.trim()) return;
    try {
      const res = await fetch('/api/admin/library', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ youtubeId, title: editingTitle }),
      });
      if (res.ok) {
        showMsg('Título actualizado con éxito.', 'success');
        setEditingId(null);
        fetchData();
      } else {
        showMsg('Error al actualizar.', 'error');
      }
    } catch (e) {
      showMsg('Error de conexión.', 'error');
    }
  };

  // 4. IP Banning Operations
  const handleBanIp = async (e?: React.FormEvent, customIp?: string) => {
    if (e) e.preventDefault();
    const targetIp = customIp || banIp;
    if (!targetIp.trim()) return;

    try {
      const res = await fetch('/api/admin/bans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          ip: targetIp.trim(), 
          reason: customIp ? 'Baneo rápido desde cola de administración' : banReason.trim() || 'Sin motivo especificado' 
        }),
      });

      if (res.ok) {
        showMsg(`IP ${targetIp} baneada con éxito.`, 'success');
        setBanIp('');
        setBanReason('');
        fetchData();
      } else {
        showMsg('Error al banear la IP.', 'error');
      }
    } catch (e) {
      showMsg('Error de conexión.', 'error');
    }
  };

  const handleUnbanIp = async (ip: string) => {
    try {
      const res = await fetch(`/api/admin/bans?ip=${ip}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showMsg(`IP ${ip} desbloqueada.`, 'success');
        fetchData();
      } else {
        showMsg('Error al desbloquear IP.', 'error');
      }
    } catch (e) {
      showMsg('Error de conexión.', 'error');
    }
  };

  const handleAdminSubmitUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUrl.trim()) return;

    setAdminSubmitting(true);
    try {
      // 1. Validate
      const valRes = await fetch('/api/youtube/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: adminUrl }),
      });
      const valData = await valRes.json();
      if (!valRes.ok) {
        showMsg(valData.error || 'Video no válido.', 'error');
        setAdminSubmitting(false);
        return;
      }

      // 2. Submit (bypassing cooldown using admin prefix)
      const subRes = await fetch('/api/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          youtubeId: valData.metadata.youtubeId,
          title: valData.metadata.title,
          duration: valData.metadata.duration,
          thumbnail: valData.metadata.thumbnail,
          submittedBy: `admin_screen_${Date.now()}`,
        }),
      });
      const subData = await subRes.json();
      if (subRes.ok) {
        showMsg('Video añadido a la cola correctamente.', 'success');
        setAdminUrl('');
        fetchData();
      } else {
        showMsg(subData.error || 'Error al añadir a la cola.', 'error');
      }
    } catch (err) {
      showMsg('Error de red al añadir el video.', 'error');
    } finally {
      setAdminSubmitting(false);
    }
  };

  const handleEnqueueFromLibrary = async (song: any) => {
    try {
      const response = await fetch('/api/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          youtubeId: song.youtubeId,
          title: song.title,
          duration: song.duration || 180,
          thumbnail: song.thumbnail,
          submittedBy: `admin_screen_${Date.now()}` // Bypass cooldown check
        })
      });
      if (response.ok) {
        showMsg(`"${song.title}" añadida a la cola.`, 'success');
        fetchData();
      } else {
        const data = await response.json();
        showMsg(data.error || 'Error al encolar.', 'error');
      }
    } catch (err) {
      showMsg('Error de red al añadir el video.', 'error');
    }
  };

  // Helpers
  const showMsg = (text: string, type: 'success' | 'error') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3000);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const currentPlaying = queue.find(item => item.status === 'reproduciendo');
  const upcomingQueue = queue.filter(item => item.status === 'en_espera');
  
  const filteredLibrary = library.filter(item => 
    item.title.toLowerCase().includes(librarySearch.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-[#F9F9F9] text-[#111111] p-6 flex flex-col font-sans">
      
      {/* Top Admin Header */}
      <header className="bg-[#FFE600] neo-border-thick neo-shadow p-5 flex justify-between items-center shrink-0 mb-8">
        <div className="flex items-center gap-3">
          <ShieldAlert className="w-9 h-9 stroke-[2.5]" />
          <div>
            <h1 className="text-2xl md:text-3xl font-black uppercase tracking-tighter text-[#111111] leading-none">
              CENTRO DE CONTROL ADMINISTRATIVO
            </h1>
            <p className="text-[10px] font-black uppercase bg-[#111111] text-white px-2 py-0.5 mt-1.5 inline-block neo-border">
              🛠️ Moderación de base de datos, cola de espera y bloqueos IP
            </p>
          </div>
        </div>

        <button 
          onClick={fetchData}
          className="bg-white neo-border neo-shadow-sm px-4 py-2 font-black text-xs uppercase flex items-center gap-2 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Actualizar</span>
        </button>
      </header>

      {/* Floating Status Message Alert */}
      {message && (
        <div className={`fixed top-6 right-6 z-50 neo-border-thick p-4 font-black text-xs uppercase neo-shadow ${
          message.type === 'success' ? 'bg-[#FFE600] text-black' : 'bg-red-500 text-white'
        }`}>
          {message.text}
        </div>
      )}

      {/* Main Admin Grid Dashboard Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* LEFT COLUMN: Queue Editor (5/12) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white neo-border-thick neo-shadow-lg p-5">
            <h2 className="text-xl font-black uppercase border-b-2 border-[#111111] pb-3 mb-5 flex items-center gap-2">
              <ListMusic className="w-6 h-6 stroke-[2.5]" /> Cola Activa
            </h2>

            {/* Quick Upload Form for Admin */}
            <form onSubmit={handleAdminSubmitUrl} className="mb-6 flex gap-2">
              <input
                type="text"
                placeholder="Pegar enlace de YouTube para añadir..."
                value={adminUrl}
                onChange={(e) => setAdminUrl(e.target.value)}
                disabled={adminSubmitting}
                className="flex-1 bg-[#F9F9F9] neo-border px-3 py-2 text-xs font-semibold focus:outline-none focus:bg-white"
                required
              />
              <button
                type="submit"
                disabled={adminSubmitting}
                className="bg-[#FFE600] neo-border neo-shadow-sm px-4 py-2 font-black text-xs uppercase flex items-center gap-1 hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_rgba(17,17,17,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer disabled:opacity-50"
              >
                {adminSubmitting ? 'Añadiendo...' : 'Añadir ➕'}
              </button>
            </form>

            {/* Currently Playing Control */}
            <div className="bg-[#FFE600] neo-border p-4 mb-6 relative">
              <span className="text-[9px] font-black uppercase bg-black text-white px-2 py-0.5 neo-border inline-block mb-2">
                🔊 Sonando Ahora
              </span>
              {currentPlaying ? (
                <div className="space-y-3">
                  <h3 className="font-extrabold text-sm uppercase line-clamp-2 leading-tight">
                    {currentPlaying.title}
                  </h3>
                  <div className="flex justify-between items-center text-[10px] font-bold">
                    <span>IP: {currentPlaying.clientIp}</span>
                    <span>Modo: {currentPlaying.submittedBy.startsWith('admin_') ? '👑 Admin' : currentPlaying.submittedBy === 'autopilot' ? '🤖 Autopiloto' : '👤 Público'}</span>
                  </div>
                  <button
                    onClick={() => handleSkip(currentPlaying.id)}
                    className="w-full bg-white text-black neo-border neo-shadow-sm py-2 font-black text-xs uppercase flex items-center justify-center gap-2 hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_rgba(17,17,17,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-black stroke-[3]" /> Saltar Canción ⏭️
                  </button>
                </div>
              ) : (
                <p className="text-xs font-bold text-[#111111]/70 uppercase">
                  No hay reproducciones activas. El Autopiloto arrancará al saltar.
                </p>
              )}
            </div>

            {/* Upcoming Queue List */}
            <h3 className="font-black text-xs uppercase mb-3 text-[#555555]">
              Siguientes en Cola ({upcomingQueue.length})
            </h3>
            
            {upcomingQueue.length === 0 ? (
              <div className="bg-[#F9F9F9] neo-border p-6 text-center text-xs font-bold text-gray-400 uppercase">
                No hay elementos en espera.
              </div>
            ) : (
              <div className="space-y-4">
                {upcomingQueue.map((item, index) => (
                  <div 
                    key={item.id}
                    className="bg-[#F9F9F9] neo-border p-3 flex gap-3 items-center hover:bg-white transition-colors"
                  >
                    <div className="w-6 h-6 shrink-0 bg-[#FFE600] neo-border flex items-center justify-center font-black text-xs">
                      {index + 1}
                    </div>

                    <img 
                      src={item.thumbnail}
                      alt={item.title}
                      className="w-16 h-12 object-cover neo-border shrink-0 bg-black"
                    />

                    <div className="flex-1 min-w-0">
                      <h4 className="font-extrabold text-xs uppercase line-clamp-1 leading-tight text-[#111111]">
                        {item.title}
                      </h4>
                      <p className="text-[9px] font-bold text-gray-500 mt-1 flex justify-between items-center">
                        <span>IP: {item.clientIp}</span>
                        <span>{formatDuration(item.duration)}</span>
                      </p>
                      
                      {/* Action buttons inside queue item */}
                      <div className="flex gap-2 mt-2">
                        {/* Move to Top */}
                        <button
                          onClick={() => handleMoveToTop(item.id)}
                          className="bg-white neo-border px-2 py-1 text-[8px] font-black uppercase flex items-center gap-0.5 hover:bg-[#FFE600] transition-colors cursor-pointer"
                          title="Subir al inicio de la cola"
                        >
                          <ArrowUp className="w-3 h-3 stroke-[3]" /> Subir
                        </button>
                        
                        {/* Quick Ban IP */}
                        {item.clientIp !== '127.0.0.1' && (
                          <button
                            onClick={() => handleBanIp(undefined, item.clientIp)}
                            className="bg-white neo-border px-2 py-1 text-[8px] font-black uppercase text-red-500 flex items-center gap-0.5 hover:bg-red-500 hover:text-white transition-colors cursor-pointer"
                            title="Banear IP del cliente"
                          >
                            <Ban className="w-3 h-3 stroke-[3]" /> Banear IP
                          </button>
                        )}

                        {/* Delete Queue */}
                        <button
                          onClick={() => handleDeleteQueue(item.id)}
                          className="bg-white neo-border px-2 py-1 text-[8px] font-black uppercase text-red-600 flex items-center gap-0.5 hover:bg-red-100 transition-colors ml-auto cursor-pointer"
                          title="Remover de la cola"
                        >
                          <Trash2 className="w-3 h-3" /> Eliminar
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* MIDDLE COLUMN: Library Editor (4/12) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white neo-border-thick neo-shadow-lg p-5">
            <h2 className="text-xl font-black uppercase border-b-2 border-[#111111] pb-3 mb-5 flex items-center gap-2">
              <Music className="w-6 h-6 stroke-[2.5]" /> Biblioteca Mall
            </h2>

            {/* Search filter input */}
            <div className="relative mb-4 flex gap-2">
              <div className="flex-1 relative">
                <input
                  type="text"
                  placeholder="Buscar canción..."
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  className="w-full bg-[#F9F9F9] neo-border px-3 py-2 text-xs font-semibold focus:outline-none focus:bg-white"
                />
                <Search className="w-4 h-4 text-gray-400 absolute right-3 top-2.5" />
              </div>
            </div>

            {/* Library list scrollable */}
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
              {filteredLibrary.length === 0 ? (
                <div className="bg-[#F9F9F9] neo-border p-6 text-center text-xs font-bold text-gray-400 uppercase">
                  No hay canciones guardadas.
                </div>
              ) : (
                filteredLibrary.map((item) => (
                  <div 
                    key={item.youtubeId}
                    className="bg-[#F9F9F9] neo-border p-3 flex gap-3 items-start hover:bg-white transition-colors"
                  >
                    <img 
                      src={item.thumbnail}
                      alt={item.title}
                      className="w-16 h-12 object-cover neo-border shrink-0 bg-black mt-1"
                    />

                    <div className="flex-1 min-w-0">
                      {editingId === item.youtubeId ? (
                        <div className="space-y-2">
                          <input 
                            type="text"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            className="w-full bg-white neo-border px-2 py-1 text-xs font-extrabold"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleSaveEditLibrary(item.youtubeId)}
                              className="bg-[#FFE600] neo-border px-2 py-0.5 text-[8px] font-black uppercase cursor-pointer"
                            >
                              Guardar
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="bg-white neo-border px-2 py-0.5 text-[8px] font-black uppercase cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <h4 className="font-extrabold text-xs uppercase line-clamp-2 leading-tight text-[#111111]">
                            {item.title}
                          </h4>
                          <p className="text-[9px] font-bold text-gray-400 mt-1">
                            Play Count: <span className="text-[#111111] bg-[#FFE600] px-1.5 py-0.2 neo-border font-black">🔊 {item.playCount}</span>
                          </p>
                          
                          <div className="flex gap-2 mt-2">
                            <button
                              onClick={() => handleStartEditLibrary(item)}
                              className="bg-white neo-border px-2 py-1 text-[8px] font-black uppercase flex items-center gap-0.5 hover:bg-gray-100 cursor-pointer"
                            >
                              <Edit2 className="w-2.5 h-2.5" /> Editar
                            </button>
                            
                            <button
                              onClick={() => handleDeleteLibrary(item.youtubeId)}
                              className="bg-white neo-border px-2 py-1 text-[8px] font-black uppercase text-red-500 flex items-center gap-0.5 hover:bg-red-100 cursor-pointer"
                            >
                              <Trash2 className="w-2.5 h-2.5" /> Borrar
                            </button>

                            <button
                              onClick={() => handleEnqueueFromLibrary(item)}
                              className="bg-[#FFE600] neo-border px-2 py-1 text-[8px] font-black uppercase flex items-center gap-0.5 hover:bg-[#FFE600]/80 cursor-pointer ml-auto"
                            >
                              Encolar ➕
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: IP Bans Control (3/12) */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* Ban Form Card */}
          <div className="bg-white neo-border-thick neo-shadow-lg p-5">
            <h2 className="text-xl font-black uppercase border-b-2 border-[#111111] pb-3 mb-5 flex items-center gap-2">
              <Ban className="w-6 h-6 stroke-[2.5]" /> Bloquear IP
            </h2>

            <form onSubmit={(e) => handleBanIp(e)} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-[#555555]">Dirección IP</label>
                <input
                  type="text"
                  placeholder="Ej: 192.168.100.15"
                  value={banIp}
                  onChange={(e) => setBanIp(e.target.value)}
                  className="w-full bg-[#F9F9F9] neo-border px-3 py-2 text-xs font-semibold focus:outline-none focus:bg-white"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-[#555555]">Motivo de Bloqueo</label>
                <input
                  type="text"
                  placeholder="Ej: Envío masivo de shitpost"
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  className="w-full bg-[#F9F9F9] neo-border px-3 py-2 text-xs font-semibold focus:outline-none focus:bg-white"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-[#FFE600] neo-border neo-shadow-sm py-2 font-black text-xs uppercase flex items-center justify-center gap-1 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
              >
                <AlertOctagon className="w-4 h-4" /> Bloquear IP 🚫
              </button>
            </form>
          </div>

          {/* Blocklist Table Card */}
          <div className="bg-white neo-border-thick neo-shadow-lg p-5">
            <h3 className="font-black text-sm uppercase border-b-2 border-[#111111] pb-2 mb-4 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 stroke-[2.5]" /> IPs Bloqueadas ({bans.length})
            </h3>

            {bans.length === 0 ? (
              <div className="bg-[#F9F9F9] neo-border p-4 text-center text-xs font-bold text-gray-400 uppercase">
                Ninguna IP bloqueada.
              </div>
            ) : (
              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                {bans.map((ban) => (
                  <div 
                    key={ban.ip}
                    className="bg-[#F9F9F9] neo-border p-2.5 flex justify-between items-center"
                  >
                    <div className="min-w-0">
                      <p className="font-black text-xs text-[#111111] truncate">{ban.ip}</p>
                      <p className="text-[9px] font-bold text-red-500 truncate leading-tight mt-0.5">
                        {ban.reason || 'Sin motivo'}
                      </p>
                    </div>
                    <button
                      onClick={() => handleUnbanIp(ban.ip)}
                      className="bg-white neo-border px-2 py-1 text-[8px] font-black uppercase hover:bg-green-100 cursor-pointer shrink-0"
                    >
                      Desban 🔓
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>

    </main>
  );
}
