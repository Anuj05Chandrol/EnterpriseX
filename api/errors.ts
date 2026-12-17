export class BusinessError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function requireThat(condition: unknown, message: string, status = 409): asserts condition {
  if (!condition) throw new BusinessError(status, message);
}
