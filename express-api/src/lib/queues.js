'use strict';
const { Queue } = require('bullmq');
const { getBullMQConnection, isRedisConnected } = require('./redis');

const QUEUE_NAMES = ['email', 'fulfilment', 'payments', 'reminders', 'marketing', 'alerts'];
const queues = {};

function getQueue(name) {
  if (!QUEUE_NAMES.includes(name)) {
    throw new Error(`Unknown queue: ${name}`);
  }
  if (!isRedisConnected()) return null;
  const connection = getBullMQConnection();
  if (!connection) return null;

  if (!queues[name]) {
    queues[name] = new Queue(`pq-${name}`, {
      connection,
      defaultJobOptions: {
        attempts: 4,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { count: 200 },
        removeOnFail: { count: 500 },
      },
    });
  }
  return queues[name];
}

/**
 * Enqueues a background job into BullMQ when Redis is connected.
 * Falls back to safe async inline execution when Redis is not configured so
 * local dev and zero-cost setups never drop emails, webhooks, or Cliq alerts.
 */
async function enqueueJob(queueName, jobName, payload, opts = {}, inlineFallback = null) {
  const q = getQueue(queueName);
  if (q) {
    const job = await q.add(jobName, payload, opts);
    return { queued: true, mode: 'bullmq', jobId: job.id };
  }
  if (typeof inlineFallback === 'function') {
    setImmediate(() => {
      Promise.resolve(inlineFallback(payload)).catch((err) => {
        if (process.env.NODE_ENV !== 'test') {
          console.error(`[inline-fallback:${queueName}:${jobName}]`, err.message);
        }
      });
    });
    return { queued: true, mode: 'inline-fallback', jobId: null };
  }
  return { queued: false, mode: 'noop', jobId: null };
}

async function getQueuesHealth() {
  const out = {};
  for (const name of QUEUE_NAMES) {
    const q = getQueue(name);
    if (!q) {
      out[name] = { mode: 'inline-fallback', waiting: 0, active: 0, failed: 0 };
      continue;
    }
    try {
      const counts = await q.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
      out[name] = { mode: 'bullmq', ...counts };
    } catch {
      out[name] = { mode: 'error' };
    }
  }
  return out;
}

module.exports = {
  QUEUE_NAMES,
  getQueue,
  enqueueJob,
  enqueue: enqueueJob,
  getQueuesHealth,
};
