<template>
  <div class="signature-container">
    <!-- 1. 已上传签名：显示预览 + 重签按钮 -->
    <div class="signature-preview" v-show="previewUrl">
      <!-- 预览图（点击可查看原图） -->
      <div class="preview-wrapper" @click="viewOriginalImage">
        <img :src="previewUrl" alt="已上传签名" class="preview-img" @error="handleImgError" />
        <!-- 加载失败占位 -->
        <div class="img-placeholder" v-if="imgLoadFail">
          <p>签名图片加载失败</p>
        </div>
        <!-- 放大提示 -->
        <div class="preview-tip">点击查看原图</div>
      </div>

      <!-- 状态文本 + 重签按钮 -->
      <div class="preview-actions">
        <p class="status-text">已上传签名，点击「重签」可重新绘制</p>
        <button @click="reSignature" :disabled="isUploading">
          <span v-if="isUploading">处理中...</span>
          <span v-else>重新签名</span>
        </button>
      </div>
    </div>

    <!-- 2. 未上传签名：显示画布 + 清除/上传按钮 -->
    <div v-show="!previewUrl" style="width:432px;">
      <canvas ref="canvas" @pointerdown="handlePointerDown" @pointermove="handlePointerMove"
        @pointerup="handlePointerUp" @pointerleave="handlePointerUp" style="touch-action: none;"></canvas>

      <div class="btn-group">
        <button @click="handleClear(false)" :disabled="isUploading || !hasSignature">
          清除当前
        </button>
        <button @click="saveSignature" :disabled="isUploading || !hasSignature">
          <span v-if="isUploading">上传中...</span>
          <span v-else>保存并上传</span>
        </button>
      </div>
    </div>

    <!-- 全局提示（成功/失败/加载） -->
    <div class="global-tip" :class="{ error: tipType === 'error', success: tipType === 'success' }" v-if="tipText">
      {{ tipText }}
    </div>

    <!-- 原图预览弹窗（点击预览图弹出） -->
    <div class="original-modal" v-if="showOriginalModal">
      <div class="modal-mask" @click="closeOriginalModal"></div>
      <div class="modal-content">
        <button class="close-btn" @click="closeOriginalModal">&times;</button>

        <img :src="`${serveApiUrl}${props.modelValue}`" alt="签名原图" class="original-img" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, nextTick } from 'vue';
import Api from "../api";
// 导入sign.js中的核心逻辑
import {
  clearCanvas as signClearCanvas,
  defaultConfig,
  draw,
  handlePointerDown as signHandlePointerDown,
  handlePointerMove as signHandlePointerMove,
  handlePointerUp as signHandlePointerUp,
  Line,
  Point
} from './sign.js';

const serveApiUrl = (import.meta as any).env?.VITE_API_URL || '';
// -------------------------- 1. Props & Emits（v-model支持） --------------------------
const props = defineProps({
  // v-model绑定：已上传的签名图片路径
  modelValue: {
    type: String,
    default: null,
    description: "已上传的签名图片URL（v-model绑定值）"
  }
});

const emit = defineEmits({
  // v-model同步：上传成功/重签时触发
  "update:modelValue": (value: string | null) => true,
  // 可选：对外暴露上传状态事件
  uploadSuccess: (imgUrl: string) => true,
  uploadFail: (errMsg: string) => true
});

// -------------------------- 2. 子组件内部状态 --------------------------
const canvas = ref<HTMLCanvasElement | null>(null);
const ctx = ref<CanvasRenderingContext2D | null>(null);
const isUploading = ref(false); // 上传中状态
const tipText = ref(''); // 全局提示文本
const tipType = ref<'success' | 'error' | ''>(''); // 提示类型
const hasSignature = ref(false); // 是否有未上传的手绘签名
const imgLoadFail = ref(false); // 预览图加载失败标记
const showOriginalModal = ref(false); // 原图预览弹窗状态

// 签名绘制配置
const config = { ...defaultConfig, lineWidth: 6 };

