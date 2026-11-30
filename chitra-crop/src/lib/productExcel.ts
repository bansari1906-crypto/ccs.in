import * as XLSX from "xlsx";
import { Product } from "@/lib/adminDataStore";

export interface ImportRowError {
  rowNumber: number;
  name: string;
  reason: string;
}

export interface ProductImportSummary {
  totalRows: number;
  created: number;
  updated: number;
  failed: ImportRowError[];
  products: Product[];
}

const splitList = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value !== "string") return [];
  return value
    .split(/[,;|]/)
    .map((s) => s.trim())
    .filter(Boolean);
};

const joinList = (value: unknown): string => {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "string") return value;
  return "";
};

const toSlug = (text: string): string =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const productToExportRow = (p: Product) => ({
  ID: String(p.id ?? ""),
  SKU: p.sku || String(p.id ?? ""),
  Name: p.name || "",
  Slug: p.slug || "",
  Category: p.category || "",
  Status: p.is_active === false ? "Inactive" : "Active",
  Overview: p.overview || "",
  Description: p.description || "",
  "Technical Name": p.technical_name || p.technicalName || "",
  Uses: p.uses || "",
  "Target Pests": joinList(p.target_pests || p.targetPests),
  "Suitable Crops": joinList(p.suitable_crops || p.suitableCrops || p.target_crops || p.targetCrops),
  Benefits: joinList(p.benefits || p.key_benefits),
  Dosage: p.dosage || p.dose || p.usage_dosage || "",
  "Application Method": p.application_method || p.applicationMethod || "",
  "Pack Sizes": joinList(p.pack_sizes || p.packSizes || p.packaging_sizes),
  Composition: p.composition || "",
  "Active Ingredient": p.active_ingredient || p.activeIngredient || "",
  Formulation: p.formulation || "",
  "Special Features": p.special_features || p.specialFeatures || "",
  Images: joinList(p.images),
  "SEO Title": p.seo_title || p.seoTitle || "",
  "SEO Description": p.seo_description || p.seoDescription || "",
});

export const exportProductsToExcel = (products: Product[], filename?: string) => {
  const rows = products.map(productToExportRow);
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Products");
  const outName = filename || `chitra_crop_products_${new Date().toISOString().split("T")[0]}.xlsx`;
  XLSX.writeFile(workbook, outName);
};

