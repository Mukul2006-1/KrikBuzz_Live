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
      className="kb-card flex flex-col h-[65vh] min-h-[380px] max-h-[560px] overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-[#D4E6C9] bg-[#F5FBF0]/90 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F5DA] text-[#2F6F3E]">
            <MessageCircle className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-extrabold text-[#142918]">Fan Chat</h2>
        </div>
        <span className="text-[10px] font-semibold text-[#426449]">
          {remaining !== null ? `${remaining}/5 left · ` : ''}AI-moderated · 5 msg / 10s
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#FAFDF7]">
        {messages.length === 0 ? (
          <p className="text-xs font-medium text-[#6f8f75] text-center py-8">
            No messages yet. Start the banter!
          </p>
        ) : (
          messages.map((m) => {
            const isMe = m.userId === user?.id;
            return (
              <div
                key={m.id}
                className={`rounded-2xl px-3.5 py-2 text-xs sm:text-sm max-w-[90%] shadow-sm kb-animate-in ${
                  isMe
                    ? 'ml-auto bg-gradient-to-br from-[#2F6F3E] to-[#4FA36A] text-white'
                    : 'bg-white border border-[#D4E6C9] text-[#142918]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span
                    className={`text-[11px] font-bold ${
                      isMe ? 'text-[#E8F5DA]' : 'text-[#2F6F3E]'
                    }`}
                  >
                    {m.userName}
                  </span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      isMe ? 'text-[#DCEFC4]' : 'text-[#6f8f75]'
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
          className="flex items-center gap-2 border-t border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 text-red-500" />
          <span>{warning}</span>
        </div>
      )}

      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-[#D4E6C9] bg-white p-2.5"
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
          className="kb-input flex-1 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={sending}
          aria-label="Send message"
          className="kb-btn-primary inline-flex h-10 w-10 shrink-0 items-center justify-center disabled:opacity-50 cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
