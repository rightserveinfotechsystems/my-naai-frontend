import { useState, useEffect, useCallback, useRef } from "react";
import { API_BASE_URL, shopProductAPI, shopCategoryAPI } from "../services/communication";
import Layout from "../components/Layout.jsx";
import SearchInput from "../components/SearchInput.jsx";
import Pagination from "../components/Pagination.jsx";
import Loader from "../components/Loader.jsx";
import DeleteConfirmModal from "../components/DeleteConfirmModal.jsx";
import ShopProductModal from "../components/ShopProductModal.jsx";
import ShopCategoriesModal from "../components/ShopCategoriesModal.jsx";
import ShopBulkImportModal from "../components/ShopBulkImportModal.jsx";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { Package, Plus, Pencil, Trash2, Tags, Upload, X } from "lucide-react";

const GENDER_LABELS = { MALE: "Men", FEMALE: "Women", UNISEX: "Unisex" };

const money = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return `₹${num.toLocaleString("en-IN")}`;
};

const dateTime = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const ShopProducts = () => {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // mode: "single" | "bulk" | "all"
  const [deleteModal, setDeleteModal] = useState({ show: false, mode: "single", target: null });
  const [selectedIds, setSelectedIds] = useState([]);

  const [categories, setCategories] = useState([]);
  const [showCategories, setShowCategories] = useState(false);
  const [showBulk, setShowBulk] = useState(false);

  const selectAllRef = useRef(null);
  const navigate = useNavigate();

  const loadCategories = useCallback(async () => {
    const result = await shopCategoryAPI.list();
    if (result.success) setCategories(result.data?.categories || []);
  }, []);

  const fetchProducts = useCallback(async () => {
    try {
      setIsLoading(true);
      const result = await shopProductAPI.adminList({
        page: currentPage,
        searchString: debouncedSearch,
        category,
      });
      if (result.success) {
        setProducts(result.data?.products || []);
        setTotalPages(result.data?.pagination?.totalPages || 1);
        setTotalProducts(result.data?.pagination?.totalProducts || 0);
      } else {
        toast.error(result.message || "Failed to load shop products");
      }
    } catch {
      toast.error("Failed to load shop products");
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, debouncedSearch, category]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setCurrentPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, category]);

  useEffect(() => {
    setSelectedIds([]);
  }, [currentPage, debouncedSearch, category]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    const tab = localStorage.getItem("accessTab") ? JSON.parse(localStorage.getItem("accessTab")) : null;
    if (localStorage.getItem("role") === "distributor" || !(tab && tab?.includes("shopProducts"))) {
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  const pageIds = products.map((p) => p.productId);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
  const someOnPageSelected = pageIds.some((id) => selectedIds.includes(id)) && !allOnPageSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someOnPageSelected;
    }
  }, [someOnPageSelected]);

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const toggleSelectOne = (productId) => {
    setSelectedIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const categoryLabel = (id) => {
    if (!id) return "—";
    return categories.find((item) => item.id === id)?.label || id;
  };

  const handleConfirmDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      let result;
      if (deleteModal.mode === "all") {
        result = await shopProductAPI.removeAll();
      } else if (deleteModal.mode === "bulk") {
        result = await shopProductAPI.removeMany(selectedIds);
      } else {
        result = await shopProductAPI.remove(deleteModal.target.productId);
      }

      if (result.success) {
        if (deleteModal.mode === "all") {
          toast.success(result.message || "All products removed from the catalog");
          setSelectedIds([]);
          setCurrentPage(1);
        } else if (deleteModal.mode === "bulk") {
          toast.success(result.message || `${selectedIds.length} products removed from the catalog`);
          setSelectedIds([]);
        } else {
          toast.success("Product removed from the catalog");
          setSelectedIds((prev) => prev.filter((id) => id !== deleteModal.target.productId));
        }
        fetchProducts();
        loadCategories();
      } else {
        toast.error(result.message || "Delete failed");
      }
    } catch {
      toast.error("Delete failed");
    } finally {
      setIsDeleting(false);
      setDeleteModal({ show: false, mode: "single", target: null });
    }
  };

  const deleteModalText =
    deleteModal.mode === "all"
      ? `Delete all ${Number(totalProducts || products.length).toLocaleString("en-IN")} products from the catalog? Existing orders will keep their snapshots.`
      : deleteModal.mode === "bulk"
        ? `Delete ${selectedIds.length} selected ${selectedIds.length === 1 ? "product" : "products"} from the catalog?`
        : `Delete "${deleteModal.target?.productName || "this product"}" from the catalog?`;

  return (
    <Layout>
      <div
        className="page-content d-flex flex-column p-2 p-md-3"
        style={{ minHeight: "calc(100vh - 70px)", overflowX: "hidden", width: "100%" }}
      >
        {/* Top Control Bar */}
        <div
          className="card shadow-sm mb-3 bg-white border-0 flex-shrink-0 w-100"
          style={{ borderRadius: "12px", minWidth: 0 }}
        >
          <div className="card-body p-2 p-md-3">
            <div className="row g-2 g-md-3 align-items-center">
              <div className="col-12 col-md-6 col-lg-3" style={{ minWidth: 0 }}>
                <SearchInput value={search} onChange={setSearch} placeholder="Search catalog products..." />
              </div>

              <div className="col-12 col-md-6 col-lg-2" style={{ minWidth: 0 }}>
                <label className="visually-hidden" htmlFor="shop-product-category">
                  Category
                </label>
                <select
                  id="shop-product-category"
                  className="form-select form-select-sm"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  title="Filter by category — the same categories the shop shows"
                >
                  <option value="">All categories</option>
                  {categories.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                      {(item.productCount ?? 0) > 0 ? ` (${item.productCount})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-lg-7" style={{ minWidth: 0 }}>
                <div
                  className="d-flex flex-wrap align-items-center justify-content-start justify-content-lg-end gap-2"
                  style={{ flexDirection: "row" }}
                >
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger d-inline-flex align-items-center justify-content-center gap-1"
                    style={{ whiteSpace: "nowrap", flexDirection: "row" }}
                    onClick={() => setDeleteModal({ show: true, mode: "all", target: null })}
                    disabled={isLoading || totalProducts === 0 || isDeleting}
                    title="Delete all products from the catalog"
                  >
                    <Trash2 size={14} className="flex-shrink-0" />
                    <span>Delete All</span>
                  </button>

                  <button
                    type="button"
                    className="button22 d-inline-flex align-items-center justify-content-center gap-1"
                    style={{ whiteSpace: "nowrap", flexDirection: "row" }}
                    onClick={() => setShowBulk(true)}
                    title="Add products from a spreadsheet"
                  >
                    <Upload size={15} className="flex-shrink-0" />
                    <span>Bulk add</span>
                  </button>

                  <button
                    type="button"
                    className="button22 d-inline-flex align-items-center justify-content-center gap-1"
                    style={{ whiteSpace: "nowrap", flexDirection: "row" }}
                    onClick={() => setShowCategories(true)}
                    title="Manage the category list every surface reads"
                  >
                    <Tags size={15} className="flex-shrink-0" />
                    <span>Categories</span>
                  </button>

                  <button
                    type="button"
                    className="button23 d-inline-flex align-items-center justify-content-center gap-1"
                    style={{ whiteSpace: "nowrap", flexDirection: "row" }}
                    onClick={() => {
                      setEditingProduct(null);
                      setShowModal(true);
                    }}
                  >
                    <Plus size={15} className="flex-shrink-0" />
                    <span>Add Product</span>
                  </button>

                  <div className="d-flex align-items-center" style={{ overflowX: "auto", maxWidth: "100%" }}>
                    <Pagination
                      currentPage={currentPage}
                      totalPages={totalPages}
                      onPageChange={setCurrentPage}
                      size="sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content Body Container (NO overflowX: auto here so inner bars never collapse) */}
        <div
          className="flex-grow-1 p-2 p-md-3 shadow-sm border-0 bg-white w-100"
          style={{ borderRadius: "12px", minWidth: 0 }}
        >
          {isLoading ? (
            <div className="text-center py-5">
              <Loader size="sm" />
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-5 text-muted px-2">
              <Package size={40} className="mx-auto mb-2 opacity-25" />
              {category ? (
                <>
                  <p className="mb-1 fw-semibold text-body">No products in {categoryLabel(category)}</p>
                  <p className="mb-3 small">
                    The shop shows nothing for this category either. Move products into it, or pick another category.
                  </p>
                  <button
                    className="btn btn-sm btn-outline-secondary"
                    type="button"
                    onClick={() => setCategory("")}
                  >
                    Show all products
                  </button>
                </>
              ) : (
                <p className="mb-0">No catalog products yet. Add the first one so salons can buy from you.</p>
              )}
            </div>
          ) : (
            <>
              {/* Contextual Bulk Selection Bar */}
              {/* Contextual Bulk Selection Bar */}
              {selectedIds.length > 0 && (
                <div
                  className="px-3 py-2 mb-3 rounded-3 border border-danger-subtle bg-danger-subtle w-100"
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    minWidth: 0,
                    position: "relative",
                    zIndex: 1,
                  }}
                >
                  <div
                    className="small fw-semibold text-danger-emphasis"
                    style={{
                      whiteSpace: "nowrap",
                      flex: "1 1 auto",
                      minWidth: "fit-content",
                    }}
                  >
                    {selectedIds.length} {selectedIds.length === 1 ? "product" : "products"} selected
                  </div>

                  <div
                    style={{
                      display: "inline-flex",
                      flexDirection: "row",
                      flexWrap: "nowrap",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: "10px",
                      flex: "0 0 auto",
                      width: "auto",
                    }}
                  >
                    <button
                      type="button"
                      className="btn btn-sm btn-light border"
                      style={{
                        display: "inline-flex",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        whiteSpace: "nowrap",
                        flex: "0 0 auto",
                        width: "auto",
                        position: "static",
                        float: "none",
                        margin: 0,
                      }}
                      onClick={() => setSelectedIds([])}
                      disabled={isDeleting}
                    >
                      <X size={14} style={{ flexShrink: 0 }} />
                      <span>Clear</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      style={{
                        display: "inline-flex",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        whiteSpace: "nowrap",
                        flex: "0 0 auto",
                        width: "auto",
                        position: "static",
                        float: "none",
                        margin: 0,
                      }}
                      onClick={() => setDeleteModal({ show: true, mode: "bulk", target: null })}
                      disabled={isDeleting}
                    >
                      <Trash2 size={14} style={{ flexShrink: 0 }} />
                      <span>Delete Selected ({selectedIds.length})</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Summary & Filter Reset Row */}
              <div
                className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2"
                style={{ flexDirection: "row", minWidth: 0 }}
              >
                <div className="text-muted small">
                  {Number(totalProducts || products.length).toLocaleString("en-IN")}{" "}
                  {totalProducts === 1 ? "product" : "products"}
                  {category ? (
                    <>
                      {" "}
                      in <span className="fw-semibold text-body">{categoryLabel(category)}</span>
                    </>
                  ) : null}
                  {debouncedSearch ? <> matching “{debouncedSearch}”</> : null}
                </div>
                {(category || search) && (
                  <button
                    className="btn btn-sm btn-outline-secondary"
                    style={{ whiteSpace: "nowrap" }}
                    type="button"
                    onClick={() => {
                      setCategory("");
                      setSearch("");
                      setCurrentPage(1);
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>

              {/* Scrollable Table Only */}
              <div className="table-responsive w-100" style={{ WebkitOverflowScrolling: "touch" }}>
                <table className="table align-middle mb-0" style={{ fontSize: "0.9rem", minWidth: "760px" }}>
                  <thead>
                    <tr className="text-muted small" style={{ textTransform: "uppercase", letterSpacing: "0.4px" }}>
                      <th style={{ width: 42 }}>
                        <input
                          ref={selectAllRef}
                          type="checkbox"
                          className="form-check-input m-0"
                          checked={allOnPageSelected}
                          onChange={toggleSelectAll}
                          aria-label="Select all products on this page"
                        />
                      </th>
                      <th>Product</th>
                      <th className="text-end">Price</th>
                      <th className="text-end">MRP</th>
                      <th>Category</th>
                      <th>Gender</th>
                      <th>Status</th>
                      <th className="text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => {
                      const price = Number(p.price);
                      const mrp = Number(p.mrp);
                      const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
                      const isSelected = selectedIds.includes(p.productId);
                      return (
                        <tr key={p.productId} className={isSelected ? "table-active" : undefined}>
                          <td>
                            <input
                              type="checkbox"
                              className="form-check-input m-0"
                              checked={isSelected}
                              onChange={() => toggleSelectOne(p.productId)}
                              aria-label={`Select ${p.productName}`}
                            />
                          </td>
                          <td>
                            <div className="d-flex align-items-center gap-2" style={{ flexDirection: "row" }}>
                              <div
                                style={{
                                  width: 40,
                                  height: 40,
                                  borderRadius: 8,
                                  background: "#f3f0ea",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  overflow: "hidden",
                                  flexShrink: 0,
                                }}
                              >
                                {p.productImage ? (
                                  <img
                                    src={`${API_BASE_URL}/getFiles/${p.productImage}`}
                                    alt=""
                                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                  />
                                ) : (
                                  <Package size={18} className="text-muted" />
                                )}
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <div className="fw-semibold text-break">{p.productName}</div>
                                <div className="text-muted small">Added {dateTime(p.createdAt)}</div>
                              </div>
                            </div>
                          </td>
                          <td className="text-end fw-semibold" style={{ whiteSpace: "nowrap" }}>
                            {money(p.price)}
                          </td>
                          <td className="text-end" style={{ whiteSpace: "nowrap" }}>
                            {mrp > price ? (
                              <div className="d-flex flex-column flex-md-row justify-content-end align-items-md-center gap-1">
                                <span className="text-muted text-decoration-line-through small">
                                  {money(p.mrp)}
                                </span>
                                {discount > 0 && (
                                  <span className="badge bg-success-subtle text-success">{discount}% off</span>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                          <td>{categoryLabel(p.category)}</td>
                          <td style={{ whiteSpace: "nowrap" }}>{GENDER_LABELS[p.gender] || "Any"}</td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {p.isAvailable ? (
                              <span className="badge bg-success-subtle text-success">Live</span>
                            ) : (
                              <span className="badge bg-secondary-subtle text-secondary">Hidden</span>
                            )}
                          </td>
                          <td className="text-end" style={{ whiteSpace: "nowrap" }}>
                            <div
                              className="d-inline-flex align-items-center justify-content-end gap-2"
                              style={{ flexDirection: "row" }}
                            >
                              <button
                                type="button"
                                className="button22 btn-sm px-2 py-1 d-inline-flex align-items-center gap-1"
                                style={{ whiteSpace: "nowrap", flexDirection: "row" }}
                                onClick={() => {
                                  setEditingProduct(p);
                                  setShowModal(true);
                                }}
                                title="Edit Product"
                              >
                                <Pencil size={14} className="flex-shrink-0" />
                                <span className="d-none d-sm-inline">Edit</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger px-2 py-1 d-inline-flex align-items-center justify-content-center"
                                style={{ flexDirection: "row" }}
                                onClick={() => setDeleteModal({ show: true, mode: "single", target: p })}
                                title="Delete Product"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <ShopProductModal
          showModal={showModal}
          setShowModal={setShowModal}
          initialProduct={editingProduct}
          onSuccess={() => {
            fetchProducts();
            setShowModal(false);
            setEditingProduct(null);
          }}
        />

        <ShopCategoriesModal
          show={showCategories}
          onHide={() => setShowCategories(false)}
          onChanged={() => {
            loadCategories();
            fetchProducts();
          }}
        />

        <ShopBulkImportModal
          show={showBulk}
          onHide={() => setShowBulk(false)}
          onImported={() => {
            fetchProducts();
            loadCategories();
          }}
        />

        <DeleteConfirmModal
          show={deleteModal.show}
          onHide={() => setDeleteModal({ show: false, mode: "single", target: null })}
          onConfirm={handleConfirmDelete}
          message={deleteModalText}
        />
      </div>
    </Layout>
  );
};

export default ShopProducts;