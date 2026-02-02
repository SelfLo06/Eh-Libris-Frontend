// src/api/gallery.ts
import axios from 'axios';
import type { Gallery } from '../types/gallery';

// 创建一个统一的请求实例
const request = axios.create({
    baseURL: 'http://localhost:8080/api', // 你的后端地址
    // 后端会二次请求远端站点，弱网下 30s 仍可能不够；设为 0 避免前端提前超时中断。
    timeout: 0
});

const isTimeoutError = (error: unknown): boolean => {
    if (!axios.isAxiosError(error)) {
        return false;
    }
    return error.code === 'ECONNABORTED' || (error.message || '').toLowerCase().includes('timeout');
};

const withTimeoutRetry = async <T>(task: () => Promise<T>, label: string): Promise<T> => {
    try {
        return await task();
    } catch (error) {
        if (isTimeoutError(error)) {
            console.warn(`[ApiDebug] ${label} timeout, retry once`);
            return await task();
        }
        throw error;
    }
};

// 1. 获取所有画廊列表 (对应开源项目的 load-book-list)
export const fetchAllGalleries = async (): Promise<Gallery[]> => {
    const response = await request.get<Gallery[]>('/gallery/all');
    return response.data;
};

export const searchGalleries = async (
    q = '',
    page = 1,
    size = 25,
    minRating?: number,
    strict = false,
    scope = 'global'
): Promise<Gallery[]> => {
    const response = await withTimeoutRetry(
        () => request.get<Gallery[]>('/gallery/search', {
            params: { q, page, size, minRating, strict, scope }
        }),
        'searchGalleries'
    );
    return response.data;
};

// 2. 抓取新画廊 (对应开源项目的 metadata 获取逻辑)
export const fetchNewGallery = async (gid: number, token: string) => {
    const response = await request.get(`/gallery/fetch?gid=${gid}&token=${token}`);
    return response.data;
};

export const fetchFavoriteGalleries = async (): Promise<Gallery[]> => {
    const response = await request.get<Gallery[]>('/gallery/favorites');
    return response.data;
};

export const fetchRemoteFavoriteGalleries = async (page = 0, limit = 25): Promise<Gallery[]> => {
    const response = await request.get<Gallery[]>('/gallery/favorites/remote', {
        params: { page, limit }
    });
    return response.data;
};

export interface FavoriteStatus {
    gid: number
    favorite: boolean
    favCat?: number
    favNote?: string
    updatedAt?: number
}

export const fetchFavoriteStatus = async (gid: number): Promise<FavoriteStatus> => {
    const response = await request.get<FavoriteStatus>(`/gallery/favorite/${gid}`);
    return response.data;
};

export const saveFavorite = async (gid: number, token: string, favCat = 0, favNote = ''): Promise<FavoriteStatus> => {
    const response = await request.post<FavoriteStatus>('/gallery/favorite', { gid, token, favCat, favNote });
    return response.data;
};

export const removeFavorite = async (gid: number): Promise<FavoriteStatus> => {
    const response = await request.delete<FavoriteStatus>(`/gallery/favorite/${gid}`);
    return response.data;
};

export default request;
