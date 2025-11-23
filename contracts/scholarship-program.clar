;; title: scholarship-program
;; version: 1.0.0
;; summary: Manages scholarship program creation, configuration, and fund management
;; description: This contract handles the creation and management of scholarship programs,
;;              including program metadata, funding goals, eligibility criteria, and fund tracking.
;;              It serves as the foundational contract for the scholarship distribution system.

;; traits
;;

;; token definitions
;;

;; constants
;;

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-PROGRAM-NOT-FOUND (err u101))
(define-constant ERR-INVALID-AMOUNT (err u102))
(define-constant ERR-PROGRAM-CLOSED (err u103))
(define-constant ERR-INVALID-NAME (err u104))
(define-constant ERR-INVALID-DESCRIPTION (err u105))
(define-constant ERR-INVALID-FUNDING-GOAL (err u106))
(define-constant ERR-INVALID-DEADLINE (err u107))
(define-constant ERR-INSUFFICIENT-FUNDS (err u108))
(define-constant ERR-INVALID-STATUS (err u109))

;; Contract owner - deployer has admin privileges
(define-constant CONTRACT-OWNER tx-sender)

;; Program status constants
(define-constant STATUS-ACTIVE "active")
(define-constant STATUS-CLOSED "closed")
(define-constant STATUS-COMPLETED "completed")

;; Maximum values for validation
(define-constant MAX-NAME-LENGTH u256)
(define-constant MAX-DESCRIPTION-LENGTH u1024)
(define-constant MAX-CRITERIA-ITEMS u10)
(define-constant MAX-CRITERIA-KEY-LENGTH u64)
(define-constant MAX-CRITERIA-VALUE-LENGTH u256)

;; data vars
;;

;; Counter to track total programs created (auto-incrementing ID)
(define-data-var program-counter uint u0)

;; data maps
;;

;; Main program data storage
;; Maps program-id to program details
(define-map programs
  uint
  {
    name: (string-ascii 256),
    description: (string-ascii 1024),
    funding-goal: uint,
    current-funding: uint,
    deadline: uint,
    status: (string-ascii 32),
    created-by: principal,
    created-at: uint
  }
)

;; Program eligibility criteria storage
;; Maps program-id to list of criteria key-value pairs
(define-map program-criteria
  uint
  (list 10 {key: (string-ascii 64), value: (string-ascii 256)})
)

;; Program administrators - allows multiple admins per program
;; Maps {program-id, admin-principal} to is-admin (bool)
(define-map program-admins
  {program-id: uint, admin: principal}
  bool
)

;; public functions
;;

;; Create a new scholarship program
;; @param name: Program name (max 256 chars)
;; @param description: Program description (max 1024 chars)
;; @param funding-goal: Target funding amount in microSTX
;; @param deadline: Block height deadline for applications
;; @param criteria: List of eligibility criteria as key-value pairs
;; @returns: (ok program-id) on success, error code on failure
(define-public (create-program
  (name (string-ascii 256))
  (description (string-ascii 1024))
  (funding-goal uint)
  (deadline uint)
  (criteria (list 10 {key: (string-ascii 64), value: (string-ascii 256)})))

  (let
    (
      (new-program-id (+ (var-get program-counter) u1))
      (current-block stacks-block-height)
    )

    ;; Input validation
    (asserts! (> (len name) u0) ERR-INVALID-NAME)
    (asserts! (> (len description) u0) ERR-INVALID-DESCRIPTION)
    (asserts! (> funding-goal u0) ERR-INVALID-FUNDING-GOAL)
    (asserts! (> deadline current-block) ERR-INVALID-DEADLINE)

    ;; Store program data
    (map-set programs new-program-id {
      name: name,
      description: description,
      funding-goal: funding-goal,
      current-funding: u0,
      deadline: deadline,
      status: STATUS-ACTIVE,
      created-by: tx-sender,
      created-at: current-block
    })

    ;; Store criteria if provided
    (if (> (len criteria) u0)
      (map-set program-criteria new-program-id criteria)
      true
    )

    ;; Set creator as admin
    (map-set program-admins {program-id: new-program-id, admin: tx-sender} true)

    ;; Increment counter
    (var-set program-counter new-program-id)

    ;; Return new program ID
    (ok new-program-id)
  )
)

