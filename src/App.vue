<!--// App.vue-->
<!--<script setup lang="ts">-->
<!--import { ref, onMounted } from 'vue'-->
<!--import { Search, Refresh, Moon, Sunny } from '@element-plus/icons-vue' // 需安装图标库-->
<!--import { useGalleryStore } from './store/galleryStore'-->
<!--import { storeToRefs } from 'pinia'-->
<!--import GalleryCard from './components/GalleryCard.vue'-->
<!--import GalleryDetailDialog from './components/GalleryDetailDialog.vue' // <-&#45;&#45; 引入新组件-->
<!--import type { Gallery } from './types/gallery'-->
<!--import { PieChart } from '@element-plus/icons-vue'-->
<!--import TagGraph from './components/TagGraph.vue'-->
<!--import GalleryViewer from './components/GalleryViewer.vue'-->

<!--// 连接 Store-->
<!--const store = useGalleryStore()-->
<!--const {-->
<!--  galleryList,-->
<!--  displayGalleryList,-->
<!--  searchString,-->
<!--  currentPage,-->
<!--  pageSize,-->
<!--  loadedPageCount,-->
<!--  isLoading-->
<!--} = storeToRefs(store)-->
<!--const { loadGalleries } = store-->

<!--// 主题切换逻辑-->
<!--const isDark = ref(true)-->
<!--const toggleTheme = () => {-->
<!--  isDark.value = !isDark.value-->
<!--  const html = document.documentElement-->
<!--  if (isDark.value) {-->
<!--    html.classList.remove('e-hentai')-->
<!--  } else {-->
<!--    html.classList.add('e-hentai')-->
<!--  }-->
<!--}-->

<!--// 搜索逻辑-->
<!--const handleSearch = () => {-->
<!--  console.log('搜索关键词:', searchString.value)-->
<!--  // 后续对接搜索逻辑-->
<!--}-->

<!--// 分页相关-->
<!--// 初始化加载第一页-->
<!--onMounted(() => {-->
<!--  loadGalleries(1)-->
<!--})-->

<!--// 处理分页点击-->
<!--const handlePageChange = (val: number) => {-->
<!--  loadGalleries(val)-->
<!--}-->

<!--// 手动加载下一批（Preload 模式）-->
<!--const loadNextBatch = async () => {-->
<!--  // 传入 true，表示这是“预加载”，只拉数据，不要自动跳到下一页-->
<!--  // 让用户看到数据加载进来了，分页条变长了，自己去点下一页-->
<!--  await loadGalleries(loadedPageCount.value + 1, true)-->
<!--}-->

<!--// 详情页状态控制-->
<!--const showDetail = ref(false)-->
<!--const currentGallery = ref<Gallery | null>(null)-->

<!--// 处理卡片点击-->
<!--const handleViewDetail = (gallery: Gallery) => {-->
<!--  currentGallery.value = gallery-->
<!--  showDetail.value = true-->
<!--}-->

<!--const tagGraphRef = ref<InstanceType<typeof TagGraph> | null>(null)-->

<!--// 处理图表组件传回来的搜索-->
<!--const handleGraphSearch = (query: string) => {-->
<!--  searchString.value = query // 更新搜索框-->
<!--  // 这里可以触发实际搜索逻辑，目前我们先打印-->
<!--  console.log('图表触发搜索:', query)-->
<!--}-->

<!--const showReader = ref(false)-->
<!--const readingGallery = ref<Gallery | null>(null)-->

<!--// 处理点击“阅读”-->
<!--const handleRead = (gallery: Gallery) => {-->
<!--  readingGallery.value = gallery-->
<!--  showReader.value = true-->
<!--}-->

<!--</script>-->

<!--<template>-->
<!--  <div class="app-container">-->
<!--    <el-header class="tool-bar">-->
<!--      <el-row :gutter="20" align="middle" style="width: 100%">-->
<!--        <el-col :span="4">-->
<!--          <h3 class="app-title">Eh-Libris</h3>-->
<!--        </el-col>-->

<!--        <el-col :span="12">-->
<!--          <el-input-->
<!--              v-model="searchString"-->
<!--              placeholder="Search..."-->
<!--              class="search-input"-->
<!--              clearable-->
<!--              @keyup.enter="handleSearch"-->
<!--          >-->
<!--            <template #prefix>-->
<!--              <el-icon><Search /></el-icon>-->
<!--            </template>-->
<!--          </el-input>-->
<!--        </el-col>-->

<!--        <el-col :span="8" class="tool-buttons">-->
<!--          <el-button circle :icon="PieChart" @click="tagGraphRef?.displayTagGraph()" title="标签分析" />-->

<!--          <el-button circle :icon="Refresh" @click="loadGalleries(1)" title="刷新" />-->
<!--          <el-button circle :icon="isDark ? Sunny : Moon" @click="toggleTheme" title="切换主题" />-->
<!--        </el-col>-->

<!--        <TagGraph ref="tagGraphRef" @search="handleGraphSearch" />-->
<!--      </el-row>-->
<!--    </el-header>-->

<!--    <el-main class="main-content">-->
<!--      <div class="gallery-grid" v-if="galleryList.length > 0">-->
<!--        <GalleryCard-->
<!--            v-for="item in displayGalleryList"-->
<!--            :key="item.gid"-->
<!--            :gallery="item"-->
<!--            @viewDetail="handleViewDetail(item)"-->
<!--        />-->
<!--      </div>-->

