/** Tầng HTTP và lắp ráp Express. Cập nhật các luồng KAN liên quan, Nhóm HTQLLH / Codex, 13/12/2026. */
/**
 * ==============================================================================
 * DỰ ÁN HỆ THỐNG QUẢN LÝ LỚP HỌC (HTQLLH) - THPT HSU
 * ==============================================================================
 * Tệp: members/member3_Backend_DB/school-management-nodejs/src/controllers/DashboardController.js
 * Vai trò: Bộ Điều Khiển HTTP Dashboard BGH & GVCN (Dashboard Controller)
 * Kiến trúc: Clean Architecture - Tầng Giao Tiếp Ngoại Vi (Interface Adapters)
 * Tác giả: Nhóm Đồ Án PTDA Phần Mềm (Huỳnh Trung Tính - Backend & DBA)
 * Ngày cập nhật: 02/12/2026 (PBI-75: Chuyển sang Instance Class + Constructor DI)
 * ==============================================================================
 */

/**
 * Lớp DashboardController - Xử lý yêu cầu HTTP tổng quan cho BGH và GVCN
 */
export class DashboardController {
  /**
   * Lấy thống kê khi vai trò, phạm vi lớp và kỳ học đã được chuẩn hóa.
   * @param {import('express').Request} req - Yêu cầu đã xác thực.
   * @param {import('express').Response} res - Phản hồi JSON.
   * @param {import('express').NextFunction} next - Chuyển lỗi truy vấn cho middleware.
   * @returns {Promise<void>} Kết quả cho biểu đồ dashboard.
   */
  async getDashboardAnalytics(req, res, next) {
    try {
      const { role, username, id: userId } = req.user;
      const { schoolYear, semester } = req.query;
      if (schoolYear != null && (typeof schoolYear !== 'string' || !/^\d{4}-\d{4}$/.test(schoolYear)) ||
          semester != null && !['HK1','HK2'].includes(semester)) return res.status(400).json({ message: 'Kỳ học không hợp lệ.' });
      const classes = role === 'BGH' ? null :
        role === 'GVCN' ? [req.gvcnClassName].filter(name => name && name !== '__NO_CLASS__') : req.teachingClasses ?? [];
      return res.json({ data: await this.dashboardService.getAnalytics({ role, username, userId, classes, schoolYear, semester }) });
    } catch (error) { return next(error); }
  }

  /**
   * Khởi tạo DashboardController với DashboardService và LeaveRequestService tiêm qua Constructor DI
   * @param {Object} deps - Các phụ thuộc dịch vụ
   * @param {Object} deps.dashboardService - Dịch vụ thống kê Dashboard
   * @param {Object} deps.leaveRequestService - Dịch vụ duyệt đơn nghỉ phép nhanh trên Dashboard GVCN
   */
  constructor({ dashboardService, leaveRequestService }) {
    this.dashboardService = dashboardService;
    this.leaveRequestService = leaveRequestService;
  }

  /**
   * GET /api/dashboard/bgh - Lấy dữ liệu tổng quan Dashboard Ban Giám Hiệu
   * @async
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  async getBGHDashboard(req, res) {
    try {
      const [summary, analytics] = await Promise.all([
        this.dashboardService.getBGHSummary(),
        this.dashboardService.getAnalytics({ ...req.user, userId: req.user.id, classes: null }),
      ]);
      const data = { ...summary, ...analytics,
        attendanceTrend: analytics.attendanceTrend.length ? analytics.attendanceTrend : summary.attendanceTrend };
      return res.json({ success: true, data });
    } catch (err) {
      console.error('[DashboardController] getBGHDashboard error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Lỗi khi lấy dữ liệu dashboard BGH',
      });
    }
  }

  /**
   * GET /api/dashboard/gvcn - Lấy dữ liệu tổng quan lớp chủ nhiệm cho GVCN
   * @async
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  async getGVCNDashboard(req, res) {
    try {
      const gvcnUserId = req.user?.id;
      if (!gvcnUserId) {
        return res.status(401).json({ success: false, message: 'Không xác định được tài khoản GVCN' });
      }
      const summary = await this.dashboardService.getGVCNSummary(gvcnUserId);
      const classes = summary.classInfo?.id ? [summary.classInfo.id] : [];
      const analytics = await this.dashboardService.getAnalytics({ ...req.user, userId: gvcnUserId, classes });
      const data = { ...summary, ...analytics };
      return res.json({ success: true, data });
    } catch (err) {
      console.error('[DashboardController] getGVCNDashboard error:', err);
      return res.status(500).json({
        success: false,
        message: err.message || 'Lỗi khi lấy dữ liệu dashboard GVCN',
      });
    }
  }

  /**
   * PATCH /api/dashboard/gvcn/leave-requests/:id - Duyệt hoặc từ chối nhanh đơn xin nghỉ học
   * @async
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  async processLeaveRequest(req, res) {
    try {
      const { id } = req.params;
      const { action } = req.body ?? {};
      if (!['approve', 'reject'].includes(action)) {
        return res.status(400).json({ success: false, message: 'action phải là approve hoặc reject' });
      }
      const status = action === 'approve' ? 'APPROVED' : 'REJECTED';
      const updated = await this.leaveRequestService.approveLeaveRequest(Number(id), status, {
        username: req.user.username, reviewNote: req.body?.reviewNote,
      });
      if (!updated) return res.status(404).json({ message: 'Không tìm thấy đơn nghỉ.' });
      return res.json({ success: true, data: updated });
    } catch (err) {
      console.error('[DashboardController] processLeaveRequest error:', err);
      return res.status(500).json({ success: false, message: err.message });
    }
  }
}
