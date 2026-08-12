import network from '@blueos.network.fetch'
import app from '@blueos.app.context'

export const ORBITV_BASE_URL = 'http://127.0.0.1:23101/bridge/v1'

const DEFAULT_TIMEOUT = 15000
let cachedAppId = ''

export function getOrbitVAppId() {
  if (cachedAppId) return cachedAppId
  const appInfo = app.getInfo()
  cachedAppId = appInfo && appInfo.packageName
  if (!cachedAppId) {
    throw new Error('无法读取当前 BlueOS 应用包名')
  }
  return cachedAppId
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function getFetch() {
  if (typeof network === 'function') return network
  if (network && typeof network.fetch === 'function') {
    return (options) => network.fetch(options)
  }
  return null
}

function createError(code, message, details, status) {
  const error = new Error(message || 'OrbitV 请求失败')
  error.code = code || 'ORBITV_ERROR'
  error.details = details
  error.status = status || 0
  return error
}

function normalizeData(data, responseType) {
  if (responseType !== 'json' || typeof data !== 'string') return data
  try {
    return JSON.parse(data)
  } catch (error) {
    throw createError('INVALID_RESPONSE', '手机端返回了无法解析的数据', data)
  }
}

function httpError(status, details, route) {
  if (status === 409) {
    return createError(
      'ORBITV_PAGE_NOT_OPEN',
      '请在手机 OrbitV 中打开小说管理页面',
      details,
      status
    )
  }
  if (status === 404 && route === '/api/novel/list') {
    return createError(
      'ORBITV_PACKAGE_MISSING',
      '手机端未安装或未启用小说管理组件',
      details,
      status
    )
  }
  if (status === 404) {
    return createError(
      'ORBITV_NOT_FOUND',
      '手机端小说不存在或已被移除',
      details,
      status
    )
  }
  if (status === 503) {
    return createError(
      'ORBITV_SERVICE_UNAVAILABLE',
      '小说管理组件暂时不可用',
      details,
      status
    )
  }
  return createError(
    `ORBITV_HTTP_${status}`,
    `手机端请求失败（${status}）`,
    details,
    status
  )
}

export function novelUrl(route, query) {
  if (!route || route[0] !== '/') {
    throw createError('INVALID_ROUTE', 'OrbitV 接口路径必须以 / 开头')
  }
  const parts = []
  const values = query || {}
  Object.keys(values).forEach((key) => {
    const value = values[key]
    if (value !== undefined && value !== null && value !== '') {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    }
  })
  const appBaseUrl = `${ORBITV_BASE_URL}/apps/${encodeURIComponent(
    getOrbitVAppId()
  )}`
  return `${appBaseUrl}${route}${parts.length ? `?${parts.join('&')}` : ''}`
}

export function fetchNovel(route, options) {
  const config = options || {}
  const fetchFn = getFetch()
  if (!fetchFn) {
    return Promise.reject(
      createError('FETCH_UNSUPPORTED', '当前手表系统不支持网络请求')
    )
  }

  const responseType = config.responseType || 'json'
  const retries =
    config.retries === undefined ? 1 : Math.max(0, Number(config.retries) || 0)

  function attempt(remainingRetries) {
    return new Promise((resolve, reject) => {
      fetchFn({
        url: novelUrl(route, config.query),
        method: config.method || 'GET',
        data: config.data,
        header: config.header,
        responseType,
        timeout: config.timeout || DEFAULT_TIMEOUT,
        async success(response) {
          const status = Number(response.code) || 0
          if (status >= 200 && status < 300) {
            try {
              resolve({
                status,
                data: normalizeData(response.data, responseType),
                headers: response.headers || {},
              })
            } catch (error) {
              reject(error)
            }
            return
          }
          if (
            remainingRetries > 0 &&
            (status === 502 || status === 503 || status === 504)
          ) {
            await wait(500)
            try {
              resolve(await attempt(remainingRetries - 1))
            } catch (error) {
              reject(error)
            }
            return
          }
          reject(httpError(status, response.data, route))
        },
        async fail(data, code) {
          if (remainingRetries > 0) {
            await wait(400)
            try {
              resolve(await attempt(remainingRetries - 1))
            } catch (error) {
              reject(error)
            }
            return
          }
          reject(
            createError(
              `ORBITV_NETWORK_${code}`,
              '无法连接 OrbitV，请确认手机与手表已连接',
              data
            )
          )
        },
      })
    })
  }

  return attempt(retries)
}

export function getOrbitVErrorMessage(error) {
  if (!error) return '请稍后重试'
  if (error.code === 'ORBITV_PAGE_NOT_OPEN') {
    return '请在手机 OrbitV 中打开小说管理页面并保持页面开启'
  }
  if (error.code === 'ORBITV_PACKAGE_MISSING') {
    return '请先在手机 OrbitV 中安装并启用小说管理组件'
  }
  if (error.code === 'ORBITV_SERVICE_UNAVAILABLE') {
    return '请在手机 OrbitV 中重新打开小说管理页面'
  }
  if (error.code === 'ORBITV_NOT_FOUND') {
    return '这本小说已从手机端移除，请刷新书单后重试'
  }
  if (error.code && error.code.indexOf('ORBITV_NETWORK_') === 0) {
    return '请确认手机与手表已连接，并保持 OrbitV 运行'
  }
  return error.message || '请稍后重试'
}
