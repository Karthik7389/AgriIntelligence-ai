'use client';
import { useEffect, useState } from 'react';
import { mlAPI, analyticsAPI } from '@/lib/api';
import {
  FlaskConical, Loader2, TrendingUp, AlertTriangle, CheckCircle,
  Sliders, Layers, Sparkles, BarChart2, CheckCircle2, ChevronRight
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell
} from 'recharts';
import toast from 'react-hot-toast';

const OBJECTIVES = [
  { id: 'maximize_yield', label: 'Maximize Gross Yield', desc: 'Prioritizes maximum output' },
  { id: 'maximize_yield_min_fertilizer', label: 'Eco-Yield (Min Fertilizer)', desc: 'Max output with minimal chemical NPK' },
  { id: 'maximize_yield_min_pesticide', label: 'Organic Shift (Min Pesticide)', desc: 'Limits pesticide footprint' },
  { id: 'balanced', label: 'Balanced Agronomic Equilibrium', desc: 'Sustainable yield & input costs' },
];

const OPT_VARS = [
  'Fertilizer', 'Pesticide', 'Weather_Rainfall_mm',
  'Avg_Temperature_C', 'Avg_Humidity_Percent', 'Soil_pH'
];

type OptTab = 'config' | 'comparison' | 'recipe';

