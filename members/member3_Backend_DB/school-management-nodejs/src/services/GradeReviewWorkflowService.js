/** Tầng ứng dụng ràng buộc phúc khảo với hồ sơ đăng nhập.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
import { businessError as rejectReview } from '../domain/businessError.js';

/**
 * Tầng ứng dụng ràng buộc phúc khảo với hồ sơ đăng nhập.
 * @param {Object} deps - Các phụ thuộc do server.js cung cấp.
 * @returns {Object} Kết quả của thao tác.
 */
export function createGradeReviewWorkflowService({ repository, gradeBookService }) {
  return {
    /**
     * Xác định hồ sơ học sinh từ tài khoản đăng nhập.
     * @param {Object} user - Thông tin phiên.
     * @returns {Promise<string|null>} Kết quả của thao tác.
     * @throws {Error} Khi yêu cầu không hợp lệ hoặc truy vấn thất bại.
     */
    async studentCode(user) {
      if (user.role !== 'HS') return null;
      const code = await gradeBookService.resolveStudentCodeForUser(user);
      if (!code) rejectReview(403, 'Tài khoản chưa được liên kết với hồ sơ học sinh.');
      return code;
    },
    campaigns: role => repository.campaigns(role === 'BGH'),
    createCampaign: data => repository.createCampaign(data),
    closeCampaign: id => repository.closeCampaign(id),
    graders: () => repository.graders(),
    subjects: () => repository.subjects(),
    list: (user, code) => repository.list(user, code),
    /**
     * Kiểm tra mã đợt và đầu điểm trước khi tạo đơn.
     * @param {Object} user - Tài khoản.
     * @param {string} code - Mã học sinh.
     * @param {Object} data - Thông tin đơn.
     * @returns {Promise<Object>} Kết quả của thao tác.
     * @throws {Error} Khi yêu cầu không hợp lệ hoặc truy vấn thất bại.
     */
    submit(user, code, data) {
      for (const id of [data.campaignId, data.gradeId]) {
        if (!Number.isInteger(id) || id <= 0 || id > 2147483647) rejectReview(400, 'Hãy chọn đợt và đầu điểm hợp lệ.');
      }
      return repository.submit(user, code, data);
    },
    advance: (id, user, data) => repository.advance(id, user, data),
  };
}
