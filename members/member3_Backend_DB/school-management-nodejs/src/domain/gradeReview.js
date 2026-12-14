/** Tầng miền kiểm tra điểm, quyền chấm và trạng thái phúc khảo.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
import { businessError as rejectReview } from './businessError.js';

export const SCORE_FIELDS = [
  'score_oral', 'score_oral_2', 'score_15m', 'score_15m_2',
  'score_1hour', 'score_mid_term', 'score_final_term',
];

/**
 * Chuẩn hóa điểm, giữ nguyên điểm 0 và hỗ trợ trường tùy chọn.
 * @param {unknown} input - Giá trị điểm ở giao diện.
 * @param {boolean} optional - Cho phép bỏ trống.
 * @returns {number|null} Điểm một chữ số thập phân.
 * @throws {Error} Khi điểm nằm ngoài khoảng hợp lệ.
 */
export function score(input, optional = false) {
  if (input == null || (typeof input === 'string' && !input.trim())) {
    if (optional) return null;
    rejectReview(400, 'Vui lòng nhập điểm.');
  }
  const value = Number(input);
  if (!['string', 'number'].includes(typeof input) || !Number.isFinite(value) || value < 0 || value > 10) {
    rejectReview(400, 'Điểm phải nằm trong khoảng từ 0 đến 10.');
  }
  return Math.round(value * 10) / 10;
}

/**
 * Kiểm tra quyền và bước chuyển trên trạng thái vừa khóa.
 * @param {Object} row - Đơn phúc khảo.
 * @param {Object} user - Tài khoản thao tác.
 * @param {Object} data - Hành động đề nghị.
 * @returns {void} Kết quả của thao tác.
 * @throws {Error} Khi sai quyền hoặc sai bước xử lý.
 */
export function assertReviewTransition(row, user, data) {
  const isTeacher = ['GV', 'GVCN'].includes(user.role);
  const isGrader = isTeacher && Number(row.grader_id) === Number(user.id);
  // Giáo viên quyết định phải được giao đúng đơn và độc lập với cả hai người chấm.
  const independentReviewer = isTeacher && Number(row.reviewer_user_id) === Number(user.id)
    && !isGrader && Number(row.original_grader_id) !== Number(user.id);
  const allowed = data.action === 'grade' ? isGrader
    : user.role === 'BGH' || (independentReviewer && ['publish', 'reject'].includes(data.action));
  if (!allowed) {
    rejectReview(403, 'Bạn không được xử lý đơn phúc khảo này.');
  }
  const transitions = {
    assign: ['PENDING'], grade: ['ASSIGNED'], publish: ['GRADED'],
    reject: user.role === 'BGH' ? ['PENDING', 'GRADED'] : ['GRADED'],
  };
  if (!Object.hasOwn(transitions, data.action) || !transitions[data.action].includes(row.workflow_state)) {
    rejectReview(409, 'Đơn không ở bước xử lý phù hợp.');
  }
}
