import { useState } from 'react';
import { Mic, MicOff, Sparkles, Send } from 'lucide-react';
import { api } from '../api';
interface AskPanelProps {
  matchId: string;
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

export function AskPanel({ matchId }: AskPanelProps) {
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
    <section aria-label="Ask the match" className="kb-card p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F5DA] text-[#2F6F3E]">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-sm sm:text-base font-extrabold text-[#142918]">Ask the Match</h2>
          <p className="text-[11px] text-[#6f8f75]">Answers strictly from stored match data</p>
        </div>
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
          className="kb-input flex-1 px-3.5 py-2.5 text-sm"
        />
        <button
          type="button"
          onClick={handleVoice}
          aria-label="Ask with voice"
          title="Voice input"
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
            listening
              ? 'border-red-400 bg-red-50 text-red-600 animate-pulse'
              : 'border-[#D4E6C9] bg-[#F5FBF0] text-[#2F6F3E] hover:bg-[#E8F5DA]'
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <button
          type="submit"
          disabled={loading}
          aria-label="Submit question"
          className="kb-btn-primary inline-flex h-10 w-10 shrink-0 items-center justify-center disabled:opacity-50 cursor-pointer"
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
            className="rounded-full border border-[#D4E6C9] bg-[#F5FBF0] px-3 py-1 text-[11px] font-semibold text-[#2F6F3E] hover:bg-[#E8F5DA] hover:border-[#4FA36A]/50 transition cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
      {loading && <p className="text-xs text-[#4FA36A] italic">Checking match records…</p>}

      {history.length > 0 && (
        <div className="space-y-2.5 pt-1 max-h-80 overflow-y-auto">
          {history.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[#D4E6C9] bg-[#F8FCF4] p-3.5 space-y-1.5 kb-animate-in"
            >
              <p className="text-xs font-bold text-[#2F6F3E]">Q: {item.question}</p>
              <p className="text-xs sm:text-sm text-[#142918] leading-relaxed">{item.answer}</p>
              <span
                className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  item.grounded
                    ? 'bg-[#E8F5DA] text-[#2F6F3E] border border-[#4FA36A]/30'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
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
