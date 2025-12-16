'use client';

import { useEffect, useState } from 'react';
import { Users, FileText, CheckCircle, TrendingUp, Star, Link2 } from 'lucide-react';
import AdminLayout from '@/components/AdminLayout';
import api from '@/lib/api';

interface Stats {
  userCount: number;
  activeUserCount: number;
  idolCount: number;
  subscriptionCount: number;
  postCount: number;
  checkinCount: number;
  todayCheckinCount: number;
}

interface ChartData {
  date: string;
  count: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [checkinData, setCheckinData] = useState<ChartData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, checkinRes] = await Promise.all([
        api.get('/stats/overview'),
        api.get('/stats/checkins?days=7'),
      ]);
      setStats(statsRes.data);
      setCheckinData(checkinRes.data.data);
    } catch (error) {
      console.error('Fetch stats error:', error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = stats ? [
    { label: '总用户数', value: stats.userCount.toLocaleString(), change: `${stats.activeUserCount} 活跃`, icon: Users, color: 'text-blue-600', bg: 'bg-blue-100' },
    { label: '微博动态', value: stats.postCount.toLocaleString(), change: '已抓取', icon: FileText, color: 'text-fan-600', bg: 'bg-fan-100' },
    { label: '今日签到', value: stats.todayCheckinCount.toLocaleString(), change: `累计 ${stats.checkinCount}`, icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-100' },
    { label: '订阅数', value: stats.subscriptionCount.toLocaleString(), change: `${stats.idolCount} 爱豆`, icon: Star, color: 'text-violet-600', bg: 'bg-violet-100' },
  ] : [];

  const maxCount = Math.max(...checkinData.map(d => d.count), 1);

  return (
    <AdminLayout>
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">数据概览</h2>
          <p className="text-slate-500">欢迎回来，管理员</p>
        </div>

        {loading ? (
          <div className="text-center py-12 text-slate-500">加载中...</div>
        ) : (
          <>
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {statCards.map((stat) => (
                <div key={stat.label} className="bg-white/70 backdrop-blur-xl p-6 rounded-2xl border border-white/60 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <div className={`p-3 rounded-xl ${stat.bg}`}>
                      <stat.icon size={24} className={stat.color} />
                    </div>
                    <span className="text-slate-500 text-sm bg-slate-50 px-2 py-1 rounded-lg">
                      {stat.change}
                    </span>
                  </div>
                  <h3 className="text-slate-500 text-sm font-medium">{stat.label}</h3>
                  <p className="text-3xl font-bold text-slate-800 mt-1">{stat.value}</p>
                </div>
              ))}
            </div>

            {/* Activity Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white/70 backdrop-blur-xl p-6 rounded-2xl border border-white/60 shadow-sm">
                <h3 className="text-lg font-bold text-slate-800 mb-6">签到趋势 (近7天)</h3>
                <div className="h-64 flex items-end justify-between gap-2">
                  {checkinData.map((item, i) => (
                    <div key={i} className="w-full flex flex-col items-center gap-2 group cursor-pointer">
                      <div
                        className="w-full bg-gradient-to-t from-fan-500 to-violet-500 rounded-t-lg opacity-80 group-hover:opacity-100 transition-all relative"
                        style={{ height: `${(item.count / maxCount) * 100}%`, minHeight: '4px' }}
                      >
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-xs py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                          {item.count}
                        </div>
                      </div>
                      <span className="text-xs text-slate-400 font-medium">
                        {new Date(item.date).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white/70 backdrop-blur-xl p-6 rounded-2xl border border-white/60 shadow-sm">
                <h3 className="text-lg font-bold text-slate-800 mb-4">快捷操作</h3>
                <div className="space-y-3">
                  <a href="/users" className="flex items-center gap-3 p-3 hover:bg-white/50 rounded-xl transition-colors">
                    <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                    <div>
                      <p className="text-sm font-medium text-slate-700">用户管理</p>
                      <p className="text-xs text-slate-400">查看和管理用户</p>
                    </div>
                  </a>
                  <a href="/settings" className="flex items-center gap-3 p-3 hover:bg-white/50 rounded-xl transition-colors">
                    <div className="w-2 h-2 rounded-full bg-fan-500"></div>
                    <div>
                      <p className="text-sm font-medium text-slate-700">系统配置</p>
                      <p className="text-xs text-slate-400">爬虫和推送设置</p>
                    </div>
                  </a>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
