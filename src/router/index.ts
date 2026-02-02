import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import GalleryDetailView from '../views/GalleryDetailView.vue'
import ReaderView from '../views/ReaderView.vue'

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: [
        {
            path: '/',
            name: 'home',
            component: HomeView
        },
        {
            // 详情页：带上 GID 和 Token
            path: '/gallery/:gid/:token',
            name: 'gallery',
            component: GalleryDetailView,
            props: true
        },
        {
            // 阅读页
            path: '/read/:gid/:token',
            name: 'reader',
            component: ReaderView,
            props: true
        }
    ]
})

export default router