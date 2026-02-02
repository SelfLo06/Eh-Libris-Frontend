<template>
  <div class="home-container" :class="{ 'dark-mode': isDark }">
    <el-header class="tool-bar">
      <el-row :gutter="20" align="middle" style="width: 100%">
        <el-col :span="4">
          <h3 class="app-title" @click="resetHome">Eh-Libris</h3>
        </el-col>

        <el-col :span="12">
          <el-input
              v-model="searchString"
              placeholder="Search gallery..."
              class="search-input"
              clearable
              @keyup.enter="handleSearch"
              @clear="handleSearch"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
        </el-col>

        <el-col :span="8" class="tool-buttons">
          <el-tooltip :content="isFavoritesMode ? '返回全部' : '仅看收藏'" placement="bottom">
            <el-button
                circle
                :icon="StarFilled"
                :type="isFavoritesMode ? 'warning' : undefined"
                @click="goToFavorites"
            />
          </el-tooltip>

          <el-tooltip content="标签统计分析" placement="bottom">
            <el-button circle :icon="PieChart" @click="tagGraphRef?.displayTagGraph()" />
          </el-tooltip>

          <el-tooltip content="刷新列表" placement="bottom">
            <el-button circle :icon="Refresh" @click="refreshCurrentMode" />
          </el-tooltip>

          <el-tooltip content="切换日/夜模式" placement="bottom">
            <el-button circle :icon="isDark ? Moon : Sunny" @click="toggleTheme" />
          </el-tooltip>
        </el-col>
      </el-row>

      <TagGraph ref="tagGraphRef" @search="handleGraphSearch" />
    </el-header>

    <el-main class="main-content" v-loading="isLoading">
      <div class="gallery-grid" v-if="galleryList.length > 0">
        <GalleryCard
            v-for="item in displayGalleryList"
            :key="item.gid"
            :gallery="item"
            @viewDetail="goToDetail(item)"
        />
      </div>

      <el-empty v-else description="暂无数据，请尝试刷新或检查后端连接" />

      <div class="pagination-footer" v-if="galleryList.length > 0">
        <el-pagination
            background
            layout="prev, pager, next"
            :page-size="pageSize"
            :total="galleryList.length"
            v-model:current-page="currentPage"
            @current-change="handlePageChange"
            class="pagination-bar"
        />

        <div class="load-more-trigger" v-if="!isFavoritesMode && currentPage === loadedPageCount">
          <el-button type="primary" plain :loading="isLoading" @click="loadNextPage">
            加载下一页
          </el-button>
        </div>

        <div class="load-more-trigger" v-if="isFavoritesMode && !searchString.trim() && currentPage === loadedPageCount">
          <el-button type="warning" plain :loading="remoteFavoriteLoading" @click="loadNextFavoritePage">
            加载下一页收藏
          </el-button>
        </div>
      </div>
    </el-main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Search, Refresh, Moon, Sunny, PieChart, StarFilled } from '@element-plus/icons-vue'

// 组件引入
import GalleryCard from '../components/GalleryCard.vue'
import TagGraph from '../components/TagGraph.vue'
import { useGalleryStore } from '../store/galleryStore'
import type { Gallery } from '../types/gallery'

// === 初始化 ===
const route = useRoute()
const router = useRouter()
const store = useGalleryStore()
const {
  galleryList,
  displayGalleryList,
  searchString,
  currentPage,
  pageSize,
  loadedPageCount,
  remoteFavoriteLoading,
  isLoading,
  isDark
} = storeToRefs(store)

const { loadGalleries, refreshFavoriteGidSet, loadFavoriteGalleries, searchFavoriteGalleries, loadMoreRemoteFavoriteGalleries, setCurrentGallery, toggleTheme } = store // <--- 获取 toggleTheme
const isFavoritesMode = computed(() => route.query.favorites === '1')
const UNIFIED_PAGE_SIZE = 25

const applyModeLoad = () => {
  pageSize.value = UNIFIED_PAGE_SIZE
  if (isFavoritesMode.value) {
    if (searchString.value.trim()) {
      searchFavoriteGalleries()
    } else {
      loadFavoriteGalleries()
    }
  } else {
    refreshFavoriteGidSet().then(() => loadGalleries(1, false, true))
  }
}

// 初始化加载
onMounted(() => applyModeLoad())
watch(() => route.query.favorites, () => applyModeLoad())

// === 导航逻辑 ===
// 跳转详情页
const goToDetail = (gallery: Gallery) => {
  // 将当前点击的画廊存入 store，这样详情页可以直接读取，无需再次请求 API
  setCurrentGallery(gallery)
  // 路由跳转
  router.push(`/gallery/${gallery.gid}/${gallery.token}`)
}

const resetHome = () => {
  searchString.value = ''
  if (isFavoritesMode.value) {
    router.push({ path: '/', query: {} })
    return
  }
  loadGalleries(1, false, true)
}

const goToFavorites = () => {
  if (isFavoritesMode.value) {
    router.push({ path: '/', query: {} })
  } else {
    router.push({ path: '/', query: { favorites: '1' } })
  }
}

const refreshCurrentMode = () => {
  if (isFavoritesMode.value) {
    if (searchString.value.trim()) {
      searchFavoriteGalleries()
    } else {
      loadFavoriteGalleries()
    }
  } else {
    loadGalleries(1, false, true)
  }
}

