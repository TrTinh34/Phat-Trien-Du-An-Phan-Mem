/** Tầng kiểm thử bảo vệ chiều phụ thuộc và các luồng nghiệp vụ vừa tách.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { StudentService } from '../services/StudentService.js';
import { createAcademicTermService } from '../services/AcademicTermService.js';
import { createDailyAlertService } from '../services/DailyAlertService.js';
import { AttendanceService } from '../services/AttendanceService.js';
import { AiAssistantService } from '../services/AiAssistantService.js';

/**
 * Duyệt mã nguồn từng tầng, loại chú thích để ví dụ API không gây báo sai.
 * @param {string} folder - Tên thư mục con trong src.
 * @returns {Array<Object>} Danh sách tệp và mã thực thi để kiểm tra.
 * @throws {Error} Khi không đọc được mã nguồn.
 */
function sources(folder) {
  const root = new URL('../' + folder + '/', import.meta.url);
  return readdirSync(root, { recursive: true }).filter(name => name.endsWith('.js')).map(name => ({
    name,
    code: readFileSync(new URL(name.replaceAll('\\', '/'), root), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''),
  }));
}

test('SQL nằm ngoài HTTP và nghiệp vụ, controller không đăng ký route', () => {
  const server = { name: 'server.js', code: readFileSync(new URL('../../server.js', import.meta.url), 'utf8') };
  const sql = /\b(?:SELECT\s+.+?\s+FROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i;
  for (const { name, code } of [server, ...sources('controllers'), ...sources('services'), ...sources('middleware')]) {
    assert.doesNotMatch(code, sql, name);
  }
  for (const { name, code } of sources('controllers')) {
    assert.doesNotMatch(code, /\bRouter\s*\(|\b(?:app|router)\.(?:use|get|post|put|patch|delete)\s*\(/, name);
  }
});

test('Các tầng không nhập ngược module hoặc gọi trực tiếp kho dữ liệu từ HTTP', () => {
  const forbidden = {
    domain: /\/(services|controllers|repositories|middleware|config|utils)\//,
    entities: /\/(services|controllers|repositories|middleware|config|utils)\//,
    services: /\/(repositories|controllers|middleware|config)\//,
    repositories: /\/(services|controllers|middleware)\//,
    controllers: /\/(repositories|config)\//,
    middleware: /\/(repositories|config)\//,
  };
  for (const [folder, pattern] of Object.entries(forbidden)) {
    for (const { name, code } of sources(folder)) {
      for (const [, path] of code.matchAll(/(?:from\s*|import\s*\(?\s*|require\s*\(\s*)['"]([^'"]+)['"]/g)) {
        assert.doesNotMatch(path, pattern, name + ' → ' + path);
      }
      if (['controllers', 'middleware'].includes(folder)) {
        assert.doesNotMatch(code, /\b\w+Repo(?:sitory)?\s*\./, name);
      }
    }
  }
});

test('GPA tính lại từ cột gốc, giữ điểm 0 và bỏ qua môn nhận xét', async () => {
  const service = new StudentService({
    studentRepo: { findById: async () => ({ student_code: 'S1' }), update: async (_id, data) => data },
    gradeBookRepo: { findByStudentCode: async () => [
      { score_oral: 0, score_final_term: 8, average_score: 10 },
      { score_oral: 8 },
      { score_oral: null, grade_letter: 'Đ' },
    ] },
  });
  const result = await service.calculateAcademicPerformance(1);
  assert.equal(result.gpa, 7);
  assert.equal(result.academicRank, 'Khá');
});

test('Chỉ đọc kỳ hiện hành khi thiếu bộ lọc và từ chối kỳ sai trước khi ghi', async () => {
  const service = createAcademicTermService({ terms: { current: async () => null } });
  const term = { semester: 'HK2', schoolYear: '2025-2026' };
  assert.deepEqual(await service.resolve(term), term);
  await assert.rejects(service.resolve({}), { statusCode: 409 });
  assert.throws(() => service.create({ ...term, schoolYear: '2025-2027' }), { statusCode: 400 });
});

test('Điểm danh từ chối cả lô khi một học sinh thuộc lớp khác', async () => {
  const service = new AttendanceService({
    studentRepo: { findByStudentCode: async code => ({ class_name: code === 'S1' ? '10A1' : '10A2' }) },
  });
  const rows = ['S1', 'S2'].map(studentCode => ({ studentCode, period: 1, className: '10A1' }));
  await assert.rejects(service.saveForScope(rows, { role: 'GV', teachingClasses: ['10A1'] }), {
    statusCode: 403, message: 'Học sinh không thuộc lớp điểm danh.',
  });
});

test('Cảnh báo giữ ngưỡng chuyên cần và trả kết quả nhắc phí qua dịch vụ được tiêm', async () => {
  const alerts = createDailyAlertService({
    attendanceService: { getAttendanceSummaryForBGH: async () => ({ summaries: [{ tileChuyenCan: 79 }, { tileChuyenCan: 80 }] }) },
    tuitionService: { getTuitions: async () => [{ status: 'PAID' }, { status: 'PARTIAL' }] },
    tuitionReminderService: { run: async () => ({ sent: 0 }) },
  });
  const result = await alerts.run();
  assert.equal(result.lowAttendanceCount, 1);
  assert.equal(result.unpaidTuitionCount, 1);
  assert.deepEqual(result.tuitionReminders, { sent: 0 });
});

test('Trợ lý chuyển câu hỏi đã chuẩn hóa cho bộ điều hợp được tiêm', async () => {
  const assistant = new AiAssistantService({ askProvider: async ({ cleanPrompt }) => ({ reply: cleanPrompt }) });
  assert.equal((await assistant.askAssistant({ prompt: '  Điểm số  ' })).reply, 'Điểm số');
});
