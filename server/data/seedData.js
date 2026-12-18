"use strict";

/**
 * Initial enterprise dataset mirroring SAP S/4HANA purchasing structures
 * (EKKO header, EKPO line items, LFA1 supplier master, and custom approval audit log).
 */
function createSeedData() {
  const suppliers = [
    {
      Lifnr: "0000100001",
      Name1: "TechCore Enterprise Solutions Pvt Ltd",
      City: "Bengaluru",
      Country: "IN",
      Email: "orders@techcore.example.com",
      PaymentTerms: "NT30",
      Rating: "A+"
    },
    {
      Lifnr: "0000100002",
      Name1: "Apex Industrial Components Ltd",
      City: "Pune",
      Country: "IN",
      Email: "sales@apexindustrial.example.com",
      PaymentTerms: "NT45",
      Rating: "A"
    },
    {
      Lifnr: "0000100003",
      Name1: "CloudScale Infrastructure Inc",
      City: "Hyderabad",
      Country: "IN",
      Email: "billing@cloudscale.example.com",
      PaymentTerms: "NT15",
      Rating: "A+"
    },
    {
      Lifnr: "0000100004",
      Name1: "Precision Robotics & Sensors GmbH",
      City: "Munich",
      Country: "DE",
      Email: "procurement@precision-rob.example.com",
      PaymentTerms: "NT30",
      Rating: "A"
    },
    {
      Lifnr: "0000100005",
      Name1: "Meridian Office & Ergonomics Corp",
      City: "Chennai",
      Country: "IN",
      Email: "supply@meridian.example.com",
      PaymentTerms: "NT30",
      Rating: "B+"
    }
  ];

  const purchaseOrders = [
    {
      Ebeln: "4500001001",
      Bukrs: "1000",
      Ekorg: "1000",
      Ekgrp: "001",
      Lifnr: "0000100001",
      VendorName: "TechCore Enterprise Solutions Pvt Ltd",
      ShortDesc: "Q4 Data Center Server & Rack Expansion",
      Status: "P",
      StatusText: "Pending Approval",
      Priority: "High",
      Netwr: "485000.00",
      Waers: "INR",
      Bedat: "2026-12-10",
      Eindt: "2026-12-28",
      Ernam: "BUYER_DIVYA",
      ApproverId: "",
      ApprovalComment: "Awaiting Procurement Manager release for DC Phase-2.",
      CostCenter: "CC-IT-101",
      CreatedAt: "2026-12-10T09:15:00Z",
      UpdatedAt: "2026-12-10T10:05:00Z"
    },
    {
      Ebeln: "4500001002",
      Bukrs: "1000",
      Ekorg: "1000",
      Ekgrp: "002",
      Lifnr: "0000100002",
      VendorName: "Apex Industrial Components Ltd",
      ShortDesc: "CNC Assembly Plant Preventive Spare Parts",
      Status: "P",
      StatusText: "Pending Approval",
      Priority: "Medium",
      Netwr: "142500.00",
      Waers: "INR",
      Bedat: "2026-12-11",
      Eindt: "2026-12-30",
      Ernam: "BUYER_ARJUN",
      ApproverId: "",
      ApprovalComment: "Submitted against annual maintenance budget.",
      CostCenter: "CC-MFG-204",
      CreatedAt: "2026-12-11T11:20:00Z",
      UpdatedAt: "2026-12-11T11:45:00Z"
    },
    {
      Ebeln: "4500001003",
      Bukrs: "1000",
      Ekorg: "1000",
      Ekgrp: "001",
      Lifnr: "0000100003",
      VendorName: "CloudScale Infrastructure Inc",
      ShortDesc: "SAP BTP & Kubernetes Enterprise Cluster Licenses",
      Status: "A",
      StatusText: "Approved",
      Priority: "High",
      Netwr: "320000.00",
      Waers: "INR",
      Bedat: "2026-12-04",
      Eindt: "2026-12-20",
      Ernam: "BUYER_DIVYA",
      ApproverId: "MGR_ROHAN",
      ApprovalComment: "Approved within FY26 Digital Transformation CapEx.",
      CostCenter: "CC-IT-101",
      CreatedAt: "2026-12-04T08:30:00Z",
      UpdatedAt: "2026-12-05T14:10:00Z"
    },
    {
      Ebeln: "4500001004",
      Bukrs: "2000",
      Ekorg: "US01",
      Ekgrp: "003",
      Lifnr: "0000100004",
      VendorName: "Precision Robotics & Sensors GmbH",
      ShortDesc: "Automated Warehouse Optical Barcode Scanners",
      Status: "A",
      StatusText: "Approved",
      Priority: "Medium",
      Netwr: "18400.00",
      Waers: "EUR",
      Bedat: "2026-12-02",
      Eindt: "2026-12-26",
      Ernam: "BUYER_ARJUN",
      ApproverId: "MGR_ROHAN",
      ApprovalComment: "Verified vendor quotation and ISO compliance.",
      CostCenter: "CC-LOG-310",
      CreatedAt: "2026-12-02T13:00:00Z",
      UpdatedAt: "2026-12-03T16:40:00Z"
    },
    {
      Ebeln: "4500001005",
      Bukrs: "1000",
      Ekorg: "1000",
      Ekgrp: "002",
      Lifnr: "0000100005",
      VendorName: "Meridian Office & Ergonomics Corp",
      ShortDesc: "Ergonomic Workstations for Engineering Floor",
      Status: "R",
      StatusText: "Rejected",
      Priority: "Low",
      Netwr: "210000.00",
      Waers: "INR",
      Bedat: "2026-12-07",
      Eindt: "2026-12-29",
      Ernam: "BUYER_DIVYA",
      ApproverId: "MGR_ROHAN",
      ApprovalComment: "Unit price exceeds negotiated rate-contract cap by 14%. Revise quote.",
      CostCenter: "CC-FAC-115",
      CreatedAt: "2026-12-07T10:15:00Z",
      UpdatedAt: "2026-12-08T15:25:00Z"
    },
    {
      Ebeln: "4500001006",
      Bukrs: "1000",
      Ekorg: "1000",
      Ekgrp: "001",
      Lifnr: "0000100001",
      VendorName: "TechCore Enterprise Solutions Pvt Ltd",
      ShortDesc: "Developer Laptops & Docking Stations Batch-03",
      Status: "D",
      StatusText: "Draft",
      Priority: "Medium",
      Netwr: "275000.00",
      Waers: "INR",
      Bedat: "2026-12-16",
      Eindt: "2027-01-12",
      Ernam: "BUYER_DIVYA",
      ApproverId: "",
      ApprovalComment: "Draft pending final quantity confirmation from IT Onboarding.",
      CostCenter: "CC-IT-105",
      CreatedAt: "2026-12-16T09:00:00Z",
      UpdatedAt: "2026-12-16T09:00:00Z"
    },
    {
      Ebeln: "4500001007",
      Bukrs: "2000",
      Ekorg: "US01",
      Ekgrp: "003",
      Lifnr: "0000100003",
      VendorName: "CloudScale Infrastructure Inc",
      ShortDesc: "Enterprise Observability & APM Annual Renewal",
      Status: "P",
      StatusText: "Pending Approval",
      Priority: "High",
      Netwr: "24500.00",
      Waers: "USD",
      Bedat: "2026-12-15",
      Eindt: "2026-12-31",
      Ernam: "BUYER_ARJUN",
      ApproverId: "",
      ApprovalComment: "Urgent renewal prior to year-end license expiration.",
      CostCenter: "CC-IT-101",
      CreatedAt: "2026-12-15T14:10:00Z",
      UpdatedAt: "2026-12-15T14:30:00Z"
    }
  ];

  const items = [
    {
      Ebeln: "4500001001",
      Ebelp: "00010",
      Matnr: "MAT-SRV-42U",
      Txz01: "Enterprise Blade Server Node Xeon Gold",
      Menge: "2.000",
      Meins: "EA",
      Netpr: "195000.00",
      Netwr: "390000.00",
      Werks: "1000",
      Lgort: "0001"
    },
    {
      Ebeln: "4500001001",
      Ebelp: "00020",
      Matnr: "MAT-NET-10G",
      Txz01: "10GbE Managed Core Switch 48-Port",
      Menge: "1.000",
      Meins: "EA",
      Netpr: "95000.00",
      Netwr: "95000.00",
      Werks: "1000",
      Lgort: "0001"
    },
    {
      Ebeln: "4500001002",
      Ebelp: "00010",
      Matnr: "MAT-BRG-SKF",
      Txz01: "Precision Spindle Bearing Assembly",
      Menge: "15.000",
      Meins: "PC",
      Netpr: "6500.00",
      Netwr: "97500.00",
      Werks: "1100",
      Lgort: "0002"
    },
    {
      Ebeln: "4500001002",
      Ebelp: "00020",
      Matnr: "MAT-HYD-VLV",
      Txz01: "High-Pressure Hydraulic Control Valve",
      Menge: "5.000",
      Meins: "PC",
      Netpr: "9000.00",
      Netwr: "45000.00",
      Werks: "1100",
      Lgort: "0002"
    },
    {
      Ebeln: "4500001003",
      Ebelp: "00010",
      Matnr: "MAT-CLD-BTP",
      Txz01: "SAP BTP Enterprise Runtime Subscription (Annual)",
      Menge: "1.000",
      Meins: "LIC",
      Netpr: "220000.00",
      Netwr: "220000.00",
      Werks: "1000",
      Lgort: "0001"
    },
    {
      Ebeln: "4500001003",
      Ebelp: "00020",
      Matnr: "MAT-CLD-K8S",
      Txz01: "Managed Kubernetes Production Nodes (4-Node Pack)",
      Menge: "2.000",
      Meins: "SET",
      Netpr: "50000.00",
      Netwr: "100000.00",
      Werks: "1000",
      Lgort: "0001"
    },
    {
      Ebeln: "4500001004",
      Ebelp: "00010",
      Matnr: "MAT-SCN-OPT",
      Txz01: "Industrial Fixed-Mount Barcode Scanner IP67",
      Menge: "8.000",
      Meins: "EA",
      Netpr: "2300.00",
      Netwr: "18400.00",
      Werks: "2000",
      Lgort: "0001"
    },
    {
      Ebeln: "4500001005",
      Ebelp: "00010",
      Matnr: "MAT-FUR-DSK",
      Txz01: "Motorized Sit-Stand Engineering Desk",
      Menge: "10.000",
      Meins: "EA",
      Netpr: "21000.00",
      Netwr: "210000.00",
      Werks: "1000",
      Lgort: "0003"
    },
    {
      Ebeln: "4500001006",
      Ebelp: "00010",
      Matnr: "MAT-LPT-PRO",
      Txz01: "16-inch Enterprise Developer Workstation 32GB",
      Menge: "2.000",
      Meins: "EA",
      Netpr: "125000.00",
      Netwr: "250000.00",
      Werks: "1000",
      Lgort: "0001"
    },
    {
      Ebeln: "4500001006",
      Ebelp: "00020",
      Matnr: "MAT-DCK-USB",
      Txz01: "Thunderbolt Dual-4K Universal Dock",
      Menge: "2.000",
      Meins: "EA",
      Netpr: "12500.00",
      Netwr: "25000.00",
      Werks: "1000",
      Lgort: "0001"
    },
    {
      Ebeln: "4500001007",
      Ebelp: "00010",
      Matnr: "MAT-APM-PRO",
      Txz01: "Full-Stack APM & Distributed Tracing License",
      Menge: "1.000",
      Meins: "LIC",
      Netpr: "24500.00",
      Netwr: "24500.00",
      Werks: "2000",
      Lgort: "0001"
    }
  ];

  const history = [
    {
      LogId: "LOG-0001",
      Ebeln: "4500001001",
      Action: "CREATED",
      ActorId: "BUYER_DIVYA",
      ActorRole: "Employee",
      Comments: "Created PO with 2 infrastructure line items.",
      Timestamp: "2026-12-10T09:15:00Z"
    },
    {
      LogId: "LOG-0002",
      Ebeln: "4500001001",
      Action: "SUBMITTED",
      ActorId: "BUYER_DIVYA",
      ActorRole: "Employee",
      Comments: "Submitted for procurement manager approval.",
      Timestamp: "2026-12-10T10:05:00Z"
    },
    {
      LogId: "LOG-0003",
      Ebeln: "4500001002",
      Action: "CREATED",
      ActorId: "BUYER_ARJUN",
      ActorRole: "Employee",
      Comments: "Created spare parts PO for Plant 1100.",
      Timestamp: "2026-12-11T11:20:00Z"
    },
    {
      LogId: "LOG-0004",
      Ebeln: "4500001002",
      Action: "SUBMITTED",
      ActorId: "BUYER_ARJUN",
      ActorRole: "Employee",
      Comments: "Submitted against annual maintenance budget.",
      Timestamp: "2026-12-11T11:45:00Z"
    },
    {
      LogId: "LOG-0005",
      Ebeln: "4500001003",
      Action: "CREATED",
      ActorId: "BUYER_DIVYA",
      ActorRole: "Employee",
      Comments: "Created cloud licensing PO.",
      Timestamp: "2026-12-04T08:30:00Z"
    },
    {
      LogId: "LOG-0006",
      Ebeln: "4500001003",
      Action: "SUBMITTED",
      ActorId: "BUYER_DIVYA",
      ActorRole: "Employee",
      Comments: "Routed for CapEx approval.",
      Timestamp: "2026-12-04T09:00:00Z"
    },
    {
      LogId: "LOG-0007",
      Ebeln: "4500001003",
      Action: "APPROVED",
      ActorId: "MGR_ROHAN",
      ActorRole: "Approver",
      Comments: "Approved within FY26 Digital Transformation CapEx.",
      Timestamp: "2026-12-05T14:10:00Z"
    },
    {
      LogId: "LOG-0008",
      Ebeln: "4500001004",
      Action: "CREATED",
      ActorId: "BUYER_ARJUN",
      ActorRole: "Employee",
      Comments: "Created warehouse scanner PO.",
      Timestamp: "2026-12-02T13:00:00Z"
    },
    {
      LogId: "LOG-0009",
      Ebeln: "4500001004",
      Action: "SUBMITTED",
      ActorId: "BUYER_ARJUN",
      ActorRole: "Employee",
      Comments: "Submitted with vendor quotation.",
      Timestamp: "2026-12-02T13:30:00Z"
    },
    {
      LogId: "LOG-0010",
      Ebeln: "4500001004",
      Action: "APPROVED",
      ActorId: "MGR_ROHAN",
      ActorRole: "Approver",
      Comments: "Verified vendor quotation and ISO compliance.",
      Timestamp: "2026-12-03T16:40:00Z"
    },
    {
      LogId: "LOG-0011",
      Ebeln: "4500001005",
      Action: "CREATED",
      ActorId: "BUYER_DIVYA",
      ActorRole: "Employee",
      Comments: "Created ergonomic workstation PO.",
      Timestamp: "2026-12-07T10:15:00Z"
    },
    {
      LogId: "LOG-0012",
      Ebeln: "4500001005",
      Action: "SUBMITTED",
      ActorId: "BUYER_DIVYA",
      ActorRole: "Employee",
      Comments: "Submitted for facilities approval.",
      Timestamp: "2026-12-07T10:30:00Z"
    },
    {
      LogId: "LOG-0013",
      Ebeln: "4500001005",
      Action: "REJECTED",
      ActorId: "MGR_ROHAN",
      ActorRole: "Approver",
      Comments: "Unit price exceeds negotiated rate-contract cap by 14%. Revise quote.",
      Timestamp: "2026-12-08T15:25:00Z"
    },
    {
      LogId: "LOG-0014",
      Ebeln: "4500001006",
      Action: "CREATED",
      ActorId: "BUYER_DIVYA",
      ActorRole: "Employee",
      Comments: "Saved initial draft for IT onboarding laptops.",
      Timestamp: "2026-12-16T09:00:00Z"
    },
    {
      LogId: "LOG-0015",
      Ebeln: "4500001007",
      Action: "CREATED",
      ActorId: "BUYER_ARJUN",
      ActorRole: "Employee",
      Comments: "Created APM renewal PO.",
      Timestamp: "2026-12-15T14:10:00Z"
    },
    {
      LogId: "LOG-0016",
      Ebeln: "4500001007",
      Action: "SUBMITTED",
      ActorId: "BUYER_ARJUN",
      ActorRole: "Employee",
      Comments: "Urgent renewal prior to year-end license expiration.",
      Timestamp: "2026-12-15T14:30:00Z"
    }
  ];

  return { suppliers, purchaseOrders, items, history };
}

module.exports = { createSeedData };