<!--      <el-empty v-else description="暂无数据，请确保后端服务已启动" />-->
<!--    </el-main>-->

<!--    <GalleryDetailDialog-->
<!--        v-model="showDetail"-->
<!--        :gallery="currentGallery"-->
<!--        @read="handleRead"-->
<!--    />-->
<!--    <GalleryViewer-->
<!--        v-if="readingGallery"-->
<!--        v-model:visible="showReader"-->
<!--        :gid="readingGallery.gid"-->
<!--        :token="readingGallery.token"-->
<!--        :total-pages="Number(readingGallery.filecount)"-->
<!--    />-->

<!--    <el-pagination-->
<!--        v-if="galleryList.length > 0"-->
<!--        layout="prev, pager, next"-->
<!--        :page-size="pageSize"-->
<!--        :total="galleryList.length"-->
<!--        v-model:current-page="currentPage"-->
<!--        @current-change="handlePageChange"-->
<!--    />-->

<!--    <div class="load-more-trigger" v-if="currentPage === loadedPageCount">-->
<!--      <el-button :loading="isLoading" @click="loadNextBatch">加载更多数据</el-button>-->
<!--    </div>-->

<!--  </div>-->
<!--</template>-->

<!--<style scoped>-->
<!--/* 局部样式，微调布局 */-->
<!--.app-container {-->
<!--  height: 100vh;-->
<!--  display: flex;-->
<!--  flex-direction: column;-->
<!--  background-color: var(&#45;&#45;el-bg-color); /* 使用我们定义的全局变量 */-->
<!--}-->

<!--.tool-bar {-->
<!--  height: 60px;-->
<!--  display: flex;-->
<!--  align-items: center;-->
<!--  border-bottom: 1px solid var(&#45;&#45;el-border-color);-->
<!--  background-color: var(&#45;&#45;el-bg-color-overlay);-->
<!--  padding: 0 20px;-->
<!--}-->

<!--.app-title {-->
<!--  margin: 0;-->
<!--  color: var(&#45;&#45;el-text-color-primary);-->
<!--  font-weight: 600;-->
<!--}-->

<!--.tool-buttons {-->
<!--  text-align: right;-->
<!--}-->

<!--.main-content {-->
<!--  flex: 1;-->
<!--  overflow-y: auto; /* 让内容区独立滚动 */-->
<!--  padding: 20px;-->
<!--}-->

<!--.gallery-grid {-->
<!--  display: flex;-->
<!--  flex-wrap: wrap;-->
<!--  gap: 16px;-->
<!--  justify-content: center;-->
<!--}-->
<!--</style>-->

<script setup lang="ts">
// App.vue 现在非常轻量，只负责渲染路由
import { onMounted } from 'vue'
import { useGalleryStore } from './store/galleryStore'

const store = useGalleryStore()

// 初始化时应用主题
onMounted(() => {
  store.updateHtmlClass()
})
</script>

<template>
  <router-view v-slot="{ Component }">
    <transition name="fade" mode="out-in">
      <component :is="Component" />
    </transition>
  </router-view>
</template>

<style>
/* === 全局样式重置 & 变量定义 === */
:root {
  /* 默认暗黑模式变量 */
  --el-bg-color: #1a1a1a;
  --el-bg-color-overlay: #222222;
  --el-text-color-primary: #e5eaf3;
  --el-text-color-regular: #cfd3dc;
  --el-text-color-secondary: #a8abb2;
  --el-border-color: #4c4d4f;
  --el-border-color-lighter: #363637;
  --el-fill-color-light: #262727;
  --el-mask-color-extra-light: rgba(0, 0, 0, 0.8);

  /* 品牌色 */
  --el-color-primary: #409eff;
}

/* 亮色模式 (羊皮纸风格) */
html.e-hentai {
  background-color: #e2e0d2;
  color: #000;

  --el-bg-color: #e2e0d2;
  --el-bg-color-overlay: #edebe0;
  --el-text-color-primary: #5c0d11; /* 深红色标题 */
  --el-text-color-regular: #333333; /* 深灰色正文 */
  --el-text-color-secondary: #666666;

  --el-color-primary: #5c0d11;
  --el-border-color: #bfaea0;
  --el-border-color-lighter: #dcdfe6;
  --el-fill-color-light: #d6d3c4;
}

body {
  margin: 0;
  padding: 0;
  font-family: 'Helvetica Neue', Helvetica, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', '微软雅黑', Arial, sans-serif;
  background-color: var(--el-bg-color);
  color: var(--el-text-color-primary);
  transition: background-color 0.3s, color 0.3s;
}

/* 路由切换动画 */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* 暗色模式全局分页可读性兜底 */
html:not(.e-hentai) .el-pagination.is-background .btn-prev,
html:not(.e-hentai) .el-pagination.is-background .btn-next,
html:not(.e-hentai) .el-pagination.is-background .el-pager li {
  background-color: #2d313a !important;
  border: 1px solid #555b66 !important;
  color: #d8dee9 !important;
}

html:not(.e-hentai) .el-pagination.is-background .el-pager li.is-active {
  background-color: var(--el-color-primary) !important;
  border-color: var(--el-color-primary) !important;
  color: #ffffff !important;
}

html:not(.e-hentai) .el-pagination.is-background .btn-prev.is-disabled,
html:not(.e-hentai) .el-pagination.is-background .btn-next.is-disabled {
  color: #8c93a1 !important;
  opacity: 0.55;
}
</style>
