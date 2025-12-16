'use client';

import { useEffect, useState } from 'react';
import { Search, MoreHorizontal, Shield, Smartphone, ChevronLeft, ChevronRight } from 'lucide-react';
import AdminLayout from '@/components/AdminLayout';
import api from '@/lib/api';

interface User {
  id: number;
  email: string;
  is_active: boolean;
  created_at: string;
  subscription_count: number;
  binding_count: number;
}

interface UserDetail {
  user: User;
  subscriptions: Array<{
    id: number;
    idol_name: string;
    weibo_uid: string;
    avatar_url: string;
  }>;
  weibo_binding: {
    weibo_uid: string;
    weibo_name: string;
    created_at: string;
  } | null;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserDetail | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, [page, statusFilter]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (statusFilter) params.append('status', statusFilter);
      const res = await api.get(`/users?${params}`);
      setUsers(res.data.users);
      setTotal(res.data.total);
    } catch (error) {
      console.error('Fetch users error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetail = async (userId: number) => {
    try {
      const res = await api.get(`/users/${userId}`);
      setSelectedUser(res.data);
      setShowDetail(true);
    } catch (error) {
      console.error('Fetch user detail error:', error);
    }
  };

  const handleToggleStatus = async (userId: number, currentStatus: boolean) => {
    try {
      await api.patch(`/users/${userId}/status`, { is_active: !currentStatus });
      fetchUsers();
      if (selectedUser?.user.id === userId) {
        setSelectedUser({
          ...selectedUser,
          user: { ...selectedUser.user, is_active: !currentStatus }
        });
      }
    } catch (error) {
      console.error('Toggle status error:', error);
    }
  };

  const filteredUsers = users.filter(u =>
    u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(total / pageSize);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-800">用户管理</h2>
            <p className="text-slate-500">管理用户账号和权限</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white/70 backdrop-blur-xl p-4 rounded-2xl border border-white/60 shadow-sm flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            <input
              type="text"
              placeholder="搜索用户邮箱..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-fan-500/50 outline-none transition-all"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-600 outline-none focus:ring-2 focus:ring-fan-500/50"
          >
            <option value="">全部状态</option>
            <option value="active">正常</option>
            <option value="disabled">已禁用</option>
          </select>
        </div>

        {/* Table */}
        <div className="bg-white/70 backdrop-blur-xl rounded-2xl border border-white/60 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="p-4 text-xs font-semibold text-slate-500 uppercase">用户</th>
                  <th className="p-4 text-xs font-semibold text-slate-500 uppercase">状态</th>
                  <th className="p-4 text-xs font-semibold text-slate-500 uppercase">订阅</th>
                  <th className="p-4 text-xs font-semibold text-slate-500 uppercase">绑定</th>
                  <th className="p-4 text-xs font-semibold text-slate-500 uppercase">注册时间</th>
                  <th className="p-4 text-xs font-semibold text-slate-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">加载中...</td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">暂无数据</td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-white/50 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-fan-100 to-violet-100 flex items-center justify-center text-fan-600 font-bold">
                            {user.email[0].toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium text-slate-800">{user.email}</div>
                            <div className="text-xs text-slate-400">ID: {user.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-lg text-xs font-medium ${
                          user.is_active
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-600'
                        }`}>
                          {user.is_active ? '正常' : '已禁用'}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                          <Shield size={16} className="text-violet-500" />
                          {user.subscription_count}
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`p-1 rounded ${user.binding_count > 0 ? 'bg-green-50 text-green-500' : 'bg-slate-100 text-slate-400'}`}>
                          <Smartphone size={16} />
                        </span>
                      </td>
                      <td className="p-4 text-sm text-slate-500">
                        {new Date(user.created_at).toLocaleDateString('zh-CN')}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleViewDetail(user.id)}
                            className="px-3 py-1 text-sm text-fan-600 hover:bg-fan-50 rounded-lg transition-colors"
                          >
                            详情
                          </button>
                          <button
                            onClick={() => handleToggleStatus(user.id, user.is_active)}
                            className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                              user.is_active
                                ? 'text-red-600 hover:bg-red-50'
                                : 'text-green-600 hover:bg-green-50'
                            }`}
                          >
                            {user.is_active ? '禁用' : '启用'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t border-slate-100">
              <span className="text-sm text-slate-500">
                共 {total} 条记录
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={20} />
                </button>
                <span className="text-sm text-slate-600">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* User Detail Modal */}
      {showDetail && selectedUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-800">用户详情</h3>
                <button onClick={() => setShowDetail(false)} className="text-slate-400 hover:text-slate-600">✕</button>
              </div>
            </div>
            <div className="p-6 space-y-6">
              <div>
                <label className="text-sm text-slate-500">邮箱</label>
                <p className="font-medium text-slate-800">{selectedUser.user.email}</p>
              </div>
              <div className="flex gap-4">
                <div>
                  <label className="text-sm text-slate-500">状态</label>
                  <p className={`font-medium ${selectedUser.user.is_active ? 'text-green-600' : 'text-red-600'}`}>
                    {selectedUser.user.is_active ? '正常' : '已禁用'}
                  </p>
                </div>
                <div>
                  <label className="text-sm text-slate-500">注册时间</label>
                  <p className="font-medium text-slate-800">
                    {new Date(selectedUser.user.created_at).toLocaleString('zh-CN')}
                  </p>
                </div>
              </div>

              {selectedUser.weibo_binding && (
                <div>
                  <label className="text-sm text-slate-500">微博绑定</label>
                  <p className="font-medium text-slate-800">
                    {selectedUser.weibo_binding.weibo_name || selectedUser.weibo_binding.weibo_uid}
                  </p>
                </div>
              )}

              <div>
                <label className="text-sm text-slate-500">订阅爱豆 ({selectedUser.subscriptions.length})</label>
                <div className="mt-2 space-y-2">
                  {selectedUser.subscriptions.length === 0 ? (
                    <p className="text-slate-400 text-sm">暂无订阅</p>
                  ) : (
                    selectedUser.subscriptions.map(sub => (
                      <div key={sub.id} className="flex items-center gap-3 p-2 bg-slate-50 rounded-lg">
                        <div className="w-8 h-8 rounded-full bg-fan-100 flex items-center justify-center">
                          {sub.avatar_url ? (
                            <img src={sub.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
                          ) : (
                            <span className="text-fan-600 text-sm">⭐</span>
                          )}
                        </div>
                        <span className="text-sm font-medium text-slate-700">{sub.idol_name}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100">
              <button
                onClick={() => handleToggleStatus(selectedUser.user.id, selectedUser.user.is_active)}
                className={`w-full py-2 rounded-xl font-medium transition-colors ${
                  selectedUser.user.is_active
                    ? 'bg-red-50 text-red-600 hover:bg-red-100'
                    : 'bg-green-50 text-green-600 hover:bg-green-100'
                }`}
              >
                {selectedUser.user.is_active ? '禁用此用户' : '启用此用户'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
