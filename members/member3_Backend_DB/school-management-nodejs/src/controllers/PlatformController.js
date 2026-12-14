/** Tầng HTTP tiếp nhận yêu cầu tích hợp dịch vụ nền tảng.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
/**
 * Tầng HTTP tiếp nhận yêu cầu tích hợp dịch vụ nền tảng.
 * @param {Object} deps - Các phụ thuộc do server.js cung cấp.
 * @returns {Object} Kết quả của thao tác.
 */
export function createPlatformController({ dailyAlerts, uploadToBlobStorage, aiAssistantService, checkCache }) {
  /**
   * Chạy cảnh báo hàng ngày.
   * @param {Object} req - Yêu cầu HTTP.
   * @param {Object} res - Phản hồi HTTP.
   * @returns {Promise<unknown>} Kết quả của thao tác.
   */
  async function alerts(req, res) {
    try {
      return res.json(await dailyAlerts.run());
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * Kiểm tra tên và lưu tệp.
   * @param {Object} req - Yêu cầu HTTP.
   * @param {Object} res - Phản hồi HTTP.
   * @returns {Promise<unknown>} Kết quả của thao tác.
   */
  async function upload(req, res) {
    try {
      const { filename, content, contentType } = req.body ?? {};
      if (!filename) return res.status(400).json({ success: false, message: 'Thiếu tên tệp (filename).' });
      const uploaded = await uploadToBlobStorage({ filename, content, contentType });
      return res.json({ success: true, data: uploaded });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * Chuyển câu hỏi đến trợ lý.
   * @param {Object} req - Yêu cầu HTTP.
   * @param {Object} res - Phản hồi HTTP.
   * @returns {Promise<unknown>} Kết quả của thao tác.
   */
  async function ask(req, res) {
    try {
      const { prompt, studentContext } = req.body ?? {};
      const result = await aiAssistantService.askAssistant({ prompt, studentContext });
      return res.json({ success: true, ...result });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  /**
   * Kiểm tra khả năng đọc ghi bộ nhớ đệm.
   * @param {Object} _req - Yêu cầu HTTP.
   * @param {Object} res - Phản hồi HTTP.
   * @returns {Promise<unknown>} Kết quả của thao tác.
   * @throws {Error} Khi bộ nhớ đệm gặp lỗi.
   */
  async function cache(_req, res) {
    return res.json(await checkCache());
  }

  /**
   * Trả trạng thái hoạt động của máy chủ.
   * @param {Object} _req - Yêu cầu HTTP.
   * @param {Object} res - Phản hồi HTTP.
   * @returns {void} Kết quả của thao tác.
   */
  function health(_req, res) {
    res.json({
      status: 'UP',
      service: 'HTQLLH Node.js Express Backend',
      timestamp: new Date().toISOString(),
    });
  }

  return { health, alerts, upload, ask, cache };
}
