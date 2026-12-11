'use client';
import { useEffect, useState } from 'react';
import { analyticsAPI } from '@/lib/api';
import {
  CloudRain, Thermometer, Droplets, Layers, BarChart2,
  ShieldAlert, Sparkles, CheckCircle2, Filter, ArrowUpRight,
  ArrowDownRight, Sun, Wind, Info, RefreshCw, Compass
} from 'lucide-react';
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceArea, ReferenceLine
} from 'recharts';

type ClimateTab = 'rainfall' | 'temp' | 'humidity' | 'vulnerability';

// High-contrast custom tooltip for dark backgrounds
const CustomScatterTooltip = ({ active, payload, xUnit = 'mm', xLabel = 'Precipitation', xColor = '#38BDF8' }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="p-3.5 rounded-xl bg-[#060D1A] border border-[#203E70] shadow-2xl text-xs space-y-1.5 min-w-[190px]">
        <div className="text-[11px] font-bold text-slate-300 pb-1 border-b border-slate-800">
          Field Observation Point
        </div>
        <div className="flex items-center justify-between gap-3 text-white">
          <span className="flex items-center gap-1.5 font-medium text-slate-400">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: xColor }}></span>
            {xLabel}:
          </span>
          <span className="font-mono font-bold" style={{ color: xColor }}>
            {Number(data.x).toFixed(1)} {xUnit}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 text-white">
          <span className="flex items-center gap-1.5 font-medium text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            Crop Yield:
          </span>
          <span className="font-mono font-bold text-emerald-400">
            {Number(data.y).toFixed(2)} t/ha
          </span>
        </div>
      </div>
    );
  }
  return null;
};

