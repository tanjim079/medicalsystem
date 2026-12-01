import { Link } from "react-router-dom";
import { HeartHandshake, MapPin, Building2, FileText, Users } from "lucide-react";
import { mouPartnersData, mouGuidelines, MOU_SIGNED, type MouPartner } from "../../data/mouPartners";

// Every test category that appears in at least one agreement, in MoU order.
const categories = [...new Set(mouPartnersData.flatMap((p) => p.discounts.map((d) => d.category)))];

const discountFor = (partner: MouPartner, category: string) =>
  partner.discounts.find((d) => d.category === category)?.discountPercentage;

export default function PublicMouPage() {
  return (
    <div className="max-w-5xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="mb-10 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-teal-100 text-teal-600 rounded-2xl mb-4">
          <HeartHandshake size={32} />
        </div>
        <h1 className="text-3xl font-bold text-gray-900 mb-4">MoU Partners</h1>
        <p className="text-gray-600 max-w-2xl mx-auto">
          RUET has agreements with two diagnostic centres in Rajshahi. Students, teachers,
          officers and staff get a discount on tests there when a doctor has advised the test.
        </p>
        <p className="text-sm text-gray-500 mt-3">
          Signed on {MOU_SIGNED.date} at the {MOU_SIGNED.venue}.
        </p>
      </div>

      {/* Comparison */}
      <section className="mb-12">
        <h2 className="text-xl font-bold text-gray-800 mb-3">Discounts at a glance</h2>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="py-3 px-4 sm:px-6 font-semibold text-gray-600 text-sm">Test type</th>
                  {mouPartnersData.map((p) => (
                    <th key={p.id} className="py-3 px-4 sm:px-6 font-semibold text-gray-600 text-sm text-right">
                      <a href={`#${p.id}`} className="hover:text-teal-700">{p.shortName}</a>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {categories.map((category) => (
                  <tr key={category} className="hover:bg-gray-50/50 transition-colors">
                    <td className="py-3 px-4 sm:px-6 font-medium text-gray-900 text-sm">{category}</td>
                    {mouPartnersData.map((p) => {
                      const pct = discountFor(p, category);
                      return (
                        <td key={p.id} className="py-3 px-4 sm:px-6 text-right text-sm">
                          {pct ? (
                            <span className="font-semibold text-teal-700">{pct}% off</span>
                          ) : (
                            <span className="text-gray-400">Not covered</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Partners */}
      {mouPartnersData.map((partner) => (
        <PartnerSection key={partner.id} partner={partner} />
      ))}

      {/* How to claim */}
      <section className="mb-10">
        <h2 className="text-xl font-bold text-gray-800 mb-3">How to get the discount</h2>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <ol className="space-y-4">
            {mouGuidelines.stepsToClaim.map((step, i) => (
              <li key={i} className="flex gap-4">
                <span className="w-7 h-7 rounded-full bg-teal-50 text-teal-700 text-sm font-semibold flex items-center justify-center flex-shrink-0">
                  {i + 1}
                </span>
                <p className="text-gray-700 text-sm leading-relaxed pt-1">{step}</p>
              </li>
            ))}
          </ol>

          <div className="grid md:grid-cols-2 gap-4 mt-6">
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
                <FileText size={16} className="text-gray-400" /> What to bring
              </div>
              <ul className="list-disc pl-5 space-y-1 text-sm text-gray-600">
                {mouGuidelines.requiredDocuments.map((doc) => <li key={doc}>{doc}</li>)}
              </ul>
            </div>
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
                <Users size={16} className="text-gray-400" /> Who can use it
              </div>
              <ul className="list-disc pl-5 space-y-1 text-sm text-gray-600">
                {mouGuidelines.eligibility.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Footer note */}
      <div className="bg-blue-50/50 p-4 border border-blue-100 rounded-xl text-sm text-blue-800 text-center">
        <strong>Note:</strong> Rates are set by each centre under the MoU. Please confirm at the centre's
        billing desk. For tests done on campus, see the{" "}
        <Link to="/tests" className="font-semibold underline underline-offset-2 hover:text-blue-900">
          campus test price list
        </Link>
        .
      </div>
    </div>
  );
}

function PartnerSection({ partner }: { partner: MouPartner }) {
  return (
    <section id={partner.id} className="mb-10 scroll-mt-24">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-3">
        <div className="w-8 h-8 rounded-full bg-teal-50 flex items-center justify-center">
          <Building2 size={14} className="text-teal-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-800">{partner.name}</h2>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-teal-100 text-teal-800">
          {partner.branch}
        </span>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-gray-100 text-sm text-gray-600 space-y-1">
          <p className="flex items-center gap-2">
            <MapPin size={15} className="text-gray-400 flex-shrink-0" /> {partner.address}
          </p>
          <p>Tests must be advised by {partner.advisedBy}.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="py-3 px-4 sm:px-6 font-semibold text-gray-600 text-sm">Test type</th>
                <th className="py-3 px-4 sm:px-6 font-semibold text-gray-600 text-sm">Includes</th>
                <th className="py-3 px-4 sm:px-6 font-semibold text-gray-600 text-sm text-right">Discount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {partner.discounts.map((d) => (
                <tr key={d.category} className="hover:bg-gray-50/50 transition-colors align-top">
                  <td className="py-3 px-4 sm:px-6 font-medium text-gray-900 text-sm">{d.category}</td>
                  <td className="py-3 px-4 sm:px-6 text-sm text-gray-600">
                    {d.covers.join(", ")}
                    {d.exceptions && <p className="text-amber-700 text-xs mt-1">{d.exceptions}</p>}
                  </td>
                  <td className="py-3 px-4 sm:px-6 text-right font-semibold text-teal-700 text-sm whitespace-nowrap">
                    {d.discountPercentage}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
