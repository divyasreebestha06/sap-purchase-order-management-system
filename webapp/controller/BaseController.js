sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/core/routing/History",
  "sap/m/MessageBox"
], function (Controller, History, MessageBox) {
  "use strict";

  return Controller.extend("com.enterprise.poapproval.controller.BaseController", {
    getRouter: function () {
      return this.getOwnerComponent().getRouter();
    },

    getModel: function (sName) {
      return this.getView().getModel(sName) || this.getOwnerComponent().getModel(sName);
    },

    setModel: function (oModel, sName) {
      return this.getView().setModel(oModel, sName);
    },

    getResourceBundle: function () {
      return this.getOwnerComponent().getModel("i18n").getResourceBundle();
    },

    onNavBack: function () {
      var sPreviousHash = History.getInstance().getPreviousHash();
      if (sPreviousHash !== undefined) {
        window.history.go(-1);
      } else {
        this.getRouter().navTo("worklist", {}, true);
      }
    },

    parseODataError: function (oError) {
      var sDefault = "An unexpected service error occurred.";
      if (!oError) {
        return sDefault;
      }
      if (oError.responseText) {
        try {
          var oParsed = JSON.parse(oError.responseText);
          if (oParsed && oParsed.error && oParsed.error.message && oParsed.error.message.value) {
            return oParsed.error.message.value;
          }
        } catch (e) {
          // ignore JSON parse failure
        }
      }
      return oError.message || sDefault;
    },

    showODataError: function (oError, sTitle) {
      MessageBox.error(this.parseODataError(oError), {
        title: sTitle || "SAP Workflow Validation / Service Error"
      });
    },

    getRoleHeaders: function () {
      var oSession = this.getModel("session");
      return {
        "X-SAP-Role": oSession ? oSession.getProperty("/role") : "Employee",
        "X-SAP-User": oSession ? oSession.getProperty("/userId") : "BUYER_DIVYA"
      };
    }
  });
});
