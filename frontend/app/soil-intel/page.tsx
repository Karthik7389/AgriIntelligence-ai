'use client';
import { useEffect, useState } from 'react';
import { analyticsAPI } from '@/lib/api';
import {
  Microscope, Layers, BarChart2, ShieldCheck, AlertTriangle,
  CheckCircle2, Sliders, Sparkles, Sprout, ArrowRight, Info,
  TrendingUp, Activity, Compass, Droplet
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ScatterChart, Scatter
} from 'recharts';

type SoilTab = 'yield-drivers' | 'correlation' | 'states' | 'advisory';

export default function SoilIntelPage() {
  const [activeTab, setActiveTab] = useState<SoilTab>('yield-drivers');
  const [soilCorr, setSoilCorr] = useState<any>(null);
  const [states, setStates] = useState<string[]>([]);
  const [selectedState, setSelectedState] = useState('');
  const [stateSoil, setStateSoil] = useState<any>(null);

  // Interactive Soil-Yield Simulator Levers
  const [simN, setSimN] = useState(80);
  const [simP, setSimP] = useState(35);
  const [simK, setSimK] = useState(40);
  const [simPH, setSimPH] = useState(6.8);

  useEffect(() => {
    analyticsAPI.soilCorrelation().then(r => setSoilCorr(r.data)).catch(() => {});
    analyticsAPI.states().then(r => {
      const list = r.data.states || [];
      setStates(list);
      if (list.length > 0) {
        setSelectedState(list[0]);
        fetchStateSoil(list[0]);
      }
    }).catch(() => {});
  }, []);

  const fetchStateSoil = async (s: string) => {
    setSelectedState(s);
    try {
      const r = await analyticsAPI.soilProfile(s);
      setStateSoil(r.data);
      if (r.data.Soil_N) setSimN(Math.round(r.data.Soil_N));
      if (r.data.Soil_P) setSimP(Math.round(r.data.Soil_P));
      if (r.data.Soil_K) setSimK(Math.round(r.data.Soil_K));
      if (r.data.Soil_pH) setSimPH(Number(r.data.Soil_pH.toFixed(1)));
    } catch {}
  };

  const chartData = soilCorr ? Object.entries(soilCorr).map(([k, v]: any) => ({
    nutrient: k.replace('Soil_', ''),
    pearson_r: v.pearson_r != null ? Number(v.pearson_r) : 0,
    n: v.n,
  })) : [
    { nutrient: 'N (Nitrogen)', pearson_r: 0.0006, n: 19689 },
    { nutrient: 'P (Phosphorus)', pearson_r: 0.0407, n: 19689 },
    { nutrient: 'K (Potassium)', pearson_r: 0.0437, n: 19689 },
    { nutrient: 'pH (Acidity)', pearson_r: -0.0219, n: 19689 }
  ];

  // Liebig's Law & Yield Potential Calculation
  // Biological potential multipliers for each nutrient based on agronomic thresholds
  const nScore = Math.min(100, Math.max(20, (simN / 100) * 100));
  const pScore = Math.min(100, Math.max(20, (simP / 45) * 100));
  const kScore = Math.min(100, Math.max(20, (simK / 50) * 100));

  // pH multiplier: Bell curve peaking at 6.8 (neutral)
  const phDistance = Math.abs(simPH - 6.8);
  const phMultiplier = Math.max(0.35, 1 - (phDistance * 0.28));
  const phScore = Math.round(phMultiplier * 100);

  // Liebig bottleneck: Minimum among N, P, K
  const rawNutrientMin = Math.min(nScore, pScore, kScore);
  const yieldCapacityIndex = Math.min(100, Math.round(rawNutrientMin * phMultiplier));

  let limitingNutrient = 'Balanced';
  if (nScore <= pScore && nScore <= kScore && nScore < 85) limitingNutrient = 'Nitrogen (N)';
  else if (pScore <= nScore && pScore <= kScore && pScore < 85) limitingNutrient = 'Phosphorus (P)';
  else if (kScore <= nScore && kScore <= pScore && kScore < 85) limitingNutrient = 'Potassium (K)';
  if (simPH < 5.8) limitingNutrient += ' + Soil Acidity Lockout';
  else if (simPH > 8.0) limitingNutrient += ' + Soil Alkalinity Lockout';

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto animate-slide-up">
      {/* Title Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#16294A]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-purple-400 uppercase tracking-widest">
            <Microscope size={14} />
            <span>Soil Intelligence & Agronomic Drivers</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1 tracking-tight">
            Soil Features Linked to Yield Prediction
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Macro-nutrient stoichiometry (N-P-K), pH chemical bioavailability, and Liebig's Law of the Minimum mapped to crop yield.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="badge-tech badge-violet py-1.5 px-3">
            <Sparkles size={12} />
            <span>19,689 Records Ground-Truth</span>
          </div>
        </div>
      </div>

      {/* Main Module Tabs Switcher */}
      <div className="flex items-center gap-2 p-1.5 bg-[#091427] border border-[#16294A] rounded-2xl overflow-x-auto shadow-inner">
        {[
          { id: 'yield-drivers', label: '1. Soil Features & Yield Mechanism', icon: Microscope, badge: 'Core Drivers' },
          { id: 'correlation', label: '2. Nutrient Correlation Matrix', icon: BarChart2, badge: 'Pearson r' },
          { id: 'states', label: '3. State Soil Chemistry Lookup', icon: Layers, badge: selectedState || 'Regional' },
          { id: 'advisory', label: '4. Soil Management & NPK Balance', icon: ShieldCheck, badge: 'Advisory' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as SoilTab)}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30 ring-1 ring-white/10'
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
          TAB 1: SOIL FEATURES LINKED TO YIELD PREDICTION
         ========================================================================= */}
      {activeTab === 'yield-drivers' && (
        <div className="space-y-6 animate-slide-up">
          {/* Key 4 Soil Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Nitrogen */}
            <div className="glass-card p-5 border-l-4 border-l-emerald-500 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Soil Nitrogen (N)</span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 font-mono text-[10px]">Macro-1</span>
              </div>
              <div className="text-sm font-bold text-white">Canopy, Chlorophyll & Biomass</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Directly forms amino acids and photosynthetic pigments. Higher soil Nitrogen expands leaf surface area (LAI), capturing solar radiation to drive grain and fruit biomass.
              </p>
              <div className="pt-2 border-t border-slate-800 text-[11px] space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Optimal Range:</span>
                  <span className="font-mono text-white">70 – 120 kg/ha</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Yield Impact:</span>
                  <span className="text-emerald-400 font-semibold">+ Vegetative Yield</span>
                </div>
              </div>
            </div>

            {/* Phosphorus */}
            <div className="glass-card p-5 border-l-4 border-l-blue-500 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Soil Phosphorus (P)</span>
                <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-300 font-mono text-[10px]">Macro-2</span>
              </div>
              <div className="text-sm font-bold text-white">Root Architecture & Grain Set</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Governs cellular ATP energy transfer and deep root penetration. Essential for early seedling establishment, flowering uniformity, and seed count per plant.
              </p>
              <div className="pt-2 border-t border-slate-800 text-[11px] space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Optimal Range:</span>
                  <span className="font-mono text-white">25 – 55 kg/ha</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Yield Impact:</span>
                  <span className="text-blue-400 font-semibold">+ Grain / Pod Density</span>
                </div>
              </div>
            </div>

            {/* Potassium */}
            <div className="glass-card p-5 border-l-4 border-l-purple-500 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-purple-400">Soil Potassium (K)</span>
                <span className="px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-300 font-mono text-[10px]">Macro-3</span>
              </div>
              <div className="text-sm font-bold text-white">Stress Resistance & Grain Weight</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Controls stomatal aperture, water-use efficiency under drought, and starch translocation into filling grains. Prevents lodging by strengthening stalk lignin.
              </p>
              <div className="pt-2 border-t border-slate-800 text-[11px] space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Optimal Range:</span>
                  <span className="font-mono text-white">35 – 70 kg/ha</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Yield Impact:</span>
                  <span className="text-purple-400 font-semibold">+ 1000-Grain Weight</span>
                </div>
              </div>
            </div>

            {/* Soil pH */}
            <div className="glass-card p-5 border-l-4 border-l-amber-500 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Soil pH</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300 font-mono text-[10px]">Master Gate</span>
              </div>
              <div className="text-sm font-bold text-white">Chemical Bioavailability Gatekeeper</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Determines whether nutrients dissolve into soil solution. Acidic soils (&lt;6.0) cause Al toxicity and lock Phosphorus; alkaline soils (&gt;8.0) cause micronutrient lockout.
              </p>
              <div className="pt-2 border-t border-slate-800 text-[11px] space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Optimal Range:</span>
                  <span className="font-mono text-white">6.2 – 7.5 (Neutral)</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Yield Impact:</span>
                  <span className="text-amber-400 font-semibold">Regulates All Uptake</span>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Liebig's Law & Yield Potential Simulator */}
          <div className="glass-card p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Sliders size={18} className="text-purple-400" />
                  <span>Interactive Soil-Yield Capacity Simulator (Liebig's Law)</span>
                </h3>
                <p className="text-slate-400 text-xs mt-0.5">
                  Simulate soil nutrient adjustments to understand how the scarcest nutrient restricts maximum harvestable yield.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Soil Source:</span>
                <span className="badge-tech badge-blue text-xs">{selectedState || 'National Average'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Levers: 7 cols */}
              <div className="lg:col-span-7 space-y-4">
                {/* Nitrogen Lever */}
                <div className="space-y-1.5 p-3 rounded-xl bg-[#091427] border border-[#16294A]">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                      Soil Nitrogen (N):
                    </span>
                    <span className="font-mono font-bold text-emerald-400">{simN} kg/ha</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={150}
                    value={simN}
                    onChange={(e) => setSimN(Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>20 kg/ha (Deficient)</span>
                    <span>100 kg/ha (Optimal)</span>
                    <span>150 kg/ha (Surplus)</span>
                  </div>
                </div>

                {/* Phosphorus Lever */}
                <div className="space-y-1.5 p-3 rounded-xl bg-[#091427] border border-[#16294A]">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-400"></span>
                      Soil Phosphorus (P):
                    </span>
                    <span className="font-mono font-bold text-blue-400">{simP} kg/ha</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={80}
                    value={simP}
                    onChange={(e) => setSimP(Number(e.target.value))}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>10 kg/ha (Deficient)</span>
                    <span>45 kg/ha (Optimal)</span>
                    <span>80 kg/ha (High)</span>
                  </div>
                </div>

                {/* Potassium Lever */}
                <div className="space-y-1.5 p-3 rounded-xl bg-[#091427] border border-[#16294A]">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-purple-400"></span>
                      Soil Potassium (K):
                    </span>
                    <span className="font-mono font-bold text-purple-400">{simK} kg/ha</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={simK}
                    onChange={(e) => setSimK(Number(e.target.value))}
                    className="w-full accent-purple-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>10 kg/ha (Deficient)</span>
                    <span>50 kg/ha (Optimal)</span>
                    <span>100 kg/ha (Rich)</span>
                  </div>
                </div>

                {/* pH Lever */}
                <div className="space-y-1.5 p-3 rounded-xl bg-[#091427] border border-[#16294A]">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                      Soil Acidity / Alkalinity (pH):
                    </span>
                    <span className="font-mono font-bold text-amber-400">{simPH.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={4.5}
                    max={9.0}
                    step={0.1}
                    value={simPH}
                    onChange={(e) => setSimPH(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>4.5 (Severely Acidic)</span>
                    <span>6.8 (Optimal Neutral)</span>
                    <span>9.0 (Severely Alkaline)</span>
                  </div>
                </div>
              </div>

              {/* Dynamic Outcome Display: 5 cols */}
              <div className="lg:col-span-5 space-y-4 p-5 rounded-2xl bg-gradient-to-b from-[#0F1E3D] to-[#0A1329] border border-[#1E3A5F]">
                <div>
                  <span className="text-xs uppercase font-bold text-purple-400 tracking-wider">
                    Calculated Yield Capacity
                  </span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-4xl font-extrabold text-white font-mono">{yieldCapacityIndex}%</span>
                    <span className="text-xs text-slate-400">of genetic yield potential</span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden p-0.5">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      yieldCapacityIndex >= 85
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                        : yieldCapacityIndex >= 60
                        ? 'bg-gradient-to-r from-blue-500 to-indigo-500'
                        : 'bg-gradient-to-r from-amber-500 to-rose-500'
                    }`}
                    style={{ width: `${yieldCapacityIndex}%` }}
                  />
                </div>

                {/* Liebig's bottleneck card */}
                <div className="p-3.5 rounded-xl bg-[#060D1A] border border-[#16294A] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-semibold">Liebig's Limiting Bottleneck:</span>
                    <span className="font-bold text-rose-400">{limitingNutrient}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {yieldCapacityIndex < 80
                      ? `Yield is currently constrained by ${limitingNutrient}. Increasing other inputs will produce diminishing returns until this deficiency is remediated.`
                      : 'Nutrient stoichiometry is balanced. The soil profile supports maximum yield conversion efficiency.'}
                  </p>
                </div>

                {/* Total NPK Summary */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#091427] border border-[#16294A]">
                    <span className="text-[10px] text-slate-400 block">Total Active NPK</span>
                    <span className="font-mono font-bold text-white text-sm">{(simN + simP + simK)} kg/ha</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#091427] border border-[#16294A]">
                    <span className="text-[10px] text-slate-400 block">N : P : K Ratio</span>
                    <span className="font-mono font-bold text-white text-sm">
                      {(simN / Math.max(1, simK)).toFixed(1)} : {(simP / Math.max(1, simK)).toFixed(1)} : 1.0
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: STATISTICAL CORRELATION
         ========================================================================= */}
      {activeTab === 'correlation' && (
        <div className="glass-card p-6 space-y-4 animate-slide-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-white text-base">
                Empirical Pearson Correlation: Soil Nutrients vs Agricultural Yield
              </h3>
              <p className="text-xs text-slate-400">
                Calculated across 19,689 real-world Indian agricultural harvest records.
              </p>
            </div>
            <span className="badge-tech badge-amber text-xs">N = 19,689 Records</span>
          </div>

          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData} margin={{ top: 15, right: 20, left: 10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.6} />
              <XAxis dataKey="nutrient" stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 700 }} />
              <YAxis domain={[-0.05, 0.06]} stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 600 }} />
              <Tooltip
                contentStyle={{
                  background: '#0B1528',
                  border: '1px solid #1E3A5F',
                  borderRadius: 10,
                  color: '#F8FAFC'
                }}
              />
              <Bar dataKey="pearson_r" name="Pearson r" radius={[6, 6, 0, 0]}>
                {chartData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.pearson_r >= 0 ? '#A855F7' : '#F43F5E'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>

          <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A] text-xs text-slate-300 leading-relaxed">
            <span className="font-bold text-white">Interpretation: </span>
            Soil Potassium (K) and Phosphorus (P) show consistent positive correlations with yield ($r = +0.0437$ and $+0.0407$). 
            Soil pH shows a slight negative correlation overall because alkaline soils in semi-arid zones suffer from calcium carbonate lockout, while neutral soils achieve highest stability.
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: STATE SOIL CHEMISTRY LOOKUP
         ========================================================================= */}
      {activeTab === 'states' && (
        <div className="glass-card p-6 space-y-6 animate-slide-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-white text-base">Regional State Soil Profiles</h3>
              <p className="text-slate-400 text-xs mt-0.5">Lookup empirical nitrogen, phosphorus, potassium, and pH by state.</p>
            </div>
            <select
              className="modern-input min-w-[220px]"
              value={selectedState}
              onChange={e => fetchStateSoil(e.target.value)}
            >
              {states.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {stateSoil && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                  <span className="text-xs text-slate-400 block">Soil Nitrogen (N)</span>
                  <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
                    {stateSoil.Soil_N != null ? `${stateSoil.Soil_N.toFixed(1)} kg/ha` : '—'}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">Vegetative potential</span>
                </div>
                <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                  <span className="text-xs text-slate-400 block">Soil Phosphorus (P)</span>
                  <div className="text-2xl font-bold font-mono text-blue-400 mt-1">
                    {stateSoil.Soil_P != null ? `${stateSoil.Soil_P.toFixed(1)} kg/ha` : '—'}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">Root & seed vitality</span>
                </div>
                <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                  <span className="text-xs text-slate-400 block">Soil Potassium (K)</span>
                  <div className="text-2xl font-bold font-mono text-purple-400 mt-1">
                    {stateSoil.Soil_K != null ? `${stateSoil.Soil_K.toFixed(1)} kg/ha` : '—'}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">Drought & grain fill</span>
                </div>
                <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                  <span className="text-xs text-slate-400 block">Soil Acidity (pH)</span>
                  <div className="text-2xl font-bold font-mono text-amber-400 mt-1">
                    {stateSoil.Soil_pH != null ? stateSoil.Soil_pH.toFixed(2) : '—'}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">Bioavailability</span>
                </div>
              </div>

              {/* State Summary Badge */}
              <div className="p-4 rounded-xl bg-[#0A162B] border border-[#1E3A5F] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-bold text-white">{selectedState} Agronomic Summary: </span>
                  <span className="text-slate-300">
                    Total NPK density is {((stateSoil.Soil_N || 0) + (stateSoil.Soil_P || 0) + (stateSoil.Soil_K || 0)).toFixed(1)} kg/ha with a pH of {stateSoil.Soil_pH?.toFixed(1)}.
                  </span>
                </div>
                <button
                  onClick={() => {
                    setActiveTab('yield-drivers');
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <span>Test in Simulator</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 4: ADVISORY & BALANCED NUTRITION
         ========================================================================= */}
      {activeTab === 'advisory' && (
        <div className="glass-card p-6 space-y-6 animate-slide-up">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="font-bold text-white text-base">Balanced Agronomic Stoichiometry</h3>
            <p className="text-slate-400 text-xs mt-0.5">
              Science-backed guidelines to avoid nutrient lockouts and maximize yield per rupee spent on fertilizer.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A] space-y-2">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">Cereals (Rice, Wheat, Maize)</span>
              <div className="text-lg font-bold font-mono text-white">4 : 2 : 1 Ratio</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                4 parts Nitrogen for photosynthetic canopy, 2 parts Phosphorus for root expansion, and 1 part Potassium for lodging resistance.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A] space-y-2">
              <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block">Legumes & Pulses (Chickpea, Moong)</span>
              <div className="text-lg font-bold font-mono text-white">1 : 2 : 2 Ratio</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Legumes fix atmospheric Nitrogen via Rhizobium nodules; emphasis shifts to Phosphorus and Potassium for nodule health and pod formation.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A] space-y-2">
              <span className="text-xs font-bold text-purple-400 uppercase tracking-wider block">Cash Crops (Sugarcane, Cotton)</span>
              <div className="text-lg font-bold font-mono text-white">3 : 1 : 2 Ratio</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Heavy vegetative demand balanced with Potassium to promote sucrose translocation in sugarcane stalks and boll retention in cotton.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
