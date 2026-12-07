export const MASTER_WARDS = ["Kalyan East", "Kalyan West", "Dombivli", "Thane"];

export const MASTER_DEPARTMENTS = [
  { name: "Roads & Traffic", categories: ["Road damage (potholes, broken roads)"] },
  { name: "Water Supply (Hydraulic)", categories: ["Water leak"] },
  { name: "Drainage & Stormwater", categories: ["Drain or flooding (waterlogging)"] },
  { name: "Solid Waste & Sanitation", categories: ["Garbage"] },
  { name: "General Maintenance", categories: ["Other problems"] },
  { name: "External agency", categories: ["Reports outside our wards"] },
];

export const MASTER_PRIORITIES = [
  { level: "P1", name: "Critical", range: "80 to 100" },
  { level: "P2", name: "High", range: "60 to 79" },
  { level: "P3", name: "Moderate", range: "35 to 59" },
  { level: "P4", name: "Routine", range: "0 to 34" },
];
