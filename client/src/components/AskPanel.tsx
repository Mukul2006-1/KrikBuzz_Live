import { useState } from 'react';
import { Mic, MicOff, Sparkles, Send } from 'lucide-react';
import { api } from '../api';

import type { ServerStatus } from '../types';

interface AskPanelProps {
  matchId: string;
  serverStatus: ServerStatus | null;
}

interface QaItem {
  id: number;
  question: string;
  answer: string;
  grounded: boolean;
}

const SUGGESTIONS = [
  'Who is the top scorer?',
  'What is the current score and run rate?',
  'Who is the leading wicket-taker?',
  'How many boundaries have been hit?',
  'What is the weather tomorrow?',
];

export function AskPanel({ matchId, serverStatus }: AskPanelProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [history, setHistory] = useState<QaItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const ask = async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.askMatch(matchId, clean);
      setHistory((prev) => [
        { id: Date.now(), question: clean, answer: res.answer, grounded: res.grounded },
        ...prev,
      ]);
      setQuestion('');
    } catch (err) {
      setError((err as Error).message || 'Could not reach Ask the match');
    } finally {
      setLoading(false);
    }
  };

  const handleVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };

    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setError('Voice input is not supported in this browser.');
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    setListening(true);
    setError(null);

    recognition.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript || '';
      if (transcript) {
        setQuestion(transcript);
        void ask(transcript);
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setError('Could not capture voice input. Try typing your question.');
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognition.start();
  };

  return (
    <section
      aria-label="Ask the match"
      className="rounded-xl border border-[#93D486] bg-white p-4 space-y-3 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-[#457A4C]" />
        <h2 className="text-sm font-extrabold text-[#16301B]">Ask the Match</h2>
        <span className="ml-auto rounded-full bg-[#DCEFC4] border border-[#93D486] px-2 py-0.5 text-[10px] font-bold text-[#457A4C]">
          {serverStatus?.aiProvider === 'gemini'
            ? `Gemini (${serverStatus.aiModel || 'live'})`
            : serverStatus?.aiProvider && serverStatus.aiProvider !== 'fallback'
              ? `${serverStatus.aiProvider} AI`
              : 'Grounded Local AI'}
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about top scorer, run rate, wickets…"
          className="flex-1 rounded-lg border border-[#93D486] bg-[#F6FBEF] px-3 py-2 text-sm text-[#16301B] placeholder:text-[#64B37C] focus:border-[#457A4C] focus:outline-none"
        />
        <button
          type="button"
          onClick={handleVoice}
          aria-label="Ask with voice"
          title="Voice input"
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition cursor-pointer ${
            listening
              ? 'border-red-400 bg-red-100 text-red-600 animate-pulse'
              : 'border-[#93D486] bg-[#DCEFC4]/60 text-[#457A4C] hover:bg-[#93D486]/50'
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <button
          type="submit"
          disabled={loading}
          aria-label="Submit question"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#457A4C] text-white hover:bg-[#36633D] disabled:opacity-50 transition cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => void ask(s)}
            className="rounded-full border border-[#93D486] bg-[#DCEFC4]/50 px-2.5 py-1 text-[11px] font-medium text-[#457A4C] hover:bg-[#93D486]/60 hover:text-[#16301B] transition cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
      {loading && <p className="text-xs text-[#64B37C] italic">Checking match records…</p>}

      {history.length > 0 && (
        <div className="space-y-2 pt-1 max-h-80 overflow-y-auto">
          {history.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-[#93D486]/80 bg-[#F6FBEF] p-3 space-y-1"
            >
              <p className="text-xs font-bold text-[#457A4C]">Q: {item.question}</p>
              <p className="text-xs sm:text-sm text-[#16301B] leading-relaxed">{item.answer}</p>
              <span
                className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  item.grounded
                    ? 'bg-[#93D486]/60 text-[#16301B]'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {item.grounded ? 'Verified from match data' : 'Out of scope / refused'}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
