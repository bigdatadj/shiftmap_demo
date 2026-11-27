// Data access for jobs, applications, saved jobs (same queries as the web app's src/lib/jobs-api.ts).
import { supabase } from "./supabase";
import type { ApplicationStatus, EmploymentType, Job, JobCategory, JobStatus, ShiftTime, SpecifiedWorkType } from "./domain";

type Row = {
  id: string;
  employer_id: string | null;
  title: string;
  business: string;
  category: string;
  employment_type: string;
  shift_times: string[] | null;
  pay_min: number | string;
  pay_max: number | string;
  suburb: string;
  state: string;
  postcode: string;
  address: string;
  latitude: number;
  longitude: number;
  schedule: string;
  description: string;
  requirements: string[] | null;
  benefits: string[] | null;
  tags: string[] | null;
  visa_friendly: boolean;
  no_experience: boolean;
  hiring_today: boolean;
  weekend_available: boolean;
  urgent: boolean;
  verified_business: boolean;
  abn_provided: boolean;
  fast_response: boolean;
  visa_extension_possible: boolean;
  specified_work_type: string | null;
  regional_area: boolean;
  accommodation_available: boolean;
  transport_available: boolean;
  days_possible_88: boolean;
  months_possible_6: boolean;
  source_note: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

const daysAgo = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));