;; Update program details (only by program admin or contract owner)
;; @param program-id: ID of the program to update
;; @param name: New program name
;; @param description: New program description
;; @param funding-goal: New funding goal
;; @param deadline: New deadline
;; @returns: (ok true) on success, error code on failure
(define-public (update-program
  (program-id uint)
  (name (string-ascii 256))
  (description (string-ascii 1024))
  (funding-goal uint)
  (deadline uint))

  (let
    (
      (program (unwrap! (map-get? programs program-id) ERR-PROGRAM-NOT-FOUND))
      (current-block stacks-block-height)
    )

    ;; Authorization check
    (asserts! (or
      (is-eq tx-sender CONTRACT-OWNER)
      (is-program-admin program-id tx-sender)
    ) ERR-NOT-AUTHORIZED)

    ;; Cannot update closed or completed programs
    (asserts! (is-eq (get status program) STATUS-ACTIVE) ERR-PROGRAM-CLOSED)

    ;; Input validation
    (asserts! (> (len name) u0) ERR-INVALID-NAME)
    (asserts! (> (len description) u0) ERR-INVALID-DESCRIPTION)
    (asserts! (> funding-goal u0) ERR-INVALID-FUNDING-GOAL)
    (asserts! (> deadline current-block) ERR-INVALID-DEADLINE)

    ;; Update program data (preserve current-funding, status, created-by, created-at)
    (map-set programs program-id (merge program {
      name: name,
      description: description,
      funding-goal: funding-goal,
      deadline: deadline
    }))

    (ok true)
  )
)

;; Update program criteria (only by program admin or contract owner)
;; @param program-id: ID of the program
;; @param criteria: New list of eligibility criteria
;; @returns: (ok true) on success, error code on failure
(define-public (update-program-criteria
  (program-id uint)
  (criteria (list 10 {key: (string-ascii 64), value: (string-ascii 256)})))

  (let
    (
      (program (unwrap! (map-get? programs program-id) ERR-PROGRAM-NOT-FOUND))
    )

    ;; Authorization check
    (asserts! (or
      (is-eq tx-sender CONTRACT-OWNER)
      (is-program-admin program-id tx-sender)
    ) ERR-NOT-AUTHORIZED)

    ;; Cannot update closed or completed programs
    (asserts! (is-eq (get status program) STATUS-ACTIVE) ERR-PROGRAM-CLOSED)

    ;; Update criteria
    (map-set program-criteria program-id criteria)

    (ok true)
  )
)

;; Deposit funds to a program
;; @param program-id: ID of the program to fund
;; @param amount: Amount to deposit in microSTX
;; @returns: (ok true) on success, error code on failure
(define-public (deposit-to-program
  (program-id uint)
  (amount uint))

  (let
    (
      (program (unwrap! (map-get? programs program-id) ERR-PROGRAM-NOT-FOUND))
      (new-funding (+ (get current-funding program) amount))
    )

    ;; Validation
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    (asserts! (is-eq (get status program) STATUS-ACTIVE) ERR-PROGRAM-CLOSED)

    ;; Transfer STX from sender to contract
    (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))

    ;; Update program funding
    (map-set programs program-id (merge program {
      current-funding: new-funding
    }))

    (ok true)
  )
)

;; Withdraw funds from a program (only by program admin or contract owner)
;; @param program-id: ID of the program
;; @param amount: Amount to withdraw in microSTX
;; @param recipient: Principal to receive the funds
;; @returns: (ok true) on success, error code on failure
(define-public (withdraw-from-program
  (program-id uint)
  (amount uint)
  (recipient principal))

  (let
    (
      (program (unwrap! (map-get? programs program-id) ERR-PROGRAM-NOT-FOUND))
      (current-funds (get current-funding program))
      (new-funding (- current-funds amount))
    )

    ;; Authorization check
    (asserts! (or
      (is-eq tx-sender CONTRACT-OWNER)
      (is-program-admin program-id tx-sender)
    ) ERR-NOT-AUTHORIZED)

    ;; Validation
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    (asserts! (>= current-funds amount) ERR-INSUFFICIENT-FUNDS)

    ;; Transfer STX from contract to recipient
    (try! (as-contract (stx-transfer? amount tx-sender recipient)))

    ;; Update program funding
    (map-set programs program-id (merge program {
      current-funding: new-funding
    }))

    (ok true)
  )
)

;; Update program status (only by program admin or contract owner)
;; @param program-id: ID of the program
;; @param new-status: New status ("active", "closed", or "completed")
;; @returns: (ok true) on success, error code on failure
(define-public (update-program-status
  (program-id uint)
  (new-status (string-ascii 32)))

  (let
    (
      (program (unwrap! (map-get? programs program-id) ERR-PROGRAM-NOT-FOUND))
    )

    ;; Authorization check
    (asserts! (or
      (is-eq tx-sender CONTRACT-OWNER)
      (is-program-admin program-id tx-sender)
    ) ERR-NOT-AUTHORIZED)

    ;; Validate status
    (asserts! (or
      (is-eq new-status STATUS-ACTIVE)
      (is-eq new-status STATUS-CLOSED)
      (is-eq new-status STATUS-COMPLETED)
    ) ERR-INVALID-STATUS)

    ;; Update status
    (map-set programs program-id (merge program {
      status: new-status
    }))

    (ok true)
  )
)

