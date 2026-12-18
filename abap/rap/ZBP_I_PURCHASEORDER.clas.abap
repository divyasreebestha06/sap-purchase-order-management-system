CLASS zbp_i_purchaseorder DEFINITION PUBLIC ABSTRACT FINAL FOR BEHAVIOR OF zi_purchaseorder.
ENDCLASS.

CLASS zbp_i_purchaseorder IMPLEMENTATION.
ENDCLASS.

CLASS lhc_purchaseorder DEFINITION INHERITING FROM cl_abap_behavior_handler.
  PRIVATE SECTION.
    CONSTANTS:
      BEGIN OF c_status,
        draft    TYPE c LENGTH 1 VALUE 'D',
        pending  TYPE c LENGTH 1 VALUE 'P',
        approved TYPE c LENGTH 1 VALUE 'A',
        rejected TYPE c LENGTH 1 VALUE 'R',
      END OF c_status.

    METHODS get_instance_features FOR INSTANCE FEATURES
      IMPORTING keys REQUEST requested_features FOR PurchaseOrder RESULT result.

    METHODS get_instance_authorizations FOR INSTANCE AUTHORIZATION
      IMPORTING keys REQUEST requested_authorizations FOR PurchaseOrder RESULT result.

    METHODS submitPO FOR MODIFY
      IMPORTING keys FOR ACTION PurchaseOrder~submitPO RESULT result.

    METHODS approvePO FOR MODIFY
      IMPORTING keys FOR ACTION PurchaseOrder~approvePO RESULT result.

    METHODS rejectPO FOR MODIFY
      IMPORTING keys FOR ACTION PurchaseOrder~rejectPO RESULT result.

    METHODS validateDeliveryDate FOR VALIDATE ON SAVE
      IMPORTING keys FOR PurchaseOrder~validateDeliveryDate.

    METHODS setInitialStatus FOR DETERMINE ON MODIFY
      IMPORTING keys FOR PurchaseOrder~setInitialStatus.
ENDCLASS.

