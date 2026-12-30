import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JOBS, getJobBySlug } from "@/data/jobs";
import { JobDetailView } from "@/components/careers/JobDetailView";

interface JobDetailPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return JOBS.map((job) => ({ slug: job.slug }));
}

export async function generateMetadata({
  params,
}: JobDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const job = getJobBySlug(slug);
  if (!job) {
    return {
      title: "Lowongan Tidak Ditemukan | HopeCare Apotek",
    };
  }
  return {
    title: `${job.title} | Karier HopeCare Apotek`,
    description: job.roleSummaryBold,
  };
}

export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const { slug } = await params;
  const job = getJobBySlug(slug);

  if (!job) {
    notFound();
  }

  return <JobDetailView job={job} />;
}
