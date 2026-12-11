'use client';
import { useEffect, useState } from 'react';
import { analyticsAPI, mlAPI } from '@/lib/api';
import {
  Sprout, Award, Info, Layers, BarChart2, CheckCircle2,
  TrendingUp, ShieldCheck, ArrowUpRight, ArrowDownRight
} from 'lucide-react';

type SuitTab = 'rankings' | 'methodology' | 'highlights';

export default function SuitabilityPage() {
  const [activeTab, setActiveTab] = useState<SuitTab>('rankings');
  const [states, setStates] = useState<string[]>([]);
  const [selectedState, setSelectedState] = useState('');
  const [rankings, setRankings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    analyticsAPI.states().then(r => {
      const list = r.data.states || [];
      setStates(list);
      if (list.length > 0) fetchRankings(list[0]);
    });
  }, []);

  const fetchRankings = async (s: string) => {
    setSelectedState(s);
    setLoading(true);
    try {
      const r = await mlAPI.recommend({ State: s });
      setRankings(r.data.ranked_crops || []);
    } catch {} finally {
      setLoading(false);
    }
  };

  const championCrop = rankings[0];

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto animate-slide-up">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#16294A]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase tracking-widest">
            <Sprout size={14} />
            <span>Agronomic Suitability Engine</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1 tracking-tight">
            Crop Suitability & Opportunity Matrix
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Composite opportunity score evaluated for <strong className="text-emerald-400">{selectedState || '...'}</strong> across yield, stability, and historical density.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs text-slate-400 font-medium hidden sm:inline">Select State:</label>
          <select
            className="modern-input text-xs sm:text-sm text-emerald-400 font-semibold cursor-pointer min-w-[200px]"
            value={selectedState}
            onChange={e => fetchRankings(e.target.value)}
          >
            {states.map(s => <option key={s} value={s} className="text-white bg-[#0A1324]">{s}</option>)}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-[#091427] border border-[#16294A] rounded-2xl overflow-x-auto shadow-inner">
        {[
          { id: 'rankings', label: '1. Opportunity Leaderboard', icon: Award, badge: `${rankings.length} Ranked` },
          { id: 'highlights', label: '2. Champion Crop Deep Dive', icon: Layers, badge: championCrop ? championCrop.crop : 'Analysis' },
          { id: 'methodology', label: '3. Multi-Factor Formula', icon: ShieldCheck, badge: 'Weights' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as SuitTab)}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/30 ring-1 ring-white/10'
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
          TAB 1: RANKINGS TABLE
         ========================================================================= */}
      {activeTab === 'rankings' && (
        <div className="glass-card p-6 space-y-4 animate-slide-up">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-bold text-white text-base">
              Ranked Crop Opportunities in {selectedState}
            </h3>
            <span className="badge-tech badge-green">Composite Ranked</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full ag-table text-xs">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Crop Candidate</th>
                  <th>Composite Score</th>
                  <th>Historical Mean Yield</th>
                  <th>Growth Trend Slope</th>
                  <th>Variability (CV)</th>
                  <th>Suitability Tier</th>
                </tr>
              </thead>
              <tbody>
                {rankings.map((r: any, i: number) => {
                  const isPositive = r.trend_slope > 0;
                  return (
                    <tr key={r.crop} className={i === 0 ? 'bg-emerald-600/10' : ''}>
                      <td className="font-bold text-emerald-400 font-mono">#{i + 1}</td>
                      <td className="font-bold text-white text-sm">{r.crop}</td>
                      <td>
                        <span className="badge-tech badge-green font-mono font-bold">
                          {r.composite_score}
                        </span>
                      </td>
                      <td className="font-mono text-slate-200">{r.historical_avg_yield} t/ha</td>
                      <td>
                        <span className={`font-mono font-semibold flex items-center gap-1 ${
                          isPositive ? 'text-emerald-400' : 'text-rose-400'
                        }`}>
                          {isPositive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                          {r.trend_slope}
                        </span>
                      </td>
                      <td className="font-mono text-slate-400">{r.cv_yield}%</td>
                      <td>
                        <span className={`badge-tech ${
                          r.composite_score >= 70 ? 'badge-green' : r.composite_score >= 50 ? 'badge-blue' : 'badge-amber'
                        }`}>
                          {r.composite_score >= 70 ? 'Optimal' : r.composite_score >= 50 ? 'Viable' : 'Marginal'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: HIGHLIGHTS
         ========================================================================= */}
      {activeTab === 'highlights' && (
        <div className="space-y-6 animate-slide-up">
          {championCrop ? (
            <div className="glass-card p-6 space-y-6 border border-emerald-500/30">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Award size={20} className="text-emerald-400" />
                  <h3 className="font-bold text-white text-lg">Top Recommended Crop: {championCrop.crop}</h3>
                </div>
                <span className="badge-tech badge-green">Score: {championCrop.composite_score}/100</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                  <div className="text-slate-400 text-xs">Historical Regional Yield</div>
                  <div className="text-2xl font-bold font-mono text-white mt-1">
                    {championCrop.historical_avg_yield} <span className="text-xs text-emerald-400">t/ha</span>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                  <div className="text-slate-400 text-xs">Yield Stability (Risk)</div>
                  <div className="text-2xl font-bold font-mono text-amber-400 mt-1">
                    {championCrop.cv_yield}%
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                  <div className="text-slate-400 text-xs">Decadal Growth Slope</div>
                  <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
                    +{championCrop.trend_slope}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#091427] border border-slate-800 text-xs text-slate-300">
                <strong>Agronomic Advisory: </strong>
                {championCrop.crop} delivers the strongest balance of productivity and climatic resilience in {selectedState}.
                Its low volatility demonstrates stability across erratic monsoon cycles.
              </div>
            </div>
          ) : (
            <div className="glass-card p-12 text-center text-slate-400 text-sm">
              No recommendations available for the selected state.
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 3: METHODOLOGY
         ========================================================================= */}
      {activeTab === 'methodology' && (
        <div className="glass-card p-6 space-y-6 animate-slide-up">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="font-bold text-white text-base">Multi-Factor Suitability Scoring Weightage</h3>
            <p className="text-slate-400 text-xs mt-0.5">
              How the composite index (0 - 100) is derived from empirical history.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <div className="text-emerald-400 font-mono font-bold text-lg">35% Weight</div>
              <div className="text-white font-bold text-sm mt-1">Historical Yield Density</div>
              <p className="text-[11px] text-slate-400 mt-1">Normalized output tons per hectare in the region.</p>
            </div>
            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <div className="text-blue-400 font-mono font-bold text-lg">25% Weight</div>
              <div className="text-white font-bold text-sm mt-1">Data Support Density</div>
              <p className="text-[11px] text-slate-400 mt-1">Number of observed district seasons to penalize sparse data.</p>
            </div>
            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <div className="text-teal-400 font-mono font-bold text-lg">20% Weight</div>
              <div className="text-white font-bold text-sm mt-1">Yield Stability (Inverse CV)</div>
              <p className="text-[11px] text-slate-400 mt-1">Penalizes extreme boom-and-bust harvest swings.</p>
            </div>
            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <div className="text-amber-400 font-mono font-bold text-lg">20% Weight</div>
              <div className="text-white font-bold text-sm mt-1">Multi-Year Trend Slope</div>
              <p className="text-[11px] text-slate-400 mt-1">Rewards crops showing positive technological or yield adoption.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
