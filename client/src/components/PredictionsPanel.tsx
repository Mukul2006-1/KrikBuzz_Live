import { useEffect, useState } from 'react';
import { Trophy, Target, CheckCircle2, Lock } from 'lucide-react';
import { api, ApiError } from '../api';
import type {
  LeaderboardEntry,
  PredictionBucket,
  PredictionRecord,
  ScoreboardSnapshot,
  User,
} from '../types';

interface PredictionsPanelProps {
  matchId: string;
  scoreboard: ScoreboardSnapshot | null;
  leaderboard: LeaderboardEntry[];
  user: User | null;
  onOpenAuth: () => void;
  onPredictionSaved: () => void;
}

const BUCKETS: { value: PredictionBucket; label: string; desc: string }[] = [
  { value: '0-5', label: '0–5', desc: 'Quiet over' },
  { value: '6-10', label: '6–10', desc: 'Steady over' },
  { value: '11+', label: '11+', desc: 'Big over!' },
];

export function PredictionsPanel({
  matchId,
  scoreboard,
  leaderboard,
  user,
  onOpenAuth,
  onPredictionSaved,
}: PredictionsPanelProps) {
  const [selectedBucket, setSelectedBucket] = useState<PredictionBucket>('6-10');
  const [myPredictions, setMyPredictions] = useState<PredictionRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const targetOver = scoreboard?.nextPredictableOver || { innings: 1, over: 1 };

  useEffect(() => {
    if (!user) {
      setMyPredictions([]);
      return;
    }
    api
      .getMyPredictions(matchId)
      .then((res) => setMyPredictions(res.predictions))
      .catch(() => {});
  }, [matchId, user, scoreboard?.lastSeq, scoreboard?.cycle]);

  const alreadyPredicted = myPredictions.find(
    (p) => p.innings === targetOver.innings && p.over === targetOver.over
  );

  const handleSubmit = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.placePrediction(
        matchId,
        targetOver.innings,
        targetOver.over,
        selectedBucket
      );
      setMyPredictions((prev) => [...prev, res.prediction]);
      setFeedback({
        type: 'ok',
        text: `Locked in ${selectedBucket} runs for Inn ${targetOver.innings}, Over ${targetOver.over}!`,
      });
      onPredictionSaved();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Could not submit prediction',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-label="Predictions and leaderboard" className="space-y-4">
      {/* Prediction Card */}
      <div className="kb-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F5DA] text-[#2F6F3E]">
              <Target className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-extrabold text-[#142918]">Predict Next Over</h2>
          </div>
          <span className="kb-pill px-2.5 py-0.5 text-[11px] tabular-nums">
            Inn {targetOver.innings} · Over {targetOver.over}
          </span>
        </div>

        <p className="mt-2 text-xs text-[#426449]">
          Lock before the over starts (Over {scoreboard?.currentOverNumber || 1} is locked once bowled).{' '}
          <span className="font-bold text-[#2F6F3E]">10 pts</span> exact,{' '}
          <span className="font-bold text-[#4FA36A]">3 pts</span> adjacent bucket.
        </p>

        {alreadyPredicted ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#4FA36A]/35 bg-[#E8F5DA]/75 p-3 text-xs font-medium text-[#142918]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2F6F3E]" />
            <span>
              You picked <strong className="text-[#2F6F3E]">{alreadyPredicted.bucket}</strong> runs
              for Inn {alreadyPredicted.innings}, Over {alreadyPredicted.over}. Waiting for over to
              finish!
            </span>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {BUCKETS.map((b) => {
                const active = selectedBucket === b.value;
                return (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() => setSelectedBucket(b.value)}
                    className={`rounded-xl border p-2.5 text-center transition cursor-pointer ${
                      active
                        ? 'border-[#2F6F3E] bg-[#E8F5DA] text-[#142918] ring-2 ring-[#93D486]/50 shadow-sm'
                        : 'border-[#D4E6C9] bg-[#F8FCF4] text-[#426449] hover:border-[#4FA36A]/60 hover:bg-white'
                    }`}
                  >
                    <div className="text-base font-black tabular-nums">{b.label}</div>
                    <div className="text-[10px] font-semibold text-[#426449]">{b.desc}</div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || scoreboard?.status === 'completed'}
              className="kb-btn-primary w-full py-2.5 text-sm disabled:opacity-50 cursor-pointer"
            >
              {!user
                ? 'Sign in to predict'
                : submitting
                  ? 'Submitting…'
                  : `Lock Prediction (${selectedBucket} runs)`}
            </button>
          </div>
        )}

        {feedback && (
          <p
            role="status"
            className={`mt-2.5 text-xs font-semibold ${
              feedback.type === 'ok' ? 'text-[#2F6F3E]' : 'text-red-600'
            }`}
          >
            {feedback.text}
          </p>
        )}

        {myPredictions.length > 0 && (
          <div className="mt-4 border-t border-[#E8F5DA] pt-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#426449] mb-2">
              Your Predictions (This Cycle)
            </h3>
            <div className="space-y-1.5">
              {myPredictions.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-[#F8FCF4] border border-[#D4E6C9] px-3 py-1.5 text-xs tabular-nums"
                >
                  <span className="text-[#426449]">
                    Inn {p.innings} Ov {p.over} ·{' '}
                    <strong className="text-[#142918]">{p.bucket}</strong>
                  </span>
                  {p.pointsAwarded === null ? (
                    <span className="inline-flex items-center gap-1 text-[#426449] font-medium">
                      <Lock className="h-3 w-3" /> Pending
                    </span>
                  ) : (
                    <span
                      className={`font-bold ${
                        p.pointsAwarded === 10
                          ? 'text-[#2F6F3E]'
                          : p.pointsAwarded === 3
                            ? 'text-[#4FA36A]'
                            : 'text-[#6f8f75]'
                      }`}
                    >
                      +{p.pointsAwarded} pts ({p.actualRuns} runs)
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Leaderboard Card */}
      <div className="kb-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F5DA] text-[#2F6F3E]">
            <Trophy className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-extrabold text-[#142918]">Live Leaderboard</h2>
        </div>

        {leaderboard.length === 0 ? (
          <p className="text-xs text-[#6f8f75] text-center py-4 font-medium">
            No predictions scored yet. Be the first on the board!
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#D4E6C9] text-[#426449]">
                  <th className="pb-2 pr-2">#</th>
                  <th className="pb-2 pr-2">Fan</th>
                  <th className="pb-2 pr-2 text-right">Hits</th>
                  <th className="pb-2 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F5DA] tabular-nums">
                {leaderboard.map((entry) => (
                  <tr
                    key={entry.userId}
                    className={entry.userId === user?.id ? 'bg-[#E8F5DA]/60' : ''}
                  >
                    <td className="py-2 pr-2 font-bold text-[#2F6F3E]">
                      {entry.rank <= 3 ? (
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black ${
                            entry.rank === 1
                              ? 'bg-[#2F6F3E] text-white'
                              : entry.rank === 2
                                ? 'bg-[#4FA36A] text-white'
                                : 'bg-[#93D486] text-[#142918]'
                          }`}
                        >
                          {entry.rank}
                        </span>
                      ) : (
                        entry.rank
                      )}
                    </td>
                    <td className="py-2 pr-2 font-semibold text-[#142918] truncate max-w-[140px]">
                      {entry.name}
                    </td>
                    <td className="py-2 pr-2 text-right text-[#426449]">
                      {entry.exactHits}/{entry.predictions}
                    </td>
                    <td className="py-2 text-right font-black text-[#2F6F3E]">{entry.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
