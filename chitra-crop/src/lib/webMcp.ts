import { getPublicProducts } from "@/lib/adminDataStore";
import { COMPANY_CONTACT, COMPANY_LOCATION } from "@/lib/constants";

interface WebMcpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, any>) => Promise<unknown> | unknown;
}

interface NavigatorWithModelContext extends Navigator {
  modelContext?: {
    registerTool: (tool: WebMcpTool) => void;
  };
}

let registered = false;

export function registerWebMcpTools(): void {
  if (registered || typeof navigator === "undefined") return;
  const nav = navigator as NavigatorWithModelContext;
  const ctx = nav.modelContext;
  if (!ctx || typeof ctx.registerTool !== "function") return;

  registered = true;

  ctx.registerTool({
    name: "search_products",
    description:
      "Search Chitra Crop Science agricultural products by name, category (INSECTICIDE, FUNGICIDE, HERBICIDE, PGR, FERTILIZER), crop, or pest/disease.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search term such as product name, crop, or pest" },
        category: {
          type: "string",
          enum: ["INSECTICIDE", "FUNGICIDE", "HERBICIDE", "PGR", "FERTILIZER"],
          description: "Optional category filter",
        },
        limit: { type: "number", description: "Maximum results to return (default 10)" },
      },
    },
    execute: ({ query = "", category, limit = 10 }) => {
      const q = String(query || "").trim().toLowerCase();
      let items = getPublicProducts();
      if (category) {
        items = items.filter((p) => (p.category || "").toUpperCase() === String(category).toUpperCase());
      }
      if (q) {
        items = items.filter((p) =>
          [p.name, p.category, p.overview, p.description, p.technicalName, p.technical_name]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q)
        );
      }
      return items.slice(0, Math.min(Number(limit) || 10, 50)).map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        category: p.category,
        technicalName: p.technicalName || p.technical_name || "",
        overview: p.overview || "",
        url: `https://chitracropscience.in/products/${p.slug}`,
      }));
    },
  });

  ctx.registerTool({
    name: "get_product_details",
    description:
      "Get full specifications, technical name, composition, dosage, target crops, and pack sizes for a Chitra Crop Science product by slug or name.",
    inputSchema: {
      type: "object",
      required: ["identifier"],
      properties: {
        identifier: { type: "string", description: "Product slug (e.g. 'ccs-303') or exact product name" },
      },
    },
    execute: ({ identifier }) => {
      const key = String(identifier || "").trim().toLowerCase();
      const match = getPublicProducts().find(
        (p) => p.slug.toLowerCase() === key || p.name.toLowerCase() === key
      );
      if (!match) return { found: false, message: "Product not found" };
      return {
        found: true,
        ...match,
        url: `https://chitracropscience.in/products/${match.slug}`,
      };
    },
  });

  ctx.registerTool({
    name: "get_company_contact",
    description: "Get verified Chitra Crop Science headquarters address, phone, email, and dealer portal URL.",
    inputSchema: { type: "object", properties: {} },
    execute: () => ({
      company: "Chitra Crop Science",
      founder: "Jethu Dan",
      established: 2008,
      address: COMPANY_LOCATION.fullAddress,
      phone: COMPANY_CONTACT.phoneFormatted,
      email: COMPANY_CONTACT.email,
      dealerPortal: "https://chitracropsciencepartners.com",
      contactPage: "https://chitracropscience.in/contact",
    }),
  });
}
