import React, { useState } from 'react';
import { ImageSize } from '../types';
import { generateImage } from '../services/geminiService';
import { Loader2, Download, Image as ImageIcon } from 'lucide-react';

export const ImageGenerator: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState<ImageSize>(ImageSize.Size1K);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt) return;
    setIsLoading(true);
    setError(null);
    setGeneratedImage(null);

    try {
      const b64 = await generateImage(prompt, size);
      setGeneratedImage(b64);
    } catch (err: any) {
      console.error(err);
      if (err.message && err.message.includes('Select API Key')) {
          // This is handled by window prompt usually, but if it fails:
          setError("Please select a valid paid API key to use this feature.");
      } else {
          setError(err.message || 'Failed to generate image');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-bold text-slate-800 dark:text-white">Pro Image Generation</h2>
        <p className="text-slate-500 dark:text-slate-400">Powered by Nano Banana Pro (Gemini 3 Pro Image Preview)</p>
      </div>

      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-6">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Prompt</label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe the image you want to create in detail..."
            className="w-full h-32 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none resize-none text-slate-900 dark:text-white"
          />
        </div>

        <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Resolution</label>
            <div className="flex gap-4">
                {Object.values(ImageSize).map((s) => (
                    <button
                        key={s}
                        onClick={() => setSize(s)}
                        className={`flex-1 py-3 px-4 rounded-xl border font-medium transition-all ${
                            size === s 
                            ? 'bg-primary-50 dark:bg-primary-900/20 border-primary-500 text-primary-700 dark:text-primary-300' 
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-primary-300'
                        }`}
                    >
                        {s}
                    </button>
                ))}
            </div>
        </div>

        <button
          onClick={handleGenerate}
          disabled={!prompt || isLoading}
          className="w-full py-4 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-semibold transition-all flex items-center justify-center gap-2"
        >
          {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImageIcon className="w-5 h-5" />}
          {isLoading ? 'Generating High-Res Image...' : 'Generate Image'}
        </button>

        {error && (
            <div className="p-4 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl text-sm border border-red-200 dark:border-red-800">
                {error}
            </div>
        )}
      </div>

      {generatedImage && (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
            <div className="relative group rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 aspect-square flex items-center justify-center">
                <img src={generatedImage} alt="Generated" className="w-full h-full object-contain" />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <a href={generatedImage} download="zenestra-generated.png" className="bg-white text-slate-900 px-4 py-2 rounded-lg font-medium flex items-center gap-2 hover:bg-slate-100">
                        <Download className="w-4 h-4" /> Download
                    </a>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};