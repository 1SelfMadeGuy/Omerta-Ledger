import React from 'react';
import {CheckCircle2, Handshake, Shield, UserCheck, XCircle} from 'lucide-react';
import {getCareerRankLabel, getGroupingNames} from '../data/historicalHierarchies';
import {getPlayerCareer} from '../engine/progression';
import type {CampaignState} from '../types/game';
import {playPromotionCue, playStampSound} from '../utils/audio';

interface CrewOfferModalProps {
  state: CampaignState;
  onRespond: (accept: boolean) => void;
}

export const CrewOfferModal: React.FC<CrewOfferModalProps> = ({state, onRespond}) => {
  const career = getPlayerCareer(state);
  const offer = career.pendingCrewOffer;
  if (!offer) return null;

  const grouping = getGroupingNames(offer.archetype);
  const rankTitle = getCareerRankLabel(offer.archetype, offer.offeredRankTier);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="crew-offer-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1C1917]/65 p-3 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#1C1917]/30 bg-[#FAF5E8] p-5 shadow-2xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-ledger text-xs font-semibold text-[#8B1E1E]">
            <Handshake className="h-4 w-4 shrink-0" />
            <span>CREW PATRONAGE OFFER · {grouping.traditionName.toUpperCase()}</span>
          </div>
          <span className="font-ledger text-[11px] font-semibold text-[#9A6E27]">
            {offer.createdDateLabel}
          </span>
        </div>

        <h3
          id="crew-offer-title"
          className="mt-1.5 font-display text-xl font-bold leading-snug text-[#1C1917] sm:text-2xl"
        >
          Seat Offered in {offer.crewName}
        </h3>

        <p className="mt-1 font-ledger text-xs text-[#57534E]">
          Patron Syndicate: <span className="font-semibold text-[#1C1917]">{offer.factionName}</span>{' '}
          · {grouping.familyTerm}
        </p>

        <div className="mt-3 rounded-xl border border-[#9A6E27]/35 bg-[#F2EAD7]/75 p-4 text-xs space-y-2.5">
          <p className="leading-relaxed text-[#1C1917]">{offer.reasonSummary}</p>

          <dl className="grid grid-cols-2 gap-3 border-t border-[#1C1917]/12 pt-2.5">
            <div>
              <dt className="text-[11px] text-[#57534E]">Offered Rank</dt>
              <dd className="font-display text-sm font-bold text-[#1C1917]">
                {rankTitle} (Tier 1)
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#57534E]">Sponsoring Patron</dt>
              <dd className="font-semibold text-[#1C1917]">
                {offer.sponsorName} ({offer.sponsorRoleLabel})
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#57534E]">Crew Backing</dt>
              <dd className="font-ledger font-bold text-[#235E4A]">
                +${offer.signingBonusClean.toLocaleString()} Clean · +12 Renown
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#57534E]">Council Gate Ahead</dt>
              <dd className="font-semibold text-[#9A6E27]">
                {grouping.councilName} ({grouping.councilQuorumPct}%)
              </dd>
            </div>
          </dl>

          {offer.brokerNpcName && (
            <div className="flex items-center gap-1.5 border-t border-[#1C1917]/10 pt-2 text-[11px] text-[#235E4A]">
              <UserCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Vouched by local street contact: {offer.brokerNpcName}</span>
            </div>
          )}
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#1C1917]/12 bg-[#F2EAD7]/50 px-3 py-2 text-[11px] text-[#57534E]">
          <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A6E27]" />
          <span>
            Accepting makes you a probationary {rankTitle} under {offer.sponsorName}’s{' '}
            {grouping.crewTerm}—full Made standing still requires proving yourself on the street
            and winning a {grouping.councilName} vote.
          </span>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              playPromotionCue();
              onRespond(true);
            }}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#235E4A] px-4 py-2.5 text-xs font-semibold text-[#FAF5E8] transition-colors hover:bg-[#1a4838] whitespace-nowrap"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Accept {rankTitle} Seat (+${offer.signingBonusClean})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playStampSound();
              onRespond(false);
            }}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#1C1917]/25 bg-[#F2EAD7] px-4 py-2.5 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#E6DAC0] whitespace-nowrap"
          >
            <XCircle className="h-4 w-4 shrink-0 text-[#8B1E1E]" />
            <span>Decline — Stay Independent</span>
          </button>
        </div>
      </div>
    </div>
  );
};