export function rowToJob(r: Row, applications = 0): Job {
  return {
    id: r.id,
    employerId: r.employer_id ?? "",
    title: r.title,
    business: r.business,
    category: r.category as JobCategory,
    employmentType: r.employment_type as EmploymentType,
    shiftTimes: (r.shift_times ?? []) as ShiftTime[],
    payMin: Number(r.pay_min),
    payMax: Number(r.pay_max),
    suburb: r.suburb,
    state: r.state,
    postcode: r.postcode,
    address: r.address,
    latitude: r.latitude,
    longitude: r.longitude,
    schedule: r.schedule,
    description: r.description,
    requirements: r.requirements ?? [],
    benefits: r.benefits ?? [],
    tags: r.tags ?? [],
    visaFriendly: r.visa_friendly,
    noExperience: r.no_experience,
    hiringToday: r.hiring_today,
    weekendAvailable: r.weekend_available,
    urgent: r.urgent,
    verifiedBusiness: r.verified_business,
    abnProvided: r.abn_provided,
    fastResponse: r.fast_response,
    visaExtensionPossible: r.visa_extension_possible,
    specifiedWorkType: (r.specified_work_type ?? undefined) as SpecifiedWorkType | undefined,
    regionalArea: r.regional_area,
    accommodationAvailable: r.accommodation_available,
    transportAvailable: r.transport_available,
    daysPossible88: r.days_possible_88,
    monthsPossible6: r.months_possible_6,
    sourceNote: r.source_note ?? undefined,
    status: r.status as JobStatus,
    applications,
    postedDaysAgo: daysAgo(r.created_at),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function fetchActiveJobs(): Promise<Job[]> {
  const { data, error } = await supabase.from("jobs").select("*").eq("status", "Active").order("created_at", { ascending: false });
  if (error) throw error;
  return (data as Row[]).map((r) => rowToJob(r));
}

export async function fetchJobById(id: string): Promise<Job | null> {
  const { data, error } = await supabase.from("jobs").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? rowToJob(data as Row) : null;
}

type RowWithCount = Row & { applications: { count: number }[] };

export async function fetchMyJobs(employerId: string): Promise<Job[]> {
  const { data, error } = await supabase
    .from("jobs")
    .select("*, applications(count)")
    .eq("employer_id", employerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as RowWithCount[]).map((r) => rowToJob(r, r.applications?.[0]?.count ?? 0));
}

export async function fetchAllJobsForAdmin(): Promise<Job[]> {
  const { data, error } = await supabase.from("jobs").select("*, applications(count)").order("created_at", { ascending: false });
  if (error) throw error;
  return (data as RowWithCount[]).map((r) => rowToJob(r, r.applications?.[0]?.count ?? 0));
}

export type NewJobInput = {
  employer_id: string;
  title: string;
  business: string;
  category: string;
  employment_type: string;
  shift_times: string[];
  pay_min: number;
  pay_max: number;
  suburb: string;
  state: string;
  postcode: string;
  address: string;
  latitude: number;
  longitude: number;
  schedule: string;
  description: string;
  requirements: string[];
  benefits: string[];
  visa_friendly: boolean;
  no_experience: boolean;
  hiring_today: boolean;
  weekend_available: boolean;
  visa_extension_possible: boolean;
  specified_work_type: string | null;
  regional_area: boolean;
  accommodation_available: boolean;
  transport_available: boolean;
  days_possible_88: boolean;
  months_possible_6: boolean;
  abn_provided: boolean;
  map_x: number;
  map_y: number;
};

export async function createJob(input: NewJobInput): Promise<string> {
  const { data, error } = await supabase.from("jobs").insert({ ...input, status: "Pending" }).select("id").single();
  if (error) throw error;
  return data.id as string;
}

export async function setJobStatus(id: string, status: JobStatus) {
  const { error } = await supabase.from("jobs").update({ status }).eq("id", id);
  if (error) throw error;
}

export type NewApplication = {
  job_id: string;
  applicant_id: string;
  full_name: string;
  email: string;
  phone: string;
  work_rights: string;
  availability: string;
  message: string;
};

export async function createApplication(input: NewApplication) {
  const { error } = await supabase.from("applications").insert(input);
  if (error) throw error;
}

export type MyApplication = {
  id: string;
  status: ApplicationStatus;
  created_at: string;
  job_id: string;
  jobs: { title: string; business: string; suburb: string; state: string } | null;
};

export async function fetchMyApplications(userId: string): Promise<MyApplication[]> {
  const { data, error } = await supabase
    .from("applications")
    .select("id, status, created_at, job_id, jobs(title, business, suburb, state)")
    .eq("applicant_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as unknown as MyApplication[];
}

export type EmployerApplicant = {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  work_rights: string;
  availability: string;
  message: string;
  status: ApplicationStatus;
  created_at: string;
  job_id: string;
  jobs: { title: string; employer_id: string };
};

export async function fetchEmployerApplicants(employerId: string): Promise<EmployerApplicant[]> {
  // RLS returns only applications for jobs this employer owns.
  const { data, error } = await supabase
    .from("applications")
    .select("id, full_name, email, phone, work_rights, availability, message, status, created_at, job_id, jobs!inner(title, employer_id)")
    .eq("jobs.employer_id", employerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as unknown as EmployerApplicant[];
}

export async function setApplicationStatus(id: string, status: ApplicationStatus) {
  const { error } = await supabase.from("applications").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function hasApplied(userId: string, jobId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from("applications")
    .select("id", { count: "exact", head: true })
    .eq("applicant_id", userId)
    .eq("job_id", jobId);
  if (error) return false;
  return (count ?? 0) > 0;
}

// Saved jobs ------------------------------------------------------------------------------------
export async function fetchSavedJobIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from("saved_jobs").select("job_id").eq("user_id", userId);
  if (error) throw error;
  return (data ?? []).map((r: { job_id: string }) => r.job_id);
}

export async function fetchSavedJobs(userId: string): Promise<Job[]> {
  const { data, error } = await supabase
    .from("saved_jobs")
    .select("created_at, jobs(*)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as unknown as { jobs: Row | null }[])
    .map((r) => r.jobs)
    .filter((j): j is Row => !!j && j.status === "Active")
    .map((r) => rowToJob(r));
}

export async function setSaved(userId: string, jobId: string, saved: boolean) {
  const { error } = saved
    ? await supabase.from("saved_jobs").insert({ user_id: userId, job_id: jobId })
    : await supabase.from("saved_jobs").delete().eq("user_id", userId).eq("job_id", jobId);
  if (error && error.code !== "23505") throw error;
}

export async function logAuthEvent(action: "auth.sign_in" | "auth.sign_out" | "auth.sign_up", method: string) {
  try {
    await supabase.rpc("log_auth_event", { _action: action, _method: method });
  } catch {
    /* best effort */
  }
}

/** Map a Postgres error from the job triggers to a friendly code. */
export function jobErrorCode(err: unknown): "limit" | "status" | null {
  const msg = (err as { message?: string } | null)?.message ?? "";
  if (msg.includes("JOB_LIMIT_REACHED")) return "limit";
  if (msg.includes("STATUS_CHANGE_NOT_ALLOWED")) return "status";
  return null;
}
