<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { Search, Refresh, Moon, Sunny } from '@element-plus/icons-vue' // 需安装图标库
import { useGalleryStore } from './store/galleryStore'
import { storeToRefs } from 'pinia'
import GalleryCard from './components/GalleryCard.vue'

// 连接 Store
const store = useGalleryStore()
const {
  galleryList,
  displayGalleryList,
  searchString,
  currentPage,
  pageSize,
  loadedPageCount,
  isLoading
} = storeToRefs(store)
const { loadGalleries } = store

// 主题切换逻辑
const isDark = ref(true)
const toggleTheme = () => {
  isDark.value = !isDark.value
  const html = document.documentElement
  if (isDark.value) {
    html.classList.remove('e-hentai')
  } else {
    html.classList.add('e-hentai')
  }
}

// 搜索逻辑
const handleSearch = () => {
  console.log('搜索关键词:', searchString.value)
  // 后续对接搜索逻辑
}

// 分页相关
// 初始化加载第一页
onMounted(() => {
  loadGalleries(1)
})

// 处理分页点击
const handlePageChange = (val: number) => {
  loadGalleries(val)
}

// 手动加载下一批（Preload 模式）
const loadNextBatch = async () => {
  // 传入 true，表示这是“预加载”，只拉数据，不要自动跳到下一页
  // 让用户看到数据加载进来了，分页条变长了，自己去点下一页
  await loadGalleries(loadedPageCount.value + 1, true)
}

</script>

<template>
  <div class="app-container">
    <el-header class="tool-bar">
      <el-row :gutter="20" align="middle" style="width: 100%">
        <el-col :span="4">
          <h3 class="app-title">Eh-Libris</h3>
        </el-col>

        <el-col :span="12">
          <el-input
              v-model="searchString"
              placeholder="Search..."
              class="search-input"
              clearable
              @keyup.enter="handleSearch"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
        </el-col>

        <el-col :span="8" class="tool-buttons">
          <el-button circle :icon="Refresh" @click="loadGalleries(1)" title="刷新" />
          <el-button circle :icon="isDark ? Sunny : Moon" @click="toggleTheme" title="切换主题" />
        </el-col>
      </el-row>
    </el-header>

    <el-main class="main-content">
      <div class="gallery-grid" v-if="galleryList.length > 0">
        <GalleryCard
            v-for="item in displayGalleryList"
            :key="item.gid"
            :gallery="item"
        />
      </div>

      <el-empty v-else description="暂无数据，请确保后端服务已启动" />
    </el-main>

    <el-pagination
        v-if="galleryList.length > 0"
        layout="prev, pager, next"
        :page-size="pageSize"
        :total="galleryList.length"
        v-model:current-page="currentPage"
        @current-change="handlePageChange"
    />

    <div class="load-more-trigger" v-if="currentPage === loadedPageCount">
      <el-button :loading="isLoading" @click="loadNextBatch">加载更多数据</el-button>
    </div>

  </div>
</template>

<style scoped>
/* 局部样式，微调布局 */
.app-container {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color); /* 使用我们定义的全局变量 */
}

.tool-bar {
  height: 60px;
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--el-border-color);
  background-color: var(--el-bg-color-overlay);
  padding: 0 20px;
}

.app-title {
  margin: 0;
  color: var(--el-text-color-primary);
  font-weight: 600;
}

.tool-buttons {
  text-align: right;
}

.main-content {
  flex: 1;
  overflow-y: auto; /* 让内容区独立滚动 */
  padding: 20px;
}

.gallery-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  justify-content: center;
}
</style>