'use client';

import { useEffect, useState } from 'react';
import { Save, Bell, Globe, Plus, Trash2 } from 'lucide-react';
import AdminLayout from '@/components/AdminLayout';
import api from '@/lib/api';

interface Config {
  key: string;
  value: any;
  description: string;
  is_sensitive: boolean;
  updated_at: string;
}

const defaultConfigs = [
  { key: 'crawler_interval', label: '爬虫间隔 (分钟)', type: 'number', default: 5 },
  { key: 'crawler_max_retries', label: '最大重试次数', type: 'number', default: 3 },
  { key: 'push_wechat_enabled', label: '企业微信推送', type: 'boolean', default: false },
  { key: 'push_email_enabled', label: '邮件推送', type: 'boolean', default: false },
  { key: 'checkin_time', label: '自动签到时间', type: 'text', default: '08:00' },
];

export default function SettingsPage() {
  const [configs, setConfigs] = useState<Config[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchConfigs();
  }, []);

  const fetchConfigs = async () => {
    try {
      const res = await api.get('/config');
      setConfigs(res.data.configs);

      const data: Record<string, any> = {};
      defaultConfigs.forEach(cfg => {
        const existing = res.data.configs.find((c: Config) => c.key === cfg.key);
        data[cfg.key] = existing ? (typeof existing.value === 'string' ? JSON.parse(existing.value) : existing.value) : cfg.default;
      });
      setFormData(data);
    } catch (error) {
      console.error('Fetch configs error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    try {
      for (const cfg of defaultConfigs) {
        await api.put(`/config/${cfg.key}`, {
          value: formData[cfg.key],
          description: cfg.label,
          is_sensitive: false,
        });
      }
      setMessage({ type: 'success', text: '配置保存成功' });
      fetchConfigs();
    } catch (error) {
      console.error('Save config error:', error);
      setMessage({ type: 'error', text: '保存失败' });
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (key: string, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  return (
    <AdminLayout>
      <div className="max-w-4xl space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-slate-800">系统配置</h2>
            <p className="text-slate-500">配置全局应用参数</p>
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-6 py-2.5 rounded-xl transition-all shadow-lg shadow-slate-900/20 disabled:opacity-50"
          >
            <Save size={18} />
            <span>{saving ? '保存中...' : '保存配置'}</span>
          </button>
        </div>

        {message && (
          <div className={`p-4 rounded-xl ${message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
            {message.text}
          </div>
        )}

        {loading ? (
          <div className="text-center py-12 text-slate-500">加载中...</div>
        ) : (
          <div className="space-y-6">
            {/* Crawler Settings */}
            <section className="bg-white/70 backdrop-blur-xl p-6 rounded-2xl border border-white/60 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-fan-100 rounded-lg text-fan-600">
                  <Globe size={20} />
                </div>
                <h3 className="text-lg font-bold text-slate-800">爬虫配置</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">爬虫间隔 (分钟)</label>
                  <input
                    type="number"
                    value={formData.crawler_interval || 5}
                    onChange={(e) => handleChange('crawler_interval', parseInt(e.target.value))}
                    className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-fan-500/20 focus:border-fan-500 outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">最大重试次数</label>
                  <input
                    type="number"
                    value={formData.crawler_max_retries || 3}
                    onChange={(e) => handleChange('crawler_max_retries', parseInt(e.target.value))}
                    className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-fan-500/20 focus:border-fan-500 outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">自动签到时间</label>
                  <input
                    type="text"
                    value={formData.checkin_time || '08:00'}
                    onChange={(e) => handleChange('checkin_time', e.target.value)}
                    placeholder="HH:MM"
                    className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-fan-500/20 focus:border-fan-500 outline-none"
                  />
                </div>
              </div>
            </section>

            {/* Notifications */}
            <section className="bg-white/70 backdrop-blur-xl p-6 rounded-2xl border border-white/60 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-violet-100 rounded-lg text-violet-600">
                  <Bell size={20} />
                </div>
                <h3 className="text-lg font-bold text-slate-800">推送通知</h3>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                  <div>
                    <p className="font-medium text-slate-800">企业微信推送</p>
                    <p className="text-sm text-slate-500">通过企业微信机器人推送消息</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.push_wechat_enabled || false}
                      onChange={(e) => handleChange('push_wechat_enabled', e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-fan-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-fan-500"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                  <div>
                    <p className="font-medium text-slate-800">邮件推送</p>
                    <p className="text-sm text-slate-500">通过 SMTP 发送邮件通知</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.push_email_enabled || false}
                      onChange={(e) => handleChange('push_email_enabled', e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-fan-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-fan-500"></div>
                  </label>
                </div>
              </div>
            </section>

            {/* All Configs */}
            <section className="bg-white/70 backdrop-blur-xl p-6 rounded-2xl border border-white/60 shadow-sm">
              <h3 className="text-lg font-bold text-slate-800 mb-4">所有配置项</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="p-3 text-slate-500 font-medium">键名</th>
                      <th className="p-3 text-slate-500 font-medium">值</th>
                      <th className="p-3 text-slate-500 font-medium">更新时间</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {configs.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-4 text-center text-slate-400">暂无配置</td>
                      </tr>
                    ) : (
                      configs.map(cfg => (
                        <tr key={cfg.key} className="hover:bg-slate-50">
                          <td className="p-3 font-mono text-slate-700">{cfg.key}</td>
                          <td className="p-3 text-slate-600">
                            {cfg.is_sensitive ? '[已隐藏]' : JSON.stringify(cfg.value)}
                          </td>
                          <td className="p-3 text-slate-400">
                            {new Date(cfg.updated_at).toLocaleString('zh-CN')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