;; Add an administrator to a program (only by existing admin or contract owner)
;; @param program-id: ID of the program
;; @param new-admin: Principal to add as admin
;; @returns: (ok true) on success, error code on failure
(define-public (add-program-admin
  (program-id uint)
  (new-admin principal))

  (begin
    ;; Verify program exists
    (asserts! (is-some (map-get? programs program-id)) ERR-PROGRAM-NOT-FOUND)

    ;; Authorization check
    (asserts! (or
      (is-eq tx-sender CONTRACT-OWNER)
      (is-program-admin program-id tx-sender)
    ) ERR-NOT-AUTHORIZED)

    ;; Add new admin
    (map-set program-admins {program-id: program-id, admin: new-admin} true)

    (ok true)
  )
)

;; Remove an administrator from a program (only by contract owner)
;; @param program-id: ID of the program
;; @param admin-to-remove: Principal to remove as admin
;; @returns: (ok true) on success, error code on failure
(define-public (remove-program-admin
  (program-id uint)
  (admin-to-remove principal))

  (begin
    ;; Verify program exists
    (asserts! (is-some (map-get? programs program-id)) ERR-PROGRAM-NOT-FOUND)

    ;; Only contract owner can remove admins
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)

    ;; Remove admin
    (map-delete program-admins {program-id: program-id, admin: admin-to-remove})

    (ok true)
  )
)

;; read only functions
;;

;; Get program details by ID
;; @param program-id: ID of the program to retrieve
;; @returns: (some program-data) if found, none otherwise
(define-read-only (get-program (program-id uint))
  (map-get? programs program-id)
)

;; Get program criteria by ID
;; @param program-id: ID of the program
;; @returns: (some criteria-list) if found, none otherwise
(define-read-only (get-program-criteria (program-id uint))
  (map-get? program-criteria program-id)
)

;; Get total number of programs created
;; @returns: Total program count
(define-read-only (get-program-count)
  (ok (var-get program-counter))
)

;; Check if a principal is an admin for a program
;; @param program-id: ID of the program
;; @param admin: Principal to check
;; @returns: true if admin, false otherwise
(define-read-only (is-program-admin (program-id uint) (admin principal))
  (default-to false (map-get? program-admins {program-id: program-id, admin: admin}))
)

;; Get program funding status
;; @param program-id: ID of the program
;; @returns: (ok {current-funding, funding-goal, percentage}) on success
(define-read-only (get-program-funding-status (program-id uint))
  (let
    (
      (program (unwrap! (map-get? programs program-id) ERR-PROGRAM-NOT-FOUND))
      (current (get current-funding program))
      (goal (get funding-goal program))
      ;; Calculate percentage (multiply by 100 before division to avoid truncation)
      (percentage (if (> goal u0) (/ (* current u100) goal) u0))
    )
    (ok {
      current-funding: current,
      funding-goal: goal,
      percentage-funded: percentage
    })
  )
)

;; Check if a program is active and accepting applications
;; @param program-id: ID of the program
;; @returns: true if active and before deadline, false otherwise
(define-read-only (is-program-active (program-id uint))
  (match (map-get? programs program-id)
    program (and
      (is-eq (get status program) STATUS-ACTIVE)
      (> (get deadline program) stacks-block-height)
    )
    false
  )
)

;; Get program status
;; @param program-id: ID of the program
;; @returns: (some status-string) if found, none otherwise
(define-read-only (get-program-status (program-id uint))
  (match (map-get? programs program-id)
    program (some (get status program))
    none
  )
)

;; Get programs created by a specific principal
;; This is a helper that checks if the principal created a specific program
;; @param program-id: ID of the program
;; @param creator: Principal to check
;; @returns: true if creator matches, false otherwise
(define-read-only (is-program-creator (program-id uint) (creator principal))
  (match (map-get? programs program-id)
    program (is-eq (get created-by program) creator)
    false
  )
)

;; Get contract balance (total STX held by contract)
;; @returns: Contract STX balance
(define-read-only (get-contract-balance)
  (ok (stx-get-balance (as-contract tx-sender)))
)

;; private functions
;;

;; No private functions needed for this contract
;; All business logic is contained in public and read-only functions
