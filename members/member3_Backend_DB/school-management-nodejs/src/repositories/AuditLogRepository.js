/** Tầng dữ liệu truy vấn và ghi thêm nhật ký kiểm toán PostgreSQL.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
import { querySafe } from '../config/db.js';

/**
 * Ghi nhật ký với các tham số tách khỏi câu SQL.
 * @param {Object} entry - Bản ghi đã chuẩn hóa.
 * @returns {Promise<Object|null>} Kết quả của thao tác.
 * @throws {Error} Khi xử lý dữ liệu thất bại.
 */
export function appendAudit({ timestamp, action, user, role, entity, entityId, previousValue, newValue, ipAddress }) {
  return querySafe(`
    INSERT INTO audit_logs (timestamp, action, username, role, entity, entity_id, previous_value, new_value, ip_address)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
  `, [
    timestamp,
    action,
    user,
    role,
    entity,
    String(entityId),
    previousValue !== null ? JSON.stringify(previousValue) : null,
    newValue !== null ? JSON.stringify(newValue) : null,
    ipAddress
  ]);
}

/**
 * Truy vấn theo bộ lọc trước khi phân trang.
 * @param {Object} filter - Bộ lọc và giới hạn bản ghi.
 * @returns {Promise<Object|null>} Kết quả của thao tác.
 * @throws {Error} Khi xử lý dữ liệu thất bại.
 */
export function queryAudit({ action, user, entity, dateFrom, dateTo, size, offset }) {
  // Áp dụng bộ lọc trước khi đếm và cắt trang; id ổn định thứ tự khi trùng thời điểm.
  return querySafe(`SELECT *, count(*) OVER () AS total,
      entity_id AS "entityId", previous_value AS "previousValue", new_value AS "newValue", ip_address AS "ipAddress"
    FROM audit_logs WHERE ($1 = '' OR action = $1)
      AND strpos(lower(coalesce(username,'')), lower($2)) > 0 AND strpos(lower(coalesce(entity,'')), lower($3)) > 0
      AND (NULLIF($4,'') IS NULL OR timestamp >= NULLIF($4,'')::date)
      AND (NULLIF($5,'') IS NULL OR timestamp < NULLIF($5,'')::date + interval '1 day')
    ORDER BY timestamp DESC, id DESC LIMIT $6 OFFSET $7`,
    [action, user, entity, dateFrom, dateTo, size, offset]);
}
