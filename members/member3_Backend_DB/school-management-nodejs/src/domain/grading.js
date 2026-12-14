/** Tầng miền tính điểm trung bình và nhận xét theo Thông tư 22.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */

/**
 * Kiểm tra tính hợp lệ của một cột điểm thành phần trong biên [0.0, 10.0] (PBI-32)
 * @param {number|string|null|undefined} score - Giá trị điểm
 * @param {string} fieldName - Nhãn cột điểm
 * @throws {Error} Nếu điểm không phải số hoặc nằm ngoài [0.0, 10.0]
 */
export function validateScoreRange(score, fieldName) {
  if (score === null || score === undefined || score === '') {
    return;
  }
  const num = Number(score);
  if (Number.isNaN(num) || num < 0 || num > 10) {
    throw new Error(`Điểm ${fieldName} không hợp lệ (${score}). Điểm phải nằm trong khoảng từ 0.0 đến 10.0.`);
  }
}

/**
 * Chuẩn hóa kết quả đánh giá bằng nhận xét theo Thông tư 22 (Đạt / Chưa đạt)
 * @param {string|null|undefined} rawValue - Giá trị nhập vào ('Đ', 'Đạt', 'CĐ', 'Chưa đạt')
 * @returns {string} 'Đ', 'CĐ' hoặc 'Chưa xếp loại'
 * @throws {Error} Khi giá trị nhận xét không hợp lệ
 */
export function normalizeCommentResult(rawValue) {
  if (rawValue === null || rawValue === undefined || String(rawValue).trim() === '' || String(rawValue).trim() === 'Chưa xếp loại') {
    return 'Chưa xếp loại';
  }
  const norm = String(rawValue).trim().toUpperCase();
  if (['Đ', 'D', 'ĐẠT', 'DAT'].includes(norm)) return 'Đ';
  if (['CĐ', 'CD', 'CHƯA ĐẠT', 'CHUA DAT'].includes(norm)) return 'CĐ';
  throw new Error(`Kết quả đánh giá nhận xét không hợp lệ ("${rawValue}"). Chỉ chấp nhận "Đ" (Đạt) hoặc "CĐ" (Chưa đạt).`);
}

/**
 * Thuật toán tính Điểm trung bình môn học kỳ (ĐTBmhk) hoặc xử lý Môn đánh giá Nhận xét (Đ/CĐ)
 * theo Quy chế Thông tư 22/2021/TT-BGDĐT (KAN-150 / PBI-33)
 * @param {Object} gb - Bản ghi điểm học sinh
 * @param {'SCORE'|'COMMENT'|null} [evaluationMode=null] - Hình thức đánh giá môn học
 * @returns {Object} Bản ghi đã bổ sung averageScore (null nếu COMMENT) và gradeLetter
 */
export function calculateTBM(gb, evaluationMode = null) {
  const mode = String(evaluationMode || gb.evaluationMode || gb.evaluation_mode || 'SCORE').toUpperCase();

  // Môn đánh giá bằng nhận xét (Đ/CĐ): không tính vào ĐTBmhk, lưu kết quả Đ/CĐ vào gradeLetter
  if (mode === 'COMMENT') {
    const resultLabel = normalizeCommentResult(gb.gradeLetter ?? gb.grade_letter ?? gb.commentResult);
    gb.evaluationMode = 'COMMENT';
    gb.evaluation_mode = 'COMMENT';
    gb.scoreOral = null;
    gb.scoreOral2 = null;
    gb.score15m = null;
    gb.score15m2 = null;
    gb.score1Hour = null;
    gb.scoreMidTerm = null;
    gb.scoreFinalTerm = null;
    gb.averageScore = null;
    gb.average_score = null;
    gb.gradeLetter = resultLabel;
    gb.grade_letter = resultLabel;
    return gb;
  }

  validateScoreRange(gb.scoreOral ?? gb.score_oral, 'Miệng (lần 1)');
  validateScoreRange(gb.scoreOral2 ?? gb.score_oral_2, 'Miệng (lần 2)');
  validateScoreRange(gb.score15m ?? gb.score_15m, '15 phút (lần 1)');
  validateScoreRange(gb.score15m2 ?? gb.score_15m_2, '15 phút (lần 2)');
  validateScoreRange(gb.score1Hour ?? gb.score_1hour, '1 tiết');
  validateScoreRange(gb.scoreMidTerm ?? gb.score_mid_term, 'Giữa kỳ');
  validateScoreRange(gb.scoreFinalTerm ?? gb.score_final_term, 'Cuối kỳ');

  // Chỉ cộng hệ số của ô đã nhập, kể cả điểm 0. Tổng hệ số đủ 7 cột là 11.
  const components = [
    [gb.scoreOral ?? gb.score_oral, 1],
    [gb.scoreOral2 ?? gb.score_oral_2, 1],
    [gb.score15m ?? gb.score_15m, 1],
    [gb.score15m2 ?? gb.score_15m_2, 1],
    [gb.score1Hour ?? gb.score_1hour, 2],
    [gb.scoreMidTerm ?? gb.score_mid_term, 2],
    [gb.scoreFinalTerm ?? gb.score_final_term, 3],
  ];
  let sum = 0;
  let weight = 0;
  for (const [value, factor] of components) {
    if (value == null || String(value).trim() === '') continue;
    sum += Number(value) * factor;
    weight += factor;
  }
  const avg = weight ? Math.round((sum / weight) * 10) / 10 : null;

  gb.averageScore = avg;
  gb.average_score = avg;

  if (avg === null) gb.gradeLetter = null;
  else if (avg >= 9.0) gb.gradeLetter = 'Xuất sắc';
  else if (avg >= 8.0) gb.gradeLetter = 'Giỏi';
  else if (avg >= 6.5) gb.gradeLetter = 'Khá';
  else if (avg >= 5.0) gb.gradeLetter = 'Trung bình';
  else gb.gradeLetter = 'Yếu';
  gb.grade_letter = gb.gradeLetter;

  return gb;
}

/**
 * Tính lại điểm đã lưu theo cột gốc khi đọc dữ liệu v1.
 * @param {Object} row - Dòng điểm đầy đủ hoặc DTO chỉ có điểm tổng kết.
 * @param {string} [mode] - Chế độ đánh giá từ danh mục môn.
 * @returns {Object} Dòng điểm đã cập nhật TBM và kết quả đánh giá.
 */
export function recalculateStoredGrade(row, mode = row.evaluation_mode) {
  if (!Object.hasOwn(row, 'score_oral')) return row;
  const label = row.grade_letter;
  const isComment = mode === 'COMMENT' || ['Đ', 'CĐ', 'Đạt', 'Chưa đạt'].includes(label);
  // Bản ghi nhận xét cũ có thể chứa nhãn học lực do công thức cũ gán.
  const grade = isComment
    ? { ...row, grade_letter: ['Đ', 'CĐ', 'Đạt', 'Chưa đạt'].includes(label) ? label : null }
    : { ...row };
  return calculateTBM(grade, isComment ? 'COMMENT' : 'SCORE');
}
