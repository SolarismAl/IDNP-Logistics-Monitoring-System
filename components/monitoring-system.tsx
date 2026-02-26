'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import { 
  LayoutDashboard, 
  FileText, 
  TrendingUp, 
  AlertCircle, 
  Clock, 
  ArrowUpRight, 
  ArrowDownRight,
  Plus,
  ArrowRightLeft
} from 'lucide-react';
import { format } from 'date-fns';
import { cn, formatCurrency, calculateDaysOverdue, getAgingRemarks } from '@/lib/utils';
import ARModule, { ARRecord } from './ar-module';
import APModule, { APRecord } from './ap-module';
import ReportsModule from './reports-module';
import { fetchARRecords, fetchAPRecords, saveARRecord, deleteARRecord, saveAPRecord, deleteAPRecord } from '@/lib/db';
import { useToast } from '@/context/toast-context';

export default function MonitoringSystem() {
  const { showToast } = useToast();
  const [view, setView] = useState<'dashboard' | 'ar' | 'ap' | 'reports'>('dashboard');
  const [arRecords, setArRecords] = useState<ARRecord[]>([]);
  const [apRecords, setApRecords] = useState<APRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [ar, ap] = await Promise.all([
          fetchARRecords(),
          fetchAPRecords()
        ]);
        setArRecords(ar);
        setApRecords(ap);
      } catch (error: any) {
        console.error('Failed to load data:', error);
        showToast('Failed to load data from database', 'error');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [showToast]);

  const handleARUpdate = async (records: ARRecord[]) => {
    // This is a naive approach where we just update the local state.
    // In a real app, we would call saveARRecord or deleteARRecord for the specific record.
    // For now, we'll just update the local state to keep the UI responsive,
    // but the actual DB calls will be handled inside ARModule.
    setArRecords(records);
  };

  const handleAPUpdate = async (records: APRecord[]) => {
    setApRecords(records);
  };

  const stats = useMemo(() => {
    const totalAR_PHP = arRecords.filter(r => r.currency === 'PHP').reduce((sum, t) => sum + t.balanceDue, 0);
    const totalAR_USD = arRecords.filter(r => r.currency === 'USD').reduce((sum, t) => sum + t.balanceDue, 0);
    
    const totalAP_PHP = apRecords.filter(t => t.status !== 'Paid' && t.currency === 'PHP').reduce((sum, t) => sum + t.amount, 0);
    const totalAP_USD = apRecords.filter(t => t.status !== 'Paid' && t.currency === 'USD').reduce((sum, t) => sum + t.amount, 0);
    
    const pendingAR_PHP = arRecords.filter(t => t.currency === 'PHP' && (t.paymentStatus === 'Pending' || t.paymentStatus === 'Partially Paid')).reduce((sum, t) => sum + t.balanceDue, 0);
    const pendingAR_USD = arRecords.filter(t => t.currency === 'USD' && (t.paymentStatus === 'Pending' || t.paymentStatus === 'Partially Paid')).reduce((sum, t) => sum + t.balanceDue, 0);
    const pendingAP_PHP = apRecords.filter(t => t.currency === 'PHP' && t.status === 'Pending').reduce((sum, t) => sum + t.amount, 0);
    const pendingAP_USD = apRecords.filter(t => t.currency === 'USD' && t.status === 'Pending').reduce((sum, t) => sum + t.amount, 0);

    const overdueAR_PHP = arRecords.filter(t => t.currency === 'PHP' && t.paymentStatus === 'Overdue').reduce((sum, t) => sum + t.balanceDue, 0);
    const overdueAR_USD = arRecords.filter(t => t.currency === 'USD' && t.paymentStatus === 'Overdue').reduce((sum, t) => sum + t.balanceDue, 0);
    const overdueAP_PHP = apRecords.filter(t => t.currency === 'PHP' && (t.status === 'Overdue' || (calculateDaysOverdue(t.dueDate) > 0 && t.status !== 'Paid'))).reduce((sum, t) => sum + t.amount, 0);
    const overdueAP_USD = apRecords.filter(t => t.currency === 'USD' && (t.status === 'Overdue' || (calculateDaysOverdue(t.dueDate) > 0 && t.status !== 'Paid'))).reduce((sum, t) => sum + t.amount, 0);

    const agingBuckets = {
      'Current': 0,
      '1-30 Days': 0,
      '31-60 Days': 0,
      '61-90 Days': 0,
      '90+ Days': 0,
    };

    arRecords.filter(t => t.paymentStatus !== 'Paid' && t.paymentStatus !== 'Cancelled' && t.currency === 'PHP').forEach(t => {
      const days = calculateDaysOverdue(t.dueDate);
      const bucket = getAgingRemarks(days);
      agingBuckets[bucket as keyof typeof agingBuckets] += t.balanceDue;
    });

    const agingChartData = Object.entries(agingBuckets).map(([name, value]) => ({ name, value }));

    return { 
      totalAR_PHP, totalAR_USD, 
      totalAP_PHP, totalAP_USD, 
      pending_PHP: pendingAR_PHP + pendingAP_PHP,
      pending_USD: pendingAR_USD + pendingAP_USD,
      overdue_PHP: overdueAR_PHP + overdueAP_PHP,
      overdue_USD: overdueAR_USD + overdueAP_USD,
      agingChartData 
    };
  }, [arRecords, apRecords]);

  // Combine for recent activity
  const recentActivity = useMemo(() => {
    const ar = arRecords.map(r => ({ id: r.id, type: 'AR', client: r.customerName, invoiceNumber: r.invoiceNo, amount: r.balanceDue, status: r.paymentStatus, date: r.invoiceDateReceived, currency: r.currency }));
    const ap = apRecords.map(r => ({ id: r.id, type: 'AP', client: r.supplierName, invoiceNumber: r.referenceNo, amount: r.amount, status: r.status, date: r.dueDate, currency: r.currency }));
    return [...ar, ...ap].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 6);
  }, [arRecords, apRecords]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f9fa]">
      {/* Top Header & Navigation */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10">
          <div className="flex flex-col md:flex-row justify-between items-center py-6 gap-6">
            <div className="flex items-center gap-4">
              <div className="flex items-center justify-center">
                <img src="/logo.png" alt="IDnP Global Logistics Inc." className="h-16 object-contain" onError={(e) => {
                  // Fallback if logo.png is not found
                  e.currentTarget.style.display = 'none';
                  e.currentTarget.nextElementSibling?.classList.remove('hidden');
                }} />
                <div className="hidden flex items-center gap-4">
                  <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center text-white font-black text-2xl shadow-xl shadow-slate-900/20">ID</div>
                  <div>
                    <h1 className="text-lg font-black tracking-tight text-slate-900 leading-none">IDnP GLOBAL LOGISTICS INC.</h1>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Monitoring System</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 bg-slate-50 p-1.5 rounded-2xl border border-slate-200">
              <div className="px-4 py-1.5 text-right">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Total A/R</p>
                <div className="flex flex-col">
                  <p className="text-sm font-black text-emerald-600">{formatCurrency(stats.totalAR_PHP, 'PHP')}</p>
                  <p className="text-[10px] font-bold text-emerald-500">{formatCurrency(stats.totalAR_USD, 'USD')}</p>
                </div>
              </div>
              <div className="w-[1px] h-8 bg-slate-200" />
              <div className="px-4 py-1.5 text-right">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Total A/P</p>
                <div className="flex flex-col">
                  <p className="text-sm font-black text-rose-600">{formatCurrency(stats.totalAP_PHP, 'PHP')}</p>
                  <p className="text-[10px] font-bold text-rose-500">{formatCurrency(stats.totalAP_USD, 'USD')}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Tab Navigation */}
          <nav className="flex gap-1 pb-0">
            <TabButton 
              active={view === 'dashboard'} 
              onClick={() => setView('dashboard')} 
              icon={<LayoutDashboard size={18} />} 
              label="Dashboard" 
            />
            <TabButton 
              active={view === 'ar'} 
              onClick={() => setView('ar')} 
              icon={<ArrowRightLeft size={18} />} 
              label="Receivables" 
            />
            <TabButton 
              active={view === 'ap'} 
              onClick={() => setView('ap')} 
              icon={<FileText size={18} />} 
              label="Payables" 
            />
            <TabButton 
              active={view === 'reports'} 
              onClick={() => setView('reports')} 
              icon={<FileText size={18} />} 
              label="Reports" 
            />
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        <div className="p-6 lg:p-10 max-w-[1400px] mx-auto space-y-10">
          {/* View Title */}
          <div className="flex justify-between items-end">
            <div>
              <h2 className="text-2xl font-black tracking-tight text-slate-900">
                {view === 'dashboard' && 'Executive Overview'}
                {view === 'ar' && 'Accounts Receivable'}
                {view === 'ap' && 'Accounts Payable'}
                {view === 'reports' && 'Financial Reports'}
              </h2>
              <p className="text-slate-500 text-sm font-medium mt-1">{format(new Date(), 'EEEE, MMMM do, yyyy')}</p>
            </div>
            
            <div className="hidden md:flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Live Monitoring</span>
            </div>
          </div>

          {view === 'dashboard' && (
            <>
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-900 rounded-full animate-spin" />
                </div>
              ) : (
                <>
                  {/* Dashboard Stats */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard 
                  title="Receivables" 
                  valuePHP={stats.totalAR_PHP} 
                  valueUSD={stats.totalAR_USD}
                  icon={<TrendingUp className="text-emerald-600" />} 
                  trend="+2.4%" 
                  trendType="up"
                />
                <StatCard 
                  title="Payables" 
                  valuePHP={stats.totalAP_PHP} 
                  valueUSD={stats.totalAP_USD}
                  icon={<ArrowDownRight className="text-rose-600" />} 
                  trend="-1.2%" 
                  trendType="down"
                />
                <StatCard 
                  title="Pending" 
                  valuePHP={stats.pending_PHP} 
                  valueUSD={stats.pending_USD}
                  icon={<Clock className="text-amber-600" />} 
                />
                <StatCard 
                  title="Overdue" 
                  valuePHP={stats.overdue_PHP} 
                  valueUSD={stats.overdue_USD}
                  icon={<AlertCircle className="text-rose-600" />} 
                  isAlert
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Aging Summary Chart */}
                <div className="lg:col-span-1 bg-white p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col">
                  <div className="flex justify-between items-center mb-8">
                    <h3 className="text-lg font-black text-slate-900">A/R Aging Summary</h3>
                    <span className="text-[10px] font-black bg-slate-100 px-2 py-1 rounded text-slate-500 uppercase tracking-widest">PHP</span>
                  </div>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.agingChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis 
                          dataKey="name" 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
                        />
                        <YAxis 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
                          tickFormatter={(val) => `₱${val / 1000}k`}
                        />
                        <Tooltip 
                          cursor={{ fill: '#f8fafc' }}
                          contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}
                          formatter={(value: any) => [formatCurrency(Number(value || 0)), 'Amount']}
                        />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={40}>
                          {stats.agingChartData.map((entry, index) => (
                            <Cell 
                              key={`cell-${index}`} 
                              fill={index === 0 ? '#10b981' : index === 4 ? '#ef4444' : '#6366f1'} 
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-8 space-y-4">
                    {stats.agingChartData.map((item, i) => (
                      <div key={i} className="flex justify-between items-center group cursor-default">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-2 h-2 rounded-full",
                            i === 0 ? "bg-emerald-500" : i === 4 ? "bg-rose-500" : "bg-indigo-500"
                          )} />
                          <span className="text-sm font-bold text-slate-500 group-hover:text-slate-900 transition-colors">{item.name}</span>
                        </div>
                        <span className="font-black text-slate-900">{formatCurrency(item.value)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Activity / Quick Ledger */}
                <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                  <div className="p-8 border-b border-slate-100 flex justify-between items-center">
                    <h3 className="text-lg font-black text-slate-900">Recent Transactions</h3>
                    <button 
                      onClick={() => setView('ar')}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                    >
                      View All <ArrowUpRight size={14} />
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50/50 border-b border-slate-100">
                          <th className="px-8 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Entity</th>
                          <th className="px-8 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Invoice</th>
                          <th className="px-8 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Status</th>
                          <th className="px-8 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recentActivity.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-8 py-5">
                              <div className="flex items-center gap-3">
                                <div className={cn(
                                  "w-8 h-8 rounded-xl flex items-center justify-center text-[10px] font-black",
                                  item.type === 'AR' ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                                )}>
                                  {item.type}
                                </div>
                                <span className="font-bold text-slate-900">{item.client}</span>
                              </div>
                            </td>
                            <td className="px-8 py-5 text-sm text-slate-500 font-mono">{item.invoiceNumber}</td>
                            <td className="px-8 py-5">
                              <span className={cn(
                                "px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest",
                                item.status === 'Paid' && "bg-emerald-100 text-emerald-700",
                                item.status === 'Pending' && "bg-amber-100 text-amber-700",
                                item.status === 'Overdue' && "bg-rose-100 text-rose-700",
                                item.status === 'Partially Paid' && "bg-indigo-100 text-indigo-700"
                              )}>
                                {item.status}
                              </span>
                            </td>
                            <td className="px-8 py-5 text-right">
                              <span className={cn(
                                "font-black font-mono",
                                item.type === 'AR' ? "text-emerald-600" : "text-rose-600"
                              )}>
                                {formatCurrency(item.amount, (item as any).currency || 'PHP')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
                </>
              )}
            </>
          )}

          {view === 'ar' && <ARModule records={arRecords} onUpdate={handleARUpdate} />}
          
          {view === 'ap' && <APModule records={apRecords} onUpdate={handleAPUpdate} />}

          {view === 'reports' && <ReportsModule arRecords={arRecords} apRecords={apRecords} />}
        </div>
      </main>
    </div>
  );
}

function TabButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-6 py-4 font-bold text-sm transition-all relative",
        active 
          ? "text-slate-900" 
          : "text-slate-400 hover:text-slate-600"
      )}
    >
      {icon}
      {label}
      {active && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-900 rounded-t-full" />
      )}
    </button>
  );
}

function StatCard({ 
  title, 
  valuePHP,
  valueUSD, 
  icon, 
  trend, 
  trendType, 
  isAlert 
}: { 
  title: string; 
  valuePHP: number;
  valueUSD: number; 
  icon: React.ReactNode; 
  trend?: string; 
  trendType?: 'up' | 'down';
  isAlert?: boolean;
}) {
  return (
    <div className={cn(
      "bg-white p-8 rounded-3xl border shadow-sm transition-all hover:shadow-md group",
      isAlert ? "border-rose-200 bg-rose-50/30" : "border-slate-200"
    )}>
      <div className="flex justify-between items-start mb-6">
        <div className={cn(
          "p-3 rounded-2xl transition-transform group-hover:scale-110",
          isAlert ? "bg-rose-100" : "bg-slate-100"
        )}>
          {icon}
        </div>
        {trend && (
          <span className={cn(
            "text-[10px] font-black flex items-center gap-1 px-2 py-1 rounded-lg uppercase tracking-widest",
            trendType === 'up' ? "text-emerald-600 bg-emerald-50" : "text-rose-600 bg-rose-50"
          )}>
            {trendType === 'up' ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {trend}
          </span>
        )}
      </div>
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">{title}</p>
        <div className="space-y-1">
          <h3 className={cn(
            "text-2xl font-black tracking-tight",
            isAlert ? "text-rose-600" : "text-slate-900"
          )}>
            {formatCurrency(valuePHP, 'PHP')}
          </h3>
          <p className={cn(
            "text-sm font-bold",
            isAlert ? "text-rose-400" : "text-slate-400"
          )}>
            {formatCurrency(valueUSD, 'USD')}
          </p>
        </div>
      </div>
    </div>
  );
}
