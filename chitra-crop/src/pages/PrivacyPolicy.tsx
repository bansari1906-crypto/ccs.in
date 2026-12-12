import { useEffect } from "react";
import { Link } from "react-router-dom";
import { COMPANY_CONTACT, COMPANY_LOCATION } from "@/lib/constants";

const PrivacyPolicy = () => {
  useEffect(() => {
    document.title = "Privacy Policy | Chitra Crop Science";
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", "https://chitracropscience.in/privacy-policy");
  }, []);

  return (
    <section className="container py-12 md:py-20 max-w-4xl">
      <p className="text-sm font-medium uppercase tracking-wider text-primary">Legal</p>
      <h1 className="mt-2 text-3xl md:text-5xl font-serif font-bold text-slate-900">Privacy Policy</h1>
      <p className="mt-4 text-sm text-slate-500">Last updated: December 2026</p>

      <div className="mt-8 space-y-6 text-slate-700 leading-relaxed">
        <p>
          Chitra Crop Science (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) respects your privacy. This Privacy Policy explains how we collect and use information submitted through{" "}
          <Link to="/" className="text-emerald-700 underline">chitracropscience.in</Link>.
        </p>

        <h2 className="text-xl font-serif font-bold text-slate-900 pt-2">1. Information We Collect</h2>
        <p>
          When you submit a product enquiry or contact form on our website, we collect the name, email address, phone number, subject, and message you voluntarily provide so our agronomy and sales team can respond to your request.
        </p>

        <h2 className="text-xl font-serif font-bold text-slate-900 pt-2">2. How We Use Information</h2>
        <p>
          Submitted contact details are used solely to answer agricultural product enquiries, share dealer information, and provide customer support. We do not sell or rent your personal information to third parties.
        </p>

        <h2 className="text-xl font-serif font-bold text-slate-900 pt-2">3. Contact Us</h2>
        <p>
          For any privacy-related questions, contact us at{" "}
          <a href={`mailto:${COMPANY_CONTACT.email}`} className="text-emerald-700 underline">{COMPANY_CONTACT.email}</a>,{" "}
          <a href={COMPANY_CONTACT.phoneHref} className="text-emerald-700 underline">{COMPANY_CONTACT.phoneFormatted}</a>, or write to{" "}
          {COMPANY_LOCATION.fullAddress}.
        </p>
      </div>
    </section>
  );
};

export default PrivacyPolicy;
