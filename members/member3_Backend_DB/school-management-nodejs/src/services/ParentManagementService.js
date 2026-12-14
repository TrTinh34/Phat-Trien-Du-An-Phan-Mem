/** Tầng ứng dụng điều phối tài khoản, liên kết và hồ sơ phụ huynh.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
import { businessError as parentError } from '../domain/businessError.js';

/**
 * Tầng ứng dụng điều phối tài khoản, liên kết và hồ sơ phụ huynh.
 * @param {Object} deps - Các phụ thuộc do server.js cung cấp.
 * @returns {Object} Kết quả của thao tác.
 */
export function createParentManagementService({ management, parentStudentRepo, studentRepo }) {
  return {
    children: userId => parentStudentRepo.findStudentsByParentUserId(userId),
    statistics: () => management.statistics(),
    importLinks: (rows, actor, preview) => management.importLinks(rows, actor, preview),
    list: filters => management.list(filters),
    create: (data, actor) => management.create(data, actor),
    account: id => management.account(id),
    update: (id, data, actor) => management.update(id, {
      fullName: data.fullName,
      ...(Object.hasOwn(data, 'email') ? { email: data.email } : {}),
    }, actor),
    /**
     * Chỉ cho phép thay đổi trạng thái bằng giá trị boolean.
     * @param {number} id - Mã phụ huynh.
     * @param {boolean} isActive - Trạng thái mới.
     * @param {Object} actor - Người thực hiện.
     * @returns {Promise<Object>} Kết quả của thao tác.
     * @throws {Error} Khi yêu cầu không hợp lệ hoặc truy vấn thất bại.
     */
    status(id, isActive, actor) {
      if (typeof isActive !== 'boolean') parentError(400, 'Chọn trạng thái hợp lệ.');
      return management.update(id, { isActive }, actor);
    },
    links: id => management.links(id),
    // Một giao dịch bao trọn lô liên kết, kể cả khi gọi qua API tương thích.
    link: (id, links, actor) => management.transaction(db => management.linkBatch(db, id, links, actor)),
    change: (id, code, data, mode, actor) => management.transaction(db =>
      management.changeLink(db, id, code, data, mode, actor)),
    /**
     * Giới hạn danh sách phụ huynh theo lớp chủ nhiệm.
     * @param {string} code - Mã học sinh.
     * @param {string} role - Vai trò.
     * @param {string} className - Lớp chủ nhiệm.
     * @returns {Promise<Object[]>} Kết quả của thao tác.
     * @throws {Error} Khi yêu cầu không hợp lệ hoặc truy vấn thất bại.
     */
    parentsOf(code, role, className) {
      if (role === 'GVCN' && (!className || className === '__NO_CLASS__')) {
        parentError(403, 'Giáo viên chưa được phân công chủ nhiệm.');
      }
      return management.parentsOf(code, role === 'GVCN' ? className : null);
    },
    createStudent: (student, association, actor) => management.createStudent(studentRepo, student, association, actor),
  };
}
