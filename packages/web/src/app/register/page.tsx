'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, Lock, Loader2, Sparkles, Star, ArrowLeft, ShieldCheck } from 'lucide-react';
import api from '@/lib/api';

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }

    if (password.length < 6) {
      setError('密码长度至少为6位');
      return;
    }

    setLoading(true);

    try {
      const res = await api.post('/auth/register', { email, password });
      localStorage.setItem('token', res.data.token);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || '注册失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center p-4 overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute top-[-15%] right-[-5%] w-[500px] h-[500px] bg-fan-200/40 rounded-full blur-3xl animate-float -z-10" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] bg-violet-200/40 rounded-full blur-3xl animate-float-delayed -z-10" />

      {/* Floating Sparkles */}
      <div className="absolute top-32 left-10 text-violet-300 animate-sparkle -z-10">
        <Sparkles size={28} />
      </div>
      <div className="absolute bottom-20 right-20 text-fan-300 animate-sparkle -z-10" style={{ animationDelay: '2s' }}>
        <Star size={20} fill="currentColor" />
      </div>

      {/* Main Card */}
      <div className="w-full max-w-md animate-fade-in-up">
        {/* Back to Home Link */}
        <Link
          href="/"
          className="inline-flex items-center text-slate-500 hover:text-fan-600 mb-6 transition-colors text-sm font-medium group"
        >
          <ArrowLeft size={16} className="mr-1 group-hover:-translate-x-1 transition-transform" />
          返回首页
        </Link>

        <div className="glass-card p-8 md:p-10 rounded-3xl relative overflow-hidden">
          {/* Top Decorative Shine */}
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-violet-400 via-fan-400 to-violet-400 opacity-60" />

          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-violet-100 text-violet-500 mb-4 shadow-inner">
              <Star size={24} fill="currentColor" className="opacity-80" />
            </div>
            <h1 className="text-3xl font-black text-slate-800 mb-2">加入我们</h1>
            <p className="text-slate-500 text-sm">
              创建账号，<span className="text-violet-500 font-medium">不错过</span>每一个精彩瞬间
            </p>
          </div>

          {error && (
            <div
              className="bg-red-50/80 border border-red-100 text-red-500 px-4 py-3 rounded-xl mb-6 text-sm flex items-center"
              role="alert"
              aria-live="polite"
            >
              <span className="mr-2">⚠️</span> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5 ml-1">邮箱</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-slate-400 group-focus-within:text-violet-500 transition-colors" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white/50 border border-white/60 rounded-xl focus:ring-2 focus:ring-violet-400 focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-slate-700 shadow-sm"
                  placeholder="name@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5 ml-1">密码</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-400 group-focus-within:text-fan-500 transition-colors" />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white/50 border border-white/60 rounded-xl focus:ring-2 focus:ring-fan-400 focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-slate-700 shadow-sm"
                  placeholder="至少6位字符"
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5 ml-1">确认密码</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <ShieldCheck className="h-5 w-5 text-slate-400 group-focus-within:text-fan-500 transition-colors" />
                </div>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white/50 border border-white/60 rounded-xl focus:ring-2 focus:ring-fan-400 focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-slate-700 shadow-sm"
                  placeholder="再次输入密码"
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 glass-btn-primary rounded-xl font-bold shadow-lg disabled:opacity-70 disabled:cursor-not-allowed flex justify-center items-center gap-2 mt-4"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  <span>注册中...</span>
                </>
              ) : (
                '立即注册'
              )}
            </button>
          </form>

          <p className="text-center text-slate-600 mt-8 text-sm">
            已有账号？{' '}
            <Link
              href="/login"
              className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-fan-500 to-violet-500 hover:opacity-80 transition-opacity"
            >
              立即登录
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
