import React, {useEffect, useState} from 'react';
import {Newspaper, RefreshCw} from 'lucide-react';
import {fetchCrimeGazette} from '../services/backgroundAi';
import type {CampaignState, CrimeGazetteIssue} from '../types/game';
import {playTypewriterTick} from '../utils/audio';

interface CrimeGazetteProps {
  state: CampaignState;
  onSaveIssue: (issue: CrimeGazetteIssue) => void;
}

export const CrimeGazette: React.FC<CrimeGazetteProps> = ({
  state,
  onSaveIssue,
}) => {
  const archive = state.gazetteArchive ?? [];
  const currentIssueKey = `${state.year}-${state.month}-${Math.floor(state.turnCount / 2)}`;
  const latestIssue = archive[0] ?? null;

  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(
    latestIssue?.id ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [editionNonce, setEditionNonce] = useState(0);

  useEffect(() => {
    const hasCurrent = archive.some((g) => g.issueKey === currentIssueKey);
    if (hasCurrent) return;
    let cancelled = false;
    setLoading(true);
    setErrorText(null);
    void fetchCrimeGazette(state).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (res.ok && res.issue) {
        onSaveIssue(res.issue);
        setSelectedIssueId(res.issue.id);
      } else if (res.error) {
        setErrorText(res.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentIssueKey, state.id]);

  const handlePrintFresh = async () => {
    playTypewriterTick();
    const nextNonce = editionNonce + 1;
    setEditionNonce(nextNonce);
    setLoading(true);
    setErrorText(null);
    const res = await fetchCrimeGazette(state, {
      force: true,
      editionNonce: nextNonce,
    });
    setLoading(false);
    if (res.ok && res.issue) {
      onSaveIssue(res.issue);
      setSelectedIssueId(res.issue.id);
    } else {
      setErrorText(
        res.error ?? 'Unable to print fresh gazette edition from press wire.',
      );
    }
  };

  const activeIssue =
    archive.find((g) => g.id === selectedIssueId) ?? latestIssue;

  return (
    <section className="rounded-xl border border-[#1C1917]/25 bg-[#F6EFE0] p-4 sm:p-6 shadow-sm">
      {/* Newspaper Broadsheet Header */}
      <div className="flex flex-col gap-3 border-b-2 border-[#1C1917] pb-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 font-ledger text-[11px] font-semibold text-[#8B1E1E]">
            <Newspaper className="h-3.5 w-3.5" />
            <span>
              CRIME GAZETTE · {state.year} EDITION · GLOBAL HEAT {state.globalHeat}%
            </span>
          </div>
          <h3 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
            {activeIssue?.masthead ?? 'THE UNDERWORLD CRIME GAZETTE'}
          </h3>
          <div className="mt-0.5 font-ledger text-[11px] text-[#57534E]">
            {activeIssue?.editionLine ??
              `${state.eraTitle.toUpperCase()} · ${state.month}/${state.day}/${state.year}`}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {archive.length > 1 && (
            <select
              aria-label="Select archived Crime Gazette issue"
              value={activeIssue?.id ?? ''}
              onChange={(e) => {
                playTypewriterTick();
                setSelectedIssueId(e.target.value);
              }}
              className="min-h-[40px] rounded-lg border border-[#1C1917]/25 bg-[#FAF5E8] px-2.5 text-xs font-medium text-[#1C1917]"
            >
              {archive.map((iss) => (
                <option key={iss.id} value={iss.id}>
                  {iss.dateLabel} — {iss.leadHeadline.slice(0, 34)}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void handlePrintFresh()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1C1917] px-3.5 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#332E2B] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Setting Type...' : 'Print Fresh Edition'}</span>
          </button>
        </div>
      </div>

      {errorText && (
        <p className="mt-3 text-xs font-medium text-[#8B1E1E]">
          Press Wire Notice: {errorText}
        </p>
      )}

      {activeIssue ? (
        <div className="mt-4 space-y-4">
          {/* Front-Page Three-Column Broadsheet Layout */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Lead Story */}
            <article className="border-b border-[#1C1917]/15 pb-4 lg:col-span-6 lg:border-b-0 lg:border-r lg:pr-5">
              <h4 className="font-display text-xl font-bold leading-snug text-[#1C1917] sm:text-2xl">
                {activeIssue.leadHeadline}
              </h4>
              {activeIssue.leadSubhead && (
                <p className="mt-1 font-display text-sm font-semibold italic text-[#8B1E1E]">
                  {activeIssue.leadSubhead}
                </p>
              )}
              <p className="mt-2.5 text-xs leading-relaxed text-[#1C1917] sm:text-sm">
                {activeIssue.leadBody}
              </p>
            </article>

            {/* Secondary & Market Columns */}
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
              <article className="border-b border-[#1C1917]/15 pb-3 sm:border-b-0 sm:border-r sm:pr-4">
                <div className="font-ledger text-[10px] font-semibold text-[#8B1E1E]">
                  FEDERAL &amp; COURTS BEAT
                </div>
                <h5 className="mt-1 font-display text-base font-bold leading-snug text-[#1C1917]">
                  {activeIssue.secondHeadline}
                </h5>
                <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                  {activeIssue.secondBrief}
                </p>
              </article>

              <article>
                <div className="font-ledger text-[10px] font-semibold text-[#9A6E27]">
                  DOCKS &amp; RACKETS WIRE
                </div>
                <h5 className="mt-1 font-display text-base font-bold leading-snug text-[#1C1917]">
                  {activeIssue.thirdHeadline}
                </h5>
                <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                  {activeIssue.thirdBrief}
                </p>
              </article>
            </div>
          </div>

          {/* Telegraph Wire Bulletin Strip */}
          {activeIssue.bulletinLine && (
            <div className="border-t border-[#1C1917]/20 pt-2.5 font-ledger text-xs text-[#1C1917]">
              <span className="font-bold text-[#8B1E1E]">WIRE FLASH:</span>{' '}
              {activeIssue.bulletinLine}
            </div>
          )}
        </div>
      ) : (
        <div className="py-6 text-center text-xs text-[#57534E]">
          {loading
            ? `Typesetting ${state.year} edition from press dispatches...`
            : 'Click "Print Fresh Edition" to pull the latest underworld newspaper front page.'}
        </div>
      )}
    </section>
  );
};
