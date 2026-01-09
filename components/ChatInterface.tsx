
import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, Loader2, Bot, User, Mic, 
  Paperclip, X, Globe, Brain, Zap, Wand2, 
  Play, Image as ImageIcon, Download, Sparkles
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { ModelMode, ChatMessage, Attachment } from '../types';
import { sendMultimodalMessage, editImage, generateImage, generateSpeech, decodeBase64, decodeAudioData } from '../services/geminiService';

interface ChatInterfaceProps {
  openLiveMode: () => void;
}

// Tipe data untuk saran dinamis
type SuggestionItem = {
    title: string;
    prompt: string;
    subtitle: string;
    mode?: 'generate' | 'chat';
    color: string; // 'blue' | 'purple' | 'green' | 'orange' | 'pink'
};

// Kolam saran yang akan diacak
const SUGGESTIONS_POOL: SuggestionItem[] = [
    { title: 'Rencana Perjalanan', prompt: 'Buatkan rencana liburan 3 hari ke Bali yang santai dan hemat.', subtitle: '"Rencana liburan ke Bali."', color: 'blue' },
    { title: 'Bantuan Menulis', prompt: 'Tuliskan email formal untuk menolak tawaran pekerjaan dengan sopan.', subtitle: '"Email tolak kerja."', color: 'blue' },
    { title: 'Kreasi Gambar', prompt: 'Buatkan gambar cyberpunk street food stall di malam hari.', subtitle: '"Gambar cyberpunk stall."', mode: 'generate', color: 'purple' },
    { title: 'Ide Masak', prompt: 'Berikan resep makan malam sehat yang bisa dibuat dalam 15 menit.', subtitle: '"Masak sehat 15 menit."', color: 'green' },
    { title: 'Fakta Sains', prompt: 'Jelaskan teori relativitas umum Einstein dengan analogi sederhana.', subtitle: '"Penjelasan Relativitas."', color: 'orange' },
    { title: 'Coding Helper', prompt: 'Buatkan kode Python untuk membuat kalkulator sederhana.', subtitle: '"Script Python kalkulator."', color: 'pink' },
    { title: 'Desain Logo', prompt: 'Buatkan gambar logo minimalis berbentuk rubah geometris.', subtitle: '"Logo rubah geometris."', mode: 'generate', color: 'purple' },
    { title: 'Tips Produktif', prompt: 'Bagaimana cara menerapkan teknik Pomodoro untuk belajar?', subtitle: '"Teknik Pomodoro."', color: 'green' },
    { title: 'Analisis Mimpi', prompt: 'Apa arti mimpi terbang di atas awan menurut psikologi?', subtitle: '"Arti mimpi terbang."', color: 'indigo' },
    { title: 'Saran Film', prompt: 'Rekomendasikan 3 film plot twist terbaik tahun 2020-an.', subtitle: '"Rekomendasi film."', color: 'blue' },
    { title: 'Puisi Alam', prompt: 'Buatkan puisi pendek tentang hujan di sore hari.', subtitle: '"Puisi tentang hujan."', color: 'pink' },
    { title: 'Ide Bisnis', prompt: 'Berikan 5 ide bisnis online untuk mahasiswa dengan modal kecil.', subtitle: '"Ide bisnis mahasiswa."', color: 'orange' }
];

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ openLiveMode }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentSuggestions, setCurrentSuggestions] = useState<SuggestionItem[]>([]);
  
  // Settings State
  const [modelMode, setModelMode] = useState<ModelMode>(ModelMode.Smart);
  const [useSearch, setUseSearch] = useState(false);
  
  // Attachment / Task State
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [taskMode, setTaskMode] = useState<'chat' | 'edit' | 'generate'>('chat');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Randomize suggestions on mount (refresh)
  useEffect(() => {
    const shuffled = [...SUGGESTIONS_POOL].sort(() => 0.5 - Math.random());
    setCurrentSuggestions(shuffled.slice(0, 3));
  }, []);

  // --- Handlers ---

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (ev) => {
        setAttachment({
          file,
          preview: ev.target?.result as string,
          type: 'image'
        });
        setTaskMode('chat'); // Default to chat/analyze
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEditGeneratedImage = async (imageUrl: string) => {
    try {
        // Convert Data URL to File
        const res = await fetch(imageUrl);
        const blob = await res.blob();
        const file = new File([blob], "image-to-edit.png", { type: blob.type });
        
        setAttachment({
            file,
            preview: imageUrl,
            type: 'image'
        });
        setTaskMode('edit');
        inputRef.current?.focus();
    } catch (error) {
        console.error("Gagal memuat gambar untuk diedit:", error);
    }
  };

  const clearAttachment = () => {
    setAttachment(null);
    setTaskMode('chat');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const playTTS = async (text: string) => {
    try {
      const b64 = await generateSpeech(text);
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
      }
      const ctx = audioContextRef.current;
      const buffer = await decodeAudioData(decodeBase64(b64), ctx);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
    } catch (e) {
      console.error("TTS Error", e);
    }
  };

  const handleSend = async (forcedText?: string) => {
    const textToSend = forcedText || input.trim();
    if ((!textToSend && !attachment) || isLoading) return;

    const userText = textToSend;
    const currentTask = taskMode;
    const currentAttachment = attachment;
    
    // Create User Message
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: userText,
      images: currentAttachment ? [currentAttachment.preview] : undefined
    };
    
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setAttachment(null);
    setTaskMode('chat'); // Reset to default
    setIsLoading(true);

    try {
      let responseText = '';
      let responseImages: string[] = [];
      let groundingUrls: any[] = [];
      let parsedSuggestions: string[] = [];

      // 1. Image Editing Mode
      if (currentTask === 'edit' && currentAttachment) {
        const b64Image = await editImage(currentAttachment.file, userText);
        responseText = `Ini hasil edit gambar berdasarkan: "${userText}"`;
        responseImages = [b64Image];
      } 
      // 2. Image Generation Mode
      else if (currentTask === 'generate') {
        const b64Image = await generateImage(userText);
        responseText = `Gambar dibuat untuk prompt: "${userText}"`;
        responseImages = [b64Image];
      }
      // 3. Standard / Analysis Chat
      else {
        // Format history (Clean history from suggestions before sending context)
        const history = messages.map(m => ({
          role: m.role,
          parts: [
             { text: m.text }
          ]
        }));

        const result = await sendMultimodalMessage(
            history, 
            userText, 
            currentAttachment ? [currentAttachment.file] : [], 
            modelMode, 
            useSearch
        );

        const fullText = result.text || "Saya tidak memiliki respons teks.";
        
        // PARSE SUGGESTIONS
        const separator = '---NEXT_QUESTIONS---';
        if (fullText.includes(separator)) {
            const [mainContent, suggestionsRaw] = fullText.split(separator);
            responseText = mainContent.trim();
            if (suggestionsRaw) {
                parsedSuggestions = suggestionsRaw
                    .split('\n')
                    .map(s => s.trim())
                    .filter(s => s.length > 0)
                    .slice(0, 3); // Take max 3
            }
        } else {
            responseText = fullText;
        }

        // Extract grounding
        const chunks = result.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (chunks) {
            groundingUrls = chunks.map((c: any) => {
                if (c.web) return { title: c.web.title, uri: c.web.uri };
                if (c.maps) return { title: c.maps.title, uri: c.maps.uri };
                return null;
            }).filter(Boolean);
        }
      }

      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: responseText,
        images: responseImages.length > 0 ? responseImages : undefined,
        groundingUrls,
        suggestions: parsedSuggestions,
        isThinking: modelMode === ModelMode.Thinking
      };
      
      setMessages(prev => [...prev, aiMsg]);

    } catch (error: any) {
      let errorMessage = error.message || "Terjadi kesalahan yang tidak diketahui.";
      
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'model',
        text: `Error: ${errorMessage}`
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper for colors
  const getColorClasses = (color: string) => {
      switch(color) {
          case 'purple': return { text: 'text-purple-600 dark:text-purple-400', decoration: 'decoration-purple-200' };
          case 'green': return { text: 'text-green-600 dark:text-green-400', decoration: 'decoration-green-200' };
          case 'orange': return { text: 'text-orange-600 dark:text-orange-400', decoration: 'decoration-orange-200' };
          case 'pink': return { text: 'text-pink-600 dark:text-pink-400', decoration: 'decoration-pink-200' };
          case 'indigo': return { text: 'text-indigo-600 dark:text-indigo-400', decoration: 'decoration-indigo-200' };
          default: return { text: 'text-blue-600 dark:text-blue-400', decoration: 'decoration-blue-200' };
      }
  };

  // --- Render Components ---

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans">
      
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col">
          <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-blue-400 bg-clip-text text-transparent">
            Zenestra Pro
          </h1>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
            Asisten AI yang lebih Interaktif dan Pintar
          </p>
        </div>

        <div className="flex items-center gap-3">
            {/* Model Selector */}
            <div className="flex bg-slate-100 dark:bg-slate-800 rounded-full p-1 border border-slate-200 dark:border-slate-700">
                {[
                    { mode: ModelMode.Smart, icon: Bot, label: 'Smart' },
                    { mode: ModelMode.Fast, icon: Zap, label: 'Fast' },
                    { mode: ModelMode.Thinking, icon: Brain, label: 'Deep' },
                ].map((m) => (
                    <button
                        key={m.mode}
                        onClick={() => setModelMode(m.mode)}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                            modelMode === m.mode 
                            ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm' 
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                        }`}
                    >
                        <m.icon className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">{m.label}</span>
                    </button>
                ))}
            </div>

            {/* Search Toggle */}
            <button 
                onClick={() => setUseSearch(!useSearch)}
                className={`p-2 rounded-full transition-colors ${
                    useSearch 
                    ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' 
                    : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Cari di Google"
            >
                <Globe className="w-5 h-5" />
            </button>

            {/* Live Mode */}
            <button 
                onClick={openLiveMode}
                className="flex items-center gap-2 px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-full text-sm font-semibold shadow-md transition-transform active:scale-95"
            >
                <Mic className="w-4 h-4" />
                <span>Live Chat</span>
            </button>
        </div>
      </header>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full space-y-6">
                
                <div className="text-center opacity-80">
                    <h2 className="text-2xl font-bold text-slate-700 dark:text-slate-300">Halo, saya Zenestra.</h2>
                    <p className="text-slate-500 mt-2">Apa yang bisa saya bantu hari ini?</p>
                </div>
                
                {/* Suggested Actions - Horizontal Layout (Dynamic) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-4xl mt-8 px-4">
                    {currentSuggestions.map((sug, idx) => {
                        const colors = getColorClasses(sug.color);
                        return (
                            <button 
                                key={idx}
                                onClick={() => { 
                                    if (sug.mode === 'generate') setTaskMode('generate');
                                    setInput(sug.prompt); 
                                }}
                                className="p-4 flex flex-col gap-2 text-sm text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-sm text-left group h-full animate-in fade-in zoom-in duration-500"
                                style={{ animationDelay: `${idx * 100}ms` }}
                            >
                                <span className={`font-semibold ${colors.text} group-hover:underline decoration-2 ${colors.decoration} underline-offset-2 transition-all`}>
                                    {sug.title}
                                </span>
                                <span className="opacity-80">{sug.subtitle}</span>
                            </button>
                        );
                    })}
                </div>
            </div>
        )}

        {messages.map((msg) => (
            <div key={msg.id} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-sm ${
                    msg.role === 'user' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-white dark:bg-slate-800 text-blue-600 border border-slate-200 dark:border-slate-700'
                }`}>
                    {msg.role === 'user' ? <User className="w-6 h-6" /> : <Bot className="w-6 h-6" />}
                </div>

                <div className={`flex flex-col gap-2 max-w-[85%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`p-4 rounded-2xl shadow-sm ${
                        msg.role === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-none'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-tl-none'
                    }`}>
                        {/* Images in Message */}
                        {msg.images && msg.images.map((img, i) => {
                            const imgSrc = img.startsWith('data:') ? img : `data:image/jpeg;base64,${img}`;
                            return (
                                <div key={i} className="mb-3 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950">
                                    <img 
                                        src={imgSrc} 
                                        alt="Content" 
                                        className="max-w-full h-auto max-h-[400px] object-contain" 
                                    />
                                    <div className="flex items-center divide-x divide-slate-200 dark:divide-slate-700 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                                        <a 
                                            href={imgSrc} 
                                            download={`zenestra-${Date.now()}.png`}
                                            className="flex-1 py-2 text-center text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1 transition-colors"
                                        >
                                            <Download className="w-3.5 h-3.5" /> Unduh
                                        </a>
                                        <button 
                                            onClick={() => handleEditGeneratedImage(imgSrc)}
                                            className="flex-1 py-2 text-center text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 flex items-center justify-center gap-1 transition-colors"
                                        >
                                            <Wand2 className="w-3.5 h-3.5" /> Edit Ini
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                        
                        <div className="prose dark:prose-invert prose-sm max-w-none">
                            <ReactMarkdown>{msg.text}</ReactMarkdown>
                        </div>

                        {/* Grounding */}
                        {msg.groundingUrls && msg.groundingUrls.length > 0 && (
                            <div className="mt-3 pt-2 border-t border-slate-200/20">
                                <p className="text-xs opacity-70 mb-1">Sumber:</p>
                                <div className="flex flex-wrap gap-2">
                                    {msg.groundingUrls.map((u, idx) => (
                                        <a key={idx} href={u.uri} target="_blank" rel="noreferrer" className="text-xs bg-black/10 dark:bg-white/10 px-2 py-1 rounded hover:bg-black/20 transition-colors truncate max-w-[150px]">
                                            {u.title || u.uri}
                                        </a>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Auto Suggestions Chips */}
                    {msg.suggestions && msg.suggestions.length > 0 && (
                         <div className="flex flex-wrap gap-2 mt-1 animate-in fade-in slide-in-from-top-2 duration-300">
                            {msg.suggestions.map((suggestion, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => handleSend(suggestion)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:border-blue-200 dark:hover:border-blue-800 hover:text-blue-600 dark:hover:text-blue-300 transition-colors text-left"
                                >
                                    <Sparkles className="w-3 h-3 text-blue-500" />
                                    {suggestion}
                                </button>
                            ))}
                         </div>
                    )}
                    
                    {/* Model Actions */}
                    {msg.role === 'model' && (
                        <div className="flex gap-2 px-1">
                            <button 
                                onClick={() => playTTS(msg.text)}
                                className="p-1.5 text-slate-400 hover:text-blue-500 transition-colors rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
                                title="Baca Pesan"
                            >
                                <Play className="w-4 h-4" />
                            </button>
                        </div>
                    )}
                </div>
            </div>
        ))}

        {isLoading && (
            <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                    <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
                </div>
                <div className="bg-white dark:bg-slate-800 px-4 py-3 rounded-2xl rounded-tl-none border border-slate-200 dark:border-slate-700 text-sm text-slate-500 flex items-center gap-2">
                    {modelMode === ModelMode.Thinking ? 'Sedang berpikir mendalam...' : taskMode === 'generate' ? 'Sedang membuat gambar...' : 'Zenestra sedang mengetik...'}
                </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto space-y-3">
            
            {/* Input Actions Bar */}
            <div className="flex items-center gap-2">
                {/* Attachment Toggle */}
                <input 
                    type="file" 
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    accept="image/*"
                    className="hidden"
                />
                <button 
                    onClick={() => fileInputRef.current?.click()}
                    className={`p-2 rounded-lg transition-colors border ${
                        attachment 
                        ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-600' 
                        : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'
                    }`}
                    title="Lampirkan Gambar"
                >
                    <Paperclip className="w-5 h-5" />
                </button>

                {/* Image Gen Toggle */}
                 <button 
                    onClick={() => setTaskMode(taskMode === 'generate' ? 'chat' : 'generate')}
                    className={`p-2 rounded-lg transition-colors border ${
                        taskMode === 'generate' 
                        ? 'bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 text-purple-600' 
                        : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'
                    }`}
                    title="Buat Gambar"
                >
                    <ImageIcon className="w-5 h-5" />
                </button>
            </div>

            {/* Contextual Controls */}
            
            {/* 1. Attachment Preview & Mode */}
            {attachment && (
                <div className="flex items-center gap-4 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                    <div className="relative w-16 h-16 shrink-0">
                        <img src={attachment.preview} alt="Preview" className="w-full h-full object-cover rounded-lg" />
                        <button onClick={clearAttachment} className="absolute -top-2 -right-2 bg-slate-900 text-white rounded-full p-0.5">
                            <X className="w-3 h-3" />
                        </button>
                    </div>
                    <div className="flex-1">
                        <p className="text-xs font-medium text-slate-500 mb-2">Aksi Gambar:</p>
                        <div className="flex gap-2">
                            <button 
                                onClick={() => setTaskMode('chat')}
                                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                                    taskMode === 'chat' 
                                    ? 'bg-blue-600 text-white' 
                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                }`}
                            >
                                Analisis
                            </button>
                            <button 
                                onClick={() => setTaskMode('edit')}
                                className={`flex items-center gap-1 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                                    taskMode === 'edit' 
                                    ? 'bg-green-600 text-white' 
                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                }`}
                            >
                                <Wand2 className="w-3 h-3" />
                                Edit
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Main Input */}
            <div className="flex gap-2 relative">
                <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSend();
                        }
                    }}
                    placeholder={
                        taskMode === 'edit' ? "Jelaskan cara mengedit gambar (cth: 'Tambahkan topi')..." :
                        taskMode === 'generate' ? "Deskripsikan gambar yang ingin dibuat..." :
                        "Kirim pesan ke Zenestra..."
                    }
                    className="flex-1 bg-slate-100 dark:bg-slate-800 border-transparent focus:border-blue-500 focus:bg-white dark:focus:bg-slate-950 rounded-2xl px-4 py-3.5 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none resize-none min-h-[52px] max-h-32"
                    rows={1}
                />
                <button
                    onClick={() => handleSend()}
                    disabled={(!input.trim() && !attachment) || isLoading}
                    className={`absolute right-2 bottom-2 p-2 rounded-xl text-white transition-all transform active:scale-95 ${
                        (!input.trim() && !attachment) || isLoading 
                        ? 'bg-slate-300 dark:bg-slate-700 cursor-not-allowed' 
                        : taskMode === 'edit' ? 'bg-green-600 hover:bg-green-700'
                        : taskMode === 'generate' ? 'bg-purple-600 hover:bg-purple-700'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                >
                     {taskMode === 'edit' ? <Wand2 className="w-5 h-5" /> : 
                      taskMode === 'generate' ? <ImageIcon className="w-5 h-5" /> :
                      <Send className="w-5 h-5" />}
                </button>
            </div>
            <div className="text-center">
                <p className="text-[10px] text-slate-400">
                    Zenestra Pro bisa saja salah. Periksa informasi penting.
                </p>
            </div>
        </div>
      </div>
    </div>
  );
};
