/**
 * ==============================================================================
 * DỰ ÁN HỆ THỐNG QUẢN LÝ LỚP HỌC (HTQLLH) - THPT HSU
 * ==============================================================================
 * Tệp: members/member3_Backend_DB/school-management-nodejs/src/middleware/dataAccessMiddleware.js
 * Vai trò: Middleware Phân Quyền Phạm Vi Dữ Liệu Lớp Chủ Nhiệm GVCN (Data Scope Middleware)
 * Kiến trúc: Clean Architecture - Tầng Giao Tiếp Ngoại Vi (Interface Adapters / HTTP Middleware)
 * Tác giả: Nhóm Đồ Án PTDA Phần Mềm (Huỳnh Trung Tính - Backend & DBA)
 * Ngày cập nhật: 02/12/2026 (PBI-75: Chuyển sang Factory DI createResolveGvcnClass({ access }))
 * Mô tả:
 *   - Đối với vai trò GVCN: tự động ánh xạ req.user.id sang lớp chủ nhiệm thông qua access được tiêm vào.
 *   - Nếu GVCN chưa được gán lớp: gắn cờ sentinel '__NO_CLASS__' để chặn rò rỉ dữ liệu toàn trường.
 * ==============================================================================
 */

export const GVCN_NOT_ASSIGNED_SENTINEL = '__NO_CLASS__';

/**
 * Nhà máy khởi tạo Middleware tra cứu lớp chủ nhiệm của GVCN với access tiêm qua DI
 * @param {Object} deps - Phụ thuộc được tiêm từ Composition Root
 * @param {Object} deps.access - Dịch vụ xác định phạm vi lớp.
 * @returns {import('express').RequestHandler} Middleware Express phân giải req.gvcnClassName
 */
export function createResolveGvcnClass({ access }) {
  return async function resolveGvcnClass(req, res, next) {
    try {
      if (req.user?.role !== 'GVCN') {
        req.gvcnClassName = null;
        return next();
      }

      const userId = req.user.id;
      const homeroomClass = await access.homeroom(userId);

      if (!homeroomClass) {
        req.gvcnClassName = GVCN_NOT_ASSIGNED_SENTINEL;
      } else {
        req.gvcnClassName = homeroomClass.class_name;
      }

      return next();
    } catch (err) {
      console.error('[dataAccessMiddleware] resolveGvcnClass error:', err.message);
      req.gvcnClassName = GVCN_NOT_ASSIGNED_SENTINEL;
      return next();
    }
  };
}

/**
 * Tầng HTTP xác định phạm vi lớp, hồ sơ và đơn nghỉ từ phiên đăng nhập.
 * @param {Object} deps - Các phụ thuộc do server.js cung cấp.
 * @returns {Object} Kết quả của thao tác.
 */
export function createDataAccessMiddleware({ access }) {
  /**
   * Giới hạn truy vấn của GVBM theo phân công cố định hoặc lịch của tuần hiện tại.
   * @param {import('express').Request} req - Yêu cầu đã xác thực.
   * @param {import('express').Response} res - Phản hồi HTTP.
   * @param {import('express').NextFunction} next - Chuyển quyền điều khiển hoặc lỗi truy vấn.
   * @returns {Promise<void>} Luồng tiếp tục sau khi xác định phạm vi lớp.
   */
  async function resolveTeachingClasses(req, res, next) {
    if (req.user.role !== 'GV') return next();
    try {
      req.teachingClasses = await access.teachingClasses(req.user.id);
      return next();
    } catch (error) { return next(error); }
  }

  /**
   * Tra hồ sơ học sinh từ mã liên kết với tài khoản đã xác thực.
   * @param {import('express').Request} req - Yêu cầu đã xác thực.
   * @param {import('express').Response} res - Phản hồi HTTP khi thiếu hồ sơ.
   * @param {import('express').NextFunction} next - Chuyển quyền điều khiển hoặc lỗi truy vấn.
   * @returns {Promise<void>} Hồ sơ được gắn vào yêu cầu trước khi tiếp tục.
   */
  async function resolveOwnStudent(req, res, next) {
    if (req.user.role !== 'HS') return next();
    try {
      const student = await access.ownStudent(req.user.id);
      if (!student) return res.status(403).json({ message: 'Tài khoản chưa được liên kết với hồ sơ học sinh.' });
      req.ownStudent = student;
      return next();
    } catch (error) { return next(error); }
  }

  /**
   * Đối chiếu lớp ghi trên đơn nghỉ với lớp đã phân công cho GVCN.
   * @param {import("express").Request} req - Yêu cầu có mã đơn và phạm vi lớp từ middleware.
   * @param {import("express").Response} res - Phản hồi HTTP khi đơn ngoài phạm vi.
   * @param {import("express").NextFunction} next - Chuyển tiếp khi được phép hoặc gặp lỗi truy vấn.
   * @returns {Promise<import("express").Response|void>} Phản hồi từ chối hoặc chuyển tiếp yêu cầu.
   */
  async function checkLeaveClass(req, res, next) {
    if (req.user.role !== 'GVCN') return next();
    try {
      const row = await access.leaveRequest(req.params.id);
      if (!row || !req.gvcnClassName || row.class_name !== req.gvcnClassName)
        return res.status(403).json({ message: 'Đơn nghỉ ngoài phạm vi chủ nhiệm.' });
      return next();
    } catch (error) { return next(error); }
  }

  return { resolveTeachingClasses, resolveOwnStudent, checkLeaveClass };
}
