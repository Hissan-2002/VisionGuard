import { supabase, isSupabaseConfigured } from "./supabase";

export interface KnownStudent {
  id: string;
  name: string;
  descriptor: number[];
}

export interface AttendanceRecord {
  Name: string;
  Time: string;
}

export interface AttendanceStats {
  total_logs: number;
  unique_students: number;
  last_entry: string;
}

export function checkConfigured(): boolean {
  return isSupabaseConfigured;
}

export async function fetchStudents(): Promise<KnownStudent[]> {
  const { data, error } = await supabase
    .from("students")
    .select("id, name, descriptor")
    .order("name");

  if (error) throw error;

  return (data ?? []).map((row) => {
    const raw = row.descriptor;
    const descriptor = Array.isArray(raw)
      ? raw.map((v) => Number(v))
      : [];
    return {
      id: row.id,
      name: row.name.toUpperCase(),
      descriptor,
    };
  });
}

export async function registerStudent(name: string, descriptor: number[]): Promise<void> {
  const { error } = await supabase.from("students").insert({
    name: name.trim().toUpperCase(),
    descriptor,
  });
  if (error) throw error;
}

export async function deleteStudent(name: string): Promise<void> {
  const { error } = await supabase.from("students").delete().eq("name", name.trim().toUpperCase());
  if (error) throw error;
}

export async function fetchAttendance(): Promise<AttendanceRecord[]> {
  const { data, error } = await supabase
    .from("attendance")
    .select("name, time")
    .order("time", { ascending: true });

  if (error) throw error;

  return (data ?? []).map((row) => ({
    Name: row.name.toUpperCase(),
    Time: row.time,
  }));
}

export async function markAttendance(name: string): Promise<boolean> {
  const normalized = name.toUpperCase();
  const today = new Date().toISOString().slice(0, 10);

  const { data: existing } = await supabase
    .from("attendance")
    .select("id")
    .eq("name", normalized)
    .gte("time", `${today}T00:00:00`)
    .limit(1);

  if (existing && existing.length > 0) return false;

  const { error } = await supabase.from("attendance").insert({ name: normalized });
  if (error) throw error;
  return true;
}

export function computeStats(records: AttendanceRecord[]): AttendanceStats {
  if (records.length === 0) {
    return { total_logs: 0, unique_students: 0, last_entry: "None" };
  }
  const unique = new Set(records.map((r) => r.Name));
  return {
    total_logs: records.length,
    unique_students: unique.size,
    last_entry: records[records.length - 1].Name,
  };
}

export async function testConnection(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase.from("students").select("id").limit(1);
  return !error;
}
