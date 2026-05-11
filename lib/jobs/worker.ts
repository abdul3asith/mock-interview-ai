import { randomUUID } from "node:crypto";
import { jobQueue } from "./index";
import { runJobHandler } from "./handlers";

const workerId = `local-worker-${randomUUID()}`;
const pollMs = Number(process.env.WORKER_POLL_MS ?? 2000);
let shuttingDown = false;

process.on("SIGINT", () => {
  shuttingDown = true;
});

process.on("SIGTERM", () => {
  shuttingDown = true;
});

async function workOnce() {
  const job = await jobQueue.claim(workerId);
  if (!job) return false;

  const startedAt = Date.now();

  try {
    console.log(JSON.stringify({ event: "job.started", workerId, jobId: job.id, type: job.type, attempts: job.attempts }));
    await runJobHandler(job);
    await jobQueue.complete(job.id);
    console.log(
      JSON.stringify({ event: "job.completed", workerId, jobId: job.id, type: job.type, latency_ms: Date.now() - startedAt })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await jobQueue.fail(job.id, message);
    console.error(JSON.stringify({ event: "job.failed", workerId, jobId: job.id, type: job.type, error: message }));
  }

  return true;
}

async function main() {
  console.log(JSON.stringify({ event: "worker.started", workerId, pollMs }));

  while (!shuttingDown) {
    const foundJob = await workOnce();

    if (!foundJob) {
      await sleep(pollMs);
    }
  }

  console.log(JSON.stringify({ event: "worker.stopped", workerId }));
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((error) => {
  console.error(JSON.stringify({ event: "worker.crashed", error: error instanceof Error ? error.message : String(error) }));
  process.exit(1);
});
