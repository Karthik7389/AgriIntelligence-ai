import { create } from 'zustand';

interface FilterState {
  crop: string | null;
  state: string | null;
  season: string | null;
  yearMin: number | null;
  yearMax: number | null;
  setCrop: (v: string | null) => void;
  setState: (v: string | null) => void;
  setSeason: (v: string | null) => void;
  setYearRange: (min: number | null, max: number | null) => void;
  reset: () => void;
}

export const useFilterStore = create<FilterState>((set) => ({
  crop: null,
  state: null,
  season: null,
  yearMin: null,
  yearMax: null,
  setCrop: (v) => set({ crop: v }),
  setState: (v) => set({ state: v }),
  setSeason: (v) => set({ season: v }),
  setYearRange: (min, max) => set({ yearMin: min, yearMax: max }),
  reset: () => set({ crop: null, state: null, season: null, yearMin: null, yearMax: null }),
}));

interface AppState {
  dataLoaded: boolean;
  isTraining: boolean;
  progress: string;
  modelReady: boolean;
  setDataStatus: (loaded: boolean, training: boolean, progress: string, model: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  dataLoaded: false,
  isTraining: false,
  progress: 'idle',
  modelReady: false,
  setDataStatus: (loaded, training, progress, model) =>
    set({ dataLoaded: loaded, isTraining: training, progress, modelReady: model }),
}));
