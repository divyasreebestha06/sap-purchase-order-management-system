sap.ui.define([
  "sap/ui/core/UIComponent",
  "sap/m/MessageBox",
  "com/enterprise/poapproval/model/models"
], function (UIComponent, MessageBox, models) {
  "use strict";

  return UIComponent.extend("com.enterprise.poapproval.Component", {
    metadata: {
      manifest: "json"
    },

    init: function () {
      UIComponent.prototype.init.apply(this, arguments);

      this.setModel(models.createDeviceModel(), "device");
      this.setModel(models.createSessionModel(), "session");

      this._syncODataHeaders();
      this._attachODataErrorHandling();

      this.getRouter().initialize();
    },

    _syncODataHeaders: function () {
      var oODataModel = this.getModel();
      var oSession = this.getModel("session");
      if (oODataModel && oSession) {
        oODataModel.setHeaders({
          "X-SAP-Role": oSession.getProperty("/role"),
          "X-SAP-User": oSession.getProperty("/userId")
        });
      }
    },

    switchRole: function (sRoleKey) {
      var oSession = this.getModel("session");
      if (sRoleKey === "Approver") {
        oSession.setData({
          role: "Approver",
          userId: "MGR_ROHAN",
          userName: "Rohan Sharma (Procurement Manager)",
          initials: "RS",
          isApprover: true,
          isEmployee: false
        });
      } else {
        oSession.setData({
          role: "Employee",
          userId: "BUYER_DIVYA",
          userName: "Divya Sree (Buyer)",
          initials: "DS",
          isApprover: false,
          isEmployee: true
        });
      }
      this._syncODataHeaders();
    },

    _attachODataErrorHandling: function () {
      var oODataModel = this.getModel();
      if (!oODataModel) {
        return;
      }

      oODataModel.attachMetadataFailed(function () {
        MessageBox.error("Failed to load OData service metadata ($metadata). Verify backend server availability.");
      });
    }
  });
});
