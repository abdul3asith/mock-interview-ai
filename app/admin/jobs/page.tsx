import { notFound } from "next/navigation";
import { jobStore } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AdminJobsPageProps = {
  searchParams: Promise<{
    secret?: string;
  }>;
};

export default async function AdminJobsPage({ searchParams }: AdminJobsPageProps) {
  const { secret } = await searchParams;
  const expectedSecret = process.env.ADMIN_SECRET ?? "dev";

  if (secret !== expectedSecret) {
    notFound();
  }

  const [failedJobs, recentJobs] = await Promise.all([
    jobStore.list({ status: "failed", limit: 50 }),
    jobStore.list({ limit: 100 })
  ]);

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-200">Local admin</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight">Jobs</h1>
        <p className="mt-3 text-sm text-slate-400">
          Debug page for the local SQLite queue. Gate: <code>?secret={expectedSecret}</code>
        </p>

        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          <Metric label="Recent jobs" value={recentJobs.length} />
          <Metric label="Failed jobs" value={failedJobs.length} />
          <Metric label="Pending jobs" value={recentJobs.filter((job) => job.status === "pending").length} />
        </section>

        <section className="mt-8 rounded-3xl border border-white/10 bg-white/[0.04] p-6">
          <h2 className="text-xl font-bold">Recent jobs</h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.14em] text-slate-500">
                <tr>
                  <th className="py-3 pr-4">Created</th>
                  <th className="py-3 pr-4">Type</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Attempts</th>
                  <th className="py-3 pr-4">Run after</th>
                  <th className="py-3 pr-4">Last error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-slate-300">
                {recentJobs.map((job) => (
                  <tr key={job.id}>
                    <td className="py-3 pr-4 font-mono text-xs">{job.createdAt}</td>
                    <td className="py-3 pr-4 font-mono text-xs">{job.type}</td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">{job.status}</span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">
                      {job.attempts}/{job.maxAttempts}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">{job.runAfter}</td>
                    <td className="max-w-sm truncate py-3 pr-4 text-xs text-red-200">{job.lastError ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-2 text-4xl font-bold">{value}</p>
    </div>
  );
}
