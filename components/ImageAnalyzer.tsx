import React, { useState } from 'react';
import { analyzeImage } from '../services/geminiService';
import { Loader2, Upload, ScanEye } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export const ImageAnalyzer: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('Describe this image in detail.');
  const [analysis, setAnalysis] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      setFile(f);
      setPreview(URL.createObjectURL(f));
      setAnalysis('');
    }
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setIsLoading(true);
    try {
      const result = await analyzeImage(file, prompt);
      setAnalysis(result || "No analysis returned.");
    } catch (err: any) {
      setAnalysis(`Error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 h-full flex flex-col">
      <div className="text-center mb-6">
         <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Visual Intelligence</h2>
         <p className="text-slate-500">Analyze anything with Gemini 3 Pro Preview</p>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 overflow-hidden min-h-0">
         {/* Left Col: Upload & Input */}
         <div className="flex flex-col gap-4 overflow-y-auto">
             <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div className="border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl h-64 flex items-center justify-center relative hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors">
                    <input type="file" accept="image/*" onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer" />
                    {preview ? (
                        <img src={preview} alt="Preview" className="h-full w-full object-contain p-2" />
                    ) : (
                        <div className="text-center text-slate-400">
                            <Upload className="w-10 h-10 mx-auto mb-2" />
                            <p>Upload Image</p>
                        </div>
                    )}
                </div>
             </div>
             
             <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col gap-3">
                 <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Question / Prompt</label>
                 <textarea 
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="w-full h-24 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 resize-none focus:ring-2 focus:ring-primary-500 outline-none text-slate-900 dark:text-white"
                 />
                 <button
                    onClick={handleAnalyze}
                    disabled={!file || isLoading}
                    className="w-full py-3 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white rounded-xl font-medium flex items-center justify-center gap-2"
                 >
                    {isLoading ? <Loader2 className="animate-spin w-4 h-4" /> : <ScanEye className="w-4 h-4" />}
                    Analyze
                 </button>
             </div>
         </div>

         {/* Right Col: Output */}
         <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 overflow-y-auto">
            <h3 className="font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <ScanEye className="w-5 h-5 text-primary-500" /> Analysis Result
            </h3>
            {analysis ? (
                <div className="prose dark:prose-invert max-w-none text-sm leading-relaxed">
                    <ReactMarkdown>{analysis}</ReactMarkdown>
                </div>
            ) : (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm italic">
                    Analysis results will appear here...
                </div>
            )}
         </div>
      </div>
    </div>
  );
};