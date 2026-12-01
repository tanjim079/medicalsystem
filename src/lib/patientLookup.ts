import { fetchAuth } from './fetchAuth';
import { useAuthStore } from '../store/useAuthStore';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Roles that work with other people's records. They get demographics (name, ID, age, phone) from the
// staff search endpoint; full clinical history stays restricted to the patient, their doctors and admins.
const STAFF_ROLES = ['admin', 'doctor', 'receptionist', 'pathologist', 'pharmacist', 'staff'];

/**
 * Looks up a patient's identity details by internal ID, roll number, registration number,
 * employee ID or email. Staff use an exact match only, so a partial name can never select the
 * wrong person (important for billing and dispensing). Returns the raw Response.
 */
export function fetchPatientDemographics(patientId: string): Promise<Response> {
  const id = encodeURIComponent(patientId.trim());
  const role = useAuthStore.getState().user?.role;
  if (role && STAFF_ROLES.includes(role)) {
    return fetchAuth(`${API_URL}/patients/search?query=${id}&exact=true`);
  }
  // Patients (students, teachers, officers) read their own record.
  return fetchAuth(`${API_URL}/patients/${id}`);
}
