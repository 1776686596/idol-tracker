'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, Lock, Loader2, Sparkles, Star, ArrowLeft } from 'lucide-react';
import api from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.post('/auth/login', { email, password });
      localStorage.setItem('token', res.data.token);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || '登录失败，请检查账号密码');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center p-4 overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-fan-300/30 rounded-full blur-3xl animate-float -z-10" />
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-violet-300/30 rounded-full blur-3xl animate-float-delayed -z-10" />

      {/* Floating Stars */}
      <div className="absolute top-20 right-20 text-fan-300 animate-sparkle -z-10">
        <Star size={32} fill="currentColor" />
      </div>
      <div className="absolute bottom-40 left-20 text-violet-300 animate-sparkle -z-10" style={{ animationDelay: '1.5s' }}>
        <Star size={24} fill="currentColor" />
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
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-fan-400 via-violet-400 to-fan-400 opacity-60" />

          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-fan-100 text-fan-500 mb-4 shadow-inner">
              <Sparkles size={24} />
            </div>
            <h1 className="text-3xl font-black text-slate-800 mb-2">欢迎回来</h1>
            <p className="text-slate-500 text-sm">
              登录账号，继续你的<span className="text-fan-500 font-medium">追星之旅</span>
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
                  <Mail className="h-5 w-5 text-slate-400 group-focus-within:text-fan-500 transition-colors" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white/50 border border-white/60 rounded-xl focus:ring-2 focus:ring-fan-400 focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-slate-700 shadow-sm"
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
                  <Lock className="h-5 w-5 text-slate-400 group-focus-within:text-violet-500 transition-colors" />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white/50 border border-white/60 rounded-xl focus:ring-2 focus:ring-violet-400 focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-slate-700 shadow-sm"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 glass-btn-primary rounded-xl font-bold shadow-lg disabled:opacity-70 disabled:cursor-not-allowed flex justify-center items-center gap-2 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  <span>登录中...</span>
                </>
              ) : (
                '立即登录'
              )}
            </button>
          </form>

          <p className="text-center text-slate-600 mt-8 text-sm">
            还没有账号？{' '}
            <Link
              href="/register"
              className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-fan-500 to-violet-500 hover:opacity-80 transition-opacity"
            >
              立即注册
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
