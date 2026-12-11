'use client';
import { useEffect, useState } from 'react';
import { analyticsAPI } from '@/lib/api';
import {
  TrendingUp, Table as TableIcon, Activity, Sparkles,
  ArrowUpRight, ArrowDownRight, Layers
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from 'recharts';

type TrendsTab = 'chart' | 'table' | 'momentum';

export default function TrendsPage() {
  const [activeTab, setActiveTab] = useState<TrendsTab>('chart');
  const [trends, setTrends] = useState<any[]>([]);
  const [crops, setCrops] = useState<string[]>([]);
  const [selectedCrop, setSelectedCrop] = useState<string>('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    analyticsAPI.crops().then(r => setCrops(r.data.crops || []));
    fetchTrend();
  }, []);

  const fetchTrend = async (c?: string) => {
    setLoading(true);
    try {
      const r = await analyticsAPI.trends({ crop: c || undefined });
      setTrends(r.data || []);
    } catch {} finally {
      setLoading(false);
    }
  };

  // Compute momentum metrics
  const bestYear = trends.reduce((max, cur) => cur.avg_yield > (max?.avg_yield || 0) ? cur : max, null);
  const worstYear = trends.reduce((min, cur) => (min === null || cur.avg_yield < min.avg_yield) ? cur : min, null);

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto animate-slide-up">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#16294A]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-400 uppercase tracking-widest">
            <TrendingUp size={14} />
            <span>Time-Series Analytics</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1 tracking-tight">
            Multi-Year Yield Trends & Momentum
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Track historical yield trends, rolling 3-year moving averages, and YoY growth shifts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs text-slate-400 font-medium hidden sm:inline">Scope Crop:</label>
          <select
            className="modern-input text-xs sm:text-sm text-blue-400 font-semibold cursor-pointer min-w-[200px]"
            value={selectedCrop}
            onChange={e => { setSelectedCrop(e.target.value); fetchTrend(e.target.value); }}
          >
            <option value="">All Crops (National Mean)</option>
            {crops.map(c => <option key={c} value={c} className="text-white bg-[#0A1324]">{c}</option>)}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-[#091427] border border-[#16294A] rounded-2xl overflow-x-auto shadow-inner">
        {[
          { id: 'chart', label: '1. Time-Series Trajectory', icon: TrendingUp, badge: 'Curves' },
          { id: 'table', label: '2. YoY Metrics Breakdown', icon: TableIcon, badge: `${trends.length} Years` },
          { id: 'momentum', label: '3. Historical Momentum & Extremes', icon: Activity, badge: 'Insights' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TrendsTab)}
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
          TAB 1: CHART
         ========================================================================= */}
      {activeTab === 'chart' && (
        <div className="glass-card p-6 space-y-4 animate-slide-up">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-bold text-white text-base">
              Annual Average Yield vs 3-Year Rolling Average (t/ha)
            </h3>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-blue-400">
                <span className="w-3 h-0.5 bg-blue-500 inline-block"></span> Mean Yield
              </span>
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-3 h-0.5 bg-emerald-500 inline-block border-b border-dashed"></span> 3-Yr Rolling
              </span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={trends}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.5} />
              <XAxis dataKey="Crop_Year" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
              <YAxis stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  background: '#0B1528',
                  border: '1px solid #1E3A5F',
                  borderRadius: 10,
                  color: '#F8FAFC'
                }}
              />
              <Line type="monotone" dataKey="avg_yield" stroke="#3B82F6" strokeWidth={2.5} name="Avg Yield" />
              <Line type="monotone" dataKey="rolling_avg_yield" stroke="#10B981" strokeWidth={2} strokeDasharray="5 5" name="3yr Rolling Avg" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* =========================================================================
          TAB 2: TABLE
         ========================================================================= */}
      {activeTab === 'table' && (
        <div className="glass-card p-6 space-y-4 animate-slide-up">
          <h3 className="font-bold text-white text-base">Annual Statistics Breakdown</h3>
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full ag-table text-xs">
              <thead>
                <tr>
                  <th>Harvest Year</th>
                  <th>Mean Yield (t/ha)</th>
                  <th>3-Year Rolling</th>
                  <th>YoY Delta</th>
                  <th>Growth Rate</th>
                  <th>Total District Records</th>
                </tr>
              </thead>
              <tbody>
                {trends.map(r => (
                  <tr key={r.Crop_Year}>
                    <td className="font-bold text-white font-mono">{r.Crop_Year}</td>
                    <td className="font-mono text-slate-200">{r.avg_yield?.toFixed(4)}</td>
                    <td className="font-mono text-slate-400">{r.rolling_avg_yield?.toFixed(4) || '—'}</td>
                    <td>
                      {r.yoy_yield_change != null ? (
                        <span className={`font-mono font-semibold ${r.yoy_yield_change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {r.yoy_yield_change >= 0 ? '+' : ''}{r.yoy_yield_change.toFixed(4)}
                        </span>
                      ) : '—'}
                    </td>
                    <td>
                      {r.yoy_yield_pct != null ? (
                        <span className={`badge-tech ${r.yoy_yield_pct >= 0 ? 'badge-green' : 'badge-red'}`}>
                          {r.yoy_yield_pct >= 0 ? '+' : ''}{r.yoy_yield_pct.toFixed(1)}%
                        </span>
                      ) : '—'}
                    </td>
                    <td className="font-mono text-slate-400">{r.n_records}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: MOMENTUM
         ========================================================================= */}
      {activeTab === 'momentum' && (
        <div className="space-y-6 animate-slide-up">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="glass-card p-5">
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">All-Time Peak Year</span>
              <div className="text-2xl font-bold text-emerald-400 mt-2">
                {bestYear?.Crop_Year || '—'} ({bestYear?.avg_yield?.toFixed(3)} t/ha)
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Highest recorded harvest productivity</p>
            </div>
            <div className="glass-card p-5">
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Lowest Productivity Year</span>
              <div className="text-2xl font-bold text-rose-400 mt-2">
                {worstYear?.Crop_Year || '—'} ({worstYear?.avg_yield?.toFixed(3)} t/ha)
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Historically affected by drought or monsoon anomaly</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
