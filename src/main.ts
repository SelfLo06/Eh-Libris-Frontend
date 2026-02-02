// src/main.ts
import { createApp } from 'vue'
import router from './router'
import { createPinia } from 'pinia' // <--- 必须有这个
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import './assets/theme.css'
import App from './App.vue'

const app = createApp(App)

app.use(createPinia()) // <--- 启用 Pinia
app.use(router)
app.use(ElementPlus)

app.mount('#app')