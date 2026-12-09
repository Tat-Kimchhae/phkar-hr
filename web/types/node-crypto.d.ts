declare module 'node:crypto' {
  interface Hmac {
    update(data: string): Hmac
    digest(): Uint8Array
  }

  export function createHmac(algorithm: string, key: string): Hmac
  export function timingSafeEqual(first: Uint8Array, second: Uint8Array): boolean
}
