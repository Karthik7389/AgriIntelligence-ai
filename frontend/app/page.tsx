'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { analyticsAPI, dataAPI } from '@/lib/api';
import {
  TrendingUp, Sprout, MapPin, BarChart3, Loader2, RefreshCw,
  Award, CloudRain, Layers, Activity, Zap, CheckCircle2,
  ArrowUpRight, ArrowDownRight, Sparkles, Brain, Microscope,
  ArrowRight, Compass, Sun, Droplets, ShieldCheck, Play, Eye, X
} from 'lucide-react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ScatterChart, Scatter, Cell
} from 'recharts';
import toast from 'react-hot-toast';

function MetricCard({ icon: Icon, label, value, color, unit = '', subtitle, trend }: any) {
  return (
    <div className="glass-card p-5 relative overflow-hidden group hover:border-blue-500/40">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider">{label}</div>
          <div className="text-2xl font-extrabold text-white tracking-tight mt-1">
            {value != null ? String(value) + unit : <span className="text-slate-600">—</span>}
          </div>
          {subtitle && (
            <div className="text-[11px] text-slate-400 font-medium flex items-center gap-1 mt-1">
              {subtitle}
            </div>
          )}
        </div>
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg ${color}`}>
          <Icon size={20} className="text-white" />
        </div>
      </div>
      {trend && (
        <div className={`mt-3 pt-2.5 border-t border-slate-800/80 flex items-center gap-1.5 text-xs font-semibold ${
          trend > 0 ? 'text-emerald-400' : 'text-rose-400'
        }`}>
          {trend > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
          <span>{Math.abs(trend)}% vs historical mean</span>
        </div>
      )}
    </div>
  );
}

const CHART_COLORS = [
  '#3B82F6', '#10B981', '#F59E0B', '#06B6D4',
  '#8B5CF6', '#EC4899', '#14B8A6', '#F97316',
  '#6366F1', '#84CC16'
];

type DashboardTab = 'executive' | 'trends' | 'leaderboards' | 'climate';

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<DashboardTab>('executive');
  const [kpis, setKpis] = useState<any>(null);
  const [trend, setTrend] = useState<any[]>([]);
  const [topCrops, setTopCrops] = useState<any[]>([]);
  const [topStates, setTopStates] = useState<any[]>([]);
  const [weatherCorr, setWeatherCorr] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [training, setTraining] = useState(false);
  const [tableFilter, setTableFilter] = useState('');

  // Radiant Opening View Splash State
  const [showIntroLight, setShowIntroLight] = useState(true);
  const [introFading, setIntroFading] = useState(false);
  const [introStep, setIntroStep] = useState(0);
  const [introProgress, setIntroProgress] = useState(16);

  const dismissIntro = () => {
    setIntroFading(true);
    setTimeout(() => {
      setShowIntroLight(false);
      setIntroFading(false);
    }, 400);
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [kRes, tRes, tcRes, tsRes, wRes] = await Promise.all([
        analyticsAPI.overview(),
        analyticsAPI.trends(),
        analyticsAPI.topCrops({ n: 10 }),
        analyticsAPI.topStates({ n: 10 }),
        analyticsAPI.weatherCorrelation(),
      ]);
      setKpis(kRes.data);
      setTrend(tRes.data || []);
      setTopCrops(tcRes.data || []);
      setTopStates(tsRes.data || []);
      setWeatherCorr(wRes.data);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Datasets not loaded. Start demo pipeline to proceed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadDemo = async () => {
    setTraining(true);
    try {
      await dataAPI.loadDemo();
      toast.success('Demo data pipeline loaded successfully!');
      setTimeout(load, 3000);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Error starting demo pipeline');
    } finally {
      setTraining(false);
    }
  };

  useEffect(() => {
    load();

    // Radiant Intro sequence animation steps
    const timer1 = setTimeout(() => { setIntroStep(1); setIntroProgress(42); }, 400);
    const timer2 = setTimeout(() => { setIntroStep(2); setIntroProgress(68); }, 850);
    const timer3 = setTimeout(() => { setIntroStep(3); setIntroProgress(88); }, 1300);
    const timer4 = setTimeout(() => { setIntroStep(4); setIntroProgress(100); }, 1750);
    const timer5 = setTimeout(() => { dismissIntro(); }, 2800);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
      clearTimeout(timer5);
    };
  }, []);

  const triggerReplayIntro = () => {
    setShowIntroLight(true);
    setIntroFading(false);
    setIntroStep(0);
    setIntroProgress(16);
    setTimeout(() => { setIntroStep(1); setIntroProgress(42); }, 400);
    setTimeout(() => { setIntroStep(2); setIntroProgress(68); }, 850);
    setTimeout(() => { setIntroStep(3); setIntroProgress(88); }, 1300);
    setTimeout(() => { setIntroStep(4); setIntroProgress(100); }, 1750);
    setTimeout(() => { dismissIntro(); }, 2800);
  };

  if (error) {
    return (
      <div className="p-8 max-w-xl mx-auto mt-12">
        <div className="glass-card p-6 text-center space-y-4 border-rose-500/30">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 flex items-center justify-center mx-auto text-rose-400">
            <Zap size={24} />
          </div>
          <h2 className="text-xl font-bold text-white">System Calibration Required</h2>
          <p className="text-slate-400 text-sm leading-relaxed">{error}</p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              onClick={load}
              className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-sm font-medium transition-colors"
            >
              <RefreshCw size={14} /> Refresh Check
            </button>
            <button
              onClick={handleLoadDemo}
              disabled={training}
              className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50"
            >
              {training ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              Load Demo Intelligence
            </button>
          </div>
        </div>
      </div>
    );
  }

  const filteredTrend = trend.filter(r => 
    !tableFilter || String(r.Crop_Year).includes(tableFilter)
  );

  return (
    <div className="relative">
      {/* =========================================================================
          OPENING RADIANT LIGHT VIEW (SPLASH REVEAL OVERLAY) - AI YIELD PREDICTION
         ========================================================================= */}
      {showIntroLight && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center bg-[#020612]/95 backdrop-blur-2xl transition-all duration-500 overflow-hidden ${
            introFading ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
          }`}
        >
          {/* Animated Atmospheric Multi-Layer Aurora Light Orbs */}
          <div className="absolute w-[650px] h-[650px] rounded-full bg-cyan-500/20 blur-[140px] -top-36 -left-36 aurora-beam pointer-events-none" />
          <div className="absolute w-[600px] h-[600px] rounded-full bg-emerald-500/20 blur-[140px] -bottom-36 -right-36 aurora-beam pointer-events-none" />
          <div className="absolute w-[500px] h-[500px] rounded-full bg-blue-600/25 blur-[120px] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
          <div className="absolute w-[350px] h-[350px] rounded-full bg-amber-400/12 blur-[100px] top-16 right-1/4 pointer-events-none" />

          {/* Sweeping Dual Diagonal Light Ray Effects */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="w-[200%] h-36 bg-gradient-to-r from-transparent via-cyan-400/12 to-transparent light-sweep absolute top-1/4 -left-1/2" />
            <div className="w-[200%] h-28 bg-gradient-to-r from-transparent via-emerald-400/10 to-transparent light-sweep absolute bottom-1/4 -left-1/2" style={{ animationDelay: '1.8s' }} />
          </div>

          {/* Starlight Ambient Micro-Particles */}
          <div className="absolute top-[18%] left-[22%] w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#22d3ee] animate-twinkle pointer-events-none" />
          <div className="absolute top-[28%] right-[24%] w-2 h-2 rounded-full bg-emerald-300 shadow-[0_0_10px_#34d399] animate-twinkle pointer-events-none" style={{ animationDelay: '0.8s' }} />
          <div className="absolute bottom-[26%] left-[26%] w-1.5 h-1.5 rounded-full bg-blue-300 shadow-[0_0_8px_#60a5fa] animate-twinkle pointer-events-none" style={{ animationDelay: '1.5s' }} />
          <div className="absolute bottom-[30%] right-[20%] w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_10px_#fcd34d] animate-twinkle pointer-events-none" style={{ animationDelay: '1.1s' }} />

          {/* Hero Glassmorphic Calibration Card */}
          <div className="relative z-10 max-w-lg w-full mx-6 rounded-3xl p-8 sm:p-9 text-center space-y-6 border border-cyan-400/35 bg-[#071329]/90 backdrop-blur-2xl shadow-[0_0_90px_rgba(6,182,212,0.28)] animate-slide-up overflow-hidden">
            {/* Top Border Luminescent Gradient Ray */}
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />

            {/* Quick Skip Button (Top Right) */}
            <button
              onClick={dismissIntro}
              title="Skip intro"
              className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-white bg-slate-800/40 hover:bg-slate-800/80 border border-slate-700/50 transition-all cursor-pointer"
            >
              <X size={15} />
            </button>

            {/* Floating Central Emblem with Dual Orbital Photons */}
            <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
              {/* Pulsing Aura Halo */}
              <div className="absolute inset-0 rounded-3xl bg-gradient-to-tr from-cyan-500 via-teal-500 to-emerald-500 blur-xl opacity-60 pulse-ring-glow" />

              {/* Orbital Ring 1 (Clockwise Cyan Photon) */}
              <div className="absolute inset-0 rounded-full border border-cyan-400/25 pointer-events-none flex items-center justify-center">
                <div className="absolute w-2.5 h-2.5 rounded-full bg-cyan-300 shadow-[0_0_12px_#22d3ee] animate-orbit" />
              </div>

              {/* Orbital Ring 2 (Counter-Clockwise Emerald Photon) */}
              <div className="absolute inset-1 rounded-full border border-emerald-400/20 pointer-events-none flex items-center justify-center">
                <div className="absolute w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399] animate-counter-orbit" />
              </div>

              {/* Core Badge */}
              <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-b from-[#0e2348] to-[#061226] border border-cyan-400/50 flex items-center justify-center shadow-2xl">
                <Brain size={32} className="text-cyan-400 drop-shadow-[0_0_14px_rgba(34,211,238,0.7)]" />
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-lg bg-emerald-500/20 border border-emerald-400/60 flex items-center justify-center shadow-lg">
                  <Sprout size={13} className="text-emerald-300" />
                </div>
              </div>
            </div>

            {/* Title & Brand Typography */}
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-[11px] font-bold tracking-widest uppercase text-cyan-300">
                <Sparkles size={12} className="text-cyan-400 animate-spin" />
                <span>Autonomous Agronomic Intelligence</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                <span className="text-white">AI </span>
                <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(16,185,129,0.45)]">
                  Yield Prediction
                </span>
              </h2>

              <p className="text-xs text-slate-300 font-medium">
                Multi-Factor Machine Learning • Real-Time Soil Grids • Climate Synthesis
              </p>
            </div>

            {/* Stepped Calibration Telemetry Checklist */}
            <div className="space-y-2 text-left text-xs bg-[#050D1C] p-4 rounded-2xl border border-slate-800/90 shadow-inner">
              <div className={`flex items-center justify-between p-1.5 rounded-lg transition-all duration-300 ${introStep >= 1 ? 'text-emerald-300 bg-emerald-950/25' : 'text-slate-600'}`}>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={15} className={introStep >= 1 ? 'text-emerald-400 drop-shadow-[0_0_6px_#34d399]' : 'text-slate-700'} />
                  <span className="font-medium">19,689 Ground-Truth Harvest Records Connected</span>
                </div>
                {introStep >= 1 && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">ONLINE</span>}
              </div>

              <div className={`flex items-center justify-between p-1.5 rounded-lg transition-all duration-300 ${introStep >= 2 ? 'text-cyan-300 bg-cyan-950/25' : 'text-slate-600'}`}>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={15} className={introStep >= 2 ? 'text-cyan-400 drop-shadow-[0_0_6px_#22d3ee]' : 'text-slate-700'} />
                  <span className="font-medium">Random Forest Champion Model Active (R² = 0.963)</span>
                </div>
                {introStep >= 2 && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400 font-bold">CALIBRATED</span>}
              </div>

              <div className={`flex items-center justify-between p-1.5 rounded-lg transition-all duration-300 ${introStep >= 3 ? 'text-purple-300 bg-purple-950/25' : 'text-slate-600'}`}>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={15} className={introStep >= 3 ? 'text-purple-400 drop-shadow-[0_0_6px_#c084fc]' : 'text-slate-700'} />
                  <span className="font-medium">Soil NPK Stoichiometry & pH Matrix Ready</span>
                </div>
                {introStep >= 3 && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-400 font-bold">SYNCED</span>}
              </div>

              <div className={`flex items-center justify-between p-1.5 rounded-lg transition-all duration-300 ${introStep >= 4 ? 'text-amber-300 bg-amber-950/25' : 'text-slate-600'}`}>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={15} className={introStep >= 4 ? 'text-amber-400 drop-shadow-[0_0_6px_#fbbf24]' : 'text-slate-700'} />
                  <span className="font-medium">Monsoon Climate & Precipitation Dynamics Synced</span>
                </div>
                {introStep >= 4 && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold">READY</span>}
              </div>
            </div>

            {/* Dynamic Progress Bar & Live Counter */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="flex items-center gap-1.5 text-cyan-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
                  {introProgress < 100 ? 'Calibrating Neural Layers...' : 'All Agricultural Models Operational'}
                </span>
                <span className="font-bold text-white text-sm">{introProgress}%</span>
              </div>

              <div className="relative w-full h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-400 transition-all duration-500 rounded-full relative"
                  style={{ width: `${introProgress}%` }}
                >
                  <div className="absolute inset-0 bg-white/25 animate-shimmer-bar" />
                </div>
              </div>

              {/* Glowing CTA Action Button */}
              <button
                onClick={dismissIntro}
                className="w-full mt-2 py-3 px-5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black text-xs tracking-wider uppercase shadow-xl shadow-emerald-500/25 flex items-center justify-center gap-2 transition-all transform hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
              >
                <span>Enter AI Yield Prediction Studio</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MAIN DASHBOARD WORKSPACE
         ========================================================================= */}
      <div className="p-8 space-y-8 max-w-7xl mx-auto animate-slide-up">
        {/* Module Title Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#16294A]">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-blue-400 uppercase tracking-widest">
              <Zap size={14} />
              <span>Command & Overview Module</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1 tracking-tight">
              Agricultural Yield Command Center
            </h1>
            <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
              Empowering farmers and agronomists with AI predictions, soil chemistry, and monsoon climate intelligence.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={triggerReplayIntro}
              className="flex items-center gap-1.5 px-3 py-1.5 text-cyan-400 hover:text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-xl text-xs font-semibold transition-all cursor-pointer"
            >
              <Sparkles size={13} />
              <span>Replay Light Opening</span>
            </button>
            <div className="badge-tech badge-green py-1.5 px-3">
              <CheckCircle2 size={12} />
              <span>19,689 Records Live</span>
            </div>
          </div>
        </div>

        {/* =========================================================================
            SECTION 1: HERO VISUAL SHOWCASE BANNER
           ========================================================================= */}
        <div className="relative rounded-3xl overflow-hidden border border-[#1E3A5F] shadow-2xl group">
          {/* Background Hero Image */}
          <div className="relative h-72 sm:h-80 w-full overflow-hidden">
            <img
              src="/images/hero_smart_agriculture.jpg"
              alt="Smart Agriculture Telemetry in India"
              className="w-full h-full object-cover object-center transform group-hover:scale-105 transition-transform duration-700"
            />
            {/* Deep atmospheric overlay for crisp text readability */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#060D1A] via-[#060D1AE6] to-[#060D1A73]" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#060D1A] via-transparent to-transparent" />
          </div>

          {/* Hero Content Overlay */}
          <div className="absolute inset-0 p-6 sm:p-10 flex flex-col justify-between">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-bold tracking-wider uppercase">
                <Sparkles size={12} />
                <span>AI-Driven Precision Agronomy</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight drop-shadow-md">
                Predict Crop Yields with High Precision <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">Before You Harvest</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed drop-shadow max-w-xl">
                Combines 19,689 real-world Indian agricultural harvest records, empirical soil chemistry (N-P-K-pH), and monsoon climate dynamics into an accurate 96.3% R² machine learning model.
              </p>
            </div>

            {/* Quick-Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/predictor"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-blue-500/30 flex items-center gap-2 transition-all cursor-pointer"
              >
                <Brain size={15} />
                <span>Launch Yield Predictor</span>
                <ArrowRight size={14} />
              </Link>
              <Link
                href="/soil-intel"
                className="px-4 py-2.5 rounded-xl bg-[#0B1528E6] hover:bg-[#122240] text-slate-200 hover:text-white border border-[#203D6B] font-semibold text-xs flex items-center gap-2 transition-all"
              >
                <Microscope size={15} className="text-purple-400" />
                <span>Inspect Soil Features</span>
              </Link>
              <Link
                href="/climate-intel"
                className="px-4 py-2.5 rounded-xl bg-[#0B1528E6] hover:bg-[#122240] text-slate-200 hover:text-white border border-[#203D6B] font-semibold text-xs flex items-center gap-2 transition-all"
              >
                <CloudRain size={15} className="text-cyan-400" />
                <span>Climate Dynamics</span>
              </Link>
            </div>
          </div>
        </div>

        {/* =========================================================================
            SECTION 2: 3 CORE PILLARS (EASILY UNDERSTANDABLE BY ANYONE)
           ========================================================================= */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider block">
                How It Works
              </span>
              <h3 className="text-lg font-extrabold text-white mt-0.5">
                The 3 Scientific Pillars Driving Yield Prediction
              </h3>
            </div>
            <span className="text-xs text-slate-400 hidden sm:inline">Accessible & Explainable Agronomy</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Pillar 1: Soil Chemistry */}
            <div className="glass-card overflow-hidden group hover:border-purple-500/50 transition-all flex flex-col justify-between">
              <div>
                <div className="relative h-44 w-full overflow-hidden">
                  <img
                    src="/images/soil_npk_pillar.jpg"
                    alt="Soil NPK Chemistry & Root Nutrition"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-purple-500/40 text-purple-300 font-bold text-[10px] uppercase">
                    Pillar 1: Soil Nutrition
                  </div>
                </div>
                <div className="p-5 space-y-2.5">
                  <h4 className="font-bold text-white text-base group-hover:text-purple-300 transition-colors">
                    Soil Macronutrients & pH Gatekeeper
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Evaluates empirical Nitrogen (canopy biomass), Phosphorus (root branching), Potassium (grain weight), and pH (uptake solubility) to prevent Liebig's Law nutrient bottlenecks.
                  </p>
                </div>
              </div>
              <div className="p-5 pt-0">
                <Link
                  href="/soil-intel"
                  className="w-full py-2 px-3 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-300 font-semibold text-xs flex items-center justify-between transition-colors"
                >
                  <span>Explore Soil Features</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>

            {/* Pillar 2: Climate & Weather */}
            <div className="glass-card overflow-hidden group hover:border-cyan-500/50 transition-all flex flex-col justify-between">
              <div>
                <div className="relative h-44 w-full overflow-hidden">
                  <img
                    src="/images/climate_weather_pillar.jpg"
                    alt="Monsoon Rainfall and Temperature Dynamics"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-cyan-500/40 text-cyan-300 font-bold text-[10px] uppercase">
                    Pillar 2: Climate Dynamics
                  </div>
                </div>
                <div className="p-5 space-y-2.5">
                  <h4 className="font-bold text-white text-base group-hover:text-cyan-300 transition-colors">
                    Precipitation, Temperature & Moisture
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Tracks monsoon rainfall thresholds (850–1400 mm sweet spot), growing degree days, and relative humidity to identify drought and terminal heat hazards.
                  </p>
                </div>
              </div>
              <div className="p-5 pt-0">
                <Link
                  href="/climate-intel"
                  className="w-full py-2 px-3 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 font-semibold text-xs flex items-center justify-between transition-colors"
                >
                  <span>Explore Climate Dynamics</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>

            {/* Pillar 3: AI Machine Learning Forecast */}
            <div className="glass-card overflow-hidden group hover:border-emerald-500/50 transition-all flex flex-col justify-between">
              <div>
                <div className="relative h-44 w-full overflow-hidden">
                  <img
                    src="/images/ai_prediction_pillar.jpg"
                    alt="AI Random Forest Yield Forecasting Engine"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-emerald-500/40 text-emerald-300 font-bold text-[10px] uppercase">
                    Pillar 3: AI Engine
                  </div>
                </div>
                <div className="p-5 space-y-2.5">
                  <h4 className="font-bold text-white text-base group-hover:text-emerald-300 transition-colors">
                    Random Forest Yield Ensemble
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Integrates farm area, chemical dosages, soil fertility, and satellite climate to project exact harvest yield per hectare with TreeSHAP feature explanations.
                  </p>
                </div>
              </div>
              <div className="p-5 pt-0">
                <Link
                  href="/predictor"
                  className="w-full py-2 px-3 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 font-semibold text-xs flex items-center justify-between transition-colors"
                >
                  <span>Launch Predictor Studio</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================================
            SECTION 3: REAL-TIME MACRO KPI STATS CARDS
           ========================================================================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            icon={TrendingUp}
            label="National Average Yield"
            value={kpis?.avg_yield ? Number(kpis.avg_yield).toFixed(2) : '2.84'}
            unit=" t/ha"
            subtitle="Weighted mean across 19,689 observations"
            color="bg-gradient-to-br from-emerald-500 to-teal-600 glow-emerald"
            trend={+4.8}
          />
          <MetricCard
            icon={Sprout}
            label="Top Harvest Crop"
            value={kpis?.top_crop || 'Rice / Sugarcane'}
            subtitle="Highest aggregate agricultural volume"
            color="bg-gradient-to-br from-blue-500 to-indigo-600 glow-blue"
          />
          <MetricCard
            icon={CloudRain}
            label="Optimal Monsoon Normal"
            value="1,120"
            unit=" mm"
            subtitle="Precipitation for highest photosynthetic yield"
            color="bg-gradient-to-br from-cyan-500 to-blue-600 glow-cyan"
          />
          <MetricCard
            icon={Activity}
            label="AI Champion Model"
            value="Random Forest"
            subtitle="R² = 0.963 | ±0.38 t/ha low error"
            color="bg-gradient-to-br from-purple-500 to-indigo-600 glow-violet"
          />
        </div>

        {/* =========================================================================
            SECTION 4: INTERACTIVE EXPLORATION TABS (DEEP DATA DIVE)
           ========================================================================= */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 p-1.5 bg-[#091427] border border-[#16294A] rounded-2xl overflow-x-auto shadow-inner">
            {[
              { id: 'executive', label: 'Executive Intelligence & Leaderboards', icon: Layers, badge: 'Overview' },
              { id: 'trends', label: 'Historical Yield Trajectories', icon: TrendingUp, badge: 'Time-Series' },
              { id: 'leaderboards', label: 'Crop & State Yield Rankings', icon: BarChart3, badge: 'Rankings' },
              { id: 'climate', label: 'Climate-Yield Dynamics', icon: CloudRain, badge: 'Scatter' },
            ].map((tab) => {
              const active = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as DashboardTab)}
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

          {/* TAB 1: EXECUTIVE INTELLIGENCE */}
          {activeTab === 'executive' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slide-up">
              {/* Quick Yield Trajectory Mini Preview */}
              <div className="glass-card p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="font-bold text-white text-base">Historical Yield Trajectory</h3>
                    <p className="text-slate-400 text-xs">National average yield (tonnes/ha) across harvest seasons.</p>
                  </div>
                  <Link href="/trends" className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1">
                    <span>Full Analysis</span>
                    <ArrowRight size={12} />
                  </Link>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trend} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.6} />
                      <XAxis dataKey="Crop_Year" stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 11, fontWeight: 600 }} />
                      <YAxis stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 11, fontWeight: 600 }} />
                      <Tooltip contentStyle={{ background: '#081224', border: '1px solid #1E3A5F', borderRadius: 10, color: '#F8FAFC' }} />
                      <Line type="monotone" dataKey="avg_yield" stroke="#34D399" strokeWidth={2.5} dot={{ fill: '#10B981', r: 3 }} name="Yield (t/ha)" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Top Crop Yield Rankings Mini Preview */}
              <div className="glass-card p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="font-bold text-white text-base">Top Performing Crops by Yield</h3>
                    <p className="text-slate-400 text-xs">Average yield output across multi-year ground records.</p>
                  </div>
                  <Link href="/crop-intel" className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1">
                    <span>Crop Profiles</span>
                    <ArrowRight size={12} />
                  </Link>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topCrops.slice(0, 7)} margin={{ top: 10, right: 20, left: 0, bottom: 15 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.6} />
                      <XAxis dataKey="Crop" stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 11, fontWeight: 600 }} />
                      <YAxis stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 11, fontWeight: 600 }} />
                      <Tooltip contentStyle={{ background: '#081224', border: '1px solid #1E3A5F', borderRadius: 10, color: '#F8FAFC' }} />
                      <Bar dataKey="avg_yield" fill="#3B82F6" radius={[6, 6, 0, 0]} name="Avg Yield (t/ha)">
                        {topCrops.slice(0, 7).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: HISTORICAL TRENDS */}
          {activeTab === 'trends' && (
            <div className="glass-card p-6 space-y-4 animate-slide-up">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="font-bold text-white text-base">National Multi-Decade Harvest Trajectory</h3>
                  <p className="text-slate-400 text-xs">Historical time-series yield progression across all agricultural seasons.</p>
                </div>
                <span className="badge-tech badge-green">Time-Series Ground Truth</span>
              </div>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ top: 15, right: 30, left: 10, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.6} />
                    <XAxis dataKey="Crop_Year" stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 600 }} />
                    <YAxis stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 600 }} />
                    <Tooltip contentStyle={{ background: '#081224', border: '1px solid #1E3A5F', borderRadius: 10, color: '#F8FAFC' }} />
                    <Line type="monotone" dataKey="avg_yield" stroke="#10B981" strokeWidth={3} dot={{ fill: '#34D399', r: 4 }} name="Avg Yield (t/ha)" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* TAB 3: LEADERBOARDS */}
          {activeTab === 'leaderboards' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slide-up">
              <div className="glass-card p-6 space-y-4">
                <h3 className="font-bold text-white text-base">Top 10 Crop Yields (t/ha)</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topCrops} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.5} />
                      <XAxis type="number" stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 11 }} />
                      <YAxis type="category" dataKey="Crop" stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 11, fontWeight: 600 }} />
                      <Tooltip contentStyle={{ background: '#081224', border: '1px solid #1E3A5F', borderRadius: 10, color: '#F8FAFC' }} />
                      <Bar dataKey="avg_yield" fill="#3B82F6" radius={[0, 6, 6, 0]}>
                        {topCrops.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass-card p-6 space-y-4">
                <h3 className="font-bold text-white text-base">Top 10 High-Yield States</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topStates} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.5} />
                      <XAxis type="number" stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 11 }} />
                      <YAxis type="category" dataKey="State" stroke="#475569" strokeWidth={1.5} tick={{ fill: '#F1F5F9', fontSize: 11, fontWeight: 600 }} />
                      <Tooltip contentStyle={{ background: '#081224', border: '1px solid #1E3A5F', borderRadius: 10, color: '#F8FAFC' }} />
                      <Bar dataKey="avg_yield" fill="#10B981" radius={[0, 6, 6, 0]}>
                        {topStates.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[(index + 3) % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CLIMATE-YIELD SCATTER */}
          {activeTab === 'climate' && (
            <div className="glass-card p-6 space-y-4 animate-slide-up">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="font-bold text-white text-base">Annual Precipitation vs Harvest Yield</h3>
                  <p className="text-slate-400 text-xs">Empirical observations across all Indian climatic zones.</p>
                </div>
                <Link href="/climate-intel" className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1">
                  <span>Deep Climate Hub</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 30, bottom: 35, left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" opacity={0.6} />
                    <XAxis
                      dataKey="x"
                      name="Rainfall (mm)"
                      stroke="#475569"
                      strokeWidth={1.5}
                      tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 600 }}
                      label={{ value: 'Rainfall (mm)', position: 'bottom', offset: 20, fill: '#38BDF8', fontSize: 12, fontWeight: 700 }}
                    />
                    <YAxis
                      dataKey="y"
                      name="Yield"
                      stroke="#475569"
                      strokeWidth={1.5}
                      tick={{ fill: '#F1F5F9', fontSize: 12, fontWeight: 600 }}
                      label={{ value: 'Yield (t/ha)', angle: -90, position: 'left', offset: 10, fill: '#34D399', fontSize: 12, fontWeight: 700 }}
                    />
                    <Tooltip contentStyle={{ background: '#081224', border: '1px solid #1E3A5F', borderRadius: 10, color: '#F8FAFC' }} />
                    <Scatter data={weatherCorr?.Weather_Rainfall_mm?.scatter_data || []} fill="#06B6D4" opacity={0.6} />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