// 绘制状态（与sign.js中的逻辑关联）
const state = ref({
  isDown: false,
  currentLine: new Line(config.lineWidth),
  pointLines: [] as Line[],
  lastPoint: new Point(0, 0)
});


/**
 * 清空画布
 * @param ignoreModel - 忽略 modelValue 拦截（重签时使用）
 */
const handleClear = (ignoreModel: boolean = false) => {
  // 拦截条件：Canvas未初始化 / 上传中 / 有modelValue且未忽略
  if (!canvas.value || !ctx.value || isUploading.value || (props.modelValue && !ignoreModel)) {
    console.warn('签名画布未初始化，请检查代码！');
    return;
  }

  // 调用sign.js的清空逻辑
  signClearCanvas(
    canvas.value,
    ctx.value,
    state.value,
    config,
    (val) => hasSignature.value = val,
    (val) => tipText.value = val || '已清空当前签名',
    (val) => tipType.value = val || ''
  );
};

// -------------------------- 5. 重签逻辑（适配 Vue3 v-model） --------------------------
/** 重新签名：清空modelValue → 显示画布 → 清空画布 */
const reSignature = async () => {
  if (isUploading.value) return;

  try {
    // 1. 通知父级清空v-model（触发视图切换）
    emit('update:modelValue', null);
    imgLoadFail.value = false;

    // 2. 等待视图更新（Canvas渲染完成）
    await nextTick();

    // 3. 清空画布（忽略modelValue拦截）
    handleClear(true);

  } catch (error: any) {
    tipText.value = error?.message || '重签初始化失败，请重试';
    tipType.value = 'error';
    console.error('重签失败：', error);
  }
};

// 查看原图：打开弹窗
const viewOriginalImage = () => {
  if (imgLoadFail.value || !props.modelValue) return;
  showOriginalModal.value = true;
};

// 关闭原图弹窗
const closeOriginalModal = () => {
  showOriginalModal.value = false;
};

// 预览图加载失败处理
const handleImgError = () => {
  imgLoadFail.value = true;
  tipText.value = '签名图片加载失败，请重签';
  tipType.value = 'error';
};
const previewUrl = ref("")
// -------------------------- 3. 状态监听（自动切换视图） --------------------------
// 监听 props.value 变化，同步预览图（包括默认值）
watch(
  () => props.modelValue,
  (newVal: string | null) => {
    if (newVal) {
      // 有值（含默认值）：显示预览
      hasSignature.value = false;
      imgLoadFail.value = false;
      previewUrl.value = `${serveApiUrl}${newVal}`; // 拼接完整图片URL
      tipText.value = newVal.includes('default')
        ? '已加载默认签名，可点击「重签」修改'
        : '已上传签名，可点击「重签」修改';

    } else {
      // 无值：显示画布，初始化Canvas
      previewUrl.value = '';
      tipText.value = '请在画布上绘制签名';
      // 等待视图更新后初始化Canvas（避免DOM未渲染）
      nextTick(() => initCanvas());
    }
  },
  { immediate: true, deep: true } // 初始渲染时执行（捕获默认值）
);

/** 监听手绘状态：标记是否有未上传的签名 */
watch(
  () => state.value.pointLines.length,
  (len) => {
    hasSignature.value = len > 0;
    if (len > 0 && !isUploading.value) {
      tipText.value = '签名已绘制，点击「保存签名」上传';
    }
  }
);


// -------------------------- 3. 绑定sign.js的事件处理 --------------------------
// 1. 修复 PointerUp（解决死循环核心）
const handlePointerUp = (e: PointerEvent | TouchEvent) => {
  if (!canvas.value || !ctx.value) return;
  // 调用 sign.js 中重命名后的函数：signHandlePointerUp
  signHandlePointerUp(e, state.value, config, draw, ctx.value, canvas.value);
};

// 2. 同步修复其他事件函数（避免后续潜在冲突）
const handlePointerDown = (e: PointerEvent | TouchEvent) => {
  if (!canvas.value || !ctx.value) return;
  // 调用别名函数 signHandlePointerDown
  signHandlePointerDown(e, canvas.value, state.value, config, draw, ctx.value);
};

