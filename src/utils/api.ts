export interface ParsedApiResponse<T = any> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
}

/**
 * Safely parses a fetch Response, verifying HTTP status and Content-Type
 * before calling JSON.parse so HTML or plain-text proxy errors never cause
 * raw SyntaxError exceptions in the UI.
 */
export async function parseApiJson<T = any>(
  response: Response,
  fallbackErrorMessage = 'Máy chủ trả về phản hồi không hợp lệ.'
): Promise<ParsedApiResponse<T>> {
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const rawText = await response.text().catch(() => '');

  const looksLikeJson =
    contentType.includes('application/json') ||
    contentType.includes('+json');

  if (looksLikeJson) {
    try {
      const parsed = rawText ? (JSON.parse(rawText) as T) : null;
      if (!response.ok) {
        const serverMsg =
          (parsed as any)?.error ||
          (parsed as any)?.message ||
          `${fallbackErrorMessage} (HTTP ${response.status})`;
        return {
          ok: false,
          status: response.status,
          data: parsed,
          error: serverMsg
        };
      }
      return {
        ok: true,
        status: response.status,
        data: parsed
      };
    } catch {
      return {
        ok: false,
        status: response.status,
        data: null,
        error: `Phản hồi JSON từ máy chủ không hợp lệ (HTTP ${response.status}).`
      };
    }
  }

  // Fallback for unexpected plain-text or HTML responses (e.g., Vercel 404/502)
  const cleanSnippet = rawText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
  if (response.status === 404) {
    return {
      ok: false,
      status: response.status,
      data: null,
      error: `Không tìm thấy tuyến API trên máy chủ (HTTP 404).${cleanSnippet ? ` Chi tiết: ${cleanSnippet}` : ''}`
    };
  }

  return {
    ok: false,
    status: response.status,
    data: null,
    error: `${fallbackErrorMessage} (HTTP ${response.status}${contentType ? `, ${contentType.split(';')[0]}` : ''})${cleanSnippet ? `: ${cleanSnippet}` : ''}`
  };
}