// === 搜索与分页 ===
const handleSearch = () => {
  if (isFavoritesMode.value) {
    searchFavoriteGalleries()
    return
  }
  loadGalleries(1, false, true)
}

const handlePageChange = async (val: number) => {
  // 智能分页：如果往后翻页且内存中没数据了，才去请求后端
  if (isFavoritesMode.value) {
    if (searchString.value.trim()) {
      currentPage.value = val
      document.querySelector('.main-content')?.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    const beforeLoadedPageCount = loadedPageCount.value
    currentPage.value = val
    if (val === loadedPageCount.value) {
      await loadMoreRemoteFavoriteGalleries()
      if (loadedPageCount.value > beforeLoadedPageCount && currentPage.value === beforeLoadedPageCount) {
        currentPage.value = beforeLoadedPageCount + 1
      }
    }
  } else {
    const requiredIndex = (val - 1) * pageSize.value
    if (galleryList.value.length > requiredIndex) {
      currentPage.value = val
      console.log(`[HomeDebug] handlePageChange cache hit val=${val}, requiredIndex=${requiredIndex}, listSize=${galleryList.value.length}`)
    } else {
      await loadGalleries(val)
    }
  }
  // 滚回顶部
  document.querySelector('.main-content')?.scrollTo({ top: 0, behavior: 'smooth' })
}

const loadNextFavoritePage = async () => {
  const beforeLoadedPageCount = loadedPageCount.value
  await loadMoreRemoteFavoriteGalleries()
  if (loadedPageCount.value > beforeLoadedPageCount) {
    currentPage.value = Math.min(beforeLoadedPageCount + 1, loadedPageCount.value)
    document.querySelector('.main-content')?.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const loadNextPage = async () => {
  if (isLoading.value) {
    console.log('[HomeDebug] loadNextPage ignored: loading')
    return
  }
  const beforeLoadedPageCount = loadedPageCount.value
  const target = beforeLoadedPageCount + 1
  console.log(`[HomeDebug] loadNextPage click current=${currentPage.value}, loaded=${beforeLoadedPageCount}, target=${target}`)
  await loadGalleries(target, false)
  if (loadedPageCount.value >= target && currentPage.value !== target) {
    currentPage.value = target
    console.log(`[HomeDebug] loadNextPage forced jump target=${target}, loaded=${loadedPageCount.value}`)
  } else {
    console.log(`[HomeDebug] loadNextPage end current=${currentPage.value}, loaded=${loadedPageCount.value}, target=${target}`)
  }
  document.querySelector('.main-content')?.scrollTo({ top: 0, behavior: 'smooth' })
}

// === 图表组件交互 ===
const tagGraphRef = ref<InstanceType<typeof TagGraph> | null>(null)

const handleGraphSearch = (query: string) => {
  searchString.value = query
  handleSearch()
}
</script>

<style scoped>
.home-container {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color);
}

/* 顶部工具栏 */
.tool-bar {
  height: 64px;
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--el-border-color);
  background-color: var(--el-bg-color-overlay);
  padding: 0 24px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  z-index: 10;
}

.app-title {
  margin: 0;
  color: var(--el-text-color-primary);
  font-weight: 700;
  font-size: 20px;
  cursor: pointer;
  user-select: none;
}

.search-input {
  max-width: 600px;
}

.tool-buttons {
  text-align: right;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

/* 内容区域 */
.main-content {
  flex: 1;
  overflow-y: auto; /* 独立滚动区域 */
  padding: 24px;
}

.gallery-grid {
  display: grid;
  /* 响应式 Grid 布局：卡片最小宽度 220px */
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 24px;
  justify-content: center;
  padding-bottom: 40px;
}

/* 底部区域 */
.pagination-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  margin-top: 20px;
  padding-bottom: 20px;
}

.load-more-trigger {
  margin-top: 10px;
}

/* 暗色模式下增强工具按钮与分页对比度 */
.home-container.dark-mode .tool-buttons :deep(.el-button.is-circle) {
  background-color: #2d313a;
  border-color: #555b66;
  color: #d8dee9;
}

.home-container.dark-mode .tool-buttons :deep(.el-button.is-circle:hover) {
  background-color: #3a404c;
  border-color: #6f7684;
  color: #ffffff;
}

.home-container.dark-mode .tool-buttons :deep(.el-button.is-circle.el-button--warning) {
  color: #ffffff;
  border-color: var(--el-color-warning);
}

.home-container.dark-mode :deep(.pagination-bar.is-background .btn-prev),
.home-container.dark-mode :deep(.pagination-bar.is-background .btn-next),
.home-container.dark-mode :deep(.pagination-bar.is-background .el-pager li) {
  background-color: #2d313a;
  border: 1px solid #555b66;
  color: #d8dee9;
}

.home-container.dark-mode :deep(.pagination-bar.is-background .el-pager li.is-active) {
  background-color: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #ffffff;
}

.home-container.dark-mode :deep(.pagination-bar.is-background .btn-prev.is-disabled),
.home-container.dark-mode :deep(.pagination-bar.is-background .btn-next.is-disabled) {
  opacity: 0.45;
}

/* 移动端适配微调 */
@media (max-width: 768px) {
  .tool-bar {
    padding: 0 10px;
  }
  .app-title {
    font-size: 16px;
  }
}
</style>
