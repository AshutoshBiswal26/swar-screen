export const labels = {
  name: "Full name",
  contact: "Phone or email",
  city: "Current city",
  role: "Preferred roles",
  locations: "Preferred locations",
  education: "Education",
  experience: "Work experience",
  skills: "Skills",
  salary: "Expected monthly pay",
  shifts: "Preferred shifts",
  availability: "Available from",
};
export type Field = keyof typeof labels;
export type Profile = Record<Field, string>;
export const fields = Object.keys(labels) as Field[];
export const empty = Object.fromEntries(fields.map((k) => [k, ""])) as Profile;
export const stages = [
  "Applied",
  "Under review",
  "Interview requested",
  "Shortlisted",
  "Not selected",
  "Hired",
];
export type Post = {
  role: string;
  city: string;
  hi: boolean;
  company: string;
  salary: number;
  years: number;
  shift: string;
  description: string;
  published: true;
};
export type External = {
  url: string;
  source: "Greenhouse" | "SmartRecruiters";
  date?: string;
  remote: boolean;
};
export type Vacancy = {
  id: string;
  job: Post;
  active: boolean;
  external?: External;
};
export type Application = Vacancy & {
  ref: string;
  stage: string;
  created: string;
  screened: boolean;
};
export type Applicant = {
  ref: string;
  stage: string;
  created: string;
  profile: Profile;
  screening?: { entries: { question: string; answer: string }[] };
};
export const complete = (p: Profile) =>
  [p.name, p.contact, p.city, p.role, p.experience, p.skills].every((s) =>
    s?.trim(),
  );
export const money = (n: number) => "₹" + n.toLocaleString("en-IN");
