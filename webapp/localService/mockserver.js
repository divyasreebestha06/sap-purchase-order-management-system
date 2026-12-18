sap.ui.define([
  "sap/ui/core/util/MockServer",
  "sap/base/Log"
], function (MockServer, Log) {
  "use strict";

  return {
    init: function () {
      var oMockServer = new MockServer({
        rootUri: "/sap/opu/odata/sap/Z_MM_PO_APPROVAL_SRV/"
      });

      MockServer.config({
        autoRespond: true,
        autoRespondAfter: 150
      });

      var sPath = sap.ui.require.toUrl("com/enterprise/poapproval/localService");
      oMockServer.simulate(sPath + "/metadata.xml", {
        sMockdataBaseUrl: sPath + "/mockdata",
        bGenerateMissingMockData: false
      });

      var aRequests = oMockServer.getRequests();

      // Custom Function Import handlers: ApprovePO, RejectPO, SubmitPO
      aRequests.push({
        method: "POST",
        path: new RegExp("ApprovePO.*"),
        response: function (oXhr) {
          var oParams = new URLSearchParams(oXhr.url.split("?")[1] || "");
          var sEbeln = (oParams.get("Ebeln") || "").replace(/'/g, "");
          var sComment = (oParams.get("Comment") || "Approved via MockServer").replace(/'/g, "");
          var aOrders = oMockServer.getEntitySetData("PurchaseOrderSet");
          var oTarget = aOrders.find(function (p) { return p.Ebeln === sEbeln; });
          if (!oTarget) {
            oXhr.respondJSON(404, {}, JSON.stringify({ error: { message: { value: "PO not found" } } }));
            return true;
          }
          oTarget.Status = "A";
          oTarget.StatusText = "Approved";
          oTarget.ApproverId = "MGR_ROHAN";
          oTarget.ApprovalComment = sComment;
          oMockServer.setEntitySetData("PurchaseOrderSet", aOrders);
          oXhr.respondJSON(200, {}, JSON.stringify({ d: oTarget }));
          return true;
        }
      });

      aRequests.push({
        method: "POST",
        path: new RegExp("RejectPO.*"),
        response: function (oXhr) {
          var oParams = new URLSearchParams(oXhr.url.split("?")[1] || "");
          var sEbeln = (oParams.get("Ebeln") || "").replace(/'/g, "");
          var sReason = (oParams.get("Reason") || "").replace(/'/g, "");
          if (sReason.trim().length < 10) {
            oXhr.respondJSON(400, {}, JSON.stringify({
              error: { message: { value: "Rejection reason must be at least 10 characters." } }
            }));
            return true;
          }
          var aOrders = oMockServer.getEntitySetData("PurchaseOrderSet");
          var oTarget = aOrders.find(function (p) { return p.Ebeln === sEbeln; });
          if (!oTarget) {
            oXhr.respondJSON(404, {}, JSON.stringify({ error: { message: { value: "PO not found" } } }));
            return true;
          }
          oTarget.Status = "R";
          oTarget.StatusText = "Rejected";
          oTarget.ApproverId = "MGR_ROHAN";
          oTarget.ApprovalComment = sReason;
          oMockServer.setEntitySetData("PurchaseOrderSet", aOrders);
          oXhr.respondJSON(200, {}, JSON.stringify({ d: oTarget }));
          return true;
        }
      });

      aRequests.push({
        method: "POST",
        path: new RegExp("SubmitPO.*"),
        response: function (oXhr) {
          var oParams = new URLSearchParams(oXhr.url.split("?")[1] || "");
          var sEbeln = (oParams.get("Ebeln") || "").replace(/'/g, "");
          var sComment = (oParams.get("Comment") || "Submitted via MockServer").replace(/'/g, "");
          var aOrders = oMockServer.getEntitySetData("PurchaseOrderSet");
          var oTarget = aOrders.find(function (p) { return p.Ebeln === sEbeln; });
          if (!oTarget) {
            oXhr.respondJSON(404, {}, JSON.stringify({ error: { message: { value: "PO not found" } } }));
            return true;
          }
          oTarget.Status = "P";
          oTarget.StatusText = "Pending Approval";
          oTarget.ApprovalComment = sComment;
          oMockServer.setEntitySetData("PurchaseOrderSet", aOrders);
          oXhr.respondJSON(200, {}, JSON.stringify({ d: oTarget }));
          return true;
        }
      });

      oMockServer.setRequests(aRequests);
      oMockServer.start();
      Log.info("SAPUI5 MockServer started for Z_MM_PO_APPROVAL_SRV");
    }
  };
});
