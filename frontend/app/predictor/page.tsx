'use client';
import { useEffect, useState } from 'react';
import { mlAPI, analyticsAPI } from '@/lib/api';
import {
  Brain, AlertTriangle, CheckCircle, Loader2, RefreshCw, Info,
  Sliders, ShieldCheck, HelpCircle, Layers, Sparkles, ArrowRight,
  TrendingUp, BarChart2, CheckCircle2, ChevronRight, Microscope
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine
} from 'recharts';
import toast from 'react-hot-toast';

function DataRow({ label, value, unit = '', highlight = false }: any) {
  return (
    <div className="flex justify-between items-center py-2.5 border-b border-slate-800/80 last:border-0">
      <span className="text-slate-400 text-xs font-medium">{label}</span>
      <span className={`text-xs font-mono font-bold ${highlight ? 'text-blue-400' : 'text-slate-200'}`}>
        {value != null ? `${value}${unit}` : '—'}
      </span>
    </div>
  );
}

type PredictorTab = 'studio' | 'shap' | 'trust' | 'simulator';

export default function PredictorPage() {
  const [activeTab, setActiveTab] = useState<PredictorTab>('studio');
  const [crops, setCrops] = useState<string[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [seasons, setSeasons] = useState<string[]>([]);
  const [soilData, setSoilData] = useState<any>({});
  const [form, setForm] = useState({
    Crop: '', State: '', Season: '', Crop_Year: '2020',
    Area: '1.0', Fertilizer: '', Pesticide: '',
    Weather_Rainfall_mm: '', Avg_Temperature_C: '', Avg_Humidity_Percent: '',
    Soil_N: '', Soil_P: '', Soil_K: '', Soil_pH: '',
  });

  // Scenario Simulator adjustments
  const [scenario, setScenario] = useState({
    rainfallDelta: 0,
    fertilizerDelta: 0,
    soilDelta: 0,
    simulatedYield: null as number | null,
    simulating: false,
  });

  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [loadingRefs, setLoadingRefs] = useState(true);

  // Intelligent number input handler to prevent sticking zero and enable clean clearing
  const handleNumberInput = (field: string, rawVal: string) => {
    if (rawVal === '') {
      setForm(f => ({ ...f, [field]: '' }));
      return;
    }
    // Retain only digits and a single decimal point
    let clean = rawVal.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) {
      clean = parts[0] + '.' + parts.slice(1).join('');
    }
    // If user starts typing after '0' without a decimal point (e.g. '05'), drop leading zero -> '5'
    if (clean.length > 1 && clean.startsWith('0') && clean[1] !== '.') {
      clean = clean.replace(/^0+/, '');
      if (clean === '') clean = '0';
    }
    setForm(f => ({ ...f, [field]: clean }));
  };

  // Safe auto-selection on focus and click
  const selectOnFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    const target = e.currentTarget;
    setTimeout(() => {
      try {
        target.select();
      } catch {}
    }, 10);
  };

  // Navigate to next input on Enter key press
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const container = (e.currentTarget as HTMLElement).closest('.inference-form-container');
      if (!container) return;
      const inputs = Array.from(
        container.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
          'select.modern-input, input.modern-input'
        )
      );
      const currentIndex = inputs.indexOf(e.currentTarget);
      if (currentIndex > -1 && currentIndex < inputs.length - 1) {
        const nextInput = inputs[currentIndex + 1];
        nextInput.focus();
        setTimeout(() => {
          try {
            if ('select' in nextInput && typeof (nextInput as HTMLInputElement).select === 'function') {
              (nextInput as HTMLInputElement).select();
            }
          } catch {}
        }, 10);
      } else if (currentIndex === inputs.length - 1) {
        handlePredict(false);
      }
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        const [cr, sr, sear] = await Promise.all([
          analyticsAPI.crops(),
          analyticsAPI.states(),
          analyticsAPI.seasons()
        ]);
        const cList = cr.data.crops || [];
        const sList = sr.data.states || [];
        const seaList = sear.data.seasons || [];
        setCrops(cList);
        setStates(sList);
        setSeasons(seaList);

        // Pre-fill defaults for quick demo
        if (cList.length > 0 && sList.length > 0 && seaList.length > 0) {
          const defaultCrop = cList.includes('Rice') ? 'Rice' : cList[0];
          const defaultState = sList[0];
          const defaultSeason = seaList[0];
          setForm(f => ({
            ...f,
            Crop: defaultCrop,
            State: defaultState,
            Season: defaultSeason,
          }));
          handleStateChange(defaultState);
        }
      } catch {} finally {
        setLoadingRefs(false);
      }
    };
    load();
  }, []);

  const handleStateChange = async (s: string) => {
    setForm(f => ({ ...f, State: s }));
    if (!s) return;
    try {
      const r = await analyticsAPI.soilProfile(s);
      const d = r.data;
      setSoilData(d);
      setForm(f => ({
        ...f,
        State: s,
        Soil_N: d.Soil_N ?? '',
        Soil_P: d.Soil_P ?? '',
        Soil_K: d.Soil_K ?? '',
        Soil_pH: d.Soil_pH ?? '',
      }));
    } catch {}
  };

  const handlePredict = async (isSim = false, customPayload?: any) => {
    if (!form.Crop || !form.State || !form.Season) {
      toast.error('Please specify Crop, State, and Season');
      return;
    }
    if (!isSim) setLoading(true);
    else setScenario(s => ({ ...s, simulating: true }));

    try {
      const payload: any = customPayload ? { ...customPayload } : { ...form };
      payload.Area = payload.Area !== '' && payload.Area != null ? Number(payload.Area) : 1.0;
      payload.Fertilizer = payload.Fertilizer !== '' && payload.Fertilizer != null ? Number(payload.Fertilizer) : 0.0;
      payload.Pesticide = payload.Pesticide !== '' && payload.Pesticide != null ? Number(payload.Pesticide) : 0.0;
      payload.Crop_Year = payload.Crop_Year !== '' && payload.Crop_Year != null ? Number(payload.Crop_Year) : 2020;
      ['Weather_Rainfall_mm', 'Avg_Temperature_C', 'Avg_Humidity_Percent', 'Soil_N', 'Soil_P', 'Soil_K', 'Soil_pH'].forEach(k => {
        payload[k] = payload[k] !== '' && payload[k] != null ? Number(payload[k]) : null;
      });
      const r = await mlAPI.predict(payload);
      if (isSim) {
        setScenario(s => ({ ...s, simulatedYield: r.data.predicted_yield, simulating: false }));
      } else {
        setResult(r.data);
        toast.success('Yield predicted with SHAP explanations!');
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Prediction failed');
    } finally {
      if (!isSim) setLoading(false);
      else setScenario(s => ({ ...s, simulating: false }));
    }
  };

  const runSimulation = () => {
    if (!result) {
      toast.error('Run baseline prediction first in the Studio tab');
      return;
    }
    const rainBase = form.Weather_Rainfall_mm !== '' ? Number(form.Weather_Rainfall_mm) : 1000;
    const fertBase = form.Fertilizer !== '' ? Number(form.Fertilizer) : 100;
    const nBase = form.Soil_N !== '' ? Number(form.Soil_N) : 80;
    const pBase = form.Soil_P !== '' ? Number(form.Soil_P) : 35;
    const kBase = form.Soil_K !== '' ? Number(form.Soil_K) : 40;

    const modifiedPayload = {
      ...form,
      Weather_Rainfall_mm: rainBase * (1 + scenario.rainfallDelta / 100),
      Fertilizer: fertBase * (1 + scenario.fertilizerDelta / 100),
      Soil_N: nBase * (1 + scenario.soilDelta / 100),
      Soil_P: pBase * (1 + scenario.soilDelta / 100),
      Soil_K: kBase * (1 + scenario.soilDelta / 100),
    };
    handlePredict(true, modifiedPayload);
  };

  const shapData = result?.explanation?.contributions?.slice(0, 10) || [];
  const shapChartData = shapData.map((d: any) => ({
    feature: d.feature.replace(/_/g, ' ').replace('Hist ', 'H.'),
    value: Number(d.contribution.toFixed(4)),
    positive: d.contribution >= 0,
    rawVal: d.feature_value,
  }));

  const reliability = result?.reliability;
  const isHighTrust = reliability?.label === 'High Support';
  const isModTrust = reliability?.label === 'Moderate Support';

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto animate-slide-up">
      {/* Module Title Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#16294A]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-400 uppercase tracking-widest">
            <Brain size={14} />
            <span>AI Predictive Studio</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1 tracking-tight">
            AI Crop Yield Predictor & Explainer
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Model inference backed by Random Forest & Gradient Boosted ensembles with TreeSHAP explanations.
          </p>
        </div>

        {result && (
          <div className="flex items-center gap-2">
            <span className="badge-tech badge-green py-1.5 px-3">
              <CheckCircle2 size={12} />
              <span>Yield: {result.predicted_yield?.toFixed(3)} t/ha</span>
            </span>
          </div>
        )}
      </div>

      {/* Predictor Tab Navigation */}
      <div className="flex items-center gap-2 p-1.5 bg-[#091427] border border-[#16294A] rounded-2xl overflow-x-auto shadow-inner">
        {[
          { id: 'studio', label: 'Inference Studio', icon: Brain, badge: 'Main Form' },
          { id: 'shap', label: 'SHAP Explainability', icon: BarChart2, badge: result ? 'Ready' : 'Pending' },
          { id: 'trust', label: 'Trust & Historical Bounds', icon: ShieldCheck, badge: reliability?.label || 'Audit' },
          { id: 'simulator', label: 'What-If Scenario Sandbox', icon: Sliders, badge: 'Sensitivity' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as PredictorTab)}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/30 ring-1 ring-white/10'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
              }`}
            >
              <Icon size={15} className={active ? 'text-white' : 'text-slate-400'} />
              <span>{tab.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                active ? 'bg-white/20 text-white font-mono' : 'bg-slate-800 text-slate-400 font-mono'
              }`}>
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* =========================================================================
          TAB 1: INFERENCE STUDIO
         ========================================================================= */}
      {activeTab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-slide-up">
          {/* Left Form: 7 cols */}
          <div className="lg:col-span-7 glass-card p-6 space-y-6 inference-form-container">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Sliders size={18} className="text-blue-400" />
                Agronomic Parameters
              </h3>
              <span className="text-[11px] text-slate-400">All fields validated</span>
            </div>

            {/* Crop & Geography Section */}
            <div className="space-y-3">
              <span className="text-[11px] font-bold text-blue-400 uppercase tracking-wider block">
                1. Crop & Geographic Region
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Target Crop</label>
                  <select
                    className="modern-input w-full"
                    value={form.Crop}
                    onChange={(e) => setForm((f) => ({ ...f, Crop: e.target.value }))}
                    onKeyDown={handleKeyDown}
                  >
                    <option value="">Select crop...</option>
                    {crops.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">State / Region</label>
                  <select
                    className="modern-input w-full"
                    value={form.State}
                    onChange={(e) => handleStateChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                  >
                    <option value="">Select state...</option>
                    {states.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Season</label>
                  <select
                    className="modern-input w-full"
                    value={form.Season}
                    onChange={(e) => setForm((f) => ({ ...f, Season: e.target.value }))}
                    onKeyDown={handleKeyDown}
                  >
                    <option value="">Select season...</option>
                    {seasons.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Farm Area & Dosages */}
            <div className="space-y-3 pt-2 border-t border-slate-800/80">
              <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider block">
                2. Farm Area & Chemical Inputs
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Harvest Area (ha)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    className="modern-input w-full"
                    value={form.Area}
                    onChange={(e) => handleNumberInput('Area', e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={selectOnFocus}
                    placeholder="1.0"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Fertilizer (kg)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    className="modern-input w-full"
                    value={form.Fertilizer}
                    onChange={(e) => handleNumberInput('Fertilizer', e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={selectOnFocus}
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Pesticide (kg)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    className="modern-input w-full"
                    value={form.Pesticide}
                    onChange={(e) => handleNumberInput('Pesticide', e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={selectOnFocus}
                    placeholder="0"
                  />
                </div>
              </div>
            </div>

            {/* Climate Profile */}
            <div className="space-y-3 pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider block">
                  3. Climate & Atmospheric Conditions
                </span>
                <span className="text-[10px] text-slate-400">Regional meteorological normals</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 mb-1 block">Rainfall (mm)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Auto / avg"
                    className="modern-input w-full text-xs"
                    value={form.Weather_Rainfall_mm}
                    onChange={(e) => handleNumberInput('Weather_Rainfall_mm', e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={selectOnFocus}
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 mb-1 block">Mean Temp (°C)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Auto / avg"
                    className="modern-input w-full text-xs"
                    value={form.Avg_Temperature_C}
                    onChange={(e) => handleNumberInput('Avg_Temperature_C', e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={selectOnFocus}
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 mb-1 block">Relative Humidity (%)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Auto / avg (e.g. 65)"
                    className="modern-input w-full text-xs"
                    value={form.Avg_Humidity_Percent}
                    onChange={(e) => handleNumberInput('Avg_Humidity_Percent', e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={selectOnFocus}
                  />
                </div>
              </div>
            </div>

            {/* Soil Chemistry Profile (Direct Yield Driver) */}
            <div className="space-y-3 pt-2 border-t border-slate-800/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Microscope size={13} />
                  <span>4. Soil Chemistry & Nutrients (Yield Drivers)</span>
                </span>
                <span className="text-[10px] text-slate-400">Auto-filled from state soil test grid</span>
              </div>

              {/* Dynamic Soil Stoichiometry Banner */}
              {(form.Soil_N || form.Soil_P || form.Soil_K || form.Soil_pH) && (
                <div className="p-2.5 rounded-xl bg-[#0B1528] border border-[#1E3A5F] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="text-slate-400">Total NPK:</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {(Number(form.Soil_N || 0) + Number(form.Soil_P || 0) + Number(form.Soil_K || 0)).toFixed(1)} kg/ha
                    </span>
                  </div>
                  {form.Soil_pH && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">pH Status:</span>
                      <span className={`font-semibold ${
                        Number(form.Soil_pH) < 6.0
                          ? 'text-amber-400'
                          : Number(form.Soil_pH) > 7.8
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }`}>
                        {Number(form.Soil_pH) < 6.0
                          ? 'Acidic (P Lockout Risk)'
                          : Number(form.Soil_pH) > 7.8
                          ? 'Alkaline (Micronutrient Lockout)'
                          : 'Optimal Neutral (6.0 - 7.5)'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-slate-400">Soil Nitrogen (N)</label>
                    <span className="text-[9px] text-emerald-400/80 font-mono">kg/ha</span>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Auto / N"
                    className="modern-input w-full text-xs"
                    value={form.Soil_N}
                    onChange={(e) => handleNumberInput('Soil_N', e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={selectOnFocus}
                  />
                  <span className="text-[9px] text-slate-500 mt-0.5 block">Canopy & biomass</span>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-slate-400">Soil Phosphorus (P)</label>
                    <span className="text-[9px] text-blue-400/80 font-mono">kg/ha</span>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Auto / P"
                    className="modern-input w-full text-xs"
                    value={form.Soil_P}
                    onChange={(e) => handleNumberInput('Soil_P', e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={selectOnFocus}
                  />
                  <span className="text-[9px] text-slate-500 mt-0.5 block">Root & grain set</span>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-slate-400">Soil Potassium (K)</label>
                    <span className="text-[9px] text-purple-400/80 font-mono">kg/ha</span>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Auto / K"
                    className="modern-input w-full text-xs"
                    value={form.Soil_K}
                    onChange={(e) => handleNumberInput('Soil_K', e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={selectOnFocus}
                  />
                  <span className="text-[9px] text-slate-500 mt-0.5 block">Stress & grain weight</span>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-slate-400">Soil pH</label>
                    <span className="text-[9px] text-amber-400/80 font-mono">0-14</span>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Auto / pH"
                    className="modern-input w-full text-xs"
                    value={form.Soil_pH}
                    onChange={(e) => handleNumberInput('Soil_pH', e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={selectOnFocus}
                  />
                  <span className="text-[9px] text-slate-500 mt-0.5 block">Nutrient uptake gate</span>
                </div>
              </div>
            </div>

            {/* Prediction Button */}
            <div className="pt-3">
              <button
                onClick={() => handlePredict(false)}
                disabled={loading}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-500 hover:opacity-95 text-white font-bold text-sm tracking-wide shadow-xl shadow-blue-600/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
              >
                {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                <span>Generate Machine Learning Prediction</span>
              </button>
            </div>
          </div>

          {/* Right Inference Card: 5 cols */}
          <div className="lg:col-span-5 space-y-6">
            {result ? (
              <div className="glass-card p-6 space-y-6 border border-blue-500/30">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={18} className="text-emerald-400" />
                    <h3 className="font-bold text-white text-base">Inference Output</h3>
                  </div>
                  <span className="badge-tech badge-violet">{result.model_used || 'Random Forest'}</span>
                </div>

                {/* Primary Yield Metric Badge */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-[#0A1628] to-[#122240] border border-blue-500/30 text-center relative overflow-hidden">
                  <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
                    Model Predicted Yield
                  </div>
                  <div className="text-4xl font-black text-white mt-2 tracking-tight">
                    {result.predicted_yield?.toFixed(3)}
                    <span className="text-lg font-normal text-emerald-400 ml-1.5">t/ha</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Metric tons per hectare of harvest
                  </div>
                </div>

                {/* Secondary breakdown */}
                <div className="space-y-1">
                  <DataRow
                    label="Estimated Total Production"
                    value={result.total_production_predicted?.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                    unit=" tonnes"
                    highlight
                  />
                  <DataRow
                    label="Harvest Area Input"
                    value={form.Area}
                    unit=" hectares"
                  />
                  <DataRow
                    label="Model Support Confidence"
                    value={reliability?.label || 'Evaluated'}
                  />
                  <DataRow
                    label="Historical Samples Match"
                    value={reliability?.historical_n || 0}
                    unit=" district records"
                  />
                </div>

                {/* Quick CTA to SHAP tab */}
                <button
                  onClick={() => setActiveTab('shap')}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#091427] hover:bg-slate-800/80 border border-[#1E3A5F] text-xs font-bold text-blue-400 flex items-center justify-center gap-1.5 transition-all"
                >
                  <span>Inspect SHAP Feature Explanations</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            ) : (
              <div className="glass-card p-12 flex flex-col items-center justify-center text-center space-y-4 h-full min-h-[320px]">
                <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                  <Brain size={32} />
                </div>
                <div>
                  <h4 className="font-bold text-white text-base">Awaiting Inputs</h4>
                  <p className="text-slate-400 text-xs mt-1 max-w-xs">
                    Choose crop, region, and parameters, then trigger the prediction to generate yield forecasts and TreeSHAP attribution.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: SHAP EXPLAINABILITY MODULE
         ========================================================================= */}
      {activeTab === 'shap' && (
        <div className="space-y-6 animate-slide-up">
          {result?.explanation?.contributions ? (
            <div className="glass-card p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <h3 className="font-bold text-white text-base flex items-center gap-2">
                    <BarChart2 size={18} className="text-blue-400" />
                    TreeSHAP Feature Attribution Waterfall
                  </h3>
                  <p className="text-slate-400 text-xs mt-1">
                    Quantifies the marginal push (positive in green, negative in red) that each feature exerted on the predicted yield.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                    <span className="w-3 h-3 rounded-full bg-emerald-500/30 border border-emerald-400 inline-block"></span>
                    <span>Increases Yield</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-rose-400">
                    <span className="w-3 h-3 rounded-full bg-rose-500/30 border border-rose-400 inline-block"></span>
                    <span>Decreases Yield</span>
                  </div>
                </div>
              </div>

              {/* Chart */}
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={shapChartData} layout="vertical" margin={{ left: 130, right: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.5} />
                  <XAxis type="number" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    stroke="#64748B"
                    tick={{ fill: '#CBD5E1', fontSize: 11, fontWeight: 500 }}
                    width={125}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#0B1528',
                      border: '1px solid #1E3A5F',
                      borderRadius: 10,
                      color: '#F8FAFC',
                      fontSize: '12px'
                    }}
                  />
                  <ReferenceLine x={0} stroke="#64748B" />
                  <Bar dataKey="value" name="SHAP Impact" radius={[4, 4, 4, 4]}>
                    {shapChartData.map((entry: any, index: number) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.positive ? '#10B981' : '#F43F5E'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>

              {/* SHAP Ranked Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full ag-table text-xs">
                  <thead>
                    <tr>
                      <th>Feature Name</th>
                      <th>Input Value</th>
                      <th>SHAP Contribution</th>
                      <th>Direction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shapChartData.map((d: any, i: number) => (
                      <tr key={i}>
                        <td className="font-semibold text-white">{d.feature}</td>
                        <td className="font-mono text-slate-300">{d.rawVal != null ? String(d.rawVal) : '—'}</td>
                        <td className="font-mono font-bold">
                          <span className={d.positive ? 'text-emerald-400' : 'text-rose-400'}>
                            {d.positive ? '+' : ''}{d.value}
                          </span>
                        </td>
                        <td>
                          <span className={`badge-tech ${d.positive ? 'badge-green' : 'badge-red'}`}>
                            {d.positive ? 'Yield Boost' : 'Yield Drag'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="glass-card p-12 text-center space-y-3">
              <Info size={32} className="text-blue-400 mx-auto" />
              <h4 className="font-bold text-white text-base">No Prediction Generated Yet</h4>
              <p className="text-slate-400 text-xs max-w-sm mx-auto">
                Return to the Inference Studio tab and click "Generate Machine Learning Prediction" to calculate feature SHAP values.
              </p>
              <button
                onClick={() => setActiveTab('studio')}
                className="mt-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold"
              >
                Go to Inference Studio
              </button>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 3: TRUST & HISTORICAL BOUNDS AUDIT
         ========================================================================= */}
      {activeTab === 'trust' && (
        <div className="space-y-6 animate-slide-up">
          <div className="glass-card p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <ShieldCheck size={18} className="text-emerald-400" />
                  Model Trust & Distribution Audit
                </h3>
                <p className="text-slate-400 text-xs mt-1">
                  Validates whether current farm coordinates and inputs reside inside the empirical training bounds.
                </p>
              </div>
              <span className={`badge-tech ${isHighTrust ? 'badge-green' : isModTrust ? 'badge-amber' : 'badge-red'}`}>
                {reliability?.label || 'In Bounds Check'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                <div className="text-slate-400 text-xs">Dataset Support Density</div>
                <div className="text-white font-bold text-lg mt-1">
                  {reliability?.historical_n || 0} Records
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Historical observations matching {form.Crop || 'selected crop'} in {form.State || 'selected state'}.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                <div className="text-slate-400 text-xs">Centroid Distance Score</div>
                <div className="text-white font-bold font-mono text-lg mt-1">
                  {reliability?.distance_to_centroid != null ? reliability.distance_to_centroid.toFixed(2) : '1.00'}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Normalized Mahalanobis-like metric from training distribution cluster.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                <div className="text-slate-400 text-xs">Out-of-Distribution Warning</div>
                <div className={`font-semibold text-sm mt-1 ${isHighTrust ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {isHighTrust ? 'Safe (In-Distribution)' : 'Extrapolation Warning'}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Tree ensembles interpolate reliably; out-of-bounds inputs should be interpreted conservatively.
                </p>
              </div>
            </div>

            {/* In-bounds checks */}
            {reliability?.percentile_bounds && (
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full ag-table text-xs">
                  <thead>
                    <tr>
                      <th>Agronomic Parameter</th>
                      <th>Historical Min (1%)</th>
                      <th>Your Input</th>
                      <th>Historical Max (99%)</th>
                      <th>Audit Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(reliability.percentile_bounds).map(([param, b]: any) => (
                      <tr key={param}>
                        <td className="font-semibold text-white">{param}</td>
                        <td className="font-mono text-slate-400">{b.min}</td>
                        <td className="font-mono font-bold text-blue-400">{b.val}</td>
                        <td className="font-mono text-slate-400">{b.max}</td>
                        <td>
                          <span className={`badge-tech ${b.in_bounds ? 'badge-green' : 'badge-amber'}`}>
                            {b.in_bounds ? 'In Bounds' : 'Outlier Detected'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: WHAT-IF SCENARIO SANDBOX
         ========================================================================= */}
      {activeTab === 'simulator' && (
        <div className="space-y-6 animate-slide-up">
          <div className="glass-card p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Sliders size={18} className="text-teal-400" />
                  What-If Sensitivity Simulation Sandbox
                </h3>
                <p className="text-slate-400 text-xs mt-1">
                  Adjust environmental and input levers relative to baseline to assess model reaction.
                </p>
              </div>
              <span className="badge-tech badge-blue">Interactive Perturbation</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Levers */}
              <div className="space-y-5 p-5 rounded-xl bg-[#091427] border border-[#16294A]">
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-slate-300 font-semibold">Precipitation Adjustment</span>
                    <span className="font-mono font-bold text-blue-400">
                      {scenario.rainfallDelta > 0 ? '+' : ''}{scenario.rainfallDelta}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={5}
                    value={scenario.rainfallDelta}
                    onChange={(e) => setScenario(s => ({ ...s, rainfallDelta: Number(e.target.value) }))}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                    <span>-50% (Drought)</span>
                    <span>0% (Baseline)</span>
                    <span>+50% (Surplus)</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-slate-300 font-semibold">Fertilizer Application Shift</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {scenario.fertilizerDelta > 0 ? '+' : ''}{scenario.fertilizerDelta}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={5}
                    value={scenario.fertilizerDelta}
                    onChange={(e) => setScenario(s => ({ ...s, fertilizerDelta: Number(e.target.value) }))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                    <span>-50% (Low Input)</span>
                    <span>0% (Baseline)</span>
                    <span>+50% (Intensive)</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-slate-300 font-semibold">Soil Nutrient Enrichment (NPK)</span>
                    <span className="font-mono font-bold text-purple-400">
                      {scenario.soilDelta > 0 ? '+' : ''}{scenario.soilDelta}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-30}
                    max={30}
                    step={5}
                    value={scenario.soilDelta}
                    onChange={(e) => setScenario(s => ({ ...s, soilDelta: Number(e.target.value) }))}
                    className="w-full accent-purple-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                    <span>-30% (Degraded Soil)</span>
                    <span>0% (Empirical Soil Test)</span>
                    <span>+30% (Remediated Soil)</span>
                  </div>
                </div>

                <button
                  onClick={runSimulation}
                  disabled={scenario.simulating || !result}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50"
                >
                  {scenario.simulating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  <span>Evaluate Scenario Output</span>
                </button>
              </div>

              {/* Simulation Result */}
              <div className="p-5 rounded-xl bg-[#091427] border border-[#16294A] flex flex-col justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Simulated Output Comparison
                  </h4>

                  <div className="mt-4 grid grid-cols-2 gap-4">
                    <div className="p-3 rounded-xl bg-[#0F1D38] border border-slate-700/60">
                      <div className="text-[11px] text-slate-400">Baseline Yield</div>
                      <div className="text-xl font-bold font-mono text-white mt-1">
                        {result?.predicted_yield != null ? result.predicted_yield.toFixed(3) : '—'}
                        <span className="text-xs text-slate-400 ml-1">t/ha</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#0F1D38] border border-blue-500/40">
                      <div className="text-[11px] text-blue-400 font-semibold">Simulated Yield</div>
                      <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
                        {scenario.simulatedYield != null ? scenario.simulatedYield.toFixed(3) : '—'}
                        <span className="text-xs text-slate-400 ml-1">t/ha</span>
                      </div>
                    </div>
                  </div>

                  {scenario.simulatedYield != null && result?.predicted_yield != null && (
                    <div className="mt-4 p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
                      <span className="text-slate-400">Net Scenario Impact: </span>
                      <span className={`font-mono font-bold ${
                        scenario.simulatedYield >= result.predicted_yield ? 'text-emerald-400' : 'text-rose-400'
                      }`}>
                        {scenario.simulatedYield >= result.predicted_yield ? '+' : ''}
                        {(scenario.simulatedYield - result.predicted_yield).toFixed(4)} t/ha ({
                          (((scenario.simulatedYield - result.predicted_yield) / result.predicted_yield) * 100).toFixed(1)
                        }%)
                      </span>
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 mt-4">
                  Note: What-If simulation performs full re-inference through the restored champion pipeline with perturbed inputs.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
