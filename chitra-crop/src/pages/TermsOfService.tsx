import { useEffect } from "react";
import { Link } from "react-router-dom";
import { COMPANY_CONTACT, COMPANY_LOCATION } from "@/lib/constants";

const TermsOfService = () => {
  useEffect(() => {
    document.title = "Terms of Service | Chitra Crop Science";
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", "https://chitracropscience.in/terms-of-service");
  }, []);

  return (
    <section className="container py-12 md:py-20 max-w-4xl">
      <p className="text-sm font-medium uppercase tracking-wider text-primary">Legal</p>
      <h1 className="mt-2 text-3xl md:text-5xl font-serif font-bold text-slate-900">Terms of Service</h1>
      <p className="mt-4 text-sm text-slate-500">Last updated: December 2026</p>

      <div className="mt-8 space-y-6 text-slate-700 leading-relaxed">
        <p>
          By accessing <Link to="/" className="text-emerald-700 underline">chitracropscience.in</Link>, you agree to the following terms governing the use of our agricultural product catalog, agronomy guides, and enquiry services.
        </p>

        <h2 className="text-xl font-serif font-bold text-slate-900 pt-2">1. Agricultural Product Information</h2>
        <p>
          Product descriptions, target crops, and dosage guidance on this website are provided for general informational purposes. Always read and follow the printed product label, safety instructions, and local agricultural regulations before field application.
        </p>

        <h2 className="text-xl font-serif font-bold text-slate-900 pt-2">2. Intellectual Property</h2>
        <p>
          All Chitra Crop Science brand names, product labels, marketing posters, videos, and written agronomy guides on this website belong to Chitra Crop Science and may not be reproduced commercially without prior written permission.
        </p>

        <h2 className="text-xl font-serif font-bold text-slate-900 pt-2">3. Company Contact</h2>
        <p>
          Chitra Crop Science — {COMPANY_LOCATION.fullAddress}. Phone:{" "}
          <a href={COMPANY_CONTACT.phoneHref} className="text-emerald-700 underline">{COMPANY_CONTACT.phoneFormatted}</a>, Email:{" "}
          <a href={`mailto:${COMPANY_CONTACT.email}`} className="text-emerald-700 underline">{COMPANY_CONTACT.email}</a>.
        </p>
      </div>
    </section>
  );
};

export default TermsOfService;
