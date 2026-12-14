/** Tầng PostgreSQL quản lý danh mục và giao dịch chuyển học kỳ.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
import { query, withTransaction } from '../config/db.js';

const fields = `id, school_year AS "schoolYear", semester, term_name AS label,
  start_date::text AS "startDate", end_date::text AS "endDate", is_current AS "isCurrent", status`;

/**
 * Đọc kỳ hiện hành qua kết nối mặc định hoặc giao dịch sổ điểm.
 * @param {Function} [run] - Hàm truy vấn hiện hành.
 * @returns {Promise<Object|null>} Kết quả của thao tác.
 * @throws {Error} Khi xử lý dữ liệu thất bại.
 */
export async function findCurrentTerm(run = query) {
  return (await run(`SELECT ${fields} FROM academic_terms WHERE is_current IS TRUE`)).rows[0] ?? null;
}

export class AcademicTermRepository {
  /**
   * Liệt kê các kỳ mới nhất trước.
   * @returns {Promise<Object[]>} Kết quả của thao tác.
   * @throws {Error} Khi xử lý dữ liệu thất bại.
   */
  async list() {
    return (await query(`SELECT ${fields} FROM academic_terms ORDER BY start_date DESC, id DESC`)).rows;
  }

  /**
   * Đọc kỳ đang áp dụng.
   * @returns {Promise<Object|null>} Kết quả của thao tác.
   * @throws {Error} Khi xử lý dữ liệu thất bại.
   */
  current() {
    return findCurrentTerm();
  }

  /**
   * Thêm kỳ sắp tới, tách giá trị khỏi câu lệnh SQL.
   * @param {Object} term - Dữ liệu đã kiểm tra.
   * @returns {Promise<Object>} Kết quả của thao tác.
   * @throws {Error} Khi xử lý dữ liệu thất bại.
   */
  async create({ schoolYear, semester, label, startDate, endDate }) {
    return (await query(`INSERT INTO academic_terms (school_year, semester, term_name, start_date, end_date, status)
      VALUES ($1,$2,$3,$4,$5,'UPCOMING') RETURNING ${fields}`,
    [schoolYear, semester, label, startDate, endDate])).rows[0];
  }

  /**
   * Sửa kỳ theo mã mà không thay đổi trạng thái.
   * @param {string} id - Mã kỳ.
   * @param {Object} term - Dữ liệu đã kiểm tra.
   * @returns {Promise<Object|null>} Kết quả của thao tác.
   * @throws {Error} Khi xử lý dữ liệu thất bại.
   */
  async update(id, { schoolYear, semester, label, startDate, endDate }) {
    return (await query(`UPDATE academic_terms SET school_year=$1, semester=$2, term_name=$3, start_date=$4, end_date=$5
      WHERE id=$6 RETURNING ${fields}`, [schoolYear, semester, label, startDate, endDate, id])).rows[0] ?? null;
  }

  /**
   * Đổi kỳ nguyên tử sau khi xác nhận kỳ đích tồn tại.
   * @param {string} id - Mã kỳ.
   * @returns {Promise<Object|null>} Kết quả của thao tác.
   * @throws {Error} Khi xử lý dữ liệu thất bại.
   */
  activate(id) {
    return withTransaction(async (db) => {
      // Tuần tự hóa các lần kích hoạt để luôn có tối đa một kỳ hiện hành.
      await db.query('LOCK TABLE academic_terms IN SHARE ROW EXCLUSIVE MODE');
      const found = await db.query('SELECT id FROM academic_terms WHERE id=$1', [id]);
      if (!found.rowCount) return null;
      await db.query("UPDATE academic_terms SET is_current=FALSE, status='CLOSED' WHERE is_current IS TRUE AND id<>$1",
        [id]);
      return (await db.query(`UPDATE academic_terms SET is_current=TRUE, status='ACTIVE'
        WHERE id=$1 RETURNING ${fields}`, [id])).rows[0];
    });
  }
}
