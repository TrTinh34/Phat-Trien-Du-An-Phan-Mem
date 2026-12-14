/** Tầng ứng dụng kiểm tra bộ nhớ đệm qua bộ điều hợp được tiêm.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
/**
 * Ghi và đọc lại khóa kiểm tra kết nối.
 * @param {Object} redisCache - Bộ điều hợp bộ nhớ đệm.
 * @param {string} provider - Tên nguồn lưu trữ.
 * @returns {Promise<Object>} Kết quả của thao tác.
 * @throws {Error} Khi xử lý dữ liệu thất bại.
 */
export async function checkCacheHealth(redisCache, provider) {
  const key = 'htqllh:health:ping';
  await redisCache.set(key, { ok: true, ts: Date.now() }, 30);
  const cached = await redisCache.get(key);
  return { success: true, cached, provider };
}
