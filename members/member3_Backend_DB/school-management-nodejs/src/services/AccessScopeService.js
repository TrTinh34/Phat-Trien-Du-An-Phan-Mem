/** Tầng ứng dụng cung cấp dữ liệu kiểm tra phạm vi truy cập.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
/**
 * Tầng ứng dụng cung cấp dữ liệu kiểm tra phạm vi truy cập.
 * @param {Object} deps - Các phụ thuộc do server.js cung cấp.
 * @returns {Object} Kết quả của thao tác.
 */
export function createAccessScopeService({ userRepo, scheduleRepo, leaveRequestRepo, classRepo, parentStudentRepo, tuitionRepo, paymentRepo }) {
  return {
    authState: id => userRepo.findAuthStateById(id),
    homeroom: id => classRepo.findByHomeroomTeacherId(id),
    children: id => parentStudentRepo.findStudentsByParentUserId(id),
    tuition: id => tuitionRepo.findById(id),
    payment: id => paymentRepo.findById(id),
    order: code => paymentRepo.findByOrderCode(code),
    teachingClasses: id => scheduleRepo.teachingClasses(id),
    ownStudent: id => userRepo.ownStudent(id),
    leaveRequest: id => leaveRequestRepo.findById(id),
  };
}
