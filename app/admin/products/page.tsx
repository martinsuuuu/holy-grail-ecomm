'use client';

import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { formatCurrency } from '@/lib/utils';
import { Plus, Search, Edit, Trash2, Package, AlertTriangle, Upload, X, ShoppingBag, Truck, ChevronLeft, ChevronRight, Loader2, UploadCloud, Download, FileSpreadsheet } from 'lucide-react';
import ProductBarcode from '@/components/admin/ProductBarcode';
import { upload } from '@/lib/uploadClient';
import { resizeImageFile } from '@/lib/image';
import { useBulkUploadStore } from '@/lib/bulkImageUploadStore';
import { exportProductsToExcel, downloadProductTemplate, parseProductsFile } from '@/lib/productSheet';

type ProductType = 'ONHAND' | 'PASABUY';

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  srp?: number | null;
  stock: number;
  reserved: number;
  category: string | null;
  itemType: string | null;
  imageUrl: string | null;
  type: ProductType;
  etaStart: string | null;
  etaEnd: string | null;
  createdAt: string;
  model: string | null;
  subcategory: string | null;
  color: string | null;
  dimension: string | null;
  size: string | null;
  hardware: string | null;
  stamp: string | null;
  authenticated: boolean;
  costPrice: number | null;
  inclusions: string | null;
  condition?: string | null;
  sku: string | null;
  /** Only populated when fetched via the single-product endpoint (i.e.
   *  when opening the edit modal) — the list endpoint omits it. */
  images?: { id: string; url: string }[];
}

const TYPE_META: Record<ProductType, { label: string; color: string; bg: string; dot: string }> = {
  ONHAND: {
    label: 'On Hand',
    color: 'text-emerald-700',
    bg: 'bg-emerald-100',
    dot: 'bg-emerald-500',
  },
  PASABUY: {
    label: 'Personal Shopping',
    color: 'text-plum-700',
    bg: 'bg-plum-100',
    dot: 'bg-plum-500',
  },
};

