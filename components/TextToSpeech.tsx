import React, { useState, useRef } from 'react';
import { generateSpeech, decodeBase64, decodeAudioData } from '../services/geminiService';
import { Play, Loader2, Volume2 } from 'lucide-react';

export const TextToSpeech: React.FC = () => {
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  const handleSpeak = async () => {
    if (!text) return;
    setIsLoading(true);

    try {
        const b64Audio = await generateSpeech(text);
        
        // Play Audio
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
        }
        
        const ctx = audioContextRef.current;
        const audioBuffer = await decodeAudioData(
            decodeBase64(b64Audio),
            ctx
        );
        
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        source.start();

    } catch (err) {
        console.error(err);
        alert('Failed to generate speech');
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 h-full flex flex-col justify-center">
       <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-8 space-y-6">
           <div className="flex items-center gap-3 mb-4">
                <div className="p-3 bg-primary-100 dark:bg-primary-900/30 rounded-lg text-primary-600 dark:text-primary-400">
                    <Volume2 className="w-8 h-8" />
                </div>
                <div>
                    <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Text to Speech</h2>
                    <p className="text-sm text-slate-500">Gemini 2.5 Flash TTS</p>
                </div>
           </div>

           <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Enter text to speak..."
                className="w-full h-40 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500 outline-none resize-none"
           />

           <button
                onClick={handleSpeak}
                disabled={!text || isLoading}
                className="w-full py-3 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-colors"
           >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-current" />}
                {isLoading ? 'Generating Audio...' : 'Speak'}
           </button>
       </div>
    </div>
  );
};