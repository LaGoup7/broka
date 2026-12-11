import { randomUUID } from 'node:crypto';

export async function acquireOrderLock(kv, key) {
  const token = randomUUID();
  const acquired = await kv.set(key, token, { nx: true, ex: 600 });
  if (!acquired) return null;

  return async () => {
    await kv.eval(
      "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0",
      [key], [token],
    ).catch(error => console.error('Verrou de commande non libéré:', error.name));
  };
}