export default function AdminProductsPage() {
  const { data: session } = useSession();
  const canSeeCost = session?.user.role === 'ADMIN'; // cost price is margin data — admin only
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal state
  const [modalStep, setModalStep] = useState<'closed' | 'type' | 'form'>('closed');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [selectedType, setSelectedType] = useState<ProductType>('ONHAND');
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    srp: '',
    stock: '',
    category: '',
    itemType: '',
    imageUrl: '',
    etaStart: '',
    etaEnd: '',
    model: '',
    subcategory: '',
    color: '',
    dimension: '',
    size: '',
    hardware: '',
    stamp: '',
    authenticated: false,
    costPrice: '',
    inclusions: '',
    condition: '',
    images: [] as string[],
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadingGalleryCount, setUploadingGalleryCount] = useState(0);
  const [showAddItemType, setShowAddItemType] = useState(false);
  const [newItemType, setNewItemType] = useState('');
  const [itemTypeError, setItemTypeError] = useState('');
  const [isAddingItemType, setIsAddingItemType] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [itemTypes, setItemTypes] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);

  // Bulk image upload — pick one product, queue up many images for it at
  // once, then let the global upload widget (visible on every admin page)
  // churn through them in the background while the admin moves on.
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [bulkTargetId, setBulkTargetId] = useState('');
  const [bulkProductSearch, setBulkProductSearch] = useState('');
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);
  const bulkFileInputRef = useRef<HTMLInputElement>(null);
  const enqueueBulkUpload = useBulkUploadStore((s) => s.enqueue);
  const scrollTable = (dir: -1 | 1) => tableScrollRef.current?.scrollBy({ left: dir * 400, behavior: 'smooth' });

  useEffect(() => {
    fetch('/api/admin/categories')
      .then(r => r.json())
      .then(data => setCategories(data.map((c: { name: string }) => c.name)));
    fetch('/api/admin/item-types')
      .then(r => r.json())
      .then(data => setItemTypes(data.map((t: { name: string }) => t.name)));
  }, []);

  const excelInputRef = useRef<HTMLInputElement>(null);
  const [isImportingExcel, setIsImportingExcel] = useState(false);
  const [importMessage, setImportMessage] = useState('');
  const [importError, setImportError] = useState('');

  const handleExcelImport = async (file: File) => {
    setImportError('');
    setImportMessage('');
    setIsImportingExcel(true);
    let rows: Record<string, unknown>[];
    try {
      rows = await parseProductsFile(file);
    } catch {
      setImportError('Could not read that file. Use an .xlsx file made from the template or an export.');
      setIsImportingExcel(false);
      if (excelInputRef.current) excelInputRef.current.value = '';
      return;
    }
    try {
      if (rows.length === 0) {
        setImportError('That spreadsheet has no rows to import.');
        return;
      }
      // Sent in small batches so one slow request can't time out halfway and leave the page
      // reporting a failure for rows that were in fact saved.
      const BATCH = 40;
      let created = 0, updated = 0, failed = 0;
      const problems: string[] = [];
      for (let start = 0; start < rows.length; start += BATCH) {
        setImportMessage(`Importing… ${Math.min(start + BATCH, rows.length)} of ${rows.length}`);
        const res = await fetch('/api/admin/products/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rows: rows.slice(start, start + BATCH) }),
        });
        let data: { error?: string; created?: number; updated?: number; failed?: number; errors?: { row: number; error: string }[] };
        try {
          data = await res.json();
        } catch {
          setImportMessage('');
          setImportError(`The server took too long to answer after row ${start}. Rows before that were saved. Re-upload the file to finish (rows already saved are simply updated again).`);
          fetchProducts();
          return;
        }
        if (!res.ok) {
          setImportMessage('');
          setImportError(data.error || 'Import failed');
          fetchProducts();
          return;
        }
        created += data.created ?? 0;
        updated += data.updated ?? 0;
        failed += data.failed ?? 0;
        // Row numbers in a batch are relative to it; shift them back to the spreadsheet row.
        for (const e of data.errors ?? []) problems.push(`row ${e.row + start}: ${e.error}`);
      }
      setImportMessage(`Imported: ${created} added, ${updated} updated${failed ? `, ${failed} skipped (${problems.slice(0, 5).join('; ')})` : ''}.`);
      fetchProducts();
    } catch {
      setImportMessage('');
      setImportError('The import was interrupted (network problem). Check the product list, then re-upload the file to finish.');
    } finally {
      setIsImportingExcel(false);
      if (excelInputRef.current) excelInputRef.current.value = '';
    }
  };

  const fetchProducts = async () => {
    const params = search ? `?search=${search}` : '';
    const res = await fetch(`/api/products${params}`);
    const data = await res.json();
    setProducts(data);
    setIsLoading(false);
  };

  useEffect(() => {
    const timer = setTimeout(fetchProducts, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const handleImageUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setError('');
    setIsUploadingImage(true);
    try {
      const resized = await resizeImageFile(file);
      const result = await upload(resized.name, resized, { access: 'public', handleUploadUrl: '/api/admin/image-upload' });
      setFormData(prev => ({ ...prev, imageUrl: result.url }));
    } catch (e) {
      setError(`Image upload failed: ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleGalleryImageUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setError('');
    setUploadingGalleryCount(n => n + 1);
    try {
      const resized = await resizeImageFile(file);
      const result = await upload(resized.name, resized, { access: 'public', handleUploadUrl: '/api/admin/image-upload' });
      setFormData(prev => ({ ...prev, images: [...prev.images, result.url] }));
    } catch (e) {
      setError(`Image upload failed: ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setUploadingGalleryCount(n => n - 1);
    }
  };

  const removeGalleryImage = (index: number) => {
    setFormData(prev => ({ ...prev, images: prev.images.filter((_, i) => i !== index) }));
  };

  const openBulkUpload = () => {
    setBulkTargetId('');
    setBulkProductSearch('');
    setBulkFiles([]);
    setShowBulkUpload(true);
  };

  const addBulkFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const imgs = Array.from(fileList).filter(f => f.type.startsWith('image/'));
    setBulkFiles(prev => [...prev, ...imgs]);
  };

  const removeBulkFile = (index: number) => {
    setBulkFiles(prev => prev.filter((_, i) => i !== index));
  };

  const startBulkUpload = () => {
    const product = products.find(p => p.id === bulkTargetId);
    if (!product || bulkFiles.length === 0) return;
    enqueueBulkUpload(product.id, product.name, bulkFiles);
    setShowBulkUpload(false);
  };

  const bulkFilteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(bulkProductSearch.toLowerCase())
  );

  const toDateInput = (iso: string | null) => {
    if (!iso) return '';
    return iso.slice(0, 10); // 'YYYY-MM-DD'
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    setSelectedType('ONHAND');
    setFormData({
      name: '', description: '', price: '', srp: '', stock: '', category: '', itemType: '', imageUrl: '', etaStart: '', etaEnd: '',
      model: '', subcategory: '', color: '', dimension: '', size: '', hardware: '', stamp: '', authenticated: false, costPrice: '', inclusions: '', condition: '',
      images: [],
    });
    setError('');
    setShowAddItemType(false);
    setNewItemType('');
    setItemTypeError('');
    setModalStep('type');
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setSelectedType(product.type ?? 'ONHAND');
    setFormData({
      name: product.name,
      description: product.description || '',
      // SRP is the original price; the discounted price is only filled when the product is on sale
      srp: (product.srp != null && product.srp > product.price ? product.srp : product.price).toString(),
      price: product.srp != null && product.srp > product.price ? product.price.toString() : '',
      stock: product.stock.toString(),
      category: product.category || '',
      itemType: product.itemType || '',
      imageUrl: product.imageUrl || '',
      etaStart: toDateInput(product.etaStart),
      etaEnd: toDateInput(product.etaEnd),
      model: product.model || '',
      subcategory: product.subcategory || '',
      color: product.color || '',
      dimension: product.dimension || '',
      size: product.size || '',
      hardware: product.hardware || '',
      stamp: product.stamp || '',
      authenticated: Boolean(product.authenticated),
      costPrice: product.costPrice != null ? product.costPrice.toString() : '',
      inclusions: product.inclusions || '',
      condition: product.condition || '',
      images: [],
    });
    setError('');
    setShowAddItemType(false);
    setNewItemType('');
    setItemTypeError('');
    setModalStep('form');

    // The list endpoint doesn't carry gallery images (kept light for the
    // /shop page), so fetch the full product once the modal is open.
    fetch(`/api/products/${product.id}`)
      .then(r => r.json())
      .then((full: Product) => {
        setFormData(prev => ({ ...prev, images: (full.images || []).map(img => img.url) }));
      })
      .catch(() => {});
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const srpNum = parseFloat(formData.srp);
    const discountNum = formData.price ? parseFloat(formData.price) : null;
    if (!(srpNum >= 0)) {
      setError('Enter the SRP.');
      return;
    }
    if (discountNum !== null && !(discountNum < srpNum)) {
      setError('The discounted price must be lower than the SRP. Leave it empty if there is no discount.');
      return;
    }
    setIsSaving(true);

    const url = editingProduct ? `/api/products/${editingProduct.id}` : '/api/products';
    const method = editingProduct ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      // No discount: the SRP is the selling price. With a discount: the discounted price sells and the SRP is shown slashed.
      body: JSON.stringify({
        ...formData,
        price: discountNum !== null ? discountNum : srpNum,
        srp: discountNum !== null ? srpNum : '',
        type: selectedType,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      setError(data.error || 'Failed to save product');
    } else {
      setModalStep('closed');
      fetchProducts();
    }
    setIsSaving(false);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setProducts(prev => prev.filter(p => p.id !== id));
    }
  };

  const handleAddItemType = async () => {
    setItemTypeError('');
    if (!newItemType.trim()) return;
    setIsAddingItemType(true);
    const res = await fetch('/api/admin/item-types', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newItemType.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setItemTypeError(data.error || 'Failed to add item type');
    } else {
      setItemTypes(prev => [...prev, data.name].sort((a, b) => a.localeCompare(b)));
      setFormData(prev => ({ ...prev, itemType: data.name }));
      setNewItemType('');
      setShowAddItemType(false);
    }
    setIsAddingItemType(false);
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-espresso">Products</h1>
          <p className="text-stone-500 text-sm mt-1">{products.length} products total</p>
        </div>
        <div className="flex items-center gap-3">
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleExcelImport(f); }}
          />
          <button onClick={downloadProductTemplate} className="btn-secondary flex items-center gap-2" title="Blank spreadsheet with the right columns">
            <FileSpreadsheet className="h-4 w-4" />
            Template
          </button>
          <button onClick={() => exportProductsToExcel(products as unknown as Record<string, unknown>[])} className="btn-secondary flex items-center gap-2">
            <Download className="h-4 w-4" />
            Export Excel
          </button>
          <button onClick={() => excelInputRef.current?.click()} disabled={isImportingExcel} className="btn-secondary flex items-center gap-2 disabled:opacity-60">
            {isImportingExcel ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Import Excel
          </button>
          <button onClick={openBulkUpload} className="btn-secondary flex items-center gap-2">
            <UploadCloud className="h-4 w-4" />
            Bulk Upload Images
          </button>
          <button onClick={openCreateModal} className="btn-primary flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>
      </div>

      {importError && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{importError}</div>
      )}
      {importMessage && (
        <div className="mb-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-3">{importMessage}</div>
      )}

      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
        <input
          type="text"
          placeholder="Search products..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 input-field"
        />
      </div>

      {/* Products Table — wide, with every inventory detail field as its own
          column. Scroll horizontally (or use the arrows) to see them all. */}
      <div className="bg-white rounded-2xl shadow-soft border border-stone-200/70 overflow-hidden">
        <div className="flex items-center justify-between px-4 pt-3">
          <p className="text-xs text-stone-400">Scroll sideways to see all product details</p>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => scrollTable(-1)}
              aria-label="Scroll table left"
              className="w-7 h-7 rounded-full border border-stone-200 flex items-center justify-center text-stone-500 hover:border-primary-300 hover:text-primary-700 transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => scrollTable(1)}
              aria-label="Scroll table right"
              className="w-7 h-7 rounded-full border border-stone-200 flex items-center justify-center text-stone-500 hover:border-primary-300 hover:text-primary-700 transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div ref={tableScrollRef} className="overflow-x-auto">
        <table className="w-full min-w-[2400px]">
          <thead className="bg-stone-50 border-b border-stone-200">
            <tr>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase">Actions</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">SKU / Barcode</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase">Product</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Type</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Brand</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Item Type</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Model</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Subcategory</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Color</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Size</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Dimension</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Leather / Hardware</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Stamp</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Authenticated</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">SRP</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Discounted</th>
              {canSeeCost && <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Cost</th>}
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Stock / ETA</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Condition</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-stone-500 uppercase whitespace-nowrap">Inclusions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 20 }).map((_, j) => (
                    <td key={j} className="px-6 py-4">
                      <div className="h-4 bg-stone-200 rounded animate-pulse" />
                    </td>
                  ))}
                </tr>
              ))
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={20} className="px-6 py-12 text-center text-stone-500">
                  <Package className="h-8 w-8 mx-auto mb-2 text-stone-300" />
                  <p>No products found</p>
                </td>
              </tr>
            ) : (
              products.map((product) => {
                const typeMeta = TYPE_META[product.type ?? 'ONHAND'];
                return (
                  <tr key={product.id} className="hover:bg-stone-50/60 group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditModal(product)}
                          className="p-1.5 text-stone-400 hover:text-primary-600 hover:bg-primary-50 rounded-xl transition-colors"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(product.id, product.name)}
                          className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <ProductBarcode sku={product.sku} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-stone-100 rounded-xl overflow-hidden flex-shrink-0">
                          {product.imageUrl ? (
                            <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Package className="h-4 w-4 text-stone-300" />
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-espresso text-sm whitespace-nowrap">{product.name}</p>
                          {product.description && (
                            <p className="text-xs text-stone-500 truncate max-w-40">{product.description}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${typeMeta.bg} ${typeMeta.color}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${typeMeta.dot}`} />
                        {typeMeta.label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.category || '—'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.itemType || '—'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.model || '—'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.subcategory || '—'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.color || '—'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.size || '—'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.dimension || '—'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.hardware || '—'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.stamp || '—'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                        product.authenticated ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-500'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${product.authenticated ? 'bg-emerald-500' : 'bg-stone-400'}`} />
                        {product.authenticated ? 'Yes' : 'No'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-semibold text-sm text-espresso whitespace-nowrap">
                        {formatCurrency(product.srp != null && product.srp > product.price ? product.srp : product.price)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {product.srp != null && product.srp > product.price ? (
                        <span className="font-semibold text-sm text-red-600 whitespace-nowrap">{formatCurrency(product.price)}</span>
                      ) : (
                        <span className="text-sm text-stone-400">—</span>
                      )}
                    </td>
                    {canSeeCost && (
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.costPrice != null ? formatCurrency(product.costPrice) : '—'}</span>
                    </td>
                    )}
                    <td className="px-6 py-4">
                      {product.type === 'PASABUY' ? (
                        <div className="text-xs text-plum-700 space-y-0.5 whitespace-nowrap">
                          {product.etaStart && product.etaEnd ? (
                            <>
                              <p className="font-medium">
                                {new Date(product.etaStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                {' – '}
                                {new Date(product.etaEnd).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                              </p>
                            </>
                          ) : (
                            <span className="text-stone-400 italic">No ETA set</span>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          <span className={`badge text-xs ${
                            product.stock === 0
                              ? 'bg-red-100 text-red-700'
                              : product.stock < 5
                              ? 'bg-orange-100 text-orange-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}>
                            {product.stock} in stock
                          </span>
                          {product.reserved > 0 && (
                            <span className="text-xs text-stone-400">({product.reserved} reserved)</span>
                          )}
                          {product.stock < 5 && product.stock > 0 && (
                            <AlertTriangle className="h-3 w-3 text-orange-400" />
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.condition || '—'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-stone-600 whitespace-nowrap">{product.inclusions || '—'}</span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
      </div>

      {/* Step 1 — Type Picker Modal */}
      {modalStep === 'type' && (
        <div className="fixed inset-0 bg-espresso/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-warm w-full max-w-md max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-stone-100">
              <h2 className="text-lg font-display font-semibold text-espresso">Add New Product</h2>
              <p className="text-sm text-stone-500 mt-1">First, choose the product type</p>
            </div>
            <div className="p-6 space-y-3 overflow-y-auto">
              <button
                onClick={() => { setSelectedType('ONHAND'); setModalStep('form'); }}
                className="w-full flex items-center gap-4 p-4 border-2 border-stone-200 hover:border-emerald-400 hover:bg-emerald-50 rounded-xl transition-all text-left group"
              >
                <div className="w-12 h-12 bg-emerald-100 group-hover:bg-emerald-200 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors">
                  <ShoppingBag className="h-6 w-6 text-emerald-600" />
                </div>
                <div>
                  <p className="font-semibold text-espresso">On Hand</p>
                  <p className="text-sm text-stone-500 mt-0.5">Product is physically in stock and ready to ship</p>
                </div>
              </button>

              <button
                onClick={() => { setSelectedType('PASABUY'); setModalStep('form'); }}
                className="w-full flex items-center gap-4 p-4 border-2 border-stone-200 hover:border-plum-400 hover:bg-plum-50 rounded-xl transition-all text-left group"
              >
                <div className="w-12 h-12 bg-plum-100 group-hover:bg-plum-200 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors">
                  <Truck className="h-6 w-6 text-plum-600" />
                </div>
                <div>
                  <p className="font-semibold text-espresso">Personal Shopping</p>
                  <p className="text-sm text-stone-500 mt-0.5">Product sourced on request — order before we buy</p>
                </div>
              </button>
            </div>
            <div className="px-6 pb-6 flex-shrink-0">
              <button
                onClick={() => setModalStep('closed')}
                className="w-full btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 2 — Product Form Modal */}
      {modalStep === 'form' && (
        <div className="fixed inset-0 bg-espresso/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-warm w-full max-w-lg max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-stone-100">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                  selectedType === 'PASABUY' ? 'bg-plum-100' : 'bg-emerald-100'
                }`}>
                  {selectedType === 'PASABUY'
                    ? <Truck className="h-4 w-4 text-plum-600" />
                    : <ShoppingBag className="h-4 w-4 text-emerald-600" />}
                </div>
                <div>
                  <h2 className="text-lg font-display font-semibold text-espresso">
                    {editingProduct ? 'Edit Product' : 'Add New Product'}
                  </h2>
                  <p className={`text-xs font-medium ${selectedType === 'PASABUY' ? 'text-plum-600' : 'text-emerald-600'}`}>
                    {TYPE_META[selectedType].label}
                  </p>
                </div>
              </div>
            </div>
            <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {error && (
                <div className="p-3 bg-red-50 text-red-700 rounded-xl text-sm">{error}</div>
              )}

              {/* Type toggle (visible when editing) */}
              {editingProduct && (
                <div>
                  <label className="label">Product Type</label>
                  <div className="flex gap-2">
                    {(['ONHAND', 'PASABUY'] as ProductType[]).map(t => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setSelectedType(t)}
                        className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl border-2 text-sm font-medium transition-all ${
                          selectedType === t
                            ? t === 'PASABUY'
                              ? 'border-plum-400 bg-plum-50 text-plum-700'
                              : 'border-emerald-400 bg-emerald-50 text-emerald-700'
                            : 'border-stone-200 text-stone-500 hover:border-stone-300'
                        }`}
                      >
                        {t === 'PASABUY' ? <Truck className="h-3.5 w-3.5" /> : <ShoppingBag className="h-3.5 w-3.5" />}
                        {TYPE_META[t].label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {editingProduct?.sku && (
                <div className="flex items-center justify-between p-3 bg-stone-50 rounded-xl border border-stone-200">
                  <div>
                    <p className="text-[11px] uppercase tracking-widest text-stone-400">SKU</p>
                    <p className="text-sm font-mono font-semibold text-espresso">{editingProduct.sku}</p>
                  </div>
                  <ProductBarcode sku={editingProduct.sku} />
                </div>
              )}

              <div>
                <label className="label">Product Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="input-field"
                />
              </div>
              <div className={`grid items-end gap-4 ${canSeeCost ? 'grid-cols-3' : 'grid-cols-2'}`}>
                <div>
                  <label className="label whitespace-nowrap text-sm">SRP (original) *</label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0"
                    value={formData.srp}
                    onChange={(e) => setFormData({ ...formData, srp: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label whitespace-nowrap text-sm">Discounted Price</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="input-field"
                    placeholder="Optional"
                  />
                </div>
                  {canSeeCost && (
                <div>
                  <label className="label whitespace-nowrap text-sm">Cost Price</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="internal only"
                    value={formData.costPrice}
                    onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })}
                    className="input-field"
                  />
                </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Stock Quantity</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Brand</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="input-field"
                  >
                    <option value="">Select brand</option>
                    {categories.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="label">Item Type</label>
                    <button
                      type="button"
                      onClick={() => setShowAddItemType((v) => !v)}
                      className="text-xs text-primary-600 hover:text-primary-800 font-medium"
                    >
                      {showAddItemType ? 'Cancel' : '+ Add new'}
                    </button>
                  </div>
                  {showAddItemType ? (
                    <div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newItemType}
                          onChange={(e) => { setNewItemType(e.target.value); setItemTypeError(''); }}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddItemType(); } }}
                          placeholder="e.g. Jewelries"
                          className="input-field"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={handleAddItemType}
                          disabled={isAddingItemType || !newItemType.trim()}
                          className="flex-shrink-0 px-4 rounded-xl bg-espresso text-cream text-sm font-medium hover:bg-primary-800 disabled:opacity-50 transition-colors"
                        >
                          Add
                        </button>
                      </div>
                      {itemTypeError && <p className="text-red-500 text-xs mt-1">{itemTypeError}</p>}
                    </div>
                  ) : (
                    <select
                      value={formData.itemType}
                      onChange={(e) => setFormData({ ...formData, itemType: e.target.value })}
                      className="input-field"
                    >
                      <option value="">Select type</option>
                      {itemTypes.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Inventory details — from the master inventory sheet */}
              <div className="pt-3 border-t border-stone-100 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-stone-400">Inventory Details</p>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Model</label>
                    <input
                      type="text"
                      value={formData.model}
                      onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label">Subcategory</label>
                    <input
                      type="text"
                      placeholder="e.g. Flap Bag, Tote Bag"
                      value={formData.subcategory}
                      onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Color</label>
                    <input
                      type="text"
                      value={formData.color}
                      onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label">Size</label>
                    <input
                      type="text"
                      value={formData.size}
                      onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>

                <div>
                  <label className="label">Dimension</label>
                  <input
                    type="text"
                    placeholder="e.g. L - 12cm, H - 13cm, W - 8cm"
                    value={formData.dimension}
                    onChange={(e) => setFormData({ ...formData, dimension: e.target.value })}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label">Leather / Hardware</label>
                  <input
                    type="text"
                    value={formData.hardware}
                    onChange={(e) => setFormData({ ...formData, hardware: e.target.value })}
                    className="input-field"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Stamp</label>
                    <input
                      type="text"
                      placeholder="serial / date code"
                      value={formData.stamp}
                      onChange={(e) => setFormData({ ...formData, stamp: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>

                <div>
                  <label className="label">Condition</label>
                  <input
                    type="text"
                    list="condition-options"
                    placeholder="e.g. Excellent, Very Good, Good"
                    value={formData.condition}
                    onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
                    className="input-field"
                  />
                  <datalist id="condition-options">
                    <option value="Brand New" />
                    <option value="Like New" />
                    <option value="Excellent" />
                    <option value="Very Good" />
                    <option value="Good" />
                    <option value="Fair" />
                  </datalist>
                </div>

                <div>
                  <label className="label">Inclusions</label>
                  <input
                    type="text"
                    placeholder="e.g. Box & Dust Bag, Authenticity Card"
                    value={formData.inclusions}
                    onChange={(e) => setFormData({ ...formData, inclusions: e.target.value })}
                    className="input-field"
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.authenticated}
                    onChange={(e) => setFormData({ ...formData, authenticated: e.target.checked })}
                    className="rounded border-stone-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-sm text-espresso/70">Entrupy / authentication verified</span>
                </label>
              </div>

              {/* ETA — Pasabuy only */}
              {selectedType === 'PASABUY' && (
                <div className="bg-plum-50 border border-plum-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-plum-700 text-sm font-semibold">
                    <Truck className="h-4 w-4" />
                    Expected Time of Arrival (ETA)
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label text-plum-700">ETA From</label>
                      <input
                        type="date"
                        value={formData.etaStart}
                        onChange={(e) => setFormData({ ...formData, etaStart: e.target.value })}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label text-plum-700">ETA To</label>
                      <input
                        type="date"
                        value={formData.etaEnd}
                        min={formData.etaStart || undefined}
                        onChange={(e) => setFormData({ ...formData, etaEnd: e.target.value })}
                        className="input-field"
                      />
                    </div>
                  </div>
                  {formData.etaStart && formData.etaEnd && (
                    <p className="text-xs text-plum-600">
                      Customers will see: arriving{' '}
                      <span className="font-medium">
                        {new Date(formData.etaStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        {' – '}
                        {new Date(formData.etaEnd).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="label">Product Image</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleImageUpload(f); e.target.value = ''; }}
                />
                {isUploadingImage ? (
                  <div className="flex flex-col items-center justify-center h-36 border-2 border-dashed border-stone-200 rounded-xl">
                    <Loader2 className="h-5 w-5 text-primary-500 mb-2 animate-spin" />
                    <p className="text-sm text-stone-400">Uploading image…</p>
                  </div>
                ) : formData.imageUrl ? (
                  <div className="relative inline-block w-full">
                    <img
                      src={formData.imageUrl}
                      alt="Preview"
                      className="w-full h-40 object-cover rounded-xl border border-stone-200"
                    />
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, imageUrl: '' }))}
                      className="absolute top-2 right-2 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-2 flex items-center gap-1.5 text-xs text-primary-600 hover:text-primary-800"
                    >
                      <Upload className="h-3 w-3" /> Replace image
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) handleImageUpload(f); }}
                    className="flex flex-col items-center justify-center h-36 border-2 border-dashed border-stone-200 rounded-xl cursor-pointer hover:border-primary-400 hover:bg-primary-50 transition-all"
                  >
                    <Upload className="h-6 w-6 text-stone-300 mb-2" />
                    <p className="text-sm text-stone-400">Click or drag & drop to upload</p>
                    <p className="text-xs text-stone-300 mt-1">PNG, JPG, WEBP</p>
                  </div>
                )}
              </div>

              <div>
                <label className="label">Gallery Images</label>
                <p className="text-xs text-stone-400 mb-2">
                  Shown as a thumbnail gallery on the product page when a customer views this item. The shop listing
                  always shows only the main image above.
                </p>
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={e => {
                    const files = Array.from(e.target.files || []);
                    files.forEach(handleGalleryImageUpload);
                    e.target.value = '';
                  }}
                />
                {(formData.images.length > 0 || uploadingGalleryCount > 0) && (
                  <div className="grid grid-cols-4 gap-2 mb-2">
                    {formData.images.map((url, i) => (
                      <div key={i} className="relative aspect-square">
                        <img src={url} alt={`Gallery ${i + 1}`} className="w-full h-full object-cover rounded-lg border border-stone-200" />
                        <button
                          type="button"
                          onClick={() => removeGalleryImage(i)}
                          className="absolute top-1 right-1 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center transition-colors"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    {Array.from({ length: uploadingGalleryCount }).map((_, i) => (
                      <div key={`uploading-${i}`} className="aspect-square rounded-lg border border-stone-200 bg-stone-50 flex items-center justify-center">
                        <Loader2 className="h-4 w-4 text-primary-500 animate-spin" />
                      </div>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 border-dashed border-stone-200 text-sm text-espresso/70 hover:border-primary-300 hover:text-primary-700 transition-colors"
                >
                  <Upload className="h-3.5 w-3.5" /> Add Gallery Images
                </button>
              </div>
              </div>
              <div className="flex gap-3 p-6 pt-4 border-t border-stone-100 flex-shrink-0">
                <button type="submit" disabled={isSaving || isUploadingImage || uploadingGalleryCount > 0} className="btn-primary flex-1">
                  {isSaving ? 'Saving...' : isUploadingImage || uploadingGalleryCount > 0 ? 'Uploading image…' : editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
                <button
                  type="button"
                  onClick={() => setModalStep('closed')}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Upload Images Modal */}
      {showBulkUpload && (
        <div className="fixed inset-0 bg-espresso/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-warm w-full max-w-lg max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-stone-100">
              <h2 className="text-lg font-display font-semibold text-espresso">Bulk Upload Images</h2>
              <button onClick={() => setShowBulkUpload(false)} className="p-1.5 hover:bg-stone-100 rounded-xl text-stone-400 hover:text-stone-600 transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              <p className="text-sm text-stone-500">
                Pick a product and select as many photos as you like. They&apos;ll upload in the
                background — you can close this and keep working anywhere in the admin panel while
                it finishes.
              </p>

              <div>
                <label className="label">Target Product</label>
                {bulkTargetId ? (
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-primary-200 bg-primary-50">
                    <span className="text-sm font-medium text-espresso">
                      {products.find(p => p.id === bulkTargetId)?.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setBulkTargetId('')}
                      className="text-xs text-primary-700 hover:underline"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <>
                    <input
                      type="text"
                      placeholder="Search products to target..."
                      value={bulkProductSearch}
                      onChange={e => setBulkProductSearch(e.target.value)}
                      className="input-field mb-2"
                    />
                    <div className="max-h-40 overflow-y-auto border border-stone-200 rounded-xl divide-y divide-stone-100">
                      {bulkFilteredProducts.length === 0 ? (
                        <p className="text-sm text-stone-400 text-center py-4">No products found</p>
                      ) : (
                        bulkFilteredProducts.map(p => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setBulkTargetId(p.id)}
                            className="w-full text-left px-3 py-2 text-sm text-espresso hover:bg-primary-50 transition-colors"
                          >
                            {p.name}
                          </button>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>

              <div>
                <label className="label">Photos</label>
                <input
                  ref={bulkFileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={e => { addBulkFiles(e.target.files); e.target.value = ''; }}
                />
                <div
                  onClick={() => bulkFileInputRef.current?.click()}
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => { e.preventDefault(); addBulkFiles(e.dataTransfer.files); }}
                  className="flex flex-col items-center justify-center h-28 border-2 border-dashed border-stone-200 rounded-xl cursor-pointer hover:border-primary-400 hover:bg-primary-50 transition-all"
                >
                  <UploadCloud className="h-6 w-6 text-stone-300 mb-2" />
                  <p className="text-sm text-stone-400">Click or drag & drop — select multiple</p>
                </div>

                {bulkFiles.length > 0 && (
                  <div className="mt-3 max-h-40 overflow-y-auto space-y-1.5">
                    {bulkFiles.map((f, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-xs bg-stone-50 rounded-lg px-3 py-1.5">
                        <span className="truncate text-stone-600">{f.name}</span>
                        <button type="button" onClick={() => removeBulkFile(i)} className="text-stone-400 hover:text-red-600 flex-shrink-0">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {bulkFiles.length > 0 && (
                  <p className="text-xs text-stone-400 mt-2">{bulkFiles.length} photo{bulkFiles.length === 1 ? '' : 's'} selected</p>
                )}
              </div>
            </div>

            <div className="flex gap-3 p-6 pt-4 border-t border-stone-100 flex-shrink-0">
              <button
                type="button"
                onClick={startBulkUpload}
                disabled={!bulkTargetId || bulkFiles.length === 0}
                className="btn-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Start Upload
              </button>
              <button type="button" onClick={() => setShowBulkUpload(false)} className="btn-secondary flex-1">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
