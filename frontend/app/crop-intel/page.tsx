'use client';
import { useEffect, useState } from 'react';
import { analyticsAPI } from '@/lib/api';
import {
  Leaf, Loader2, Award, TrendingUp, AlertTriangle, Layers,
  BarChart3, CheckCircle2, ChevronRight, MapPin, Activity
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, Cell
} from 'recharts';

type CropIntelTab = 'kpis' | 'trajectory' | 'states';

export default function CropIntelPage() {
  const [activeTab, setActiveTab] = useState<CropIntelTab>('kpis');
  const [crops, setCrops] = useState<string[]>([]);
  const [selectedCrop, setSelectedCrop] = useState<string>('');
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    analyticsAPI.crops().then(r => {
      const list = r.data.crops || [];
      setCrops(list);
      if (list.length > 0) {
        setSelectedCrop(list[0]);
        fetchProfile(list[0]);
      }
    });
  }, []);

  const fetchProfile = async (c: string) => {
    setSelectedCrop(c);
    setLoading(true);
    try {
      const r = await analyticsAPI.cropProfile(c);
      setProfile(r.data);
    } catch {} finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto animate-slide-up">
      {/* Title & Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#16294A]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase tracking-widest">
            <Leaf size={14} />
            <span>Agro Intelligence Hub</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1 tracking-tight">
            Crop Intelligence Profile: <span className="text-emerald-400">{selectedCrop || '...'}</span>
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Deep performance analytics, yield coefficient of variation (CV), and state-level comparative density.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs text-slate-400 font-medium hidden sm:inline">Select Crop:</label>
          <select
            className="modern-input font-semibold text-xs sm:text-sm text-emerald-400 cursor-pointer min-w-[180px]"
            value={selectedCrop}
            onChange={e => fetchProfile(e.target.value)}
          >
            {crops.map(c => <option key={c} value={c} className="text-white bg-[#0A1324]">{c}</option>)}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-[#091427] border border-[#16294A] rounded-2xl overflow-x-auto shadow-inner">
        {[
          { id: 'kpis', label: 'Crop KPIs & Stability', icon: Layers, badge: 'Overview' },
          { id: 'trajectory', label: 'Yield Trajectory (1997-2020)', icon: TrendingUp, badge: 'Time-Series' },
          { id: 'states', label: 'Top Producing States', icon: MapPin, badge: 'Regional' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as CropIntelTab)}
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

      {loading && (
        <div className="flex items-center justify-center h-64">
          <Loader2 size={32} className="animate-spin text-emerald-400" />
        </div>
      )}

      {profile && !loading && (
        <>
          {/* TAB 1: KPIS & STABILITY */}
          {activeTab === 'kpis' && (
            <div className="space-y-6 animate-slide-up">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="glass-card p-5">
                  <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Average Yield</span>
                  <div className="text-3xl font-extrabold text-white mt-2">
                    {profile.avg_yield} <span className="text-sm font-normal text-emerald-400">t/ha</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">National district mean</div>
                </div>

                <div className="glass-card p-5">
                  <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Variability (CV)</span>
                  <div className="text-3xl font-extrabold text-white mt-2 font-mono">
                    {profile.cv_yield}%
                  </div>
                  <span className={`badge-tech mt-1 ${
                    profile.cv_yield > 30 ? 'badge-red' : profile.cv_yield > 15 ? 'badge-amber' : 'badge-green'
                  }`}>
                    {profile.cv_yield > 30 ? 'High Volatility' : profile.cv_yield > 15 ? 'Moderate' : 'Highly Stable'}
                  </span>
                </div>

                <div className="glass-card p-5">
                  <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Best State</span>
                  <div className="text-2xl font-bold text-white mt-2 truncate">
                    {profile.top_states?.[0]?.state || '—'}
                  </div>
                  <div className="text-[11px] text-emerald-400 mt-1">
                    {profile.top_states?.[0]?.avg_yield ? `${profile.top_states[0].avg_yield} t/ha average` : ''}
                  </div>
                </div>

                <div className="glass-card p-5">
                  <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Stability Rating</span>
                  <div className="text-2xl font-bold text-teal-400 mt-2">
                    {profile.cv_yield < 20 ? 'Tier A (Resilient)' : profile.cv_yield < 35 ? 'Tier B (Standard)' : 'Tier C (Volatile)'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">Risk assessment score</div>
                </div>
              </div>

              <div className="glass-card p-6 space-y-3">
                <h3 className="font-bold text-white text-base">Crop Agronomic Digest</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Historical analysis of <strong>{profile.crop}</strong> indicates an average harvest density of <strong>{profile.avg_yield} tons/ha</strong>.
                  The coefficient of variation (CV) of {profile.cv_yield}% demonstrates the degree to which weather variations and fertilizer availability impact
                  annual output.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: TRAJECTORY */}
          {activeTab === 'trajectory' && (
            <div className="glass-card p-6 space-y-4 animate-slide-up">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <TrendingUp size={18} className="text-emerald-400" />
                  Historical Yield Trajectory for {profile.crop}
                </h3>
                <span className="badge-tech badge-green">1997 - 2020 Series</span>
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={profile.yearly_trend}>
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
                  <Line
                    type="monotone"
                    dataKey="avg_yield"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#10B981' }}
                    name="Mean Yield (t/ha)"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* TAB 3: TOP PRODUCING STATES */}
          {activeTab === 'states' && (
            <div className="glass-card p-6 space-y-4 animate-slide-up">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <MapPin size={18} className="text-teal-400" />
                  Leading States for {profile.crop} Cultivation
                </h3>
                <span className="badge-tech badge-blue">Ranked by Yield</span>
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={profile.top_states} layout="vertical" margin={{ left: 120, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.5} />
                  <XAxis type="number" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="state"
                    width={110}
                    stroke="#64748B"
                    tick={{ fill: '#CBD5E1', fontSize: 11, fontWeight: 500 }}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#0B1528',
                      border: '1px solid #1E3A5F',
                      borderRadius: 10,
                      color: '#F8FAFC'
                    }}
                  />
                  <Bar dataKey="avg_yield" fill="#14B8A6" radius={[0, 6, 6, 0]} name="Avg Yield (t/ha)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    </div>
  );
}
