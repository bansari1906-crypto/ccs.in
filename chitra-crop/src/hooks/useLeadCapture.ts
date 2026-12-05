import djangoApi from "@/services/djangoApi";
import { addLead } from "@/lib/adminDataStore";

export type InquirySource =
  | "get_latest_price"
  | "send_inquiry"
  | "whatsapp_inquiry"
  | "call_now"
  | "contact_form";

export interface LeadPayload {
  name?: string;
  phone?: string;
  email?: string;
  product_name?: string;
  inquiry_type?: string;
  message?: string;
  inquiry_source: InquirySource;
}

export async function captureLead(payload: LeadPayload): Promise<void> {
  // Persist locally so enquiries always appear in the Admin Leads panel
  try {
    addLead({
      customer_name: payload.name || "Anonymous",
      phone: payload.phone || "",
      email: payload.email || null,
      city: null,
      state: null,
      product: payload.product_name || payload.inquiry_type || null,
      message: payload.message || null,
      notes: `Source: ${payload.inquiry_source}`,
      status: "new",
    });
  } catch {
    // Ignore local storage errors
  }

  try {
    await djangoApi.post("/leads/", {
      name: payload.name || "Anonymous",
      phone: payload.phone || "",
      email: payload.email || "",
      product: payload.product_name || "",
      message: payload.message || "",
    });
  } catch {
    // Never block user actions because of backend lead failures.
  }
}
