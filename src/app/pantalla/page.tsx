'use client';

import { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Tv, QrCode, Clock, ListMusic, Music, Volume2, Sparkles, Database } from 'lucide-react';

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

export default function MallScreen() {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [playerReady, setPlayerReady] = useState(false);
  const [currentVideo, setCurrentVideo] = useState<QueueItem | null>(null);
  
  // Library, Time-Tracking and Error States
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'queue' | 'library'>('queue');
  const [libraryItems, setLibraryItems] = useState<any[]>([]);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [hudPhase, setHudPhase] = useState<'playing' | 'next'>('playing');

  // Alternates between showing Now Playing details (playing) and Next Song preview (next)
  useEffect(() => {
    const timer = setInterval(() => {
      setHudPhase(prev => (prev === 'playing' ? 'next' : 'playing'));
    }, 25000);
    return () => clearInterval(timer);
  }, []);

  const playerRef = useRef<any>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const isTransitioningRef = useRef<boolean>(false);
  const timeTrackingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const currentVideoRef = useRef<QueueItem | null>(null);

  // Sync ref with currentVideo state to avoid closure issues in callbacks
  useEffect(() => {
    currentVideoRef.current = currentVideo;
  }, [currentVideo]);

  // Start checking time remaining of current video
  const startTimeTracking = () => {
    stopTimeTracking();
    timeTrackingIntervalRef.current = setInterval(() => {
      if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
        try {
          const duration = playerRef.current.getDuration();
          const current = playerRef.current.getCurrentTime();
          if (duration > 0) {
            setTimeRemaining(duration - current);
          }
        } catch (e) {
          // Ignorar si el reproductor está cargando
        }
      }
    }, 500);
  };

  // Stop checking time remaining
  const stopTimeTracking = () => {
    if (timeTrackingIntervalRef.current) {
      clearInterval(timeTrackingIntervalRef.current);
      timeTrackingIntervalRef.current = null;
    }
  };

  // Clean up interval on unmount
  useEffect(() => {
    return () => {
      stopTimeTracking();
    };
  }, []);

  // Fetch Trained Mall Library items
  const fetchLibrary = async () => {
    try {
      const response = await fetch('/api/playlist');
      const data = await response.json();
      if (data.success) {
        setLibraryItems(data.library || []);
      }
    } catch (err) {
      console.error('Error fetching library:', err);
    }
  };

  // Fetch library on mount and when queue shifts (a finished song triggers database updates)
  useEffect(() => {
    fetchLibrary();
  }, [queue]);

  // Admin directly enqueues a song from the trained list on screen click
  const handleEnqueueFromLibrary = async (song: any) => {
    try {
      const response = await fetch('/api/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          youtubeId: song.youtubeId,
          title: song.title,
          duration: song.duration,
          thumbnail: song.thumbnail,
          submittedBy: `admin_screen_${Date.now()}` // Bypass cooldown check
        })
      });
      if (response.ok) {
        setActiveTab('queue');
      } else {
        const data = await response.json();
        alert(data.error || 'Error al encolar');
      }
    } catch (err) {
      console.error('Error adding from library:', err);
    }
  };

  // 1. Set up QR Code URL client-side pointing to the computer's network IP address
  useEffect(() => {
    const getNetworkOrigin = async () => {
      try {
        const res = await fetch('/api/network-ip');
        const data = await res.json();
        if (data.ip && data.ip !== '127.0.0.1') {
          const port = window.location.port ? `:${window.location.port}` : '';
          setQrUrl(`http://${data.ip}${port}/app`);
        } else {
          setQrUrl(`${window.location.origin}/app`);
        }
      } catch (err) {
        setQrUrl(`${window.location.origin}/app`);
      }
    };
    getNetworkOrigin();
  }, []);

  // 2. Load YouTube Iframe Player API
  useEffect(() => {
    // Inject the YouTube Iframe Player API script
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    const firstScriptTag = document.getElementsByTagName('script')[0];
    if (firstScriptTag && firstScriptTag.parentNode) {
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    } else {
      document.head.appendChild(tag);
    }

    // Set global callback for YouTube API
    (window as any).onYouTubeIframeAPIReady = () => {
      setPlayerReady(true);
    };

    return () => {
      // Clean up globals if necessary, but typically fine to leave
      (window as any).onYouTubeIframeAPIReady = null;
    };
  }, []);

  // 3. Connect to Real-time SSE updates & Short Polling Fallback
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

    // B. Short Polling fallback (every 1.5 seconds) to ensure 100% reliable updates without page refresh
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

  // 4. Synchronize state and player
  useEffect(() => {
    const activeItem = queue.find(item => item.status === 'reproduciendo');
    const nextWaiting = queue.find(item => item.status === 'en_espera');
    
    // If there is an active item in DB, but we aren't playing it yet
    if (activeItem) {
      if (!currentVideo || currentVideo.id !== activeItem.id) {
        setCurrentVideo(activeItem);
        if (playerReady) {
          playVideo(activeItem.youtubeId);
        }
      }
    } else if (nextWaiting) {
      // If there is no active playing item but we have waiting items, trigger next video transition
      if (!isTransitioningRef.current) {
        triggerNextVideo(currentVideo?.id || null);
      }
    } else {
      // No active video and no waiting items: enter Standby Mode
      if (currentVideo !== null) {
        setCurrentVideo(null);
        setTimeRemaining(null);
        if (playerRef.current && typeof playerRef.current.stopVideo === 'function') {
          try {
            playerRef.current.stopVideo();
          } catch (e) {
            console.error('Error stopping video:', e);
          }
        }
      }
    }
  }, [queue, playerReady]);

  // 5. Initialize YouTube Player when player is ready and a video is set
  const playVideo = (youtubeId: string) => {
    setPlaybackError(null);
    if (!(window as any).YT || !(window as any).YT.Player) {
      console.warn('YouTube Player API not loaded yet');
      return;
    }

    if (playerRef.current && typeof playerRef.current.loadVideoById === 'function') {
      setPlaybackError(null);
      setTimeRemaining(null);
      // If player already exists, just load the new video ID
      try {
        playerRef.current.loadVideoById({
          videoId: youtubeId,
          suggestedQuality: 'hd720'
        });
      } catch (e) {
        console.error('Error loading video by ID:', e);
      }
    } else {
      // Create a new YT.Player instance programmatically
      playerRef.current = null;
      try {
        playerRef.current = new (window as any).YT.Player('mall-yt-player', {
          height: '100%',
          width: '100%',
          videoId: youtubeId,
          playerVars: {
            autoplay: 1,
            controls: 0,       // Hide controls
            rel: 0,            // Don't show related videos from other channels
            showinfo: 0,       // Hide video title and uploader before video starts
            disablekb: 1,      // Disable keyboard controls
            modestbranding: 1, // Hide YouTube logo as much as possible
            iv_load_policy: 3, // Hide video annotations
            cc_load_policy: 0  // Disable captions/subtitles by default
          },
          events: {
            onReady: (event: any) => {
              event.target.playVideo();
              try {
                if (typeof event.target.unloadModule === 'function') {
                  event.target.unloadModule('captions');
                  event.target.unloadModule('cc');
                }
              } catch (e) {
                // Ignorar
              }
            },
            onStateChange: (event: any) => {
              if (event.data === (window as any).YT.PlayerState.ENDED) {
                stopTimeTracking();
                setTimeRemaining(null);
                handleVideoEnded();
              } else if (event.data === (window as any).YT.PlayerState.PLAYING) {
                startTimeTracking();
                try {
                  if (typeof event.target.unloadModule === 'function') {
                    event.target.unloadModule('captions');
                    event.target.unloadModule('cc');
                  }
                } catch (e) {
                  // Ignorar
                }
              } else if (event.data === (window as any).YT.PlayerState.PAUSED) {
                stopTimeTracking();
              }
            },
            onError: (event: any) => {
              console.error('YouTube Player Error:', event.data);
              let errMsg = 'Error al reproducir el video';
              if (event.data === 150 || event.data === 101) {
                errMsg = '⚠️ VIDEO RESTRINGIDO (El autor no permite reproducirlo fuera de YouTube)';
              } else if (event.data === 2) {
                errMsg = '⚠️ ID de Video YouTube Incorrecto';
              } else if (event.data === 5) {
                errMsg = '⚠️ Error en el Reproductor de YouTube';
              }
              setPlaybackError(errMsg);
              
              // Skip automatically in 1.5 seconds so the screen doesn't freeze
              setTimeout(() => {
                setPlaybackError(null);
                handleVideoEnded();
              }, 1500);
            }
          }
        });
      } catch (e) {
        console.error('Failed to create YouTube Player instance:', e);
      }
    }
  };

  // 6. Handle Transition to Next Video on End
  const handleVideoEnded = () => {
    if (isTransitioningRef.current) return;
    stopTimeTracking();
    setTimeRemaining(null);
    triggerNextVideo(currentVideoRef.current?.id || null);
  };

  const triggerNextVideo = async (completedId: string | null) => {
    isTransitioningRef.current = true;
    try {
      const response = await fetch('/api/queue/next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentQueueId: completedId }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch next song');
      }

      if (data.nextVideo) {
        setCurrentVideo(data.nextVideo);
        if (playerReady) {
          playVideo(data.nextVideo.youtubeId);
        }
      } else {
        setCurrentVideo(null);
        setTimeRemaining(null);
        if (playerRef.current && typeof playerRef.current.stopVideo === 'function') {
          try {
            playerRef.current.stopVideo();
          } catch (e) {
            // Ignorar
          }
        }
      }
    } catch (err) {
      console.error('Error fetching next video:', err);
    } finally {
      // Hold transition lock briefly to prevent duplicate queries
      setTimeout(() => {
        isTransitioningRef.current = false;
      }, 1000);
    }
  };

  // Helper to format seconds to M:SS
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const upcomingQueue = queue.filter(item => item.status === 'en_espera');

  // Compute Outro transitions status (last 20 seconds of a song)
  let outroState: 'none' | 'outro_qr' | 'outro_next' = 'none';
  if (currentVideo && timeRemaining !== null && timeRemaining <= 20) {
    if (timeRemaining > 10) {
      outroState = 'outro_qr';
    } else {
      outroState = 'outro_next';
    }
  }

  return (
    <main className="relative w-screen h-screen bg-black text-[#111111] overflow-hidden">
      
      {/* 1. Video Player Container (Shrinks to 68% width during outro) */}
      <div className={`absolute top-0 left-0 h-full bg-black transition-all duration-1000 ease-in-out z-0 ${
        outroState !== 'none' ? 'w-[68%]' : 'w-full'
      }`}>
        <div id="mall-yt-player" className="w-full h-full absolute inset-0 pointer-events-none"></div>
        
        {/* Playback Error Overlay (e.g. Restricted Video / Error 150) */}
        {playbackError && (
          <div className="absolute inset-0 bg-[#FF4545] flex flex-col items-center justify-center p-6 text-center text-black z-20 space-y-4">
            <div className="inline-block bg-black text-white px-3 py-1 font-black text-xs uppercase neo-border mb-2 animate-bounce">
              ⚠️ ALERTA DE VIDEO
            </div>
            <h2 className="text-3xl md:text-5xl font-black uppercase tracking-tighter max-w-2xl leading-none">
              Video No Reproducible
            </h2>
            <p className="text-sm font-black uppercase bg-white neo-border px-4 py-2 max-w-lg leading-normal neo-shadow">
              {playbackError}
            </p>
            <p className="text-base font-bold uppercase animate-pulse">
              Saltando pista automáticamente en 1.5s...
            </p>
          </div>
        )}

        {/* Standby QR Screen in center when no songs are playing (Autopilot disabled, clean state) */}
        {!currentVideo && !playbackError && (
          <div className="absolute inset-0 bg-[#FFE600] flex flex-col items-center justify-center p-8 text-center z-30 space-y-6">
            <h1 className="text-5xl md:text-7xl font-black uppercase tracking-tighter text-[#111111] leading-none mb-2 animate-pulse">
              ESCANEA Y CANTA
            </h1>
            <div className="bg-white p-6 neo-border-thick shadow-[8px_8px_0px_rgba(17,17,17,1)] flex items-center justify-center shrink-0">
              {qrUrl ? (
                <QRCodeSVG value={qrUrl} size={260} level="H" />
              ) : (
                <div className="w-[260px] h-[260px] bg-gray-200 animate-pulse"></div>
              )}
            </div>
            <div className="bg-white neo-border p-5 max-w-xl shadow-[6px_6px_0px_rgba(17,17,17,1)]">
              <p className="text-lg md:text-xl font-extrabold uppercase text-[#111111]">
                Agrega una canción a la cola de Mall Paseo Music ¡Y a Bailar!
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 2. Side Panel Container (Slides in from the right during outro) */}
      <div className={`absolute top-0 right-0 h-full w-[32%] bg-[#FFE600] border-l-4 border-black transition-all duration-1000 ease-in-out z-20 overflow-hidden ${
        outroState !== 'none' ? 'translate-x-0' : 'translate-x-full'
      }`}>
        <div className="relative w-full h-full p-8 flex flex-col">
          
          {/* 2.1 Outro QR Header (Visible ONLY during outro_qr) */}
          <div className={`absolute top-16 left-6 right-6 text-center transition-all duration-700 ease-in-out ${
            outroState === 'outro_qr' ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'
          }`}>
            <h2 className="text-3xl font-black uppercase tracking-tighter text-[#111111] leading-none mb-3">
              ESCANEA Y CANTA
            </h2>
            <p className="text-xs font-extrabold uppercase text-[#111111]/80 max-w-xs mx-auto leading-tight">
              Agrega una canción a la cola de Mall Paseo Music ¡Y a Bailar!
            </p>
          </div>

          {/* 2.2 Next Song Header Card (Visible ONLY during outro_next - Centered vertically if there is only 1 song) */}
          <div className={`absolute left-6 right-6 text-center transition-all duration-700 ease-in-out ${
            outroState === 'outro_next' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
          } ${
            upcomingQueue.length === 1 
              ? 'top-0 bottom-[240px] flex flex-col justify-center' 
              : 'top-8'
          }`}>
            <h2 className="text-2xl font-black uppercase tracking-tighter text-black leading-none mb-4">
              SIGUIENTE CANCIÓN
            </h2>
            {upcomingQueue.length > 0 ? (
              <>
                {/* Main next song card */}
                <div className="bg-white p-4 neo-border-thick shadow-[6px_6px_0px_rgba(17,17,17,1)] w-full max-w-[340px] mx-auto text-center flex flex-col gap-3">
                  <img
                    src={upcomingQueue[0].thumbnail}
                    alt={upcomingQueue[0].title}
                    className="w-full h-44 object-cover neo-border bg-black"
                  />
                  <p className="font-extrabold text-sm text-[#111111] line-clamp-2 uppercase leading-tight">
                    {upcomingQueue[0].title}
                  </p>
                </div>

                {/* List of subsequent songs if there are more in queue */}
                {upcomingQueue.length > 1 && (
                  <div className="mt-4 space-y-2 text-left w-full max-w-[340px] mx-auto animate-fade-in">
                    <p className="text-[9px] font-black uppercase tracking-wider text-[#111111]/70 border-b border-[#111111]/20 pb-1 mb-1.5">
                      A CONTINUACIÓN
                    </p>
                    {upcomingQueue.slice(1, 3).map((song, index) => (
                      <div key={song.id} className="bg-white/80 p-2 neo-border flex items-center gap-2.5 shadow-[2px_2px_0px_rgba(17,17,17,1)]">
                        <img src={song.thumbnail} className="w-12 h-9 object-cover border border-black shrink-0 bg-black" />
                        <div className="min-w-0 flex-1">
                          <p className="font-extrabold text-[10px] text-[#111111] line-clamp-1 uppercase leading-none">
                            {index + 2}. {song.title}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="bg-white p-4 neo-border shadow-[4px_4px_0px_rgba(17,17,17,1)] w-full max-w-[340px] mx-auto text-center">
                <Sparkles className="w-6 h-6 text-gray-400 mx-auto mb-1 animate-spin" />
                <p className="text-[10px] font-black uppercase text-[#888888]">
                  Ninguna canción en cola
                </p>
              </div>
            )}
          </div>

          {/* 2.3 QR Code Wrapper: Animates from CENTER (large) to BOTTOM (scaled down) */}
          <div className={`absolute left-1/2 -translate-x-1/2 transition-all duration-700 ease-in-out flex flex-col items-center z-10 ${
            outroState === 'outro_qr' 
              ? 'top-1/2 -translate-y-1/2 mt-12 scale-100' 
              : 'bottom-8 scale-90'
          }`}>
            <div className="bg-white p-3.5 neo-border shadow-[6px_6px_0px_rgba(17,17,17,1)] flex items-center justify-center shrink-0">
              {qrUrl ? (
                <QRCodeSVG value={qrUrl} size={outroState === 'outro_qr' ? 300 : 160} level="M" className="transition-all duration-700 ease-in-out" />
              ) : (
                <div className="w-[160px] h-[160px] bg-gray-200 animate-pulse"></div>
              )}
            </div>
            <span className="text-[10px] font-black uppercase bg-black text-[#FFE600] px-3.5 py-1 neo-border mt-3 shadow-[3px_3px_0px_rgba(17,17,17,1)]">
              ¡PIDE YA!
            </span>
          </div>

        </div>
      </div>

      {/* 3. Standard HUD Overlay Layer (Fades out when outro side panel is active) */}
      <div className={`absolute inset-0 w-full h-full pointer-events-none z-10 p-8 flex flex-col justify-between transition-all duration-1000 ease-in-out ${
        outroState !== 'none' ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100'
      }`}>
        
        {/* TOP HUD SECTION */}
        <div className="flex justify-between items-start w-full relative h-20">
          {/* Top Left Spacer */}
          <div className="w-10 h-10"></div>

          {/* Top Center: MALL PASEO MUSIC (Centered top absolutely) */}
          <div className="bg-[#FFE600] neo-border px-6 py-2.5 text-xs font-black uppercase tracking-widest shadow-[4px_4px_0px_0px_rgba(17,17,17,1)] absolute top-0 left-1/2 -translate-x-1/2 z-20">
            MALL PASEO MUSIC
          </div>

          {/* Top Right: ONLY QR CODE (Only visible when active song playing to keep standby screen clean) */}
          {currentVideo && (
            <div className={`bg-white p-3.5 neo-border shadow-[6px_6px_0px_0px_rgba(17,17,17,1)] flex items-center justify-center shrink-0 absolute top-0 right-0 transition-all duration-1000 ease-in-out ${
              hudPhase === 'playing' ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'
            }`}>
              {qrUrl ? (
                <QRCodeSVG value={qrUrl} size={160} level="M" />
              ) : (
                <div className="w-[160px] h-[160px] bg-gray-200 animate-pulse"></div>
              )}
            </div>
          )}
        </div>

        {/* BOTTOM HUD SECTION */}
        <div className="flex justify-between items-end w-full relative min-h-[140px]">
          
          {/* Bottom Center: Current Song metadata - wide, short, and centered absolutely to cover forced subtitles */}
          {currentVideo ? (
            <div className={`bg-[#FFE600] neo-border-thick shadow-[8px_8px_0px_0px_rgba(17,17,17,1)] py-3 px-6 w-[680px] text-center flex flex-col items-center justify-center absolute bottom-0 left-1/2 -translate-x-1/2 z-20 transition-all duration-1000 ease-in-out ${
              hudPhase === 'playing' ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'
            }`}>
              <span className="text-[10px] font-black uppercase bg-black text-[#FFE600] px-2.5 py-0.5 neo-border mb-1.5 inline-block">
                Sonando Ahora
              </span>
              
              {/* Ticker / Lateral Scrolling Title */}
              <div className="w-[620px] overflow-hidden whitespace-nowrap flex pb-1">
                <div className="animate-marquee whitespace-nowrap pr-8 text-2xl font-black uppercase text-[#111111] leading-none">
                  {currentVideo.title} &nbsp;&bull;&nbsp;&nbsp;
                </div>
                <div className="animate-marquee whitespace-nowrap pr-8 text-2xl font-black uppercase text-[#111111] leading-none">
                  {currentVideo.title} &nbsp;&bull;&nbsp;&nbsp;
                </div>
              </div>
            </div>
          ) : (
            <div className={`bg-white neo-border py-2.5 px-6 shadow-[4px_4px_0px_0px_rgba(17,17,17,1)] absolute bottom-0 left-1/2 -translate-x-1/2 z-20 transition-all duration-1000 ease-in-out ${
              hudPhase === 'playing' ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'
            }`}>
              <p className="text-xs font-black uppercase">Esperando cola...</p>
            </div>
          )}

          {/* Bottom Right: Next Song thumbnail & title preview (Only shown if queue has waiting items) */}
          {upcomingQueue.length > 0 && (
            <div className={`bg-white neo-border-thick shadow-[8px_8px_0px_0px_rgba(17,17,17,1)] p-5 max-w-md flex items-center gap-5 absolute bottom-0 right-0 z-10 shrink-0 transition-all duration-1000 ease-in-out ${
              hudPhase === 'next' ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'
            }`}>
              <img
                src={upcomingQueue[0].thumbnail}
                alt={upcomingQueue[0].title}
                className="w-24 h-18 object-cover neo-border shrink-0 bg-black"
              />
              <div className="min-w-0">
                <span className="text-[9px] font-black uppercase bg-[#FFE600] text-black px-2 py-0.5 neo-border inline-block mb-2">
                  SIGUIENTE
                </span>
                <p className="font-extrabold text-sm text-[#111111] line-clamp-2 uppercase leading-snug">
                  {upcomingQueue[0].title}
                </p>
              </div>
            </div>
          )}
        </div>

      </div>

    </main>
  );
}