export const exportProductsToCSV = (products: Product[], filename?: string) => {
  const rows = products.map(productToExportRow);
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename || `chitra_crop_products_${new Date().toISOString().split("T")[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const readCell = (row: Record<string, any>, keys: string[]): string => {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null) {
      return String(row[key]).trim();
    }
    const lowerKey = key.toLowerCase();
    const matchedKey = Object.keys(row).find((k) => k.trim().toLowerCase() === lowerKey);
    if (matchedKey && row[matchedKey] !== undefined && row[matchedKey] !== null) {
      return String(row[matchedKey]).trim();
    }
  }
  return "";
};

export const parseAndMergeImportedProducts = (
  buffer: ArrayBuffer,
  existingProducts: Product[]
): ProductImportSummary => {
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error("The uploaded file has no sheets.");
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" });

  if (!rawRows || rawRows.length === 0) {
    throw new Error("The uploaded file is empty.");
  }

  const updatedList = [...existingProducts];
  const failed: ImportRowError[] = [];
  let created = 0;
  let updated = 0;

  const seenInFile = new Set<string>();

  rawRows.forEach((row, idx) => {
    const rowNumber = idx + 2; // 1-indexed header + 1-indexed data row
    const idVal = readCell(row, ["ID", "id"]);
    const skuVal = readCell(row, ["SKU", "sku"]);
    const nameVal = readCell(row, ["Name", "Product Name", "name"]);
    const slugVal = readCell(row, ["Slug", "slug"]);
    const categoryVal = readCell(row, ["Category", "category"]);
    const statusVal = readCell(row, ["Status", "status", "is_active"]);

    if (!nameVal) {
      failed.push({
        rowNumber,
        name: "(Empty)",
        reason: "Product Name is required.",
      });
      return;
    }

    if (!categoryVal) {
      failed.push({
        rowNumber,
        name: nameVal,
        reason: "Category is required.",
      });
      return;
    }

    let isActive = true;
    if (statusVal) {
      const s = statusVal.toLowerCase();
      if (["inactive", "false", "0", "no", "disabled"].includes(s)) {
        isActive = false;
      } else if (!["active", "true", "1", "yes", "enabled"].includes(s)) {
        failed.push({
          rowNumber,
          name: nameVal,
          reason: `Invalid Status "${statusVal}". Use Active or Inactive.`,
        });
        return;
      }
    }

    const fileDedupKey = (idVal || skuVal || nameVal).toLowerCase();
    if (seenInFile.has(fileDedupKey)) {
      failed.push({
        rowNumber,
        name: nameVal,
        reason: `Duplicate entry in import file (${idVal || skuVal || nameVal}).`,
      });
      return;
    }
    seenInFile.add(fileDedupKey);

    const overviewVal = readCell(row, ["Overview", "Short Description", "overview"]);
    const descVal = readCell(row, ["Description", "Full Description", "description"]);
    const techVal = readCell(row, ["Technical Name", "technical_name", "technicalName"]);
    const usesVal = readCell(row, ["Uses", "uses"]);
    const pestsVal = splitList(readCell(row, ["Target Pests", "target_pests", "targetPests"]));
    const cropsVal = splitList(readCell(row, ["Suitable Crops", "Target Crops", "suitable_crops", "suitableCrops", "target_crops"]));
    const benefitsVal = splitList(readCell(row, ["Benefits", "benefits"]));
    const dosageVal = readCell(row, ["Dosage", "Dose", "dosage", "dose"]);
    const appMethodVal = readCell(row, ["Application Method", "Usage Instructions", "application_method", "applicationMethod"]);
    const packSizesVal = splitList(readCell(row, ["Pack Sizes", "pack_sizes", "packSizes"]));
    const compVal = readCell(row, ["Composition", "composition"]);
    const activeIngVal = readCell(row, ["Active Ingredient", "active_ingredient", "activeIngredient"]);
    const formulationVal = readCell(row, ["Formulation", "formulation"]);
    const specialFeaturesVal = readCell(row, ["Special Features", "special_features", "specialFeatures"]);
    const imagesVal = splitList(readCell(row, ["Images", "Image", "images"]));
    const seoTitleVal = readCell(row, ["SEO Title", "Meta Title", "seo_title", "seoTitle"]);
    const seoDescVal = readCell(row, ["SEO Description", "Meta Description", "seo_description", "seoDescription"]);

    // Match existing product by ID, SKU, Slug, or exact case-insensitive Name
    const existingIndex = updatedList.findIndex((p) => {
      if (idVal && String(p.id).toLowerCase() === idVal.toLowerCase()) return true;
      if (skuVal && p.sku && p.sku.toLowerCase() === skuVal.toLowerCase()) return true;
      if (slugVal && p.slug && p.slug.toLowerCase() === slugVal.toLowerCase()) return true;
      if (p.name && p.name.trim().toLowerCase() === nameVal.toLowerCase()) return true;
      return false;
    });

    if (existingIndex >= 0) {
      const existing = updatedList[existingIndex];
      updatedList[existingIndex] = {
        ...existing,
        sku: skuVal || existing.sku,
        name: nameVal,
        slug: slugVal || existing.slug || toSlug(nameVal),
        category: categoryVal,
        is_active: statusVal ? isActive : existing.is_active,
        overview: overviewVal || existing.overview,
        description: descVal || existing.description,
        technical_name: techVal || existing.technical_name,
        technicalName: techVal || existing.technicalName,
        uses: usesVal || existing.uses,
        target_pests: pestsVal.length > 0 ? pestsVal : existing.target_pests,
        targetPests: pestsVal.length > 0 ? pestsVal : existing.targetPests,
        suitable_crops: cropsVal.length > 0 ? cropsVal : existing.suitable_crops,
        suitableCrops: cropsVal.length > 0 ? cropsVal : existing.suitableCrops,
        benefits: benefitsVal.length > 0 ? benefitsVal : existing.benefits,
        dosage: dosageVal || existing.dosage,
        dose: dosageVal || existing.dose,
        application_method: appMethodVal || existing.application_method,
        applicationMethod: appMethodVal || existing.applicationMethod,
        pack_sizes: packSizesVal.length > 0 ? packSizesVal : existing.pack_sizes,
        packSizes: packSizesVal.length > 0 ? packSizesVal : existing.packSizes,
        composition: compVal || existing.composition,
        active_ingredient: activeIngVal || existing.active_ingredient,
        activeIngredient: activeIngVal || existing.activeIngredient,
        formulation: formulationVal || existing.formulation,
        special_features: specialFeaturesVal || existing.special_features,
        specialFeatures: specialFeaturesVal || existing.specialFeatures,
        images: imagesVal.length > 0 ? imagesVal : existing.images,
        seo_title: seoTitleVal || existing.seo_title,
        seoTitle: seoTitleVal || existing.seoTitle,
        seo_description: seoDescVal || existing.seo_description,
        seoDescription: seoDescVal || existing.seoDescription,
      };
      updated++;
    } else {
      const slug = slugVal || toSlug(nameVal) || `product-${Date.now()}-${idx}`;
      const newProduct: Product = {
        id: idVal || `prod-${slug}-${Date.now().toString().slice(-4)}`,
        sku: skuVal || idVal || `SKU-${Date.now().toString().slice(-6)}-${idx}`,
        name: nameVal,
        slug,
        category: categoryVal,
        is_active: isActive,
        overview: overviewVal,
        description: descVal || overviewVal,
        technical_name: techVal,
        technicalName: techVal,
        uses: usesVal,
        target_pests: pestsVal,
        targetPests: pestsVal,
        suitable_crops: cropsVal,
        suitableCrops: cropsVal,
        benefits: benefitsVal,
        dosage: dosageVal,
        dose: dosageVal,
        application_method: appMethodVal,
        applicationMethod: appMethodVal,
        pack_sizes: packSizesVal,
        packSizes: packSizesVal,
        composition: compVal,
        active_ingredient: activeIngVal,
        activeIngredient: activeIngVal,
        formulation: formulationVal,
        special_features: specialFeaturesVal,
        specialFeatures: specialFeaturesVal,
        images: imagesVal,
        seo_title: seoTitleVal,
        seoTitle: seoTitleVal,
        seo_description: seoDescVal,
        seoDescription: seoDescVal,
      };
      updatedList.push(newProduct);
      created++;
    }
  });

  return {
    totalRows: rawRows.length,
    created,
    updated,
    failed,
    products: updatedList,
  };
};
