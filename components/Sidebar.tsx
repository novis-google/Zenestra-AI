import React from 'react';
import { 
  MessageSquare, 
  Zap, 
  BrainCircuit, 
  Search, 
  Image as ImageIcon, 
  Wand2, 
  ScanEye, 
  Mic, 
  Volume2, 
  Moon, 
  Sun 
} from 'lucide-react';
import { AppMode } from '../types';

interface SidebarProps {
  currentMode: AppMode;
  setMode: (mode: AppMode) => void;
  isDark: boolean;
  toggleTheme: () => void;
  isOpen: boolean;
  setIsOpen: (val: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentMode, setMode, isDark, toggleTheme, isOpen, setIsOpen }) => {
  const menuItems = [
    { mode: AppMode.Chat, icon: MessageSquare, label: 'Chat (Pro)' },
    { mode: AppMode.FastChat, icon: Zap, label: 'Fast Chat' },
    { mode: AppMode.Thinking, icon: BrainCircuit, label: 'Thinking Mode' },
    { mode: AppMode.Search, icon: Search, label: 'Search Grounding' },
    { mode: AppMode.GenerateImage, icon: ImageIcon, label: 'Generate Image' },
    { mode: AppMode.EditImage, icon: Wand2, label: 'Edit Image' },
    { mode: AppMode.AnalyzeImage, icon: ScanEye, label: 'Analyze Image' },
    { mode: AppMode.Live, icon: Mic, label: 'Live Conversation' },
    { mode: AppMode.TTS, icon: Volume2, label: 'Text to Speech' },
  ];

  return (
    <>
        {/* Mobile Overlay */}
        {isOpen && (
            <div 
                className="fixed inset-0 bg-black/50 z-40 md:hidden"
                onClick={() => setIsOpen(false)}
            />
        )}

        <div className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transform transition-transform duration-300 ease-in-out md:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex flex-col h-full">
            <div className="p-6 border-b border-slate-200 dark:border-slate-800">
            <h1 className="text-2xl font-bold bg-gradient-to-r from-primary-600 to-primary-400 bg-clip-text text-transparent">
                Zenestra +
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Advanced AI Suite</p>
            </div>

            <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
            {menuItems.map((item) => (
                <button
                key={item.mode}
                onClick={() => {
                    setMode(item.mode);
                    setIsOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                    currentMode === item.mode
                    ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
                >
                <item.icon className="w-5 h-5" />
                {item.label}
                </button>
            ))}
            </nav>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800">
            <button
                onClick={toggleTheme}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span className="text-sm font-medium">{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
            </div>
        </div>
        </div>
    </>
  );
};