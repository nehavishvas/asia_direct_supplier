import axios from "axios";
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { toast, ToastContainer } from "react-toastify";
import DeleteIcon from "@mui/icons-material/Delete";
import CloseIcon from "@mui/icons-material/Close";
import Swal from "sweetalert2";
import { Modal, Box } from "@mui/material";

export default function WarehouseDetails() {
  const location = useLocation();
  const navigate = useNavigate();

  // Retrieve order info from location.state or fallback to sessionStorage
  const [info, setInfo] = useState(() => {
    if (location?.state?.data) {
      try {
        sessionStorage.setItem(
          "current_warehouse_order",
          JSON.stringify(location.state.data)
        );
      } catch (e) {
        console.error(e);
      }
      return location.state.data;
    }
    try {
      const saved = sessionStorage.getItem("current_warehouse_order");
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  const [documents, setDocuments] = useState({});
  const [apidata, setApidata] = useState([]);
  const [loading, setLoading] = useState(false);

  // Edit Product Modal states
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [productData, setProductData] = useState({});
  const [editProductPictures, setEditProductPictures] = useState([]);
  const [updatingProduct, setUpdatingProduct] = useState(false);

  // Helper for picture URLs
  const getPictureUrls = (pictures) => {
    if (!pictures) return [];
    let picsArray = [];
    if (typeof pictures === "string") {
      try {
        picsArray = JSON.parse(pictures);
      } catch (e) {
        picsArray = [pictures];
      }
    } else if (Array.isArray(pictures)) {
      picsArray = pictures;
    }
    const baseUrl =
      process.env.REACT_APP_BASE_URL ||
      "https://mobappssolutiondevelopment.com/api/";
    let cleanBaseUrl = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
    try {
      cleanBaseUrl = new URL(baseUrl).origin + "/";
    } catch (e) { }

    return picsArray
      .map((p) => {
        if (!p) return null;
        const pStr = typeof p === "string" ? p : p.filename || p.path || "";
        if (!pStr) return null;
        if (pStr.startsWith("http://") || pStr.startsWith("https://")) {
          return pStr;
        }
        const cleanPath = pStr.startsWith("/") ? pStr.slice(1) : pStr;
        if (cleanPath.startsWith("uploads/")) {
          return `${cleanBaseUrl}${cleanPath}`;
        }
        return `${cleanBaseUrl}uploads/product_pictures/${cleanPath}`;
      })
      .filter(Boolean);
  };

  // Helper for document file type (image, pdf, excel, doc, other)
  const getFileType = (fileName = "") => {
    if (!fileName || typeof fileName !== "string") return "other";
    const ext = fileName.split(".").pop().toLowerCase();
    if (["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg"].includes(ext)) {
      return "image";
    }
    if (ext === "pdf") return "pdf";
    if (["xls", "xlsx", "csv"].includes(ext)) return "excel";
    if (["doc", "docx"].includes(ext)) return "doc";
    return "other";
  };

  // Helper to build full URL for warehouse documents
  const getFileUrl = (fileItem) => {
    if (!fileItem) return "";
    let fileName = "";
    if (typeof fileItem === "string") {
      fileName = fileItem;
    } else if (typeof fileItem === "object") {
      if (fileItem.file_url) return fileItem.file_url;
      fileName =
        fileItem.file ||
        fileItem.document ||
        fileItem.filename ||
        fileItem.name ||
        "";
    }
    if (!fileName) return "";
    if (fileName.startsWith("http://") || fileName.startsWith("https://")) {
      return fileName;
    }

    const envDocUrl = (process.env.REACT_APP_BASE_URLdocument || "").trim();
    const fallbackBase = "https://mobappssolutiondevelopment.com/documents/";
    const baseDocUrl = envDocUrl
      ? envDocUrl.endsWith("/")
        ? envDocUrl
        : `${envDocUrl}/`
      : fallbackBase;

    return `${baseDocUrl}${fileName}`;
  };

  // Open document with automatic fallback if local 404
  const handleOpenFile = async (fileItem) => {
    let fileName = "";
    if (typeof fileItem === "string") {
      fileName = fileItem;
    } else if (typeof fileItem === "object") {
      if (fileItem.file_url) {
        window.open(fileItem.file_url, "_blank");
        return;
      }
      fileName =
        fileItem.file ||
        fileItem.document ||
        fileItem.filename ||
        fileItem.name ||
        "";
    }
    if (!fileName) return;

    if (fileName.startsWith("http://") || fileName.startsWith("https://")) {
      window.open(fileName, "_blank");
      return;
    }

    const primaryUrl = getFileUrl(fileName);
    const fallbackUrl = `https://mobappssolutiondevelopment.com/documents/${fileName}`;

    if (primaryUrl.includes("mobappssolutiondevelopment.com")) {
      window.open(primaryUrl, "_blank");
      return;
    }

    try {
      const res = await fetch(primaryUrl, { method: "HEAD" });
      if (res.ok) {
        window.open(primaryUrl, "_blank");
        return;
      }
    } catch (e) {
      // CORS or network error, fallback to production
    }

    window.open(fallbackUrl, "_blank");
  };

  // Fetch products for this warehouse order
  const fetchProducts = async () => {
    const supplierWarehouseId =
      info?.id ||
      info?.supplier_warehouse_id ||
      info?.supplier_warehouse_order_id;

    if (supplierWarehouseId) {
      try {
        setLoading(true);
        const response = await axios.get(
          `${process.env.REACT_APP_BASE_URL}getSupplierWarehouseProducts?supplier_warehouse_id=${supplierWarehouseId}`
        );
        if (response.data && response.data.success) {
          setApidata(response.data.data || []);
          return;
        }
      } catch (err) {
        console.error("Error fetching supplier warehouse products:", err);
      } finally {
        setLoading(false);
      }
    }

    if (info?.warehouse_assign_order_id) {
      try {
        setLoading(true);
        const response = await axios.post(
          `${process.env.REACT_APP_BASE_URL}getWarehouseOrderProduct`,
          { warehouse_assign_order_id: info.warehouse_assign_order_id }
        );
        if (response.data) {
          setApidata(response.data.data || []);
        }
      } catch (err) {
        console.error("Error fetching warehouse order product:", err);
      } finally {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [info]);

  // Fetch freight images / documents if freight_id exists
  const getFreightImages = () => {
    if (!info?.freight_id) return;
    const data = { freight_id: info.freight_id, uploaded_by: "1" };
    axios
      .post(`${process.env.REACT_APP_BASE_URL}GetFreightImages`, data)
      .then((response) => {
        setDocuments(response.data.data || {});
      })
      .catch((error) => {
        console.log(error.response?.data);
      });
  };

  useEffect(() => {
    // 1. Group info.files by type if present on warehouse order
    let filesArray = [];
    if (info?.files) {
      if (Array.isArray(info.files)) {
        filesArray = info.files;
      } else if (typeof info.files === "string") {
        try {
          filesArray = JSON.parse(info.files);
        } catch (e) {
          console.error("Error parsing info.files:", e);
        }
      }
    }

    if (filesArray.length > 0) {
      const grouped = filesArray.reduce((acc, item) => {
        const key = item.type || "document";
        if (!acc[key]) acc[key] = [];
        acc[key].push(item);
        return acc;
      }, {});
      setDocuments(grouped);
    } else if (info?.freight_id) {
      getFreightImages();
    }
  }, [info]);

  // Delete document
  const deleteapi = (id) => {
    const data11 = { doc_id: id };
    axios
      .post(`${process.env.REACT_APP_BASE_URL}DeleteDocument`, data11)
      .then((response) => {
        toast.success(response.data?.message || "Document deleted successfully");
        setDocuments((prev) => {
          const updated = { ...prev };
          Object.keys(updated).forEach((key) => {
            updated[key] = updated[key].filter((doc) => doc.id !== id);
            if (updated[key].length === 0) delete updated[key];
          });
          return updated;
        });
        setInfo((prev) => ({
          ...prev,
          files: (prev?.files || []).filter((f) => f.id !== id),
        }));
      })
      .catch((error) => {
        console.log(error.response?.data);
        toast.error(error.response?.data?.message || "Failed to delete document");
      });
  };

  const handleclicknav = () => {
    navigate("/supplier/WarehouseOrder");
  };

  // Open edit product modal
  const handleEditProduct = (item) => {
    setProductData(item || {});
    setEditProductPictures([]);
    setEditModalOpen(true);
  };

  // Delete Product API with confirmation and force delete support
  const handleDeleteProduct = (doc) => {
    const productId = doc?.id || doc?.product_id;
    const desc = doc?.product_description || `Product #${productId}`;

    Swal.fire({
      title: "Delete Product?",
      text: `Are you sure you want to delete "${desc}"?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#6c757d",
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "Cancel",
    }).then((result) => {
      if (result.isConfirmed) {
        executeDeleteProduct(productId, false, desc, doc);
      }
    });
  };

  const executeDeleteProduct = async (
    productId,
    force = false,
    desc = "",
    doc = null
  ) => {
    try {
      const baseUrl =
        process.env.REACT_APP_BASE_URL ||
        "https://mobappssolutiondevelopment.com/api/";
      const cleanBaseUrl = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
      const apiUrl = `${cleanBaseUrl}warehouse/orders/products/delete`;

      const payload = {
        id: productId,
        product_id: productId,
        force: force,
      };

      const response = await axios.post(apiUrl, payload);

      if (response.data && response.data.success) {
        toast.success(response.data.message || "Product deleted successfully");
        Swal.fire({
          title: "Deleted!",
          text: response.data.message || "Product deleted successfully.",
          icon: "success",
          timer: 2000,
          showConfirmButton: false,
        });

        // Optimistically filter out
        setApidata((prev) =>
          prev.filter((p) => (p.id || p.product_id) !== productId)
        );

        // Re-fetch products from server
        fetchProducts();
      } else {
        handleDeleteProductError(
          response.data?.message || "Failed to delete product",
          productId,
          desc,
          doc,
          force
        );
      }
    } catch (error) {
      console.error("Error deleting product:", error);
      const statusCode = error.response?.status;
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Something went wrong while deleting the product.";

      handleDeleteProductError(
        errorMessage,
        productId,
        desc,
        doc,
        force,
        statusCode
      );
    }
  };

  const handleDeleteProductError = (
    message,
    productId,
    desc,
    doc,
    alreadyForced = false,
    statusCode = null
  ) => {
    const isScanError =
      statusCode === 400 ||
      (message &&
        (message.toLowerCase().includes("scanned") ||
          message.toLowerCase().includes("processed") ||
          message.toLowerCase().includes("collected from supplier")));

    if (isScanError && !alreadyForced) {
      Swal.fire({
        title: "Product Already Scanned / Processed",
        html: `
          <div style="text-align: left; font-size: 14px;">
            <p style="color: #d33; font-weight: 600;">${message}</p>
            <p>This product or its package has already been scanned/processed at the warehouse.</p>
            <p>Do you want to <strong>Force Delete</strong> this product?</p>
          </div>
        `,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#d33",
        cancelButtonColor: "#6c757d",
        confirmButtonText: "Yes, Force Delete",
        cancelButtonText: "Cancel",
      }).then((result) => {
        if (result.isConfirmed) {
          executeDeleteProduct(productId, true, desc, doc);
        }
      });
    } else {
      Swal.fire({
        title: "Cannot Delete Product",
        text: message,
        icon: "error",
      });
    }
  };

  const handleProductInputChange = (e) => {
    const { name, value } = e.target;
    setProductData((prev) => ({ ...prev, [name]: value }));
  };

  const handleEditPictureChange = (e) => {
    const files = Array.from(e.target.files);
    if (!files || files.length === 0) return;
    if (editProductPictures.length + files.length > 4) {
      toast.error("You can upload a maximum of 4 images.");
      const remaining = 4 - editProductPictures.length;
      if (remaining > 0) {
        setEditProductPictures((prev) => [
          ...prev,
          ...files.slice(0, remaining),
        ]);
      }
    } else {
      setEditProductPictures((prev) => [...prev, ...files]);
    }
    e.target.value = "";
  };

  const removeEditPicture = (index) => {
    setEditProductPictures((prev) => prev.filter((_, i) => i !== index));
  };

  const saveEditedProduct = async () => {
    setUpdatingProduct(true);
    try {
      const formData = new FormData();
      formData.append("id", productData?.id || "");
      formData.append("warehouse_products_id", productData?.id || "");
      formData.append(
        "product_description",
        productData?.product_description || ""
      );
      formData.append("hazardous", productData?.hazardous || "No");
      formData.append("date_received", productData?.date_received || "");
      formData.append("package_type", productData?.package_type || "");
      formData.append("packages", productData?.packages || "");
      formData.append("dimension", productData?.dimension || "");
      formData.append("weight", productData?.weight || "");
      formData.append("warehouse_ref", productData?.warehouse_ref || "");
      formData.append("freight", productData?.freight || "");
      formData.append(
        "groupage_batch_ref",
        productData?.groupage_batch_ref || ""
      );
      formData.append("supplier", productData?.supplier || "");
      formData.append(
        "warehouse_receipt_number",
        productData?.warehouse_receipt_number || ""
      );
      formData.append("tracking_number", productData?.tracking_number || "");
      formData.append("date_dispatched", productData?.date_dispatched || "");
      formData.append("supplier_address", productData?.supplier_address || "");
      formData.append("warehouse_collect", productData?.warehouse_collect || "");
      formData.append("costs_to_collect", productData?.costs_to_collect || "");
      formData.append("port_of_loading", productData?.port_of_loading || "");
      formData.append(
        "warehouse_dispatch",
        productData?.warehouse_dispatch || ""
      );
      formData.append("warehouse_cost", productData?.warehouse_cost || "");
      formData.append("cost_to_dispatch", productData?.cost_to_dispatch || "");
      formData.append("waybill_ref", productData?.waybill_ref || "");
      formData.append("supplier_email", productData?.supplier_email || "");
      formData.append("supplier_contact", productData?.supplier_contact || "");

      if (editProductPictures && editProductPictures.length > 0) {
        editProductPictures.forEach((file) => {
          formData.append("pictures", file);
        });
      }

      const response = await axios.post(
        `${process.env.REACT_APP_BASE_URL}updateSupplierWarehouseProduct`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      if (response?.data?.success) {
        toast.success(response.data.message || "Product updated successfully!");
        setEditModalOpen(false);
        setEditProductPictures([]);
        fetchProducts();
      } else {
        toast.error(response?.data?.message || "Failed to update product");
      }
    } catch (error) {
      console.error("Error updating product:", error);
      toast.error(error.response?.data?.message || "Error updating product");
    } finally {
      setUpdatingProduct(false);
    }
  };

  return (
    <div
      className="wpWrapper"
      style={{
        height: "calc(100vh - 70px)",
        overflowY: "auto",
        overflowX: "hidden",
        backgroundColor: "#ffffff",
      }}
    >
      <ToastContainer />
      {/* CSS Override to guarantee solid dark blue table header matching screenshot */}
      <style>{`
        .custom-warehouse-table {
          width: 100%;
          border-collapse: separate !important;
          border-spacing: 0 !important;
        }
        .custom-warehouse-table thead,
        .custom-warehouse-table thead tr {
          background-color: #111c38 !important;
          background: #111c38 !important;
        }
        .custom-warehouse-table thead th {
          background-color: #111c38 !important;
          background: #111c38 !important;
          color: #ffffff !important;
          font-weight: 700 !important;
          font-size: 13px !important;
          padding: 12px 14px !important;
          border: none !important;
          white-space: nowrap !important;
          text-align: left;
        }
        .custom-warehouse-table thead th:last-child {
          text-align: center;
        }
        .custom-warehouse-table tbody td {
          padding: 12px 14px !important;
          font-size: 13px !important;
          color: #1e293b !important;
          border-bottom: 1px solid #f1f5f9 !important;
          background-color: #ffffff !important;
        }
      `}</style>

      <div className="container-fluid px-2" style={{ maxWidth: "100%", overflowX: "hidden" }}>
        {/* Top Header Bar */}
        <div className="d-flex align-items-center mb-4">
          <ArrowBackIcon
            onClick={handleclicknav}
            className="text-dark me-2"
            style={{ cursor: "pointer", fontSize: "24px" }}
            titleAccess="Back to Warehouse Orders"
          />
          <h4
            style={{
              fontWeight: 700,
              color: "#0f172a",
              margin: 0,
              fontSize: "20px",
            }}
          >
            Warehouse Full Details
          </h4>
        </div>

        {/* 3 Top Cards Grid */}
        <div className="row g-3 mb-4 mx-0">
          {/* Card 1: Warehouse Details */}
          <div className="col-lg-4 col-md-12 col-12">
            <h6
              style={{
                fontWeight: 700,
                color: "#1e293b",
                fontSize: "15px",
                marginBottom: "8px",
              }}
            >
              Warehouse Details
            </h6>
            <div
              style={{
                background: "#f0f4f9",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                padding: "16px 20px",
                minHeight: "220px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div className="d-flex align-items-center mb-3">
                  <i
                    className="fa fa-calendar-check-o text-primary me-2"
                    style={{ fontSize: "16px" }}
                  ></i>
                  <span
                    style={{
                      fontWeight: 700,
                      color: "#0f172a",
                      fontSize: "14.5px",
                    }}
                  >
                    Order Details
                  </span>
                </div>
                <div style={{ fontSize: "12.5px" }}>
                  <div className="d-flex justify-content-between py-1 border-bottom border-light">
                    <span style={{ color: "#64748b" }}>Warehouse Refereance No.:</span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.warehouse_order_id ||
                        info?.warehouse_ref ||
                        (info?.id ? `#${info.id}` : "-")}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1 border-bottom border-light">
                    <span style={{ color: "#64748b" }}>Date:</span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.created_at
                        ? new Date(info.created_at).toLocaleDateString("en-GB")
                        : info?.date_received
                          ? new Date(info.date_received).toLocaleDateString("en-GB")
                          : info?.date
                            ? new Date(info.date).toLocaleDateString("en-GB")
                            : "-"}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1 border-bottom border-light">
                    <span style={{ color: "#64748b" }}>Client:</span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.customer_name || info?.client_name || "-"}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1 border-bottom border-light">
                    <span style={{ color: "#64748b" }}>Client Ref:</span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.customer_ref || info?.client_ref_name || "-"}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1">
                    <span style={{ color: "#64748b" }}>Groupage:</span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.batch_number || info?.groupage_batch_ref || ""}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Costs Estimates */}
          <div className="col-lg-4 col-md-12 col-12">
            <h6
              style={{
                fontWeight: 700,
                color: "#1e293b",
                fontSize: "15px",
                marginBottom: "8px",
              }}
            >
              Costs Estimates
            </h6>
            <div
              style={{
                background: "#f0f4f9",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                padding: "16px 20px",
                minHeight: "220px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div className="d-flex align-items-center mb-3">
                  <i
                    className="fa fa-usd text-primary me-2"
                    style={{ fontSize: "16px", fontWeight: "bold" }}
                  ></i>
                  <span
                    style={{
                      fontWeight: 700,
                      color: "#0f172a",
                      fontSize: "14.5px",
                    }}
                  >
                    Cost Breakdown
                  </span>
                </div>
                <div style={{ fontSize: "12.5px" }}>
                  <div className="d-flex justify-content-between py-1 border-bottom border-light">
                    <span style={{ color: "#64748b" }}>Collection</span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.costs_to_collect ?? 0}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1 border-bottom border-light">
                    <span style={{ color: "#64748b" }}>Warehouse</span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.warehouse_cost ?? 0}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1 border-bottom border-light">
                    <span style={{ color: "#64748b" }}>Cost to Collect</span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.costs_to_collect ?? 0}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1 border-bottom border-light">
                    <span style={{ color: "#64748b" }}>
                      Origin On Carriage Costs
                    </span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.origin_oncarriage_costs || ""}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1">
                    <span style={{ color: "#64748b" }}>
                      Origin Incidental Cost
                    </span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.origin_Incidental_costs || ""}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Packages Details */}
          <div className="col-lg-4 col-md-12 col-12">
            <h6
              style={{
                fontWeight: 700,
                color: "#1e293b",
                fontSize: "15px",
                marginBottom: "8px",
              }}
            >
              Packages Details
            </h6>
            <div
              style={{
                background: "#f0f4f9",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                padding: "16px 20px",
                minHeight: "220px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div className="d-flex align-items-center mb-3">
                  <i
                    className="fa fa-archive text-primary me-2"
                    style={{ fontSize: "16px" }}
                  ></i>
                  <span
                    style={{
                      fontWeight: 700,
                      color: "#0f172a",
                      fontSize: "14.5px",
                    }}
                  >
                    Package Summary
                  </span>
                </div>
                <div style={{ fontSize: "12.5px" }}>
                  <div className="d-flex justify-content-between py-1 border-bottom border-light">
                    <span style={{ color: "#64748b" }}>Weight:</span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.total_weight ??
                        info?.total_warehouse_weight ??
                        0}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1 border-bottom border-light">
                    <span style={{ color: "#64748b" }}>Dimensions:</span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.total_cbm ??
                        info?.total_warehouse_dimension ??
                        0}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-1">
                    <span style={{ color: "#64748b" }}>Packages:</span>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {info?.total_packages ??
                        info?.total_warehouse_noOfPackages ??
                        0}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Attach Quotation / Documents Section */}
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "8px",
            padding: "16px 20px",
            marginBottom: "24px",
          }}
        >
          <div className="d-flex align-items-center flex-wrap gap-2 mb-2">
            <span style={{ fontWeight: 700, color: "#0f172a", fontSize: "14px" }}>
              Attach Quotation :
            </span>
            {info?.attachment_Estimate ? (
              <a
                href={getFileUrl(info?.attachment_Estimate)}
                onClick={(e) => {
                  e.preventDefault();
                  handleOpenFile(info?.attachment_Estimate);
                }}
                target="_blank"
                rel="noopener noreferrer"
                className="view_docu ms-2 text-primary"
                style={{ fontSize: "13px", textDecoration: "underline", cursor: "pointer" }}
              >
                View Document
              </a>
            ) : (
              <span className="text-muted ms-1" style={{ fontSize: "13px" }}>
                -
              </span>
            )}
          </div>

          {/* Grouped Documents (damage, product, etc.) */}
          {documents && Object.keys(documents).length > 0 ? (
            <div className="mt-3 pt-3 border-top">
              {Object.keys(documents).map((groupName, groupIndex) => (
                <div key={groupIndex} className="mb-4">
                  <label
                    style={{
                      fontWeight: 700,
                      fontSize: "13.5px",
                      color: "#1e293b",
                      textTransform: "capitalize",
                      marginBottom: "10px",
                      display: "block",
                    }}
                  >
                    {groupName.replace("_", " ")} :
                  </label>

                  <div className="d-flex flex-wrap gap-3">
                    {documents[groupName]?.map((item, docIdx) => {
                      const fileName =
                        item?.file || item?.document || item?.filename || "";
                      const fileUrl = getFileUrl(item);
                      const fileType = getFileType(fileName);
                      const displayName =
                        fileName.includes("-")
                          ? fileName.split("-").slice(1).join("-")
                          : fileName || `Document ${docIdx + 1}`;

                      return (
                        <div
                          key={item?.id || docIdx}
                          style={{
                            width: "140px",
                            border: "1px solid #e2e8f0",
                            borderRadius: "10px",
                            padding: "8px",
                            textAlign: "center",
                            background: "#f8fafc",
                            boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                          }}
                        >
                          {/* Image Thumbnail */}
                          {fileType === "image" && (
                            <img
                              src={fileUrl}
                              alt={displayName}
                              onError={(e) => {
                                const fallback = `https://mobappssolutiondevelopment.com/documents/${fileName}`;
                                if (e.target.src !== fallback) {
                                  e.target.src = fallback;
                                }
                              }}
                              style={{
                                width: "100%",
                                height: "90px",
                                objectFit: "cover",
                                borderRadius: "6px",
                                cursor: "pointer",
                                border: "1px solid #e2e8f0",
                              }}
                              onClick={() => handleOpenFile(item)}
                              title="Click to open image"
                            />
                          )}

                          {/* PDF */}
                          {fileType === "pdf" && (
                            <div
                              style={{
                                cursor: "pointer",
                                height: "90px",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                background: "#fee2e2",
                                borderRadius: "6px",
                                color: "#dc2626",
                                fontWeight: 600,
                                fontSize: "12px",
                              }}
                              onClick={() => handleOpenFile(item)}
                              title="Click to view PDF"
                            >
                              <i
                                className="fa fa-file-pdf-o"
                                style={{ fontSize: "28px", marginBottom: "4px" }}
                              ></i>
                              PDF File
                            </div>
                          )}

                          {/* Excel */}
                          {fileType === "excel" && (
                            <div
                              style={{
                                cursor: "pointer",
                                height: "90px",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                background: "#dcfce7",
                                borderRadius: "6px",
                                color: "#16a34a",
                                fontWeight: 600,
                                fontSize: "12px",
                              }}
                              onClick={() => handleOpenFile(item)}
                              title="Click to view Excel"
                            >
                              <i
                                className="fa fa-file-excel-o"
                                style={{ fontSize: "28px", marginBottom: "4px" }}
                              ></i>
                              Excel File
                            </div>
                          )}

                          {/* Doc / Other */}
                          {fileType !== "image" &&
                            fileType !== "pdf" &&
                            fileType !== "excel" && (
                              <div
                                style={{
                                  cursor: "pointer",
                                  height: "90px",
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  background: "#f1f5f9",
                                  borderRadius: "6px",
                                  color: "#475569",
                                  fontWeight: 600,
                                  fontSize: "12px",
                                }}
                                onClick={() => handleOpenFile(item)}
                                title="Click to view file"
                              >
                                <i
                                  className="fa fa-file-text-o"
                                  style={{ fontSize: "28px", marginBottom: "4px" }}
                                ></i>
                                Document
                              </div>
                            )}

                          {/* File Name */}
                          <div
                            style={{
                              fontSize: "11px",
                              marginTop: "6px",
                              wordBreak: "break-word",
                              color: "#334155",
                              lineHeight: 1.2,
                              maxHeight: "26px",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              cursor: "pointer",
                            }}
                            title={displayName}
                            onClick={() => handleOpenFile(item)}
                          >
                            {displayName}
                          </div>

                          {/* Delete action */}
                          {item?.id && (
                            <div className="mt-2 pt-1 border-top d-flex justify-content-center">
                              <i
                                className="fa fa-trash text-danger"
                                onClick={() => deleteapi(item.id)}
                                style={{ cursor: "pointer", fontSize: "14px" }}
                                title="Delete Document"
                              ></i>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            !info?.attachment_Estimate && (
              <div className="text-muted mt-2 pt-2 border-top" style={{ fontSize: "13px" }}>
                No documents uploaded for this warehouse order.
              </div>
            )
          )}
        </div>

        {/* Products Table with Solid Dark Navy Header and Action Icons */}
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "8px",
            overflow: "hidden",
            boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)",
          }}
        >
          <div className="table-responsive">
            <table className="custom-warehouse-table table mb-0 align-middle">
              <thead>
                <tr>
                  <th style={{ backgroundColor: "#111c38", color: "#ffffff" }}>
                    Product Description
                  </th>
                  <th style={{ backgroundColor: "#111c38", color: "#ffffff" }}>
                    Warehouse Ref
                  </th>
                  <th style={{ backgroundColor: "#111c38", color: "#ffffff" }}>
                    Date Received
                  </th>
                  <th style={{ backgroundColor: "#111c38", color: "#ffffff" }}>
                    Package Type
                  </th>
                  <th style={{ backgroundColor: "#111c38", color: "#ffffff" }}>
                    Packages
                  </th>
                  <th style={{ backgroundColor: "#111c38", color: "#ffffff" }}>
                    Dimension
                  </th>
                  <th style={{ backgroundColor: "#111c38", color: "#ffffff" }}>
                    Weight
                  </th>
                  <th
                    style={{
                      backgroundColor: "#111c38",
                      color: "#ffffff",
                      textAlign: "center",
                    }}
                  >
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {apidata && apidata.length > 0 ? (
                  apidata.map((item, index) => (
                    <tr key={index}>
                      <td>
                        {item.product_description ||
                          item.goods_description ||
                          "-"}
                      </td>
                      <td>
                        {item.warehouse_ref ||
                          item.tracking_number ||
                          item.waybill_ref ||
                          "-"}
                      </td>
                      <td>
                        {item.date_received
                          ? new Date(item.date_received).toLocaleDateString(
                            "en-GB"
                          )
                          : "-"}
                      </td>
                      <td>{item.package_type || "-"}</td>
                      <td>{item.packages ?? "-"}</td>
                      <td>{item.dimension ?? "-"}</td>
                      <td>{item.weight ?? "-"}</td>
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <i
                          className="fa fa-pencil-square-o edit_icon"
                          title="Edit Product"
                          style={{
                            cursor: "pointer",
                            color: "#64748b",
                            fontSize: "16px",
                            marginRight: "14px",
                          }}
                          onClick={() => handleEditProduct(item)}
                        ></i>
                        <i
                          className="fa fa-trash text-danger"
                          title="Delete Product"
                          style={{
                            cursor: "pointer",
                            fontSize: "16px",
                          }}
                          onClick={() => handleDeleteProduct(item)}
                        ></i>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="8" className="text-center py-5 text-muted">
                      {loading
                        ? "Loading products..."
                        : "No products found for this warehouse order."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Edit Product Modal */}
        <Modal
          open={editModalOpen}
          onClose={() => setEditModalOpen(false)}
          aria-labelledby="modal-edit-product-title"
        >
          <Box
            sx={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: { xs: "95%", sm: "85%", md: "70%", lg: "55%" },
              maxHeight: "90vh",
              overflowY: "auto",
              bgcolor: "#ffffff",
              borderRadius: "12px",
              boxShadow: 24,
              p: 3,
            }}
          >
            <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
              <h5
                id="modal-edit-product-title"
                style={{ fontWeight: 700, margin: 0, color: "#0f172a" }}
              >
                Edit Product
              </h5>
              <button
                type="button"
                className="btn btn-close"
                onClick={() => setEditModalOpen(false)}
              >
                <CloseIcon />
              </button>
            </div>

            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" style={{ fontWeight: 600, fontSize: "13px" }}>
                  Product Description <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  className="form-control"
                  name="product_description"
                  value={productData.product_description || ""}
                  onChange={handleProductInputChange}
                  placeholder="Product description"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontWeight: 600, fontSize: "13px" }}>
                  Hazardous
                </label>
                <select
                  className="form-control"
                  name="hazardous"
                  value={productData.hazardous || "No"}
                  onChange={handleProductInputChange}
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontWeight: 600, fontSize: "13px" }}>
                  Date Received
                </label>
                <input
                  type="date"
                  className="form-control"
                  name="date_received"
                  value={
                    productData.date_received
                      ? productData.date_received.split("T")[0]
                      : ""
                  }
                  onChange={handleProductInputChange}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontWeight: 600, fontSize: "13px" }}>
                  Package Type
                </label>
                <input
                  type="text"
                  className="form-control"
                  name="package_type"
                  value={productData.package_type || ""}
                  onChange={handleProductInputChange}
                  placeholder="e.g. Box, Carton, Pallet"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontWeight: 600, fontSize: "13px" }}>
                  Packages Count
                </label>
                <input
                  type="number"
                  className="form-control"
                  name="packages"
                  value={productData.packages ?? ""}
                  onChange={handleProductInputChange}
                  placeholder="Total packages"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontWeight: 600, fontSize: "13px" }}>
                  Dimension
                </label>
                <input
                  type="text"
                  className="form-control"
                  name="dimension"
                  value={productData.dimension ?? ""}
                  onChange={handleProductInputChange}
                  placeholder="e.g. 50x40x30"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontWeight: 600, fontSize: "13px" }}>
                  Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="form-control"
                  name="weight"
                  value={productData.weight ?? ""}
                  onChange={handleProductInputChange}
                  placeholder="Weight in kg"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontWeight: 600, fontSize: "13px" }}>
                  Warehouse Ref
                </label>
                <input
                  type="text"
                  className="form-control"
                  name="warehouse_ref"
                  value={productData.warehouse_ref || ""}
                  onChange={handleProductInputChange}
                  placeholder="Warehouse reference"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontWeight: 600, fontSize: "13px" }}>
                  Waybill Ref
                </label>
                <input
                  type="text"
                  className="form-control"
                  name="waybill_ref"
                  value={productData.waybill_ref || ""}
                  onChange={handleProductInputChange}
                  placeholder="Waybill reference"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontWeight: 600, fontSize: "13px" }}>
                  Supplier Contact
                </label>
                <input
                  type="text"
                  className="form-control"
                  name="supplier_contact"
                  value={productData.supplier_contact || ""}
                  onChange={handleProductInputChange}
                  placeholder="Supplier contact"
                />
              </div>

              <div className="col-md-12">
                <label className="form-label" style={{ fontWeight: 600, fontSize: "13px" }}>
                  Product Pictures (Max 4)
                </label>
                {getPictureUrls(productData?.pictures).length > 0 && (
                  <div className="mb-2">
                    <small className="text-muted d-block mb-1">
                      Current Pictures:
                    </small>
                    <div className="d-flex flex-wrap gap-2">
                      {getPictureUrls(productData?.pictures).map((url, idx) => (
                        <div
                          key={idx}
                          style={{
                            width: "60px",
                            height: "60px",
                            borderRadius: "6px",
                            overflow: "hidden",
                            border: "1px solid #e2e8f0",
                          }}
                        >
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <img
                              src={url}
                              alt={`pic-${idx}`}
                              style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                              }}
                            />
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <input
                  type="file"
                  className="form-control"
                  multiple
                  accept="image/*"
                  onChange={handleEditPictureChange}
                />
                <small className="text-muted d-block mt-1">
                  Upload new images (Max 4 images allowed. {editProductPictures.length}/4 selected).
                </small>
                {editProductPictures.length > 0 && (
                  <div className="d-flex flex-wrap gap-2 mt-2">
                    {editProductPictures.map((file, index) => (
                      <div
                        key={index}
                        style={{
                          position: "relative",
                          width: "60px",
                          height: "60px",
                          borderRadius: "6px",
                          overflow: "hidden",
                          border: "1px solid #e2e8f0",
                        }}
                      >
                        <img
                          src={URL.createObjectURL(file)}
                          alt={`preview-${index}`}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => removeEditPicture(index)}
                          style={{
                            position: "absolute",
                            top: 2,
                            right: 2,
                            background: "rgba(220, 38, 38, 0.85)",
                            color: "#fff",
                            border: "none",
                            borderRadius: "50%",
                            width: "18px",
                            height: "18px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "10px",
                            cursor: "pointer",
                          }}
                        >
                          &times;
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
              <button
                type="button"
                className="btn btn-secondary px-3"
                onClick={() => setEditModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary px-4"
                disabled={updatingProduct}
                onClick={saveEditedProduct}
              >
                {updatingProduct ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </Box>
        </Modal>
      </div>
    </div>
  );
}
