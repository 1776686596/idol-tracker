'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import api from '@/lib/api';

interface GalleryImage {
  id: number;
  url: string;
  idol_name: string;
  idol_avatar: string;
  post_time: string;
  post_text: string;
}

export default function GalleryPage() {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [selectedImage, setSelectedImage] = useState<GalleryImage | null>(null);
  const [page, setPage] = useState(1);
  const observerTarget = useRef<HTMLDivElement>(null);

  const fetchImages = useCallback(async (pageNum: number) => {
    if (loading) return;
    setLoading(true);

    try {
      const res = await api.get(`/posts/images?page=${pageNum}&limit=20`);
      if (res.data.success) {
        const newImages = res.data.images;
        if (pageNum === 1) {
          setImages(newImages);
        } else {
          setImages(prev => [...prev, ...newImages]);
        }
        setHasMore(newImages.length >= 20);
        setPage(pageNum);
      }
    } catch (error) {
      console.error('Fetch images error:', error);
    } finally {
      setLoading(false);
    }
  }, [loading]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      window.location.href = '/login';
      return;
    }
    fetchImages(1);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) {
          fetchImages(page + 1);
        }
      },
      { threshold: 0.5 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [hasMore, loading, page]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-pink-50 to-white">
      {/* 导航栏 */}
      <header className="bg-white/80 backdrop-blur-md shadow-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/dashboard" className="text-gray-500 hover:text-gray-700 flex items-center gap-2">
            <span>←</span>
            <span>返回主页</span>
          </Link>
          <h1 className="text-xl font-bold text-pink-600">🌸 纯享美颜墙</h1>
          <div className="w-20"></div>
        </div>
      </header>

      {/* 副标题 */}
      <div className="text-center py-6">
        <p className="text-pink-400 text-sm">收集每一个心动瞬间</p>
      </div>

      {/* 瀑布流容器 */}
      <div className="max-w-7xl mx-auto px-4 pb-8">
        {images.length === 0 && !loading ? (
          <div className="text-center py-20 text-gray-500">
            <div className="text-6xl mb-4">📷</div>
            <p>暂无图片</p>
            <p className="text-sm mt-2">关注爱豆后，这里会展示TA的美照</p>
          </div>
        ) : (
          <div className="columns-2 md:columns-3 lg:columns-4 gap-4 space-y-4">
            {images.map((img) => (
              <div
                key={`${img.id}-${img.url}`}
                className="group break-inside-avoid relative overflow-hidden rounded-2xl bg-white shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-xl cursor-pointer"
                onClick={() => setSelectedImage(img)}
              >
                <img
                  src={img.url}
                  alt={img.post_text}
                  className="w-full h-auto object-cover transform transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />

                {/* 遮罩层 */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 flex flex-col justify-end p-4">
                  <div className="text-white">
                    <div className="flex items-center gap-2 mb-1">
                      {img.idol_avatar && (
                        <img src={img.idol_avatar} alt="" className="w-6 h-6 rounded-full" />
                      )}
                      <span className="font-bold text-sm">{img.idol_name}</span>
                    </div>
                    <div className="text-xs text-gray-200">
                      {new Date(img.post_time).toLocaleDateString('zh-CN')}
                    </div>
                  </div>
                </div>

                {/* 放大图标 */}
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <div className="bg-white/20 backdrop-blur-md p-1.5 rounded-full text-white">
                    🔍
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 加载状态 */}
        <div ref={observerTarget} className="flex justify-center py-8">
          {loading && (
            <div className="flex items-center gap-2 text-pink-400 animate-pulse">
              <span className="text-xl animate-spin">🌸</span>
              <span className="text-sm font-medium">正在收集美图...</span>
            </div>
          )}
          {!hasMore && images.length > 0 && (
            <p className="text-gray-400 text-sm">已经到底啦~</p>
          )}
        </div>
      </div>

      {/* Lightbox 大图查看 */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
          onClick={() => setSelectedImage(null)}
        >
          <button
            onClick={() => setSelectedImage(null)}
            className="absolute top-4 right-4 text-white/70 hover:text-white hover:bg-white/10 p-2 rounded-full transition-colors z-50 text-2xl"
          >
            ✕
          </button>

          <div className="relative max-w-5xl w-full max-h-[90vh] flex flex-col items-center" onClick={e => e.stopPropagation()}>
            <img
              src={selectedImage.url}
              alt={selectedImage.post_text}
              className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
            />
            <div className="mt-4 text-white/90 text-center max-w-2xl">
              <div className="flex items-center justify-center gap-2 mb-2">
                {selectedImage.idol_avatar && (
                  <img src={selectedImage.idol_avatar} alt="" className="w-8 h-8 rounded-full" />
                )}
                <span className="text-lg font-medium">{selectedImage.idol_name}</span>
                <span className="text-gray-400">·</span>
                <span className="text-gray-400">{new Date(selectedImage.post_time).toLocaleDateString('zh-CN')}</span>
              </div>
              {selectedImage.post_text && (
                <p className="text-sm text-gray-300 font-light line-clamp-2 px-4">{selectedImage.post_text}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
