// src/api/gallery.ts
import axios from 'axios';
import type { Gallery } from '../types/gallery';

// 创建一个统一的请求实例
const request = axios.create({
    baseURL: 'http://localhost:8080/api', // 你的后端地址
    timeout: 10000
});

// 1. 获取所有画廊列表 (对应开源项目的 load-book-list)
export const fetchAllGalleries = async (): Promise<Gallery[]> => {
    const response = await request.get<Gallery[]>('/gallery/all');
    return response.data;
};

// 2. 抓取新画廊 (对应开源项目的 metadata 获取逻辑)
export const fetchNewGallery = async (gid: number, token: string) => {
    const response = await request.get(`/gallery/fetch?gid=${gid}&token=${token}`);
    return response.data;
};

export default request;