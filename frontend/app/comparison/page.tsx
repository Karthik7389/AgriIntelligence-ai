'use client';
import { useEffect, useState } from 'react';
import { analyticsAPI } from '@/lib/api';
import {
  GitCompare, Layers, TrendingUp, MapPin, Award, CheckCircle2,
  ArrowRight, ShieldAlert, Sparkles
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell
} from 'recharts';

type CompareTab = 'cards' | 'metrics' | 'regions';

export default function ComparisonPage() {
  const [activeTab, setActiveTab] = useState<CompareTab>('cards');
  const [crops, setCrops] = useState<string[]>([]);
  const [c1, setC1] = useState('');
  const [c2, setC2] = useState('');
  const [p1, setP1] = useState<any>(null);
  const [p2, setP2] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    analyticsAPI.crops().then(r => {
      const list = r.data.crops || [];
      setCrops(list);
      if (list.length >= 2) {
        setC1(list[0]);
        setC2(list[1]);
        compare(list[0], list[1]);
      }
    });
  }, []);

  const compare = async (cropA: string, cropB: string) => {
    if (!cropA || !cropB) return;
    setLoading(true);
    try {
      const [r1, r2] = await Promise.all([
        analyticsAPI.cropProfile(cropA),
        analyticsAPI.cropProfile(cropB)
      ]);
      setP1(r1.data);
      setP2(r2.data);
    } catch {} finally {
      setLoading(false);
    }
  };

  const chartData = (p1 && p2) ? [
    { metric: 'Avg Yield (t/ha)', [p1.crop]: p1.avg_yield, [p2.crop]: p2.avg_yield },
    { metric: 'CV Risk %', [p1.crop]: p1.cv_yield, [p2.crop]: p2.cv_yield },
  ] : [];

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto animate-slide-up">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#16294A]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-widest">
            <GitCompare size={14} />
            <span>Comparative Intelligence</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1 tracking-tight">
            Multi-Crop Head-to-Head Comparison
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Evaluate yield efficiency, climate volatility resistance, and regional dominance between any two crops.
          </p>
        </div>
      </div>

      {/* Selectors Card */}
      <div className="glass-card p-4 flex flex-col sm:flex-row items-center gap-3">
        <div className="flex-1 w-full">
          <label className="text-[11px] text-emerald-400 font-bold mb-1 block">Crop Alpha</label>
          <select
            className="modern-input w-full text-emerald-400 font-semibold cursor-pointer"
            value={c1}
            onChange={e => { setC1(e.target.value); compare(e.target.value, c2); }}
          >
            {crops.map(c => <option key={c} value={c} className="text-white bg-[#0A1324]">{c}</option>)}
          </select>
        </div>

        <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold text-xs flex-shrink-0 mt-3 sm:mt-0">
          VS
        </div>

        <div className="flex-1 w-full">
          <label className="text-[11px] text-blue-400 font-bold mb-1 block">Crop Beta</label>
          <select
            className="modern-input w-full text-blue-400 font-semibold cursor-pointer"
            value={c2}
            onChange={e => { setC2(e.target.value); compare(c1, e.target.value); }}
          >
            {crops.map(c => <option key={c} value={c} className="text-white bg-[#0A1324]">{c}</option>)}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-[#091427] border border-[#16294A] rounded-2xl overflow-x-auto shadow-inner">
        {[
          { id: 'cards', label: '1. Side-by-Side Profiles', icon: Layers, badge: 'Overview' },
          { id: 'metrics', label: '2. Direct Metric Benchmarks', icon: TrendingUp, badge: 'Deltas' },
          { id: 'regions', label: '3. Regional Top States', icon: MapPin, badge: 'States' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as CompareTab)}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-lg shadow-amber-600/30 ring-1 ring-white/10'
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

      {p1 && p2 && (
        <>
          {/* TAB 1: CARDS */}
          {activeTab === 'cards' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-slide-up">
              {/* Crop 1 Card */}
              <div className="glass-card p-6 space-y-5 border-emerald-500/30">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h2 className="text-2xl font-extrabold text-emerald-400">{p1.crop}</h2>
                  <span className="badge-tech badge-green">Candidate Alpha</span>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between items-center py-2 border-b border-slate-800/60">
                    <span className="text-xs text-slate-400">Average National Yield</span>
                    <span className="text-base font-bold font-mono text-white">{p1.avg_yield} t/ha</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-800/60">
                    <span className="text-xs text-slate-400">Variability Risk (CV)</span>
                    <span className="text-base font-bold font-mono text-amber-400">{p1.cv_yield}%</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-800/60">
                    <span className="text-xs text-slate-400">Total Observations</span>
                    <span className="text-base font-bold font-mono text-slate-300">{p1.record_count}</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-xs text-slate-400">Champion State</span>
                    <span className="text-sm font-bold text-emerald-300">{p1.top_states?.[0]?.state || '—'}</span>
                  </div>
                </div>
              </div>

              {/* Crop 2 Card */}
              <div className="glass-card p-6 space-y-5 border-blue-500/30">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h2 className="text-2xl font-extrabold text-blue-400">{p2.crop}</h2>
                  <span className="badge-tech badge-blue">Candidate Beta</span>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between items-center py-2 border-b border-slate-800/60">
                    <span className="text-xs text-slate-400">Average National Yield</span>
                    <span className="text-base font-bold font-mono text-white">{p2.avg_yield} t/ha</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-800/60">
                    <span className="text-xs text-slate-400">Variability Risk (CV)</span>
                    <span className="text-base font-bold font-mono text-amber-400">{p2.cv_yield}%</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-800/60">
                    <span className="text-xs text-slate-400">Total Observations</span>
                    <span className="text-base font-bold font-mono text-slate-300">{p2.record_count}</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-xs text-slate-400">Champion State</span>
                    <span className="text-sm font-bold text-blue-300">{p2.top_states?.[0]?.state || '—'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: METRICS */}
          {activeTab === 'metrics' && (
            <div className="glass-card p-6 space-y-6 animate-slide-up">
              <h3 className="font-bold text-white text-base">Direct Delta Comparison</h3>
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full ag-table text-xs">
                  <thead>
                    <tr>
                      <th>Evaluated Metric</th>
                      <th>{p1.crop}</th>
                      <th>{p2.crop}</th>
                      <th>Variance / Edge</th>
                      <th>Winner</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="font-semibold text-white">Average Yield (t/ha)</td>
                      <td className="font-mono font-bold text-emerald-400">{p1.avg_yield}</td>
                      <td className="font-mono font-bold text-blue-400">{p2.avg_yield}</td>
                      <td className="font-mono text-slate-300">
                        {Math.abs(p1.avg_yield - p2.avg_yield).toFixed(3)} t/ha delta
                      </td>
                      <td>
                        <span className={`badge-tech ${p1.avg_yield >= p2.avg_yield ? 'badge-green' : 'badge-blue'}`}>
                          {p1.avg_yield >= p2.avg_yield ? p1.crop : p2.crop}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="font-semibold text-white">Variability CV (Lower is safer)</td>
                      <td className="font-mono font-bold text-emerald-400">{p1.cv_yield}%</td>
                      <td className="font-mono font-bold text-blue-400">{p2.cv_yield}%</td>
                      <td className="font-mono text-slate-300">
                        {Math.abs(p1.cv_yield - p2.cv_yield).toFixed(1)}% difference
                      </td>
                      <td>
                        <span className={`badge-tech ${p1.cv_yield <= p2.cv_yield ? 'badge-green' : 'badge-blue'}`}>
                          {p1.cv_yield <= p2.cv_yield ? p1.crop : p2.crop} (More Stable)
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: REGIONS */}
          {activeTab === 'regions' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-slide-up">
              <div className="glass-card p-5 space-y-3">
                <h4 className="font-bold text-emerald-400 text-sm">Top States for {p1.crop}</h4>
                <div className="space-y-1.5">
                  {p1.top_states?.slice(0, 5).map((s: any, idx: number) => (
                    <div key={idx} className="flex justify-between items-center p-2 rounded-lg bg-[#091427] text-xs">
                      <span className="text-slate-300">{s.state}</span>
                      <span className="font-mono font-bold text-emerald-400">{s.avg_yield} t/ha</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-card p-5 space-y-3">
                <h4 className="font-bold text-blue-400 text-sm">Top States for {p2.crop}</h4>
                <div className="space-y-1.5">
                  {p2.top_states?.slice(0, 5).map((s: any, idx: number) => (
                    <div key={idx} className="flex justify-between items-center p-2 rounded-lg bg-[#091427] text-xs">
                      <span className="text-slate-300">{s.state}</span>
                      <span className="font-mono font-bold text-blue-400">{s.avg_yield} t/ha</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