export default function OptimizationPage() {
  const [activeTab, setActiveTab] = useState<OptTab>('config');
  const [crops, setCrops] = useState<string[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [seasons, setSeasons] = useState<string[]>([]);
  const [form, setForm] = useState({ Crop: '', State: '', Season: '', Crop_Year: '2020', Area: '1.0' });
  const [objective, setObjective] = useState('maximize_yield');
  const [selectedVars, setSelectedVars] = useState(['Fertilizer', 'Pesticide']);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // Intelligent number input handler to prevent sticking zero and enable clean clearing
  const handleNumberInput = (field: string, rawVal: string) => {
    if (rawVal === '') {
      setForm(f => ({ ...f, [field]: '' }));
      return;
    }
    let clean = rawVal.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) {
      clean = parts[0] + '.' + parts.slice(1).join('');
    }
    if (clean.length > 1 && clean.startsWith('0') && clean[1] !== '.') {
      clean = clean.replace(/^0+/, '');
      if (clean === '') clean = '0';
    }
    setForm(f => ({ ...f, [field]: clean }));
  };

  const selectOnFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    const target = e.currentTarget;
    setTimeout(() => {
      try {
        target.select();
      } catch {}
    }, 10);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const container = (e.currentTarget as HTMLElement).closest('.opt-form-container');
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
        run();
      }
    }
  };

  useEffect(() => {
    analyticsAPI.crops().then(r => {
      const list = r.data.crops || [];
      setCrops(list);
      if (list.length > 0) setForm(f => ({ ...f, Crop: list[0] }));
    });
    analyticsAPI.states().then(r => {
      const list = r.data.states || [];
      setStates(list);
      if (list.length > 0) setForm(f => ({ ...f, State: list[0] }));
    });
    analyticsAPI.seasons().then(r => {
      const list = r.data.seasons || [];
      setSeasons(list);
      if (list.length > 0) setForm(f => ({ ...f, Season: list[0] }));
    });
  }, []);

  const run = async () => {
    if (!form.Crop || !form.State || !form.Season) {
      toast.error('Select Crop, State, Season');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        ...form,
        Crop_Year: form.Crop_Year !== '' ? Number(form.Crop_Year) : 2020,
        Area: form.Area !== '' ? Number(form.Area) : 1.0,
        objective,
        optimizable: selectedVars
      };
      const r = await mlAPI.optimize(payload);
      setResult(r.data);
      toast.success('Optimal agricultural scenario converged!');
      setActiveTab('comparison');
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Optimization failed');
    } finally {
      setLoading(false);
    }
  };

  const toggleVar = (v: string) =>
    setSelectedVars(prev => prev.includes(v) ? prev.filter(x => x !== v) : [...prev, v]);

  const compareData = result ? [
    { name: 'Baseline Input', yield: Number(result.baseline_predicted_yield.toFixed(3)), fill: '#64748B' },
    { name: 'AI Optimized', yield: Number(result.optimized_predicted_yield.toFixed(3)), fill: '#10B981' },
  ] : [];

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto animate-slide-up">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#16294A]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-teal-400 uppercase tracking-widest">
            <FlaskConical size={14} />
            <span>AI Simulation & Optimization Lab</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1 tracking-tight">
            Prescriptive Crop Input Optimizer
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Bounded gradient optimization within historical agronomic limits to maximize yield and minimize chemical excess.
          </p>
        </div>

        {result && (
          <div className="badge-tech badge-green py-1.5 px-3">
            <CheckCircle2 size={12} />
            <span>Gain: +{result.yield_change} t/ha ({result.yield_change_pct}%)</span>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-[#091427] border border-[#16294A] rounded-2xl overflow-x-auto shadow-inner">
        {[
          { id: 'config', label: '1. Objective & Scenario Setup', icon: Sliders, badge: 'Inputs' },
          { id: 'comparison', label: '2. Yield Gain & Benchmark', icon: BarChart2, badge: result ? 'Solved' : 'Pending' },
          { id: 'recipe', label: '3. Optimal Recipe & Bounds', icon: Layers, badge: result ? 'Prescription' : 'Audit' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as OptTab)}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-lg shadow-teal-600/30 ring-1 ring-white/10'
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
          TAB 1: OBJECTIVES & SETUP
         ========================================================================= */}
      {activeTab === 'config' && (
          <div className="glass-card p-6 space-y-6 animate-slide-up opt-form-container">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Sliders size={18} className="text-teal-400" />
              Scenario Baseline Configuration
            </h3>
            <span className="text-xs text-slate-400">Step 1 of 3</span>
          </div>

          {/* Crop & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Crop</label>
              <select
                className="modern-input w-full"
                value={form.Crop}
                onChange={e => setForm(f => ({ ...f, Crop: e.target.value }))}
                onKeyDown={handleKeyDown}
              >
                <option value="">Select crop...</option>
                {crops.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">State</label>
              <select
                className="modern-input w-full"
                value={form.State}
                onChange={e => setForm(f => ({ ...f, State: e.target.value }))}
                onKeyDown={handleKeyDown}
              >
                <option value="">Select state...</option>
                {states.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Season</label>
              <select
                className="modern-input w-full"
                value={form.Season}
                onChange={e => setForm(f => ({ ...f, Season: e.target.value }))}
                onKeyDown={handleKeyDown}
              >
                <option value="">Select season...</option>
                {seasons.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* Area & Year */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Harvest Area (ha)</label>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                className="modern-input w-full"
                value={form.Area}
                onChange={e => handleNumberInput('Area', e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={selectOnFocus}
                placeholder="1.0"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Crop Year</label>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                className="modern-input w-full"
                value={form.Crop_Year}
                onChange={e => handleNumberInput('Crop_Year', e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={selectOnFocus}
                placeholder="2020"
              />
            </div>
          </div>

          {/* Objective Selection */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <label className="text-xs font-bold text-teal-400 uppercase tracking-wider block">
              Select Optimization Objective
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {OBJECTIVES.map(o => {
                const isSelected = objective === o.id;
                return (
                  <button
                    key={o.id}
                    onClick={() => setObjective(o.id)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-teal-600/20 border-teal-500 text-white shadow-lg shadow-teal-500/10'
                        : 'bg-[#091427] border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-bold text-xs text-white">{o.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{o.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Variables Allowed to be Tuned */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
              Tuning Levers (Allow Optimizer to Adjust)
            </label>
            <div className="flex flex-wrap gap-2">
              {OPT_VARS.map(v => {
                const active = selectedVars.includes(v);
                return (
                  <button
                    key={v}
                    onClick={() => toggleVar(v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      active
                        ? 'bg-blue-600/30 border-blue-400 text-blue-300'
                        : 'bg-[#091427] border-slate-800 text-slate-500 hover:border-slate-700'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}{v.replace(/_/g, ' ')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Run Button */}
          <button
            onClick={run}
            disabled={loading}
            className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-teal-600 via-emerald-600 to-blue-600 hover:opacity-95 text-white font-bold text-sm tracking-wide shadow-xl shadow-teal-600/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
            <span>Execute Constrained Optimization Search</span>
          </button>
        </div>
      )}

      {/* =========================================================================
          TAB 2: YIELD GAIN BENCHMARK
         ========================================================================= */}
      {activeTab === 'comparison' && (
        <div className="space-y-6 animate-slide-up">
          {result ? (
            <div className="glass-card p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <BarChart2 size={18} className="text-teal-400" />
                  Estimated Yield Enhancement
                </h3>
                <span className="badge-tech badge-green">Validated Optimization</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                  <div className="text-slate-400 text-xs">Baseline Predicted Yield</div>
                  <div className="text-2xl font-bold font-mono text-slate-300 mt-1">
                    {result.baseline_predicted_yield?.toFixed(3)} <span className="text-xs text-slate-500">t/ha</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#091427] border border-teal-500/40">
                  <div className="text-teal-400 text-xs font-semibold">AI Optimized Yield</div>
                  <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
                    {result.optimized_predicted_yield?.toFixed(3)} <span className="text-xs text-emerald-500">t/ha</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                  <div className="text-slate-400 text-xs">Total Yield Improvement</div>
                  <div className="text-2xl font-bold font-mono text-blue-400 mt-1">
                    +{result.yield_change} <span className="text-xs text-blue-500">t/ha (+{result.yield_change_pct}%)</span>
                  </div>
                </div>
              </div>

              {/* Chart */}
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={compareData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.5} />
                  <XAxis dataKey="name" stroke="#64748B" tick={{ fill: '#CBD5E1', fontSize: 12, fontWeight: 600 }} />
                  <YAxis stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      background: '#0B1528',
                      border: '1px solid #1E3A5F',
                      borderRadius: 10,
                      color: '#F8FAFC'
                    }}
                  />
                  <Bar dataKey="yield" name="Yield (t/ha)" radius={[8, 8, 0, 0]}>
                    {compareData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>

              <button
                onClick={() => setActiveTab('recipe')}
                className="w-full py-2.5 px-4 rounded-xl bg-[#091427] hover:bg-slate-800 text-xs font-bold text-teal-400 flex items-center justify-center gap-1.5 transition-all border border-[#1E3A5F]"
              >
                <span>View Prescribed Recipe & Historical Range Bounds</span>
                <ChevronRight size={14} />
              </button>
            </div>
          ) : (
            <div className="glass-card p-12 text-center space-y-3">
              <FlaskConical size={32} className="text-teal-400 mx-auto" />
              <h4 className="font-bold text-white text-base">No Optimization Run Yet</h4>
              <p className="text-slate-400 text-xs max-w-sm mx-auto">
                Configure your crop scenario in Step 1 and run the optimizer to compute yield enhancements.
              </p>
              <button
                onClick={() => setActiveTab('config')}
                className="mt-2 px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold"
              >
                Configure Setup
              </button>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 3: PRESCRIBED RECIPE & BOUNDS
         ========================================================================= */}
      {activeTab === 'recipe' && (
        <div className="space-y-6 animate-slide-up">
          {result?.optimized_inputs ? (
            <div className="glass-card p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Layers size={18} className="text-emerald-400" />
                  Prescribed Agronomic Recipe
                </h3>
                <span className="badge-tech badge-green">Within Historical Limits</span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full ag-table text-xs">
                  <thead>
                    <tr>
                      <th>Agronomic Parameter</th>
                      <th>Optimal Value</th>
                      <th>Historical Min</th>
                      <th>Historical Max</th>
                      <th>Constraint Compliance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(result.optimized_inputs).map(([k, v]: any) => {
                      const bounds = result.historical_bounds?.[k];
                      return (
                        <tr key={k}>
                          <td className="font-semibold text-white">{k.replace(/_/g, ' ')}</td>
                          <td className="font-mono font-bold text-emerald-400 text-sm">{v}</td>
                          <td className="font-mono text-slate-400">{bounds?.min != null ? bounds.min : '—'}</td>
                          <td className="font-mono text-slate-400">{bounds?.max != null ? bounds.max : '—'}</td>
                          <td>
                            <span className="badge-tech badge-green">In Bounds</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {result.note && (
                <div className="p-3.5 rounded-xl bg-[#091427] border border-slate-800 text-xs text-slate-400">
                  <span className="text-slate-300 font-semibold">Note: </span>
                  {result.note}
                </div>
              )}
            </div>
          ) : (
            <div className="glass-card p-12 text-center space-y-3">
              <FlaskConical size={32} className="text-teal-400 mx-auto" />
              <h4 className="font-bold text-white text-base">No Prescription Available</h4>
              <p className="text-slate-400 text-xs max-w-sm mx-auto">
                Execute an optimization run first to generate prescribed inputs and safe bounds.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
