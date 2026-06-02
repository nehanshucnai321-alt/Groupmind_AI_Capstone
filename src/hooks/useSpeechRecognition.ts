import { useEffect, useRef, useState, useCallback } from 'react';

interface UseSpeechRecognitionProps {
  onTranscript: (text: string) => void;
  onError: (error: string) => void;
  onStart?: () => void;
  onEnd?: () => void;
}

/**
 * React hook for Web Speech API integration
 * Provides real-time speech-to-text recognition with continuous listening
 * and interim results for live transcription display.
 */
export const useSpeechRecognition = ({
  onTranscript,
  onError,
  onStart,
  onEnd
}: UseSpeechRecognitionProps) => {
  const recognitionRef = useRef<any>(null);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isBrowserSupported, setIsBrowserSupported] = useState(true);
  const finalTranscriptRef = useRef('');

  useEffect(() => {
    // Check browser support for Web Speech API
    const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsBrowserSupported(false);
      onError('Speech Recognition API not supported. Use Chrome, Edge, or Safari.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;

    // ========== CONFIGURATION ==========
    recognition.continuous = true;       // Keep listening until manually stopped
    recognition.interimResults = true;    // Get interim results while speaking
    recognition.lang = 'en-US';

    // ========== EVENT HANDLERS ==========

    recognition.onstart = () => {
      console.log('🎤 Listening for speech...');
      setIsListening(true);
      setTranscript('');
      setInterimTranscript('');
      finalTranscriptRef.current = '';
      onStart?.();
    };

    recognition.onresult = (event: any) => {
      let interim = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcriptSegment = event.results[i][0].transcript;

        if (event.results[i].isFinal) {
          // Final result - add to permanent transcript
          finalTranscriptRef.current += transcriptSegment + ' ';
        } else {
          // Interim result - show while speaking
          interim += transcriptSegment;
        }
      }

      setInterimTranscript(interim);
      
      // Update final transcript whenever we get new final results
      if (event.results[event.results.length - 1].isFinal) {
        setTranscript(finalTranscriptRef.current.trim());
        onTranscript(finalTranscriptRef.current.trim());
      }
    };

    recognition.onerror = (event: any) => {
      console.error('🔴 Speech recognition error:', event.error);
      const errorMessages: { [key: string]: string } = {
        'no-speech': 'No speech detected. Please try again.',
        'audio-capture': 'No microphone found. Please check your permissions.',
        'not-allowed': 'Microphone access denied. Please grant permission.',
        'network': 'Network error. Please check your connection.',
        'abort': 'Speech recognition was aborted.',
      };
      const message = errorMessages[event.error] || `Speech error: ${event.error}`;
      onError(message);
    };

    recognition.onend = () => {
      console.log('⏹️  Speech recognition stopped');
      setIsListening(false);
      onEnd?.();
    };

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [onTranscript, onError, onStart, onEnd]);

  // ========== CONTROL METHODS ==========

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      finalTranscriptRef.current = '';
      setTranscript('');
      setInterimTranscript('');
      recognitionRef.current.start();
    } catch (error) {
      console.error('Error starting recognition:', error);
      onError('Failed to start microphone');
    }
  }, [onError]);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.stop();
    } catch (error) {
      console.error('Error stopping recognition:', error);
    }
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
    finalTranscriptRef.current = '';
  }, []);

  return {
    transcript,
    interimTranscript,
    isListening,
    startListening,
    stopListening,
    resetTranscript,
    isBrowserSupported
  };
};
