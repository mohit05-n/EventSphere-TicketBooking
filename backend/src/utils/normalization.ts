export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeEventCode(eventCode: string): string {
  return eventCode.trim().toUpperCase();
}
