import { useState, useRef } from 'react';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../contexts/ToastContext';

interface VoiceSearchButtonProps {
  onTranscript: (text: string) => void;
  className?: string;
}

export function VoiceSearchButton({ onTranscript, className = '' }: VoiceSearchButtonProps) {
  const { speechLocale, t } = useLanguage();
  const { showToast } = useToast();
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const toggleListen = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showToast('Voice input is not supported in this browser. Please use text input.', 'info');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = speechLocale;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setListening(true);
      recognition.onend = () => setListening(false);
      recognition.onerror = (event: any) => {
        setListening(false);
        if (event.error === 'not-allowed') {
          showToast('Microphone permission denied. You can continue typing instead.', 'info');
        } else {
          showToast('Could not capture voice input. Please try again or type.', 'info');
        }
      };
      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          onTranscript(transcript);
          showToast(`Heard: "${transcript}"`, 'info');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      showToast('Unable to start microphone input. Please use text input.', 'info');
    }
  };

  return (
    <button
      type="button"
      onClick={toggleListen}
      title={t('voice_search')}
      aria-label={listening ? 'Stop voice search' : t('voice_search')}
      className={`inline-flex items-center justify-center rounded-lg border p-2 transition ${
        listening
          ? 'bg-rose-50 border-rose-300 text-rose-700 animate-pulse'
          : 'bg-white border-cream-200 text-stone-600 hover:text-forest-900 hover:border-forest-700/40'
      } ${className}`}
    >
      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
    </button>
  );
}

export function ReadAloudButton({ text, label }: { text: string; label?: string }) {
  const { speechLocale, t } = useLanguage();
  const { showToast } = useToast();
  const [speaking, setSpeaking] = useState(false);

  const handleSpeak = () => {
    if (!('speechSynthesis' in window)) {
      showToast('Speech output is not supported in this browser.', 'info');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLocale;
    utterance.rate = 0.96;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <button
      type="button"
      onClick={handleSpeak}
      title={label || t('read_aloud')}
      aria-label={label || t('read_aloud')}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
        speaking
          ? 'bg-forest-900 border-forest-900 text-white'
          : 'bg-white border-cream-200 text-stone-600 hover:text-forest-900 hover:border-forest-700/40'
      }`}
    >
      {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
      <span className="hidden sm:inline">{speaking ? 'Stop' : label || t('read_aloud')}</span>
    </button>
  );
}
