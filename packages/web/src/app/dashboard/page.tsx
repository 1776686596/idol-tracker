'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/api';
import { useToast } from '@/providers/ToastProvider';
import BirthdayWidget from '@/components/BirthdayWidget';

interface Subscription {
  id: number;
  idol_id: number;
  weibo_uid: string;
  name: string;
  avatar_url: string;
  notify_channels: { wechat?: boolean; email?: boolean };
}

interface Post {
  id: number;
  weibo_id: string;
  idol_id: number;
  content: string;
  images: string[];
  created_at: string;
  idol_name: string;
  idol_avatar: string;
}

interface WeiboBindStatus {
  bound: boolean;
  weibo_uid?: string;
  weibo_name?: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const toast = useToast();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [weiboBindStatus, setWeiboBindStatus] = useState<WeiboBindStatus | null>(null);
  const [showBindModal, setShowBindModal] = useState(false);
  const [selectedIdolId, setSelectedIdolId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshCooldown, setRefreshCooldown] = useState(0);
  const [showCooldownModal, setShowCooldownModal] = useState(false);
  const [refreshResult, setRefreshResult] = useState<{ show: boolean; count: number; success: boolean }>({ show: false, count: 0, success: true });
  const refreshCountRef = useRef(0);
  const lastRefreshTimeRef = useRef(0);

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
      const [subsRes, postsRes, bindRes] = await Promise.all([
        api.get('/subscriptions'),
        api.get('/posts?page=1&limit=20'),
        api.get('/checkin/bindStatus'),
      ]);
      setSubscriptions(subsRes.data.subscriptions);
      setPosts(postsRes.data.posts);
      setHasMore(postsRes.data.posts.length >= 20);
      setPage(1);
      setWeiboBindStatus(bindRes.data);
    } catch (error) {
      console.error('Fetch data error:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMorePosts = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const url = selectedIdolId
        ? `/posts/idol/${selectedIdolId}?page=${nextPage}&limit=20`
        : `/posts?page=${nextPage}&limit=20`;
      const res = await api.get(url);
      const newPosts = res.data.posts;
      setPosts(prev => [...prev, ...newPosts]);
      setPage(nextPage);
      setHasMore(newPosts.length >= 20);
    } catch (error) {
      console.error('Load more error:', error);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/');
  };

  const handleUnsubscribe = async (subscriptionId: number, name: string) => {
    if (!confirm(`确定取消关注 ${name} 吗？`)) return;

    try {
      await api.delete(`/subscriptions/${subscriptionId}`);
      setSubscriptions(prev => prev.filter(s => s.id !== subscriptionId));
      toast.success(`已取消关注 ${name}`);
    } catch (error) {
      console.error('Unsubscribe error:', error);
      toast.error('取消关注失败');
    }
  };

  const handleSelectIdol = async (idolId: number | null) => {
    if (idolId === selectedIdolId) return;
    setSelectedIdolId(idolId);
    setPage(1);
    setHasMore(true);
    try {
      const url = idolId
        ? `/posts/idol/${idolId}?page=1&limit=20`
        : '/posts?page=1&limit=20';
      const res = await api.get(url);
      setPosts(res.data.posts);
      setHasMore(res.data.posts.length >= 20);
    } catch (error) {
      console.error('Fetch posts error:', error);
    }
  };

  const handleRefresh = async () => {
    if (refreshing || refreshCooldown > 0) return;

    const now = Date.now();
    const timeSinceLastRefresh = now - lastRefreshTimeRef.current;

    // Reset count if more than 2 minutes since last refresh
    if (timeSinceLastRefresh > 120000) {
      refreshCountRef.current = 0;
    }

    // Check if exceeded limit (3 times within 2 minutes)
    if (refreshCountRef.current >= 3) {
      setShowCooldownModal(true);
      setRefreshCooldown(30);
      const timer = setInterval(() => {
        setRefreshCooldown(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            setShowCooldownModal(false);
            refreshCountRef.current = 0;
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return;
    }

    setRefreshing(true);
    refreshCountRef.current += 1;
    lastRefreshTimeRef.current = now;

    try {
      const res = await api.post('/crawler/run');
      if (res.data.success) {
        const url = selectedIdolId
          ? `/posts/idol/${selectedIdolId}?page=1&limit=20`
          : '/posts?page=1&limit=20';
        const postsRes = await api.get(url);
        setPosts(postsRes.data.posts);
        setPage(1);
        setHasMore(postsRes.data.posts.length >= 20);
        const count = res.data.totalSaved || 0;
        setRefreshResult({ show: true, count, success: true });
      }
    } catch (error) {
      console.error('Refresh error:', error);
      setRefreshResult({ show: true, count: 0, success: false });
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-xl font-bold text-gray-900">🌟 idol-tracker</h1>
          <div className="flex items-center gap-4">
            <Link
              href="/gallery"
              className="px-4 py-2 bg-gradient-to-r from-pink-400 to-pink-500 text-white rounded-full text-sm font-medium hover:from-pink-500 hover:to-pink-600 transition-all shadow-md hover:shadow-lg"
            >
              🌸 美颜墙
            </Link>
            <Link
              href="/checkin"
              className="text-gray-600 hover:text-gray-900 text-sm"
            >
              超话签到
            </Link>
            <button
              onClick={handleLogout}
              className="text-gray-600 hover:text-gray-900 text-sm"
            >
              退出登录
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* 微博账号绑定卡片 */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                weiboBindStatus?.bound ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'
              }`}>
                {weiboBindStatus?.bound ? '✓' : '🔗'}
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">微博账号</h3>
                {weiboBindStatus?.bound ? (
                  <p className="text-sm text-gray-600">
                    已绑定: {weiboBindStatus.weibo_name || weiboBindStatus.weibo_uid}
                  </p>
                ) : (
                  <p className="text-sm text-gray-500">绑定后可自动签到超话</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {weiboBindStatus?.bound && (
                <Link
                  href="/checkin"
                  className="px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600 text-sm"
                >
                  超话签到
                </Link>
              )}
              <button
                onClick={() => setShowBindModal(true)}
                className={`px-4 py-2 rounded-lg text-sm ${
                  weiboBindStatus?.bound
                    ? 'border border-gray-300 text-gray-600 hover:bg-gray-50'
                    : 'bg-primary-500 text-white hover:bg-primary-600'
                }`}
              >
                {weiboBindStatus?.bound ? '更换绑定' : '绑定微博'}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar - Subscriptions */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-sm p-4">
              <div className="flex justify-between items-center mb-4">
                <h2 className="font-semibold text-gray-900">我的关注</h2>
                <button
                  onClick={() => setShowAddModal(true)}
                  className="text-primary-500 hover:text-primary-600 text-sm"
                >
                  + 添加
                </button>
              </div>

              {/* "全部"选项 */}
              <div
                onClick={() => handleSelectIdol(null)}
                className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer mb-2 ${
                  selectedIdolId === null
                    ? 'bg-primary-50 border border-primary-200'
                    : 'hover:bg-gray-50'
                }`}
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  selectedIdolId === null ? 'bg-primary-500 text-white' : 'bg-gray-200'
                }`}>
                  <span className="text-sm">全部</span>
                </div>
                <div className="font-medium text-sm">全部动态</div>
              </div>

              {subscriptions.length === 0 ? (
                <p className="text-gray-500 text-sm">还没有关注任何爱豆</p>
              ) : (
                <div className="space-y-1">
                  {subscriptions.map((sub) => (
                    <div
                      key={sub.id}
                      onClick={() => handleSelectIdol(sub.idol_id)}
                      className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer group ${
                        selectedIdolId === sub.idol_id
                          ? 'bg-primary-50 border border-primary-200'
                          : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0 ${
                        selectedIdolId === sub.idol_id ? 'ring-2 ring-primary-500' : ''
                      }`}>
                        {sub.avatar_url ? (
                          <img
                            src={sub.avatar_url}
                            alt={sub.name}
                            className="w-full h-full rounded-full object-cover"
                          />
                        ) : (
                          <span className="text-lg">⭐</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{sub.name}</div>
                        <div className="text-xs text-gray-500">
                          @{sub.weibo_uid}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUnsubscribe(sub.id, sub.name);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 transition-opacity"
                        title="取消关注"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* Birthday Widget */}
            <div className="mt-4">
              <BirthdayWidget subscriptions={subscriptions.map(s => ({ id: s.idol_id, name: s.name, avatar_url: s.avatar_url, birthday: null }))} />
            </div>
          </div>

          {/* Main - Posts Feed */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-xl shadow-sm p-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-gray-900">
                  {selectedIdolId === null
                    ? '最新动态'
                    : `${subscriptions.find(s => s.idol_id === selectedIdolId)?.name || ''} 的动态`}
                </h2>
                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm text-primary-600 hover:bg-primary-50 rounded-lg transition-colors disabled:opacity-50"
                >
                  <span className={refreshing ? 'animate-spin' : ''}>↻</span>
                  {refreshing ? '刷新中...' : '刷新'}
                </button>
              </div>

              {posts.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <p>暂无动态</p>
                  <p className="text-sm mt-2">
                    {selectedIdolId === null
                      ? '关注爱豆后，这里会显示TA的最新微博'
                      : '该爱豆暂无动态，请稍后再来'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {posts.map((post) => (
                      <div
                        key={post.id}
                        className="border-b pb-4 last:border-b-0 cursor-pointer hover:bg-gray-50 -mx-2 px-2 py-2 rounded-lg transition-colors"
                        onClick={() => setSelectedPost(post)}
                      >
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
                            {post.idol_avatar ? (
                              <img
                                src={post.idol_avatar}
                                alt={post.idol_name}
                                className="w-full h-full rounded-full object-cover"
                              />
                            ) : (
                              <span>⭐</span>
                            )}
                          </div>
                          <div>
                            <span className="font-medium text-sm">
                              {post.idol_name}
                            </span>
                            <span className="text-xs text-gray-500 ml-2">
                              {new Date(post.created_at).toLocaleString('zh-CN')}
                            </span>
                          </div>
                        </div>
                        <p className="text-gray-800 text-sm whitespace-pre-wrap">
                          {post.content}
                        </p>
                        {post.images && post.images.length > 0 && (
                          <div className="mt-2 grid grid-cols-3 gap-2">
                            {post.images.slice(0, 9).map((img, idx) => (
                              <img
                                key={idx}
                                src={img}
                                alt=""
                                className="rounded-lg w-full h-24 object-cover"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}

                    {/* 加载更多按钮 */}
                    {hasMore && (
                      <div className="pt-4 text-center">
                        <button
                          onClick={loadMorePosts}
                          disabled={loadingMore}
                          className="px-6 py-2 text-sm text-primary-600 hover:text-primary-700 hover:bg-primary-50 rounded-lg transition-colors disabled:opacity-50"
                        >
                          {loadingMore ? '加载中...' : '加载更多'}
                        </button>
                      </div>
                    )}
                    {!hasMore && posts.length > 0 && (
                      <div className="pt-4 text-center text-sm text-gray-400">
                        没有更多了
                      </div>
                    )}
                  </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Add Idol Modal */}
      {showAddModal && (
        <AddIdolModal
          onClose={() => setShowAddModal(false)}
          onSuccess={() => {
            setShowAddModal(false);
            fetchData();
          }}
          isWeiboBound={weiboBindStatus?.bound || false}
        />
      )}

      {/* Bind Weibo Modal */}
      {showBindModal && (
        <BindWeiboModal
          onClose={() => setShowBindModal(false)}
          onSuccess={() => {
            setShowBindModal(false);
            fetchData();
          }}
        />
      )}

      {/* Post Detail Modal */}
      {selectedPost && (
        <PostDetailModal
          post={selectedPost}
          onClose={() => setSelectedPost(null)}
        />
      )}

      {/* Refresh Result Modal */}
      {refreshResult.show && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-sm mx-4 text-center relative animate-[bounceIn_0.3s_ease-out]">
            <button
              onClick={() => setRefreshResult({ ...refreshResult, show: false })}
              className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
            >
              ✕
            </button>
            {refreshResult.success ? (
              <>
                <div className="text-6xl mb-4">{refreshResult.count > 0 ? '🎉' : '😊'}</div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">
                  {refreshResult.count > 0 ? '刷新成功！' : '已是最新~'}
                </h3>
                <p className="text-gray-600 mb-4">
                  {refreshResult.count > 0
                    ? `发现 ${refreshResult.count} 条新动态`
                    : '暂时没有新动态哦'}
                </p>
                {refreshResult.count > 0 && (
                  <div className="flex justify-center gap-1 mb-2">
                    {[...Array(Math.min(refreshResult.count, 5))].map((_, i) => (
                      <span key={i} className="text-2xl animate-bounce" style={{ animationDelay: `${i * 0.1}s` }}>⭐</span>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="text-6xl mb-4">😢</div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">刷新失败</h3>
                <p className="text-gray-600 mb-4">请稍后再试~</p>
              </>
            )}
            <button
              onClick={() => setRefreshResult({ ...refreshResult, show: false })}
              className="px-6 py-2 bg-pink-500 text-white rounded-full hover:bg-pink-600 transition-colors"
            >
              知道啦
            </button>
          </div>
        </div>
      )}

      {/* Cooldown Modal */}
      {showCooldownModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-sm mx-4 text-center relative">
            <button
              onClick={() => setShowCooldownModal(false)}
              className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
            >
              ✕
            </button>
            <div className="text-6xl mb-4 animate-bounce">🐱</div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">喵~ 休息一下吧！</h3>
            <p className="text-gray-600 mb-4">
              为了保护您的账号安全，<br />
              小猫咪需要休息一会儿~
            </p>
            <div className="relative w-32 h-32 mx-auto mb-4">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  fill="none"
                  stroke="#e5e7eb"
                  strokeWidth="8"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  fill="none"
                  stroke="#ec4899"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${(refreshCooldown / 30) * 352} 352`}
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-3xl font-bold text-pink-500">{refreshCooldown}</span>
              </div>
            </div>
            <p className="text-sm text-gray-500">
              {refreshCooldown > 20 ? '(｡•́︿•̀｡) 再等等嘛~' :
               refreshCooldown > 10 ? '(◕ᴗ◕✿) 快好啦~' :
               '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧ 马上就好！'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

interface FollowingUser {
  uid: string;
  name: string;
  avatar: string;
  description: string;
  followers_count: number;
  verified: boolean;
}

function AddIdolModal({
  onClose,
  onSuccess,
  isWeiboBound,
}: {
  onClose: () => void;
  onSuccess: () => void;
  isWeiboBound: boolean;
}) {
  const [followingList, setFollowingList] = useState<FollowingUser[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    if (isWeiboBound) {
      fetchFollowing(1);
    } else {
      setLoading(false);
    }
  }, [isWeiboBound]);

  const fetchFollowing = async (pageNum: number) => {
    try {
      setLoading(true);
      const res = await api.get(`/checkin/following?page=${pageNum}`);
      if (res.data.success) {
        if (pageNum === 1) {
          setFollowingList(res.data.users);
        } else {
          setFollowingList(prev => [...prev, ...res.data.users]);
        }
        setHasMore(res.data.hasMore);
        setPage(pageNum);
      } else {
        setError(res.data.message || '获取关注列表失败');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || '获取关注列表失败');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (uid: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(uid)) {
        next.delete(uid);
      } else {
        next.add(uid);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelected(new Set(filteredList.map(u => u.uid)));
  };

  const deselectAll = () => {
    setSelected(new Set());
  };

  const handleSubmit = async () => {
    if (selected.size === 0) return;
    setSubmitting(true);
    setError('');

    try {
      for (const uid of selected) {
        const user = followingList.find(u => u.uid === uid);
        if (user) {
          const idolRes = await api.post('/idols', {
            weibo_uid: user.uid,
            name: user.name,
            avatar_url: user.avatar,
          });
          await api.post('/subscriptions', {
            idol_id: idolRes.data.idol.id,
            notify_channels: { wechat: true },
          });
        }
      }
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.error || '添加失败');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredList = followingList.filter(
    u => u.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // 未绑定微博账号
  if (!isWeiboBound) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-xl p-6 w-full max-w-md text-center">
          <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center text-2xl">
            🔗
          </div>
          <h3 className="text-lg font-semibold mb-2">请先绑定微博账号</h3>
          <p className="text-gray-500 mb-6">绑定后可从你的关注列表中选择爱豆</p>
          <button
            onClick={onClose}
            className="px-6 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600"
          >
            知道了
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[85vh] flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">从关注列表添加爱豆</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
        </div>

        {error && (
          <div className="bg-red-50 text-red-500 p-3 rounded-lg mb-4 text-sm">{error}</div>
        )}

        {/* 搜索和操作栏 */}
        <div className="flex gap-3 mb-4">
          <input
            type="text"
            placeholder="搜索关注的人..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="flex-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
          />
          <button
            onClick={selectAll}
            className="px-3 py-2 text-sm border rounded-lg hover:bg-gray-50"
          >
            全选
          </button>
          <button
            onClick={deselectAll}
            className="px-3 py-2 text-sm border rounded-lg hover:bg-gray-50"
          >
            清空
          </button>
        </div>

        {/* 列表 */}
        <div className="flex-1 overflow-y-auto border rounded-lg mb-4">
          {loading && page === 1 ? (
            <div className="flex items-center justify-center h-48 text-gray-500">
              加载中...
            </div>
          ) : filteredList.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-gray-500">
              {searchTerm ? '没有匹配的结果' : '没有关注的人'}
            </div>
          ) : (
            <div className="divide-y">
              {filteredList.map(user => (
                <label
                  key={user.uid}
                  className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selected.has(user.uid)}
                    onChange={() => toggleSelect(user.uid)}
                    className="w-4 h-4 text-primary-500 rounded"
                  />
                  <div className="w-10 h-10 rounded-full bg-gray-200 flex-shrink-0 overflow-hidden">
                    {user.avatar ? (
                      <img src={user.avatar} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="flex items-center justify-center h-full">⭐</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">{user.name}</span>
                      {user.verified && (
                        <span className="text-orange-500 text-xs">✓认证</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 truncate">
                      {user.followers_count?.toLocaleString()} 粉丝
                    </p>
                  </div>
                </label>
              ))}
              {hasMore && (
                <button
                  onClick={() => fetchFollowing(page + 1)}
                  disabled={loading}
                  className="w-full py-3 text-primary-500 hover:bg-gray-50 text-sm"
                >
                  {loading ? '加载中...' : '加载更多'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* 底部操作 */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-500">
            已选择 {selected.size} 人
          </span>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              取消
            </button>
            <button
              onClick={handleSubmit}
              disabled={selected.size === 0 || submitting}
              className="px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600 disabled:opacity-50"
            >
              {submitting ? '添加中...' : `添加 ${selected.size} 个爱豆`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function BindWeiboModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [tab, setTab] = useState<'qrcode' | 'manual'>('qrcode');

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">绑定微博账号</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>

        <div className="flex border-b mb-4">
          <button
            onClick={() => setTab('qrcode')}
            className={`flex-1 py-2 text-center text-sm font-medium border-b-2 transition ${
              tab === 'qrcode'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            扫码登录
          </button>
          <button
            onClick={() => setTab('manual')}
            className={`flex-1 py-2 text-center text-sm font-medium border-b-2 transition ${
              tab === 'manual'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            手动输入
          </button>
        </div>

        {tab === 'qrcode' ? (
          <QRCodeBind onSuccess={onSuccess} />
        ) : (
          <ManualBind onSuccess={onSuccess} onClose={onClose} />
        )}
      </div>
    </div>
  );
}

function QRCodeBind({ onSuccess }: { onSuccess: () => void }) {
  const [qrData, setQrData] = useState<{ qrid: string; image: string } | null>(null);
  const [status, setStatus] = useState<'loading' | 'waiting' | 'scanned' | 'expired' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  const fetchQRCode = async () => {
    setStatus('loading');
    try {
      const res = await api.get('/checkin/qrcode');
      if (res.data.success) {
        setQrData({ qrid: res.data.qrid, image: res.data.image });
        setStatus('waiting');
        startPolling(res.data.qrid);
      } else {
        setStatus('error');
        setMessage(res.data.message || '获取二维码失败');
      }
    } catch (err: any) {
      setStatus('error');
      setMessage(err.response?.data?.message || '获取二维码失败');
    }
  };

  const startPolling = (qrid: string) => {
    if (pollingRef.current) clearInterval(pollingRef.current);

    pollingRef.current = setInterval(async () => {
      try {
        const res = await api.get(`/checkin/qrcode/check/${qrid}`);
        const { status: qrStatus, message: qrMessage } = res.data;

        if (qrStatus === 'success') {
          clearInterval(pollingRef.current!);
          onSuccess();
        } else if (qrStatus === 'scanned') {
          setStatus('scanned');
          setMessage(qrMessage || '已扫码，请在手机上确认');
        } else if (qrStatus === 'expired') {
          clearInterval(pollingRef.current!);
          setStatus('expired');
          setMessage('二维码已过期');
        } else if (qrStatus === 'error') {
          clearInterval(pollingRef.current!);
          setStatus('error');
          setMessage(qrMessage || '发生错误');
        }
      } catch (err) {
        console.error('Polling error:', err);
      }
    }, 2000);
  };

  useEffect(() => {
    fetchQRCode();
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  const statusConfig = {
    loading: { color: 'text-gray-500', text: '加载中...' },
    waiting: { color: 'text-blue-600', text: '请使用微博 App 扫描二维码' },
    scanned: { color: 'text-green-600', text: '扫描成功，请在手机上确认登录' },
    expired: { color: 'text-orange-600', text: '二维码已过期' },
    error: { color: 'text-red-600', text: message || '发生错误' },
  };

  return (
    <div className="text-center py-4">
      <div className="w-48 h-48 mx-auto mb-4 bg-gray-100 rounded-lg flex items-center justify-center relative">
        {status === 'loading' ? (
          <div className="animate-pulse text-gray-400">加载中...</div>
        ) : qrData?.image ? (
          <>
            <img
              src={qrData.image}
              alt="微博登录二维码"
              className={`w-full h-full object-contain ${status === 'expired' ? 'opacity-30' : ''}`}
            />
            {status === 'expired' && (
              <div className="absolute inset-0 flex items-center justify-center">
                <button
                  onClick={fetchQRCode}
                  className="px-4 py-2 bg-primary-500 text-white rounded-lg text-sm hover:bg-primary-600"
                >
                  点击刷新
                </button>
              </div>
            )}
            {status === 'scanned' && (
              <div className="absolute inset-0 bg-green-500/90 flex items-center justify-center rounded-lg">
                <div className="text-white text-center">
                  <div className="text-3xl mb-1">✓</div>
                  <div className="text-sm">扫描成功</div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-gray-400">二维码加载失败</div>
        )}
      </div>

      <p className={`text-sm ${statusConfig[status].color}`}>
        {statusConfig[status].text}
      </p>

      <div className="mt-4 text-xs text-gray-400">
        <p>打开微博 App → 扫一扫</p>
      </div>

      {/* 刷新按钮 - 在非加载和非扫描状态显示 */}
      {status !== 'loading' && status !== 'scanned' && (
        <button
          onClick={fetchQRCode}
          className="mt-3 px-4 py-1.5 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          刷新二维码
        </button>
      )}
    </div>
  );
}

function ManualBind({
  onSuccess,
  onClose,
}: {
  onSuccess: () => void;
  onClose: () => void;
}) {
  const [weiboUid, setWeiboUid] = useState('');
  const [weiboName, setWeiboName] = useState('');
  const [cookie, setCookie] = useState('');
  const [xsrfToken, setXsrfToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.post('/checkin/bindWeibo', {
        weibo_uid: weiboUid,
        weibo_name: weiboName,
        cookie,
        xsrf_token: xsrfToken,
      });
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.error || '绑定失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {error && (
        <div className="bg-red-50 text-red-500 p-3 rounded-lg mb-4 text-sm">
          {error}
        </div>
      )}

      <div className="bg-yellow-50 text-yellow-800 p-3 rounded-lg mb-4 text-sm">
        <p className="font-medium mb-1">安全提示</p>
        <p>Cookie 是敏感信息，请勿泄露给他人。</p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            微博 UID *
          </label>
          <input
            type="text"
            value={weiboUid}
            onChange={(e) => setWeiboUid(e.target.value)}
            placeholder="你的微博UID"
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
            required
          />
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            微博昵称
          </label>
          <input
            type="text"
            value={weiboName}
            onChange={(e) => setWeiboName(e.target.value)}
            placeholder="可选"
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Cookie *
          </label>
          <textarea
            value={cookie}
            onChange={(e) => setCookie(e.target.value)}
            placeholder="从浏览器开发者工具复制"
            rows={3}
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
            required
          />
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            XSRF-TOKEN
          </label>
          <input
            type="text"
            value={xsrfToken}
            onChange={(e) => setXsrfToken(e.target.value)}
            placeholder="可选"
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 border rounded-lg hover:bg-gray-50"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600 disabled:opacity-50"
          >
            {loading ? '绑定中...' : '绑定'}
          </button>
        </div>
      </form>
    </>
  );
}

interface Comment {
  id: string;
  text: string;
  user: { id: string; name: string; avatar: string };
  created_at: string;
  like_count: number;
}

function PostDetailModal({ post, onClose }: { post: Post; onClose: () => void }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [hasMoreComments, setHasMoreComments] = useState(true);
  const [commentPage, setCommentPage] = useState(1);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const loadComments = async (page: number = 1) => {
    setLoadingComments(true);
    try {
      const res = await api.get(`/posts/${post.weibo_id}/comments?page=${page}&count=10`);
      if (res.data.success) {
        if (page === 1) {
          setComments(res.data.comments);
        } else {
          setComments(prev => [...prev, ...res.data.comments]);
        }
        setHasMoreComments(res.data.hasMore);
        setCommentPage(page);
      }
    } catch (error) {
      console.error('Load comments error:', error);
    } finally {
      setLoadingComments(false);
    }
  };

  useEffect(() => {
    loadComments(1);
  }, [post.weibo_id]);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
              {post.idol_avatar ? (
                <img src={post.idol_avatar} alt={post.idol_name} className="w-full h-full rounded-full object-cover" />
              ) : (
                <span>⭐</span>
              )}
            </div>
            <div>
              <div className="font-medium">{post.idol_name}</div>
              <div className="text-xs text-gray-500">{new Date(post.created_at).toLocaleString('zh-CN')}</div>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full">✕</button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          <p className="text-gray-800 whitespace-pre-wrap mb-4">{post.content}</p>

          {/* Images */}
          {post.images && post.images.length > 0 && (
            <div className={`grid gap-2 mb-4 ${post.images.length === 1 ? 'grid-cols-1' : post.images.length <= 4 ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {post.images.map((img, idx) => (
                <img
                  key={idx}
                  src={img}
                  alt=""
                  className="rounded-lg w-full object-cover cursor-pointer hover:opacity-90 transition-opacity"
                  style={{ maxHeight: post.images.length === 1 ? '400px' : '200px' }}
                  onClick={() => setSelectedImage(img)}
                />
              ))}
            </div>
          )}

          {/* Comments Section */}
          <div className="border-t pt-4">
            <h3 className="font-semibold text-gray-900 mb-3">评论</h3>

            {comments.length === 0 && !loadingComments ? (
              <p className="text-gray-500 text-sm text-center py-4">暂无评论</p>
            ) : (
              <div className="space-y-3">
                {comments.map((comment) => (
                  <div key={comment.id} className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-200 flex-shrink-0 overflow-hidden">
                      {comment.user.avatar ? (
                        <img src={comment.user.avatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs">👤</div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{comment.user.name}</span>
                        <span className="text-xs text-gray-400">{comment.created_at}</span>
                      </div>
                      <p className="text-sm text-gray-700 mt-1" dangerouslySetInnerHTML={{ __html: comment.text }} />
                      {comment.like_count > 0 && (
                        <span className="text-xs text-gray-400 mt-1">❤️ {comment.like_count}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Load More Comments */}
            {hasMoreComments && (
              <div className="text-center mt-4">
                <button
                  onClick={() => loadComments(commentPage + 1)}
                  disabled={loadingComments}
                  className="text-sm text-primary-600 hover:text-primary-700 disabled:opacity-50"
                >
                  {loadingComments ? '加载中...' : '加载更多评论'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Image Lightbox */}
      {selectedImage && (
        <div
          className="fixed inset-0 bg-black/90 flex items-center justify-center z-60"
          onClick={() => setSelectedImage(null)}
        >
          <img src={selectedImage} alt="" className="max-w-[90vw] max-h-[90vh] object-contain" />
          <button
            className="absolute top-4 right-4 text-white text-2xl hover:opacity-70"
            onClick={() => setSelectedImage(null)}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
