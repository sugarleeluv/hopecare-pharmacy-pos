"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { JobListing } from "@/data/jobs";
import { CareerSubNav } from "./CareerSubNav";
import {
  JobAlertModal,
  JobApplicationModal,
  TalentPoolModal,
  useCareerAlerts,
} from "./CareerModals";
import { HopeCareCrossIcon } from "./HopeCareCrossIcon";

interface JobDetailViewProps {
  job: JobListing;
}

export function JobDetailView({ job }: JobDetailViewProps) {
  const [applyOpen, setApplyOpen] = useState(false);
  const [talentPoolOpen, setTalentPoolOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const { alerts, addAlert, removeAlert } = useCareerAlerts();

  return (
    <main className="flex-1 bg-white dark:bg-[#0A0F1C] text-slate-900 dark:text-slate-100 pb-20">
      {/* Shared Sub-Navigation Tab Bar (Cari Lowongan bold, NO underline) */}
      <CareerSubNav
        activeMode="detail"
        onOpenTalentPool={() => setTalentPoolOpen(true)}
        onOpenAlerts={() => setAlertsOpen(true)}
        alertCount={alerts.length}
      />

      {/* Reading Container */}
      <article className="max-w-4xl mx-auto px-6 py-10">
        {/* Back Navigation */}
        <Link
          href="/karier"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke daftar lowongan</span>
        </Link>

        {/* Position Header */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-5">
          <div className="space-y-2.5 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
              {job.title}
            </h1>
            <div className="inline-flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-[#0B57D0] text-white inline-flex items-center justify-center shrink-0">
                <HopeCareCrossIcon className="w-4 h-4" />
              </span>
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {job.unit}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setApplyOpen(true)}
            className="group bg-[#0B57D0] hover:bg-blue-700 text-white rounded-full px-6 py-2.5 text-sm font-medium inline-flex items-center justify-center gap-2 shrink-0 self-start transition-colors cursor-pointer"
          >
            <span>Lamar sekarang</span>
            <ArrowRight
              className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Vertical Metadata Block */}
        <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1.5 mt-4 mb-10">
          <p>
            {job.division} &middot; {job.employmentType}
          </p>
          <p>
            {job.location} ({job.workSystem})
          </p>
          <p>{job.salaryLabel}</p>
          <p>Diposting pada {job.postedDate}</p>
        </div>

        {/* Job Description Content */}
        <div className="space-y-8 text-slate-700 dark:text-slate-300 leading-relaxed">
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Peran Anda
            </h2>
            <p className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
              {job.roleSummaryBold}
            </p>
            <p className="text-sm sm:text-[15px] leading-relaxed">
              {job.roleDescription}
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Tanggung Jawab Utama
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-[15px] marker:text-slate-400">
              {job.responsibilities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Kualifikasi
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-[15px] marker:text-slate-400">
              {job.qualifications.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        </div>
      </article>

      {/* Modals */}
      <JobApplicationModal
        open={applyOpen}
        onOpenChange={setApplyOpen}
        job={job}
      />
      <TalentPoolModal
        open={talentPoolOpen}
        onOpenChange={setTalentPoolOpen}
      />
      <JobAlertModal
        open={alertsOpen}
        onOpenChange={setAlertsOpen}
        alerts={alerts}
        onAddAlert={addAlert}
        onRemoveAlert={removeAlert}
        defaultDivision={job.divisionCategory}
        defaultLocation={job.location}
        defaultWorkSystem={job.workSystem}
      />
    </main>
  );
}
