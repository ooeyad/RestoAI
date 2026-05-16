/**
 * Tiny voice-input wrapper around the Web Speech API.
 * Works on web (Chrome, Edge, Safari). On native, this is a no-op for now —
 * we'll add expo-speech-recognition later.
 */

import { Platform } from 'react-native';

type SpeechRecognitionType = any;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionType;
    webkitSpeechRecognition?: SpeechRecognitionType;
  }
}

export function isVoiceSupported(): boolean {
  if (Platform.OS !== 'web') return false;
  if (typeof window === 'undefined') return false;
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export interface VoiceSession {
  stop: () => void;
}

export function startVoice(opts: {
  lang?: string;
  onResult: (text: string, isFinal: boolean) => void;
  onError?: (err: string) => void;
  onEnd?: () => void;
}): VoiceSession | null {
  if (!isVoiceSupported()) {
    opts.onError?.('Voice input is only available on web (Chrome/Edge/Safari) for now.');
    return null;
  }
  const Ctor = (window.SpeechRecognition || window.webkitSpeechRecognition) as any;
  const recognition = new Ctor();
  recognition.lang = opts.lang ?? 'en-US';
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onresult = (event: any) => {
    let transcript = '';
    let isFinal = false;
    for (let i = event.resultIndex; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
      if (event.results[i].isFinal) isFinal = true;
    }
    opts.onResult(transcript.trim(), isFinal);
  };
  recognition.onerror = (e: any) => opts.onError?.(e.error ?? 'unknown');
  recognition.onend = () => opts.onEnd?.();
  recognition.start();
  return { stop: () => recognition.stop() };
}
