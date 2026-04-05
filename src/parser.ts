
export interface ParsedError {
  message: string;
  type: string;
  stack: string[];
  file?: string;
  line?: number;
  column?: number;
  context: string;
  framework?: string;
}

export interface ErrorLogInput {
  raw: string;
  source?: 'sentry' | 'datadog' | 'console' | 'file';
  metadata?: Record<string, unknown>;
}

function parseStackFrame(frame: string): { file?: string; line?: number; column?: number } {

  const fileMatch = frame.match(/\((.+?):(\d+):(\d+)\)/);
  if (fileMatch) {
    return {
      file: fileMatch[1],
      line: parseInt(fileMatch[2], 10),
      column: parseInt(fileMatch[3], 10),
    };
  }

  const directMatch = frame.match(/at\s+(.+?):(\d+):(\d+)/);
  if (directMatch) {
    return {
      file: directMatch[1],
      line: parseInt(directMatch[2], 10),
      column: parseInt(directMatch[3], 10),
    };
  }

  return {};
}

function detectFramework(stack: string[]): string | undefined {
  const stackStr = stack.join('\n');

  if (stackStr.includes('react') || stackStr.includes('hooks')) return 'react';
  if (stackStr.includes('next') || stackStr.includes('_next')) return 'nextjs';
  if (stackStr.includes('express')) return 'express';
  if (stackStr.includes('fastify')) return 'fastify';
  if (stackStr.includes('vue')) return 'vue';
  if (stackStr.includes('angular')) return 'angular';

  return undefined;
}

function parseErrorMessage(message: string): { type: string; clean: string } {
  const typeMatch = message.match(/^([A-Z][a-zA-Z]*Error):\s*(.+)$/);

  if (typeMatch) {
    return {
      type: typeMatch[1],
      clean: typeMatch[2],
    };
  }

  const parts = message.split(':');
  return {
    type: parts[0].trim() || 'Error',
    clean: message,
  };
}

export function parseError(input: ErrorLogInput): ParsedError {
  const lines = input.raw.split('\n');

  const errorLine = lines[0] || 'Unknown error';
  const { type, clean } = parseErrorMessage(errorLine);

  const stackFrames = lines
    .slice(1)
    .filter((line) => line.includes('at ') || line.trim().startsWith('at'))
    .slice(0, 10); 

  const firstFrame = parseStackFrame(stackFrames[0] || '');

  // Build context from multiple lines
  const context = lines.slice(0, Math.min(15, lines.length)).join('\n');

  return {
    message: clean,
    type,
    stack: stackFrames,
    file: firstFrame.file,
    line: firstFrame.line,
    column: firstFrame.column,
    context,
    framework: detectFramework(stackFrames),
  };
}

export function parseSentryError(event: Record<string, unknown>): ParsedError {
  const exception = (event.exception as { values?: Array<{ type?: string; value?: string; stacktrace?: unknown }> })
    ?.values?.[0];
  const message = exception?.value || (event.message as string) || 'Unknown error from Sentry';
  const errorType = exception?.type || 'Error';

  const stackTrace = (
    (exception?.stacktrace as { frames?: Array<{ filename?: string; lineno?: number; colno?: number }> })
      ?.frames || []
  )
    .map(
      (f) =>
        `at ${f.filename || 'unknown'}:${f.lineno || '?'}:${f.colno || '?'}`
    )
    .reverse(); 

  return {
    message,
    type: errorType,
    stack: stackTrace,
    file: (stackTrace[0] as string)?.split(':')[0],
    context: JSON.stringify(event, null, 2).slice(0, 2000),
    framework: detectFramework(stackTrace),
  };
}

export function parseDataDogError(event: Record<string, unknown>): ParsedError {
  const errorMessage = (event.error as { message?: string })?.message || (event.message as string) || 'Unknown error';
  const errorType = (event.error as { kind?: string })?.kind || 'Error';
  const stackTrace = ((event.error as { stack?: string })?.stack || '').split('\n');

  return {
    message: errorMessage,
    type: errorType,
    stack: stackTrace.slice(0, 10),
    context: JSON.stringify(event, null, 2).slice(0, 2000),
    framework: detectFramework(stackTrace),
  };
}
