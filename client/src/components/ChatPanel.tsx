import { useEffect, useRef, useState } from 'react';
import { Send, ShieldAlert, MessageCircle } from 'lucide-react';
import { api, ApiError } from '../api';
import type { ChatMessage, User } from '../types';

interface ChatPanelProps {
  matchId: string;
  messages: ChatMessage[];
  user: User | null;
  onOpenAuth: () => void;
}

export function ChatPanel({ matchId, messages, user, onOpenAuth }: ChatPanelProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    const clean = text.trim();
    if (!clean) return;

    setSending(true);
    setWarning(null);
    try {
      const res = await api.sendChat(matchId, clean);
      setRemaining(res.remainingInWindow);
      setText('');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 422) {
          setWarning(`Blocked by AI moderation: ${err.message}`);
        } else if (err.status === 429) {
          setWarning(err.message);
        } else {
          setWarning(err.message);
        }
      } else {
        setWarning('Failed to send message');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label="Fan chat"
      className="flex flex-col rounded-xl border border-[#93D486] bg-white h-[65vh] min-h-[380px] max-h-[560px] overflow-hidden shadow-sm"
    >
      <div className="flex items-center justify-between border-b border-[#93D486]/70 bg-[#DCEFC4]/60 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-[#457A4C]" />
          <h2 className="text-sm font-extrabold text-[#16301B]">Fan Chat</h2>
        </div>
        <span className="text-[10px] font-semibold text-[#457A4C]">
          {remaining !== null ? `${remaining}/5 left · ` : ''}AI-moderated · 5 msg / 10s
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-[#F6FBEF]">
        {messages.length === 0 ? (
          <p className="text-xs font-medium text-[#64B37C] text-center py-8">
            No messages yet. Start the banter!
          </p>
        ) : (
          messages.map((m) => {
            const isMe = m.userId === user?.id;
            return (
              <div
                key={m.id}
                className={`rounded-xl px-3 py-2 text-xs sm:text-sm max-w-[90%] shadow-sm ${
                  isMe
                    ? 'ml-auto bg-[#457A4C] text-white'
                    : 'bg-white border border-[#93D486] text-[#16301B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span
                    className={`text-[11px] font-bold ${
                      isMe ? 'text-[#DCEFC4]' : 'text-[#457A4C]'
                    }`}
                  >
                    {m.userName}
                  </span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      isMe ? 'text-[#93D486]' : 'text-[#64B37C]'
                    }`}
                  >
                    {new Date(m.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="break-words">{m.text}</p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {warning && (
        <div
          role="alert"
          className="flex items-center gap-2 border-t border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 text-red-500" />
          <span>{warning}</span>
        </div>
      )}

      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-[#93D486]/70 bg-white p-2.5"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (warning) setWarning(null);
          }}
          placeholder={user ? 'Say something to the crowd…' : 'Sign in to join fan chat…'}
          maxLength={400}
          className="flex-1 rounded-lg border border-[#93D486] bg-[#F6FBEF] px-3 py-2 text-sm text-[#16301B] placeholder:text-[#64B37C] focus:border-[#457A4C] focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending}
          aria-label="Send message"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#457A4C] text-white hover:bg-[#36633D] disabled:opacity-50 transition cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
