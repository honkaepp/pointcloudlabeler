// The one place the Help centre and the tours are drawn, mounted by App
// over whatever screen is showing. It answers the help key, Help → User
// Guide / Take the Tour from the native menu, and every openHelp() /
// startTour() call; and it runs the welcome tour the first time the
// application opens. The editor tour starts itself from EditorShell the
// first time a cloud is open (useEditorTourOnFirstCloud).

import { useEffect } from 'react';
import HelpCenter from './HelpCenter';
import WelcomeTour, { editorTourAuto } from '../onboarding/WelcomeTour';
import EditorTour from '../onboarding/EditorTour';
import { endTour, openHelp, startTour, tourSeen, useHelpStore } from './helpStore';
import { eventToChord, getBindings, isRecording } from '../state/keybindings';

/** Menu ids the host answers (menu.rs). */
export const HELP_MENU_IDS = ['help-guide', 'help-tour'] as const;

/** `tours`: false in the second window — the guide works there, the
 *  tours run in the editor window only. */
export default function HelpHost({ tours = true }: { tours?: boolean }) {
  const help = useHelpStore();

  // The first start: the welcome tour, once.
  useEffect(() => {
    if (tours && !tourSeen('welcome')) startTour('welcome');
  }, [tours]);

  // The help key, on every screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isRecording()) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || el?.isContentEditable) return;
      const chord = getBindings()['help.open'];
      if (chord && eventToChord(e) === chord) { e.preventDefault(); openHelp(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Help → User Guide, Help → Take the Tour.
  useEffect(() => {
    const d = (window as unknown as { desktop?: { onMenuAction?: (cb: (action: string) => void) => () => void } }).desktop;
    if (!d?.onMenuAction) return;
    return d.onMenuAction((action) => {
      if (action === 'menu:help-guide') openHelp();
      else if (action === 'menu:help-tour' && tours) {
        startTour(document.querySelector('[data-tour="viewport"] canvas') ? 'editor' : 'welcome');
      }
    });
  }, [tours]);

  return (
    <>
      {help.open && <HelpCenter key={help.tick} initialTopic={help.topic} />}
      {tours && help.tour === 'welcome' && <WelcomeTour onDone={endTour} />}
      {tours && help.tour === 'editor' && <EditorTour onDone={endTour} />}
    </>
  );
}

/** EditorShell: the first time a cloud is open — after the welcome tour,
 *  and unless its last slide said no — walk round the editor. */
export function useEditorTourOnFirstCloud(cloudOpen: boolean): void {
  const help = useHelpStore();
  useEffect(() => {
    if (!cloudOpen || help.tour !== null || help.open) return;
    if (tourSeen('editor') || !tourSeen('welcome') || !editorTourAuto()) return;
    const t = setTimeout(() => startTour('editor'), 1500);
    return () => clearTimeout(t);
  }, [cloudOpen, help.tour, help.open]);
}
