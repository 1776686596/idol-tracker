'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Users, Settings, LogOut } from 'lucide-react';

const menuItems = [
  { icon: LayoutDashboard, label: '数据概览', href: '/dashboard' },
  { icon: Users, label: '用户管理', href: '/users' },
  { icon: Settings, label: '系统配置', href: '/settings' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    router.push('/login');
  };

  return (
    <aside className="w-64 bg-white/80 backdrop-blur-xl border-r border-fan-100 h-screen fixed left-0 top-0 flex flex-col z-50">
      <div className="p-6 border-b border-fan-100">
        <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-fan-600 to-violet-600">
          Idol Admin
        </h1>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${
                isActive
                  ? 'bg-fan-50 text-fan-600 shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-fan-600 hover:shadow-sm'
              }`}
            >
              <Icon size={20} className={isActive ? 'text-fan-600' : 'text-slate-400 group-hover:text-fan-500'} />
              <span className="font-medium">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-fan-100">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-3 w-full text-slate-600 hover:bg-red-50 hover:text-red-600 rounded-xl transition-colors"
        >
          <LogOut size={20} />
          <span className="font-medium">退出登录</span>
        </button>
      </div>
    </aside>
  );
}
