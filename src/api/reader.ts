import axios from 'axios'

export interface GalleryPage {
    pageIndex: number
    pageUrl: string
    thumbUrl: string
    thumbStyle?: string
    trueUrl?: string // 后面异步获取的真实图片链接
}

export interface ReadProgress {
    gid: number
    pageIndex: number
    updatedAt?: number | null
}

// 1. 获取画廊分页列表 (目录)
export const fetchGalleryPages = (gid: number, token: string, page: number) => {
    return axios.get<GalleryPage[]>('/api/reader/pages', {
        params: { gid, token, page }
    })
}

// 2. 解析单张图片的真实链接
export const fetchTrueImageUrl = (url: string) => {
    return axios.get<{ url: string }>('/api/reader/image', {
        params: { url }
    })
}

// 3. 读取阅读进度
export const fetchReadingProgress = (gid: number) => {
    return axios.get<ReadProgress>('/api/reader/progress', {
        params: { gid }
    })
}

// 4. 保存阅读进度
export const saveReadingProgress = (gid: number, pageIndex: number) => {
    return axios.post<ReadProgress>('/api/reader/progress', { gid, pageIndex })
}
