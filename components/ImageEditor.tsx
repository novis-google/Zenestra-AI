import React, { useState } from 'react';
import { editImage } from '../services/geminiService';
import { Loader2, Upload, Wand2, ArrowRight } from 'lucide-react';

export const ImageEditor: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      setFile(f);
      setPreview(URL.createObjectURL(f));
      setResultImage(null);
    }
  };

  const handleEdit = async () => {
    if (!file || !prompt) return;
    setIsLoading(true);
    setError(null);
    
    try {
      const res = await editImage(file, prompt);
      setResultImage(res);
    } catch (err: any) {
      setError(err.message || "Failed to edit image");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="text-center mb-8">
         <h2 className="text-3xl font-bold text-slate-800 dark:text-white mb-2">Magic Editor</h2>
         <p className="text-slate-500">Edit images with natural language using Gemini 2.5 Flash Image</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Input Section */}
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl p-8 text-center hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors relative">
                    <input 
                        type="file" 
                        accept="image/*" 
                        onChange={handleFileChange} 
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    {preview ? (
                        <img src={preview} alt="Preview" className="max-h-64 mx-auto rounded-lg shadow-sm" />
                    ) : (
                        <div className="flex flex-col items-center text-slate-400">
                            <Upload className="w-12 h-12 mb-4" />
                            <p className="font-medium">Click to upload an image</p>
                        </div>
                    )}
                </div>

                <div className="mt-6">
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Edit Instruction</label>
                    <input
                        type="text"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="e.g., 'Add a retro filter' or 'Remove the background'"
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500 outline-none"
                    />
                </div>

                <button
                    onClick={handleEdit}
                    disabled={!file || !prompt || isLoading}
                    className="w-full mt-6 py-3 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white rounded-xl font-semibold flex items-center justify-center gap-2"
                >
                    {isLoading ? <Loader2 className="animate-spin w-5 h-5" /> : <Wand2 className="w-5 h-5" />}
                    Apply Edits
                </button>
                {error && <p className="text-red-500 text-sm mt-3 text-center">{error}</p>}
            </div>
        </div>

        {/* Result Section */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center min-h-[400px]">
             {resultImage ? (
                 <div className="space-y-4 w-full">
                     <p className="text-center font-medium text-green-600 dark:text-green-400">Edit Complete!</p>
                     <img src={resultImage} alt="Result" className="w-full h-auto rounded-lg shadow-md" />
                     <a href={resultImage} download="edited.png" className="block w-full py-2 text-center bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600">
                        Download Result
                     </a>
                 </div>
             ) : (
                 <div className="text-center text-slate-400">
                     <div className="w-16 h-16 bg-slate-100 dark:bg-slate-900 rounded-full flex items-center justify-center mx-auto mb-4">
                        <ArrowRight className="w-6 h-6" />
                     </div>
                     <p>Your edited image will appear here</p>
                 </div>
             )}
        </div>
      </div>
    </div>
  );
};