sap.ui.define([
  "sap/ui/model/json/JSONModel",
  "sap/ui/Device"
], function (JSONModel, Device) {
  "use strict";

  return {
    createDeviceModel: function () {
      var oModel = new JSONModel(Device);
      oModel.setDefaultBindingMode("OneWay");
      return oModel;
    },

    createSessionModel: function () {
      return new JSONModel({
        role: "Approver",
        userId: "MGR_ROHAN",
        userName: "Rohan Sharma (Procurement Manager)",
        initials: "RS",
        isApprover: true,
        isEmployee: false
      });
    }
  };
});
