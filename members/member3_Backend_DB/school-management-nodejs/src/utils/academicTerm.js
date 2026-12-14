/** Hàm thuần ghép bộ lọc học kỳ với nguồn kỳ hiện hành do bên gọi cung cấp.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
/**
 * Giữ lựa chọn lịch sử và chỉ bổ sung phần còn thiếu từ kỳ hiện hành.
 * @param {Object} input - Học kỳ và năm học do màn hình hoặc bản ghi cung cấp.
 * @param {Function} findCurrent - Hàm đọc kỳ đang áp dụng.
 * @returns {Promise<{semester:string, schoolYear:string}>} Cặp kỳ và năm đã xác định.
 * @throws {Error} Khi không có kỳ hiện hành hoặc truy vấn thất bại.
 */
export async function resolveAcademicTerm(input = {}, findCurrent) {
  const semester = String(input.semester ?? '').trim();
  const schoolYear = String(input.schoolYear ?? input.school_year ?? '').trim();
  if (semester && schoolYear) return { semester, schoolYear };

  // Đọc cả cặp trong một truy vấn, không lưu bộ nhớ đệm sau khi BGH đổi kỳ.
  const current = await findCurrent?.();
  if (!current) throw Object.assign(new Error('Chưa kích hoạt học kỳ hiện hành.'), { statusCode: 409 });
  return { semester: semester || current.semester, schoolYear: schoolYear || current.schoolYear };
}
