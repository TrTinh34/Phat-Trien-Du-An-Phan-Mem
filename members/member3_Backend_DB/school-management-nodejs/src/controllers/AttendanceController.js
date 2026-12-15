/** Tầng HTTP và lắp ráp Express. Cập nhật các luồng KAN liên quan, Nhóm HTQLLH / Codex, 13/12/2026. */
/**
 * ==============================================================================
 * DỰ ÁN HỆ THỐNG QUẢN LÝ LỚP HỌC (HTQLLH) - THPT HSU
 * ==============================================================================
 * Tệp: members/member3_Backend_DB/school-management-nodejs/src/controllers/AttendanceController.js
 * Vai trò: Bộ Điều Khiển HTTP Điểm Danh Chuyên Cần (Attendance Controller)
 * Kiến trúc: Clean Architecture - Tầng Giao Tiếp Ngoại Vi (Interface Adapters)
 * Tác giả: Nhóm Đồ Án PTDA Phần Mềm (Huỳnh Trung Tính - Backend & DBA)
 * Ngày cập nhật: 02/12/2026 (PBI-75: Chuyển sang Instance Class + Constructor DI)
 * ==============================================================================
 */

/**
 * Lớp AttendanceController - Xử lý các điểm cuối HTTP chuyên cần 2 cấp
 */
export class AttendanceController {
  /**
   * Tra cảnh báo chuyên cần theo năm học.
   * @param {Object} req - Yêu cầu HTTP.
   * @param {Object} res - Phản hồi HTTP.
   * @param {Function} next - Chuyển lỗi cho Express.
   * @returns {Promise<unknown>} Kết quả của thao tác.
   */
  async warnings(req, res, next) {
    try {
      const schoolYear = req.query.schoolYear;
      if (schoolYear != null && (typeof schoolYear !== 'string' || !/^\d{4}-\d{4}$/.test(schoolYear)))
        return res.status(400).json({ message: 'Năm học không hợp lệ.' });
      const className = req.user.role === 'GVCN' ? req.gvcnClassName : undefined;
      const studentCode = req.ownStudent?.student_code ?? req.parentStudent?.studentCode;
      return res.json(await this.attendanceService.findAnnualWarnings({ schoolYear, className, studentCode }));
    } catch (error) { return next(error); }
  }

  /**
   * Đọc điểm danh theo hồ sơ được phép.
   * @param {Object} req - Yêu cầu HTTP.
   * @param {Object} res - Phản hồi HTTP.
   * @param {Function} next - Chuyển lỗi cho Express.
   * @returns {Promise<unknown>} Kết quả của thao tác.
   */
  async getOwnAttendance(req, res, next) {
    try {
      return res.json(await this.attendanceService.getAttendance({ studentCode: req.ownStudent?.student_code ?? req.parentStudent.studentCode }));
    } catch (error) { return next(error); }
  }

  /**
   * Khởi tạo AttendanceController với AttendanceService và TeachingAssignmentService (tùy chọn)
   * @param {Object} deps - Phụ thuộc được tiêm vào
   * @param {Object} deps.attendanceService - Dịch vụ nghiệp vụ chuyên cần
   * @param {Object} [deps.teachingAssignmentService] - Dịch vụ phân công giảng dạy kiểm soát phạm vi GVBM
   */
  constructor({ attendanceService, teachingAssignmentService = null }) {
    this.attendanceService = attendanceService;
    this.teachingAssignmentService = teachingAssignmentService;
  }

