sap.ui.define([
  "com/enterprise/poapproval/controller/BaseController",
  "com/enterprise/poapproval/model/formatter",
  "sap/ui/model/json/JSONModel",
  "sap/ui/core/Fragment",
  "sap/m/MessageToast",
  "sap/m/MessageBox"
], function (BaseController, formatter, JSONModel, Fragment, MessageToast, MessageBox) {
  "use strict";

  return BaseController.extend("com.enterprise.poapproval.controller.Detail", {
    formatter: formatter,

    onInit: function () {
      this.setModel(new JSONModel({}), "detail");
      this.setModel(new JSONModel({}), "poForm");
      this.setModel(new JSONModel({}), "decision");

      this.getRouter().getRoute("detail").attachPatternMatched(this._onRouteMatched, this);
    },

    _onRouteMatched: function (oEvent) {
      this._sEbeln = oEvent.getParameter("arguments").Ebeln;
      this._loadPurchaseOrder(this._sEbeln);
    },

    _loadPurchaseOrder: function (sEbeln) {
      var oODataModel = this.getModel();
      if (!oODataModel || !sEbeln) {
        return;
      }

      oODataModel.read("/PurchaseOrderSet('" + sEbeln + "')", {
        urlParameters: {
          "$expand": "ToItems,ToHistory,ToSupplier"
        },
        success: function (oData) {
          var aItems = (oData.ToItems && oData.ToItems.results) || [];
          var aHistory = (oData.ToHistory && oData.ToHistory.results) || [];
          aHistory.sort(function (a, b) {
            return String(b.Timestamp).localeCompare(String(a.Timestamp));
          });

          oData.items = aItems;
          oData.history = aHistory;
          this.getModel("detail").setData(oData);
        }.bind(this),
        error: function (oErr) {
          this.showODataError(oErr, "Could Not Load Purchase Order");
          this.getRouter().navTo("worklist", {}, true);
        }.bind(this)
      });
    },

    onApprovePress: function () {
      this._openDecisionDialog("Approve");
    },

    onRejectPress: function () {
      this._openDecisionDialog("Reject");
    },

    _openDecisionDialog: function (sAction) {
      var oPO = this.getModel("detail").getData();
      this.getModel("decision").setData({
        action: sAction,
        title: sAction === "Approve" ? "Approve Purchase Order " + oPO.Ebeln : "Reject Purchase Order " + oPO.Ebeln,
        ebeln: oPO.Ebeln,
        vendorName: oPO.VendorName,
        amountText: formatter.formatCurrency(oPO.Netwr, oPO.Waers),
        comment: "",
        placeholder: sAction === "Approve"
          ? "Optional approval note..."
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
        MessageBox.error("Please provide a rejection reason of at least 10 characters.", {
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
          this._loadPurchaseOrder(this._sEbeln);
          this.getOwnerComponent().getEventBus().publish("po", "dataChanged");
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
    },

    onSubmitPress: function () {
      var oODataModel = this.getModel();
      oODataModel.setHeaders(this.getRoleHeaders());
      oODataModel.callFunction("/SubmitPO", {
        method: "POST",
        urlParameters: {
          Ebeln: this._sEbeln,
          Comment: "Submitted from Purchase Order Object Page."
        },
        success: function () {
          MessageToast.show("PO " + this._sEbeln + " submitted for approval.");
          this._loadPurchaseOrder(this._sEbeln);
          this.getOwnerComponent().getEventBus().publish("po", "dataChanged");
        }.bind(this),
        error: function (oErr) {
          this.showODataError(oErr, "Submission Failed");
        }.bind(this)
      });
    },

    onEditPress: function () {
      var oPO = this.getModel("detail").getData();
      this.getModel("poForm").setData({
        mode: "edit",
        title: "Edit Purchase Order " + oPO.Ebeln,
        Ebeln: oPO.Ebeln,
        Bukrs: oPO.Bukrs,
        Ekorg: oPO.Ekorg,
        Ekgrp: oPO.Ekgrp,
        Lifnr: oPO.Lifnr,
        ShortDesc: oPO.ShortDesc,
        Priority: oPO.Priority,
        Waers: oPO.Waers,
        Eindt: oPO.Eindt,
        CostCenter: oPO.CostCenter,
        ApprovalComment: oPO.ApprovalComment,
        totalNetwr: oPO.Netwr,
        items: (oPO.items || []).map(function (it) {
          return {
            Ebelp: it.Ebelp,
            Matnr: it.Matnr,
            Txz01: it.Txz01,
            Menge: Number(it.Menge),
            Meins: it.Meins,
            Netpr: Number(it.Netpr),
            Netwr: it.Netwr,
            Werks: it.Werks,
            Lgort: it.Lgort
          };
        })
      });

      var oView = this.getView();
      if (!this._oEditDialog) {
        Fragment.load({
          id: oView.getId(),
          name: "com.enterprise.poapproval.view.fragments.CreateEditPODialog",
          controller: this
        }).then(function (oDialog) {
          this._oEditDialog = oDialog;
          oView.addDependent(oDialog);
          oDialog.open();
        }.bind(this));
      } else {
        this._oEditDialog.open();
      }
    },

    onAddFormItem: function () {
      var oForm = this.getModel("poForm");
      var aItems = oForm.getProperty("/items") || [];
      var sNext = String((aItems.length + 1) * 10).padStart(5, "0");
      aItems.push({
        Ebelp: sNext,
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
      this.onFormItemChange();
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
      this.onFormItemChange();
    },

    onFormItemChange: function () {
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

    onSaveDraftPO: function () {
      var oData = this.getModel("poForm").getData();
      var oPayload = {
        Bukrs: oData.Bukrs,
        Ekorg: oData.Ekorg,
        Ekgrp: oData.Ekgrp,
        Lifnr: oData.Lifnr,
        ShortDesc: (oData.ShortDesc || "").trim(),
        Priority: oData.Priority,
        Waers: oData.Waers,
        Eindt: oData.Eindt,
        CostCenter: oData.CostCenter,
        ApprovalComment: oData.ApprovalComment,
        ToItems: oData.items.map(function (it) {
          return {
            Ebelp: it.Ebelp,
            Matnr: it.Matnr,
            Txz01: (it.Txz01 || "").trim(),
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
      oODataModel.update("/PurchaseOrderSet('" + oData.Ebeln + "')", oPayload, {
        success: function () {
          this._oEditDialog.close();
          MessageToast.show("PO " + oData.Ebeln + " updated.");
          this._loadPurchaseOrder(this._sEbeln);
          this.getOwnerComponent().getEventBus().publish("po", "dataChanged");
        }.bind(this),
        error: function (oErr) {
          this.showODataError(oErr, "Could Not Update Purchase Order");
        }.bind(this)
      });
    },

    onSaveAndSubmitPO: function () {
      this.onSaveDraftPO();
    },

    onCloseCreateDialog: function () {
      if (this._oEditDialog) {
        this._oEditDialog.close();
      }
    },

    onDeletePress: function () {
      var that = this;
      MessageBox.confirm("Delete Purchase Order " + this._sEbeln + "? This action cannot be undone.", {
        title: "Confirm Deletion",
        onClose: function (sAction) {
          if (sAction !== MessageBox.Action.OK) {
            return;
          }
          var oODataModel = that.getModel();
          oODataModel.setHeaders(that.getRoleHeaders());
          oODataModel.remove("/PurchaseOrderSet('" + that._sEbeln + "')", {
            success: function () {
              MessageToast.show("PO " + that._sEbeln + " deleted.");
              that.getOwnerComponent().getEventBus().publish("po", "dataChanged");
              that.getRouter().navTo("worklist", {}, true);
            },
            error: function (oErr) {
              that.showODataError(oErr, "Delete Failed");
            }
          });
        }
      });
    }
  });
});
