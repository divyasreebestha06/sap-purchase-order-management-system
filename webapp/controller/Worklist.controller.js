sap.ui.define([
  "com/enterprise/poapproval/controller/BaseController",
  "com/enterprise/poapproval/model/formatter",
  "sap/ui/model/json/JSONModel",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/ui/model/Sorter",
  "sap/ui/core/Fragment",
  "sap/m/MessageToast",
  "sap/m/MessageBox"
], function (
  BaseController,
  formatter,
  JSONModel,
  Filter,
  FilterOperator,
  Sorter,
  Fragment,
  MessageToast,
  MessageBox
) {
  "use strict";

  return BaseController.extend("com.enterprise.poapproval.controller.Worklist", {
    formatter: formatter,

    onInit: function () {
      this.setModel(new JSONModel({
        totalCount: 0,
        pendingCount: 0,
        approvedCount: 0,
        rejectedCount: 0,
        draftCount: 0,
        filteredCount: 0,
        pendingValueText: "0.00"
      }), "kpi");

      this.setModel(new JSONModel({
        status: "ALL",
        search: "",
        bukrs: "ALL",
        priority: "ALL",
        sortBy: "Bedat_desc"
      }), "filter");

      this.setModel(new JSONModel({}), "poForm");
      this.setModel(new JSONModel({}), "decision");

      this.getOwnerComponent().getEventBus().subscribe("po", "dataChanged", this._onExternalDataChanged, this);
      this.getRouter().getRoute("worklist").attachPatternMatched(this._onRouteMatched, this);
    },

    onExit: function () {
      this.getOwnerComponent().getEventBus().unsubscribe("po", "dataChanged", this._onExternalDataChanged, this);
    },

    _onRouteMatched: function () {
      this.onRefresh();
    },

    _onExternalDataChanged: function () {
      this.onRefresh();
    },

    onRefresh: function () {
      var oTable = this.byId("poTable");
      var oBinding = oTable && oTable.getBinding("items");
      if (oBinding) {
        oBinding.refresh(true);
      }
      this._refreshKpiSummary();
    },

    onTableDataReceived: function () {
      var oBinding = this.byId("poTable").getBinding("items");
      if (oBinding) {
        this.getModel("kpi").setProperty("/filteredCount", oBinding.getLength());
      }
      this._refreshKpiSummary();
    },

    _refreshKpiSummary: function () {
      var oODataModel = this.getModel();
      var oKpiModel = this.getModel("kpi");
      if (!oODataModel || !oKpiModel) {
        return;
      }

      oODataModel.read("/PurchaseOrderSet", {
        success: function (oData) {
          var aRows = (oData && oData.results) || [];
          var iPending = 0, iApproved = 0, iRejected = 0, iDraft = 0;
          var fPendingInr = 0;
          var mRates = { INR: 1, USD: 85, EUR: 92, GBP: 108 };

          aRows.forEach(function (po) {
            if (po.Status === "P") {
              iPending++;
              fPendingInr += Number(po.Netwr || 0) * (mRates[po.Waers] || 1);
            } else if (po.Status === "A") {
              iApproved++;
            } else if (po.Status === "R") {
              iRejected++;
            } else if (po.Status === "D") {
              iDraft++;
            }
          });

          oKpiModel.setProperty("/totalCount", aRows.length);
          oKpiModel.setProperty("/pendingCount", iPending);
          oKpiModel.setProperty("/approvedCount", iApproved);
          oKpiModel.setProperty("/rejectedCount", iRejected);
          oKpiModel.setProperty("/draftCount", iDraft);
          oKpiModel.setProperty("/pendingValueText", "₹ " + Math.round(fPendingInr).toLocaleString("en-IN"));

          var oBinding = this.byId("poTable").getBinding("items");
          if (oBinding) {
            oKpiModel.setProperty("/filteredCount", oBinding.getLength());
          }
        }.bind(this)
      });
    },

    _applyFilters: function () {
      var oFilterData = this.getModel("filter").getData();
      var aFilters = [];

      if (oFilterData.status && oFilterData.status !== "ALL") {
        aFilters.push(new Filter("Status", FilterOperator.EQ, oFilterData.status));
      }
      if (oFilterData.bukrs && oFilterData.bukrs !== "ALL") {
        aFilters.push(new Filter("Bukrs", FilterOperator.EQ, oFilterData.bukrs));
      }
      if (oFilterData.priority && oFilterData.priority !== "ALL") {
        aFilters.push(new Filter("Priority", FilterOperator.EQ, oFilterData.priority));
      }
      if (oFilterData.search && oFilterData.search.trim()) {
        var sQuery = oFilterData.search.trim();
        aFilters.push(new Filter({
          filters: [
            new Filter("Ebeln", FilterOperator.Contains, sQuery),
            new Filter("VendorName", FilterOperator.Contains, sQuery),
            new Filter("ShortDesc", FilterOperator.Contains, sQuery),
            new Filter("Ernam", FilterOperator.Contains, sQuery)
          ],
          and: false
        }));
      }

      var oBinding = this.byId("poTable").getBinding("items");
      if (oBinding) {
        oBinding.filter(aFilters);
      }
    },

    onTabSelect: function (oEvent) {
      this.getModel("filter").setProperty("/status", oEvent.getParameter("key"));
      this._applyFilters();
    },

    onSearch: function (oEvent) {
      this.getModel("filter").setProperty("/search", oEvent.getParameter("query") || "");
      this._applyFilters();
    },

    onSearchLive: function (oEvent) {
      this.getModel("filter").setProperty("/search", oEvent.getParameter("newValue") || "");
      this._applyFilters();
    },

    onFilterChange: function () {
      this._applyFilters();
    },

    onSortChange: function (oEvent) {
      var sKey = oEvent.getParameter("selectedItem").getKey();
      var aParts = sKey.split("_");
      var oBinding = this.byId("poTable").getBinding("items");
      if (oBinding) {
        oBinding.sort(new Sorter(aParts[0], aParts[1] === "desc"));
      }
    },

    onClearFilters: function () {
      this.getModel("filter").setData({
        status: "ALL",
        search: "",
        bukrs: "ALL",
        priority: "ALL",
        sortBy: "Bedat_desc"
      });
      this.byId("poSearchField").setValue("");
      this._applyFilters();
      this.byId("poTable").getBinding("items").sort(new Sorter("Bedat", true));
    },

    onSelectPO: function (oEvent) {
      var oCtx = oEvent.getSource().getBindingContext();
      var sEbeln = oCtx.getProperty("Ebeln");
      this.getRouter().navTo("detail", { Ebeln: sEbeln });
    },

    onOpenCreateDialog: function () {
      var oToday = new Date();
      var oDelivery = new Date(oToday.getTime() + 14 * 24 * 60 * 60 * 1000);
      var sDelivery = oDelivery.toISOString().slice(0, 10);

      this.getModel("poForm").setData({
        mode: "create",
        title: "Create New Purchase Order",
        Ebeln: "",
        Bukrs: "1000",
        Ekorg: "1000",
        Ekgrp: "001",
        Lifnr: "0000100001",
        ShortDesc: "",
        Priority: "Medium",
        Waers: "INR",
        Eindt: sDelivery,
        CostCenter: "CC-IT-101",
        ApprovalComment: "",
        totalNetwr: "0.00",
        items: [
          {
            Ebelp: "00010",
            Matnr: "MAT-1001",
            Txz01: "",
            Menge: 1,
            Meins: "EA",
            Netpr: 1000,
            Netwr: "1000.00",
            Werks: "1000",
            Lgort: "0001"
          }
        ]
      });
      this._recalcFormTotal();
      this._openCreateEditFragment();
    },

    _openCreateEditFragment: function () {
      var oView = this.getView();
      if (!this._oCreateDialog) {
        Fragment.load({
          id: oView.getId(),
          name: "com.enterprise.poapproval.view.fragments.CreateEditPODialog",
          controller: this
        }).then(function (oDialog) {
          this._oCreateDialog = oDialog;
          oView.addDependent(oDialog);
          oDialog.open();
        }.bind(this));
      } else {
        this._oCreateDialog.open();
      }
    },

    onAddFormItem: function () {
      var oForm = this.getModel("poForm");
      var aItems = oForm.getProperty("/items") || [];
      var sNextItemNo = String((aItems.length + 1) * 10).padStart(5, "0");
      aItems.push({
        Ebelp: sNextItemNo,
        Matnr: "MAT-" + (1001 + aItems.length),
        Txz01: "",
        Menge: 1,
        Meins: "EA",
        Netpr: 1000,
        Netwr: "1000.00",
        Werks: "1000",
        Lgort: "0001"
      });
      oForm.setProperty("/items", aItems);
      this._recalcFormTotal();
    },

    onRemoveFormItem: function (oEvent) {
      var oForm = this.getModel("poForm");
      var aItems = oForm.getProperty("/items") || [];
      if (aItems.length <= 1) {
        MessageToast.show("At least one line item is required.");
        return;
      }
      var sPath = oEvent.getSource().getBindingContext("poForm").getPath();
      var iIdx = Number(sPath.split("/").pop());
      aItems.splice(iIdx, 1);
      aItems.forEach(function (it, idx) {
        it.Ebelp = String((idx + 1) * 10).padStart(5, "0");
      });
      oForm.setProperty("/items", aItems);
      this._recalcFormTotal();
    },

    onFormItemChange: function () {
      this._recalcFormTotal();
    },

    _recalcFormTotal: function () {
      var oForm = this.getModel("poForm");
      var aItems = oForm.getProperty("/items") || [];
      var fTotal = 0;
      aItems.forEach(function (it) {
        var fLine = (Number(it.Menge) || 0) * (Number(it.Netpr) || 0);
        it.Netwr = fLine.toFixed(2);
        fTotal += fLine;
      });
      oForm.setProperty("/totalNetwr", fTotal.toFixed(2));
      oForm.refresh(true);
    },

    _validateForm: function (oData) {
      if (!oData.ShortDesc || !oData.ShortDesc.trim()) {
        return "Order Description is mandatory.";
      }
      if (!oData.Lifnr) {
        return "Supplier / Vendor is mandatory.";
      }
      if (!oData.Eindt || !/^\d{4}-\d{2}-\d{2}$/.test(oData.Eindt)) {
        return "Valid Delivery Date (YYYY-MM-DD) is required.";
      }
      if (!oData.items || oData.items.length === 0) {
        return "At least one Purchase Order line item is required.";
      }
      for (var i = 0; i < oData.items.length; i++) {
        var it = oData.items[i];
        if (!it.Txz01 || !it.Txz01.trim()) {
          return "Item " + (i + 1) + ": Material/Service Description is required.";
        }
        if (Number(it.Menge) <= 0 || Number(it.Netpr) <= 0) {
          return "Item " + (i + 1) + ": Quantity and Net Price must be greater than zero.";
        }
      }
      return null;
    },

    onSaveDraftPO: function () {
      this._submitFormPO("D");
    },

    onSaveAndSubmitPO: function () {
      this._submitFormPO("P");
    },

    _submitFormPO: function (sTargetStatus) {
      var oData = this.getModel("poForm").getData();
      var sValidationErr = this._validateForm(oData);
      if (sValidationErr) {
        MessageBox.error(sValidationErr, { title: "Validation Error" });
        return;
      }

      var oPayload = {
        Bukrs: oData.Bukrs,
        Ekorg: oData.Ekorg,
        Ekgrp: oData.Ekgrp,
        Lifnr: oData.Lifnr,
        ShortDesc: oData.ShortDesc.trim(),
        Priority: oData.Priority,
        Waers: oData.Waers,
        Eindt: oData.Eindt,
        CostCenter: oData.CostCenter,
        ApprovalComment: oData.ApprovalComment,
        Status: sTargetStatus,
        ToItems: oData.items.map(function (it) {
          return {
            Ebelp: it.Ebelp,
            Matnr: it.Matnr,
            Txz01: it.Txz01.trim(),
            Menge: String(Number(it.Menge).toFixed(3)),
            Meins: it.Meins,
            Netpr: String(Number(it.Netpr).toFixed(2)),
            Werks: it.Werks,
            Lgort: it.Lgort
          };
        })
      };

      var oODataModel = this.getModel();
      oODataModel.setHeaders(this.getRoleHeaders());
      oODataModel.create("/PurchaseOrderSet", oPayload, {
        success: function (oCreated) {
          this._oCreateDialog.close();
          MessageToast.show(
            sTargetStatus === "P"
              ? "PO " + oCreated.Ebeln + " created and submitted for approval."
              : "PO " + oCreated.Ebeln + " saved as Draft."
          );
          this.onRefresh();
        }.bind(this),
        error: function (oErr) {
          this.showODataError(oErr, "Could Not Create Purchase Order");
        }.bind(this)
      });
    },

    onCloseCreateDialog: function () {
      if (this._oCreateDialog) {
        this._oCreateDialog.close();
      }
    },

    onQuickApprove: function (oEvent) {
      var oPO = oEvent.getSource().getBindingContext().getObject();
      this._openDecisionDialog("Approve", oPO);
    },

    onQuickReject: function (oEvent) {
      var oPO = oEvent.getSource().getBindingContext().getObject();
      this._openDecisionDialog("Reject", oPO);
    },

    onQuickSubmit: function (oEvent) {
      var oPO = oEvent.getSource().getBindingContext().getObject();
      var oODataModel = this.getModel();
      oODataModel.setHeaders(this.getRoleHeaders());
      oODataModel.callFunction("/SubmitPO", {
        method: "POST",
        urlParameters: {
          Ebeln: oPO.Ebeln,
          Comment: "Submitted for management review."
        },
        success: function () {
          MessageToast.show("PO " + oPO.Ebeln + " submitted for approval.");
          this.onRefresh();
        }.bind(this),
        error: function (oErr) {
          this.showODataError(oErr, "Submission Failed");
        }.bind(this)
      });
    },

    _openDecisionDialog: function (sAction, oPO) {
      this.getModel("decision").setData({
        action: sAction,
        title: sAction === "Approve" ? "Approve Purchase Order " + oPO.Ebeln : "Reject Purchase Order " + oPO.Ebeln,
        ebeln: oPO.Ebeln,
        vendorName: oPO.VendorName,
        amountText: formatter.formatCurrency(oPO.Netwr, oPO.Waers),
        comment: "",
        placeholder: sAction === "Approve"
          ? "Optional approval note (e.g., Approved within Q4 budget)..."
          : "Mandatory rejection reason (minimum 10 characters)...",
        requireReason: sAction === "Reject"
      });

      var oView = this.getView();
      if (!this._oDecisionDialog) {
        Fragment.load({
          id: oView.getId(),
          name: "com.enterprise.poapproval.view.fragments.DecisionDialog",
          controller: this
        }).then(function (oDialog) {
          this._oDecisionDialog = oDialog;
          oView.addDependent(oDialog);
          oDialog.open();
        }.bind(this));
      } else {
        this._oDecisionDialog.open();
      }
    },

    onConfirmDecision: function () {
      var oDec = this.getModel("decision").getData();
      var sComment = (oDec.comment || "").trim();

      if (oDec.action === "Reject" && sComment.length < 10) {
        MessageBox.error("Please provide a clear rejection reason of at least 10 characters.", {
          title: "Rejection Reason Required"
        });
        return;
      }

      var oODataModel = this.getModel();
      oODataModel.setHeaders(this.getRoleHeaders());

      var sFn = oDec.action === "Approve" ? "/ApprovePO" : "/RejectPO";
      var oParams = oDec.action === "Approve"
        ? { Ebeln: oDec.ebeln, Comment: sComment || "Approved by Procurement Manager." }
        : { Ebeln: oDec.ebeln, Reason: sComment };

      oODataModel.callFunction(sFn, {
        method: "POST",
        urlParameters: oParams,
        success: function () {
          this._oDecisionDialog.close();
          MessageToast.show("PO " + oDec.ebeln + (oDec.action === "Approve" ? " approved." : " rejected."));
          this.onRefresh();
        }.bind(this),
        error: function (oErr) {
          this.showODataError(oErr, "Workflow Action Failed");
        }.bind(this)
      });
    },

    onCancelDecision: function () {
      if (this._oDecisionDialog) {
        this._oDecisionDialog.close();
      }
    }
  });
});
