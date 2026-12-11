'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { dataAPI } from '@/lib/api';
import { useAppStore } from '@/lib/store';
import {
  LayoutDashboard, Brain, Leaf, MapPin, Microscope, Cloud,
  TrendingUp, GitCompare, FlaskConical, Sprout,
  Activity, ChevronLeft, ChevronRight,
  Loader2, CheckCircle, AlertCircle, Zap, Search, ChevronDown
} from 'lucide-react';

interface NavItem {
  href: string;
  icon: any;
  label: string;
  badge?: string;
  badgeColor?: string;
}

interface NavGroup {
  id: string;
  name: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    name: 'Command Center',
    items: [
      { href: '/', icon: LayoutDashboard, label: 'Overview Dashboard', badge: 'Live', badgeColor: 'badge-green' },
    ]
  },
  {
    id: 'ai-studio',
    name: 'AI Yield Studio',
    items: [
      { href: '/predictor', icon: Brain, label: 'Yield Predictor & SHAP', badge: 'Core', badgeColor: 'badge-blue' },
      { href: '/optimization', icon: FlaskConical, label: 'Input Optimization Lab' },
      { href: '/suitability', icon: Sprout, label: 'Crop Suitability Matrix' },
    ]
  },
  {
    id: 'soil-features',
    name: 'Soil Features & Yield Linkage',
    items: [
      { href: '/soil-intel', icon: Microscope, label: 'Soil Features & Yield (NPK/pH)', badge: 'Key Driver', badgeColor: 'badge-violet' },
      { href: '/climate-intel', icon: Cloud, label: 'Climate & Rainfall Dynamics' },
      { href: '/crop-intel', icon: Leaf, label: 'Crop Yield Profiles' },
      { href: '/state-intel', icon: MapPin, label: 'State Agronomy Analysis' },
    ]
  },
  {
    id: 'historical-benchmarks',
    name: 'Historical Benchmarks & Accuracy',
    items: [
      { href: '/model-lab', icon: Activity, label: 'Model Benchmark & Accuracy', badge: 'R² 0.96', badgeColor: 'badge-green' },
      { href: '/trends', icon: TrendingUp, label: 'Historical Yield Trends' },
      { href: '/comparison', icon: GitCompare, label: 'Multi-Crop Comparison' },
    ]
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [search, setSearch] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'overview': true,
    'ai-studio': true,
    'soil-features': true,
    'historical-benchmarks': true,
  });

  const { dataLoaded, isTraining, progress, setDataStatus } = useAppStore();

  useEffect(() => {
    const poll = async () => {
      try {
        const r = await dataAPI.status();
        const d = r.data;
        setDataStatus(d.data_loaded, d.is_training, d.training_progress, !!d.best_model);
      } catch {}
    };
    poll();
    const id = setInterval(poll, 4000);
    return () => clearInterval(id);
  }, [setDataStatus]);

  const toggleGroup = (id: string) => {
    setOpenGroups(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const statusText = isTraining ? progress : dataLoaded ? 'Engine Online' : 'No Data';

  // Filter items by search query if any
  const filteredGroups = NAV_GROUPS.map(grp => ({
    ...grp,
    items: grp.items.filter(item => 
      !search || item.label.toLowerCase().includes(search.toLowerCase())
    )
  })).filter(grp => grp.items.length > 0);

  return (
    <aside
      className={`flex flex-col h-screen transition-all duration-300 ${
        collapsed ? 'w-16' : 'w-72'
      } bg-[#060D1A] border-r border-[#16294A] flex-shrink-0 select-none shadow-2xl relative z-30`}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between p-4 border-b border-[#16294A]/80">
        <Link href="/" className="flex items-center gap-3 overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-emerald-400 p-[1px] shadow-lg shadow-blue-500/20 flex-shrink-0">
            <div className="w-full h-full bg-[#060D1A] rounded-xl flex items-center justify-center">
              <Zap size={18} className="text-emerald-400" />
            </div>
          </div>
          {!collapsed && (
            <div>
              <div className="font-extrabold text-sm tracking-tight text-white flex items-center gap-1.5">
                <span>AgriIntelligence</span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">AI</span>
              </div>
              <div className="text-[10.5px] text-slate-400 font-medium">Predictive Yield Platform</div>
            </div>
          )}
        </Link>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Search Input when expanded */}
      {!collapsed && (
        <div className="p-3 border-b border-[#16294A]/50">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-2.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search modules..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#0B1528] border border-[#1E3A5F]/60 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
        </div>
      )}

      {/* Nav Content */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {filteredGroups.map((group) => {
          const isOpen = openGroups[group.id] !== false || !!search;
          return (
            <div key={group.id} className="space-y-1">
              {!collapsed && (
                <button
                  onClick={() => toggleGroup(group.id)}
                  className="w-full flex items-center justify-between px-2.5 py-1 text-[10.5px] font-bold text-slate-400 hover:text-slate-200 uppercase tracking-wider transition-colors text-left"
                >
                  <span>{group.name}</span>
                  <ChevronDown
                    size={12}
                    className={`transition-transform duration-200 ${isOpen ? '' : '-rotate-90'}`}
                  />
                </button>
              )}

              {(isOpen || collapsed) && (
                <div className="space-y-0.5">
                  {group.items.map(({ href, icon: Icon, label, badge, badgeColor }) => {
                    const active = pathname === href;
                    return (
                      <Link
                        key={href}
                        href={href}
                        className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-150 ${
                          active
                            ? 'bg-gradient-to-r from-blue-600/20 via-blue-500/15 to-transparent text-blue-300 border-l-2 border-blue-400 font-semibold'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                        }`}
                        title={collapsed ? label : undefined}
                      >
                        <Icon
                          size={16}
                          className={`flex-shrink-0 transition-colors ${
                            active ? 'text-blue-400' : 'text-slate-400'
                          }`}
                        />
                        {!collapsed && (
                          <div className="flex-1 flex items-center justify-between overflow-hidden">
                            <span className="truncate">{label}</span>
                            {badge && (
                              <span className={`badge-tech ${badgeColor || 'badge-blue'} ml-1.5`}>
                                {badge}
                              </span>
                            )}
                          </div>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* System Telemetry Footer */}
      {!collapsed && (
        <div className="p-3 border-t border-[#16294A] bg-[#050A14]/70">
          <div className="flex items-center justify-between p-2 rounded-xl bg-[#091324] border border-[#1E3A5F]/60">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${isTraining ? 'bg-amber-400 animate-spin' : dataLoaded ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-slate-200">{statusText}</span>
                <span className="text-[9.5px] text-slate-500 font-mono">127.0.0.1:8000</span>
              </div>
            </div>
            <div className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 text-[10px] font-mono border border-blue-500/20">
              v1.0
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
