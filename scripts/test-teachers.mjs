import { readFileSync } from "fs";
import { buildTeacherDirectory, splitInstructorTokens } from "../src/lib/routine/teachers.ts";

const cseRoutine = JSON.parse(readFileSync("./public/data/departments/cse/routine-latest.json", "utf-8"));
const cseTeachersJson = JSON.parse(readFileSync("./public/data/departments/cse/teachers.json", "utf-8"));
const eeeRoutine = JSON.parse(readFileSync("./public/data/departments/eee/routine-latest.json", "utf-8"));
const eeeTeachersJson = JSON.parse(readFileSync("./public/data/departments/eee/teachers.json", "utf-8"));

console.log("=== VERIFYING TEACHER DIRECTORY & SCHEDULE ENGINE ===");

// 1. Multi-instructor splitting
console.log("✓ Testing multi-instructor token splitting:");
const split = splitInstructorTokens("KMA, NSH / TBA & -");
if (split.length !== 2 || split[0] !== "KMA" || split[1] !== "NSH") {
  throw new Error(`Unexpected split result: ${JSON.stringify(split)}`);
}

// 2. CSE teacher directory + profile enrichment
console.log("✓ Testing CSE teacher directory:");
const cseDir = buildTeacherDirectory(cseRoutine, cseTeachersJson.teachers);
if (cseDir.length < 180) {
  throw new Error(`Expected >= 180 CSE teachers, got ${cseDir.length}`);
}
const mait = cseDir.find((t) => t.initials.toUpperCase() === "MAIT");
if (!mait || !mait.hasFullName || !mait.displayName.includes("Ashraful")) {
  throw new Error(`Expected MAIT to match Md. Ashraful Islam Talukder, got ${JSON.stringify(mait)}`);
}
if (!mait.photoUrl || !mait.designation || !mait.email) {
  throw new Error(`Expected MAIT to have photo, designation, and official email`);
}

// 3. EEE teacher directory (100% matched + co-taught deduplication on Room 103)
console.log("✓ Testing EEE teacher directory (50/50 matched + co-taught deduplication):");
const eeeDir = buildTeacherDirectory(eeeRoutine, eeeTeachersJson.teachers);
if (eeeDir.length !== 50) {
  throw new Error(`Expected 50 EEE teachers, got ${eeeDir.length}`);
}
const unmatchedEee = eeeDir.filter((t) => !t.hasFullName);
if (unmatchedEee.length !== 0) {
  throw new Error(`Expected 0 unmatched EEE teachers, got ${unmatchedEee.length}`);
}
// Check MSA's Saturday 08:30-10:30 combined class in EEE-103 deduplicates into 1 session with 2 sections
const msa = eeeDir.find((t) => t.initials.toUpperCase() === "MSA");
if (!msa) throw new Error("Expected MSA in EEE directory");
const satMorning = msa.classesByDay.Saturday.filter(
  (s) => s.startTime === "08:30" && s.room === "EEE-103"
);
if (satMorning.length !== 1 || satMorning[0].sections.length < 2) {
  throw new Error(`Expected MSA's combined EEE-103 class to deduplicate into 1 session with >=2 sections, got ${JSON.stringify(satMorning)}`);
}

// 4. Live Dhaka status check
console.log("✓ Testing live Dhaka status detection:");
const firstSession = mait.weeklyClasses[0];
const dayIndexMap = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };
// Oct 18, 2026 is Sunday
const targetDate = new Date(2026, 9, 18 + dayIndexMap[firstSession.day], Number(firstSession.startTime.split(":")[0]), Number(firstSession.startTime.split(":")[1]) + 10);
const liveDir = buildTeacherDirectory(cseRoutine, cseTeachersJson.teachers, targetDate);
const liveMait = liveDir.find((t) => t.initials.toUpperCase() === "MAIT");
if (!liveMait || liveMait.liveStatus.kind !== "in-class") {
  throw new Error(`Expected MAIT to be 'in-class' during ${firstSession.day} ${firstSession.startTime}, got ${JSON.stringify(liveMait?.liveStatus)}`);
}

console.log("✅ All teacher directory & live status tests passed!");
