import React from 'react';
import {Download, Home, Save, X} from 'lucide-react';
import type {CampaignState} from '../types/game';
import {formatCampaignDate} from '../utils/storage';
import {PWAInstallButton} from './PWAControls';

interface SaveDrawerProps {
  open: boolean;
  state: CampaignState;
  onClose: () => void;
  onManualSave: () => void;
  onReturnToTitle: () => void;
}

export const SaveDrawer: React.FC<SaveDrawerProps> = ({
  open,
  state,
  onClose,
  onManualSave,
  onReturnToTitle,
}) => {
  if (!open) return null;

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `omerta_${state.eraId}_${state.year}_${state.month}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Campaign Archive Menu"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-[#1C1917]/20 bg-[#FAF5E8] p-5 pb-8 shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#1C1917]/12 pb-3">
          <div>
            <div className="font-ledger text-xs text-[#9A6E27]">
              {state.eraTitle}
            </div>
            <h3 className="font-display text-lg font-bold text-[#1C1917]">
              Dossier Archive · {formatCampaignDate(state.year, state.month, state.day ?? 1)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close archive menu"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#57534E] hover:bg-[#E6DAC0]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#57534E]">
          Your ledger saves automatically after each turn to offline browser storage. You can also
          export a portable JSON dossier backup below.
        </p>

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onManualSave();
              onClose();
            }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#235E4A] px-4 py-2 text-sm font-semibold text-[#FAF5E8] hover:bg-[#1a4838]"
          >
            <Save className="h-4 w-4" />
            <span>Save Snapshot Now</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-4 py-2 text-sm font-semibold text-[#1C1917] hover:bg-[#E6DAC0]"
          >
            <Download className="h-4 w-4 text-[#9A6E27]" />
            <span>Export JSON Backup</span>
          </button>

          <div className="flex justify-center pt-1">
            <PWAInstallButton />
          </div>

          <button
            type="button"
            onClick={onReturnToTitle}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#8B1E1E]/35 bg-[#FAF5E8] px-4 py-2 text-sm font-semibold text-[#8B1E1E] hover:bg-[#E6DAC0]"
          >
            <Home className="h-4 w-4" />
            <span>Return to Era &amp; Clan Desk</span>
          </button>
        </div>
      </div>
    </div>
  );
};