const handlePointerMove = (e: PointerEvent | TouchEvent) => {
  if (!canvas.value || !ctx.value) return;
  // 调用别名函数 signHandlePointerMove
  signHandlePointerMove(e, canvas.value, state.value, config, draw, ctx.value);
};


// -------------------------- 4. 修复后的上传逻辑 --------------------------
/** Base64转Blob */
const dataURLToBlob = (dataURL: string): Blob | null => {
  try {
    const [header, base64Data] = dataURL.split(',');
    if (!header || !base64Data) throw new Error('Base64格式错误');

    const mimeMatch = header.match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';

    const decodedData = atob(base64Data);
    const len = decodedData.length;
    const uint8Array = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      uint8Array[i] = decodedData.charCodeAt(i);
    }

    return new Blob([uint8Array], { type: mime });
  } catch (error: any) {
    console.error('Base64转Blob失败：', error);
    tipText.value = '图片格式转换失败，请重试';
    tipType.value = 'error';
    return null;
  }
};

/** Blob转File */
const blobToFile = (blob: Blob, fileName?: string): File => {
  const name = fileName || `signature_${new Date().getTime()}.png`;
  return new File([blob], name, { type: blob.type });
};

/** 图片压缩 */
const compressImage = async (blob: Blob, maxSize = 150): Promise<Blob> => {
  if (blob.size / 1024 <= maxSize) return blob;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const tempCanvas = document.createElement('canvas');
      const tempCtx = tempCanvas.getContext('2d');
      if (!tempCtx) return resolve(blob);

      let width = img.width;
      let height = img.height;
      const ratio = width / height;
      if (width > height && width > 800) {
        width = 800;
        height = width / ratio;
      } else if (height > width && height > 600) {
        height = 600;
        width = height * ratio;
      }

      tempCanvas.width = width;
      tempCanvas.height = height;
      tempCtx.clearRect(0, 0, width, height);
      tempCtx.drawImage(img, 0, 0, width, height);

      tempCanvas.toBlob(
        (compressedBlob) => resolve(compressedBlob || blob),
        blob.type,
        0.8
      );
    };
    img.src = URL.createObjectURL(blob);
  });
};

/** 核心上传函数 */
// 核心上传函数
const saveSignature = async () => {
  if (!canvas.value || isUploading.value || !hasSignature.value || props.modelValue) return;

  try {
    isUploading.value = true;
    tipText.value = '上传中，请勿关闭...';
    tipType.value = '';

    // 高清屏适配：导出Base64
    const dpr = window.devicePixelRatio || 1;
    if (ctx.value) ctx.value.scale(1 / dpr, 1 / dpr);
    const dataURL = canvas.value.toDataURL('image/png', 1.0);
    if (ctx.value) ctx.value.scale(dpr, dpr);

    // 格式转换 + 压缩
    const blob = dataURLToBlob(dataURL);
    if (!blob) throw new Error('图片转换失败');
    const compressedBlob = await compressImage(blob);
    const file = blobToFile(compressedBlob);


    // 接口请求 + 超时控制
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('上传超时，请检查网络')), 30000);
    });
    const response = await Promise.race([
      Api.uploadController.upload({}, file),
      timeoutPromise
    ]) as { uri: string };

    // 提取后端返回的图片路径（根据实际接口调整）
    const imgUrl = `${response.uri}`;
    if (!imgUrl) throw new Error('后端未返回签名路径');

    // 1. 同步v-model：切换到预览视图
    emit('update:modelValue', imgUrl);
    // 2. 对外通知上传成功
    emit('uploadSuccess', imgUrl);
    // 3. 本地提示
    tipText.value = '签名上传成功！';
    tipType.value = 'success';
  } catch (error: any) {
    const errMsg = error?.message || '上传失败，请重试';
    tipText.value = errMsg;
    tipType.value = 'error';
    emit('uploadFail', errMsg); // 对外通知上传失败

  } finally {
    isUploading.value = false;
  }
};
// -------------------------- 5. Canvas初始化 --------------------------
const initCanvas = () => {
  if (!canvas.value) {
    console.error('Canvas初始化失败，请检查DOM结构');
    return;
  }

  // 获取上下文
  if (!ctx.value) {
    ctx.value = canvas.value.getContext('2d');
    if (!ctx.value) {
      tipText.value = '画布初始化失败，请刷新页面';
      tipType.value = 'error';
      return;
    }
  }

  // 高清屏适配：避免绘制模糊
  const dpr = window.devicePixelRatio || 1;
  canvas.value.width = 432 * dpr;
  canvas.value.height = 300 * dpr;
  canvas.value.style.width = '432px';
  canvas.value.style.height = '300px';
  ctx.value.scale(dpr, dpr);

  // 初始化绘制样式
  ctx.value.lineJoin = 'round';
  ctx.value.lineCap = 'round';
  ctx.value.strokeStyle = config.strokeColor;
  ctx.value.fillStyle = config.strokeColor;
};
</script>

