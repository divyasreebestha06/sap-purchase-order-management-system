sap.ui.define([], function () {
  "use strict";

  return {
    statusState: function (sStatus) {
      switch (sStatus) {
        case "A": return "Success";
        case "P": return "Warning";
        case "R": return "Error";
        case "D":
        default: return "Information";
      }
    },

    statusIcon: function (sStatus) {
      switch (sStatus) {
        case "A": return "sap-icon://accept";
        case "P": return "sap-icon://pending";
        case "R": return "sap-icon://decline";
        case "D":
        default: return "sap-icon://edit";
      }
    },

    priorityState: function (sPriority) {
      switch (sPriority) {
        case "High": return "Error";
        case "Medium": return "Warning";
        case "Low": return "Success";
        default: return "None";
      }
    },

    actionState: function (sAction) {
      switch (sAction) {
        case "APPROVED": return "Success";
        case "REJECTED": return "Error";
        case "SUBMITTED": return "Warning";
        case "CREATED": return "Information";
        default: return "None";
      }
    },

    actionIcon: function (sAction) {
      switch (sAction) {
        case "APPROVED": return "sap-icon://sys-enter-2";
        case "REJECTED": return "sap-icon://sys-cancel-2";
        case "SUBMITTED": return "sap-icon://paper-plane";
        case "CREATED": return "sap-icon://add-document";
        default: return "sap-icon://history";
      }
    },

    formatCurrency: function (vAmount, sCurrency) {
      var nVal = Number(vAmount || 0);
      var sFormatted = nVal.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return sCurrency ? sFormatted + " " + sCurrency : sFormatted;
    },

    formatQuantity: function (vQty, sUnit) {
      var nVal = Number(vQty || 0);
      var sQty = Number.isInteger(nVal) ? String(nVal) : nVal.toFixed(2);
      return sUnit ? sQty + " " + sUnit : sQty;
    },

    formatTimestamp: function (sIso) {
      if (!sIso) {
        return "-";
      }
      var oDate = new Date(sIso);
      if (isNaN(oDate.getTime())) {
        return sIso;
      }
      return oDate.toLocaleString("en-IN", {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      });
    },

    canApproveOrReject: function (sStatus, bIsApprover) {
      return Boolean(bIsApprover && sStatus === "P");
    },

    canSubmit: function (sStatus, bIsEmployee) {
      return Boolean(bIsEmployee && (sStatus === "D" || sStatus === "R"));
    },

    canEdit: function (sStatus, bIsEmployee) {
      return Boolean(bIsEmployee && (sStatus === "D" || sStatus === "R"));
    },

    canDelete: function (sStatus, bIsEmployee) {
      return Boolean(bIsEmployee && (sStatus === "D" || sStatus === "R"));
    }
  };
});
