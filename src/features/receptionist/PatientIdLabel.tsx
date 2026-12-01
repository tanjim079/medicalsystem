
import { useState, useEffect } from "react";
import { fetchPatientDemographics } from '../../lib/patientLookup';

export default function PatientIdLabel({ patientId }: { patientId: string }) {
  const [uniId, setUniId] = useState(patientId.substring(0, 8).toUpperCase());

  useEffect(() => {
    // If it already looks like a short ID, just use it
    if (!patientId.includes("-")) {
      setUniId(patientId);
      return;
    }
    const fetchPatient = async () => {
      try {
        const res = await fetchPatientDemographics(patientId);
        if (res.ok) {
          const data = await res.json();
          const id = data.roll_number || data.employee_id || data.email || "N/A";
          if (id !== "N/A") setUniId(id);
        }
      } catch (e) {}
    };
    fetchPatient();
  }, [patientId]);

  return <>{uniId}</>;
}
