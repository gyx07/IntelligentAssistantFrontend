let fallbackSequence = 0

/**
 * 生成只在当前页面生命周期内使用的临时 ID。
 *
 * 局域网通过普通 HTTP 访问时，浏览器可能不提供仅限安全上下文使用的
 * crypto.randomUUID()。getRandomValues() 可作为随机源；极旧浏览器再降级到
 * 时间戳、伪随机数和页面内自增序号的组合。持久化后该 ID 会被服务端的
 * Snowflake ID 替换，不能将它用于认证或其他安全边界。
 */
export function createClientId(): string {
  const cryptoApi = globalThis.crypto
  if (typeof cryptoApi?.randomUUID === 'function') {
    try {
      return cryptoApi.randomUUID()
    } catch {
      // 非安全上下文中的部分浏览器会拒绝调用，继续使用兼容路径。
    }
  }

  if (typeof cryptoApi?.getRandomValues === 'function') {
    try {
      const values = cryptoApi.getRandomValues(new Uint32Array(4))
      const randomPart = Array.from(values, (value) => value.toString(36)).join('')
      return `temporary:${Date.now().toString(36)}:${randomPart}`
    } catch {
      // 极旧或受限环境继续使用最后的非安全降级路径。
    }
  }

  fallbackSequence += 1
  return [
    'temporary',
    Date.now().toString(36),
    Math.random().toString(36).slice(2),
    fallbackSequence.toString(36),
  ].join(':')
}
