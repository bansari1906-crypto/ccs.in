import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Trash2, Upload, Edit, Package, Download, FileSpreadsheet, RotateCcw, X, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getProducts,
  saveProducts,
  getCategories,
  createProductsBackup,
  getProductsBackups,
  restoreProductsBackup,
  Product,
  ProductBackup,
} from "@/lib/adminDataStore";
import { resolveAsset } from "@/lib/assetMap";
import {
  exportProductsToExcel,
  exportProductsToCSV,
  parseAndMergeImportedProducts,
  ProductImportSummary,
} from "@/lib/productExcel";

const defaultForm = {
  sku: "",
  name: "",
  slug: "",
  category: "",
  short_description: "",
  full_description: "",
  technical_name: "",
  dosage: "",
  benefits: "",
  usage_instructions: "",
  target_crops: "",
  target_pests: "",
  pack_sizes: "",
  composition: "",
  active_ingredient: "",
  formulation: "",
  meta_title: "",
  meta_description: "",
  image_url: "",
  is_active: true,
};

const toSlug = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const readFileAsCompressedDataUrl = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      // Compress large images (>150KB) so localStorage stays well within quota
      if (file.size <= 150 * 1024) {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 800;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
};

export default function ProductsAdmin() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories] = useState(getCategories());
  const [backups, setBackups] = useState<ProductBackup[]>(() => getProductsBackups());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(defaultForm);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [importSummary, setImportSummary] = useState<ProductImportSummary | null>(null);
  const [importBackupId, setImportBackupId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadProducts = () => {
    setLoading(true);
    try {
      setProducts(getProducts());
      setBackups(getProductsBackups());
    } catch {
      toast.error("Unable to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        [product.name, product.slug, product.category, product.sku, product.technical_name, product.technicalName]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q);
      const matchesStatus =
        !statusFilter ||
        (statusFilter === "active" ? product.is_active !== false : product.is_active === false);
      return matchesSearch && matchesStatus;
    });
  }, [products, search, statusFilter]);

  const openAddSheet = () => {
    setSelectedProduct(null);
    setForm(defaultForm);
    setPreviewUrl("");
    setIsSheetOpen(true);
  };

  const openEditSheet = (product: Product) => {
    setSelectedProduct(product);
    const primaryImage = product.images && product.images.length > 0 ? product.images[0] : "";
    const cropsList = product.suitable_crops || product.suitableCrops || product.target_crops || product.targetCrops || [];
    const pestsList = product.target_pests || product.targetPests || [];
    const packList = product.pack_sizes || product.packSizes || product.packaging_sizes || [];
    setForm({
      sku: product.sku || String(product.id || ""),
      name: product.name || "",
      slug: product.slug || "",
      category: product.category || "",
      short_description: product.overview || product.description || "",
      full_description: product.description || product.overview || "",
      technical_name: product.technical_name || product.technicalName || "",
      dosage: product.dosage || product.dose || product.usage_dosage || "",
      benefits: Array.isArray(product.benefits) ? product.benefits.join(", ") : (product.benefits || ""),
      usage_instructions: product.application_method || product.applicationMethod || "",
      target_crops: Array.isArray(cropsList) ? cropsList.join(", ") : String(cropsList || ""),
      target_pests: Array.isArray(pestsList) ? pestsList.join(", ") : String(pestsList || ""),
      pack_sizes: Array.isArray(packList) ? packList.join(", ") : String(packList || ""),
      composition: product.composition || "",
      active_ingredient: product.active_ingredient || product.activeIngredient || "",
      formulation: product.formulation || "",
      meta_title: product.seo_title || product.seoTitle || "",
      meta_description: product.seo_description || product.seoDescription || "",
      image_url: primaryImage,
      is_active: product.is_active !== false,
    });
    setPreviewUrl(primaryImage);
    setIsSheetOpen(true);
  };

  const handleFieldChange = (key: string, value: string | boolean) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "image_url" && typeof value === "string") {
        setPreviewUrl(value);
      }
      return next;
    });
  };

  const handleImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (PNG, JPG, WEBP)");
      return;
    }
    try {
      const dataUrl = await readFileAsCompressedDataUrl(file);
      setPreviewUrl(dataUrl);
      setForm((prev) => ({ ...prev, image_url: dataUrl }));
      toast.success("Image ready to save");
    } catch {
      toast.error("Could not process the selected image");
    } finally {
      event.target.value = "";
    }
  };

  const handleRemoveImage = () => {
    setPreviewUrl("");
    setForm((prev) => ({ ...prev, image_url: "" }));
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = form.name.trim();
    const trimmedCategory = form.category.trim();

    if (!trimmedName) {
      toast.error("Product name is required");
      return;
    }
    if (!trimmedCategory) {
      toast.error("Please select a category");
      return;
    }

    const computedSlug = toSlug(form.slug || trimmedName);
    if (!computedSlug) {
      toast.error("Please enter a valid product name or slug");
      return;
    }

    const benefitsArr = form.benefits.split(",").map((b) => b.trim()).filter(Boolean);
    const cropsArr = form.target_crops.split(",").map((c) => c.trim()).filter(Boolean);
    const pestsArr = form.target_pests.split(",").map((p) => p.trim()).filter(Boolean);
    const packArr = form.pack_sizes.split(",").map((s) => s.trim()).filter(Boolean);
    const imageList = form.image_url.trim()
      ? [form.image_url.trim(), ...(selectedProduct?.images?.slice(1) || [])]
      : (selectedProduct?.images?.slice(1) || []);

    setSaving(true);
    try {
      if (selectedProduct?.id !== undefined) {
        const updatedProducts = products.map((p) =>
          p.id === selectedProduct.id
            ? {
                ...p,
                sku: form.sku.trim() || p.sku || String(p.id),
                name: trimmedName,
                slug: computedSlug,
                category: trimmedCategory,
                overview: form.short_description.trim(),
                description: form.full_description.trim() || form.short_description.trim(),
                technical_name: form.technical_name.trim(),
                technicalName: form.technical_name.trim(),
                dosage: form.dosage.trim(),
                dose: form.dosage.trim(),
                benefits: benefitsArr,
                application_method: form.usage_instructions.trim(),
                applicationMethod: form.usage_instructions.trim(),
                suitable_crops: cropsArr,
                suitableCrops: cropsArr,
                target_pests: pestsArr,
                targetPests: pestsArr,
                pack_sizes: packArr,
                packSizes: packArr,
                composition: form.composition.trim(),
                active_ingredient: form.active_ingredient.trim(),
                activeIngredient: form.active_ingredient.trim(),
                formulation: form.formulation.trim(),
                seo_title: form.meta_title.trim(),
                seoTitle: form.meta_title.trim(),
                seo_description: form.meta_description.trim(),
                seoDescription: form.meta_description.trim(),
                is_active: form.is_active,
                images: imageList,
              }
            : p
        );
        saveProducts(updatedProducts);
        setProducts(updatedProducts);
        toast.success(`"${trimmedName}" updated and synced to website`);
      } else {
        const duplicateSlug = products.some((p) => p.slug?.toLowerCase() === computedSlug);
        const finalSlug = duplicateSlug ? `${computedSlug}-${Date.now().toString().slice(-4)}` : computedSlug;
        const newProduct: Product = {
          id: `prod-${finalSlug}`,
          sku: form.sku.trim() || `SKU-${Date.now().toString().slice(-6)}`,
          name: trimmedName,
          slug: finalSlug,
          category: trimmedCategory,
          overview: form.short_description.trim(),
          description: form.full_description.trim() || form.short_description.trim(),
          technical_name: form.technical_name.trim(),
          technicalName: form.technical_name.trim(),
          dosage: form.dosage.trim(),
          dose: form.dosage.trim(),
          benefits: benefitsArr,
          application_method: form.usage_instructions.trim(),
          applicationMethod: form.usage_instructions.trim(),
          suitable_crops: cropsArr,
          suitableCrops: cropsArr,
          target_pests: pestsArr,
          targetPests: pestsArr,
          pack_sizes: packArr,
          packSizes: packArr,
          composition: form.composition.trim(),
          active_ingredient: form.active_ingredient.trim(),
          activeIngredient: form.active_ingredient.trim(),
          formulation: form.formulation.trim(),
          seo_title: form.meta_title.trim(),
          seoTitle: form.meta_title.trim(),
          seo_description: form.meta_description.trim(),
          seoDescription: form.meta_description.trim(),
          is_active: form.is_active,
          images: imageList,
        };
        const updatedProducts = [...products, newProduct];
        saveProducts(updatedProducts);
        setProducts(updatedProducts);
        toast.success(`"${trimmedName}" created and published to website`);
      }

      setIsSheetOpen(false);
    } catch (error: any) {
      const msg = error?.name === "QuotaExceededError"
        ? "Storage limit exceeded. Try a smaller image or remove unused backups."
        : "Unable to save product. Please try again.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    if (!productToDelete) return;
    try {
      const updatedProducts = products.filter((p) => p.id !== productToDelete.id);
      saveProducts(updatedProducts);
      setProducts(updatedProducts);
      toast.success(`"${productToDelete.name}" deleted`);
    } catch {
      toast.error("Delete failed");
    } finally {
      setProductToDelete(null);
    }
  };

  const handleExportExcel = () => {
    if (products.length === 0) {
      toast.error("No products to export");
      return;
    }
    try {
      const listToExport = search || statusFilter ? filteredProducts : products;
      exportProductsToExcel(listToExport);
      toast.success(`Exported ${listToExport.length} products to Excel (.xlsx)`);
    } catch {
      toast.error("Failed to export Excel file");
    }
  };

  const handleExportCSV = () => {
    if (products.length === 0) {
      toast.error("No products to export");
      return;
    }
    try {
      const listToExport = search || statusFilter ? filteredProducts : products;
      exportProductsToCSV(listToExport);
      toast.success(`Exported ${listToExport.length} products to CSV`);
    } catch {
      toast.error("Failed to export CSV");
    }
  };

  const handleExportJSON = () => {
    if (products.length === 0) {
      toast.error("No products to export");
      return;
    }
    try {
      const listToExport = search || statusFilter ? filteredProducts : products;
      const jsonContent = JSON.stringify(listToExport, null, 2);
      const blob = new Blob([jsonContent], { type: "application/json;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `chitra_crop_products_${new Date().toISOString().split("T")[0]}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("JSON exported successfully");
    } catch {
      toast.error("Failed to export JSON");
    }
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const backup = createProductsBackup(`Before importing ${file.name}`);
      setBackups(getProductsBackups());
      setImportBackupId(backup.id);

      const buffer = await file.arrayBuffer();
      const summary = parseAndMergeImportedProducts(buffer, products);

      if (summary.created > 0 || summary.updated > 0) {
        saveProducts(summary.products);
        setProducts(summary.products);
      }

      setImportSummary(summary);
      if (summary.failed.length === 0) {
        toast.success(`Import complete: ${summary.created} created, ${summary.updated} updated`);
      } else {
        toast.warning(`Import finished with ${summary.failed.length} failed row(s). See details.`);
      }
    } catch (error: any) {
      toast.error(error?.message || "Failed to import file. Please check the file format.");
    }
  };

  const handleRestoreBackup = (backupId: string) => {
    if (restoreProductsBackup(backupId)) {
      setProducts(getProducts());
      setImportSummary(null);
      toast.success("Catalog restored from backup");
    } else {
      toast.error("Could not find backup to restore");
    }
  };

  return (
    <section>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Product Catalog</h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage your complete agricultural product catalog ({products.length} products). Changes sync immediately to the public website.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={handleImportFile}
          />
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4 mr-2" /> Import Excel / CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="h-4 w-4 mr-2" /> Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4 mr-2" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportJSON}>
            <Download className="h-4 w-4 mr-2" /> Export JSON
          </Button>
          {backups.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleRestoreBackup(backups[0].id)}
              title={`Restore backup from ${new Date(backups[0].created_at).toLocaleString()}`}
            >
              <RotateCcw className="h-4 w-4 mr-2" /> Undo Last Import
            </Button>
          )}
          <Button size="sm" onClick={openAddSheet}>
            <Plus className="h-4 w-4 mr-2" /> Add Product
          </Button>
        </div>
      </div>

      <Card className="rounded-3xl border border-green-100 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b bg-slate-50 flex flex-col md:flex-row gap-4 items-center">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products by name, SKU, category, or technical name..."
            className="md:max-w-md bg-white"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 w-full md:w-auto rounded-md border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-100 text-slate-600">
              <tr>
                <th className="px-6 py-4 font-medium">Product</th>
                <th className="px-6 py-4 font-medium">Category</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y bg-white">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-500">
                    Loading products...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-500">
                    No products found.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const thumbSrc = product.images && product.images.length > 0 ? resolveAsset(product.images[0]) : "";
                  return (
                    <tr key={String(product.id)} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-semibold text-slate-900 flex items-center gap-3">
                        {thumbSrc ? (
                          <img
                            src={thumbSrc}
                            alt={product.name}
                            className="w-10 h-10 rounded object-cover border bg-white"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="w-10 h-10 rounded bg-slate-100 border flex items-center justify-center text-slate-400">
                            <Package className="w-5 h-5" />
                          </div>
                        )}
                        <div>
                          <div>{product.name}</div>
                          {product.sku && <div className="text-xs font-normal text-slate-400">{product.sku}</div>}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-600">{product.category || "Uncategorized"}</td>
                      <td className="px-6 py-4">
                        <Badge variant={product.is_active !== false ? "secondary" : "outline"}>
                          {product.is_active !== false ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right space-x-2">
                        <Button size="sm" variant="outline" onClick={() => openEditSheet(product)}>
                          <Edit className="h-4 w-4 mr-2" /> Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-600 hover:bg-rose-50"
                          onClick={() => setProductToDelete(product)}
                        >
                          <Trash2 className="h-4 w-4 mr-2" /> Delete
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add / Edit Product Sheet */}
      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>{selectedProduct ? "Update product" : "Create new product"}</SheetTitle>
            <SheetDescription>
              {selectedProduct
                ? "Update product details below. Changes will be saved and reflected on the public website."
                : "Add a new product to the catalog."}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleSubmit} className="space-y-6 mt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name">Product Name *</Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(e) => handleFieldChange("name", e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="sku">Product ID / SKU</Label>
                <Input
                  id="sku"
                  value={form.sku}
                  onChange={(e) => handleFieldChange("sku", e.target.value)}
                  placeholder="Auto-generated if empty"
                />
              </div>
              <div>
                <Label htmlFor="slug">Slug</Label>
                <Input
                  id="slug"
                  value={form.slug}
                  onChange={(e) => handleFieldChange("slug", e.target.value)}
                  placeholder="product-slug"
                />
              </div>
              <div>
                <Label htmlFor="category">Category *</Label>
                <select
                  id="category"
                  value={form.category}
                  onChange={(e) => handleFieldChange("category", e.target.value)}
                  className="mt-2 block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                  required
                >
                  <option value="">Select category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.name}>
                      {category.name}
                    </option>
                  ))}
                  {form.category && !categories.some((c) => c.name === form.category) && (
                    <option value={form.category}>{form.category}</option>
                  )}
                </select>
              </div>
              <div>
                <Label htmlFor="technical_name">Technical Name</Label>
                <Input
                  id="technical_name"
                  value={form.technical_name}
                  onChange={(e) => handleFieldChange("technical_name", e.target.value)}
                  placeholder="e.g. Azoxystrobin 23% SC"
                />
              </div>
              <div>
                <Label htmlFor="is_active">Status</Label>
                <select
                  id="is_active"
                  value={form.is_active ? "true" : "false"}
                  onChange={(e) => handleFieldChange("is_active", e.target.value === "true")}
                  className="mt-2 block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label htmlFor="short_description">Overview / Short Description</Label>
                <Textarea
                  id="short_description"
                  value={form.short_description}
                  onChange={(e) => handleFieldChange("short_description", e.target.value)}
                  rows={2}
                />
              </div>
              <div>
                <Label htmlFor="full_description">Full Description</Label>
                <Textarea
                  id="full_description"
                  value={form.full_description}
                  onChange={(e) => handleFieldChange("full_description", e.target.value)}
                  rows={4}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="dosage">Dosage</Label>
                  <Input
                    id="dosage"
                    value={form.dosage}
                    onChange={(e) => handleFieldChange("dosage", e.target.value)}
                    placeholder="e.g. 200 ml / acre"
                  />
                </div>
                <div>
                  <Label htmlFor="pack_sizes">Pack Sizes (comma-separated)</Label>
                  <Input
                    id="pack_sizes"
                    value={form.pack_sizes}
                    onChange={(e) => handleFieldChange("pack_sizes", e.target.value)}
                    placeholder="100 ml, 250 ml, 500 ml, 1 L"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="benefits">Benefits (comma-separated)</Label>
                  <Textarea
                    id="benefits"
                    value={form.benefits}
                    onChange={(e) => handleFieldChange("benefits", e.target.value)}
                    rows={3}
                  />
                </div>
                <div>
                  <Label htmlFor="usage_instructions">Application Method</Label>
                  <Textarea
                    id="usage_instructions"
                    value={form.usage_instructions}
                    onChange={(e) => handleFieldChange("usage_instructions", e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="target_crops">Target Crops (comma-separated)</Label>
                  <Input
                    id="target_crops"
                    value={form.target_crops}
                    onChange={(e) => handleFieldChange("target_crops", e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="target_pests">Target Pests / Diseases (comma-separated)</Label>
                  <Input
                    id="target_pests"
                    value={form.target_pests}
                    onChange={(e) => handleFieldChange("target_pests", e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="composition">Composition</Label>
                  <Input
                    id="composition"
                    value={form.composition}
                    onChange={(e) => handleFieldChange("composition", e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="active_ingredient">Active Ingredient</Label>
                  <Input
                    id="active_ingredient"
                    value={form.active_ingredient}
                    onChange={(e) => handleFieldChange("active_ingredient", e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="formulation">Formulation</Label>
                  <Input
                    id="formulation"
                    value={form.formulation}
                    onChange={(e) => handleFieldChange("formulation", e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t">
              <h3 className="font-medium text-slate-900">SEO Meta Information</h3>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="meta_title">Meta Title</Label>
                  <Input
                    id="meta_title"
                    value={form.meta_title}
                    onChange={(e) => handleFieldChange("meta_title", e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="meta_description">Meta Description</Label>
                  <Textarea
                    id="meta_description"
                    value={form.meta_description}
                    onChange={(e) => handleFieldChange("meta_description", e.target.value)}
                    rows={2}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t">
              <h3 className="font-medium text-slate-900">Product Image</h3>
              <div>
                <Label htmlFor="image">Upload Image File</Label>
                <div className="mt-2 flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
                  <Upload className="h-5 w-5 text-emerald-600" />
                  <label className="cursor-pointer text-sm text-slate-700">
                    <span className="font-medium text-emerald-600">Upload or replace primary image</span>
                    <input
                      type="file"
                      id="image"
                      className="sr-only"
                      accept="image/*"
                      onChange={handleImageChange}
                    />
                  </label>
                </div>
                <div className="mt-3">
                  <Label htmlFor="image_url">Or Image Path / URL</Label>
                  <Input
                    id="image_url"
                    value={form.image_url.startsWith("data:") ? "(Uploaded image)" : form.image_url}
                    onChange={(e) => handleFieldChange("image_url", e.target.value)}
                    placeholder="/products/example.jpeg or https://..."
                  />
                </div>
                {previewUrl && (
                  <div className="mt-4 relative inline-block overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm w-32 h-32">
                    <img src={resolveAsset(previewUrl)} alt="Preview" className="h-full w-full object-contain p-2" />
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="absolute top-1 right-1 rounded-full bg-rose-600 text-white p-1 shadow hover:bg-rose-700"
                      title="Remove image"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t pb-8">
              <Button type="button" variant="outline" onClick={() => setIsSheetOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700" disabled={saving}>
                {saving ? "Saving..." : selectedProduct ? "Update product" : "Create product"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!productToDelete} onOpenChange={(open: boolean) => !open && setProductToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{productToDelete?.name}</strong>? This action cannot be undone and will remove the product from the website.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-rose-600 hover:bg-rose-700 text-white">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Excel / CSV Import Summary Dialog */}
      <Dialog open={!!importSummary} onOpenChange={(open: boolean) => !open && setImportSummary(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {importSummary?.failed.length ? (
                <AlertCircle className="h-5 w-5 text-amber-500" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              )}
              Import Summary
            </DialogTitle>
            <DialogDescription>
              A database backup was automatically created before this import.
            </DialogDescription>
          </DialogHeader>
          {importSummary && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-emerald-50 p-3 border border-emerald-100">
                  <div className="text-xl font-bold text-emerald-700">{importSummary.created}</div>
                  <div className="text-xs text-emerald-600">Created</div>
                </div>
                <div className="rounded-xl bg-blue-50 p-3 border border-blue-100">
                  <div className="text-xl font-bold text-blue-700">{importSummary.updated}</div>
                  <div className="text-xs text-blue-600">Updated</div>
                </div>
                <div className="rounded-xl bg-rose-50 p-3 border border-rose-100">
                  <div className="text-xl font-bold text-rose-700">{importSummary.failed.length}</div>
                  <div className="text-xs text-rose-600">Failed</div>
                </div>
              </div>

              {importSummary.failed.length > 0 && (
                <div className="max-h-48 overflow-y-auto rounded-xl border border-rose-200 bg-rose-50 p-3 space-y-2">
                  <div className="font-semibold text-rose-800">Failed Rows:</div>
                  {importSummary.failed.map((err, i) => (
                    <div key={i} className="text-xs text-rose-700">
                      Row {err.rowNumber} ({err.name}): {err.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <DialogFooter className="gap-2">
            {importBackupId && (
              <Button variant="outline" onClick={() => handleRestoreBackup(importBackupId)}>
                <RotateCcw className="h-4 w-4 mr-2" /> Restore Backup
              </Button>
            )}
            <Button onClick={() => setImportSummary(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
