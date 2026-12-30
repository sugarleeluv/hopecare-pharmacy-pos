"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BellPlus,
  ChevronDown,
  ChevronRight,
  Clock,
  MapPin,
  Radio,
  Search,
  SearchX,
  Wallet,
  X,
} from "lucide-react";
import {
  BRANCH_OPTIONS,
  DIVISION_OPTIONS,
  JOBS,
  LEVEL_OPTIONS,
  LOCATION_OPTIONS,
  SALARY_RANGE_OPTIONS,
  WORK_SYSTEM_OPTIONS,
  type JobListing,
} from "@/data/jobs";
import { CareerSubNav } from "./CareerSubNav";
import {
  JobAlertModal,
  TalentPoolModal,
  useCareerAlerts,
} from "./CareerModals";
import { HopeCareCrossIcon } from "./HopeCareCrossIcon";

function matchesSalaryRange(job: JobListing, range: string): boolean {
  if (!range) return true;
  if (range === "under-5") return job.salaryMinJt < 5;
  if (range === "5-to-7") return job.salaryMaxJt >= 5 && job.salaryMinJt <= 7;
  if (range === "above-7") return job.salaryMaxJt > 7;
  return true;
}

export function CareersListView() {
  const [searchQuery, setSearchQuery] = useState("");
  const [workSystem, setWorkSystem] = useState("");
  const [location, setLocation] = useState("");
  const [division, setDivision] = useState("");
  const [level, setLevel] = useState("");
  const [salaryRange, setSalaryRange] = useState("");
  const [branch, setBranch] = useState("");

  const [talentPoolOpen, setTalentPoolOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const { alerts, addAlert, removeAlert } = useCareerAlerts();

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      (workSystem && workSystem !== "Semua") ||
      (location && location !== "Semua") ||
      division ||
      level ||
      salaryRange ||
      branch
  );

  const resetFilters = () => {
    setSearchQuery("");
    setWorkSystem("");
    setLocation("");
    setDivision("");
    setLevel("");
    setSalaryRange("");
    setBranch("");
  };

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return JOBS.filter((job) => {
      if (q) {
        const haystack = [
          job.title,
          job.unit,
          job.division,
          job.divisionCategory,
          job.location,
          job.branch,
          job.tag,
          job.employmentType,
          job.workSystem,
          job.roleDescription,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (workSystem && workSystem !== "Semua" && job.workSystem !== workSystem) {
        return false;
      }

      if (location && location !== "Semua" && job.location !== location) {
        return false;
      }

      if (division && job.divisionCategory !== division) {
        return false;
      }

      if (level && job.level !== level) {
        return false;
      }

      if (salaryRange && !matchesSalaryRange(job, salaryRange)) {
        return false;
      }

      if (branch && job.branch !== branch) {
        return false;
      }

      return true;
    });
  }, [searchQuery, workSystem, location, division, level, salaryRange, branch]);

  const compactSelectClass =
    "appearance-none bg-white dark:bg-[#11192B] border border-slate-200 dark:border-white/15 hover:border-slate-300 dark:hover:border-white/25 rounded-lg pl-3 pr-8 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 focus:border-[#0B57D0] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/15 cursor-pointer transition-colors";

  return (
    <main className="flex-1 bg-white dark:bg-[#0A0F1C] text-slate-900 dark:text-slate-100 pb-20">
      <h1 className="sr-only">Karier HopeCare Apotek</h1>

      {/* Shared Sub-Navigation Tab Bar */}
      <CareerSubNav
        activeMode="list"
        onOpenTalentPool={() => setTalentPoolOpen(true)}
        onOpenAlerts={() => setAlertsOpen(true)}
        alertCount={alerts.length}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-6">
        {/* Search & Filter Bar — Row 1 (3 Columns Horizontal) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Input */}
          <div className="relative md:col-span-5">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Posisi, divisi, atau kata kunci"
              aria-label="Cari posisi, divisi, atau kata kunci"
              className="w-full h-11 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] pl-10 pr-9 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#0B57D0] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/15 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Work System Dropdown */}
          <div className="relative md:col-span-3">
            <Radio
              className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <select
              aria-label="Filter sistem kerja"
              value={workSystem}
              onChange={(e) => setWorkSystem(e.target.value)}
              className="appearance-none w-full h-11 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] pl-10 pr-9 text-sm font-medium text-slate-800 dark:text-slate-100 focus:border-[#0B57D0] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/15 cursor-pointer transition-colors"
            >
              {WORK_SYSTEM_OPTIONS.map((opt) => (
                <option key={opt.value || "default"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          {/* Location Dropdown */}
          <div className="relative md:col-span-4">
            <MapPin
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <select
              aria-label="Filter cabang atau lokasi"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="appearance-none w-full h-11 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11192B] pl-10 pr-9 text-sm font-medium text-slate-600 dark:text-slate-200 focus:border-[#0B57D0] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/15 cursor-pointer transition-colors"
            >
              {LOCATION_OPTIONS.map((opt) => (
                <option key={opt.value || "default"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Search & Filter Bar — Row 2 (4 Compact Filters + Job Alert CTA) */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mt-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Divisi */}
            <div className="relative">
              <select
                aria-label="Filter divisi"
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                className={compactSelectClass}
              >
                <option value="">Divisi</option>
                {DIVISION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* Level */}
            <div className="relative">
              <select
                aria-label="Filter level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className={compactSelectClass}
              >
                <option value="">Level</option>
                {LEVEL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* Rentang Gaji */}
            <div className="relative">
              <select
                aria-label="Filter rentang gaji"
                value={salaryRange}
                onChange={(e) => setSalaryRange(e.target.value)}
                className={compactSelectClass}
              >
                <option value="">Rentang Gaji</option>
                {SALARY_RANGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* Cabang */}
            <div className="relative">
              <select
                aria-label="Filter cabang"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className={compactSelectClass}
              >
                <option value="">Cabang</option>
                {BRANCH_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2.5 py-2 text-xs sm:text-sm font-medium text-[#0B57D0] dark:text-blue-400 hover:underline transition-colors cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setAlertsOpen(true)}
            className="bg-[#0B57D0] hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer"
          >
            <BellPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Buat notifikasi lowongan</span>
          </button>
        </div>

        {/* Result Count Label */}
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-6 mb-3">
          Menampilkan {filteredJobs.length} lowongan
        </p>

        {/* Job List Card */}
        <div className="bg-white dark:bg-[#11192B] border border-slate-200 dark:border-white/10 rounded-xl divide-y divide-slate-200 dark:divide-white/10 overflow-hidden">
          {filteredJobs.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-400 mx-auto flex items-center justify-center">
                <SearchX className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Lowongan tidak ditemukan
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Coba ubah kata kunci pencarian atau reset filter untuk melihat
                  seluruh posisi yang sedang dibuka di HopeCare Apotek.
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-white/20 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  Reset Filter
                </button>
              </div>
            </div>
          ) : (
            filteredJobs.map((job) => {
              const isSolid = job.iconVariant === "solid";
              return (
                <Link
                  key={job.slug}
                  href={`/karier/${job.slug}`}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 sm:px-6 py-5 hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    {/* Left Rounded Icon Box */}
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isSolid
                          ? "bg-[#0B57D0] text-white"
                          : "bg-blue-50 dark:bg-blue-500/15 text-[#0B57D0] dark:text-blue-400 border border-blue-100/80 dark:border-blue-400/20"
                      }`}
                    >
                      <HopeCareCrossIcon className="w-7 h-7" />
                    </div>

                    {/* Center Info */}
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-[#0B57D0] dark:group-hover:text-blue-400 transition-colors leading-snug">
                        {job.title}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {job.unit}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 text-xs sm:text-[13px] text-slate-600 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin
                            className="w-3.5 h-3.5 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{job.location}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Wallet
                            className="w-3.5 h-3.5 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{job.salaryLabel}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock
                            className="w-3.5 h-3.5 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{job.postedRelative}</span>
                        </span>
                      </div>

                      <div className="pt-1.5">
                        <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.04] px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                          {job.tag}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Link */}
                  <div className="sm:shrink-0 pl-16 sm:pl-0">
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-[#0B57D0] dark:text-blue-400 group-hover:underline whitespace-nowrap">
                      <span>Lihat lowongan</span>
                      <ChevronRight
                        className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>

      {/* Modals */}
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
        defaultDivision={division || "Semua Divisi"}
        defaultLocation={
          location && location !== "Semua" ? location : "Semua Lokasi"
        }
        defaultWorkSystem={
          workSystem && workSystem !== "Semua"
            ? workSystem
            : "On-site & Hybrid"
        }
      />
    </main>
  );
}
