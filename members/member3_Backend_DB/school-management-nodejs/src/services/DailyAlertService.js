/** Tầng ứng dụng tổng hợp cảnh báo và chạy nhắc học phí.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
import { AttendanceService } from './AttendanceService.js';

/**
 * Tầng ứng dụng tổng hợp cảnh báo và chạy nhắc học phí.
 * @param {Object} deps - Các phụ thuộc do server.js cung cấp.
 * @returns {Object} Kết quả của thao tác.
 */
export function createDailyAlertService({ attendanceService, tuitionService, tuitionReminderService }) {
  /**
   * Tổng hợp cảnh báo cho lần chạy hiện tại.
   * @returns {Promise<Object>} Kết quả của thao tác.
   * @throws {Error} Khi xử lý dữ liệu thất bại.
   */
  async function run() {
    const [attendanceRes, tuitionRes, tuitionReminders] = await Promise.all([
      attendanceService.getAttendanceSummaryForBGH({}),
      // Truy vấn toàn bộ khoản thu học phí từ TuitionService để tổng hợp số khoản chưa thanh toán
      tuitionService.getTuitions({}),
      tuitionReminderService.run(),
    ]);
    const lowAttendance = (attendanceRes?.summaries || []).filter((s) => s.tileChuyenCan < AttendanceService.ATTENDANCE_THRESHOLD);
    const unpaidTuitions = (Array.isArray(tuitionRes) ? tuitionRes : []).filter((t) => t.status !== 'PAID');
    return {
      success: true,
      executedAt: new Date().toISOString(),
      lowAttendanceCount: lowAttendance.length,
      unpaidTuitionCount: unpaidTuitions.length,
      tuitionReminders,
    };
  }
  return { run };
}
