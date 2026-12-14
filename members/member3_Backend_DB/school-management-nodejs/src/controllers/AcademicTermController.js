/** Tầng HTTP chuyển đổi dữ liệu học kỳ và mã phản hồi.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
/**
 * Tầng HTTP chuyển đổi dữ liệu học kỳ và mã phản hồi.
 * @param {Object} deps - Các phụ thuộc do server.js cung cấp.
 * @returns {Object} Kết quả của thao tác.
 */
export function createAcademicTermController({ termService }) {
  /**
   * Định dạng dữ liệu và chuyển các lỗi ràng buộc thành lỗi HTTP.
   * @param {Function} work - Thao tác dữ liệu.
   * @param {number} [status=200] - Mã phản hồi thành công.
   * @returns {import('express').RequestHandler} Hàm HTTP đã chuẩn hóa.
   */
  const handle = (work, status = 200) => async (req, res, next) => {
    try {
      if (req.params.id != null && (!/^[1-9]\d{0,9}$/.test(req.params.id) ||
          Number(req.params.id) > 2147483647)) return res.status(400).json({ message: 'Mã kỳ không hợp lệ.' });
      const data = await work(req);
      return data === null ? res.status(404).json({ message: 'Không tìm thấy học kỳ.' }) : res.status(status).json({ data });
    } catch (error) {
      if (error.code === '23505') return res.status(409).json({ message: 'Học kỳ đã tồn tại.' });
      if (['22007', '22008'].includes(error.code))
        return res.status(400).json({ message: 'Ngày bắt đầu hoặc kết thúc không hợp lệ.' });
      if (error.statusCode === 400) return res.status(400).json({ message: error.message });
      return next(error);
    }
  };

  return {
    list: handle(() => termService.list()),
    current: handle(() => termService.current()),
    create: handle((req) => termService.create(req.body), 201),
    update: handle((req) => termService.update(req.params.id, req.body)),
    activate: handle((req) => termService.activate(req.params.id)),
  };
}
