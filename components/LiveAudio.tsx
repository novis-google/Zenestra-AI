
import React, { useEffect, useRef, useState } from 'react';
import { createLiveSession, decodeBase64, decodeAudioData } from '../services/geminiService';
import { LiveServerMessage } from '@google/genai';
import { Mic, MicOff, Volume2, Radio, X, Loader2 } from 'lucide-react';

interface LiveModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LiveModal: React.FC<LiveModalProps> = ({ isOpen, onClose }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const inputAudioContext = useRef<AudioContext | null>(null);
  const outputAudioContext = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const activeSessionRef = useRef<any>(null); // Menyimpan sesi aktif langsung
  
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Effect: Handle Open/Close
  useEffect(() => {
    let mounted = true;
    
    if (isOpen) {
        // Jeda sedikit untuk memastikan DOM siap & state sebelumnya bersih
        const timer = setTimeout(() => {
            if (mounted) startSession();
        }, 100);
        return () => {
            mounted = false;
            clearTimeout(timer);
        };
    } else {
        cleanup();
    }
  }, [isOpen]);

  // Effect: Cleanup on Unmount
  useEffect(() => {
    return () => {
        cleanup();
    };
  }, []);

  const cleanup = async () => {
    console.log("Cleaning up Live Session...");

    // 1. Tutup Koneksi Gemini
    if (activeSessionRef.current) {
        try {
            await activeSessionRef.current.close();
            console.log("Gemini session closed.");
        } catch (e) {
            console.error("Error closing Gemini session:", e);
        }
        activeSessionRef.current = null;
    }

    // 2. Hentikan Stream Mikrofon
    if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
    }

    // 3. Putus Audio Node Input
    if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
    }
    if (sourceRef.current) {
        sourceRef.current.disconnect();
        sourceRef.current = null;
    }

    // 4. Tutup Audio Contexts
    if (inputAudioContext.current) {
        if (inputAudioContext.current.state !== 'closed') {
            try { await inputAudioContext.current.close(); } catch(e) {}
        }
        inputAudioContext.current = null;
    }
    if (outputAudioContext.current) {
        if (outputAudioContext.current.state !== 'closed') {
            try { await outputAudioContext.current.close(); } catch(e) {}
        }
        outputAudioContext.current = null;
    }

    // 5. Bersihkan Buffer Output Audio
    sourcesRef.current.forEach(s => { try { s.stop(); } catch(e){} });
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0;

    // 6. Reset UI State
    setIsConnected(false);
    setIsSpeaking(false);
    setIsModelSpeaking(false);
  };

  const startSession = async () => {
    // Pastikan bersih sebelum mulai
    await cleanup();
    setError(null);
    console.log("Starting new Live Session...");

    try {
        // Inisialisasi Audio Contexts
        inputAudioContext.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
        outputAudioContext.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
        
        // FORCE RESUME: Penting untuk browser modern agar tidak suspend
        if (inputAudioContext.current.state === 'suspended') {
            await inputAudioContext.current.resume();
        }
        if (outputAudioContext.current.state === 'suspended') {
            await outputAudioContext.current.resume();
        }

        // Setup Output Node
        const outputNode = outputAudioContext.current.createGain();
        outputNode.connect(outputAudioContext.current.destination);

        // Setup Input (Mic)
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const { connect } = await createLiveSession({
            onOpen: () => {
                console.log("Session Opened");
                setIsConnected(true);
                
                if (!inputAudioContext.current || !streamRef.current) return;

                // Setup Processing Pipeline
                const source = inputAudioContext.current.createMediaStreamSource(streamRef.current);
                const processor = inputAudioContext.current.createScriptProcessor(4096, 1, 1);
                
                processor.onaudioprocess = (e) => {
                    // Jangan proses jika sesi tidak aktif
                    if (!activeSessionRef.current) return;

                    const inputData = e.inputBuffer.getChannelData(0);
                    
                    // Konversi Float32 ke PCM Int16
                    const l = inputData.length;
                    const int16 = new Int16Array(l);
                    let sum = 0;
                    for (let i = 0; i < l; i++) {
                        const s = Math.max(-1, Math.min(1, inputData[i]));
                        sum += s * s; // Hitung RMS untuk visualisasi
                        int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
                    }
                    
                    // Kirim ke Gemini
                    const uint8 = new Uint8Array(int16.buffer);
                    let binary = '';
                    const len = uint8.byteLength;
                    for (let i = 0; i < len; i++) {
                        binary += String.fromCharCode(uint8[i]);
                    }
                    const b64 = btoa(binary);

                    try {
                        activeSessionRef.current.sendRealtimeInput({ 
                            media: { mimeType: 'audio/pcm;rate=16000', data: b64 } 
                        });
                    } catch (err) {
                        console.error("Send Error:", err);
                    }

                    // Update Visual Speaking State
                    const rms = Math.sqrt(sum / l);
                    setIsSpeaking(rms > 0.02); 
                };

                source.connect(processor);
                processor.connect(inputAudioContext.current.destination);
                
                sourceRef.current = source;
                processorRef.current = processor;
            },
            onMessage: async (msg: LiveServerMessage) => {
                // Handle Audio Output
                const data = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                if (data && outputAudioContext.current) {
                    setIsModelSpeaking(true);
                    const ctx = outputAudioContext.current;
                    
                    // Pastikan context jalan
                    if (ctx.state === 'suspended') await ctx.resume();

                    nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                    
                    try {
                        const audioBuffer = await decodeAudioData(decodeBase64(data), ctx);
                        const source = ctx.createBufferSource();
                        source.buffer = audioBuffer;
                        source.connect(outputNode);
                        source.onended = () => {
                            sourcesRef.current.delete(source);
                            if (sourcesRef.current.size === 0) setIsModelSpeaking(false);
                        };
                        source.start(nextStartTimeRef.current);
                        nextStartTimeRef.current += audioBuffer.duration;
                        sourcesRef.current.add(source);
                    } catch (e) {
                        console.error("Decoding Error", e);
                    }
                }

                // Handle Interupsi
                if (msg.serverContent?.interrupted) {
                    console.log("Interrupted");
                    sourcesRef.current.forEach(s => s.stop());
                    sourcesRef.current.clear();
                    nextStartTimeRef.current = 0;
                    setIsModelSpeaking(false);
                }
            },
            onClose: () => {
                console.log("Session Closed remotely");
                cleanup();
            },
            onError: (e) => {
                console.error("Session Error:", e);
                setError("Koneksi terputus.");
                cleanup();
            }
        });

        // Simpan sesi yang resolve
        const session = await connect();
        activeSessionRef.current = session;

    } catch (err: any) {
        console.error("Start Session Error:", err);
        setError(err.message || "Gagal memulai sesi audio.");
        cleanup();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl p-8 relative overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col items-center">
        
        <button 
            onClick={onClose} 
            className="absolute top-4 right-4 p-2 bg-slate-100 dark:bg-slate-800 rounded-full text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors z-10"
        >
            <X className="w-5 h-5" />
        </button>

        {/* Visualizer & Avatar */}
        <div className="mt-8 mb-12 relative">
             {/* Rings Animation */}
            <div className={`absolute inset-0 rounded-full border-4 border-blue-500/30 transition-all duration-300 ${isSpeaking ? 'scale-150 opacity-100' : 'scale-100 opacity-0'}`} />
            <div className={`absolute inset-0 rounded-full border-4 border-red-500/30 transition-all duration-300 ${isModelSpeaking ? 'scale-150 opacity-100 animate-ping' : 'scale-100 opacity-0'}`} />
            
            {/* Main Avatar */}
            <div className={`relative z-10 w-40 h-40 rounded-full flex items-center justify-center shadow-2xl transition-all duration-500 ${
                isConnected 
                ? 'bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 scale-100' 
                : 'bg-slate-100 dark:bg-slate-800 scale-95'
            }`}>
                {isConnected ? (
                    isModelSpeaking ? (
                        <Volume2 className="w-16 h-16 text-white animate-pulse" />
                    ) : (
                        <Radio className={`w-16 h-16 text-white/90 ${isSpeaking ? 'animate-pulse' : ''}`} />
                    )
                ) : (
                    error ? <MicOff className="w-16 h-16 text-red-400" /> : <Loader2 className="w-16 h-16 text-slate-400 animate-spin" />
                )}
            </div>
        </div>

        {/* Status Text */}
        <div className="text-center space-y-2 mb-6">
            <h3 className="text-2xl font-bold bg-gradient-to-r from-indigo-500 to-pink-500 bg-clip-text text-transparent">
                Zenestra Langsung
            </h3>
            <p className="h-6 text-sm font-medium">
                {error ? (
                    <span className="text-red-500">{error}</span>
                ) : isConnected ? (
                    isModelSpeaking ? (
                        <span className="text-pink-500 animate-pulse">Sedang berbicara...</span>
                    ) : isSpeaking ? (
                        <span className="text-indigo-500 animate-pulse">Mendengarkan Anda...</span>
                    ) : (
                        <span className="text-slate-500 dark:text-slate-400">Silakan bicara sekarang</span>
                    )
                ) : (
                    <span className="text-slate-400">Menghubungkan ke satelit AI...</span>
                )}
            </p>
        </div>
        
        <div className="text-xs text-slate-400 px-6 text-center leading-relaxed">
            Gunakan headphone untuk pengalaman terbaik dan hindari gema. <br/>
            Tekan tombol <strong>X</strong> di pojok kanan atas untuk mengakhiri sesi.
        </div>

      </div>
    </div>
  );
};
