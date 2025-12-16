'use client';

import React, { useState, useEffect, useMemo } from 'react';
import api from '@/lib/api';

interface Idol {
  id: number;
  name: string;
  avatar_url: string;
  birthday: string | null;
  days_until?: number;
}

const getBirthdayStatus = (birthday: string | null, daysUntil?: number) => {
  if (!birthday) return { type: 'unset', days: 999 };
  if (daysUntil === 0) return { type: 'today', days: 0 };
  return { type: 'upcoming', days: daysUntil || 999 };
};

const BirthdayModal = ({
  isOpen,
  onClose,
  onSave,
  idolName,
  currentBirthday
}: {
  isOpen: boolean;
  onClose: () => void;
  onSave: (month: string, day: string) => void;
  idolName: string;
  currentBirthday: string | null;
}) => {
  const [month, setMonth] = useState('01');
  const [day, setDay] = useState('01');

  useEffect(() => {
    if (currentBirthday) {
      const date = new Date(currentBirthday);
      setMonth((date.getMonth() + 1).toString().padStart(2, '0'));
      setDay(date.getDate().toString().padStart(2, '0'));
    }
  }, [currentBirthday]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-80 bg-white rounded-2xl shadow-2xl p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-gray-800">设置生日 🎂</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
        </div>

        <p className="text-sm text-gray-500 mb-4">
          请选择 <span className="text-pink-500 font-medium">{idolName}</span> 的生日：
        </p>

        <div className="flex gap-2 mb-6">
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="flex-1 p-2 border border-pink-200 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-pink-400"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
              <option key={m} value={m.toString().padStart(2, '0')}>{m}月</option>
            ))}
          </select>
          <span className="self-center text-gray-400">/</span>
          <select
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="flex-1 p-2 border border-pink-200 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-pink-400"
          >
            {Array.from({ length: 31 }, (_, i) => i + 1).map(d => (
              <option key={d} value={d.toString().padStart(2, '0')}>{d}日</option>
            ))}
          </select>
        </div>

        <button
          onClick={() => { onSave(month, day); onClose(); }}
          className="w-full bg-pink-500 hover:bg-pink-600 text-white font-bold py-2 rounded-xl transition-colors"
        >
          保存设置
        </button>
      </div>
    </div>
  );
};

export default function BirthdayWidget({ subscriptions }: { subscriptions: Idol[] }) {
  const [idols, setIdols] = useState<Idol[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [currentIdol, setCurrentIdol] = useState<Idol | null>(null);

  useEffect(() => {
    fetchBirthdays();
  }, [subscriptions]);

  const fetchBirthdays = async () => {
    try {
      const res = await api.get('/idols/birthdays/upcoming');
      const birthdayIdols = res.data.birthdays || [];

      // 合并有生日和没生日的
      const birthdayMap = new Map(birthdayIdols.map((i: Idol) => [i.id, i]));
      const merged = subscriptions.map(sub => {
        const withBirthday = birthdayMap.get(sub.id);
        return withBirthday || { ...sub, birthday: null };
      });

      setIdols(merged);
    } catch (error) {
      console.error('Fetch birthdays error:', error);
      setIdols(subscriptions.map(s => ({ ...s, birthday: null })));
    }
  };

  const handleSaveBirthday = async (month: string, day: string) => {
    if (!currentIdol) return;

    try {
      const birthday = `2000-${month}-${day}`;
      await api.put(`/idols/${currentIdol.id}/birthday`, { birthday });
      fetchBirthdays();
    } catch (error) {
      console.error('Save birthday error:', error);
    }
  };

  const sortedIdols = useMemo(() => {
    return [...idols].sort((a, b) => {
      const statusA = getBirthdayStatus(a.birthday, a.days_until);
      const statusB = getBirthdayStatus(b.birthday, b.days_until);

      if (statusA.type === 'today') return -1;
      if (statusB.type === 'today') return 1;
      if (statusA.type === 'unset') return 1;
      if (statusB.type === 'unset') return -1;

      return statusA.days - statusB.days;
    });
  }, [idols]);

  if (sortedIdols.length === 0) return null;

  return (
    <div className="bg-white rounded-xl shadow-sm p-4 border border-pink-100">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-xl">🎂</span>
        <h2 className="font-semibold text-gray-900">生日倒计时</h2>
      </div>

      <div className="space-y-2">
        {sortedIdols.slice(0, 5).map((idol) => {
          const { type, days } = getBirthdayStatus(idol.birthday, idol.days_until);
          const isToday = type === 'today';
          const isUnset = type === 'unset';

          return (
            <div
              key={idol.id}
              className={`flex items-center justify-between p-3 rounded-xl transition-all ${
                isToday
                  ? 'bg-gradient-to-r from-pink-400 to-rose-400 text-white shadow-md'
                  : 'bg-gray-50 hover:bg-pink-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden">
                    {idol.avatar_url ? (
                      <img src={idol.avatar_url} alt={idol.name} className="w-full h-full object-cover" />
                    ) : (
                      <span>⭐</span>
                    )}
                  </div>
                  {isToday && <div className="absolute -top-2 -right-1 text-lg animate-bounce">👑</div>}
                </div>

                <div>
                  <div className={`font-medium text-sm ${isToday ? 'text-white' : 'text-gray-800'}`}>
                    {idol.name}
                  </div>
                  <div className={`text-xs ${isToday ? 'text-pink-100' : 'text-gray-400'}`}>
                    {isUnset ? (
                      <span className="text-orange-400">微博未设置，请手动添加</span>
                    ) : idol.birthday ? (
                      new Date(idol.birthday).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })
                    ) : ''}
                  </div>
                </div>
              </div>

              <div className="text-right">
                {isToday ? (
                  <div className="flex items-center gap-1 font-bold text-sm">
                    <span>🎉 生日快乐!</span>
                  </div>
                ) : isUnset ? (
                  <button
                    onClick={() => { setCurrentIdol(idol); setModalOpen(true); }}
                    className="px-3 py-1 text-xs font-medium bg-white text-pink-500 border border-pink-200 rounded-full hover:bg-pink-50 transition-colors"
                  >
                    设置
                  </button>
                ) : (
                  <div className="flex flex-col items-end">
                    <span className="text-xs text-pink-400">还有</span>
                    <span className="font-bold text-lg text-pink-500 leading-none">
                      {days} <span className="text-xs font-normal">天</span>
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <BirthdayModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveBirthday}
        idolName={currentIdol?.name || ''}
        currentBirthday={currentIdol?.birthday || null}
      />
    </div>
  );
}
