import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import axios from 'axios'; // 务必引入 axios
import type { Gallery } from '../types/gallery';

export const useGalleryStore = defineStore('gallery', () => {
    // ==========================
    // 1. State (数据状态)
    // ==========================
    const galleryList = ref<Gallery[]>([]); // 这是一个蓄水池，存所有已加载的画廊
    const currentPage = ref(1);             // 当前前端页码
    const pageSize = ref(25);               // 前端每页数量
    const isLoading = ref(false);           // 加载状态锁

    const searchString = ref('');
    const sortValue = ref('postedDesc');
    const currentGallery = ref<Gallery | null>(null);

    // 映射表
    const cat2letter: Record<string, string> = {
        language: 'l', parody: 'p', character: 'c', group: 'g',
        artist: 'a', female: 'f', male: 'm', mixed: 'x',
        other: 'o', cosplayer: 'cos', misc: 'misc'
    };

    const isDark = ref(localStorage.getItem('theme') !== 'light')

    // ==========================
    // 2. Getters (计算属性)
    // ==========================

    // 计算当前页面应该显示的 25 条数据
    const displayGalleryList = computed(() => {
        const start = (currentPage.value - 1) * pageSize.value;
        const end = start + pageSize.value;
        // 从蓄水池里切出当前页的数据
        return galleryList.value.slice(start, end);
    });

    // 计算当前已加载的总页数 (用于分页组件的 total 计算)
    // 比如 galleryList 有 50 条，limit 25，那么就有 2 页可供跳转
    const loadedPageCount = computed(() => {
        return Math.ceil(galleryList.value.length / pageSize.value);
    });

    // ==========================
    // 3. Actions (业务动作)
    // ==========================

    const toggleTheme = () => {
        isDark.value = !isDark.value
        // 保存到本地
        localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
        // 切换 DOM 类名 (也可以在 App.vue 里 watch 实现，但在这里做更直接)
        updateHtmlClass()
    }

    // 初始化设置 class
    const updateHtmlClass = () => {
        const html = document.documentElement
        if (isDark.value) {
            html.classList.remove('e-hentai') // 暗黑模式移除 'e-hentai' 类
        } else {
            html.classList.add('e-hentai')    // 亮色模式添加 'e-hentai' 类
        }
    }

    /**
     * 加载指定页码的数据
     * @param targetPage 前端想要看的页码
     * @param isPreload 是否仅仅是预加载（不自动跳转）
     */
    async function loadGalleries(targetPage: number, isPreload = false) {
        // 1. 先计算目标页需要的最小数据量
        // 例如：要看第 3 页，内存里至少得有 (3-1)*25 = 50 条数据以上
        const requiredIndex = (targetPage - 1) * pageSize.value;

        // 如果内存里数据够了，直接切页 (除非是预加载模式)
        if (galleryList.value.length > requiredIndex) {
            if (!isPreload) {
                currentPage.value = targetPage;
            }
            return;
        }

        // 2. 数据不够，向后端请求
        const backendPage = Math.ceil(targetPage / 2);

        try {
            isLoading.value = true;
            const res = await axios.get(`http://localhost:8080/api/gallery/all`, {
                params: {
                    page: backendPage,
                    size: pageSize.value
                }
            });

            const newGalleries = res.data;

            if (newGalleries && newGalleries.length > 0) {
                // 3. 智能去重合并
                const existingMap = new Map(galleryList.value.map(g => [g.gid, g]));
                // 记录合并前的长度
                const oldLength = galleryList.value.length;

                newGalleries.forEach((g: Gallery) => existingMap.set(g.gid, g));

                galleryList.value = Array.from(existingMap.values())
                    .sort((a, b) => b.gid - a.gid);

                // 4. 关键修正：检查合并后，数据是否真的够显示目标页了？
                // 如果后端没新数据（到底了），就不跳转，防止白屏
                if (!isPreload) {
                    if (galleryList.value.length > requiredIndex) {
                        currentPage.value = targetPage;
                    } else {
                        // 数据没增长，说明到底了，停在最后一页
                        // 可以加个提示：ElMessage.warning('没有更多数据了')
                        // 此时 currentPage 保持不变
                    }
                }
            } else {
                console.log("后端返回空，没有更多数据了");
                // 可以在这里加一个全局提示：没有更多数据
            }
        } catch (error) {
            console.error('加载失败:', error);
        } finally {
            isLoading.value = false;
        }
    }

    /**
     * 设置当前选中的画廊 (用于详情页展示)
     */
    function setCurrentGallery(gallery: Gallery) {
        currentGallery.value = gallery;
    }

    const getDisplayTitle = (gallery: Gallery) => {
        return gallery.titleJpn || gallery.title;
    };

    return {
        // State
        galleryList,
        currentPage,
        pageSize,
        isLoading,
        searchString,
        currentGallery, // <--- 新增导出
        cat2letter,
        // Getters
        displayGalleryList,
        loadedPageCount,
        // Actions
        loadGalleries,
        setCurrentGallery, // <--- 新增导出
        getDisplayTitle,

        isDark,          // 导出状态
        toggleTheme,     // 导出切换方法
        updateHtmlClass  // 导出初始化方法
    };
});