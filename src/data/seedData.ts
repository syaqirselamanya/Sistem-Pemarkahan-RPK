import type { AppState, ProgramConfig } from '../types/rpk';
import { DEFAULT_JPK_WEIGHTS } from '../utils/rpkCalculator';

export const DEFAULT_CONFIG: ProgramConfig = {
  namaPB: '',
  noBatch: '1',
  namaProgramNOSS: '',
  passThreshold: 60,
  weights: { ...DEFAULT_JPK_WEIGHTS },
  namaPP: '',
  tarikhPP: '',
  namaPPD: '',
  tarikhPPD: '',
  namaPPL: '',
  tarikhPPL: '',
  tarikhKemaskini: '19 OKTOBER 2023',
  cus: [],
};

export function createSeedState(): AppState {
  return {
    config: {
      ...DEFAULT_CONFIG,
      weights: { ...DEFAULT_JPK_WEIGHTS },
      cus: [],
    },
    students: [],
  };
}
