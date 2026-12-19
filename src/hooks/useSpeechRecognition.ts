export interface SpeechResult {
  transcript: string;
  isFinal: boolean;
}

import { useState, useEffect, useCallback, useRef } from 'react';

// Minimal typings for the Web Speech API (not yet in TypeScript's DOM lib)
interface SpeechRecognitionAlternativeLike { transcript: string }
interface SpeechRecognitionResultLike { isFinal: boolean; 0: SpeechRecognitionAlternativeLike }
interface SpeechRecognitionEventLike { resultIndex: number; results: ArrayLike<SpeechRecognitionResultLike> }
interface SpeechRecognitionErrorEventLike { error: string }
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;
type WindowWithSpeech = Window & {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
};

export const useSpeechRecognition = () => {
  const [isListening, setIsListening] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const isListeningRef = useRef(false);
  const isStartingRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const w = window as WindowWithSpeech;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return; // reported when the user presses Start

    // Each instance is recreated after it ends or errors so the next Start works cleanly
    const createInstance = () => {
      const recognition = new SR();
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        isListeningRef.current = true;
        isStartingRef.current = false;
        setIsListening(true);
        setIsTransitioning(false);
      };

      recognition.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            const chunk = event.results[i][0].transcript.trim();
            if (!chunk) continue;
            // Join utterances with a space so words from separate phrases don't merge
            setTranscript(prev => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
          }
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'no-speech') return;

        console.error('Speech recognition error:', event.error);

        let message: string = event.error;
        if (event.error === 'network') {
          message =
            'Network error: The speech service could not be reached. ' +
            'If you are using Brave, disable Shields for this page, or try Chrome/Edge.';
        } else if (event.error === 'not-allowed') {
          message = 'Microphone access denied. Please allow microphone permissions.';
        }

        setError(message);
        isListeningRef.current = false;
        isStartingRef.current = false;
        setIsListening(false);
        setIsTransitioning(false);

        // Recreate the instance so the next Start attempt works cleanly
        createInstance();
      };

      recognition.onend = () => {
        isListeningRef.current = false;
        isStartingRef.current = false;
        setIsListening(false);
        setIsTransitioning(false);

        // Recreate so we can start again without errors
        createInstance();
      };

      recognitionRef.current = recognition;
    };

    createInstance();
  }, []);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) {
      setError('Speech Recognition API not supported in this browser.');
      return;
    }
    if (recognitionRef.current && !isListeningRef.current && !isStartingRef.current) {
      setError(null);
      setIsTransitioning(true);
      isStartingRef.current = true;
      try {
        recognitionRef.current.start();
      } catch (err: unknown) {
        console.error('Speech recognition start failed:', err);
        isStartingRef.current = false;
        if (err instanceof DOMException && err.name === 'InvalidStateError') {
          // Already running — treat as listening
          isListeningRef.current = true;
          setIsListening(true);
          setIsTransitioning(false);
        } else {
          setError((err instanceof Error && err.message) || 'Failed to start speech recognition.');
          setIsTransitioning(false);
        }
      }
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current && (isListeningRef.current || isStartingRef.current)) {
      setIsTransitioning(true);
      try {
        recognitionRef.current.stop();
      } catch (err) {
        console.error('Speech recognition stop failed:', err);
      }
      isListeningRef.current = false;
      isStartingRef.current = false;
      setIsListening(false);
    }
  }, []);

  return { isListening, isTransitioning, transcript, error, startListening, stopListening, setTranscript };
};
