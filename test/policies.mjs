export const fixes = {
  payments: { key: 'orderId', scope: 'shared' },
  cache: { invalidate: 'changedKey' },
  query: { index: 'shop_id, created_at DESC' },
  pool: { release: 'always', slots: '4' },
  stream: { ack: 'afterCommit', dedupe: 'shipmentId', commit: 'transaction' },
  memory: { policy: 'lruBytes' },
  pipeline: { clock: 'event', identity: 'transactionId', graceHours: '6' },
  retry: { schedule: 'jittered', attempts: '3', retryOn: 'transientOnly' },
}
