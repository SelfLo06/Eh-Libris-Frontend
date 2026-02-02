<template>
  <div class="home-container">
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
          <el-tooltip content="标签统计分析" placement="bottom">
            <el-button circle :icon="PieChart" @click="tagGraphRef?.displayTagGraph()" />
          </el-tooltip>

          <el-tooltip content="刷新列表" placement="bottom">
            <el-button circle :icon="Refresh" @click="loadGalleries(1)" />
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

        <div class="load-more-trigger" v-if="currentPage === loadedPageCount">
          <el-button type="primary" plain :loading="isLoading" @click="loadNextBatch">
            预加载下一批数据
          </el-button>
        </div>
      </div>
    </el-main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Search, Refresh, Moon, Sunny, PieChart } from '@element-plus/icons-vue'

// 组件引入
import GalleryCard from '../components/GalleryCard.vue'
import TagGraph from '../components/TagGraph.vue'
import { useGalleryStore } from '../store/galleryStore'
import type { Gallery } from '../types/gallery'

// === 初始化 ===
const router = useRouter()
const store = useGalleryStore()
const {
  galleryList,
  displayGalleryList,
  searchString,
  currentPage,
  pageSize,
  loadedPageCount,
  isLoading,
  isDark
} = storeToRefs(store)

const { loadGalleries, setCurrentGallery, toggleTheme } = store // <--- 获取 toggleTheme

// 初始化加载
onMounted(() => {
  // 如果 Store 里没数据，才加载（保留列表状态）
  if (galleryList.value.length === 0) {
    loadGalleries(1)
  }
})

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
  loadGalleries(1)
}

// === 搜索与分页 ===
const handleSearch = () => {
  // 这里目前是前端过滤（依赖 Store 中的 getter），如果要做后端搜索需调用 API
  console.log('Search triggered:', searchString.value)
}

const handlePageChange = (val: number) => {
  // 智能分页：如果往后翻页且内存中没数据了，才去请求后端
  loadGalleries(val)
  // 滚回顶部
  document.querySelector('.main-content')?.scrollTo({ top: 0, behavior: 'smooth' })
}

const loadNextBatch = async () => {
  // 强制预加载下一页数据到内存
  await loadGalleries(loadedPageCount.value + 1, true)
}

// === 图表组件交互 ===
const tagGraphRef = ref<InstanceType<typeof TagGraph> | null>(null)

const handleGraphSearch = (query: string) => {
  searchString.value = query
  // 可以在这里触发更复杂的搜索逻辑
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