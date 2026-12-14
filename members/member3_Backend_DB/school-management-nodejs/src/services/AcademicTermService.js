/** Tầng ứng dụng kiểm tra lịch học và điều phối thay đổi học kỳ.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
import { resolveAcademicTerm } from '../utils/academicTerm.js';

/**
 * Kiểm tra dữ liệu học kỳ trước khi lưu.
 * @param {Object} input - Tên, năm học, học kỳ và khoảng ngày.
 * @returns {Object} Thông tin kỳ đã chuẩn hóa.
 * @throws {Error} Khi dữ liệu sai định dạng.
 */
function termValues({ schoolYear, semester, label, startDate, endDate } = {}) {
  const year = typeof schoolYear === 'string' && /^(\d{4})-(\d{4})$/.exec(schoolYear);
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!year || Number(year[2]) !== Number(year[1]) + 1 || !['HK1', 'HK2'].includes(semester) ||
      typeof label !== 'string' || !label.trim() || label.trim().length > 80 ||
      typeof startDate !== 'string' || typeof endDate !== 'string' ||
      !datePattern.test(startDate) || !datePattern.test(endDate) || startDate > endDate ||
      startDate.slice(0,4) < year[1] || endDate.slice(0,4) > year[2]) {
    throw Object.assign(new Error('Kiểm tra tên kỳ, năm học và khoảng ngày.'), { statusCode: 400 });
  }
  return { schoolYear, semester, label: label.trim(), startDate, endDate };
}

/**
 * Điều phối danh mục kỳ thông qua kho được tiêm từ máy chủ.
 * @param {Object} deps - Kho học kỳ.
 * @returns {Object} Kết quả của thao tác.
 */
export function createAcademicTermService({ terms }) {
  const current = () => terms.current();
  return {
    current,
    list: () => terms.list(),
    resolve: (input) => resolveAcademicTerm(input, current),
    create: (input) => terms.create(termValues(input)),
    update: (id, input) => terms.update(id, termValues(input)),
    activate: (id) => terms.activate(id),
  };
}
