
import { GoogleGenAI, Modality, GenerateContentResponse, LiveSession } from "@google/genai";
import { decode, decodeAudioData } from '../utils/audio';

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function translateText(text: string): Promise<string> {
  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Translate the following text from English to Spanish. Only provide the translated text, without any additional comments or introductions:\n\n---\n\n${text}`,
    });
    return response.text;
  } catch (error) {
    console.error("Translation error:", error);
    throw new Error("No se pudo traducir el texto.");
  }
}

export async function generateSpeech(text: string, audioContext: AudioContext): Promise<AudioBuffer> {
  try {
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: text }] }],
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
    if (!base64Audio) {
        throw new Error("No audio data received from API.");
    }

    const audioBytes = decode(base64Audio);
    return await decodeAudioData(audioBytes, audioContext, 24000, 1);
  } catch (error) {
    console.error("Speech generation error:", error);
    throw new Error("No se pudo generar el audio.");
  }
}

export function connectTranscriptionSession(onTranscriptionUpdate: (text: string, isFinal: boolean) => void, onError: (error: any) => void): Promise<LiveSession> {
    let currentTranscription = '';

    return ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
            onopen: () => {
              console.log('Live session opened.');
            },
            onmessage: (message) => {
                if (message.serverContent?.inputTranscription) {
                    const text = message.serverContent.inputTranscription.text;
                    currentTranscription += text;
                    onTranscriptionUpdate(currentTranscription, false);
                }
                if (message.serverContent?.turnComplete) {
                    onTranscriptionUpdate(currentTranscription, true);
                    currentTranscription = '';
                }
            },
            onerror: (e) => {
                console.error('Live session error:', e);
                onError(e);
            },
            onclose: () => {
                console.log('Live session closed.');
                onTranscriptionUpdate(currentTranscription, true);
            },
        },
        config: {
            // FIX: Added responseModalities as it's required by the Live API guidelines.
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            systemInstruction: 'You are a transcription service. Transcribe the user\'s English speech accurately.',
        },
    });
}
