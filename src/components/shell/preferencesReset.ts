// The two resets as the user runs them — from the command palette and from
// Display → Appearance. What each one clears is in
// persistence/resetPreferences.ts.

import { alertDialog, confirmDialog } from '../../ui/dialogs';
import { rememberReopen } from '../../persistence/reopenAfterReload';
import { resetAllPreferences, resetPanelLayout, RESET_ALL_MESSAGE } from '../../persistence/resetPreferences';

/** Every panel back where it first opens, unfolded; the activity bar and
 *  the Display sections as at first. At once, nothing asked. */
export function runResetPanelLayout(): void {
  resetPanelLayout();
}

/** "Reset all preferences…": ask, clear, and reload the window so every
 *  part of the program reads its defaults again; the dataset open now
 *  opens again after the reload. Unsaved edits would be lost to the
 *  reload, so it asks for them to be saved first and does nothing. */
export async function runResetAllPreferences(opts: { dirty: boolean; reopenDir: string | null }): Promise<void> {
  if (opts.dirty) {
    await alertDialog('Save your edits first, or undo them: the window reloads to finish the reset, and unsaved edits would be lost.');
    return;
  }
  if (!await confirmDialog(RESET_ALL_MESSAGE)) return;
  await resetAllPreferences();
  // The geodetic data folder is also held by the native side, which reads
  // the setting only at startup: clear it there as well (as the Layers
  // panel's clear does), or it would stay in use until the next start.
  const desktop = (window as unknown as { desktop?: { nadgridSetDir?: (dir: string) => Promise<unknown> } }).desktop;
  try { await desktop?.nadgridSetDir?.(''); } catch { /* forgotten at the next start all the same */ }
  if (opts.reopenDir) rememberReopen(opts.reopenDir);
  window.location.reload();
}
