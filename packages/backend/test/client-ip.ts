export function testClientIp() {
  const random = crypto.randomUUID();
  // Better Auth keys rate limits by this exact expanded /64 form, so `${ip}|<path>` matches the stored key.
  return `2001:0db8:${random.slice(0, 4)}:${random.slice(4, 8)}:0000:0000:0000:0000`;
}
