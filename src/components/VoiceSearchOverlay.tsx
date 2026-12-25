import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, X, Search } from 'lucide-react';

interface VoiceSearchOverlayProps {
  open: boolean;
  onClose: () => void;
  onResult: (query: string) => void;
  engineName: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function VoiceSearchOverlay({ open, onClose, onResult, engineName }: VoiceSearchOverlayProps) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const [manualText, setManualText] = useState('');
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (!open) {
      recRef.current?.stop();
      recRef.current = null;
      setListening(false);
      setTranscript('');
      setError(null);
      setManualText('');
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSupported(false);
      setError('Voice recognition is unavailable in this browser. Type your query below.');
      return;
    }

    setSupported(true);
    setError(null);
    const recognition = new Ctor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = navigator.language || 'en-US';

    recognition.onresult = (event) => {
      let combined = '';
      let finalFound = false;
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        combined += res[0]?.transcript || '';
        if (res.isFinal) finalFound = true;
      }
      setTranscript(combined.trim());
      if (finalFound && combined.trim()) {
        onResult(combined.trim());
        onClose();
      }
    };

    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === 'not-allowed') {
        setError('Microphone permission was denied. Allow mic access or type below.');
      } else if (event.error === 'no-speech') {
        setError('No speech detected. Tap the microphone to try again.');
      } else {
        setError('Voice input ended unexpectedly. Tap the microphone to retry.');
      }
    };

    recognition.onend = () => {
      setListening(false);
    };

    recRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      setError('Could not start microphone capture.');
    }

    return () => {
      recognition.stop();
      recRef.current = null;
    };
  }, [open, onClose, onResult]);

  if (!open) return null;

  const handleRestart = () => {
    setTranscript('');
    setError(null);
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    try {
      recRef.current?.stop();
      const rec = new Ctor();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = navigator.language || 'en-US';
      rec.onresult = (event) => {
        let combined = '';
        let finalFound = false;
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) finalFound = true;
        }
        setTranscript(combined.trim());
        if (finalFound && combined.trim()) {
          onResult(combined.trim());
          onClose();
        }
      };
      rec.onerror = () => {
        setListening(false);
        setError('Unable to listen. Check microphone permissions.');
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131922] border border-slate-200 dark:border-slate-800 p-6 animate-sheet-up">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Voice search
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Searching with {engineName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice search"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col items-center py-4 gap-5">
          <button
            type="button"
            onClick={handleRestart}
            disabled={!supported}
            aria-label={listening ? 'Listening' : 'Start listening'}
            className={`w-20 h-20 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              listening
                ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/30 scale-105'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {supported ? <Mic className="w-8 h-8" /> : <MicOff className="w-8 h-8" />}
          </button>

          {listening && (
            <div className="flex items-center gap-1.5 h-6" aria-hidden="true">
              {[0, 0.14, 0.28, 0.18, 0.06].map((delay, idx) => (
                <span
                  key={idx}
                  style={{ animationDelay: `${delay}s` }}
                  className="w-1 h-5 rounded-full bg-sky-500 animate-voice-bar"
                />
              ))}
            </div>
          )}

          <p className="text-center text-sm min-h-[24px] text-slate-700 dark:text-slate-200">
            {transcript || (listening ? 'Speak now...' : error || 'Tap the microphone to search')}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = (manualText || transcript).trim();
            if (q) {
              onResult(q);
              onClose();
            }
          }}
          className="mt-4 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-4"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="Or type your query..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>
    </div>
  );
}