CLASS lhc_purchaseorder IMPLEMENTATION.

  METHOD get_instance_features.
    READ ENTITIES OF zi_purchaseorder IN LOCAL MODE
      ENTITY PurchaseOrder
      FIELDS ( Status ) WITH CORRESPONDING #( keys )
      RESULT DATA(lt_orders).

    result = VALUE #( FOR ls_po IN lt_orders (
      %tky             = ls_po-%tky
      %action-submitPO = COND #( WHEN ls_po-Status = c_status-draft OR ls_po-Status = c_status-rejected
                                 THEN if_abap_behv=>fc-o-enabled
                                 ELSE if_abap_behv=>fc-o-disabled )
      %action-approvePO = COND #( WHEN ls_po-Status = c_status-pending
                                  THEN if_abap_behv=>fc-o-enabled
                                  ELSE if_abap_behv=>fc-o-disabled )
      %action-rejectPO  = COND #( WHEN ls_po-Status = c_status-pending
                                  THEN if_abap_behv=>fc-o-enabled
                                  ELSE if_abap_behv=>fc-o-disabled )
    ) ).
  ENDMETHOD.

  METHOD get_instance_authorizations.
    " Check SAP Purchasing Group / Plant authorization object M_BEST_WRK
    AUTHORITY-CHECK OBJECT 'M_BEST_WRK'
      ID 'ACTVT' FIELD '02'.
    DATA(lv_has_auth) = xsdbool( sy-subrc = 0 ).

    READ ENTITIES OF zi_purchaseorder IN LOCAL MODE
      ENTITY PurchaseOrder
      FIELDS ( Status ) WITH CORRESPONDING #( keys )
      RESULT DATA(lt_orders).

    result = VALUE #( FOR ls_po IN lt_orders (
      %tky              = ls_po-%tky
      %action-approvePO = COND #( WHEN lv_has_auth = abap_true
                                  THEN if_abap_behv=>auth-allowed
                                  ELSE if_abap_behv=>auth-unauthorized )
      %action-rejectPO  = COND #( WHEN lv_has_auth = abap_true
                                  THEN if_abap_behv=>auth-allowed
                                  ELSE if_abap_behv=>auth-unauthorized )
    ) ).
  ENDMETHOD.

  METHOD setInitialStatus.
    READ ENTITIES OF zi_purchaseorder IN LOCAL MODE
      ENTITY PurchaseOrder
      FIELDS ( Status ) WITH CORRESPONDING #( keys )
      RESULT DATA(lt_orders).

    DELETE lt_orders WHERE Status IS NOT INITIAL.
    CHECK lt_orders IS NOT INITIAL.

    MODIFY ENTITIES OF zi_purchaseorder IN LOCAL MODE
      ENTITY PurchaseOrder
      UPDATE FIELDS ( Status Bedat )
      WITH VALUE #( FOR ls_po IN lt_orders (
        %tky   = ls_po-%tky
        Status = c_status-draft
        Bedat  = cl_abap_context_info=>get_system_date( )
      ) ).
  ENDMETHOD.

  METHOD validateDeliveryDate.
    READ ENTITIES OF zi_purchaseorder IN LOCAL MODE
      ENTITY PurchaseOrder
      FIELDS ( Bedat Eindt ) WITH CORRESPONDING #( keys )
      RESULT DATA(lt_orders).

    LOOP AT lt_orders INTO DATA(ls_po).
      IF ls_po-Eindt < ls_po-Bedat.
        APPEND VALUE #( %tky = ls_po-%tky ) TO failed-purchaseorder.
        APPEND VALUE #(
          %tky           = ls_po-%tky
          %msg           = new_message_with_text(
                             severity = if_abap_behv_message=>severity-error
                             text     = 'Delivery date cannot be earlier than document date.' )
          %element-Eindt = if_abap_behv=>mk-on
        ) TO reported-purchaseorder.
      ENDIF.
    ENDLOOP.
  ENDMETHOD.

  METHOD submitPO.
    MODIFY ENTITIES OF zi_purchaseorder IN LOCAL MODE
      ENTITY PurchaseOrder
      UPDATE FIELDS ( Status ApprovalComment )
      WITH VALUE #( FOR key IN keys (
        %tky            = key-%tky
        Status          = c_status-pending
        ApprovalComment = 'Submitted for procurement manager approval.'
      ) ).

    READ ENTITIES OF zi_purchaseorder IN LOCAL MODE
      ENTITY PurchaseOrder
      ALL FIELDS WITH CORRESPONDING #( keys )
      RESULT DATA(lt_updated).

    result = VALUE #( FOR ls_po IN lt_updated ( %tky = ls_po-%tky %param = ls_po ) ).
  ENDMETHOD.

  METHOD approvePO.
    READ ENTITIES OF zi_purchaseorder IN LOCAL MODE
      ENTITY PurchaseOrder
      FIELDS ( Ernam Status ) WITH CORRESPONDING #( keys )
      RESULT DATA(lt_orders).

    DATA(lv_user) = cl_abap_context_info=>get_user_technical_name( ).

    LOOP AT lt_orders INTO DATA(ls_po).
      " Segregation of Duties (SoD) check
      IF ls_po-Ernam = lv_user.
        APPEND VALUE #( %tky = ls_po-%tky ) TO failed-purchaseorder.
        APPEND VALUE #(
          %tky = ls_po-%tky
          %msg = new_message_with_text(
                   severity = if_abap_behv_message=>severity-error
                   text     = 'Segregation of Duties: Creator cannot self-approve this PO.' )
        ) TO reported-purchaseorder.
        CONTINUE.
      ENDIF.

      MODIFY ENTITIES OF zi_purchaseorder IN LOCAL MODE
        ENTITY PurchaseOrder
        UPDATE FIELDS ( Status ApproverId ApprovalComment )
        WITH VALUE #( (
          %tky            = ls_po-%tky
          Status          = c_status-approved
          ApproverId      = lv_user
          ApprovalComment = 'Approved via SAP Fiori PO Workbench.'
        ) ).
    ENDLOOP.

    READ ENTITIES OF zi_purchaseorder IN LOCAL MODE
      ENTITY PurchaseOrder
      ALL FIELDS WITH CORRESPONDING #( keys )
      RESULT DATA(lt_updated).

    result = VALUE #( FOR ls_up IN lt_updated ( %tky = ls_up-%tky %param = ls_up ) ).
  ENDMETHOD.

  METHOD rejectPO.
    LOOP AT keys INTO DATA(ls_key).
      IF strlen( condense( ls_key-%param-reason ) ) < 10.
        APPEND VALUE #( %tky = ls_key-%tky ) TO failed-purchaseorder.
        APPEND VALUE #(
          %tky = ls_key-%tky
          %msg = new_message_with_text(
                   severity = if_abap_behv_message=>severity-error
                   text     = 'Rejection reason must contain at least 10 characters.' )
        ) TO reported-purchaseorder.
        CONTINUE.
      ENDIF.

      MODIFY ENTITIES OF zi_purchaseorder IN LOCAL MODE
        ENTITY PurchaseOrder
        UPDATE FIELDS ( Status ApproverId ApprovalComment )
        WITH VALUE #( (
          %tky            = ls_key-%tky
          Status          = c_status-rejected
          ApproverId      = cl_abap_context_info=>get_user_technical_name( )
          ApprovalComment = ls_key-%param-reason
        ) ).
    ENDLOOP.

    READ ENTITIES OF zi_purchaseorder IN LOCAL MODE
      ENTITY PurchaseOrder
      ALL FIELDS WITH CORRESPONDING #( keys )
      RESULT DATA(lt_updated).

    result = VALUE #( FOR ls_up IN lt_updated ( %tky = ls_up-%tky %param = ls_up ) ).
  ENDMETHOD.

ENDCLASS.
