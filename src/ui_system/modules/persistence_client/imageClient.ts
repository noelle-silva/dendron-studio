import { invoke, Commands } from '@/ui_system/services/tauri';

/**
 * 上传聊天图片
 * @param imageData base64 编码的图片数据（不包含 data:image/xxx;base64, 前缀）
 * @param extension 文件扩展名（如 "jpg", "png"）
 * @returns 图片的相对路径
 */
export async function uploadChatImage(imageData: string, extension: string): Promise<string> {
  return invoke<string>(Commands.uploadChatImage, { imageData, extension });
}

/**
 * 上传角色头像
 * @param imageData base64 编码的图片数据（不包含 data:image/xxx;base64, 前缀）
 * @param extension 文件扩展名（如 "jpg", "png"）
 * @returns 图片的相对路径
 */
export async function uploadAvatar(imageData: string, extension: string): Promise<string> {
  return invoke<string>(Commands.uploadAvatar, { imageData, extension });
}

/**
 * 获取图片的完整路径
 * @param relativePath 图片的相对路径
 * @returns 图片的绝对路径
 */
export async function getImagePath(relativePath: string): Promise<string> {
  return invoke<string>(Commands.getImagePath, { relativePath });
}

/**
 * 删除聊天图片
 * @param relativePath 图片的相对路径
 */
export async function deleteChatImage(relativePath: string): Promise<void> {
  return invoke(Commands.deleteChatImage, { relativePath });
}

/**
 * 将 File 对象转换为 base64 字符串
 * @param file 文件对象
 * @returns base64 字符串（不包含 data:image/xxx;base64, 前缀）
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // 移除 data:image/xxx;base64, 前缀
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * 获取文件扩展名
 * @param fileName 文件名
 * @returns 扩展名（不含点号）
 */
export function getFileExtension(fileName: string): string {
  const parts = fileName.split('.');
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
}
