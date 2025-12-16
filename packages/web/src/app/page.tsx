import Link from 'next/link';
import { Sparkles, Heart, Bell, BarChart3, ArrowRight, Star } from 'lucide-react';

export default function Home() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center p-6 overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute top-20 left-20 w-72 h-72 bg-fan-300/30 rounded-full blur-3xl animate-float -z-10" />
      <div className="absolute bottom-20 right-20 w-96 h-96 bg-violet-300/30 rounded-full blur-3xl animate-float-delayed -z-10" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-fan-200/20 rounded-full blur-3xl -z-10" />

      {/* Tiny Stars/Sparkles */}
      <div className="absolute top-1/4 left-1/4 text-fan-300 animate-sparkle">
        <Star size={24} fill="currentColor" />
      </div>
      <div className="absolute bottom-1/3 right-1/4 text-violet-300 animate-sparkle" style={{ animationDelay: '1s' }}>
        <Star size={16} fill="currentColor" />
      </div>
      <div className="absolute top-1/3 right-1/3 text-fan-400 animate-sparkle" style={{ animationDelay: '0.5s' }}>
        <Star size={12} fill="currentColor" />
      </div>
      <div className="absolute bottom-1/4 left-1/3 text-violet-400 animate-sparkle" style={{ animationDelay: '1.5s' }}>
        <Star size={20} fill="currentColor" />
      </div>

      <div className="z-10 text-center max-w-5xl mx-auto space-y-8">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-card text-fan-600 text-sm font-medium mb-4 animate-fade-in-up">
          <Sparkles size={16} />
          <span>The Ultimate Fan Experience</span>
        </div>

        {/* Hero Title */}
        <h1 className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tight mb-2">
          <span className="text-slate-800">Your Idol,</span>
          <br />
          <span className="text-gradient">Every Moment.</span>
        </h1>

        <p className="text-lg sm:text-xl md:text-2xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
          追星神器 — 聚合全网动态，实时推送提醒。
          <br />
          <span className="text-base text-slate-500">Never miss a shiny moment of your favorite star.</span>
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mt-8">
          <Link
            href="/login"
            className="px-8 py-4 rounded-2xl glass-btn-primary font-bold text-lg flex items-center gap-2 group"
          >
            开启追星之旅
            <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
          </Link>
          <Link
            href="/register"
            className="px-8 py-4 rounded-2xl glass-btn-secondary font-bold text-lg"
          >
            注册账号
          </Link>
        </div>

        {/* Feature Cards */}
        <div className="mt-16 sm:mt-20 grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <FeatureCard
            icon={<Heart className="text-fan-500" size={32} />}
            title="动态聚合"
            desc="微博、Ins、Twitter... 多平台动态一站式查看，再也不用来回切换 APP。"
            delay="0s"
          />
          <FeatureCard
            icon={<Bell className="text-violet-500" size={32} />}
            title="实时推送"
            desc="新动态毫秒级推送到微信/邮件，做第一个点赞的真爱粉。"
            delay="0.1s"
          />
          <FeatureCard
            icon={<BarChart3 className="text-fan-500" size={32} />}
            title="数据统计"
            desc="超话排名、涨粉趋势可视化分析，用数据见证偶像的成长。"
            delay="0.2s"
          />
        </div>
      </div>
    </main>
  );
}

function FeatureCard({ icon, title, desc, delay }: { icon: React.ReactNode; title: string; desc: string; delay: string }) {
  return (
    <div
      className="p-6 sm:p-8 rounded-3xl glass-card hover:-translate-y-2 transition-transform duration-300 group animate-fade-in-up"
      style={{ animationDelay: delay }}
    >
      <div className="mb-4 sm:mb-6 p-3 sm:p-4 rounded-2xl bg-white/50 w-fit group-hover:scale-110 transition-transform duration-300 shadow-sm">
        {icon}
      </div>
      <h3 className="text-lg sm:text-xl font-bold text-slate-800 mb-2 sm:mb-3">{title}</h3>
      <p className="text-slate-600 leading-relaxed text-sm sm:text-base">{desc}</p>
    </div>
  );
}
