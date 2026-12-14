/** Tầng HTTP kiểm tra quyền và trả kết quả phúc khảo.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
import { businessError as rejectReview } from '../domain/businessError.js';

/**
 * Tầng HTTP kiểm tra quyền và trả kết quả phúc khảo.
 * @param {Object} deps - Các phụ thuộc do server.js cung cấp.
 * @returns {Object} Kết quả của thao tác.
 */
export function createGradeReviewWorkflowController({ reviewService }) {
  /**
   * Bọc endpoint với kiểm tra vai trò, ID và chuẩn hóa lỗi.
   * @param {Array<string>} roles - Các vai trò được phép.
   * @param {Function} run - Hàm xử lý nghiệp vụ.
   * @param {number} [status=200] - Mã HTTP khi thành công.
   * @returns {import('express').RequestHandler} Handler HTTP.
   */
  const handle = (roles, run, status = 200) => async (req, res) => {
    try {
      if (!roles.includes(req.user.role)) rejectReview(403, 'Bạn không có quyền thực hiện thao tác này.');
      const id = req.params.id == null ? null : Number(req.params.id);
      if (id !== null && (!Number.isInteger(id) || id <= 0 || id > 2147483647)) {
        rejectReview(400, 'Mã không hợp lệ.');
      }
      const studentCode = await reviewService.studentCode(req.user);
      res.status(status).json({ success: true, data: await run(req, id, studentCode) });
    } catch (error) {
      if (error.code === '23505') {
        return res.status(409).json({ success: false, message: 'Mã giao dịch đã được sử dụng.' });
      }
      if (!error.statusCode) console.error('[GradeReview]', error.code || error.name);
      res.status(error.statusCode || 503).json({
        success: false, message: error.statusCode ? error.message : 'Chưa thể lưu hoặc đọc dữ liệu phúc khảo. Vui lòng thử lại.',
      });
    }
  };

  return {
    campaigns: handle(['BGH', 'HS'], req => reviewService.campaigns(req.user.role)),
    create: handle(['BGH'], req => reviewService.createCampaign(req.body ?? {}), 201),
    close: handle(['BGH'], (_req, id) => reviewService.closeCampaign(id)),
    graders: handle(['BGH'], () => reviewService.graders()),
    subjects: handle(['BGH'], () => reviewService.subjects()),
    list: handle(['BGH', 'HS', 'GV', 'GVCN'], (req, _id, code) => reviewService.list(req.user, code)),
    submit: handle(['HS'], (req, _id, code) => reviewService.submit(req.user, code, req.body ?? {}), 201),
    advance: handle(['BGH', 'GV', 'GVCN'], (req, id) => reviewService.advance(id, req.user, req.body ?? {})),
  };
}
