// A stem model made before 0.2.0 still holds the models whose
// breast-height diameter is no stem's — a low bush or a few stems taken
// for one tree, with metres³ of volume no tree has. The panels that
// show volumes say so, and what to do.

import type { QsmResult } from '../../persistence/octreeReader';
import { Warn } from './panelUi';

export function StaleStemModels({ qsm }: { qsm: Pick<QsmResult, 'stemsJudged'> | null | undefined }) {
  if (!qsm || qsm.stemsJudged !== false) return null;
  return (
    <Warn>
      These stem models were made before version 0.2.0, which leaves out a model whose diameter at breast height is
      no stem's — a low bush or a few stems taken for one tree. Its volume is still in every figure here: press
      <b> Model the stems</b> in the Metrics tab again before using them.
    </Warn>
  );
}
