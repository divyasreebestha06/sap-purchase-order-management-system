"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");
const { POWorkflowService, ODataBusinessError } = require("./poWorkflowService");
const {
  parseODataFilter,
  applyOrderBy,
  applySelect,
  withMetadata,
  parseKeySegment
} = require("./odataEngine");

const SERVICE_PREFIX = "/sap/opu/odata/sap/Z_MM_PO_APPROVAL_SRV";
const WEBAPP_DIR = path.join(__dirname, "..", "webapp");
const METADATA_PATH = path.join(WEBAPP_DIR, "localService", "metadata.xml");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".properties": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

function createAppServer() {
  const poService = new POWorkflowService();
  const metadataXml = fs.readFileSync(METADATA_PATH, "utf8");
  const csrfToken = "sap-po-demo-csrf-token-2026";

  function getUserContext(req) {
    const roleHeader = req.headers["x-sap-role"];
    const userHeader = req.headers["x-sap-user"];
    const role = roleHeader === "Approver" ? "Approver" : "Employee";
    const userId = userHeader || (role === "Approver" ? "MGR_ROHAN" : "BUYER_DIVYA");
    return { role, userId };
  }

  function sendJson(res, statusCode, payload, extraHeaders = {}) {
    const body = JSON.stringify(payload);
    res.writeHead(statusCode, {
      "Content-Type": "application/json; charset=utf-8",
      "DataServiceVersion": "2.0",
      "Cache-Control": "no-store",
      "X-CSRF-Token": csrfToken,
      ...extraHeaders
    });
    res.end(body);
  }

  function sendODataError(res, statusCode, code, message) {
    sendJson(res, statusCode, {
      error: {
        code: String(code || "SAP_PO_ERROR"),
        message: {
          lang: "en",
          value: message
        },
        innererror: {
          errordetails: [
            {
              code: String(code || "SAP_PO_ERROR"),
              message: message,
              severity: "error"
            }
          ]
        }
      }
    });
  }

  function readRequestBody(req) {
    return new Promise((resolve, reject) => {
      let data = "";
      req.on("data", (chunk) => {
        data += chunk;
        if (data.length > 2 * 1024 * 1024) {
          reject(new ODataBusinessError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 2 MB limit."));
        }
      });
      req.on("end", () => {
        if (!data.trim()) return resolve({});
        try {
          resolve(JSON.parse(data));
        } catch {
          reject(new ODataBusinessError(400, "INVALID_JSON", "Request body must be valid JSON."));
        }
      });
      req.on("error", reject);
    });
  }

  function formatPurchaseOrder(baseUrl, po, expandList = []) {
    const wrapped = withMetadata(baseUrl, "PurchaseOrderSet", "PurchaseOrder", `'${po.Ebeln}'`, po);
    if (expandList.includes("ToItems")) {
      const items = poService.items
        .filter((it) => it.Ebeln === po.Ebeln)
        .map((it) => withMetadata(baseUrl, "PurchaseOrderItemSet", "PurchaseOrderItem", `Ebeln='${it.Ebeln}',Ebelp='${it.Ebelp}'`, it));
      wrapped.ToItems = { results: items };
    } else {
      wrapped.ToItems = { __deferred: { uri: `${baseUrl}/PurchaseOrderSet('${po.Ebeln}')/ToItems` } };
    }

    if (expandList.includes("ToHistory")) {
      const hist = poService.history
        .filter((h) => h.Ebeln === po.Ebeln)
        .map((h) => withMetadata(baseUrl, "ApprovalHistorySet", "ApprovalHistory", `'${h.LogId}'`, h));
      wrapped.ToHistory = { results: hist };
    } else {
      wrapped.ToHistory = { __deferred: { uri: `${baseUrl}/PurchaseOrderSet('${po.Ebeln}')/ToHistory` } };
    }

    if (expandList.includes("ToSupplier")) {
      const sup = poService.suppliers.find((s) => s.Lifnr === po.Lifnr);
      wrapped.ToSupplier = sup
        ? withMetadata(baseUrl, "SupplierSet", "Supplier", `'${sup.Lifnr}'`, sup)
        : null;
    } else {
      wrapped.ToSupplier = { __deferred: { uri: `${baseUrl}/PurchaseOrderSet('${po.Ebeln}')/ToSupplier` } };
    }

    return wrapped;
  }

  function serveStatic(req, res, pathname) {
    let relPath = pathname === "/" ? "/index.html" : pathname;
    const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
    const fullPath = path.join(WEBAPP_DIR, safePath);

    if (!fullPath.startsWith(WEBAPP_DIR)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }

    fs.stat(fullPath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        return res.end("Not Found");
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
        "Cache-Control": "no-store"
      });
      fs.createReadStream(fullPath).pipe(res);
    });
  }

  async function handleODataRequest(req, res, urlObj) {
    const baseUrl = `http://${req.headers.host || "localhost:4004"}${SERVICE_PREFIX}`;
    const subPath = urlObj.pathname.slice(SERVICE_PREFIX.length) || "/";
    const method = (req.headers["x-http-method"] || req.method || "GET").toUpperCase();
    const userContext = getUserContext(req);

    // Service root / CSRF fetch
    if (subPath === "/" || subPath === "") {
      if (method === "HEAD") {
        res.writeHead(200, {
          "DataServiceVersion": "2.0",
          "X-CSRF-Token": csrfToken
        });
        return res.end();
      }
      return sendJson(res, 200, {
        d: {
          EntitySets: ["PurchaseOrderSet", "PurchaseOrderItemSet", "ApprovalHistorySet", "SupplierSet"]
        }
      });
    }

    // $metadata
    if (subPath === "/$metadata") {
      res.writeHead(200, {
        "Content-Type": "application/xml; charset=utf-8",
        "DataServiceVersion": "2.0",
        "X-CSRF-Token": csrfToken
      });
      return res.end(metadataXml);
    }

    // Function Imports: ApprovePO, RejectPO, SubmitPO
    if (subPath === "/ApprovePO" && method === "POST") {
      const body = await readRequestBody(req);
      const ebeln = urlObj.searchParams.get("Ebeln")?.replace(/^'|'$/g, "") || body.Ebeln;
      const comment = urlObj.searchParams.get("Comment")?.replace(/^'|'$/g, "") || body.Comment || "";
      const updated = poService.approvePO(ebeln, comment, userContext);
      return sendJson(res, 200, { d: formatPurchaseOrder(baseUrl, updated) });
    }

    if (subPath === "/RejectPO" && method === "POST") {
      const body = await readRequestBody(req);
      const ebeln = urlObj.searchParams.get("Ebeln")?.replace(/^'|'$/g, "") || body.Ebeln;
      const reason = urlObj.searchParams.get("Reason")?.replace(/^'|'$/g, "") || body.Reason || "";
      const updated = poService.rejectPO(ebeln, reason, userContext);
      return sendJson(res, 200, { d: formatPurchaseOrder(baseUrl, updated) });
    }

    if (subPath === "/SubmitPO" && method === "POST") {
      const body = await readRequestBody(req);
      const ebeln = urlObj.searchParams.get("Ebeln")?.replace(/^'|'$/g, "") || body.Ebeln;
      const comment = urlObj.searchParams.get("Comment")?.replace(/^'|'$/g, "") || body.Comment || "";
      const updated = poService.submitPO(ebeln, comment, userContext);
      return sendJson(res, 200, { d: formatPurchaseOrder(baseUrl, updated) });
    }

    // Parse query options
    const filterParam = urlObj.searchParams.get("$filter");
    const orderbyParam = urlObj.searchParams.get("$orderby");
    const selectParam = urlObj.searchParams.get("$select");
    const expandParam = urlObj.searchParams.get("$expand") || "";
    const expandList = expandParam.split(",").map((s) => s.trim()).filter(Boolean);
    const topParam = urlObj.searchParams.get("$top");
    const skipParam = urlObj.searchParams.get("$skip");
    const inlineCount = urlObj.searchParams.get("$inlinecount") === "allpages";
    const searchParam = urlObj.searchParams.get("search") || urlObj.searchParams.get("$search");

    // Collection or Entity endpoints
    const matchPOEntity = subPath.match(/^\/PurchaseOrderSet(\([^)]+\))(\/(ToItems|ToHistory|ToSupplier))?$/);
    if (matchPOEntity) {
      const keys = parseKeySegment(matchPOEntity[1]);
      const ebeln = keys.single || keys.Ebeln;
      const nav = matchPOEntity[3];

      const po = poService.purchaseOrders.find((p) => p.Ebeln === ebeln);
      if (!po) {
        throw new ODataBusinessError(404, "PO_NOT_FOUND", `Purchase Order '${ebeln}' not found.`);
      }

      if (nav === "ToItems" && method === "GET") {
        let rows = poService.items.filter((it) => it.Ebeln === ebeln);
        if (filterParam) rows = rows.filter(parseODataFilter(filterParam));
        rows = applyOrderBy(rows, orderbyParam || "Ebelp asc");
        const results = rows.map((it) =>
          applySelect(withMetadata(baseUrl, "PurchaseOrderItemSet", "PurchaseOrderItem", `Ebeln='${it.Ebeln}',Ebelp='${it.Ebelp}'`, it), selectParam)
        );
        return sendJson(res, 200, { d: inlineCount ? { results, __count: String(results.length) } : { results } });
      }

      if (nav === "ToHistory" && method === "GET") {
        let rows = poService.history.filter((h) => h.Ebeln === ebeln);
        rows = applyOrderBy(rows, orderbyParam || "Timestamp desc");
        const results = rows.map((h) =>
          applySelect(withMetadata(baseUrl, "ApprovalHistorySet", "ApprovalHistory", `'${h.LogId}'`, h), selectParam)
        );
        return sendJson(res, 200, { d: inlineCount ? { results, __count: String(results.length) } : { results } });
      }

      if (nav === "ToSupplier" && method === "GET") {
        const sup = poService.suppliers.find((s) => s.Lifnr === po.Lifnr);
        if (!sup) throw new ODataBusinessError(404, "SUPPLIER_NOT_FOUND", "Supplier not found.");
        return sendJson(res, 200, { d: withMetadata(baseUrl, "SupplierSet", "Supplier", `'${sup.Lifnr}'`, sup) });
      }

      if (method === "GET") {
        return sendJson(res, 200, { d: applySelect(formatPurchaseOrder(baseUrl, po, expandList), selectParam) });
      }

      if (method === "PUT" || method === "PATCH" || method === "MERGE") {
        const body = await readRequestBody(req);
        const updated = poService.updatePO(ebeln, body, userContext);
        if (method === "MERGE" || method === "PATCH") {
          res.writeHead(204, { "DataServiceVersion": "2.0", "X-CSRF-Token": csrfToken });
          return res.end();
        }
        return sendJson(res, 200, { d: formatPurchaseOrder(baseUrl, updated, expandList) });
      }

      if (method === "DELETE") {
        poService.deletePO(ebeln, userContext);
        res.writeHead(204, { "DataServiceVersion": "2.0", "X-CSRF-Token": csrfToken });
        return res.end();
      }
    }

    if (subPath === "/PurchaseOrderSet") {
      if (method === "GET") {
        let rows = [...poService.purchaseOrders];
        if (filterParam) {
          rows = rows.filter(parseODataFilter(filterParam));
        }
        if (searchParam) {
          const term = searchParam.toLowerCase();
          rows = rows.filter((po) =>
            po.Ebeln.toLowerCase().includes(term) ||
            po.VendorName.toLowerCase().includes(term) ||
            po.ShortDesc.toLowerCase().includes(term) ||
            po.Bukrs.toLowerCase().includes(term) ||
            po.Ernam.toLowerCase().includes(term)
          );
        }
        rows = applyOrderBy(rows, orderbyParam || "Bedat desc, Ebeln desc");
        const totalCount = rows.length;
        const skip = skipParam ? Math.max(0, Number(skipParam)) : 0;
        const top = topParam ? Math.max(0, Number(topParam)) : rows.length;
        rows = rows.slice(skip, skip + top);

        const results = rows.map((po) => applySelect(formatPurchaseOrder(baseUrl, po, expandList), selectParam));
        return sendJson(res, 200, { d: inlineCount ? { results, __count: String(totalCount) } : { results } });
      }

      if (method === "POST") {
        const body = await readRequestBody(req);
        const created = poService.createPO(body, userContext);
        return sendJson(res, 201, { d: formatPurchaseOrder(baseUrl, created, ["ToItems", "ToHistory"]) });
      }
    }

    if (subPath === "/PurchaseOrderSet/$count" && method === "GET") {
      let rows = [...poService.purchaseOrders];
      if (filterParam) rows = rows.filter(parseODataFilter(filterParam));
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "DataServiceVersion": "2.0" });
      return res.end(String(rows.length));
    }

    if (subPath === "/PurchaseOrderItemSet" && method === "GET") {
      let rows = [...poService.items];
      if (filterParam) rows = rows.filter(parseODataFilter(filterParam));
      rows = applyOrderBy(rows, orderbyParam || "Ebeln asc, Ebelp asc");
      const results = rows.map((it) =>
        applySelect(withMetadata(baseUrl, "PurchaseOrderItemSet", "PurchaseOrderItem", `Ebeln='${it.Ebeln}',Ebelp='${it.Ebelp}'`, it), selectParam)
      );
      return sendJson(res, 200, { d: inlineCount ? { results, __count: String(results.length) } : { results } });
    }

    if (subPath === "/ApprovalHistorySet" && method === "GET") {
      let rows = [...poService.history];
      if (filterParam) rows = rows.filter(parseODataFilter(filterParam));
      rows = applyOrderBy(rows, orderbyParam || "Timestamp desc");
      const results = rows.map((h) =>
        applySelect(withMetadata(baseUrl, "ApprovalHistorySet", "ApprovalHistory", `'${h.LogId}'`, h), selectParam)
      );
      return sendJson(res, 200, { d: inlineCount ? { results, __count: String(results.length) } : { results } });
    }

    if (subPath === "/SupplierSet" && method === "GET") {
      let rows = [...poService.suppliers];
      if (filterParam) rows = rows.filter(parseODataFilter(filterParam));
      rows = applyOrderBy(rows, orderbyParam || "Lifnr asc");
      const results = rows.map((s) =>
        applySelect(withMetadata(baseUrl, "SupplierSet", "Supplier", `'${s.Lifnr}'`, s), selectParam)
      );
      return sendJson(res, 200, { d: inlineCount ? { results, __count: String(results.length) } : { results } });
    }

    throw new ODataBusinessError(404, "RESOURCE_NOT_FOUND", `OData resource '${subPath}' not found.`);
  }

  const server = http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url, `http://${req.headers.host || "localhost:4004"}`);

      // Utility demo endpoints (healthcheck & demo reset)
      if (urlObj.pathname === "/api/health" && req.method === "GET") {
        return sendJson(res, 200, {
          status: "UP",
          service: "Z_MM_PO_APPROVAL_SRV (Simulated OData V2)",
          purchaseOrderCount: poService.purchaseOrders.length
        });
      }

      if (urlObj.pathname === "/api/demo/reset" && req.method === "POST") {
        poService.reset();
        return sendJson(res, 200, { status: "RESET_OK", purchaseOrderCount: poService.purchaseOrders.length });
      }

      if (urlObj.pathname.startsWith(SERVICE_PREFIX)) {
        return await handleODataRequest(req, res, urlObj);
      }

      return serveStatic(req, res, urlObj.pathname);
    } catch (err) {
      if (err instanceof ODataBusinessError) {
        return sendODataError(res, err.statusCode, err.code, err.message);
      }
      console.error("[Server Error]", err);
      return sendODataError(res, 500, "INTERNAL_SERVER_ERROR", err.message || "Unexpected server error.");
    }
  });

  return { server, poService };
}

if (require.main === module) {
  const port = Number(process.env.PORT || 4004);
  const { server } = createAppServer();
  server.listen(port, "127.0.0.1", () => {
    console.log(`SAP Purchase Order Approval & Management System running at http://127.0.0.1:${port}`);
    console.log(`OData V2 Service Metadata: http://127.0.0.1:${port}${SERVICE_PREFIX}/$metadata`);
  });
}

module.exports = { createAppServer, SERVICE_PREFIX };
