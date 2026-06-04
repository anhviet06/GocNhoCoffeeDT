import { useCallback, useEffect, useMemo, useState } from 'react';
import {
   Eye,
   EyeOff,
   Image as ImageIcon,
   Pencil,
   Plus,
   Save,
   Search,
   Tag,
   Trash2,
   X,
} from 'lucide-react';
import type {
   Category,
   CreateProductInput,
   ProductWithCategory,
   UpdateProductInput,
} from '../shared/types';
import { fmtVND, isError, removeDiacritics } from '../utils';
import { dialog } from '../components/Dialog';

type ProductTab = 'active' | 'hidden';

export default function Menu() {
   const [allCategories, setAllCategories] = useState<Category[]>([]);
   const [activeCategories, setActiveCategories] = useState<Category[]>([]);
   const [activeProducts, setActiveProducts] = useState<ProductWithCategory[]>([]);
   const [hiddenProducts, setHiddenProducts] = useState<ProductWithCategory[]>([]);
   const [tab, setTab] = useState<ProductTab>('active');
   const [categoryFilter, setCategoryFilter] = useState<number | 'all'>('all');
   const [search, setSearch] = useState('');
   const [editingProduct, setEditingProduct] = useState<ProductWithCategory | null>(null);
   const [creatingProduct, setCreatingProduct] = useState(false);
   const [addingCategory, setAddingCategory] = useState(false);
   const [newCategoryName, setNewCategoryName] = useState('');
   const [error, setError] = useState<string | null>(null);
   const [notice, setNotice] = useState<string | null>(null);

   const reload = useCallback(async () => {
      const [allCatsRes, activeCatsRes, productsRes, hiddenRes] = await Promise.all([
         window.api.listAllCategories(),
         window.api.listCategories(),
         window.api.listProducts(),
         window.api.listHiddenProducts(),
      ]);

      if (isError(allCatsRes)) return setError(allCatsRes.error);
      if (isError(activeCatsRes)) return setError(activeCatsRes.error);
      if (isError(productsRes)) return setError(productsRes.error);
      if (isError(hiddenRes)) return setError(hiddenRes.error);

      setAllCategories(allCatsRes);
      setActiveCategories(activeCatsRes);
      setActiveProducts(productsRes);
      setHiddenProducts(hiddenRes);
      setError(null);
   }, []);

   useEffect(() => {
      reload();
   }, [reload]);

   const products = tab === 'active' ? activeProducts : hiddenProducts;
   const filteredProducts = useMemo(() => {
      let list = products;
      if (categoryFilter !== 'all') {
         list = list.filter((p) => p.category_id === categoryFilter);
      }
      if (search.trim()) {
         const q = removeDiacritics(search.toLowerCase().trim());
         list = list.filter((p) => removeDiacritics(p.name.toLowerCase()).includes(q));
      }
      return list;
   }, [products, categoryFilter, search]);

   const createCategory = async () => {
      const name = newCategoryName.trim();
      if (!name) return;
      const r = await window.api.createCategory({ name });
      if (isError(r)) {
         setError(r.error);
         return;
      }
      setNewCategoryName('');
      setAddingCategory(false);
      await reload();
   };

   const renameCategory = async (category: Category) => {
      const raw = await dialog.prompt({
         title: 'Đổi tên danh mục',
         message: 'Nhập tên danh mục mới:',
         defaultValue: category.name,
         confirmText: 'Lưu',
      });
      const name = raw?.trim();
      if (!name || name === category.name) return;
      const r = await window.api.renameCategory(category.id, name);
      if (isError(r)) setError(r.error);
      else await reload();
   };

   const hideCategory = async (category: Category) => {
      const ok = await dialog.confirm({
         title: 'Ẩn danh mục',
         message:
            'Ẩn danh mục này? Tất cả sản phẩm trong danh mục sẽ không hiện trong menu picker.',
         tone: 'warning',
         confirmText: 'Ẩn',
      });
      if (!ok) return;
      const r = await window.api.hideCategory(category.id);
      if (isError(r)) setError(r.error);
      else await reload();
   };

   const restoreCategory = async (category: Category) => {
      const r = await window.api.restoreCategory(category.id);
      if (isError(r)) setError(r.error);
      else await reload();
   };

   const toggleProduct = async (product: ProductWithCategory) => {
      const r =
         tab === 'active'
            ? await window.api.hideProduct(product.id)
            : await window.api.restoreProduct(product.id);
      if (isError(r)) {
         setError(r.error);
         return;
      }
      await reload();
   };

   const hardDeleteProduct = async (product: ProductWithCategory) => {
      const ok = await dialog.confirm({
         title: 'Xóa vĩnh viễn sản phẩm',
         message:
            `Xóa hẳn "${product.name}" khỏi DB?\n\n` +
            'Không khôi phục được. Nếu sản phẩm đã từng có trong HĐ / nhập / điều chỉnh thì sẽ bị block — hãy "Dọn sạch để ship" trước.',
         tone: 'danger',
         confirmText: 'Xóa vĩnh viễn',
      });
      if (!ok) return;
      const r = await window.api.hardDeleteProduct(product.id);
      if (isError(r)) {
         setError(r.error);
         return;
      }
      if (!r.success) {
         setError(r.error ?? 'Không xóa được.');
         return;
      }
      setError(null);
      await reload();
   };

   const hardDeleteCategory = async (category: Category) => {
      const ok = await dialog.confirm({
         title: 'Xóa vĩnh viễn danh mục',
         message:
            `Xóa hẳn danh mục "${category.name}"?\n\n` +
            'Chỉ xóa được khi không còn sản phẩm nào thuộc danh mục.',
         tone: 'danger',
         confirmText: 'Xóa vĩnh viễn',
      });
      if (!ok) return;
      const r = await window.api.hardDeleteCategory(category.id);
      if (isError(r)) {
         setError(r.error);
         return;
      }
      if (!r.success) {
         setError(r.error ?? 'Không xóa được.');
         return;
      }
      setError(null);
      await reload();
   };

   const onProductSaved = async (priceChanged: boolean) => {
      setCreatingProduct(false);
      setEditingProduct(null);
      setNotice(
         priceChanged
            ? 'Giá đã đổi sẽ áp ngay vào các đơn Pending có món này.'
            : 'Đã lưu thay đổi.'
      );
      await reload();
   };

   return (
      <div className="p-6 space-y-5">
         <div className="flex items-end justify-between">
            <div>
               <h1 className="text-3xl font-bold text-[#1F1610]">Menu</h1>
               <p className="text-sm text-[#7A6F65]">Quản lý sản phẩm và danh mục</p>
            </div>
            <button
               onClick={() => setCreatingProduct(true)}
               className="px-4 py-2 rounded-lg bg-[#4A2E1E] hover:bg-[#5C3924] text-white text-sm font-medium flex items-center gap-2"
            >
               <Plus className="w-4 h-4" /> Thêm sản phẩm
            </button>
         </div>

         {error && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
               {error}
            </div>
         )}
         {notice && (
            <div className="px-3 py-2 rounded-lg bg-[#FAF0E6] border border-[#E8D9C4] text-sm text-[#5A3D27] flex items-center justify-between">
               <span>{notice}</span>
               <button onClick={() => setNotice(null)} className="p-1 hover:bg-white rounded">
                  <X className="w-3.5 h-3.5" />
               </button>
            </div>
         )}

         <section className="bg-white rounded-xl border border-[#E8E4DC] p-4 space-y-3">
            <div className="flex items-center justify-between">
               <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#5A3D27]" />
                  <h2 className="text-sm font-semibold text-[#1F1610]">Danh mục</h2>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#F3EEE6] text-[#7A6F65]">
                     {allCategories.length}
                  </span>
               </div>
               <button
                  onClick={() => setAddingCategory(true)}
                  className="px-3 py-1.5 rounded-lg border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] text-xs font-medium flex items-center gap-1.5"
               >
                  <Plus className="w-3.5 h-3.5" /> Thêm danh mục
               </button>
            </div>

            {addingCategory && (
               <div className="flex items-center gap-2">
                  <input
                     value={newCategoryName}
                     onChange={(e) => setNewCategoryName(e.target.value)}
                     onKeyDown={(e) => {
                        if (e.key === 'Enter') createCategory();
                        if (e.key === 'Escape') setAddingCategory(false);
                     }}
                     autoFocus
                     placeholder="Tên danh mục"
                     className="w-72 px-3 py-2 text-sm border border-[#E8E4DC] rounded-lg focus:outline-none focus:border-[#5A3D27]"
                  />
                  <button
                     onClick={createCategory}
                     className="px-3 py-2 rounded-lg bg-[#4A2E1E] text-white text-xs font-medium flex items-center gap-1.5"
                  >
                     <Save className="w-3.5 h-3.5" /> Lưu
                  </button>
                  <button
                     onClick={() => setAddingCategory(false)}
                     className="px-3 py-2 rounded-lg border border-[#E8E4DC] text-xs text-[#7A6F65] hover:bg-[#F3EEE6]"
                  >
                     Hủy
                  </button>
               </div>
            )}

            <div className="flex flex-wrap gap-2">
               {allCategories.map((c) => (
                  <div
                     key={c.id}
                     className={`group flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs ${
                        c.is_hidden
                           ? 'bg-slate-50 border-slate-200 text-slate-500'
                           : 'bg-[#FAF7F2] border-[#E8E4DC] text-[#1F1610]'
                     }`}
                  >
                     <span className="font-medium">{c.name}</span>
                     {c.is_hidden ? (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
                           ẩn
                        </span>
                     ) : null}
                     <button
                        title="Sửa tên"
                        onClick={() => renameCategory(c)}
                        className="p-0.5 rounded hover:bg-white"
                     >
                        <Pencil className="w-3 h-3" />
                     </button>
                     {c.is_hidden ? (
                        <button
                           title="Khôi phục"
                           onClick={() => restoreCategory(c)}
                           className="p-0.5 rounded hover:bg-white"
                        >
                           <Eye className="w-3 h-3" />
                        </button>
                     ) : (
                        <button
                           title="Ẩn"
                           onClick={() => hideCategory(c)}
                           className="p-0.5 rounded hover:bg-white"
                        >
                           <EyeOff className="w-3 h-3" />
                        </button>
                     )}
                     <button
                        title="Xóa vĩnh viễn"
                        onClick={() => hardDeleteCategory(c)}
                        className="p-0.5 rounded text-red-600 hover:bg-red-50"
                     >
                        <Trash2 className="w-3 h-3" />
                     </button>
                  </div>
               ))}
            </div>
         </section>

         <section className="space-y-3">
            <div className="flex items-center justify-between">
               <div>
                  <h2 className="text-lg font-semibold text-[#1F1610]">Sản phẩm</h2>
                  <p className="text-xs text-[#7A6F65]">{filteredProducts.length} sản phẩm</p>
               </div>
               <div className="flex items-center gap-2">
                  <button
                     onClick={() => setTab('active')}
                     className={`px-3 py-2 rounded-lg text-xs font-medium border ${
                        tab === 'active'
                           ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
                           : 'bg-white text-[#1F1610] border-[#E8E4DC] hover:bg-[#F3EEE6]'
                     }`}
                  >
                     Đang hoạt động
                  </button>
                  <button
                     onClick={() => setTab('hidden')}
                     className={`px-3 py-2 rounded-lg text-xs font-medium border ${
                        tab === 'hidden'
                           ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
                           : 'bg-white text-[#1F1610] border-[#E8E4DC] hover:bg-[#F3EEE6]'
                     }`}
                  >
                     Đã ẩn
                  </button>
               </div>
            </div>

            <div className="flex items-center gap-3">
               <div className="relative w-80">
                  <Search className="w-4 h-4 text-[#7A6F65] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                     value={search}
                     onChange={(e) => setSearch(e.target.value)}
                     placeholder="Tìm sản phẩm..."
                     className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E8E4DC] rounded-lg focus:outline-none focus:border-[#5A3D27]"
                  />
               </div>
               <div className="flex-1 flex gap-1 flex-wrap">
                  <FilterChip
                     active={categoryFilter === 'all'}
                     label="Tất cả"
                     onClick={() => setCategoryFilter('all')}
                  />
                  {allCategories.map((c) => (
                     <FilterChip
                        key={c.id}
                        active={categoryFilter === c.id}
                        label={c.name}
                        muted={!!c.is_hidden}
                        onClick={() => setCategoryFilter(c.id)}
                     />
                  ))}
               </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
               {filteredProducts.length === 0 && (
                  <div className="col-span-4 py-16 text-center text-sm text-[#A89684] bg-white border border-[#E8E4DC] rounded-xl">
                     Không có sản phẩm phù hợp
                  </div>
               )}
               {filteredProducts.map((product) => (
                  <ProductCard
                     key={product.id}
                     product={product}
                     hiddenTab={tab === 'hidden'}
                     onEdit={() => setEditingProduct(product)}
                     onToggle={() => toggleProduct(product)}
                     onDelete={() => hardDeleteProduct(product)}
                  />
               ))}
            </div>
         </section>

         {(creatingProduct || editingProduct) && (
            <ProductModal
               product={editingProduct}
               categories={activeCategories}
               onClose={() => {
                  setCreatingProduct(false);
                  setEditingProduct(null);
               }}
               onSaved={onProductSaved}
               onError={setError}
            />
         )}
      </div>
   );
}