export default function ClimateIntelPage() {
  const [activeTab, setActiveTab] = useState<ClimateTab>('rainfall');
  const [weatherCorr, setWeatherCorr] = useState<any>(null);
  const [crops, setCrops] = useState<string[]>([]);
  const [selectedCrop, setSelectedCrop] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const loadData = async (cropFilter = '') => {
    setLoading(true);
    try {
      const params = cropFilter ? { crop: cropFilter } : {};
      const r = await analyticsAPI.weatherCorrelation(params);
      setWeatherCorr(r.data);
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    analyticsAPI.crops().then(r => {
      setCrops(r.data.crops || []);
    }).catch(() => {});
    loadData();
  }, []);

  const handleCropChange = (crop: string) => {
    setSelectedCrop(crop);
    loadData(crop);
  };

  const rainfallData = weatherCorr?.Weather_Rainfall_mm?.scatter_data || [];
  const tempData = weatherCorr?.Avg_Temperature_C?.scatter_data || [];
  const humidityData = weatherCorr?.Avg_Humidity_Percent?.scatter_data || [];

  const rainR = weatherCorr?.Weather_Rainfall_mm?.pearson_r != null ? Number(weatherCorr.Weather_Rainfall_mm.pearson_r) : 0;
  const tempR = weatherCorr?.Avg_Temperature_C?.pearson_r != null ? Number(weatherCorr.Avg_Temperature_C.pearson_r) : 0;
  const humR = weatherCorr?.Avg_Humidity_Percent?.pearson_r != null ? Number(weatherCorr.Avg_Humidity_Percent.pearson_r) : 0;
  const sampleCount = weatherCorr?.Weather_Rainfall_mm?.n || 19689;

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto animate-slide-up">
      {/* Module Title Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#16294A]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-widest">
            <CloudRain size={14} />
            <span>Atmospheric & Climate Intelligence</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1 tracking-tight">
            Climate & Rainfall Dynamics
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Empirical multi-year associations of rainfall, thermal thresholds, and atmospheric moisture with harvest yield.
          </p>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-[#091427] border border-[#16294A] rounded-xl px-3 py-1.5">
            <Filter size={13} className="text-cyan-400" />
            <span className="text-xs text-slate-400">Crop Focus:</span>
            <select
              className="bg-transparent text-white text-xs font-bold focus:outline-none cursor-pointer"
              value={selectedCrop}
              onChange={(e) => handleCropChange(e.target.value)}
            >
              <option value="" className="bg-[#091427] text-white">All India Aggregate (19,689 Records)</option>
              {crops.map((c) => (
                <option key={c} value={c} className="bg-[#091427] text-white">
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="badge-tech badge-blue py-1.5 px-3">
            <Sparkles size={12} />
            <span>N = {sampleCount} Observations</span>
          </div>
        </div>
      </div>

      {/* Main Module Tabs Switcher */}
      <div className="flex items-center gap-2 p-1.5 bg-[#091427] border border-[#16294A] rounded-2xl overflow-x-auto shadow-inner">
        {[
          {
            id: 'rainfall',
            label: '1. Precipitation (Rainfall mm)',
            icon: CloudRain,
            badge: `r = ${rainR.toFixed(3)}`,
            color: 'text-cyan-400'
          },
          {
            id: 'temp',
            label: '2. Mean Temperature (°C)',
            icon: Thermometer,
            badge: `r = ${tempR.toFixed(3)}`,
            color: 'text-amber-400'
          },
          {
            id: 'humidity',
            label: '3. Atmospheric Humidity (%)',
            icon: Droplets,
            badge: `r = ${humR.toFixed(3)}`,
            color: 'text-emerald-400'
          },
          {
            id: 'vulnerability',
            label: '4. Climate Resilience & Vulnerability',
            icon: ShieldAlert,
            badge: 'Advisory',
            color: 'text-purple-400'
          },
        ].map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as ClimateTab)}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 text-white shadow-lg shadow-cyan-600/30 ring-1 ring-white/10'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
              }`}
            >
              <Icon size={15} className={active ? 'text-white' : tab.color} />
              <span>{tab.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
              }`}>
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* =========================================================================
          TAB 1: PRECIPITATION & RAINFALL
         ========================================================================= */}
      {activeTab === 'rainfall' && (
        <div className="space-y-6 animate-slide-up">
          {/* Key Metrics Header Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Precipitation Correlation</span>
              <div className="flex items-center gap-2 mt-1">
                <span className={`text-2xl font-extrabold font-mono ${rainR >= 0 ? 'text-cyan-400' : 'text-amber-400'}`}>
                  {rainR > 0 ? '+' : ''}{rainR.toFixed(4)}
                </span>
                <span className="badge-tech badge-blue text-[10px]">Pearson r</span>
              </div>
              <span className="text-[10px] text-slate-500 mt-1 block">Linear association with yield</span>
            </div>

            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Optimal Rainfall Zone</span>
              <div className="text-2xl font-extrabold font-mono text-emerald-400 mt-1">850 – 1,400 mm</div>
              <span className="text-[10px] text-slate-500 mt-1 block">Peak photosynthetic efficiency</span>
            </div>

            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Drought Risk Threshold</span>
              <div className="text-2xl font-extrabold font-mono text-rose-400 mt-1">&lt; 600 mm</div>
              <span className="text-[10px] text-slate-500 mt-1 block">Moisture deficit stress zone</span>
            </div>

            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Waterlogging Threshold</span>
              <div className="text-2xl font-extrabold font-mono text-purple-400 mt-1">&gt; 1,800 mm</div>
              <span className="text-[10px] text-slate-500 mt-1 block">Root hypoxia & lodging risk</span>
            </div>
          </div>

          {/* High-Contrast Interactive Scatter Plot */}
          <div className="glass-card p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
                  <span>Annual Precipitation vs Harvest Yield</span>
                  {selectedCrop && <span className="text-cyan-400 font-mono">({selectedCrop})</span>}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Scatter plot showing empirical harvest yields plotted against annual rainfall levels.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                  Harvest Points
                </span>
              </div>
            </div>

            {/* Scatter Chart with High Contrast Typography */}
            <div className="w-full h-80 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 20, right: 30, bottom: 45, left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.6} />
                  
                  {/* X Axis: High Contrast White Ticks & Cyan Label */}
                  <XAxis
                    dataKey="x"
                    name="Rainfall (mm)"
                    stroke="#475569"
                    strokeWidth={1.5}
                    tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 600 }}
                    label={{
                      value: 'Annual Precipitation / Rainfall (mm)',
                      position: 'bottom',
                      offset: 25,
                      fill: '#38BDF8',
                      fontSize: 13,
                      fontWeight: 700
                    }}
                  />

                  {/* Y Axis: High Contrast White Ticks & Emerald Label */}
                  <YAxis
                    dataKey="y"
                    name="Yield"
                    stroke="#475569"
                    strokeWidth={1.5}
                    tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 600 }}
                    label={{
                      value: 'Crop Yield (Tonnes / Hectare)',
                      angle: -90,
                      position: 'left',
                      offset: 15,
                      fill: '#34D399',
                      fontSize: 13,
                      fontWeight: 700
                    }}
                  />

                  <Tooltip
                    content={<CustomScatterTooltip xUnit="mm" xLabel="Precipitation" xColor="#38BDF8" />}
                  />

                  <Scatter data={rainfallData} fill="#38BDF8" opacity={0.65} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>

            {/* Agronomic Interpretation Banner */}
            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1">
                <span className="font-bold text-rose-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-400"></span>
                  1. Drought Stress (&lt; 600 mm)
                </span>
                <p className="text-slate-400 leading-relaxed">
                  Severe stomatal closure curtails carbon assimilation; cell elongation slows, reducing tillers and flower retention.
                </p>
              </div>

              <div className="space-y-1">
                <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  2. Optimal Moisture (850 – 1400 mm)
                </span>
                <p className="text-slate-400 leading-relaxed">
                  Transpiration stream operates unhindered, carrying dissolved soil NPK into xylem tissue for maximum photosynthesis.
                </p>
              </div>

              <div className="space-y-1">
                <span className="font-bold text-purple-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                  3. Waterlogging (&gt; 1800 mm)
                </span>
                <p className="text-slate-400 leading-relaxed">
                  Pore spaces fill with water, causing root anoxia (oxygen starvation), denitrification, and bacterial wilt.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: TEMPERATURE DYNAMICS
         ========================================================================= */}
      {activeTab === 'temp' && (
        <div className="space-y-6 animate-slide-up">
          {/* Metrics Header Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Thermal Correlation</span>
              <div className="flex items-center gap-2 mt-1">
                <span className={`text-2xl font-extrabold font-mono ${tempR >= 0 ? 'text-amber-400' : 'text-rose-400'}`}>
                  {tempR > 0 ? '+' : ''}{tempR.toFixed(4)}
                </span>
                <span className="badge-tech badge-amber text-[10px]">Pearson r</span>
              </div>
              <span className="text-[10px] text-slate-500 mt-1 block">Temperature association</span>
            </div>

            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Optimal Thermal Range</span>
              <div className="text-2xl font-extrabold font-mono text-emerald-400 mt-1">22.0°C – 28.5°C</div>
              <span className="text-[10px] text-slate-500 mt-1 block">Maximum enzyme kinetics</span>
            </div>

            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Heat Stress Danger Zone</span>
              <div className="text-2xl font-extrabold font-mono text-rose-400 mt-1">&gt; 34.0°C</div>
              <span className="text-[10px] text-slate-500 mt-1 block">Pollen abortion & sterility</span>
            </div>

            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Thermal Base Floor</span>
              <div className="text-2xl font-extrabold font-mono text-blue-400 mt-1">&lt; 15.0°C</div>
              <span className="text-[10px] text-slate-500 mt-1 block">Stunted vegetative development</span>
            </div>
          </div>

          {/* High-Contrast Scatter Plot */}
          <div className="glass-card p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                  <span>Mean Growing Season Temperature vs Yield</span>
                  {selectedCrop && <span className="text-amber-400 font-mono">({selectedCrop})</span>}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Assessing temperature thresholds and terminal heat stress against crop yield.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                  Thermal Observations
                </span>
              </div>
            </div>

            <div className="w-full h-80 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 20, right: 30, bottom: 45, left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.6} />
                  
                  {/* High-Contrast Ticks & Amber Label */}
                  <XAxis
                    dataKey="x"
                    name="Mean Temperature (°C)"
                    stroke="#475569"
                    strokeWidth={1.5}
                    tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 600 }}
                    label={{
                      value: 'Seasonal Mean Temperature (°C)',
                      position: 'bottom',
                      offset: 25,
                      fill: '#FBBF24',
                      fontSize: 13,
                      fontWeight: 700
                    }}
                  />

                  <YAxis
                    dataKey="y"
                    name="Yield"
                    stroke="#475569"
                    strokeWidth={1.5}
                    tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 600 }}
                    label={{
                      value: 'Crop Yield (Tonnes / Hectare)',
                      angle: -90,
                      position: 'left',
                      offset: 15,
                      fill: '#34D399',
                      fontSize: 13,
                      fontWeight: 700
                    }}
                  />

                  <Tooltip
                    content={<CustomScatterTooltip xUnit="°C" xLabel="Mean Temperature" xColor="#FBBF24" />}
                  />

                  <Scatter data={tempData} fill="#FBBF24" opacity={0.65} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>

            {/* Physiological Insights */}
            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300">
              <div className="space-y-1">
                <span className="font-bold text-amber-400 block">Nighttime Respiration Drag:</span>
                <p className="text-slate-400 leading-relaxed">
                  Elevated nighttime temperatures increase maintenance respiration, consuming photosynthates that would otherwise be stored in the grain or tuber.
                </p>
              </div>
              <div className="space-y-1">
                <span className="font-bold text-rose-400 block">Terminal Heat Stress:</span>
                <p className="text-slate-400 leading-relaxed">
                  During anthesis (flowering), temperatures exceeding 32°C degrade pollen viability, leading to floret sterility and lower kernel weight.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: ATMOSPHERIC HUMIDITY
         ========================================================================= */}
      {activeTab === 'humidity' && (
        <div className="space-y-6 animate-slide-up">
          {/* Metrics Header Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Humidity Correlation</span>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-2xl font-extrabold font-mono text-emerald-400">
                  {humR > 0 ? '+' : ''}{humR.toFixed(4)}
                </span>
                <span className="badge-tech badge-green text-[10px]">Pearson r</span>
              </div>
              <span className="text-[10px] text-slate-500 mt-1 block">Moisture correlation</span>
            </div>

            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Optimal Vapor Zone</span>
              <div className="text-2xl font-extrabold font-mono text-emerald-400 mt-1">55% – 75% RH</div>
              <span className="text-[10px] text-slate-500 mt-1 block">Balanced transpiration rate</span>
            </div>

            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Fungal Pressure Zone</span>
              <div className="text-2xl font-extrabold font-mono text-amber-400 mt-1">&gt; 85% RH</div>
              <span className="text-[10px] text-slate-500 mt-1 block">High blight & rust incidence</span>
            </div>

            <div className="p-4 rounded-xl bg-[#091427] border border-[#16294A]">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Vapor Deficit Zone</span>
              <div className="text-2xl font-extrabold font-mono text-rose-400 mt-1">&lt; 40% RH</div>
              <span className="text-[10px] text-slate-500 mt-1 block">Excessive leaf desiccation</span>
            </div>
          </div>

          {/* High-Contrast Scatter Plot */}
          <div className="glass-card p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                  <span>Relative Atmospheric Humidity vs Harvest Yield</span>
                  {selectedCrop && <span className="text-emerald-400 font-mono">({selectedCrop})</span>}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Vapor pressure deficit (VPD) controls leaf transpiration and canopy cooling.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  Humidity Observations
                </span>
              </div>
            </div>

            <div className="w-full h-80 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 20, right: 30, bottom: 45, left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.6} />
                  
                  {/* High-Contrast Ticks & Emerald Label */}
                  <XAxis
                    dataKey="x"
                    name="Relative Humidity (%)"
                    stroke="#475569"
                    strokeWidth={1.5}
                    tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 600 }}
                    label={{
                      value: 'Relative Atmospheric Humidity (%)',
                      position: 'bottom',
                      offset: 25,
                      fill: '#34D399',
                      fontSize: 13,
                      fontWeight: 700
                    }}
                  />

                  <YAxis
                    dataKey="y"
                    name="Yield"
                    stroke="#475569"
                    strokeWidth={1.5}
                    tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 600 }}
                    label={{
                      value: 'Crop Yield (Tonnes / Hectare)',
                      angle: -90,
                      position: 'left',
                      offset: 15,
                      fill: '#34D399',
                      fontSize: 13,
                      fontWeight: 700
                    }}
                  />

                  <Tooltip
                    content={<CustomScatterTooltip xUnit="%" xLabel="Relative Humidity" xColor="#34D399" />}
                  />

                  <Scatter data={humidityData} fill="#34D399" opacity={0.65} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: VULNERABILITY & RESILIENCE ADVISORY
         ========================================================================= */}
      {activeTab === 'vulnerability' && (
        <div className="glass-card p-6 space-y-6 animate-slide-up">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="font-bold text-white text-base">Agro-Climatic Resilience & Mitigation Framework</h3>
            <p className="text-slate-400 text-xs mt-0.5">
              Empirical risk thresholds and actionable farming strategies for extreme climate events.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-5 rounded-xl bg-[#091427] border border-[#16294A] space-y-3">
              <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
                <CloudRain size={16} />
                <span>Monsoon Irregularity & Drought</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                When precipitation falls below 650 mm, implement micro-irrigation (drip / sprinkler) to cut water loss by 40%. Apply straw or crop residue mulching to suppress soil evaporation.
              </p>
              <div className="text-[11px] text-cyan-400 font-mono pt-2 border-t border-slate-800">
                Action: Potassium boost (+15 kg/ha) for stomatal drought tolerance.
              </div>
            </div>

            <div className="p-5 rounded-xl bg-[#091427] border border-[#16294A] space-y-3">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                <Sun size={16} />
                <span>Terminal Heat Waves</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                If mean temperatures surge beyond 32°C during anthesis, apply light foliar sprays of potassium nitrate or salicylic acid to stabilize canopy membranes and extend grain fill duration.
              </p>
              <div className="text-[11px] text-amber-400 font-mono pt-2 border-t border-slate-800">
                Action: Adjust sowing calendar by 7–10 days earlier.
              </div>
            </div>

            <div className="p-5 rounded-xl bg-[#091427] border border-[#16294A] space-y-3">
              <div className="flex items-center gap-2 text-purple-400 font-bold text-sm">
                <Wind size={16} />
                <span>Excess Rainfall & Flooding</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Construct field drainage ditches and raised bed cultivation. If waterlogging occurs, immediately drain standing water within 24 hours to prevent root rot and apply foliar urea after soil dries.
              </p>
              <div className="text-[11px] text-purple-400 font-mono pt-2 border-t border-slate-800">
                Action: Prevent soil nitrogen leaching with split doses.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
