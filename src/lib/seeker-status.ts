// What a job seeker sees about their own application (Product Spec §8.1).
// Only progress states are shown: 지원 완료 / 채용 확정 (면접 제안 arrives with interview offers, bundle 07).
// Rejected, reviewed and shortlisted are internal to the employer and show nothing to the seeker.
import type { ApplicationStatus } from "./domain";

export type SeekerStatus = "applied" | "hired";

export function seekerStatus(status: ApplicationStatus): SeekerStatus | null {
  if (status === "Submitted") return "applied";
  if (status === "Hired") return "hired";
  return null;
}
