import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { Gallery } from '../types/gallery';
import { fetchFavoriteGalleries, fetchRemoteFavoriteGalleries, searchGalleries } from '../api/gallery';

export const useGalleryStore = defineStore('gallery', () => {
    // ==========================
    // 1. State (数据状态)
    // ==========================
    const galleryList = ref<Gallery[]>([]); // 这是一个蓄水池，存所有已加载的画廊
    const currentPage = ref(1);             // 当前前端页码
    const pageSize = ref(25);               // 前端每页数量
    const isLoading = ref(false);           // 加载状态锁

    const searchString = ref('');
    const currentGallery = ref<Gallery | null>(null);

    const isDark = ref(localStorage.getItem('theme') !== 'light')
    const favoriteGidSet = ref<Set<number>>(new Set())
    const remoteFavoritePage = ref(-1)
    const remoteFavoriteLoading = ref(false)
    const activeSearchQuery = ref('')

    const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

    const isTimeoutError = (error: unknown): boolean => {
        if (!error || typeof error !== 'object') {
            return false
        }
        const maybe = error as { code?: string; message?: string }
        const msg = (maybe.message || '').toLowerCase()
        return maybe.code === 'ECONNABORTED' || msg.includes('timeout')
    }

    const searchWithRetry = async (
        q: string,
        page: number,
        size: number,
        maxAttempts = 3
    ): Promise<Gallery[]> => {
        let lastError: unknown = null
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                return await searchGalleries(q, page, size, undefined, false, 'global')
            } catch (error) {
                lastError = error
                if (!isTimeoutError(error) || attempt === maxAttempts) {
                    throw error
                }
                const delay = attempt * 400
                console.warn(`[HomeDebug] backend search timeout, attempt=${attempt}, retryInMs=${delay}, page=${page}`)
                await sleep(delay)
            }
        }
        throw lastError ?? new Error('search retry failed')
    }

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
    async function loadGalleries(targetPage: number, isPreload = false, forceReload = false) {
        console.log(`[HomeDebug] loadGalleries start targetPage=${targetPage}, isPreload=${isPreload}, forceReload=${forceReload}, query='${searchString.value}'`)
        const normalizedQuery = (searchString.value || '').trim();
        if (forceReload || normalizedQuery !== activeSearchQuery.value) {
            activeSearchQuery.value = normalizedQuery;
            galleryList.value = [];
            currentPage.value = 1;
            console.log(`[HomeDebug] reset cache for query='${activeSearchQuery.value}'`)
        }

        // 1. 先计算目标页需要的最小数据量
        // 例如：要看第 3 页，内存里至少得有 (3-1)*25 = 50 条数据以上
        const requiredIndex = (targetPage - 1) * pageSize.value;

        // 如果内存里数据够了，直接切页 (除非是预加载模式)
        if (galleryList.value.length > requiredIndex) {
            if (!isPreload) {
                currentPage.value = targetPage;
            }
            console.log(`[HomeDebug] hit cache, listSize=${galleryList.value.length}, currentPage=${currentPage.value}`)
            return;
        }

        // 2. 数据不够，向后端请求（page 与前端页码一一对应）
        const backendPage = targetPage;

        try {
            isLoading.value = true;
            const newGalleries = await searchWithRetry(
                activeSearchQuery.value,
                backendPage,
                pageSize.value
            );
            console.log('[HomeDebug] backend search rows=', (newGalleries || []).length, 'gids=', (newGalleries || []).map(g => g.gid));

            if (newGalleries && newGalleries.length > 0) {
                // 3. 智能去重合并
                const existingMap = new Map(galleryList.value.map(g => [g.gid, g]));
                newGalleries.forEach((g: Gallery) => existingMap.set(g.gid, g));

                galleryList.value = Array.from(existingMap.values())
                    .sort((a, b) => b.gid - a.gid)
                    .map(g => ({ ...g, favorite: favoriteGidSet.value.has(g.gid) }));
                console.log(`[HomeDebug] merged listSize=${galleryList.value.length}, loadedPageCount=${loadedPageCount.value}`)

                // 4. 关键修正：检查合并后，数据是否真的够显示目标页了？
                // 如果后端没新数据（到底了），就不跳转，防止白屏
                if (!isPreload) {
                    if (galleryList.value.length > requiredIndex) {
                        currentPage.value = targetPage;
                        console.log(`[HomeDebug] auto switch currentPage=${currentPage.value}, requiredIndex=${requiredIndex}, listSize=${galleryList.value.length}`)
                    } else {
                        // 数据没增长，说明到底了，停在最后一页
                        // 可以加个提示：ElMessage.warning('没有更多数据了')
                        // 此时 currentPage 保持不变
                        console.log(`[HomeDebug] keep currentPage=${currentPage.value}, requiredIndex=${requiredIndex}, listSize=${galleryList.value.length}`)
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

    async function refreshFavoriteGidSet() {
        try {
            const favorites = await fetchFavoriteGalleries();
            favoriteGidSet.value = new Set((favorites || []).map(g => g.gid));
        } catch (error) {
            console.error('刷新收藏集合失败:', error);
            favoriteGidSet.value = new Set();
        }
    }

    /**
     * 加载本地收藏列表（一次性）
     */
    async function loadFavoriteGalleries() {
        try {
            isLoading.value = true;
            const localFavorites = await fetchFavoriteGalleries();
            const mergedMap = new Map<number, Gallery>();
            mergeFavoriteGalleries(mergedMap, localFavorites || []);

            // 先显示本地收藏，避免远端抓取慢导致页面空白
            galleryList.value = Array.from(mergedMap.values());
            favoriteGidSet.value = new Set(galleryList.value.map(g => g.gid));
            currentPage.value = 1;
            remoteFavoritePage.value = -1;
            await loadMoreRemoteFavoriteGalleries();
        } catch (error) {
            console.error('加载收藏失败:', error);
        } finally {
            isLoading.value = false;
        }
    }

    async function searchFavoriteGalleries() {
        try {
            isLoading.value = true;
            const q = (searchString.value || '').trim();
            if (!q) {
                await loadFavoriteGalleries();
                return;
            }

            // 收藏搜索量通常不大，一次拉全量后由前端分页显示
            const rows = await searchGalleries(q, 1, 1000, undefined, false, 'favorites');
            galleryList.value = (rows || []).map(g => ({ ...g, favorite: true }));
            favoriteGidSet.value = new Set(galleryList.value.map(g => g.gid));
            currentPage.value = 1;
            remoteFavoritePage.value = -1;
        } catch (error) {
            console.error('收藏搜索失败:', error);
        } finally {
            isLoading.value = false;
        }
    }

    async function loadMoreRemoteFavoriteGalleries() {
        if (remoteFavoriteLoading.value) {
            return;
        }

        remoteFavoriteLoading.value = true;
        const nextPage = remoteFavoritePage.value + 1;
        const batchSize = Math.max(pageSize.value, 1);
        console.log(`[HomeDebug] loadMoreRemoteFavorite start page=${nextPage}, limit=${batchSize}`)
        try {
            const remoteFavorites = await fetchRemoteFavoriteGalleries(nextPage, batchSize);
            const safeRemote = remoteFavorites || [];
            console.log('[HomeDebug] remote favorites rows=', safeRemote.length, 'gids=', safeRemote.map(g => g.gid));

            if (safeRemote.length === 0) {
                return;
            }

            const mergedMap = new Map<number, Gallery>(
                galleryList.value.map(g => [g.gid, { ...g, favorite: true }])
            );
            mergeFavoriteGalleries(mergedMap, safeRemote);

            galleryList.value = Array.from(mergedMap.values());
            favoriteGidSet.value = new Set(galleryList.value.map(g => g.gid));
            remoteFavoritePage.value = nextPage;
            console.log(`[HomeDebug] remote favorites merged listSize=${galleryList.value.length}, remoteFavoritePage=${remoteFavoritePage.value}`)
        } catch (error) {
            console.error('加载远端收藏下一页失败:', error);
        } finally {
            remoteFavoriteLoading.value = false;
        }
    }

    function mergeFavoriteGalleries(targetMap: Map<number, Gallery>, incoming: Gallery[]) {
        incoming.forEach(g => {
            const existing = targetMap.get(g.gid);
            targetMap.set(g.gid, { ...(existing ?? g), ...g, favorite: true });
        });
    }

    function updateGalleryFavorite(gid: number, favorite: boolean) {
        if (favorite) {
            favoriteGidSet.value.add(gid);
        } else {
            favoriteGidSet.value.delete(gid);
        }

        const idx = galleryList.value.findIndex(g => g.gid === gid);
        if (idx >= 0) {
            const existing = galleryList.value[idx];
            if (existing) {
                galleryList.value[idx] = { ...existing, favorite };
            }
        }
        if (currentGallery.value?.gid === gid) {
            currentGallery.value = { ...currentGallery.value, favorite };
        }
    }

    /**
     * 设置当前选中的画廊 (用于详情页展示)
     */
    function setCurrentGallery(gallery: Gallery) {
        currentGallery.value = gallery;
    }

    const getDisplayTitle = (gallery: Gallery) => {
        return gallery.title_jpn || gallery.title;
    };

    return {
        // State
        galleryList,
        currentPage,
        pageSize,
        isLoading,
        searchString,
        currentGallery, // <--- 新增导出
        // Getters
        displayGalleryList,
        loadedPageCount,
        remoteFavoriteLoading,
        // Actions
        loadGalleries,
        refreshFavoriteGidSet,
        loadFavoriteGalleries,
        searchFavoriteGalleries,
        loadMoreRemoteFavoriteGalleries,
        updateGalleryFavorite,
        setCurrentGallery, // <--- 新增导出
        getDisplayTitle,

        isDark,          // 导出状态
        toggleTheme,     // 导出切换方法
        updateHtmlClass  // 导出初始化方法
    };
});
