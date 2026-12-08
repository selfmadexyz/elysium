import { z } from 'zod';

const placeholderSecret = 'your-secret-key-here-generate-with-openssl-rand-base64-32';
const localHostnames = ['localhost', '127.0.0.1', '[::1]'];

const parseUrl = (value: string) => {
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
};

const isHttp = (url: URL) => url.protocol === 'http:' || url.protocol === 'https:';

const httpUrl = z.string().transform((value, context) => {
  const url = parseUrl(value);
  if (!url) {
    context.addIssue({ code: 'custom', message: 'must be a valid absolute URL' });
    return z.NEVER;
  }
  if (!isHttp(url)) {
    context.addIssue({ code: 'custom', message: 'must use http or https' });
    return z.NEVER;
  }
  return url;
});

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.string().refine((value) => ['postgres:', 'postgresql:'].includes(parseUrl(value)?.protocol ?? ''), {
      message: 'must use postgres or postgresql',
    }),
    PORT: z
      .string()
      .regex(/^\d+$/, { message: 'must be a decimal integer' })
      .transform(Number)
      .pipe(z.number().min(1).max(65_535))
      .default(3001),
    BETTER_AUTH_SECRET: z
      .string()
      .min(32)
      .refine((value) => value !== placeholderSecret, { message: 'must not use the example placeholder' }),
    BETTER_AUTH_URL: httpUrl,
    GOOGLE_CLIENT_ID: z.string(),
    GOOGLE_CLIENT_SECRET: z.string(),
    APP_URL: httpUrl,
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    OTEL_SERVICE_NAME: z.string().default('elysium'),
    EMAIL_TRANSPORT: z.enum(['smtp', 'console']).optional(),
    EMAIL_FROM: z.string().min(3).optional(),
    SMTP_URL: z
      .string()
      .refine((value) => /^smtps?:$/.test(parseUrl(value)?.protocol ?? ''), {
        message: 'must use smtp:// or smtps://',
      })
      .optional(),
    OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
    OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: z.string().optional(),
    OTEL_EXPORTER_OTLP_HEADERS: z.string().optional(),
    OTEL_EXPORTER_OTLP_LOGS_HEADERS: z.string().optional(),
  })
  .transform((parsed, context) => {
    for (const name of ['APP_URL', 'BETTER_AUTH_URL'] as const) {
      const url = parsed[name];
      if (parsed.NODE_ENV === 'production' && url.protocol !== 'https:' && !localHostnames.includes(url.hostname)) {
        context.addIssue({ code: 'custom', path: [name], message: 'must use https in production' });
      }
    }

    const emailTransport = parsed.EMAIL_TRANSPORT ?? (parsed.NODE_ENV === 'production' ? 'smtp' : 'console');
    if (emailTransport === 'smtp' && (!parsed.SMTP_URL || !parsed.EMAIL_FROM)) {
      context.addIssue({
        code: 'custom',
        message: 'SMTP_URL and EMAIL_FROM are required when EMAIL_TRANSPORT is smtp',
      });
    }

    const endpointName = parsed.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT
      ? 'OTEL_EXPORTER_OTLP_LOGS_ENDPOINT'
      : 'OTEL_EXPORTER_OTLP_ENDPOINT';
    const endpoint = parsed[endpointName];
    let otlpLogs: { url: string; headers: Record<string, string> } | undefined;
    if (endpoint) {
      const url = parseUrl(endpoint);
      if (!url) {
        context.addIssue({ code: 'custom', path: [endpointName], message: 'must be a valid absolute URL' });
        return z.NEVER;
      }
      if (!isHttp(url)) {
        context.addIssue({ code: 'custom', path: [endpointName], message: 'must use http or https' });
        return z.NEVER;
      }
      if (endpointName === 'OTEL_EXPORTER_OTLP_ENDPOINT') {
        url.pathname = `${url.pathname.replace(/\/$/, '')}/v1/logs`;
      }

      const headers: Record<string, string> = {};
      for (const pair of (parsed.OTEL_EXPORTER_OTLP_LOGS_HEADERS ?? parsed.OTEL_EXPORTER_OTLP_HEADERS ?? '').split(
        ',',
      )) {
        if (!pair.trim()) continue;
        const separator = pair.indexOf('=');
        if (separator < 1) {
          context.addIssue({ code: 'custom', message: 'OTLP headers must be comma-separated key=value pairs' });
          return z.NEVER;
        }
        try {
          headers[decodeURIComponent(pair.slice(0, separator).trim())] = decodeURIComponent(
            pair.slice(separator + 1).trim(),
          );
        } catch {
          context.addIssue({ code: 'custom', message: 'OTLP header keys and values must be valid URL encoding' });
          return z.NEVER;
        }
      }
      otlpLogs = { url: url.toString(), headers };
    }

    return {
      ...parsed,
      APP_URL: parsed.APP_URL.origin,
      BETTER_AUTH_URL: parsed.BETTER_AUTH_URL.origin,
      EMAIL_TRANSPORT: emailTransport,
      ...(otlpLogs && { OTLP_LOGS: otlpLogs }),
    };
  });

export type Env = z.output<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const values = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined && value !== ''));
  const result = envSchema.safeParse(values);
  if (!result.success) {
    throw new Error(
      result.error.issues
        .map((issue) => (issue.path.length > 0 ? `${issue.path.join('.')} ${issue.message}` : issue.message))
        .join('; '),
    );
  }
  return result.data;
}

export const env = (() => {
  try {
    return parseEnv(process.env);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown validation error';
    console.error(`❌ Invalid environment: ${message}`);
    throw error;
  }
})();
