'use client';
import { useEffect, useState } from 'react';
import { analyticsAPI } from '@/lib/api';
import {
  MapPin, Loader2, Layers, BarChart2, Sprout, CloudRain,
  Thermometer, CheckCircle2
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell
} from 'recharts';

type StateTab = 'profile' | 'crops' | 'climate';

export default function StateIntelPage() {
  const [activeTab, setActiveTab] = useState<StateTab>('profile');
  const [states, setStates] = useState<string[]>([]);
  const [selectedState, setSelectedState] = useState<string>('');
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    analyticsAPI.states().then(r => {
      const list = r.data.states || [];
      setStates(list);
      if (list.length > 0) {
        setSelectedState(list[0]);
        fetchProfile(list[0]);
      }
    });
  }, []);

  const fetchProfile = async (s: string) => {
    setSelectedState(s);
    setLoading(true);
    try {
      const r = await analyticsAPI.stateProfile(s);
      setProfile(r.data);
    } catch {} finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto animate-slide-up">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#16294A]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-teal-400 uppercase tracking-widest">
            <MapPin size={14} />
            <span>State Intelligence Profile</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1 tracking-tight">
            Regional Agro-Profile: <span className="text-teal-400">{selectedState || '...'}</span>
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Macro soil characteristics, environmental norms, and leading crop production across this state.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs text-slate-400 font-medium hidden sm:inline">Select State:</label>
          <select
            className="modern-input text-xs sm:text-sm text-teal-400 font-semibold cursor-pointer min-w-[200px]"
            value={selectedState}
            onChange={e => fetchProfile(e.target.value)}
          >
            {states.map(s => <option key={s} value={s} className="text-white bg-[#0A1324]">{s}</option>)}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-[#091427] border border-[#16294A] rounded-2xl overflow-x-auto shadow-inner">
        {[
          { id: 'profile', label: '1. State Agronomic Profile & Soil', icon: Layers, badge: 'Overview' },
          { id: 'crops', label: '2. Top Crops in State', icon: Sprout, badge: profile?.top_crops?.length ? `${profile.top_crops.length} Crops` : 'Crops' },
          { id: 'climate', label: '3. Regional Climate Normals', icon: CloudRain, badge: 'Climate' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as StateTab)}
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

      {loading && (
        <div className="flex items-center justify-center h-64">
          <Loader2 size={32} className="animate-spin text-teal-400" />
        </div>
      )}

      {profile && !loading && (
        <>
          {/* TAB 1: PROFILE & SOIL */}
          {activeTab === 'profile' && (
            <div className="space-y-6 animate-slide-up">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="glass-card p-5">
                  <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Average Yield</span>
                  <div className="text-3xl font-extrabold text-white mt-2">
                    {profile.avg_yield} <span className="text-sm font-normal text-teal-400">t/ha</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">Across all monitored crops</div>
                </div>

                <div className="glass-card p-5">
                  <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Soil Acidity (pH)</span>
                  <div className="text-3xl font-extrabold text-teal-400 mt-2 font-mono">
                    {profile.soil_pH ?? 'N/A'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">State mean soil index</div>
                </div>

                <div className="glass-card p-5">
                  <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Mean Annual Rainfall</span>
                  <div className="text-3xl font-extrabold text-blue-400 mt-2 font-mono">
                    {profile.avg_rainfall ? `${profile.avg_rainfall} mm` : 'N/A'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">Precipitation index</div>
                </div>

                <div className="glass-card p-5">
                  <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Monitored Records</span>
                  <div className="text-3xl font-extrabold text-purple-400 mt-2 font-mono">
                    {profile.record_count?.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">Multi-year observations</div>
                </div>
              </div>

              {/* Soil Breakdown */}
              <div className="glass-card p-6 space-y-4">
                <h3 className="font-bold text-white text-base">State Soil Chemistry Matrix</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                    <span className="text-xs text-slate-400">Available Nitrogen (N)</span>
                    <div className="text-xl font-bold font-mono text-emerald-400 mt-1">{profile.soil_N ?? 'N/A'}</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                    <span className="text-xs text-slate-400">Phosphorus (P)</span>
                    <div className="text-xl font-bold font-mono text-blue-400 mt-1">{profile.soil_P ?? 'N/A'}</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                    <span className="text-xs text-slate-400">Potassium (K)</span>
                    <div className="text-xl font-bold font-mono text-purple-400 mt-1">{profile.soil_K ?? 'N/A'}</div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                    <span className="text-xs text-slate-400">Soil pH</span>
                    <div className="text-xl font-bold font-mono text-teal-400 mt-1">{profile.soil_pH ?? 'N/A'}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CROPS IN STATE */}
          {activeTab === 'crops' && (
            <div className="glass-card p-6 space-y-4 animate-slide-up">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-base">Top Performing Crops in {selectedState}</h3>
                <span className="badge-tech badge-green">Productivity (t/ha)</span>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={profile.top_crops} layout="vertical" margin={{ left: 120, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.5} />
                  <XAxis type="number" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="crop"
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

          {/* TAB 3: CLIMATE */}
          {activeTab === 'climate' && (
            <div className="glass-card p-6 space-y-6 animate-slide-up">
              <h3 className="font-bold text-white text-base">Environmental Norms in {selectedState}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                  <span className="text-xs text-slate-400 flex items-center gap-1.5">
                    <CloudRain size={14} className="text-blue-400" />
                    <span>Average Annual Rainfall</span>
                  </span>
                  <div className="text-2xl font-bold font-mono text-white mt-1">
                    {profile.avg_rainfall ? `${profile.avg_rainfall} mm` : 'N/A'}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
                  <span className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Thermometer size={14} className="text-amber-400" />
                    <span>Average Temperature</span>
                  </span>
                  <div className="text-2xl font-bold font-mono text-white mt-1">
                    {profile.avg_temperature ? `${profile.avg_temperature} °C` : 'N/A'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
