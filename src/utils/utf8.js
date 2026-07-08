export function utf8Decode(buffer) {
  if (!buffer || buffer.length === 0) return ''
  var bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  var result = []
  var i = 0
  var len = bytes.length
  while (i < len) {
    var b = bytes[i]
    if (b < 0x80) { result.push(String.fromCharCode(b)); i += 1 }
    else if (b < 0xe0) {
      if (i + 1 >= len) break
      result.push(String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)))
      i += 2
    }
    else if (b < 0xf0) {
      if (i + 2 >= len) break
      result.push(String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)))
      i += 3
    }
    else { i += 4 }
  }
  return result.join('')
}

export function safeChunkDecode(buffer, maxSize) {
  if (!buffer || buffer.length === 0) return { text: '', bytes: 0 }
  var bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  var len = bytes.length
  if (len <= maxSize) return { text: utf8Decode(bytes), bytes: len }

  var i = maxSize - 1
  while (i >= maxSize - 4 && i >= 0) {
    var b = bytes[i]
    if ((b & 0xc0) === 0x80) { i--; continue }
    // 找到了非 continuation byte
    var lead = b
    if (b < 0x80) return { text: utf8Decode(bytes.slice(0, i + 1)), bytes: i + 1 }
    var ones = 0, m = 0x80
    while (m & b) { ones++; m >>= 1 }
    // 检查这个多字节字符是否在 maxSize 范围内完整
    if (i + ones <= maxSize) return { text: utf8Decode(bytes.slice(0, maxSize)), bytes: maxSize }
    // 不完整，切在字符之前
    return { text: utf8Decode(bytes.slice(0, i)), bytes: i }
  }
  // 全是 continuation bytes，截到安全位置
  return { text: '', bytes: 0 }
}
