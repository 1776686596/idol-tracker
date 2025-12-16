'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/api';

interface BindStatus {
  bound: boolean;
  weibo_uid?: string;
  weibo_name?: string;
}

interface CheckinRecord {
  topic_title: string;
  status: string;
  message: string;
}

interface CheckinResult {
  success: boolean;
  message?: string;
  results?: {
    total: number;
    success: number;
    alreadyCheckin: number;
    failed: number;
    details: CheckinRecord[];
  };
}

export default function CheckinPage() {
  const router = useRouter();
  const [bindStatus, setBindStatus] = useState<BindStatus | null>(null);
  const [todayRecords, setTodayRecords] = useState<CheckinRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkinLoading, setCheckinLoading] = useState(false);
  const [lastResult, setLastResult] = useState<CheckinResult | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    fetchData();
  }, [router]);

  const fetchData = async () => {
    try {
      const [statusRes, todayRes] = await Promise.all([
        api.get('/checkin/bindStatus'),
        api.get('/checkin/today'),
      ]);
      setBindStatus(statusRes.data);
      setTodayRecords(todayRes.data.records || []);
    } catch (error) {
      console.error('Fetch data error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckin = async () => {
    setCheckinLoading(true);
    setLastResult(null);
    try {
      const res = await api.post('/checkin/run');
      setLastResult(res.data);
      fetchData();
    } catch (error: any) {
      setLastResult({
        success: false,
        message: error.response?.data?.message || '签到失败',
      });
    } finally {
      setCheckinLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  // 未绑定时提示去Dashboard绑定
  if (!bindStatus?.bound) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white shadow-sm">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
            <Link href="/dashboard" className="text-gray-500 hover:text-gray-700">
              ← 返回
            </Link>
            <h1 className="text-xl font-bold text-gray-900">超话签到</h1>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 py-8">
          <div className="bg-white rounded-xl shadow-sm p-8 text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center text-2xl">
              🔗
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">未绑定微博账号</h2>
            <p className="text-gray-500 mb-6">请先在主页绑定微博账号后再使用签到功能</p>
            <Link
              href="/dashboard"
              className="inline-block px-6 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600"
            >
              去绑定
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Link href="/dashboard" className="text-gray-500 hover:text-gray-700">
            ← 返回
          </Link>
          <h1 className="text-xl font-bold text-gray-900">超话签到</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* 账号信息 */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-green-600">
              ✓
            </div>
            <div>
              <p className="font-medium">{bindStatus.weibo_name || bindStatus.weibo_uid}</p>
              <p className="text-sm text-gray-500">UID: {bindStatus.weibo_uid}</p>
            </div>
          </div>
        </div>

        {/* 签到操作 */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">立即签到</h2>

          <div className="flex items-center gap-4">
            <button
              onClick={handleCheckin}
              disabled={checkinLoading}
              className="px-6 py-3 bg-primary-500 text-white rounded-lg hover:bg-primary-600 disabled:opacity-50"
            >
              {checkinLoading ? '签到中...' : '一键签到所有超话'}
            </button>

            <p className="text-sm text-gray-500">
              系统每天早上 8:00 会自动签到
            </p>
          </div>

          {/* 签到结果 */}
          {lastResult && (
            <div
              className={`mt-4 p-4 rounded-lg ${
                lastResult.success ? 'bg-green-50' : 'bg-red-50'
              }`}
            >
              {lastResult.success && lastResult.results ? (
                <div>
                  <p className="font-medium text-green-800 mb-2">签到完成!</p>
                  <p className="text-sm text-green-700">
                    总数: {lastResult.results.total} |
                    成功: {lastResult.results.success} |
                    已签: {lastResult.results.alreadyCheckin} |
                    失败: {lastResult.results.failed}
                  </p>
                  {lastResult.results.details.length > 0 && (
                    <div className="mt-3 space-y-1">
                      {lastResult.results.details.map((d, i) => (
                        <div key={i} className="text-sm text-green-700">
                          {d.topic_title} - {d.message}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-red-800">{lastResult.message}</p>
              )}
            </div>
          )}
        </div>

        {/* 今日签到记录 */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-900 mb-4">今日签到记录</h2>

          {todayRecords.length === 0 ? (
            <p className="text-gray-500 text-center py-8">今日暂无签到记录</p>
          ) : (
            <div className="space-y-2">
              {todayRecords.map((record, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between py-2 border-b last:border-b-0"
                >
                  <span className="font-medium">{record.topic_title}</span>
                  <span
                    className={`text-sm ${
                      record.status === 'success' || record.status === 'already'
                        ? 'text-green-600'
                        : 'text-red-600'
                    }`}
                  >
                    {record.message}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
