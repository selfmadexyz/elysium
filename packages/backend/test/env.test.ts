import { describe, expect, it } from 'bun:test';
import { parseEnv } from '@backend/env';

const validEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/elysium_test',
  PORT: '4321',
  BETTER_AUTH_SECRET: '0123456789abcdef0123456789abcdef',
  BETTER_AUTH_URL: 'http://localhost:3001',
  GOOGLE_CLIENT_ID: 'test-client',
  GOOGLE_CLIENT_SECRET: 'test-secret',
  APP_URL: 'http://localhost:3000',
};

describe('parseEnv', () => {
  it('converts and normalizes valid environment values', () => {
    const parsed = parseEnv(validEnv);

    expect(parsed.PORT).toBe(4321);
    expect(parsed.APP_URL).toBe('http://localhost:3000');
  });

  it('rejects the public example secret', () => {
    expect(() =>
      parseEnv({
        ...validEnv,
        BETTER_AUTH_SECRET: 'your-secret-key-here-generate-with-openssl-rand-base64-32',
      }),
    ).toThrow('must not use the example placeholder');
  });

  it('requires https for non-local production origins', () => {
    expect(() =>
      parseEnv({
        ...validEnv,
        NODE_ENV: 'production',
        APP_URL: 'http://example.com',
      }),
    ).toThrow('APP_URL must use https in production');
  });

  it('appends /v1/logs to the generic OTLP endpoint, so collectors receive logs on the spec path', () => {
    const parsed = parseEnv({ ...validEnv, OTEL_EXPORTER_OTLP_ENDPOINT: 'https://collector.example.com:4318/' });

    expect(parsed.OTLP_LOGS?.url).toBe('https://collector.example.com:4318/v1/logs');
  });

  it('uses the logs-specific endpoint as is and before the generic one, as the OTLP spec requires', () => {
    const parsed = parseEnv({
      ...validEnv,
      OTEL_EXPORTER_OTLP_ENDPOINT: 'https://generic.example.com',
      OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: 'https://logs.example.com/ingest',
    });

    expect(parsed.OTLP_LOGS?.url).toBe('https://logs.example.com/ingest');
  });

  it('decodes OTLP headers, so URL-encoded bearer tokens reach the backend intact', () => {
    const parsed = parseEnv({
      ...validEnv,
      OTEL_EXPORTER_OTLP_ENDPOINT: 'https://collector.example.com',
      OTEL_EXPORTER_OTLP_HEADERS: 'Authorization=Bearer%20secret-token, x-team = core',
    });

    expect(parsed.OTLP_LOGS?.headers).toEqual({ Authorization: 'Bearer secret-token', 'x-team': 'core' });
  });

  it('leaves log export off without an endpoint, so local runs never ship logs', () => {
    expect(parseEnv({ ...validEnv, OTEL_EXPORTER_OTLP_HEADERS: 'Authorization=Bearer%20x' }).OTLP_LOGS).toBeUndefined();
  });

  it('rejects malformed OTLP settings at startup, so a typo does not silently drop logs', () => {
    expect(() => parseEnv({ ...validEnv, OTEL_EXPORTER_OTLP_ENDPOINT: 'collector:4318' })).toThrow(
      'OTEL_EXPORTER_OTLP_ENDPOINT must use http or https',
    );
    expect(() =>
      parseEnv({
        ...validEnv,
        OTEL_EXPORTER_OTLP_ENDPOINT: 'https://c.example.com',
        OTEL_EXPORTER_OTLP_HEADERS: 'token',
      }),
    ).toThrow('OTEL_EXPORTER_OTLP_HEADERS must be comma-separated key=value pairs');
    expect(() => parseEnv({ ...validEnv, OTEL_EXPORTER_OTLP_ENDPOINT: 'not a url' })).toThrow(
      'OTEL_EXPORTER_OTLP_ENDPOINT must be a valid absolute URL',
    );
    expect(() =>
      parseEnv({
        ...validEnv,
        OTEL_EXPORTER_OTLP_ENDPOINT: 'https://c.example.com',
        OTEL_EXPORTER_OTLP_HEADERS: 'Authorization=Bearer%E0%A4%A',
      }),
    ).toThrow('OTEL_EXPORTER_OTLP_HEADERS must be valid URL encoding');
    expect(() =>
      parseEnv({
        ...validEnv,
        OTEL_EXPORTER_OTLP_ENDPOINT: 'https://c.example.com',
        OTEL_EXPORTER_OTLP_HEADERS: ' =token',
      }),
    ).toThrow('OTEL_EXPORTER_OTLP_HEADERS must be comma-separated key=value pairs');
    expect(() => parseEnv({ ...validEnv, OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: 'nope' })).toThrow(
      'OTEL_EXPORTER_OTLP_LOGS_ENDPOINT must be a valid absolute URL',
    );
    expect(() =>
      parseEnv({
        ...validEnv,
        OTEL_EXPORTER_OTLP_ENDPOINT: 'https://c.example.com',
        OTEL_EXPORTER_OTLP_LOGS_HEADERS: 'token',
      }),
    ).toThrow('OTEL_EXPORTER_OTLP_LOGS_HEADERS must be comma-separated key=value pairs');
  });

  it('logs emails locally outside production by default', () => {
    expect(parseEnv(validEnv).EMAIL_TRANSPORT).toBe('console');
  });

  it('requires SMTP settings in production unless console is chosen, so verification emails are not silently dropped', () => {
    const production = {
      ...validEnv,
      NODE_ENV: 'production',
      APP_URL: 'https://app.example.com',
      BETTER_AUTH_URL: 'https://app.example.com',
    };

    expect(() => parseEnv(production)).toThrow('SMTP_URL and EMAIL_FROM are required');
    expect(() => parseEnv({ ...production, SMTP_URL: 'smtps://user:pass@smtp.example.com:465' })).toThrow(
      'SMTP_URL and EMAIL_FROM are required',
    );
    expect(() => parseEnv({ ...production, EMAIL_FROM: 'App <a@example.com>' })).toThrow(
      'SMTP_URL and EMAIL_FROM are required',
    );
    expect(
      parseEnv({ ...production, SMTP_URL: 'smtps://user:pass@smtp.example.com:465', EMAIL_FROM: 'App <a@example.com>' })
        .EMAIL_TRANSPORT,
    ).toBe('smtp');
    expect(parseEnv({ ...production, EMAIL_TRANSPORT: 'console' }).EMAIL_TRANSPORT).toBe('console');
  });

  it('rejects a non-SMTP URL, so an HTTP API key pasted by mistake fails at startup', () => {
    expect(() => parseEnv({ ...validEnv, SMTP_URL: 'https://api.example.com' })).toThrow(
      'SMTP_URL must use smtp:// or smtps://',
    );
    expect(() => parseEnv({ ...validEnv, SMTP_URL: 'smtp://user:pass@[smtp.example.com' })).toThrow(
      'SMTP_URL must be a valid URL',
    );
    expect(parseEnv({ ...validEnv, SMTP_URL: 'smtp://user:pass@localhost:1025' }).SMTP_URL).toBe(
      'smtp://user:pass@localhost:1025',
    );
  });

  it('treats empty values as unset, so blank fields in a hosting dashboard do not fail startup', () => {
    const parsed = parseEnv({ ...validEnv, OTEL_EXPORTER_OTLP_ENDPOINT: '', SMTP_URL: '', EMAIL_FROM: '' });

    expect(parsed.OTLP_LOGS).toBeUndefined();
    expect(parsed.SMTP_URL).toBeUndefined();
  });

  it('rejects a non-PostgreSQL database URL, so a wrong driver fails at startup instead of on the first query', () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: 'mysql://root@localhost/app' })).toThrow(
      'DATABASE_URL must use postgres or postgresql',
    );
    expect(parseEnv({ ...validEnv, DATABASE_URL: 'postgres://localhost/app' }).DATABASE_URL).toBe(
      'postgres://localhost/app',
    );
  });

  it('requires a secret of at least 32 characters, so session signatures cannot be brute-forced', () => {
    expect(() => parseEnv({ ...validEnv, BETTER_AUTH_SECRET: 'abcdefghijklmnopqrstuvwxyz01234' })).toThrow(
      'BETTER_AUTH_SECRET must be at least 32 characters',
    );
    expect(parseEnv({ ...validEnv, BETTER_AUTH_SECRET: 'abcdefghijklmnopqrstuvwxyz012345' }).BETTER_AUTH_SECRET).toBe(
      'abcdefghijklmnopqrstuvwxyz012345',
    );
  });

  it('accepts only a TCP port, so the server never binds to a value the OS rejects', () => {
    expect(() => parseEnv({ ...validEnv, PORT: '0' })).toThrow('PORT');
    expect(() => parseEnv({ ...validEnv, PORT: '65536' })).toThrow('PORT');
    expect(() => parseEnv({ ...validEnv, PORT: '0x1F90' })).toThrow('PORT');
    expect(() => parseEnv({ ...validEnv, PORT: '8e3' })).toThrow('PORT');
    expect(parseEnv({ ...validEnv, PORT: '65535' }).PORT).toBe(65_535);
    expect(parseEnv({ ...validEnv, PORT: undefined }).PORT).toBe(3001);
  });

  it('reduces both auth URLs to their origin and requires https for BETTER_AUTH_URL in production, so cookies stay secure', () => {
    const production = {
      ...validEnv,
      NODE_ENV: 'production',
      EMAIL_TRANSPORT: 'console',
      APP_URL: 'https://app.example.com/dashboard',
    };

    expect(() => parseEnv({ ...production, BETTER_AUTH_URL: 'http://auth.example.com' })).toThrow(
      'BETTER_AUTH_URL must use https in production',
    );
    const parsed = parseEnv({ ...production, BETTER_AUTH_URL: 'https://auth.example.com/api/auth' });
    expect(parsed.APP_URL).toBe('https://app.example.com');
    expect(parsed.BETTER_AUTH_URL).toBe('https://auth.example.com');
  });

  it('lets production run on http only on localhost, so a local production build can start', () => {
    const parsed = parseEnv({
      ...validEnv,
      NODE_ENV: 'production',
      EMAIL_TRANSPORT: 'console',
      APP_URL: 'http://127.0.0.1:3100',
      BETTER_AUTH_URL: 'http://localhost:3100',
    });

    expect(parsed.APP_URL).toBe('http://127.0.0.1:3100');
    expect(parsed.BETTER_AUTH_URL).toBe('http://localhost:3100');
    expect(
      parseEnv({
        ...validEnv,
        NODE_ENV: 'production',
        EMAIL_TRANSPORT: 'console',
        APP_URL: 'http://[::1]:3100',
        BETTER_AUTH_URL: 'http://[::1]:3100',
      }).APP_URL,
    ).toBe('http://[::1]:3100');
  });

  it('ignores variables it does not declare, so the rest of the process environment never fails startup', () => {
    const parsed = parseEnv({ ...validEnv, HOME: '/root', PATH: '/usr/bin' });

    expect('HOME' in parsed).toBe(false);
    expect(parsed.PORT).toBe(4321);
  });

  it('requires the database, auth and OAuth variables, so the server never starts without them', () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: undefined })).toThrow('DATABASE_URL is required');
    expect(() => parseEnv({ ...validEnv, BETTER_AUTH_SECRET: undefined })).toThrow('BETTER_AUTH_SECRET is required');
    expect(() => parseEnv({ ...validEnv, BETTER_AUTH_URL: undefined })).toThrow('BETTER_AUTH_URL is required');
    expect(() => parseEnv({ ...validEnv, GOOGLE_CLIENT_ID: undefined })).toThrow('GOOGLE_CLIENT_ID is required');
    expect(() => parseEnv({ ...validEnv, GOOGLE_CLIENT_SECRET: undefined })).toThrow(
      'GOOGLE_CLIENT_SECRET is required',
    );
    expect(() => parseEnv({ ...validEnv, APP_URL: undefined })).toThrow('APP_URL is required');
  });

  it('rejects an origin without a scheme or that is not a URL, so CORS never receives the string "null"', () => {
    expect(() => parseEnv({ ...validEnv, APP_URL: 'localhost:3000' })).toThrow('APP_URL must use http or https');
    expect(() => parseEnv({ ...validEnv, APP_URL: 'nope' })).toThrow('APP_URL must be a valid absolute URL');
    expect(() => parseEnv({ ...validEnv, BETTER_AUTH_URL: 'localhost:3001' })).toThrow(
      'BETTER_AUTH_URL must use http or https',
    );
  });

  it('allows plain http on any host outside production, so a LAN or compose hostname can be used in development', () => {
    expect(parseEnv({ ...validEnv, APP_URL: 'http://app.internal:3000/' }).APP_URL).toBe('http://app.internal:3000');
  });

  it('defaults NODE_ENV to development, so a missing value never enables production-only rules', () => {
    expect(parseEnv({ ...validEnv, NODE_ENV: undefined }).NODE_ENV).toBe('development');
  });

  it('uses the logs-specific OTLP headers before the generic ones, so the logs backend gets its own token', () => {
    const parsed = parseEnv({
      ...validEnv,
      OTEL_EXPORTER_OTLP_ENDPOINT: 'https://collector.example.com',
      OTEL_EXPORTER_OTLP_HEADERS: 'Authorization=generic',
      OTEL_EXPORTER_OTLP_LOGS_HEADERS: 'Authorization=logs',
    });

    expect(parsed.OTLP_LOGS?.headers).toEqual({ Authorization: 'logs' });
  });

  it('tells a malformed URL apart from a wrong scheme, so an unencoded password is not reported as a bad protocol', () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: 'postgres://app:p#ss@db:5432/app' })).toThrow(
      'DATABASE_URL must be a valid URL',
    );
  });

  it('reads a port padded with whitespace, as an env file line can carry a trailing space', () => {
    expect(parseEnv({ ...validEnv, PORT: '3000 ' }).PORT).toBe(3000);
  });

  it('accepts only the three lowercase NODE_ENV values, so a typo cannot skip the production https and SMTP rules', () => {
    expect(() => parseEnv({ ...validEnv, NODE_ENV: 'Production' })).toThrow('NODE_ENV');
    expect(() => parseEnv({ ...validEnv, NODE_ENV: 'prod' })).toThrow('NODE_ENV');
    expect(parseEnv({ ...validEnv, NODE_ENV: 'production', EMAIL_TRANSPORT: 'console' }).NODE_ENV).toBe('production');
  });

  it('defaults LOG_LEVEL to info and rejects unknown levels, so the logger never receives a level it cannot filter on', () => {
    expect(parseEnv(validEnv).LOG_LEVEL).toBe('info');
    expect(parseEnv({ ...validEnv, LOG_LEVEL: 'debug' }).LOG_LEVEL).toBe('debug');
    expect(() => parseEnv({ ...validEnv, LOG_LEVEL: 'verbose' })).toThrow('LOG_LEVEL');
  });

  it('names the service elysium by default, so exported logs are attributed without extra setup', () => {
    expect(parseEnv(validEnv).OTEL_SERVICE_NAME).toBe('elysium');
    expect(parseEnv({ ...validEnv, OTEL_SERVICE_NAME: 'billing' }).OTEL_SERVICE_NAME).toBe('billing');
  });

  it('accepts only smtp or console as EMAIL_TRANSPORT, so a typo does not silently drop verification emails', () => {
    expect(() => parseEnv({ ...validEnv, EMAIL_TRANSPORT: 'sendgrid' })).toThrow('EMAIL_TRANSPORT');
    expect(
      parseEnv({ ...validEnv, EMAIL_TRANSPORT: 'smtp', SMTP_URL: 'smtp://localhost:1025', EMAIL_FROM: 'a@b' })
        .EMAIL_TRANSPORT,
    ).toBe('smtp');
  });

  it('requires SMTP settings whenever smtp is chosen, so development never falls back to the console silently', () => {
    expect(() => parseEnv({ ...validEnv, EMAIL_TRANSPORT: 'smtp' })).toThrow('SMTP_URL and EMAIL_FROM are required');
  });

  it('rejects an EMAIL_FROM shorter than 3 characters, so mail is never sent from an empty-looking sender', () => {
    expect(() => parseEnv({ ...validEnv, EMAIL_FROM: 'ab' })).toThrow('EMAIL_FROM');
    expect(parseEnv({ ...validEnv, EMAIL_FROM: 'a@b' }).EMAIL_FROM).toBe('a@b');
  });

  it('reports every malformed variable at once, so a broken deploy is not fixed one variable per boot', () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: undefined, PORT: '0', LOG_LEVEL: 'verbose' })).toThrow(
      /DATABASE_URL is required; PORT .+; LOG_LEVEL /,
    );
  });
});
