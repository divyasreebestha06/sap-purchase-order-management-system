CLASS zcl_po_approval_test DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC
  FOR TESTING
  RISK LEVEL HARMLESS
  DURATION SHORT.

  PRIVATE SECTION.
    CLASS-DATA go_cds_env TYPE REF TO if_cds_test_environment.
    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.

    METHODS setup.
    METHODS test_submit_and_approve_flow FOR TESTING.
    METHODS test_reject_requires_reason   FOR TESTING.
ENDCLASS.

CLASS zcl_po_approval_test IMPLEMENTATION.

  METHOD class_setup.
    go_cds_env = cl_cds_test_environment=>create_for_multiple_cds(
      i_for_entities = VALUE #( ( i_name = 'ZI_PURCHASEORDER' )
                                ( i_name = 'ZI_PURCHASEORDERITEM' ) ) ).
  ENDMETHOD.

  METHOD class_teardown.
    go_cds_env->destroy( ).
  ENDMETHOD.

  METHOD setup.
    go_cds_env->clear_doubles( ).
  ENDMETHOD.

  METHOD test_submit_and_approve_flow.
    DATA lt_header TYPE STANDARD TABLE OF zpo_header WITH EMPTY KEY.
    lt_header = VALUE #( (
      ebeln      = '4500009001'
      bukrs      = '1000'
      ekorg      = '1000'
      ekgrp      = '001'
      lifnr      = '0000100001'
      short_desc = 'ABAP Unit Test PO'
      status     = 'D'
      priority   = 'Medium'
      netwr      = '50000.00'
      waers      = 'INR'
      bedat      = '20261210'
      eindt      = '20261228'
      ernam      = 'TEST_BUYER'
    ) ).
    go_cds_env->insert_test_data( lt_header ).

    MODIFY ENTITIES OF zi_purchaseorder
      ENTITY PurchaseOrder
      EXECUTE submitPO FROM VALUE #( ( Ebeln = '4500009001' ) )
      REPORTED DATA(ls_reported)
      FAILED DATA(ls_failed).

    cl_abap_unit_assert=>assert_initial( ls_failed-purchaseorder ).

    READ ENTITIES OF zi_purchaseorder
      ENTITY PurchaseOrder
      FIELDS ( Status ) WITH VALUE #( ( Ebeln = '4500009001' ) )
      RESULT DATA(lt_res).

    cl_abap_unit_assert=>assert_equals(
      act = lt_res[ 1 ]-Status
      exp = 'P' ).
  ENDMETHOD.

  METHOD test_reject_requires_reason.
    DATA lt_header TYPE STANDARD TABLE OF zpo_header WITH EMPTY KEY.
    lt_header = VALUE #( (
      ebeln      = '4500009002'
      bukrs      = '1000'
      ekorg      = '1000'
      ekgrp      = '001'
      lifnr      = '0000100001'
      short_desc = 'ABAP Unit Reject Validation'
      status     = 'P'
      priority   = 'High'
      netwr      = '25000.00'
      waers      = 'INR'
      bedat      = '20261210'
      eindt      = '20261228'
      ernam      = 'TEST_BUYER'
    ) ).
    go_cds_env->insert_test_data( lt_header ).

    MODIFY ENTITIES OF zi_purchaseorder
      ENTITY PurchaseOrder
      EXECUTE rejectPO FROM VALUE #( ( Ebeln = '4500009002' %param-reason = 'short' ) )
      REPORTED DATA(ls_reported)
      FAILED DATA(ls_failed).

    cl_abap_unit_assert=>assert_not_initial( ls_failed-purchaseorder ).
  ENDMETHOD.

ENDCLASS.