<style scoped lang="scss">
.signature-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 432px;
  padding: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  border-radius: 8px;
  background: #fff;
}

/* 1. 预览区域样式 */
.signature-preview {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.preview-wrapper {
  position: relative;
  width: 100%;
  height: 180px;
  /* 固定预览高度，避免拉伸 */
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  background: #f9fafb;
  cursor: zoom-in;
  /* 放大光标提示 */
  overflow: hidden;
}

.preview-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  /* 保持比例，不拉伸 */
  transition: transform 0.2s;

  &:hover {
    transform: scale(1.02);
    /* hover轻微放大 */
  }
}

.img-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #9ca3af;
}

.preview-tip {
  position: absolute;
  bottom: 8px;
  right: 8px;
  font-size: 12px;
  color: #6b7280;
  background: rgba(255, 255, 255, 0.8);
  padding: 2px 6px;
  border-radius: 2px;
}

.preview-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.status-text {
  margin: 0;
  font-size: 14px;
  color: #4b5563;
}

.preview-actions button {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  background: #1677ff;
  color: #fff;
  cursor: pointer;
  transition: background 0.2s;

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  &:hover:not(:disabled) {
    background: #0958d9;
  }
}

/* 2. 画布区域样式 */
canvas {
  border: 2px dashed #ddd;
  border-radius: 4px;
  cursor: crosshair;
  background: #fff;
  transition: border-color 0.2s;
  box-sizing: border-box;

  &:active {
    border-color: #0ea5e9;
  }
}

.btn-group {
  display: flex;
  gap: 12px;

  button {
    flex: 1;
    /* 按钮均分宽度 */
    padding: 8px 0;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    transition: background 0.2s;

    &:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    &:nth-child(1) {
      background: #f0f0f0;
      color: #262626;

      &:hover:not(:disabled) {
        background: #d9d9d9;
      }
    }

    &:nth-child(2) {
      background: #1677ff;
      color: #fff;

      &:hover:not(:disabled) {
        background: #0958d9;
      }
    }
  }
}

/* 3. 全局提示样式 */
.global-tip {
  padding: 8px 12px;
  border-radius: 4px;
  font-size: 14px;
  text-align: center;
  margin: 0;

  &.error {
    background: #fff2f0;
    color: #f56c6c;
    border: 1px solid #ffccc7;
  }

  &.success {
    background: #f0fff4;
    color: #40962b;
    border: 1px solid #c6f6d5;
  }
}

/* 4. 原图预览弹窗样式 */
.original-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-mask {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.7);
  cursor: zoom-out;
}

.modal-content {
  position: relative;
  z-index: 1;
  max-width: 90%;
  max-height: 90%;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.close-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 20px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;

  &:hover {
    background: rgba(0, 0, 0, 0.8);
  }
}

.original-img {
  max-width: 100%;
  max-height: 90vh;
  display: block;
}
</style>