import { DayOfWeek } from "@/types/routine";

export type DepartmentCode = "CSE" | "EEE" | "SWE";

export interface DepartmentTimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  shortLabel: string;
  rangeLabel: string;
}

export interface DepartmentMeta {
  id: "cse" | "eee" | "swe";
  code: DepartmentCode;
  name: string;
  shortName: string;
  cohortLabel: "Batch" | "Level-Term";
  routineUrl: string;
  statusUrl: string;
  teachersUrl: string;
  academicDays: DayOfWeek[];
  dayStartTime: string;
  dayEndTime: string;
  slots: DepartmentTimeSlot[];
}

export const CSE_TIME_SLOTS: DepartmentTimeSlot[] = [
  { id: "08:30-10:00", startTime: "08:30", endTime: "10:00", shortLabel: "8:30 AM", rangeLabel: "8:30 – 10:00 AM" },
  { id: "10:00-11:30", startTime: "10:00", endTime: "11:30", shortLabel: "10:00 AM", rangeLabel: "10:00 – 11:30 AM" },
  { id: "11:30-13:00", startTime: "11:30", endTime: "13:00", shortLabel: "11:30 AM", rangeLabel: "11:30 AM – 1:00 PM" },
  { id: "13:00-14:30", startTime: "13:00", endTime: "14:30", shortLabel: "1:00 PM", rangeLabel: "1:00 – 2:30 PM" },
  { id: "14:30-16:00", startTime: "14:30", endTime: "16:00", shortLabel: "2:30 PM", rangeLabel: "2:30 – 4:00 PM" },
  { id: "16:00-17:30", startTime: "16:00", endTime: "17:30", shortLabel: "4:00 PM", rangeLabel: "4:00 – 5:30 PM" },
];

export const EEE_TIME_SLOTS: DepartmentTimeSlot[] = [
  { id: "08:30-09:30", startTime: "08:30", endTime: "09:30", shortLabel: "8:30 AM", rangeLabel: "8:30 – 9:30 AM" },
  { id: "09:30-10:30", startTime: "09:30", endTime: "10:30", shortLabel: "9:30 AM", rangeLabel: "9:30 – 10:30 AM" },
  { id: "10:30-11:30", startTime: "10:30", endTime: "11:30", shortLabel: "10:30 AM", rangeLabel: "10:30 – 11:30 AM" },
  { id: "11:30-12:30", startTime: "11:30", endTime: "12:30", shortLabel: "11:30 AM", rangeLabel: "11:30 AM – 12:30 PM" },
  { id: "13:00-14:00", startTime: "13:00", endTime: "14:00", shortLabel: "1:00 PM", rangeLabel: "1:00 – 2:00 PM" },
  { id: "14:00-15:00", startTime: "14:00", endTime: "15:00", shortLabel: "2:00 PM", rangeLabel: "2:00 – 3:00 PM" },
  { id: "15:00-16:00", startTime: "15:00", endTime: "16:00", shortLabel: "3:00 PM", rangeLabel: "3:00 – 4:00 PM" },
  { id: "16:00-17:00", startTime: "16:00", endTime: "17:00", shortLabel: "4:00 PM", rangeLabel: "4:00 – 5:00 PM" },
];

export const SUPPORTED_DEPARTMENTS: DepartmentMeta[] = [
  {
    id: "cse",
    code: "CSE",
    name: "Computer Science & Engineering",
    shortName: "Computer Science",
    cohortLabel: "Batch",
    routineUrl: "/data/departments/cse/routine-latest.json",
    statusUrl: "/data/departments/cse/status.json",
    teachersUrl: "/data/departments/cse/teachers.json",
    academicDays: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"],
    dayStartTime: "08:30",
    dayEndTime: "17:30",
    slots: CSE_TIME_SLOTS,
  },
  {
    id: "eee",
    code: "EEE",
    name: "Electrical & Electronic Engineering",
    shortName: "Electrical & Electronic",
    cohortLabel: "Level-Term",
    routineUrl: "/data/departments/eee/routine-latest.json",
    statusUrl: "/data/departments/eee/status.json",
    teachersUrl: "/data/departments/eee/teachers.json",
    academicDays: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday"],
    dayStartTime: "08:30",
    dayEndTime: "17:00",
    slots: EEE_TIME_SLOTS,
  },
  {
    id: "swe",
    code: "SWE",
    name: "Software Engineering",
    shortName: "Software Engineering",
    cohortLabel: "Batch",
    routineUrl: "/data/departments/swe/routine-latest.json",
    statusUrl: "/data/departments/swe/status.json",
    teachersUrl: "/data/departments/swe/teachers.json",
    academicDays: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"],
    dayStartTime: "08:30",
    dayEndTime: "17:30",
    slots: CSE_TIME_SLOTS,
  },
];

export const COMING_SOON_DEPARTMENTS = [
  { code: "BBA", label: "Business Administration" },
];

export function normalizeDepartmentCode(dept?: string): DepartmentCode {
  const upper = (dept || "CSE").trim().toUpperCase();
  if (upper === "EEE") return "EEE";
  if (upper === "SWE") return "SWE";
  return "CSE";
}

export function getDepartmentMeta(dept?: string): DepartmentMeta {
  const code = normalizeDepartmentCode(dept);
  return SUPPORTED_DEPARTMENTS.find((d) => d.code === code) || SUPPORTED_DEPARTMENTS[0];
}
