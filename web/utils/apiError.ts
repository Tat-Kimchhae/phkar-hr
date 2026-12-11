function messageFromValue(value: unknown): string | undefined {
  if (typeof value === 'string') return value

  if (Array.isArray(value) && value.every(message => typeof message === 'string')) {
    return value.join('; ')
  }

  if (typeof value === 'object' && value !== null) {
    const message = Object.getOwnPropertyDescriptor(value, 'message')
    if (message) return messageFromValue(message.value)
  }

  return undefined
}

export function extractApiMessage(data: unknown): string | undefined {
  return messageFromValue(data)
}
