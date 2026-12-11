'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { dataAPI } from '@/lib/api';
import { useAppStore } from '@/lib/store';
import {
  LayoutDashboard, Brain, Leaf, TrendingUp, FlaskConical,
  Activity, Microscope, Sparkles, ChevronRight, CheckCircle2,
  AlertCircle, Loader2, ExternalLink
} from 'lucide-react';

export const MODULE_GROUPS = [
  {
    id: 'overview',
    label: 'Command Center',
    icon: LayoutDashboard,
    rootHref: '/',
    routes: ['/'],
    subTabs: [
      { href: '/', label: 'Yield KPI Overview' },
    ]
  },
  {
    id: 'ai-studio',
    label: 'AI Yield Studio',
    icon: Brain,
    rootHref: '/predictor',
    routes: ['/predictor', '/optimization', '/suitability'],
    subTabs: [
      { href: '/predictor', label: 'Yield Predictor & Explainer' },
      { href: '/optimization', label: 'Input Optimization Lab' },
      { href: '/suitability', label: 'Crop Suitability Matrix' },
    ]
  },
  {
    id: 'soil-features',
    label: 'Soil Features & Yield Linkage',
    icon: Microscope,
    rootHref: '/soil-intel',
    routes: ['/soil-intel', '/climate-intel', '/crop-intel', '/state-intel'],
    subTabs: [
      { href: '/soil-intel', label: 'Soil Features Linked to Yield (NPK & pH)' },
      { href: '/climate-intel', label: 'Climate & Rainfall Dynamics' },
      { href: '/crop-intel', label: 'Crop Yield Profiles' },
      { href: '/state-intel', label: 'State Agronomy' },
    ]
  },
  {
    id: 'historical-benchmarks',
    label: 'Historical Benchmarks & Accuracy',
    icon: Activity,
    rootHref: '/model-lab',
    routes: ['/model-lab', '/trends', '/comparison'],
    subTabs: [
      { href: '/model-lab', label: 'Model Benchmark & Accuracy (R² 0.96)' },
      { href: '/trends', label: 'Historical Yield Trends' },
      { href: '/comparison', label: 'Multi-Crop Comparison' },
    ]
  },
];

export default function TopNav() {
  const pathname = usePathname();
  const { dataLoaded, isTraining, progress, setDataStatus } = useAppStore();
  const [stats, setStats] = useState<any>({ records: 19689, model: 'Random Forest' });

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const r = await dataAPI.status();
        const d = r.data;
        setDataStatus(d.data_loaded, d.is_training, d.training_progress, !!d.best_model);
        if (d.integrated_records || d.best_model) {
          setStats({
            records: d.integrated_records || 19689,
            model: d.best_model || 'Random Forest',
          });
        }
      } catch {}
    };
    fetchStatus();
    const id = setInterval(fetchStatus, 4000);
    return () => clearInterval(id);
  }, [setDataStatus]);

  // Determine active module
  const activeModule = MODULE_GROUPS.find(m => 
    m.routes.some(r => r === '/' ? pathname === '/' : pathname.startsWith(r))
  ) || MODULE_GROUPS[0];

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-[#1E3A5F]/70 shadow-xl">
      {/* Top tier: Brand, Module Switcher & Telemetry */}
      <div className="flex items-center justify-between px-6 py-2.5 gap-4">
        {/* Module Switcher Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {MODULE_GROUPS.map(mod => {
            const isCurrent = mod.id === activeModule.id;
            const Icon = mod.icon;
            return (
              <Link
                key={mod.id}
                href={mod.rootHref}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
                  isCurrent
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25 ring-1 ring-white/20'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                }`}
              >
                <Icon size={14} className={isCurrent ? 'text-white' : 'text-slate-400'} />
                <span>{mod.label}</span>
                {isCurrent && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
                )}
              </Link>
            );
          })}
        </div>

        {/* Right side telemetry & quick actions */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="hidden lg:flex items-center gap-2 bg-[#0A1628] border border-[#1E3A5F] rounded-lg px-2.5 py-1 text-xs">
            {isTraining ? (
              <>
                <Loader2 size={13} className="animate-spin text-amber-400" />
                <span className="text-amber-300 font-medium capitalize">{progress}</span>
              </>
            ) : dataLoaded ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span className="text-slate-300 font-mono text-[11px]">
                  {stats.records.toLocaleString()} rows · <span className="text-blue-400">{stats.model}</span>
                </span>
              </>
            ) : (
              <>
                <AlertCircle size={13} className="text-rose-400" />
                <span className="text-rose-400">Disconnected</span>
              </>
            )}
          </div>

          <a
            href={`${(process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000').replace(/\/+$/, '')}/docs`}
            target="_blank"
            rel="noreferrer"
            className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-blue-400 bg-slate-900/60 border border-slate-700/50 px-2.5 py-1 rounded-lg transition-colors"
          >
            <span>API Docs</span>
            <ExternalLink size={11} />
          </a>
        </div>
      </div>

      {/* Second tier: Sub-tabs for the active module */}
      {activeModule.subTabs && activeModule.subTabs.length > 1 && (
        <div className="flex items-center gap-2 px-6 py-2 bg-[#060D1A]/95 border-t border-[#16294A]">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-2 flex items-center gap-1">
            <span>{activeModule.label}</span>
            <ChevronRight size={12} />
          </span>
          <div className="flex items-center gap-2 overflow-x-auto">
            {activeModule.subTabs.map(sub => {
              const active = pathname === sub.href;
              return (
                <Link
                  key={sub.href}
                  href={sub.href}
                  className={`sub-tab-btn ${
                    active ? 'sub-tab-btn-active' : 'sub-tab-btn-inactive'
                  }`}
                >
                  {sub.label}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
