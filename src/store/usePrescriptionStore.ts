import { fetchAuth } from '../lib/fetchAuth';
import { create } from 'zustand';

export interface PrescriptionMedicine {
    medicineId: string;
    name: string;
    dosage: string;
    days: string;
}

export interface DispensedItem {
    line: number;
    name: string;
    medicineId: string | null;
    quantity: number;
    calculatedQuantity: number | null;
    stockDeducted: boolean;
}

export interface DispenseRecord {
    at: string;
    by: string | null;
    byName: string;
    items: DispensedItem[];
}

export interface DispensePreviewItem {
    line: number;
    name: string;
    dosage: string;
    days: string;
    medicineId: string | null;
    inventoryName: string | null;
    stock: number | null;
    calculatedQuantity: number | null;
}

export interface Prescription {
    id: string;
    patientId: string;
    patientName: string;
    doctorId: string;
    doctorName: string;
    date: string;
    problem: string;
    medicines: PrescriptionMedicine[];
    tests: { id: string; name: string }[];
    advice: string;
    status: 'pending' | 'dispensed';
    dispensed?: DispenseRecord | null;
}

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

interface PrescriptionState {
    prescriptions: Prescription[];
    loading: boolean;
    fetchPrescriptions: () => Promise<void>;
    addPrescription: (prescription: Omit<Prescription, 'id' | 'date' | 'status'>) => Promise<Prescription | null>;
    getPrescriptionsByPatient: (patientId: string, alternateId?: string | null) => Prescription[];
    /** Dispenses and deducts stock. `items` overrides quantities per line. */
    dispensePrescription: (id: string, items: { line: number; quantity: number }[]) =>
        Promise<{ ok: true; warning?: string } | { ok: false; error: string }>;
}

export const usePrescriptionStore = create<PrescriptionState>()((set, get) => ({
    prescriptions: [],
    loading: false,
    
    fetchPrescriptions: async () => {
        set({ loading: true });
        try {
            const res = await fetchAuth(`${API_URL}/prescriptions`);
            if (res.ok) {
                const data = await res.json();
                set({ prescriptions: data });
            }
        } catch (error) {
            console.error("Error fetching prescriptions:", error);
        } finally {
            set({ loading: false });
        }
    },
    
    addPrescription: async (prescriptionData) => {
        const payload = {
            ...prescriptionData,
            status: 'pending'
        };
        try {
            const res = await fetchAuth(`${API_URL}/prescriptions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                const newPrescription = await res.json();
                set((state) => ({
                    prescriptions: [...state.prescriptions, newPrescription],
                }));
                return newPrescription;
            }
            return null;
        } catch (error) {
            console.error("Error adding prescription:", error);
            return null;
        }
    },
    
    getPrescriptionsByPatient: (patientId, alternateId) => {
        const pId = patientId ? patientId.toLowerCase().trim() : '';
        const alt = alternateId ? alternateId.toLowerCase().trim() : '';
        return get().prescriptions.filter((p) => {
            const cur = p.patientId ? p.patientId.toLowerCase().trim() : '';
            return (pId && cur === pId) || (alt && cur === alt);
        });
    },
    
    dispensePrescription: async (id, items) => {
        try {
            const res = await fetchAuth(`${API_URL}/prescriptions/${id}/dispense`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items })
            });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) {
                return { ok: false, error: body.error || `Could not dispense (error ${res.status}).` };
            }
            set((state) => ({
                prescriptions: state.prescriptions.map((p) => (p.id === id ? body.prescription : p)),
            }));
            return { ok: true, ...(body.warning ? { warning: body.warning } : {}) };
        } catch (error) {
            console.error("Error dispensing prescription:", error);
            return { ok: false, error: 'Could not reach the server. Please try again.' };
        }
    },
}));
