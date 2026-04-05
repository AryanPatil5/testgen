import { parseError, parseSentryError, parseDataDogError } from '../parser';

describe('Parser', () => {
  describe('parseError', () => {
    it('should parse a basic stack trace', () => {
      const raw = `TypeError: Cannot read property 'map' of undefined
    at UserService.getActiveUsers (/app/src/services/userService.js:45:12)
    at processRequest (/app/src/api/handlers.js:234:5)`;

      const result = parseError({ raw });

      expect(result.type).toBe('TypeError');
      expect(result.message).toBe("Cannot read property 'map' of undefined");
      expect(result.file).toContain('userService.js');
      expect(result.line).toBe(45);
      expect(result.stack.length).toBeGreaterThan(0);
    });

    it('should detect framework from stack trace', () => {
      const raw = `Error: Something went wrong
    at /app/node_modules/react/index.js:234:5
    at Layer.handle (/app/node_modules/express/lib/router/layer.js:95:5)`;

      const result = parseError({ raw });

      expect(result.framework).toBe('react');
    });

    it('should handle errors without file:line info', () => {
      const raw = `ReferenceError: x is not defined
    at eval (unknown:1:1)`;

      const result = parseError({ raw });

      expect(result.type).toBe('ReferenceError');
      expect(result.message).toBe('x is not defined');
    });

    it('should extract context from multiple lines', () => {
      const raw = `Error: Connection timeout
    at connectDB (/src/db.js:123:4)
    at main (/src/index.js:45:8)`;

      const result = parseError({ raw });

      expect(result.context).toContain('Error: Connection timeout');
      expect(result.context).toContain('connectDB');
    });
  });

  describe('parseSentryError', () => {
    it('should parse Sentry event format', () => {
      const event = {
        message: 'Something went wrong',
        exception: {
          values: [
            {
              type: 'TypeError',
              value: 'Cannot read property x of undefined',
              stacktrace: {
                frames: [
                  {
                    filename: '/app/src/index.js',
                    lineno: 45,
                    colno: 12,
                  },
                ],
              },
            },
          ],
        },
      };

      const result = parseSentryError(event);

      expect(result.type).toBe('TypeError');
      expect(result.message).toBe('Cannot read property x of undefined');
      expect(result.stack.length).toBeGreaterThan(0);
    });

    it('should handle missing exception data', () => {
      const event = {
        message: 'Fallback message',
        exception: {},
      };

      const result = parseSentryError(event);

      expect(result.type).toBe('Error');
      expect(result.message).toBe('Fallback message');
    });
  });

  describe('parseDataDogError', () => {
    it('should parse DataDog event format', () => {
      const event = {
        message: 'Test error',
        error: {
          kind: 'RuntimeError',
          message: 'Something failed',
          stack: 'at handler (/src/handler.js:10:5)\nat middleware (/src/middleware.js:20:5)',
        },
      };

      const result = parseDataDogError(event);

      expect(result.type).toBe('RuntimeError');
      expect(result.message).toBe('Something failed');
      expect(result.stack.length).toBeGreaterThan(0);
    });

    it('should handle missing error data', () => {
      const event = {
        message: 'Fallback',
        error: {},
      };

      const result = parseDataDogError(event);

      expect(result.type).toBe('Error');
      expect(result.message).toBe('Fallback');
    });
  });
});
