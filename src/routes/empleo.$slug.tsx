import { createFileRoute, notFound } from "@tanstack/react-router";

import { JobDetailPage } from "@/components/nexociudad/job-detail-page";
import { fetchJob } from "@/lib/jobs";
import { pageHead, sectionCrumb } from "@/lib/seo";

export const Route = createFileRoute("/empleo/$slug")({
  // 404 si no existe, no está publicada o ya venció. Un fallo de conexión no se disfraza de 404.
  loader: async ({ params }) => {
    const job = await fetchJob(params.slug);
    if (!job) throw notFound();
    return job;
  },
  head: ({ loaderData: job }) => {
    if (!job) return {};
    return pageHead({
      title: `${job.title}, ${job.employer} | NexoCiudad`,
      description: job.summary,
      path: `/empleo/${job.slug}`,
      type: "article",
      crumbs: [sectionCrumb("empleos"), { name: job.title, path: `/empleo/${job.slug}` }],
    });
  },
  component: JobRoute,
});

function JobRoute() {
  const job = Route.useLoaderData();
  return <JobDetailPage key={job.slug} job={job} />;
}
