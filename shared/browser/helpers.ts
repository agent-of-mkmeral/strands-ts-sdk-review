/**
 * Shared browser helpers for Strands SDK examples.
 */

/** Extract text from an AgentResult */
export function resultToText(result: any): string {
  if (!result?.lastMessage?.content) return '(no response)';
  return result.lastMessage.content
    .map((block: any) => ('text' in block ? block.text : ''))
    .filter(Boolean)
    .join('');
}

/** Append a message to a chat container element */
export function appendMessage(
  container: HTMLElement,
  role: 'user' | 'assistant' | 'system',
  text: string
): HTMLElement {
  const div = document.createElement('div');
  div.className = `message message-${role}`;
  div.innerHTML = `<strong>${role}:</strong> ${escapeHtml(text)}`;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return div;
}

/** Escape HTML to prevent XSS */
export function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/** Format bytes into human-readable string */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Check if running in a browser environment */
export function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}
