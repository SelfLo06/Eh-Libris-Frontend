import axios from 'axios'

export interface GalleryPage {
    pageIndex: number
    pageUrl: string
    thumbUrl: string
    trueUrl?: string // 后面异步获取的真实图片链接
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