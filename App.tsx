
import React, { useState, useEffect } from 'react';
import { ChatInterface } from './components/ChatInterface';
import { LiveModal } from './components/LiveAudio';

const App: React.FC = () => {
  const [isDark, setIsDark] = useState(false);
  const [isLiveOpen, setIsLiveOpen] = useState(false);

  // Initial Theme Check
  useEffect(() => {
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      setIsDark(true);
    }
  }, []);

  // Theme Toggle Effect
  useEffect(() => {
    const root = window.document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
        {/* Unified Interface */}
        <main className="flex-1 flex flex-col h-full relative">
            <ChatInterface openLiveMode={() => setIsLiveOpen(true)} />
            
            {/* Theme Toggle (Moved to bottom left) */}
            <button
                onClick={() => setIsDark(!isDark)}
                className="absolute bottom-4 left-4 z-10 p-2 bg-white/50 dark:bg-slate-900/50 backdrop-blur rounded-full text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 transition-colors border border-slate-200 dark:border-slate-700"
                title="Ganti Tema"
            >
                {isDark ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                ) : (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                    </svg>
                )}
            </button>
        </main>

        {/* Live Modal Overlay */}
        <LiveModal isOpen={isLiveOpen} onClose={() => setIsLiveOpen(false)} />
    </div>
  );
};

export default App;
