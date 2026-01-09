
import { GoogleGenAI, LiveClient, LiveServerMessage, Modality } from "@google/genai";
import { ModelMode } from "../types";

const getClient = async (requireSelection: boolean = false) => {
  if (requireSelection && window.aistudio) {
    const hasKey = await window.aistudio.hasSelectedApiKey();
    if (!hasKey) {
        await window.aistudio.openSelectKey();
    }
  }
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

// --- Helpers ---
export const fileToGenerativePart = async (file: File): Promise<{ inlineData: { data: string; mimeType: string } }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = (reader.result as string).split(',')[1];
      resolve({
        inlineData: {
          data: base64String,
          mimeType: file.type,
        },
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// --- Unified Chat ---
export async function sendMultimodalMessage(
  history: { role: string; parts: { text?: string, inlineData?: any }[] }[],
  message: string,
  attachments: File[],
  mode: ModelMode,
  useSearch: boolean
) {
  const ai = await getClient();
  
  let model = 'gemini-3-pro-preview';
  
  // Instruksi sistem diperbarui untuk meminta saran otomatis
  let systemInstruction = "Anda adalah Zenestra Pro, asisten AI yang cerdas dan membantu. Jawablah selalu dalam Bahasa Indonesia yang baik, kecuali pengguna meminta bahasa lain secara eksplisit.";
  
  // Tambahkan instruksi format saran jika bukan mode Thinking (Thinking mode kadang mengabaikan format ketat)
  if (mode !== ModelMode.Thinking) {
    systemInstruction += " Setelah memberikan jawaban utama, berikan 3 saran pertanyaan singkat (maksimal 5-6 kata) yang relevan untuk ditanyakan pengguna selanjutnya. Format saran WAJIB diletakkan di paling akhir respons, dipisahkan dengan separator '---NEXT_QUESTIONS---', dan setiap saran dipisahkan dengan baris baru.";
  }

  let config: any = {
    systemInstruction: systemInstruction
  };

  // Model Selection Logic
  if (mode === ModelMode.Fast) {
    model = 'gemini-2.5-flash-lite';
  } else if (mode === ModelMode.Thinking) {
    model = 'gemini-3-pro-preview';
    config.thinkingConfig = { thinkingBudget: 32768 };
  } else {
    // Smart / Default
    model = 'gemini-3-pro-preview';
  }

  // Tools
  if (useSearch) {
    if (mode === ModelMode.Fast) {
        model = 'gemini-2.5-flash';
    }
    config.tools = [{ googleSearch: {} }];
  }

  // Prepare Attachments
  const attachmentParts = await Promise.all(attachments.map(fileToGenerativePart));
  
  // Current Turn
  const currentParts: any[] = [];
  attachmentParts.forEach(p => currentParts.push(p));
  if (message) currentParts.push({ text: message });

  const contents = [
    ...history.map(h => ({ role: h.role, parts: h.parts })),
    { role: 'user', parts: currentParts }
  ];

  const result = await ai.models.generateContent({
    model,
    contents,
    config
  });

  return result;
}

// --- Image Generation (Flash 2.5 / Pro 3) ---
export async function generateImage(prompt: string, size?: string) {
    // If size is provided, use Pro model which supports resolution
    const isPro = !!size;
    const ai = await getClient(isPro);
    
    const model = isPro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image';
    const config: any = {
        imageConfig: {
            aspectRatio: '1:1'
        }
    };
    
    if (isPro && size) {
        config.imageConfig.imageSize = size;
    }

    const response = await ai.models.generateContent({
        model,
        contents: {
            parts: [{ text: prompt }]
        },
        config
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
            return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
    }
    throw new Error("Gagal membuat gambar.");
}

// --- Image Editing ---
export async function editImage(imageFile: File, prompt: string) {
  const ai = await getClient();
  const imagePart = await fileToGenerativePart(imageFile);
  
  // "Nano banana powered app" -> Gemini 2.5 Flash Image
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        imagePart,
        { text: prompt }
      ]
    }
  });

   for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
  }
  throw new Error("Gagal mengedit gambar.");
}

// --- Image Analysis ---
export async function analyzeImage(file: File, prompt: string) {
  const ai = await getClient();
  const imagePart = await fileToGenerativePart(file);
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: {
      parts: [
        imagePart,
        { text: prompt || "Deskripsikan gambar ini dalam Bahasa Indonesia" }
      ]
    },
    config: {
      systemInstruction: "Jawablah selalu dalam Bahasa Indonesia."
    }
  });

  return response.text;
}

// --- TTS ---
export async function generateSpeech(text: string) {
  const ai = await getClient();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-preview-tts',
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("Gagal membuat audio");
  return base64Audio;
}

// --- Live Session ---
export async function createLiveSession(
    callbacks: {
        onOpen: () => void,
        onMessage: (msg: LiveServerMessage) => void,
        onClose: (e: CloseEvent) => void,
        onError: (e: ErrorEvent) => void
    }
): Promise<{ client: LiveClient, connect: () => Promise<any> }> {
    const ai = await getClient();
    return {
        client: ai.live,
        connect: () => ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            callbacks: {
                onopen: callbacks.onOpen,
                onmessage: callbacks.onMessage,
                onclose: callbacks.onClose,
                onerror: callbacks.onError
            },
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } }
                },
                systemInstruction: "Anda adalah Zenestra Pro, asisten AI yang ramah dan cerdas. Anda SELALU berbicara dan menjawab dalam Bahasa Indonesia.",
            }
        })
    };
}