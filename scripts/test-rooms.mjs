import { readFileSync } from "fs";
import {
  ROOM_TIME_SLOTS,
  buildRoomDirectory,
  getBuildingFilters,
  getRoomAvailabilityForSlot,
  getRoomDayTimeline,
  getCurrentDhakaSlotContext,
  getSlotTimingState,
  resolveRoomBuilding,
} from "../src/lib/routine/rooms.ts";

const routine = JSON.parse(readFileSync("./public/data/routine-latest.json", "utf-8"));

console.log("=== VERIFYING ROOM AVAILABILITY & TIMELINE ENGINE ===");

// 1. Building parser checks
console.log("✓ Testing building resolution:");
const b1 = resolveRoomBuilding("KT-515");
if (b1.buildingCode !== "KT" || b1.buildingLabel !== "Knowledge Tower") {
  throw new Error(`Unexpected KT-515 building: ${JSON.stringify(b1)}`);
}
const b2 = resolveRoomBuilding("EMBED LAB-KT-301");
if (b2.buildingCode !== "KT" || b2.buildingLabel !== "Knowledge Tower") {
  throw new Error(`Unexpected EMBED LAB-KT-301 building: ${JSON.stringify(b2)}`);
}
const b3 = resolveRoomBuilding("IOT LAB- KT-502");
if (b3.buildingCode !== "KT" || b3.buildingLabel !== "Knowledge Tower") {
  throw new Error(`Unexpected IOT LAB- KT-502 building: ${JSON.stringify(b3)}`);
}
const b4 = resolveRoomBuilding("G1-020");
if (b4.buildingCode !== "G1" || b4.buildingLabel !== "Green Garden 1") {
  throw new Error(`Unexpected G1-020 building: ${JSON.stringify(b4)}`);
}
const b5 = resolveRoomBuilding("ANX1-201");
if (b5.buildingCode !== "ANX1" || b5.buildingLabel !== "Annex 1") {
  throw new Error(`Unexpected ANX1-201 building: ${JSON.stringify(b5)}`);
}

// 2. Room directory audit against real routine-latest.json
console.log("✓ Testing room directory construction:");
const rooms = buildRoomDirectory(routine);
if (rooms.length !== 76) {
  throw new Error(`Expected 76 rooms in routine-latest.json, got ${rooms.length}`);
}

const kt502 = rooms.find((r) => r.room === "IOT LAB- KT-502");
if (!kt502 || kt502.category !== "lab" || kt502.buildingCode !== "KT") {
  throw new Error(`Expected IOT LAB- KT-502 to be KT lab, got ${JSON.stringify(kt502)}`);
}

const kt515 = rooms.find((r) => r.room === "KT-515");
if (!kt515 || kt515.category !== "classroom" || kt515.buildingCode !== "KT") {
  throw new Error(`Expected KT-515 to be KT classroom`);
}

const buildings = getBuildingFilters(rooms);
if (buildings[0].code !== "KT" || buildings[0].count !== 37) {
  throw new Error(`Expected KT to lead with 37 rooms (35 KT-* + 2 KT labs), got ${JSON.stringify(buildings[0])}`);
}

// 3. Verify 3-hour labs mark BOTH overlapping 90-minute slots as occupied
console.log("✓ Testing 3-hour lab multi-slot overlap detection:");
const threeHourLabClass = routine.classes.find(
  (c) => c.startTime === "08:30" && c.endTime === "11:30"
);
if (!threeHourLabClass) {
  throw new Error("Expected at least one 08:30-11:30 lab in routine-latest.json");
}
const labRoom = rooms.find((r) => r.room === threeHourLabClass.room);
if (!labRoom) {
  throw new Error(`Room ${threeHourLabClass.room} missing from directory`);
}
const slot1Status = getRoomAvailabilityForSlot(labRoom, threeHourLabClass.day, ROOM_TIME_SLOTS[0]); // 08:30-10:00
const slot2Status = getRoomAvailabilityForSlot(labRoom, threeHourLabClass.day, ROOM_TIME_SLOTS[1]); // 10:00-11:30
if (slot1Status.isFree || slot2Status.isFree) {
  throw new Error(`Expected 3-hour lab in ${labRoom.room} on ${threeHourLabClass.day} to occupy both 08:30-10:00 and 10:00-11:30`);
}
if (slot1Status.currentClass?.id !== threeHourLabClass.id || slot2Status.currentClass?.id !== threeHourLabClass.id) {
  throw new Error("Expected both overlapping slots to reference the same 3-hour lab class");
}

