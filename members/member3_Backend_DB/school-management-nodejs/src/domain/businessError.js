/** Tầng miền dùng chung lỗi nghiệp vụ có mã phản hồi.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
/**
 * Dừng thao tác bằng lỗi có mã HTTP.
 * @param {number} statusCode - Mã phản hồi HTTP.
 * @param {string} message - Lý do từ chối.
 * @returns {never} Luôn kết thúc bằng ngoại lệ.
 * @throws {Error} Lỗi nghiệp vụ có statusCode để tầng HTTP trả đúng mã.
 */
export function businessError(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}
