sap.ui.define([
  "com/enterprise/poapproval/controller/BaseController",
  "sap/m/MessageToast",
  "sap/m/MessageBox",
  "sap/ui/core/EventBus"
], function (BaseController, MessageToast, MessageBox) {
  "use strict";

  return BaseController.extend("com.enterprise.poapproval.controller.App", {
    onHomePress: function () {
      this.getRouter().navTo("worklist");
    },

    onRoleChange: function (oEvent) {
      var sKey = oEvent.getParameter("item").getKey();
      this.getOwnerComponent().switchRole(sKey);
      var sUser = this.getModel("session").getProperty("/userName");
      MessageToast.show("Switched active role to " + sUser);
    },

    onResetDemoData: function () {
      var that = this;
      MessageBox.confirm("Reset all Purchase Orders, line items, and workflow history back to initial sample data?", {
        title: "Reset Demo Dataset",
        onClose: function (sAction) {
          if (sAction !== MessageBox.Action.OK) {
            return;
          }
          fetch("/api/demo/reset", { method: "POST" })
            .then(function (res) {
              if (!res.ok) {
                throw new Error("Reset endpoint returned status " + res.status);
              }
              return res.json();
            })
            .then(function () {
              var oOData = that.getModel();
              if (oOData) {
                oOData.refresh(true);
              }
              that.getOwnerComponent().getEventBus().publish("po", "dataChanged");
              MessageToast.show("Demo dataset restored.");
              that.getRouter().navTo("worklist");
            })
            .catch(function (err) {
              MessageBox.error("Could not reset server demo data: " + err.message);
            });
        }
      });
    }
  });
});