  /**
   * GET /api/attendance - Lấy danh sách điểm danh (cưỡng chế lớp chủ nhiệm đối với GVCN)
   * @async
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  async getAttendance(req, res) {
    try {
      const { className, studentCode, period, attDate, date } = req.query;
      const requestedDate = attDate ?? date;
      if ((attDate != null && date != null && attDate !== date) ||
          (requestedDate != null && (typeof requestedDate !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate))) ||
          (period != null && (typeof period !== 'string' || !/^(?:[0-9]|10)$/.test(period))) ||
          [className, studentCode].some((value) => value != null && typeof value !== 'string')) {
        return res.status(400).json({ message: 'Bộ lọc điểm danh không hợp lệ.' });
      }
      if (req.user?.role === 'GV' && this.teachingAssignmentService) {
        const scope = await this.teachingAssignmentService.getTeacherScope(req.user.id);
        if (scope.classNames.length > 0) {
          if (className && !scope.subjectsByClass[className]) {
            return res.status(403).json({
              success: false,
              message: `Bạn chưa được phân công giảng dạy lớp ${className}.`,
              code: 'GV_SCOPE_VIOLATION',
            });
          }
          const records = await this.attendanceService.getAttendance({
            className, studentCode, attDate: requestedDate, period, classes: scope.classNames,
          });
          const filtered = (Array.isArray(records) ? records : []).filter((r) => {
            const rClass = r.class_name || r.className;
            const rSubject = r.subject_name || r.subjectName;
            const assignedSubjects = scope.subjectsByClass[rClass];
            if (!assignedSubjects) return false;
            if (!rSubject) return true;
            return assignedSubjects.some((s) => s.toLowerCase() === String(rSubject).trim().toLowerCase());
          });
          return res.json(filtered);
        }
      }

      // Giới hạn truy vấn theo lớp được phân công, kể cả khi chỉ lọc ngày hoặc mã học sinh.
      const classes = req.user?.role === 'GVCN' ? [req.gvcnClassName].filter(
        (name) => name && name !== '__NO_CLASS__',
      ) : req.user?.role === 'GV' ? (req.teachingClasses ?? []) : null;
      if (classes && (!classes.length || (className && !classes.includes(className)))) {
        return res.status(403).json({ message: 'Lớp ngoài phạm vi được phân công.' });
      }
      const records = await this.attendanceService.getAttendance({
        className, studentCode, attDate: requestedDate, period, classes,
      });
      return res.json(records);
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * GET /api/attendance/summary - Thống kê tỉ lệ chuyên cần theo lớp cho BGH
   * @async
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  async getAttendanceSummary(req, res) {
    try {
      const { dateFrom, dateTo, className } = req.query;
      const result = await this.attendanceService.getAttendanceSummaryForBGH({ dateFrom, dateTo, className: req.gvcnClassName ?? className });
      if (req.gvcnClassName) result.classNames = result.classNames.filter(c => c === req.gvcnClassName);
      return res.json({ success: true, ...result });
    } catch (err) {
      console.error('[AttendanceController] getAttendanceSummary error:', err);
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * POST /api/attendance/save - Lưu điểm danh đơn lẻ hoặc hàng loạt cả lớp
   * @async
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  async saveAttendance(req, res) {
    try {
      const payload = req.body ?? {};
      const recordedBy = req.user?.username ?? null;

      let records = [];
      if (Array.isArray(payload)) {
        records = payload;
      } else if (Array.isArray(payload.entries)) {
        records = payload.entries.map((entry) => ({
          studentCode: entry.studentCode || entry.student_code,
          studentName: entry.studentName || entry.student_name || '',
          status:      entry.status,
          lateMinutes: entry.lateMinutes != null ? Number(entry.lateMinutes) : 0,
          className:   entry.className   || entry.class_name   || payload.className || payload.class_name,
          attDate:     entry.attDate     || entry.att_date     || payload.attDate   || payload.att_date,
          period:      entry.period      != null ? Number(entry.period)      : (payload.period != null ? Number(payload.period) : 0),
          subjectName: entry.subjectName || entry.subject_name || payload.subjectName || null,
          recordedBy,
        }));
      } else {
        records = [{ ...payload, recordedBy }];
      }

      if (records.length === 0) {
        return res.status(400).json({ success: false, message: 'Không có dữ liệu điểm danh để lưu.' });
      }

      // Kiểm tra mỗi cặp lớp/môn một lần, sau đó đối chiếu từng học sinh trong dịch vụ.
      let teachingClasses = req.teachingClasses;
      if (req.user?.role === 'GV' && this.teachingAssignmentService) {
        const checked = new Set();
        for (const item of records) {
          const itemClass = item.className || item.class_name;
          const itemPeriod = item.period != null ? Number(item.period) : 0;
          const itemSubject = itemPeriod > 0 ? (item.subjectName || item.subject_name || null) : null;
          const key = JSON.stringify([itemClass, itemSubject]);
          if (itemClass && !checked.has(key)) {
            checked.add(key);
            const allowed = await this.teachingAssignmentService.isTeacherAssigned(req.user.id, itemClass, itemSubject);
            if (!allowed) {
              return res.status(403).json({
                success: false,
                message: `Bạn chỉ được điểm danh các lớp/môn được phân công (bị chặn: ${itemSubject || 'lớp'} ${itemClass}).`,
                code: 'GV_SCOPE_VIOLATION',
              });
            }
          }
        }
        if (!teachingClasses && req.user.id) {
          const scope = await this.teachingAssignmentService.getTeacherScope(req.user.id);
          teachingClasses = scope.classNames;
        }
      }
      const saved = await this.attendanceService.saveForScope(records, {
        role: req.user?.role, gvcnClassName: req.gvcnClassName, teachingClasses,
      });
      return res.json({
        success: true,
        message: `Đã lưu ${saved.length} bản ghi điểm danh thành công!`,
        count: saved.length,
      });
    } catch (err) {
      if (err.statusCode === 403) return res.status(403).json({ message: err.message });
      return res.status(400).json({ success: false, message: err.message });
    }
  }
}