// 4. Verify timeline coverage (08:30 – 17:30 = 540 minutes total per room/day, no gaps or overlaps)
console.log("✓ Testing full-day room timeline integrity across all 76 rooms × 6 days:");
const academicDays = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"];
for (const room of rooms) {
  for (const day of academicDays) {
    const timeline = getRoomDayTimeline(room, day);
    if (timeline.length === 0) {
      throw new Error(`Empty timeline for ${room.room} on ${day}`);
    }
    const totalMinutes = timeline.reduce((sum, entry) => sum + entry.durationMinutes, 0);
    if (totalMinutes !== 540) {
      throw new Error(`Expected 540 total minutes for ${room.room} on ${day}, got ${totalMinutes}`);
    }
    for (let i = 1; i < timeline.length; i++) {
      if (timeline[i - 1].endTime !== timeline[i].startTime) {
        throw new Error(
          `Discontinuity in ${room.room} on ${day}: ${timeline[i - 1].endTime} != ${timeline[i].startTime}`
        );
      }
    }
  }
}

// 5. Verify Dhaka time context & slot timing states
console.log("✓ Testing Dhaka time context & smart defaults:");
// Monday 10:45 AM -> live in 10:00-11:30
const monMorning = new Date(2026, 9, 19, 10, 45, 0); // Oct 19, 2026 is Monday
const ctxLive = getCurrentDhakaSlotContext(monMorning);
if (ctxLive.todayDay !== "Monday" || ctxLive.defaultDay !== "Monday" || ctxLive.activeSlotId !== "10:00-11:30") {
  throw new Error(`Unexpected live context: ${JSON.stringify(ctxLive)}`);
}
if (getSlotTimingState("Monday", ROOM_TIME_SLOTS[0], ctxLive) !== "past") {
  throw new Error("Expected 08:30-10:00 to be past at 10:45 AM");
}
if (getSlotTimingState("Monday", ROOM_TIME_SLOTS[1], ctxLive) !== "live") {
  throw new Error("Expected 10:00-11:30 to be live at 10:45 AM");
}
if (getSlotTimingState("Monday", ROOM_TIME_SLOTS[2], ctxLive) !== "upcoming") {
  throw new Error("Expected 11:30-13:00 to be upcoming at 10:45 AM");
}
if (getSlotTimingState("Tuesday", ROOM_TIME_SLOTS[0], ctxLive) !== "other-day") {
  throw new Error("Expected Tuesday to be other-day on Monday");
}

// Monday 20:15 (after hours) -> defaults to Tuesday 08:30-10:00
const monNight = new Date(2026, 9, 19, 20, 15, 0);
const ctxNight = getCurrentDhakaSlotContext(monNight);
if (ctxNight.defaultDay !== "Tuesday" || ctxNight.defaultSlotId !== "08:30-10:00" || !ctxNight.isAfterHoursToday) {
  throw new Error(`Unexpected night context: ${JSON.stringify(ctxNight)}`);
}

// Friday 14:00 -> defaults to Saturday 08:30-10:00
const friday = new Date(2026, 9, 23, 14, 0, 0); // Oct 23, 2026 is Friday
const ctxFri = getCurrentDhakaSlotContext(friday);
if (ctxFri.todayDay !== "Friday" || ctxFri.defaultDay !== "Saturday" || ctxFri.defaultSlotId !== "08:30-10:00") {
  throw new Error(`Unexpected Friday context: ${JSON.stringify(ctxFri)}`);
}

// 6. Verify EEE multi-department room directory, building labels, and timelines
console.log("✓ Testing EEE multi-department rooms (26 rooms × 5 days):");
const eeeRoutine = JSON.parse(
  readFileSync("./public/data/departments/eee/routine-latest.json", "utf-8")
);
const eeeRooms = buildRoomDirectory(eeeRoutine);
if (eeeRooms.length !== 26) {
  throw new Error(`Expected 26 EEE rooms, got ${eeeRooms.length}`);
}
const eee301 = eeeRooms.find((r) => r.room === "EEE-301");
if (!eee301 || eee301.buildingCode !== "EEE" || eee301.buildingLabel !== "EEE Building") {
  throw new Error(`Unexpected EEE-301 metadata: ${JSON.stringify(eee301)}`);
}
const eeeDays = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday"];
for (const room of eeeRooms) {
  for (const day of eeeDays) {
    const timeline = getRoomDayTimeline(room, day, "08:30", "17:00");
    if (timeline.length === 0) {
      throw new Error(`Empty EEE timeline for ${room.room} on ${day}`);
    }
    // Verify full coverage from 08:30 to 17:00 with no gaps (allowing co-taught stacked sections)
    if (timeline[0].startTime !== "08:30" || timeline[timeline.length - 1].endTime !== "17:00") {
      throw new Error(
        `Incomplete EEE timeline bounds for ${room.room} on ${day}: ${timeline[0].startTime}..${timeline[timeline.length - 1].endTime}`
      );
    }
    let maxEnd = "08:30";
    for (const entry of timeline) {
      if (entry.startTime > maxEnd) {
        throw new Error(`Gap detected in ${room.room} on ${day}: ${maxEnd} -> ${entry.startTime}`);
      }
      if (entry.endTime > maxEnd) maxEnd = entry.endTime;
    }
  }
}

console.log("✅ All room availability & timeline tests passed!");
