export function formatServerErrorMessage(err: unknown, fallback: string): string {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  if (typeof err === 'object') {
    const anyObj = err as any;
    if (typeof anyObj.error === 'string') return anyObj.error;
    if (typeof anyObj.message === 'string') return anyObj.message;
    if (anyObj.error && typeof anyObj.error === 'object' && typeof anyObj.error.message === 'string') {
      return anyObj.error.message;
    }
    try {
      const json = JSON.stringify(err);
      if (json && json !== '{}') return json;
    } catch {
      // ignore JSON stringify errors
    }
  }
  return String(err || fallback);
}
