
import { Modality } from "@google/genai";

export enum AppMode {
  Chat = 'Chat',
  FastChat = 'FastChat',
  Thinking = 'Thinking',
  Search = 'Search',
  GenerateImage = 'GenerateImage',
  EditImage = 'EditImage',
  AnalyzeImage = 'AnalyzeImage',
  Live = 'Live',
  TTS = 'TTS'
}

export enum ModelMode {
  Smart = 'Smart',   // Gemini 3 Pro
  Fast = 'Fast',     // Gemini 2.5 Flash Lite
  Thinking = 'Thinking' // Gemini 3 Pro + Thinking
}

export enum ImageSize {
  Size1K = '1K',
  Size2K = '2K',
  Size4K = '4K'
}

export interface Attachment {
  file: File;
  preview: string;
  type: 'image';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  images?: string[]; // Base64 data for displayed images (generated or user uploaded)
  suggestions?: string[]; // Auto-generated follow-up suggestions
  isThinking?: boolean;
  groundingUrls?: Array<{title: string, uri: string}>;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

// Window augmentation for AI Studio API Key selection
declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }

  interface Window {
    aistudio?: AIStudio;
    webkitAudioContext: typeof AudioContext;
  }
}