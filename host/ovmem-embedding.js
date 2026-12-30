/**
 * Optional OpenAI-compatible embeddings for 记忆体检.
 *
 * This module never touches OpenViking directly. It only calls a user-supplied
 * OpenAI protocol `/embeddings` endpoint, returns vectors for candidate
 * discovery, and leaves merge/write decisions to existing official/approved
 * paths. The API key is provided by the Host-side secret resolver and is never
 * logged or returned in errors.
 */

function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value) }

export function redactEmbeddingText(text, secret = '') {
  let value = String(text ?? '')
  if (typeof secret === 'string' && secret.length >= 4) value = value.split(secret).join('***')
  value = value.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1***')
  return value
}

export function normalizeEmbeddingEndpoint(baseUrl) {
  const value = String(baseUrl ?? '').trim().replace(/\/+$/, '')
  if (value.length === 0) return ''
  if (/\/embeddings$/i.test(value)) return value
  return `${value}/embeddings`
}

function chunk(list, size) {
  const output = []
  for (let index = 0; index < list.length; index += size) output.push(list.slice(index, index + size))
  return output
}

function validateVector(vector, label) {
  if (!Array.isArray(vector) || vector.length === 0) throw new Error(`${label} 返回的 embedding 不是非空数组`)
  for (const value of vector) if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${label} embedding 含非数值`)
  return vector
}

export function createOpenAiEmbeddingClient(options) {
  const baseUrl = String(options.baseUrl ?? '')
  const endpoint = normalizeEmbeddingEndpoint(baseUrl)
  const model = String(options.model ?? '')
  const dimensions = Math.max(0, Number(options.dimensions ?? 0) || 0)
  const apiKey = typeof options.apiKey === 'string' ? options.apiKey : ''
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const sleep = options.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)))
  const timeoutMs = Math.max(1000, Number(options.timeoutMs ?? 30000))
  const maxRetries = Math.max(0, Number(options.maxRetries ?? 2))
  const batchSize = Math.max(1, Math.min(128, Number(options.batchSize ?? 32)))
  if (endpoint.length === 0) throw new Error('embedding baseUrl 为空')
  if (model.length === 0) throw new Error('embedding model 为空')

  async function requestBatch(batch) {
    const url = normalizeEmbeddingEndpoint(baseUrl)
    const headers = { 'content-type': 'application/json', accept: 'application/json', ...(apiKey.length > 0 ? { authorization: `Bearer ${apiKey}` } : {}) }
    const body = JSON.stringify({ model, input: batch, ...(dimensions > 0 ? { dimensions } : {}) })
    let lastError
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      let response
      try {
        response = await fetchImpl(url, {
          method: 'POST', headers, body,
          ...(typeof AbortSignal?.timeout === 'function' ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
        })
      } catch (error) {
        lastError = new Error(`embedding 请求失败：${redactEmbeddingText(error?.message ?? error, apiKey)}`)
        if (attempt >= maxRetries) throw lastError
        await sleep(Math.min(4000, 250 * 2 ** attempt))
        continue
      }
      let text = ''
      try { text = await response.text() } catch { text = '' }
      let parsed = null
      try { parsed = text.length > 0 ? JSON.parse(text) : null } catch { parsed = null }
      if (!response.ok) {
        const detail = isRecord(parsed) && isRecord(parsed.error)
          ? (parsed.error.message ?? JSON.stringify(parsed.error))
          : (isRecord(parsed) && typeof parsed.message === 'string' ? parsed.message : text.slice(0, 300))
        lastError = new Error(`embedding 接口 HTTP ${response.status}：${redactEmbeddingText(detail, apiKey).slice(0, 500)}`)
        lastError.status = response.status
        if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
          await sleep(Math.min(4000, 250 * 2 ** attempt))
          continue
        }
        throw lastError
      }
      if (!isRecord(parsed) || !Array.isArray(parsed.data)) throw new Error('embedding 响应缺少 data 数组')
      const sorted = [...parsed.data].sort((a, b) => Number(a?.index ?? 0) - Number(b?.index ?? 0))
      if (sorted.length !== batch.length) throw new Error(`embedding 响应条数 ${sorted.length} 与输入 ${batch.length} 不一致`)
      const vectors = sorted.map((entry, index) => {
        const vector = validateVector(entry?.embedding, `embedding[${index}]`)
        if (dimensions > 0 && vector.length !== dimensions) throw new Error(`embedding 返回维度 ${vector.length} 与配置 dimensions ${dimensions} 不一致`)
        return vector
      })
      const usageTokens = Number(parsed.usage?.total_tokens ?? parsed.usage?.totalTokens ?? 0) || 0
      return { vectors, usageTokens }
    }
    throw lastError ?? new Error('embedding 请求失败')
  }

  async function embed(texts) {
    if (!Array.isArray(texts)) throw new Error('embedding input 必须是字符串数组')
    if (texts.length === 0) return { vectors: [], calls: 0, tokens: 0 }
    const vectors = []
    let calls = 0
    let tokens = 0
    for (const batch of chunk(texts.map(text => String(text ?? '')), batchSize)) {
      calls += 1
      const result = await requestBatch(batch)
      for (const vector of result.vectors) vectors.push(vector)
      tokens += result.usageTokens
    }
    return { vectors, calls, tokens }
  }

  return { endpoint, model, dimensions, embed }
}

export function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) return 0
  let dot = 0
  let normA = 0
  let normB = 0
  for (let index = 0; index < a.length; index += 1) {
    const x = Number(a[index])
    const y = Number(b[index])
    dot += x * y
    normA += x * x
    normB += y * y
  }
  if (normA <= 0 || normB <= 0) return 0
  return dot / Math.sqrt(normA * normB)
}

/** Compare cached vectors and return candidate pairs above the configured threshold. */
export function findSemanticPairs(items, vectorsByUri, options = {}) {
  const threshold = Math.min(0.999, Math.max(0.5, Number(options.threshold ?? 0.82)))
  const maxPairs = Math.max(1, Math.min(500, Number(options.maxPairs ?? 100)))
  const eligible = []
  for (const item of items) {
    const vector = vectorsByUri instanceof Map ? vectorsByUri.get(item.uri) : vectorsByUri?.[item.uri]
    if (!Array.isArray(vector) || vector.length === 0) continue
    let norm = 0
    for (const value of vector) norm += Number(value) * Number(value)
    if (norm <= 0) continue
    eligible.push({ uri: item.uri, normHash: item.normHash ?? '', vector, norm: Math.sqrt(norm) })
  }
  const pairs = []
  for (let i = 0; i < eligible.length; i += 1) {
    const left = eligible[i]
    for (let j = i + 1; j < eligible.length; j += 1) {
      const right = eligible[j]
      if (left.normHash && left.normHash === right.normHash) continue
      if (left.vector.length !== right.vector.length) continue
      let dot = 0
      for (let k = 0; k < left.vector.length; k += 1) dot += Number(left.vector[k]) * Number(right.vector[k])
      const similarity = dot / (left.norm * right.norm)
      if (similarity < threshold) continue
      pairs.push({ a: left.uri, b: right.uri, similarity: Math.round(similarity * 10000) / 10000 })
    }
  }
  return pairs.sort((x, y) => (y.similarity - x.similarity) || x.a.localeCompare(y.a)).slice(0, maxPairs)
}
