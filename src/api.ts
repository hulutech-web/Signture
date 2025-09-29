// 预览环境下的简单上传模拟
// 返回一个 Promise，模拟 500ms 后上传成功并返回图片路径
export default {
  uploadController: {
    async upload(_params: Record<string, unknown>, _file: File): Promise<{ uri: string }>{
      await new Promise((r) => setTimeout(r, 500))
      // 这里返回一个伪路径，实际项目中由后端返回
      return { uri: '/mock/signature.png' }
    }
  }
}

