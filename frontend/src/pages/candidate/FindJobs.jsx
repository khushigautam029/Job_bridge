import {
    Bookmark,
    BriefcaseBusiness,
    ChevronDown,
    MapPin,
    Search,
    Share2,
    Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate, useSearchParams } from "react-router-dom";
import LocationAutocomplete from "../../components/LocationAutocomplete";
import Pagination, { usePagination } from "../../components/Pagination";
import {
    formatJobCard,
    getJobs,
    normalizeLocationQuery,
} from "../../services/jobService";
import {
    getSavedJobs,
    saveJob,
    unsaveJob,
} from "../../services/savedJobService";


const FindJobs = () => {
    const [searchParams] = useSearchParams();
    const [search, setSearch] = useState(searchParams.get("search") || "");
    const [location, setLocation] = useState(searchParams.get("location") || "");
    const [jobType, setJobType] = useState("All");
    const [hiringType, setHiringType] = useState("All");
    const [experience, setExperience] = useState("All");
    const [sortBy, setSortBy] = useState("salary");
    const [category, setCategory] = useState(
        searchParams.get("category") || ""
    );
    const [company, setCompany] = useState(
        searchParams.get("company") || ""
    );
    const [jobs, setJobs] = useState([]);
    const [savedJobs, setSavedJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const navigate = useNavigate();
    useEffect(() => {
        let active = true;

        getJobs({ limit: 50, page: 1 })
            .then(async (result) => {
                if (active) {
                    const totalPages = result.pagination?.totalPages || 1;
                    const remainingPages = await Promise.all(
                        Array.from({ length: totalPages - 1 }, (_, index) =>
                            getJobs({ limit: 50, page: index + 2 })
                        )
                    );
                    if (!active) return;
                    const allJobs = [
                        ...(result.jobs || []),
                        ...remainingPages.flatMap((page) => page.jobs || []),
                    ];
                    const formattedJobs = allJobs.map(
                        (job) => ({
                            ...formatJobCard(job),
                            companyType:
                                job.company?.companyType ||
                                job.companyType ||
                                "",
                        })
                    );

                    setJobs(formattedJobs);
                }
            })
            .catch((loadError) => {
                if (active) {
                    const errorMessage =
                        loadError.response?.data?.message ||
                        "Unable to load jobs. Please try again.";

                    setError(errorMessage);
                    toast.error(errorMessage);
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        if (
            localStorage.getItem("token") ||
            sessionStorage.getItem("token")
        ) {
            getSavedJobs()
                .then((saved) => {
                    if (active) {
                        setSavedJobs(
                            saved.map((entry) => entry.jobId)
                        );
                    }
                })
                .catch((loadError) => {
                    if (active) {
                        const errorMessage =
                            loadError.response?.data?.message ||
                            "Unable to load saved jobs.";

                        setError(errorMessage);
                        toast.error(errorMessage);
                    }
                });
        }

        return () => {
            active = false;
        };
    }, []);

    const getHiringInfo = (companyType) => {
        const type = String(companyType || "").toUpperCase();

        if (type === "DIRECT") {
            return {
                label: "Direct Hiring",
                className:
                    "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100",
            };
        }

        if (type === "CONSULTANCY") {
            return {
                label: "Consultancy Hiring",
                className:
                    "bg-amber-50 text-amber-700 ring-1 ring-amber-100",
            };
        }

        return null;
    };

    const categories = [
        ...new Set(jobs.map((job) => job.category).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b));


    const matchingJobs = jobs.filter((job) => {
        const matchesCategory =
            !category ||
            String(job.category || "").toLowerCase() ===
            category.toLowerCase();

        const searchTerms = search
            .toLowerCase()
            .trim()
            .split(/\s+/)
            .filter(Boolean);

        const matchesSearch =
            !searchTerms.length ||
            searchTerms.some((term) => {
                const searchableText = [
                    job.title,
                    job.company,
                    job.companyName,
                    job.category,
                    job.description,
                    ...(job.skills || []),
                ]
                    .join(" ")
                    .toLowerCase();

                return searchableText.includes(term);
            });

        const matchesHiringType =
            hiringType === "All" ||
            String(job.companyType || "").toUpperCase() === hiringType;

        const matchesLocation =
            !location ||
            String(job.location || "")
                .toLowerCase()
                .includes(normalizeLocationQuery(location));

        const matchesType =
            jobType === "All" ||
            String(job.type || "").toUpperCase().replace(/[\s_-]/g, "") ===
            jobType.toUpperCase().replace(/[\s_-]/g, "");
            
        const matchesExperience =
            experience === "All" ||
            (() => {
                const [selectedMin, selectedMax] = experience
                    .split("-")
                    .map(Number);
                const jobMin = Number(job.experienceMin ?? 0);
                const jobMax =
                    job.experienceMax == null
                        ? Number.POSITIVE_INFINITY
                        : Number(job.experienceMax);

                return jobMin <= selectedMax && jobMax >= selectedMin;
            })();

        // Match the company selected on the Home page
        const jobCompany =
            typeof job.company === "string"
                ? job.company
                : job.company?.name || job.companyName || "";

        const matchesCompany =
            !company ||
            jobCompany.toLowerCase().trim() ===
            company.toLowerCase().trim();

        return (
            matchesCategory &&
            matchesSearch &&
            matchesLocation &&
            matchesType &&
            matchesExperience &&
            matchesCompany &&
            matchesHiringType
        );
    });

    const filteredJobs =
        sortBy === "salary"
            ? matchingJobs
            : [...matchingJobs].sort((a, b) => {
                const salaryA = Number(
                    sortBy === "salaryLow"
                        ? a.minSalary || a.maxSalary || 0
                        : a.maxSalary || a.minSalary || 0
                );

                const salaryB = Number(
                    sortBy === "salaryLow"
                        ? b.minSalary || b.maxSalary || 0
                        : b.maxSalary || b.minSalary || 0
                );

                return sortBy === "salaryLow"
                    ? salaryA - salaryB
                    : salaryB - salaryA;
            });

    const { pageItems: pageJobs, currentPage, setCurrentPage, pageCount } =
        usePagination(filteredJobs, JSON.stringify([search, location, jobType, experience, category, sortBy, company]));

    const shareJob = async (job) => {
        const jobUrl = `${window.location.origin}/candidate/jobs/${job.id}`;
        const shareData = {
            title: job.title,
            text: `Check out this ${job.title} opportunity at ${job.company} on JobBridge.`,
            url: jobUrl,
        };

        try {
            if (navigator.share) {
                await navigator.share(shareData);
                return;
            }

            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(jobUrl);
                toast.success("Job link copied. Share it with your friends!");
                return;
            }

            toast.error("Sharing is not supported by this browser.");
        } catch (shareError) {
            // Closing the native share sheet is not an error.
            if (shareError.name === "AbortError") return;

            try {
                if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(jobUrl);
                    toast.success("Job link copied. Share it with your friends!");
                } else {
                    toast.error("Unable to share this job. Please copy the job link manually.");
                }
            } catch {
                toast.error("Unable to share this job. Please try again.");
            }
        }
    };

    const toggleSavedJob = async (jobId) => {
        if (
            !(
                localStorage.getItem("token") ||
                sessionStorage.getItem("token")
            )
        ) {
            toast.error("Please login to save jobs.")
            navigate("/login");
            return;
        }

        try {
            setError("");

            if (savedJobs.includes(jobId)) {
                await unsaveJob(jobId);

                setSavedJobs((current) =>
                    current.filter((id) => id !== jobId)
                );
                toast.success("Job remove from the saved jobs.")
            } else {
                await saveJob(jobId);

                setSavedJobs((current) => [
                    ...current,
                    jobId,
                ]);
                toast.success("Job saved successfully.");
            }
        } catch (saveError) {
            const errorMessage =
                saveError.response?.data?.message ||
                "Unable to update saved jobs.";

            setError(errorMessage);
            toast.error(errorMessage);
        }
    };

    return (
        <div>
            {error && (
                <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* Page Heading */}
            <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                    {category
                        ? `${category} Jobs`
                        : "Opportunities"}
                </p>

                <h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
                    {category
                        ? category
                        : "Find Jobs"}
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                    {category
                        ? `Explore ${category.toLowerCase()} jobs that match your skills and career goals.`
                        : "Discover jobs that match your skills and career goals."}
                </p>
            </div>

            {/* Search Area */}
            <div className="mt-7 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="grid min-w-[1180px] grid-cols-7 gap-3">
                    {/* Search */}
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
                        <Search
                            size={19}
                            className="shrink-0 text-slate-400"
                        />

                        <input
                            type="text"
                            value={search}
                            onChange={(e) =>
                                setSearch(e.target.value)
                            }
                            placeholder="Job title, company or skill"
                            className="w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
                        />
                    </div>

                    {/* Location */}
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
                        <MapPin
                            size={19}
                            className="shrink-0 text-slate-400"
                        />

                        <LocationAutocomplete
                            value={location}
                            onChange={(e) =>
                                setLocation(e.target.value)
                            }
                            usePortal
                            placeholder="Location"
                            className="min-w-0 flex-1"
                            inputClassName="w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
                        />
                    </div>

                    {/* Job Type */}
                    <div className="relative">
                        <select
                            value={jobType}
                            onChange={(e) =>
                                setJobType(e.target.value)
                            }
                            className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 pr-10 text-sm text-slate-600 outline-none focus:border-indigo-400"
                        >
                            <option value="All">
                                All Job Types
                            </option>
                            <option value="Full Time">
                                Full Time
                            </option>
                            <option value="Part Time">
                                Part Time
                            </option>
                            <option value="Contract">
                                Contract
                            </option>
                            <option value="Internship">
                                Internship
                            </option>
                            <option value="Freelance">
                                Freelance
                            </option>
                        </select>

                        <ChevronDown
                            size={17}
                            className="pointer-events-none absolute right-3 top-3.5 text-slate-400"
                        />
                    </div>

                    {/* Experience */}
                    <div className="relative">
                        <select
                            value={experience}
                            onChange={(e) =>
                                setExperience(e.target.value)
                            }
                            className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 pr-10 text-sm text-slate-600 outline-none focus:border-indigo-400"
                        >
                            <option value="All">
                                All Experience
                            </option>
                            <option value="1-3">
                                1-3 Years
                            </option>
                            <option value="2-4">
                                2-4 Years
                            </option>
                            <option value="3-5">
                                3-5 Years
                            </option>
                        </select>

                        <ChevronDown
                            size={17}
                            className="pointer-events-none absolute right-3 top-3.5 text-slate-400"
                        />
                    </div>


                    {/* Hiring Type: Direct or Consultancy */}
                    <div className="relative">
                        <select
                            value={hiringType}
                            onChange={(e) => setHiringType(e.target.value)}
                            className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 pr-10 text-sm text-slate-600 outline-none focus:border-indigo-400"
                        >
                            <option value="All">All Hiring Types</option>
                            <option value="DIRECT">Direct Hiring</option>
                            <option value="CONSULTANCY">Consultancy Hiring</option>
                        </select>

                        <ChevronDown
                            size={17}
                            className="pointer-events-none absolute right-3 top-3.5 text-slate-400"
                        />
                    </div>


                    {/* Category */}
                    <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 outline-none focus:border-indigo-400"
                    >
                        <option value="">All Categories</option>
                        {categories.map((item) => (
                            <option key={item} value={item}>
                                {item}
                            </option>
                        ))}
                    </select>

                    {/* Salary order */}
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 outline-none focus:border-indigo-400"
                    >
                        <option value="salary">Salary</option>
                        <option value="salaryHigh">Salary: High to Low</option>
                        <option value="salaryLow">Salary: Low to High</option>
                    </select>
                </div>
            </div>

            {/* Results Header */}
            <div className="mt-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                    <h3 className="font-semibold text-slate-900">
                        {category
                            ? `${category} Jobs`
                            : "Available Jobs"}
                    </h3>

                    <p className="mt-1 text-xs text-slate-400">
                        Showing {filteredJobs.length} opportunities
                    </p>
                </div>


            </div>

            {/* Job List */}
            <div className="mt-5 grid gap-4">
                {loading ? (
                    <p className="py-10 text-center text-sm text-slate-500">
                        Loading jobs...
                    </p>
                ) : filteredJobs.length > 0 ? (
                    pageJobs.map((job) => {
                        const hiringInfo = getHiringInfo(
                            job.companyType
                        );

                        return (
                            <div
                                key={job.id}
                                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-200 hover:shadow-md sm:p-6"
                            >
                                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                                    {/* Job Info */}
                                    <div className="flex gap-4">
                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                                            <BriefcaseBusiness
                                                size={22}
                                            />
                                        </div>

                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h4 className="text-lg font-semibold text-slate-900">
                                                    {job.title}
                                                </h4>

                                                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-600">
                                                    {job.category}
                                                </span>

                                                {/* Hiring Type Badge */}
                                                {hiringInfo && (
                                                    <span
                                                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${hiringInfo.className}`}
                                                    >
                                                        {hiringInfo.label}
                                                    </span>
                                                )}
                                            </div>

                                            <p className="mt-1 text-sm font-medium text-slate-600">
                                                {job.company}
                                            </p>

                                            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500">
                                                <span className="flex items-center gap-1.5">
                                                    <MapPin size={14} />
                                                    {job.location}
                                                </span>

                                                <span>
                                                    💼 {job.type}
                                                </span>

                                                <span>
                                                    💰 {job.salary}
                                                </span>

                                                <span className="flex items-center gap-1.5">
                                                    <Users size={14} />
                                                    {job.remainingOpenings}{" "}
                                                    {job.remainingOpenings === 1
                                                        ? "opening"
                                                        : "openings"}
                                                    {" "}remaining
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Save and Share Actions */}
                                    <div className="flex shrink-0 items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => toggleSavedJob(job.id)}
                                            aria-label={
                                                savedJobs.includes(job.id)
                                                    ? "Remove saved job"
                                                    : "Save job"
                                            }
                                            title={
                                                savedJobs.includes(job.id)
                                                    ? "Remove saved job"
                                                    : "Save job"
                                            }
                                            className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                                                savedJobs.includes(job.id)
                                                    ? "border-indigo-200 bg-indigo-50 text-indigo-600"
                                                    : "border-slate-200 text-slate-400 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                                            }`}
                                        >
                                            <Bookmark size={18} />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => shareJob(job)}
                                            aria-label={`Share ${job.title} job`}
                                            title="Share job"
                                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-400 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                                        >
                                            <Share2 size={18} />
                                        </button>
                                    </div>
                                </div>

                                {/* Bottom */}
                                <div className="mt-5 flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="flex flex-wrap gap-2">
                                        {(job.skills || []).map(
                                            (skill) => (
                                                <span
                                                    key={skill}
                                                    className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-600"
                                                >
                                                    {skill}
                                                </span>
                                            )
                                        )}
                                    </div>

                                    <div className="flex items-center justify-between gap-5 sm:justify-end">
                                        <span className="text-xs text-slate-400">
                                            {job.posted}
                                        </span>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                navigate(
                                                    `/candidate/jobs/${job.id}`
                                                )
                                            }
                                            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                                        >
                                            View Job
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                            <Search size={22} />
                        </div>

                        <h3 className="mt-4 font-semibold text-slate-800">
                            No jobs found
                        </h3>

                        <p className="mt-1 text-sm text-slate-500">
                            {category
                                ? `There are currently no jobs available in ${category}.`
                                : "Try changing your search or filters."}
                        </p>

                        {category && (
                            <button
                                type="button"
                                onClick={() =>
                                    navigate("/candidate/jobs")
                                }
                                className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                            >
                                View All Jobs
                            </button>
                        )}
                    </div>
                )}
            </div>
            <Pagination
                totalItems={filteredJobs.length}
                currentPage={currentPage}
                pageCount={pageCount}
                onPageChange={setCurrentPage}
            />
        </div>
    );
};

export default FindJobs;
