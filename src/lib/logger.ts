/**
 * Single logging entry point. Replace the body of `emit` (or add a call to an
 * error-reporting service) to change where logs go for the whole app.
 */
type Level = 'error' | 'warn' | 'info';

function serialize(arg: unknown): unknown {
  if (arg instanceof Error) {
    return { name: arg.name, message: arg.message, stack: arg.stack };
  }
  return arg;
}

function emit(level: Level, args: unknown[]) {
  const sink =
    level === 'error'
      ? console.error
      : level === 'warn'
        ? console.warn
        : console.info;
  sink(...(typeof window === 'undefined' ? args.map(serialize) : args));
}

export const logger = {
  error: (...args: unknown[]) => emit('error', args),
  warn: (...args: unknown[]) => emit('warn', args),
  info: (...args: unknown[]) => emit('info', args),
};