function FilterChip({
   active,
   label,
   muted,
   onClick,
}: {
   active: boolean;
   label: string;
   muted?: boolean;
   onClick: () => void;
}) {
   return (
      <button
         onClick={onClick}
         className={`px-3 py-1 text-xs rounded-full border transition-colors ${
            active
               ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
               : muted
                 ? 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                 : 'bg-white text-[#1F1610] border-[#E8E4DC] hover:bg-[#F3EEE6]'
         }`}
      >
         {label}
      </button>
   );
}

function ProductCard({
   product,
   hiddenTab,
   onEdit,
   onToggle,
   onDelete,
}: {
   product: ProductWithCategory;
   hiddenTab: boolean;
   onEdit: () => void;
   onToggle: () => void;
   onDelete: () => void;
}) {
   return (
      <div
         onClick={onEdit}
         className="group bg-white rounded-xl border border-[#E8E4DC] overflow-hidden shadow-sm hover:border-[#5A3D27] transition-colors cursor-pointer"
      >
         <div className="relative aspect-[4/3] bg-[#F3EEE6]">
            <ProductImage filename={product.image_file} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors" />
            <div className="absolute right-2 top-2 hidden group-hover:flex gap-1">
               <button
                  onClick={(e) => {
                     e.stopPropagation();
                     onEdit();
                  }}
                  title="Sửa"
                  className="p-1.5 rounded-lg bg-white text-[#4A2E1E] shadow"
               >
                  <Pencil className="w-3.5 h-3.5" />
               </button>
               <button
                  onClick={(e) => {
                     e.stopPropagation();
                     onToggle();
                  }}
                  title={hiddenTab ? 'Khôi phục' : 'Ẩn'}
                  className="p-1.5 rounded-lg bg-white text-[#4A2E1E] shadow"
               >
                  {hiddenTab ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
               </button>
               <button
                  onClick={(e) => {
                     e.stopPropagation();
                     onDelete();
                  }}
                  title="Xóa vĩnh viễn"
                  className="p-1.5 rounded-lg bg-white text-red-600 shadow"
               >
                  <Trash2 className="w-3.5 h-3.5" />
               </button>
            </div>
         </div>
         <div className="p-3 space-y-2">
            <div>
               <div className="font-semibold text-sm text-[#1F1610] truncate">{product.name}</div>
               <div className="text-xs text-[#7A6F65] truncate">{product.category_name}</div>
            </div>
            <div className="flex items-center justify-between gap-2">
               <div className="font-semibold text-[#4A2E1E]">{fmtVND(product.price)}</div>
               {product.track_stock ? (
                  <span
                     className={`text-[10px] px-2 py-0.5 rounded ${
                        product.stock_qty < 5
                           ? 'bg-red-100 text-red-700'
                           : 'bg-emerald-100 text-emerald-700'
                     }`}
                  >
                     Tồn: {product.stock_qty}
                  </span>
               ) : null}
            </div>
         </div>
      </div>
   );
}

function ProductImage({ filename, className }: { filename: string | null; className?: string }) {
   const [dataUrl, setDataUrl] = useState<string | null>(null);

   useEffect(() => {
      let alive = true;
      if (!filename) {
         setDataUrl(null);
         return;
      }
      window.api.getProductImageDataUrl(filename).then((url) => {
         if (alive) setDataUrl(url);
      });
      return () => {
         alive = false;
      };
   }, [filename]);

   if (dataUrl) {
      return <img src={dataUrl} className={className} alt="" />;
   }

   return (
      <div className={`${className ?? ''} flex items-center justify-center text-[#A89684]`}>
         <ImageIcon className="w-8 h-8" strokeWidth={1.5} />
      </div>
   );
}

function ProductModal({
   product,
   categories,
   onClose,
   onSaved,
   onError,
}: {
   product: ProductWithCategory | null;
   categories: Category[];
   onClose: () => void;
   onSaved: (priceChanged: boolean) => void;
   onError: (msg: string | null) => void;
}) {
   const [name, setName] = useState(product?.name ?? '');
   const [categoryId, setCategoryId] = useState<number>(product?.category_id ?? categories[0]?.id ?? 0);
   const [priceText, setPriceText] = useState(product ? formatNumber(product.price) : '0');
   const [trackStock, setTrackStock] = useState(!!product?.track_stock);
   const [stockQty, setStockQty] = useState(product?.stock_qty ?? 0);
   const [imageFile, setImageFile] = useState<string | null>(product?.image_file ?? null);
   const [imagePreview, setImagePreview] = useState<string | null>(null);
   const [busy, setBusy] = useState(false);

   useEffect(() => {
      let alive = true;
      if (!imageFile) {
         setImagePreview(null);
         return;
      }
      window.api.getProductImageDataUrl(imageFile).then((url) => {
         if (alive) setImagePreview(url);
      });
      return () => {
         alive = false;
      };
   }, [imageFile]);

   const price = parseVnd(priceText);
   const validate = () => {
      if (!name.trim()) return 'Vui lòng nhập tên sản phẩm.';
      if (!categoryId) return 'Vui lòng chọn danh mục.';
      if (price < 0) return 'Giá phải lớn hơn hoặc bằng 0.';
      if (trackStock && stockQty < 0) return 'Tồn kho không được âm.';
      return null;
   };

   const input = (): CreateProductInput => ({
      name: name.trim(),
      category_id: categoryId,
      price,
      image_file: imageFile ?? undefined,
      track_stock: trackStock,
      stock_qty: trackStock ? stockQty : 0,
   });

   const save = async () => {
      const msg = validate();
      if (msg) {
         onError(msg);
         return null;
      }
      setBusy(true);
      try {
         if (product) {
            const update: UpdateProductInput = { id: product.id, ...input() };
            const r = await window.api.updateProduct(update);
            if (isError(r)) {
               onError(r.error);
               return null;
            }
            onSaved(price !== product.price);
            return r;
         }

         const r = await window.api.createProduct(input());
         if (isError(r)) {
            onError(r.error);
            return null;
         }
         onSaved(false);
         return r;
      } finally {
         setBusy(false);
      }
   };

   const uploadImage = async () => {
      const msg = validate();
      if (msg) {
         onError(msg);
         return;
      }
      setBusy(true);
      try {
         let productId: number;
         let priceChanged = false;
         let createdDuringUpload = false;

         if (!product) {
            const created = await window.api.createProduct({ ...input(), image_file: undefined });
            if (isError(created)) {
               onError(created.error);
               return;
            }
            productId = created.id;
            createdDuringUpload = true;
         } else {
            productId = product.id;
            const updated = await window.api.updateProduct({ id: productId, ...input() });
            if (isError(updated)) {
               onError(updated.error);
               return;
            }
            priceChanged = price !== product.price;
         }

         const picked = await window.api.uploadProductImage(productId);
         if (picked.error) {
            onError(picked.error);
            if (createdDuringUpload) onSaved(false);
            return;
         }
         if (picked.canceled || !picked.filename) {
            if (createdDuringUpload) onSaved(false);
            return;
         }

         const updatedImage = await window.api.updateProduct({
            id: productId,
            image_file: picked.filename,
         });
         if (isError(updatedImage)) {
            onError(updatedImage.error);
            return;
         }
         setImageFile(picked.filename);
         onSaved(priceChanged);
      } finally {
         setBusy(false);
      }
   };

   return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
         <div className="absolute inset-0 bg-black/30" onClick={onClose} />
         <div className="relative w-[560px] max-h-[90vh] overflow-y-auto bg-[#FAF7F2] rounded-xl shadow-2xl border border-[#E8E4DC]">
            <div className="bg-white border-b border-[#E8E4DC] px-5 py-4 flex items-center justify-between">
               <div>
                  <div className="text-lg font-semibold text-[#1F1610]">
                     {product ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}
                  </div>
                  <div className="text-xs text-[#7A6F65]">Tên, danh mục, giá và ảnh</div>
               </div>
               <button onClick={onClose} className="p-2 hover:bg-[#F3EEE6] rounded-lg">
                  <X className="w-5 h-5 text-[#7A6F65]" />
               </button>
            </div>

            <div className="p-5 space-y-4">
               <label className="block">
                  <span className="text-xs font-medium text-[#7A6F65]">Tên</span>
                  <input
                     value={name}
                     onChange={(e) => setName(e.target.value)}
                     className="mt-1 w-full px-3 py-2 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
                  />
               </label>

               <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                     <span className="text-xs font-medium text-[#7A6F65]">Danh mục</span>
                     <select
                        value={categoryId}
                        onChange={(e) => setCategoryId(Number(e.target.value))}
                        className="mt-1 w-full px-3 py-2 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
                     >
                        {categories.map((c) => (
                           <option key={c.id} value={c.id}>
                              {c.name}
                           </option>
                        ))}
                     </select>
                  </label>
                  <label className="block">
                     <span className="text-xs font-medium text-[#7A6F65]">Giá VND</span>
                     <input
                        value={priceText}
                        onChange={(e) => setPriceText(e.target.value)}
                        onBlur={() => setPriceText(formatNumber(price))}
                        inputMode="numeric"
                        className="mt-1 w-full px-3 py-2 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
                     />
                  </label>
               </div>

               <div className="bg-white rounded-xl border border-[#E8E4DC] p-3 space-y-3">
                  <label className="flex items-center gap-2 text-sm text-[#1F1610]">
                     <input
                        type="checkbox"
                        checked={trackStock}
                        onChange={(e) => setTrackStock(e.target.checked)}
                        className="accent-[#4A2E1E]"
                     />
                     Theo dõi tồn kho
                  </label>
                  {trackStock && (
                     <label className="block">
                        <span className="text-xs font-medium text-[#7A6F65]">Tồn ban đầu</span>
                        <input
                           type="number"
                           min={0}
                           value={stockQty}
                           onChange={(e) => setStockQty(Number(e.target.value))}
                           className="mt-1 w-full px-3 py-2 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
                        />
                     </label>
                  )}
               </div>

               <div className="bg-white rounded-xl border border-[#E8E4DC] p-3 flex items-center gap-3">
                  <div className="w-20 h-20 rounded-lg bg-[#F3EEE6] overflow-hidden flex items-center justify-center text-[#A89684]">
                     {imagePreview ? (
                        <img src={imagePreview} alt="" className="w-full h-full object-cover" />
                     ) : (
                        <ImageIcon className="w-7 h-7" />
                     )}
                  </div>
                  <div className="flex-1">
                     <div className="text-sm font-medium text-[#1F1610]">Ảnh sản phẩm</div>
                     <div className="text-xs text-[#7A6F65] mt-0.5">
                        Ảnh sẽ được resize tối đa 800x800 và lưu JPEG.
                     </div>
                  </div>
                  <button
                     onClick={uploadImage}
                     disabled={busy}
                     className="px-3 py-2 rounded-lg border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] text-xs font-medium disabled:opacity-50 flex items-center gap-1.5"
                  >
                     <ImageIcon className="w-3.5 h-3.5" />
                     {product ? 'Chọn ảnh' : 'Lưu rồi chọn ảnh'}
                  </button>
               </div>
            </div>

            <div className="bg-white border-t border-[#E8E4DC] px-5 py-4 flex justify-end gap-2">
               <button
                  onClick={onClose}
                  disabled={busy}
                  className="px-4 py-2 rounded-lg border border-[#E8E4DC] text-sm text-[#7A6F65] hover:bg-[#F3EEE6] disabled:opacity-50"
               >
                  Hủy
               </button>
               <button
                  onClick={save}
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-[#4A2E1E] hover:bg-[#5C3924] text-white text-sm font-medium disabled:opacity-50"
               >
                  Lưu
               </button>
            </div>
         </div>
      </div>
   );
}

function parseVnd(value: string): number {
   const n = Number(value.replace(/\D/g, ''));
   return Number.isFinite(n) ? n : 0;
}

function formatNumber(value: number): string {
   return Math.max(0, value).toLocaleString('vi-VN');
}
