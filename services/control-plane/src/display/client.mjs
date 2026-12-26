export function displayOrigin(input) {
  const url = new URL(input);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw Error('Use the HTTPS origin of your hub');
  }
  return url.origin;
}

export function watchCounts(origin, token, request = fetch) {
  const endpoint = displayOrigin(origin) + '/v1/display/counts';
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) throw Error('Check the display token');
  let baseline = null;
  return async () => {
    const controller = new AbortController();
    const limit = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await request(endpoint, {
        headers: { authorization: 'Bearer ' + token }, cache: 'no-store',
        credentials: 'omit', redirect: 'error', signal: controller.signal
      });
      if (response.status === 401 || response.status === 404) throw Object.assign(Error('Display disconnected'), { revoked: true });
      if (!response.ok) throw Error('Display unavailable');
      const { running, waiting, completed, failed, cancelled } = await response.json();
      if (![running, waiting, completed, failed, cancelled].every(value => Number.isSafeInteger(value) && value >= 0)) {
        throw Error('Invalid counts');
      }
      const total = completed + failed + cancelled;
      const finished = baseline === null ? 0 : Math.max(0, total - baseline);
      baseline = total;
      return { running, waiting, completed, failed, cancelled, finished };
    } finally { clearTimeout(limit); }
  };
}
