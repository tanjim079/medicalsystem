export interface MouDiscountItem {
  category: string;
  /** What the category covers, as written in the MoU. */
  covers: string[];
  discountPercentage: number;
  exceptions?: string;
}

export interface MouPartner {
  id: string;
  name: string;
  branch: string;
  address: string;
  /** Short label used in the comparison table header. */
  shortName: string;
  /** Who may advise the test for the discount to apply. */
  advisedBy: string;
  discounts: MouDiscountItem[];
  notes?: string[];
}

export const MOU_SIGNED = {
  date: "24 June 2024",
  time: "5:00 PM",
  venue: "RUET Health Complex",
};

export const mouPartnersData: MouPartner[] = [
  {
    id: "popular-diagnostic-rajshahi",
    name: "Popular Diagnostic Centre Ltd.",
    shortName: "Popular Diagnostic",
    branch: "Rajshahi branch",
    address: "Lakshmipur More, Greater Road, Rajshahi",
    advisedBy: "a RUET doctor or any registered doctor outside RUET",
    discounts: [
      {
        category: "Pathology",
        covers: ["All pathological tests"],
        discountPercentage: 40,
      },
      {
        category: "Imaging & radiology",
        covers: ["CT scan", "MRI", "X-ray", "OPG", "USG", "BMD", "EEG", "ECG"],
        discountPercentage: 25,
      },
      {
        category: "Special procedures",
        covers: ["Endoscopy", "Colonoscopy", "Echo colour Doppler", "2D echo", "ETT", "Histopathology"],
        discountPercentage: 20,
        exceptions: "Colonoscopy done by Dr. Ariful Hasan is not discounted.",
      },
    ],
  },
  {
    id: "islami-bank-hospital-rajshahi",
    name: "Islami Bank Hospital",
    shortName: "Islami Bank Hospital",
    branch: "Rajshahi branch",
    address: "Medical Mor, Kazihata, Rajshahi",
    advisedBy: "a RUET doctor or any registered medical practitioner",
    discounts: [
      {
        category: "Pathology",
        covers: ["All kinds of pathological tests"],
        discountPercentage: 35,
      },
      {
        category: "Imaging & radiology",
        covers: ["All kinds of imaging and radiological tests"],
        discountPercentage: 30,
      },
    ],
  },
];

export const mouGuidelines = {
  eligibility: [
    "RUET students",
    "RUET teachers, officers and staff",
    "Family members of RUET employees, as covered by the university's medical rules",
  ],
  requiredDocuments: [
    "RUET student ID or employee ID card",
    "Prescription or test advice from a RUET doctor or a BMDC-registered doctor",
    "Medical booklet, for students",
  ],
  stepsToClaim: [
    "Get the test advised by a RUET Health Complex doctor or any registered doctor.",
    "Go to the Rajshahi branch of Popular Diagnostic or Islami Bank Hospital with your prescription.",
    "Show your RUET ID at the billing desk before the bill is made. The discount is applied to the bill.",
    "Collect your report from the centre as usual.",
  ],
};
