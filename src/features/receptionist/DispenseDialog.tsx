import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle, Loader2, PackageX } from "lucide-react";
import { fetchAuth } from "../../lib/fetchAuth";
import { Modal, Btn } from "../admin/components/ui";
import { usePrescriptionStore, type DispensePreviewItem, type Prescription } from "../../store/usePrescriptionStore";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

interface Props {
  prescription: Prescription;
  onClose: () => void;
  onDispensed: (warning?: string) => void;
}

type Row = DispensePreviewItem & { quantity: string };

/**
 * Confirms a dispense: shows each medicine's quantity worked out from dosage × days (editable,
 * e.g. to give a full strip or what is in stock) and the current stock, then deducts it.
 */
export default function DispenseDialog(props: Props) {
  return <DispenseDialogBody key={props.prescription.id} {...props} />;
}

function DispenseDialogBody({ prescription, onClose, onDispensed }: Props) {
  const dispense = usePrescriptionStore((s) => s.dispensePrescription);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAuth(`${API_URL}/prescriptions/${prescription.id}/dispense-preview`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) throw new Error(body.error || `Could not load stock (error ${res.status}).`);
        setRows((body.items as DispensePreviewItem[]).map((i) => ({
          ...i,
          quantity: i.calculatedQuantity === null ? "" : String(i.calculatedQuantity),
        })));
      })
      .catch((err: Error) => active && setLoadError(err.message));
    return () => { active = false; };
  }, [prescription.id]);

  const parsed = (rows || []).map((r) => {
    const valid = /^\d+$/.test(r.quantity.trim());
    return { ...r, qty: valid ? Number(r.quantity) : null };
  });

  // Total requested per inventory item (two lines can use the same medicine).
  const requested = new Map<string, number>();
  parsed.forEach((r) => {
    if (r.medicineId && r.qty) requested.set(r.medicineId, (requested.get(r.medicineId) || 0) + r.qty);
  });
  const isShort = (r: (typeof parsed)[number]) =>
    !!r.medicineId && r.stock !== null && (requested.get(r.medicineId) || 0) > r.stock;

  const missing = parsed.filter((r) => r.qty === null);
  const short = parsed.filter(isShort);
  const canSubmit = rows !== null && missing.length === 0 && short.length === 0 && !saving;

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setSubmitError(null);
    const result = await dispense(prescription.id, parsed.map((r) => ({ line: r.line, quantity: r.qty as number })));
    setSaving(false);
    if (result.ok) onDispensed(result.warning);
    else setSubmitError(result.error);
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Dispense medicines"
      description={`${prescription.patientName} · prescribed by ${prescription.doctorName}`}
      footer={
        <>
          <Btn variant="secondary" onClick={onClose} disabled={saving}>Cancel</Btn>
          <Btn variant="success" onClick={submit} disabled={!canSubmit} loading={saving} icon={<CheckCircle size={16} />}>
            Dispense & update stock
          </Btn>
        </>
      }
    >
      {loadError ? (
        <p className="text-sm text-rose-700 bg-rose-50 rounded-lg p-3">{loadError}</p>
      ) : rows === null ? (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-8 justify-center">
          <Loader2 size={16} className="animate-spin" /> Calculating quantities…
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-slate-500">No medicines on this prescription. Dispensing will just mark it as done.</p>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Quantities are worked out from the dosage and number of days. Change any amount before confirming;
            the medicine stock is reduced by exactly what you dispense.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                  <th className="py-2 pr-3">Medicine</th>
                  <th className="py-2 pr-3">Dosage × days</th>
                  <th className="py-2 pr-3 w-28">Quantity</th>
                  <th className="py-2 text-right">In stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parsed.map((r, i) => {
                  const shortRow = isShort(r);
                  const after = r.stock !== null && r.medicineId ? r.stock - (requested.get(r.medicineId) || 0) : null;
                  return (
                    <tr key={r.line} className="align-top">
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-900">{r.name}</p>
                        {!r.medicineId && (
                          <p className="mt-1 text-xs text-amber-700 flex items-center gap-1">
                            <PackageX size={12} /> Not in inventory; stock won't change
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-slate-600">
                        {r.dosage} × {r.days}
                        <p className="text-xs text-slate-400 mt-0.5">
                          {r.calculatedQuantity === null ? "Can't calculate; enter amount" : `= ${r.calculatedQuantity} units`}
                        </p>
                      </td>
                      <td className="py-3 pr-3">
                        <input
                          inputMode="numeric"
                          aria-label={`Quantity for ${r.name}`}
                          value={r.quantity}
                          onChange={(e) => setRows((prev) => prev && prev.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))}
                          className={`w-24 rounded-lg border px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                            r.qty === null || shortRow ? "border-rose-400 bg-rose-50" : "border-slate-300"
                          }`}
                          placeholder="Qty"
                        />
                      </td>
                      <td className="py-3 text-right tabular-nums">
                        {r.stock === null ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <>
                            <span className={shortRow ? "text-rose-700 font-semibold" : "text-slate-900"}>{r.stock}</span>
                            {after !== null && !shortRow && <p className="text-xs text-slate-400">→ {after} after</p>}
                            {shortRow && <p className="text-xs text-rose-600">Not enough</p>}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {(missing.length > 0 || short.length > 0) && (
            <p className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              {missing.length > 0
                ? `Enter a whole-number quantity for: ${missing.map((m) => m.name).join(", ")}.`
                : `Not enough stock for: ${short.map((m) => m.inventoryName || m.name).join(", ")}. Lower the quantity to what you can give.`}
            </p>
          )}
          {submitError && <p className="text-sm text-rose-700 bg-rose-50 rounded-lg p-3">{submitError}</p>}
        </div>
      )}
    </Modal>
  );
}
