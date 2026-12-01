import { fetchPatientDemographics } from '../../lib/patientLookup';
import { useState, useRef, useEffect } from "react";
import { useLocation } from "react-router-dom";
import MainLayout from "../../layouts/MainLayout";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { Search, Printer, Download, Trash2, Plus, Loader2 } from "lucide-react";
import type { MedicalTest } from "../../data/tests";
import { useTestStore } from "../../store/useTestStore";
import { useBillingStore } from "../../store/useBillingStore";
import type { Bill } from "../../store/useBillingStore";
import { useLaboratoryStore } from "../../store/useLaboratoryStore";
import { useAuthStore } from "../../store/useAuthStore";
import { downloadElementAsPdf } from "../../lib/pdfDownloader";

interface BillingPatient {
  id: string;
  universityId: string;
  name: string;
  age?: number | string;
  phone?: string;
}

export default function TestBilling() {
  const location = useLocation();
  const prefillData = location.state as { patientId: string, tests: { id: string, name: string }[] } | null;

  const tests = useTestStore((s) => s.tests);
  const fetchTests = useTestStore((s) => s.fetchTests);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  const [patientId, setPatientId] = useState(prefillData?.patientId || "");
  const [patientType, setPatientType] = useState<"Student" | "Employee">("Student");
  
  // User-modified test selection (null when unchanged from initial prefill)
  const [userSelectedTests, setUserSelectedTests] = useState<MedicalTest[] | null>(null);

  const selectedTests: MedicalTest[] = userSelectedTests !== null 
    ? userSelectedTests 
    : (prefillData?.tests && tests.length > 0)
      ? (prefillData.tests.map(t => tests.find(mt => mt.id === t.id)).filter(Boolean) as MedicalTest[])
      : [];

  const updateSelectedTests = (updater: (prev: MedicalTest[]) => MedicalTest[]) => {
    setUserSelectedTests(updater(selectedTests));
  };

  const [discount, setDiscount] = useState<number>(0);
  const [tax, setTax] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "Card" | "Mobile Banking">("Cash");
  const [status, setStatus] = useState<"Paid" | "Due">("Paid");

  const [generatedBill, setGeneratedBill] = useState<Bill | null>(null);
  const [patient, setPatient] = useState<BillingPatient | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const addBill = useBillingStore((s) => s.addBill);
  const addLaboratoryRequest = useLaboratoryStore((s) => s.addRequest);
  const user = useAuthStore((s) => s.user);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchPatient = async () => {
      if (!patientId || patientId.trim().length < 2) {
        setPatient(null);
        setLookupError(null);
        return;
      }
      try {
        const res = await fetchPatientDemographics(patientId);
        if (res.ok) {
          setLookupError(null);
          const data = await res.json();
          setPatient({
            id: data.id,
            name: data.name,
            phone: data.phone,
            age: data.age,
            universityId: data.roll_number || data.employee_id || patientId,
          });
        } else {
          setPatient(null);
          const body = await res.json().catch(() => ({}));
          setLookupError(
            res.status === 404
              ? "Patient not found. Check the roll number, employee ID or email."
              : body.error || `Could not look up the patient (error ${res.status}).`
          );
        }
      } catch (error) {
        console.error("Failed to fetch patient:", error);
        setPatient(null);
        setLookupError("Could not reach the server. Please try again.");
      }
    };
    const timer = setTimeout(fetchPatient, 500);
    return () => clearTimeout(timer);
  }, [patientId]);

  const getTestPrice = (test: MedicalTest) => patientType === "Student" ? test.studentPrice : test.employeePrice;

  const subTotal = selectedTests.reduce((sum, test) => sum + getTestPrice(test), 0);
  const taxAmount = (subTotal * tax) / 100;
  const totalAmount = subTotal + taxAmount - discount;

  const handleAddTest = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const testId = e.target.value;
    if (!testId) return;

    const test = tests.find((t) => t.id === testId);
    if (test && !selectedTests.find((t) => t.id === testId)) {
      updateSelectedTests((prev) => [...prev, test]);
    }
    e.target.value = ""; // Reset select
  };

  const handleRemoveTest = (id: string) => {
    updateSelectedTests((prev) => prev.filter((t) => t.id !== id));
  };

  const handleGenerateBill = async () => {
    if (!patient) {
      alert("Please select a valid patient first.");
      return;
    }
    if (selectedTests.length === 0) {
      alert("Please add at least one test.");
      return;
    }

    const billItems = selectedTests.map(t => ({
      id: t.id,
      name: t.name,
      price: getTestPrice(t)
    }));

    const bill = await addBill({
      patientId: patient.universityId,
      patientName: patient.name,
      tests: billItems,
      subTotal,
      discount,
      tax,
      totalAmount,
      paymentMethod,
      status,
    });

    if (!bill) {
      alert("Failed to generate bill.");
      return;
    }

    // Automatically send billed tests to the laboratory for the pathologist
    for (const test of selectedTests) {
      await addLaboratoryRequest({
        patientId: patient.universityId,
        patientName: patient.name,
        testId: test.id,
        testName: test.name,
        category: test.category,
        requestedBy: user?.id || "Receptionist",
        requestedByName: user?.name || "Receptionist",
        priority: "Routine",
      });
    }

    setGeneratedBill(bill);
    alert(`Bill generated successfully! Invoice ID: ${bill.id}`);
  };

  const resetForm = () => {
    setGeneratedBill(null);
    setUserSelectedTests([]);
    setPatientId("");
    setDiscount(0);
    setTax(0);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = async () => {
    if (!printRef.current || !generatedBill || isDownloading) return;
    try {
      setIsDownloading(true);
      await downloadElementAsPdf({
        element: printRef.current,
        filename: `${generatedBill.id}.pdf`,
        targetWidth: 800,
      });
    } catch (err) {
      console.error("Invoice PDF generation failed:", err);
      alert("Failed to generate PDF. Please try again or use the Print button.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <MainLayout>
      <div className="flex justify-between items-center mb-6 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Test Billing & Invoice</h1>
          <p className="text-gray-600">Create bills for medical tests</p>
        </div>
        {generatedBill && (
          <Button variant="outline" onClick={resetForm}>
            <Plus size={18} className="inline mr-2" /> New Bill
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:block">
        {/* LEFT PANEL: Form */}
        <div className="lg:col-span-5 space-y-6 print:hidden">
          <Card className={generatedBill ? "opacity-50 pointer-events-none" : ""}>
            <h2 className="text-lg font-bold mb-4 border-b pb-2">Patient Details</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Patient ID</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                  <Input
                    placeholder="Enter Patient ID (e.g. 2204001)"
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Patient Type (Pricing)</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="radio" 
                      name="patientType" 
                      value="Student" 
                      checked={patientType === "Student"} 
                      onChange={(e) => setPatientType(e.target.value as "Student" | "Employee")}
                    />
                    <span>Student</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="radio" 
                      name="patientType" 
                      value="Employee" 
                      checked={patientType === "Employee"} 
                      onChange={(e) => setPatientType(e.target.value as "Student" | "Employee")}
                    />
                    <span>Employee</span>
                  </label>
                </div>
              </div>

              {patient ? (
                <div className="bg-green-50 text-green-800 p-3 rounded-lg text-sm">
                  <strong>Name:</strong> {patient.name} <br />
                  <strong>Age:</strong> {patient.age || "N/A"} <br />
                  <strong>Contact:</strong> {patient.phone || "N/A"}
                </div>
              ) : (
                patientId && lookupError && <p className="text-red-500 text-sm">{lookupError}</p>
              )}
            </div>
          </Card>

          <Card className={generatedBill ? "opacity-50 pointer-events-none" : ""}>
            <h2 className="text-lg font-bold mb-4 border-b pb-2">Select Tests</h2>
            <div className="space-y-4">
              <select
                aria-label="Select Medical Test"
                className="w-full border rounded-lg px-3 py-2"
                onChange={handleAddTest}
                defaultValue=""
              >
                <option value="" disabled>Select a medical test to add...</option>
                {tests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} - ৳{getTestPrice(t)}
                  </option>
                ))}
              </select>

              {/* Selected Tests List */}
              <div className="space-y-2 max-h-[200px] overflow-y-auto">
                {selectedTests.map((t) => (
                  <div key={t.id} className="flex justify-between items-center p-2 bg-gray-50 rounded border">
                    <span className="text-sm font-medium">{t.name}</span>
                    <div className="flex items-center gap-3 text-sm">
                      <span className="font-semibold">৳{getTestPrice(t)}</span>
                      <button aria-label="Remove Test" onClick={() => handleRemoveTest(t.id)} className="text-red-500 hover:text-red-700">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
                {selectedTests.length === 0 && (
                  <p className="text-sm text-gray-400 italic text-center py-2">No tests added yet.</p>
                )}
              </div>
            </div>
          </Card>

          <Card className={generatedBill ? "opacity-50 pointer-events-none" : ""}>
            <h2 className="text-lg font-bold mb-4 border-b pb-2">Payment Details</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Discount (৳)</label>
                  <Input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tax/VAT (%)</label>
                  <Input
                    type="number"
                    min="0"
                    value={tax}
                    onChange={(e) => setTax(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
                  <select
                    aria-label="Payment Method"
                    className="w-full border rounded-lg px-3 py-2"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as "Cash" | "Card" | "Mobile Banking")}
                  >
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="Mobile Banking">Mobile Banking</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select
                    aria-label="Payment Status"
                    className="w-full border rounded-lg px-3 py-2"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "Paid" | "Due")}
                  >
                    <option value="Paid">Paid</option>
                    <option value="Due">Due</option>
                  </select>
                </div>
              </div>

              {/* Totals */}
              <div className="bg-blue-50 p-4 rounded-lg mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Subtotal:</span>
                  <span className="font-semibold">৳{subTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Tax ({tax}%):</span>
                  <span className="font-semibold">+৳{taxAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>Discount:</span>
                  <span className="font-semibold">-৳{discount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t border-blue-200 pt-2 text-lg font-bold text-blue-800">
                  <span>Total Amount:</span>
                  <span>৳{totalAmount.toFixed(2)}</span>
                </div>
              </div>

              {!generatedBill && (
                <Button className="w-full bg-green-600 hover:bg-green-700" onClick={handleGenerateBill}>
                  Generate Bill & Invoice
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* RIGHT PANEL: Invoice Preview */}
        <div className="lg:col-span-7">
          <Card className="h-full print:shadow-none print:border-none print:p-0">
            <div className="flex justify-between items-center mb-4 border-b pb-2 print:hidden">
              <h2 className="text-lg font-bold">Invoice Preview</h2>
              {generatedBill && (
                <div className="flex gap-2">
                  <Button variant="outline" type="button" onClick={handlePrint} className="flex items-center gap-2 text-sm px-3 py-1">
                    <Printer size={16} /> Print
                  </Button>
                  <Button type="button" onClick={handleDownload} disabled={isDownloading} className="flex items-center gap-2 text-sm px-3 py-1">
                    {isDownloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} PDF
                  </Button>
                </div>
              )}
            </div>

            {generatedBill ? (
              <div ref={printRef} className="print-area bg-white p-6 sm:p-8 rounded-sm shadow-md text-sm print:shadow-none print:p-0 relative mx-auto max-w-[800px] overflow-x-auto md:overflow-hidden">
                {/* Watermark */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04] z-0 print:opacity-[0.04]">
                  <img src={`${import.meta.env.BASE_URL}ruet-logo.png`} alt="Watermark" className="w-2/3 max-w-[500px] object-contain" />
                </div>

                {/* Content Wrapper */}
                <div className="relative z-10 flex flex-col h-full min-h-[800px] min-w-[300px]">
                  {/* Invoice Header */}
                  <div className="flex justify-between items-start border-b-2 border-blue-800 pb-4 mb-6">
                    <img src={`${import.meta.env.BASE_URL}ruet-logo.png`} alt="RUET Logo" className="w-16 h-16 sm:w-20 sm:h-20 object-contain" />
                    <div className="text-center flex-1 mx-2 sm:mx-4">
                      <h2 className="text-xl sm:text-2xl font-bold text-blue-900 uppercase tracking-wide">RUET Health Complex</h2>
                      <p className="text-xs sm:text-sm text-gray-700 font-medium">Rajshahi University of Engineering & Technology</p>
                      <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5">Kazla, Rajshahi-6204, Bangladesh</p>
                    </div>
                    <div className="text-right w-28 sm:w-32">
                      <h1 className="text-xl sm:text-2xl font-bold text-gray-300 uppercase">INVOICE</h1>
                      <p className="font-bold text-gray-800 mt-1">{generatedBill.id.substring(0, 8).toUpperCase()}</p>
                      <p className="text-xs text-gray-500">{new Date(generatedBill.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                    </div>
                  </div>

                  {/* Patient Info */}
                  <div className="grid grid-cols-2 gap-x-4 sm:gap-x-8 gap-y-2 text-sm border-b border-gray-200 pb-4 mb-6">
                    <div className="flex bg-gray-50/50 p-2 rounded">
                      <span className="text-gray-500 font-medium w-24">Billed To:</span>
                      <span className="font-semibold text-gray-800">{generatedBill.patientName}</span>
                    </div>
                    <div className="flex bg-gray-50/50 p-2 rounded">
                      <span className="text-gray-500 font-medium w-24">ID No.:</span>
                      <span className="font-semibold text-gray-800">{generatedBill.patientId}</span>
                    </div>
                  </div>

                  {/* Tests Table */}
                  <div className="mb-6 flex-grow">
                    <div className="flex items-center mb-2 border-b border-gray-200 pb-1">
                        <img src={`${import.meta.env.BASE_URL}ruet-logo.png`} className="w-5 h-5 mr-2 opacity-80" alt="Logo" />
                        <h3 className="font-semibold text-blue-900">Billed Items</h3>
                    </div>
                    <table className="w-full text-left mb-8 border-collapse mt-4">
                      <thead>
                        <tr className="border-b-2 border-gray-200">
                          <th className="py-2 text-sm font-bold text-gray-600 uppercase">Description</th>
                          <th className="py-2 text-sm font-bold text-gray-600 uppercase text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {generatedBill.tests.map((t, i) => (
                          <tr key={i} className="border-b border-gray-100">
                            <td className="py-3 text-sm text-gray-800">{t.name}</td>
                            <td className="py-3 text-sm text-gray-800 text-right font-medium">৳{t.price.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Summary */}
                    <div className="flex justify-end mb-8">
                      <div className="w-64 space-y-2 text-sm bg-gray-50 p-4 rounded-lg border border-gray-200">
                        <div className="flex justify-between text-gray-600">
                          <span>Subtotal:</span>
                          <span>৳{generatedBill.subTotal.toFixed(2)}</span>
                        </div>
                        {generatedBill.tax > 0 && (
                          <div className="flex justify-between text-gray-600">
                            <span>Tax ({generatedBill.tax}%):</span>
                            <span>৳{((generatedBill.subTotal * generatedBill.tax) / 100).toFixed(2)}</span>
                          </div>
                        )}
                        {generatedBill.discount > 0 && (
                          <div className="flex justify-between text-red-500">
                            <span>Discount:</span>
                            <span>-৳{generatedBill.discount.toFixed(2)}</span>
                          </div>
                        )}
                        <div className="flex justify-between border-t-2 border-gray-800 pt-2 text-lg font-bold text-gray-900 mt-2">
                          <span>Total:</span>
                          <span>৳{generatedBill.totalAmount.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                    
                    {/* Payment Info */}
                    <div className="flex justify-end mt-4">
                        <div className="text-right">
                          <p className="text-sm text-gray-600 mb-1">Payment Method: <span className="font-semibold text-gray-800">{generatedBill.paymentMethod}</span></p>
                          <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase mb-2
                            ${generatedBill.status === 'Paid' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                            {generatedBill.status}
                          </span>
                        </div>
                    </div>
                  </div>

                  <div className="mt-auto pt-16 flex-grow flex flex-col justify-end">
                    {/* Footer */}
                    <div className="pt-4 border-t border-gray-300 text-center">
                      <p className="text-xs text-gray-600">
                        <span className="font-bold text-blue-900">RUET Health Complex</span> | Rajshahi University of Engineering & Technology
                      </p>
                      <p className="text-[10px] text-gray-400 mt-1">This invoice is electronically generated by RUET Health Complex.</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-[500px] text-gray-400">
                <Printer size={48} className="mb-4 opacity-20" />
                <p>Generate a bill to preview the invoice</p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
