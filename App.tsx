
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AppMode } from './types';
import { translateText, generateSpeech, connectTranscriptionSession } from './services/gemini';
import { MicIcon, StopIcon, SpeakerIcon, PdfIcon, UploadIcon } from './components/Icons';
import Spinner from './components/Spinner';
import { LiveSession, Blob } from '@google/genai';
import { encode } from './utils/audio';


// For using pdf.js from CDN
declare const pdfjsLib: any;

// Helper component for styled tabs
// FIX: Changed JSX.Element to React.JSX.Element to fix missing namespace error.
const ModeButton = ({ label, icon, active, onClick }: { label: string, icon: React.JSX.Element, active: boolean, onClick: () => void }) => (
    <button
        onClick={onClick}
        className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-t-lg border-b-4 transition-all duration-300 w-full md:w-auto
        ${active
                ? 'bg-slate-700 border-cyan-400 text-white'
                : 'bg-slate-800 border-transparent text-slate-400 hover:bg-slate-700 hover:text-white'
            }`}
    >
        {icon}
        {label}
    </button>
);


// Main App Component
const App: React.FC = () => {
    const [mode, setMode] = useState<AppMode>(AppMode.PDF);
    const [sourceText, setSourceText] = useState<string>('');
    const [translatedText, setTranslatedText] = useState<string>('');
    const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [loadingMessage, setLoadingMessage] = useState<string>('');
    const [isRecording, setIsRecording] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    // Refs for audio processing
    const audioContextRef = useRef<AudioContext | null>(null);
    const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);
    const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const transcriptionRef = useRef<string>('');

    useEffect(() => {
        // Initialize AudioContext on user interaction (or mount)
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
    }, []);

    const resetState = useCallback(() => {
        setSourceText('');
        setTranslatedText('');
        setAudioBuffer(null);
        setError(null);
        setIsLoading(false);
        transcriptionRef.current = '';
    }, []);

    const handleModeChange = (newMode: AppMode) => {
        if (isRecording) handleStopRecording();
        setMode(newMode);
        resetState();
    };
    
    // PDF processing
    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        resetState();
        setIsLoading(true);
        setLoadingMessage('Extrayendo texto del PDF...');
        setError(null);

        try {
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
            let fullText = '';
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                const text = textContent.items.map((item: any) => item.str).join(' ');
                fullText += text + '\n';
            }
            setSourceText(fullText.trim());
        } catch (err) {
            console.error(err);
            setError('Error al procesar el PDF. Asegúrate de que sea un archivo válido.');
            setIsLoading(false);
        }
    };
    
    // Audio processing
    const handleStartRecording = async () => {
        if (isRecording) return;
        resetState();
        setIsRecording(true);
        setError(null);
        setSourceText('Grabando... Por favor, habla en inglés.');

        try {
            const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });

            streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
            sourceNodeRef.current = inputAudioContext.createMediaStreamSource(streamRef.current);
            processorRef.current = inputAudioContext.createScriptProcessor(4096, 1, 1);
            
            processorRef.current.onaudioprocess = (audioProcessingEvent) => {
                const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                // FIX: Refactored audio processing to be more efficient and align with Gemini API guidelines.
                const l = inputData.length;
                const int16 = new Int16Array(l);
                for (let i = 0; i < l; i++) {
                    int16[i] = inputData[i] * 32768;
                }
                const pcmBlob: Blob = {
                    data: encode(new Uint8Array(int16.buffer)),
                    mimeType: 'audio/pcm;rate=16000',
                };
                if (sessionPromiseRef.current) {
                    sessionPromiseRef.current.then((session) => {
                        session.sendRealtimeInput({ media: pcmBlob });
                    });
                }
            };
            
            sourceNodeRef.current.connect(processorRef.current);
            processorRef.current.connect(inputAudioContext.destination);

            sessionPromiseRef.current = connectTranscriptionSession(
                (text, isFinal) => {
                    transcriptionRef.current = text;
                    setSourceText(text || 'Grabando...');
                    if (isFinal && text) {
                        handleStopRecording();
                    }
                },
                (err) => {
                    setError('Error de transcripción: ' + err.message);
                    handleStopRecording();
                }
            );

        } catch (err) {
            console.error(err);
            setError('No se pudo acceder al micrófono. Por favor, verifica los permisos.');
            setIsRecording(false);
        }
    };

    const handleStopRecording = useCallback(() => {
        if (!isRecording) return;
        setIsRecording(false);
        setSourceText(transcriptionRef.current || 'Grabación detenida.');
        
        // Cleanup audio resources
        streamRef.current?.getTracks().forEach(track => track.stop());
        sourceNodeRef.current?.disconnect();
        processorRef.current?.disconnect();
        streamRef.current = null;
        sourceNodeRef.current = null;
        processorRef.current = null;
        
        if (sessionPromiseRef.current) {
            sessionPromiseRef.current.then(session => session.close());
            sessionPromiseRef.current = null;
        }

    }, [isRecording]);

    // Effect for translation
    useEffect(() => {
        if (!sourceText || sourceText === 'Grabando... Por favor, habla en inglés.' || sourceText === 'Grabación detenida.') {
            if (sourceText !== 'Grabando... Por favor, habla en inglés.') setIsLoading(false);
            return;
        }

        const processTranslation = async () => {
            setIsLoading(true);
            setLoadingMessage('Traduciendo texto...');
            setError(null);
            try {
                const spanishText = await translateText(sourceText);
                setTranslatedText(spanishText);
            } catch (err: any) {
                setError(err.message);
                setIsLoading(false);
            }
        };

        const timer = setTimeout(() => {
            if(!isRecording) {
                 processTranslation();
            }
        }, 1000); // Debounce to avoid spamming API while typing/transcribing

        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sourceText, isRecording]);

    // Effect for TTS
    useEffect(() => {
        if (!translatedText) return;

        const processTTS = async () => {
            setIsLoading(true);
            setLoadingMessage('Generando audio en español...');
            setError(null);
            try {
                if (audioContextRef.current) {
                    const buffer = await generateSpeech(translatedText, audioContextRef.current);
                    setAudioBuffer(buffer);
                } else {
                    throw new Error("Audio context not initialized");
                }
            } catch (err: any) {
                setError(err.message);
            } finally {
                setIsLoading(false);
            }
        };

        processTTS();
    }, [translatedText]);
    
    const playAudio = () => {
        if (!audioBuffer || !audioContextRef.current) return;
        const source = audioContextRef.current.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContextRef.current.destination);
        source.start(0);
    };

    return (
        <div className="min-h-screen bg-slate-900 text-slate-200 flex flex-col items-center p-4 sm:p-6 md:p-8">
            <div className="w-full max-w-4xl mx-auto">
                <header className="text-center mb-8">
                    <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">
                        Traductor Bilingüe IA
                    </h1>
                    <p className="mt-2 text-slate-400">
                        Traduce PDF o tu voz de inglés a español y escúchalo al instante.
                    </p>
                </header>

                <main className="bg-slate-800 rounded-xl shadow-2xl shadow-slate-950/50 overflow-hidden">
                    <div className="flex flex-col md:flex-row border-b border-slate-700">
                        <ModeButton label="Traducir PDF" icon={<PdfIcon className="w-5 h-5" />} active={mode === AppMode.PDF} onClick={() => handleModeChange(AppMode.PDF)} />
                        <ModeButton label="Traducir Audio" icon={<MicIcon className="w-5 h-5" />} active={mode === AppMode.Audio} onClick={() => handleModeChange(AppMode.Audio)} />
                    </div>

                    <div className="p-6 relative min-h-[500px]">
                        {isLoading && <Spinner message={loadingMessage} />}

                        {mode === AppMode.PDF && (
                            <div className="flex flex-col items-center justify-center h-full text-center">
                                <label htmlFor="pdf-upload" className="cursor-pointer group">
                                    <div className="w-32 h-32 rounded-full bg-slate-700 group-hover:bg-cyan-500 transition-colors flex items-center justify-center mb-4">
                                         <UploadIcon className="w-16 h-16 text-slate-400 group-hover:text-white transition-colors" />
                                    </div>
                                    <h2 className="text-xl font-semibold text-slate-300">Selecciona un PDF</h2>
                                    <p className="text-slate-500">O arrástralo y suéltalo aquí</p>
                                </label>
                                <input id="pdf-upload" type="file" accept=".pdf" className="hidden" onChange={handleFileChange} />
                            </div>
                        )}
                        
                        {mode === AppMode.Audio && (
                             <div className="flex flex-col items-center justify-center h-full text-center">
                                <button
                                    onClick={isRecording ? handleStopRecording : handleStartRecording}
                                    className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-300 text-white shadow-lg ${isRecording ? 'bg-red-600 hover:bg-red-700 animate-pulse' : 'bg-cyan-500 hover:bg-cyan-600'}`}
                                >
                                    {isRecording ? <StopIcon className="w-16 h-16" /> : <MicIcon className="w-16 h-16" />}
                                </button>
                                <h2 className="text-xl font-semibold text-slate-300 mt-4">
                                    {isRecording ? 'Grabando...' : 'Presiona para grabar'}
                                </h2>
                            </div>
                        )}

                        {error && (
                            <div className="mt-4 p-4 bg-red-900/50 border border-red-700 text-red-300 rounded-lg">
                                <p><strong>Error:</strong> {error}</p>
                            </div>
                        )}

                        {(sourceText && !isRecording) && (
                            <div className="grid md:grid-cols-2 gap-6 mt-6 animate-fade-in">
                                <div>
                                    <h3 className="text-lg font-semibold mb-2 text-slate-400">Original (Inglés)</h3>
                                    <textarea readOnly value={sourceText} className="w-full h-48 p-3 bg-slate-900 rounded-md border border-slate-700 focus:ring-2 focus:ring-cyan-500 focus:outline-none resize-none"></textarea>
                                </div>
                                <div>
                                    <h3 className="text-lg font-semibold mb-2 text-slate-400">Traducción (Español)</h3>
                                    <textarea readOnly value={translatedText} className="w-full h-48 p-3 bg-slate-900 rounded-md border border-slate-700 focus:ring-2 focus:ring-cyan-500 focus:outline-none resize-none" placeholder={isLoading ? '' : 'Traducción aparecerá aquí...'}></textarea>
                                </div>
                            </div>
                        )}

                        {audioBuffer && !isLoading && (
                            <div className="mt-6 text-center animate-fade-in">
                                <button
                                    onClick={playAudio}
                                    className="inline-flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-bold rounded-full shadow-lg transition-transform transform hover:scale-105"
                                >
                                    <SpeakerIcon className="w-6 h-6"/>
                                    Escuchar en Español
                                </button>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
};

export default App;
