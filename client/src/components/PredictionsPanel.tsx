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
      <div className="rounded-xl border border-[#93D486] bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-[#457A4C]" />
            <h2 className="text-sm font-extrabold text-[#16301B]">Predict Next Over</h2>
          </div>
          <span className="rounded-full bg-[#DCEFC4] px-2.5 py-0.5 text-[11px] font-bold text-[#457A4C] border border-[#93D486] tabular-nums">
            Inn {targetOver.innings} · Over {targetOver.over}
          </span>
        </div>

        <p className="mt-1.5 text-xs text-[#365B3C]">
          Pick the runs bucket before the over starts (Over {scoreboard?.currentOverNumber || 1} is locked once bowled).{' '}
          <span className="font-bold text-[#457A4C]">10 pts</span> exact,{' '}
          <span className="font-bold text-[#64B37C]">3 pts</span> adjacent bucket.
        </p>

        {alreadyPredicted ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#64B37C] bg-[#DCEFC4]/70 p-3 text-xs font-medium text-[#16301B]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#457A4C]" />
            <span>
              You picked <strong className="text-[#457A4C]">{alreadyPredicted.bucket}</strong> runs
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
                        ? 'border-[#457A4C] bg-[#93D486]/50 text-[#16301B] shadow-sm'
                        : 'border-[#93D486] bg-[#DCEFC4]/30 text-[#365B3C] hover:border-[#64B37C] hover:bg-[#DCEFC4]/70'
                    }`}
                  >
                    <div className="text-base font-black tabular-nums">{b.label}</div>
                    <div className="text-[10px] font-medium text-[#457A4C]">{b.desc}</div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || scoreboard?.status === 'completed'}
              className="w-full rounded-lg bg-[#457A4C] py-2.5 text-sm font-bold text-white hover:bg-[#36633D] disabled:opacity-50 transition cursor-pointer shadow-sm"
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
              feedback.type === 'ok' ? 'text-[#457A4C]' : 'text-red-600'
            }`}
          >
            {feedback.text}
          </p>
        )}

        {myPredictions.length > 0 && (
          <div className="mt-4 border-t border-[#DCEFC4] pt-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#457A4C] mb-2">
              Your Predictions (This Cycle)
            </h3>
            <div className="space-y-1.5">
              {myPredictions.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-[#DCEFC4]/50 border border-[#93D486]/70 px-3 py-1.5 text-xs tabular-nums"
                >
                  <span className="text-[#2A4A30]">
                    Inn {p.innings} Ov {p.over} ·{' '}
                    <strong className="text-[#16301B]">{p.bucket}</strong>
                  </span>
                  {p.pointsAwarded === null ? (
                    <span className="inline-flex items-center gap-1 text-[#457A4C] font-medium">
                      <Lock className="h-3 w-3" /> Pending
                    </span>
                  ) : (
                    <span
                      className={`font-bold ${
                        p.pointsAwarded === 10
                          ? 'text-[#457A4C]'
                          : p.pointsAwarded === 3
                            ? 'text-[#64B37C]'
                            : 'text-slate-500'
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
      <div className="rounded-xl border border-[#93D486] bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <Trophy className="h-4 w-4 text-[#457A4C]" />
          <h2 className="text-sm font-extrabold text-[#16301B]">Live Leaderboard</h2>
        </div>

        {leaderboard.length === 0 ? (
          <p className="text-xs text-[#64B37C] text-center py-4 font-medium">
            No predictions scored yet. Be the first on the board!
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#93D486] text-[#457A4C]">
                  <th className="pb-2 pr-2">#</th>
                  <th className="pb-2 pr-2">Fan</th>
                  <th className="pb-2 pr-2 text-right">Hits</th>
                  <th className="pb-2 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCEFC4] tabular-nums">
                {leaderboard.map((entry) => (
                  <tr
                    key={entry.userId}
                    className={entry.userId === user?.id ? 'bg-[#DCEFC4]/70' : ''}
                  >
                    <td className="py-2 pr-2 font-bold text-[#457A4C]">
                      {entry.rank <= 3 ? (
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black ${
                            entry.rank === 1
                              ? 'bg-[#457A4C] text-[#DCEFC4]'
                              : entry.rank === 2
                                ? 'bg-[#64B37C] text-white'
                                : 'bg-[#93D486] text-[#16301B]'
                          }`}
                        >
                          {entry.rank}
                        </span>
                      ) : (
                        entry.rank
                      )}
                    </td>
                    <td className="py-2 pr-2 font-semibold text-[#16301B] truncate max-w-[140px]">
                      {entry.name}
                    </td>
                    <td className="py-2 pr-2 text-right text-[#365B3C]">
                      {entry.exactHits}/{entry.predictions}
                    </td>
                    <td className="py-2 text-right font-black text-[#457A4C]">{entry.points}</td>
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
