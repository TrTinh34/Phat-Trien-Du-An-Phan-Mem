/** Tầng HTTP kiểm tra vai trò và chuyển yêu cầu phụ huynh sang dịch vụ.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
import { businessError as parentError } from '../domain/businessError.js';

/**
 * Tầng HTTP kiểm tra vai trò và chuyển yêu cầu phụ huynh sang dịch vụ.
 * @param {Object} deps - Các phụ thuộc do server.js cung cấp.
 * @returns {Object} Kết quả của thao tác.
 */
export function createParentManagementController({ parentService }) {
  /**
   * Kiểm tra vai trò và chuẩn hóa lỗi PostgreSQL.
   * @param {Array<string>} roles - Vai trò được phép.
   * @param {Function} work - Hàm nghiệp vụ.
   * @param {number} [status=200] - Mã thành công.
   * @returns {import('express').RequestHandler} Handler đã kiểm tra quyền.
   */
  const handle = (roles, work, status = 200) => async (req, res) => {
    try {
      if (!roles.includes(req.user.role)) parentError(403, 'Bạn không có quyền truy cập.');
      const id = req.params.id ? Number(req.params.id) : null;
      if (id !== null && (!Number.isInteger(id) || id < 1 || id > 2147483647)) parentError(400, 'ID không hợp lệ.');
      const actor = { ...req.user, ip: req.ip };
      const data = await work(req, id, actor);
      res.status(status).json({ success: true, data });
    } catch (error) {
      const conflict = error.code === '23505';
      res.status(error.statusCode || (conflict ? 409 : 503)).json({
        success: false,
        message: error.statusCode ? error.message
          : conflict ? 'Tài khoản, email hoặc quan hệ đã tồn tại.' : 'Không thể xử lý dữ liệu phụ huynh lúc này.',
        ...(error.errors && { errors: error.errors }),
      });
    }
  };
  const admin = ['BGH'];
  /**
   * Kiểm tra ID phụ huynh ở hai tuyến tương thích không có tham số đường dẫn.
   * @param {unknown} raw - ID nhập từ truy vấn hoặc thân yêu cầu.
   * @returns {number} ID hợp lệ để dùng tại repository.
   * @throws {Error} Khi ID sai định dạng.
   */
  function parentId(raw) {
    const id = Number(raw);
    if (!['number', 'string'].includes(typeof raw) || !Number.isInteger(id) || id < 1 || id > 2147483647)
      parentError(400, 'ID phụ huynh không hợp lệ.');
    return id;
  }

  const change = mode => handle(admin, (req, id, actor) =>
    parentService.change(id, req.params.code, req.body ?? {}, mode, actor));
  const importRows = preview => handle(admin, (req, _id, actor) =>
    parentService.importLinks(req.body?.rows, actor, preview));
  return {
    children: handle(['PH'], req => parentService.children(req.user.id)),
    statistics: handle(admin, () => parentService.statistics()),
    preview: importRows(true),
    confirm: importRows(false),
    list: handle(admin, req => parentService.list(req.query)),
    create: handle(admin, (req, _id, actor) => parentService.create(req.body ?? {}, actor), 201),
    account: handle(admin, (_req, id) => parentService.account(id)),
    update: handle(admin, (req, id, actor) => parentService.update(id, req.body ?? {}, actor)),
    status: handle(admin, (req, id, actor) => parentService.status(id, req.body?.isActive, actor)),
    links: handle(admin, (_req, id) => parentService.links(id)),
    link: handle(admin, (req, id, actor) => parentService.link(id, req.body?.links, actor), 201),
    edit: change('edit'),
    unlink: change('unlink'),
    restore: change('restore'),
    parentsOf: handle(['BGH', 'GVCN'], req => parentService.parentsOf(req.params.code, req.user.role, req.gvcnClassName)),
    legacyLinks: handle(admin, req => parentService.links(parentId(req.query.parentUserId))),
    legacyLink: handle(admin, (req, _id, actor) => parentService.link(parentId(req.body?.parentUserId),
      req.body?.links ?? [req.body ?? {}], actor), 201),
  };
}
