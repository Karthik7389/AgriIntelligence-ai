import axios from 'axios';

const API_BASE = '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 60000,
});

// Data
export const dataAPI = {
  status: () => api.get('/data/status'),
  loadDemo: () => api.post('/data/load-demo'),
  summary: () => api.get('/data/summary'),
  quality: () => api.get('/data/quality'),
  integration: () => api.get('/data/integration'),
  lineage: () => api.get('/data/lineage'),
  raw: (params: object) => api.get('/data/raw', { params }),
};

// Analytics
export const analyticsAPI = {
  overview: () => api.get('/analytics/overview'),
  crops: () => api.get('/analytics/crops'),
  states: () => api.get('/analytics/states'),
  seasons: () => api.get('/analytics/seasons'),
  years: () => api.get('/analytics/years'),
  topCrops: (params?: object) => api.get('/analytics/top-crops', { params }),
  topStates: (params?: object) => api.get('/analytics/top-states', { params }),
  trends: (params?: object) => api.get('/analytics/trends', { params }),
  cropProfile: (crop: string) => api.get(`/analytics/crop/${encodeURIComponent(crop)}`),
  stateProfile: (state: string, params?: object) => api.get(`/analytics/state/${encodeURIComponent(state)}`, { params }),
  heatmap: (metric?: string) => api.get('/analytics/heatmap', { params: { metric } }),
  weatherCorrelation: (params?: object) => api.get('/analytics/weather-correlation', { params }),
  soilCorrelation: (params?: object) => api.get('/analytics/soil-correlation', { params }),
  soilProfile: (state: string) => api.get(`/analytics/soil/${encodeURIComponent(state)}`),
  descriptiveStats: (params: object) => api.get('/analytics/descriptive-stats', { params }),
  opportunityScore: (state: string) => api.get('/analytics/opportunity-score', { params: { state_name: state } }),
  insights: (params?: object) => api.get('/analytics/insights', { params }),
};

// ML
export const mlAPI = {
  predict: (data: object) => api.post('/ml/predict', data),
  optimize: (data: object) => api.post('/ml/optimize', data),
  recommend: (params: object) => api.post('/ml/recommend', null, { params }),
  performance: () => api.get('/ml/performance'),
  explain: () => api.get('/ml/explain/global'),
  trainingStatus: () => api.get('/ml/training-status'),
  retrain: () => api.post('/ml/retrain'),
  versions: () => api.get('/ml/versions'),
  historicalBounds: (crop: string, state?: string) =>
    api.get('/ml/historical-bounds', { params: { crop, state_name: state } }),
};

// AI
export const aiAPI = {
  ask: (data: { question: string; crop?: string; state?: string }) => api.post('/ai/ask', data),
};

// Reports
export const reportAPI = {
  csv: (params?: object) => `${API_BASE}/reports/generate/csv?${new URLSearchParams(params as Record<string,string>)}`,
  excel: (params?: object) => `${API_BASE}/reports/generate/excel?${new URLSearchParams(params as Record<string,string>)}`,
  pdf: (params?: object) => `${API_BASE}/reports/generate/pdf?${new URLSearchParams(params as Record<string,string>)}`,
};

export default api;
