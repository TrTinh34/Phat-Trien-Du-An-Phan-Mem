/** Bộ điều hợp HTTP gọi Groq và Gemini cho trợ lý học đường.
 * Tác giả cập nhật: Nhóm HTQLLH / Codex, 14/12/2026.
 */
/**
 * Thử từng nhà cung cấp đã cấu hình trước khi dùng bộ quy tắc nội bộ.
 * @param {Object} input - Lời nhắc hệ thống
 * @param {Object}  câu hỏi và ngữ cảnh đã chuẩn hóa. - undefined
 * @returns {Promise<Object|null>} Kết quả của thao tác.
 */
export async function askProvider({ systemPrompt, cleanPrompt, contextText }) {
  // 1. Ưu tiên Groq API nếu có GROQ_API_KEY (tốc độ phản hồi cực nhanh qua OpenAI-compatible endpoint)
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `${cleanPrompt}${contextText}` },
          ],
          temperature: 0.4,
          max_tokens: 600,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const reply = json?.choices?.[0]?.message?.content?.trim();
        if (reply) {
          return { reply, provider: 'groq' };
        }
      }
    } catch {
      // Fallback sang Gemini hoặc TT22 Rule Engine nếu Groq lỗi mạng/rate-limit
    }
  }

  // 2. Dự phòng Gemini API nếu có GEMINI_API_KEY
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n${cleanPrompt}${contextText}` }] }],
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const reply = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (reply) {
          return { reply, provider: 'gemini' };
        }
      }
    } catch {
      // Fallback sang TT22 Rule Engine
    }
  }

  return null;
}
