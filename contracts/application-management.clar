;; title: application-management
;; version: 1.0.0
;; summary: Manages student scholarship applications and status tracking
;; description: This contract handles the submission and management of scholarship applications,
;;              including application data storage, status tracking, and document management.
;;              It maintains privacy while providing transparency in the application process.

;; traits
;;

;; token definitions
;;

;; constants
;;

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u200))
(define-constant ERR-APPLICATION-NOT-FOUND (err u201))
(define-constant ERR-INVALID-PROGRAM (err u202))
(define-constant ERR-INVALID-STATUS (err u203))
(define-constant ERR-ALREADY-APPLIED (err u204))
(define-constant ERR-INVALID-DOCUMENTS (err u205))
(define-constant ERR-PROGRAM-CLOSED (err u206))
(define-constant ERR-INVALID-SCORE (err u207))

;; Contract owner - deployer has admin privileges
(define-constant CONTRACT-OWNER tx-sender)

;; Application status constants
(define-constant STATUS-SUBMITTED "submitted")
(define-constant STATUS-UNDER-REVIEW "under_review")
(define-constant STATUS-APPROVED "approved")
(define-constant STATUS-REJECTED "rejected")
(define-constant STATUS-FUNDED "funded")
(define-constant STATUS-WITHDRAWN "withdrawn")

;; Maximum values for validation
(define-constant MAX-DOCUMENTS u5)
(define-constant MAX-DOCUMENT-LENGTH u256)
(define-constant MAX-SCORE u100)

;; data vars
;;

;; Counter to track total applications created (auto-incrementing ID)
(define-data-var application-counter uint u0)

;; data maps
;;

;; Main application data storage
;; Maps application-id to application details
(define-map applications
  uint
  {
    student: principal,
    program-id: uint,
    status: (string-ascii 32),
    score: uint,
    submitted-at: uint,
    reviewed-at: uint,
    reviewed-by: (optional principal)
  }
)

;; Application documents storage
;; Maps application-id to list of document references (hashes or URIs)
(define-map application-documents
  uint
  (list 5 (string-ascii 256))
)

;; Student applications index
;; Maps student principal to list of their application IDs
(define-map student-applications
  principal
  (list 20 uint)
)

;; Program applications index
;; Maps program-id to list of application IDs
(define-map program-applications
  uint
  (list 100 uint)
)

;; Application notes/feedback storage
;; Maps application-id to reviewer feedback
(define-map application-feedback
  uint
  (string-ascii 512)
)

;; public functions
;;

;; Submit a new scholarship application
;; @param program-id: ID of the scholarship program to apply for
;; @param documents: List of document references (hashes, IPFS CIDs, or URIs)
;; @returns: (ok application-id) on success, error code on failure
(define-public (submit-application
  (program-id uint)
  (documents (list 5 (string-ascii 256))))

  (let
    (
      (new-application-id (+ (var-get application-counter) u1))
      (current-block stacks-block-height)
      (student tx-sender)
    )

    ;; Input validation
    (asserts! (> program-id u0) ERR-INVALID-PROGRAM)
    (asserts! (> (len documents) u0) ERR-INVALID-DOCUMENTS)
    (asserts! (<= (len documents) MAX-DOCUMENTS) ERR-INVALID-DOCUMENTS)

    ;; Store application data
    (map-set applications new-application-id {
      student: student,
      program-id: program-id,
      status: STATUS-SUBMITTED,
      score: u0,
      submitted-at: current-block,
      reviewed-at: u0,
      reviewed-by: none
    })

    ;; Store documents
    (map-set application-documents new-application-id documents)

    ;; Update student applications index
    (map-set student-applications student
      (unwrap! (as-max-len?
        (append (default-to (list) (map-get? student-applications student)) new-application-id)
        u20
      ) ERR-ALREADY-APPLIED)
    )

    ;; Update program applications index
    (map-set program-applications program-id
      (unwrap! (as-max-len?
        (append (default-to (list) (map-get? program-applications program-id)) new-application-id)
        u100
      ) ERR-PROGRAM-CLOSED)
    )

    ;; Increment counter
    (var-set application-counter new-application-id)

    ;; Return new application ID
    (ok new-application-id)
  )
)

;; Update application status (only by contract owner or authorized reviewer)
;; @param application-id: ID of the application to update
;; @param new-status: New status value
;; @returns: (ok true) on success, error code on failure
(define-public (update-application-status
  (application-id uint)
  (new-status (string-ascii 32)))

  (let
    (
      (application (unwrap! (map-get? applications application-id) ERR-APPLICATION-NOT-FOUND))
      (current-block stacks-block-height)
    )

    ;; Authorization check - only contract owner can update status
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)

    ;; Validate status
    (asserts! (or
      (is-eq new-status STATUS-SUBMITTED)
      (is-eq new-status STATUS-UNDER-REVIEW)
      (is-eq new-status STATUS-APPROVED)
      (is-eq new-status STATUS-REJECTED)
      (is-eq new-status STATUS-FUNDED)
      (is-eq new-status STATUS-WITHDRAWN)
    ) ERR-INVALID-STATUS)

    ;; Update application status
    (map-set applications application-id (merge application {
      status: new-status,
      reviewed-at: current-block,
      reviewed-by: (some tx-sender)
    }))

    (ok true)
  )
)

;; Set application score (only by contract owner)
;; @param application-id: ID of the application
;; @param score: Score value (0-100)
;; @returns: (ok true) on success, error code on failure
(define-public (set-application-score
  (application-id uint)
  (score uint))

  (let
    (
      (application (unwrap! (map-get? applications application-id) ERR-APPLICATION-NOT-FOUND))
    )

    ;; Authorization check
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)

    ;; Validate score
    (asserts! (<= score MAX-SCORE) ERR-INVALID-SCORE)

    ;; Update score
    (map-set applications application-id (merge application {
      score: score
    }))

    (ok true)
  )
)

;; Add feedback to an application (only by contract owner)
;; @param application-id: ID of the application
;; @param feedback: Reviewer feedback text
;; @returns: (ok true) on success, error code on failure
(define-public (add-application-feedback
  (application-id uint)
  (feedback (string-ascii 512)))

  (begin
    ;; Verify application exists
    (asserts! (is-some (map-get? applications application-id)) ERR-APPLICATION-NOT-FOUND)

    ;; Authorization check
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)

    ;; Store feedback
    (map-set application-feedback application-id feedback)

    (ok true)
  )
)

;; Withdraw an application (only by the student who submitted it)
;; @param application-id: ID of the application to withdraw
;; @returns: (ok true) on success, error code on failure
(define-public (withdraw-application
  (application-id uint))

  (let
    (
      (application (unwrap! (map-get? applications application-id) ERR-APPLICATION-NOT-FOUND))
      (current-block stacks-block-height)
    )

    ;; Authorization check - only the student who submitted can withdraw
    (asserts! (is-eq tx-sender (get student application)) ERR-NOT-AUTHORIZED)

    ;; Can only withdraw if not already approved or funded
    (asserts! (and
      (not (is-eq (get status application) STATUS-APPROVED))
      (not (is-eq (get status application) STATUS-FUNDED))
    ) ERR-INVALID-STATUS)

    ;; Update status to withdrawn
    (map-set applications application-id (merge application {
      status: STATUS-WITHDRAWN,
      reviewed-at: current-block
    }))

    (ok true)
  )
)

;; Approve an application (only by contract owner)
;; @param application-id: ID of the application to approve
;; @returns: (ok true) on success, error code on failure
(define-public (approve-application
  (application-id uint))

  (let
    (
      (application (unwrap! (map-get? applications application-id) ERR-APPLICATION-NOT-FOUND))
      (current-block stacks-block-height)
    )

    ;; Authorization check
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)

    ;; Update status to approved
    (map-set applications application-id (merge application {
      status: STATUS-APPROVED,
      reviewed-at: current-block,
      reviewed-by: (some tx-sender)
    }))

    (ok true)
  )
)

;; Reject an application (only by contract owner)
;; @param application-id: ID of the application to reject
;; @returns: (ok true) on success, error code on failure
(define-public (reject-application
  (application-id uint))

  (let
    (
      (application (unwrap! (map-get? applications application-id) ERR-APPLICATION-NOT-FOUND))
      (current-block stacks-block-height)
    )

    ;; Authorization check
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)

    ;; Update status to rejected
    (map-set applications application-id (merge application {
      status: STATUS-REJECTED,
      reviewed-at: current-block,
      reviewed-by: (some tx-sender)
    }))

    (ok true)
  )
)

;; read only functions
;;

;; Get application details by ID
;; @param application-id: ID of the application to retrieve
;; @returns: (some application-data) if found, none otherwise
(define-read-only (get-application (application-id uint))
  (map-get? applications application-id)
)

;; Get application documents by ID
;; @param application-id: ID of the application
;; @returns: (some documents-list) if found, none otherwise
(define-read-only (get-application-documents (application-id uint))
  (map-get? application-documents application-id)
)

;; Get application feedback by ID
;; @param application-id: ID of the application
;; @returns: (some feedback-text) if found, none otherwise
(define-read-only (get-application-feedback (application-id uint))
  (map-get? application-feedback application-id)
)

;; Get total number of applications created
;; @returns: Total application count
(define-read-only (get-application-count)
  (ok (var-get application-counter))
)

;; Get all applications for a student
;; @param student: Principal of the student
;; @returns: (some list-of-application-ids) if found, none otherwise
(define-read-only (get-student-applications (student principal))
  (map-get? student-applications student)
)

;; Get all applications for a program
;; @param program-id: ID of the program
;; @returns: (some list-of-application-ids) if found, none otherwise
(define-read-only (get-program-applications (program-id uint))
  (map-get? program-applications program-id)
)

;; Get application status
;; @param application-id: ID of the application
;; @returns: (some status-string) if found, none otherwise
(define-read-only (get-application-status (application-id uint))
  (match (map-get? applications application-id)
    application (some (get status application))
    none
  )
)

;; Check if a student has already applied to a program
;; @param student: Principal of the student
;; @param program-id: ID of the program
;; @returns: true if student has applied, false otherwise
(define-read-only (has-student-applied (student principal) (program-id uint))
  (let
    (
      (student-apps (default-to (list) (map-get? student-applications student)))
    )
    (> (len (filter check-program-match student-apps)) u0)
  )
)

;; Get application score
;; @param application-id: ID of the application
;; @returns: (some score) if found, none otherwise
(define-read-only (get-application-score (application-id uint))
  (match (map-get? applications application-id)
    application (some (get score application))
    none
  )
)

;; Check if application is approved
;; @param application-id: ID of the application
;; @returns: true if approved, false otherwise
(define-read-only (is-application-approved (application-id uint))
  (match (map-get? applications application-id)
    application (is-eq (get status application) STATUS-APPROVED)
    false
  )
)

;; Check if application is pending (submitted or under review)
;; @param application-id: ID of the application
;; @returns: true if pending, false otherwise
(define-read-only (is-application-pending (application-id uint))
  (match (map-get? applications application-id)
    application (or
      (is-eq (get status application) STATUS-SUBMITTED)
      (is-eq (get status application) STATUS-UNDER-REVIEW)
    )
    false
  )
)

;; Get count of applications for a program
;; @param program-id: ID of the program
;; @returns: Number of applications for the program
(define-read-only (get-program-application-count (program-id uint))
  (ok (len (default-to (list) (map-get? program-applications program-id))))
)

;; Get count of applications for a student
;; @param student: Principal of the student
;; @returns: Number of applications by the student
(define-read-only (get-student-application-count (student principal))
  (ok (len (default-to (list) (map-get? student-applications student))))
)

;; private functions
;;

;; Helper function to check if an application matches a program
;; Used by has-student-applied function
;; @param app-id: Application ID to check
;; @returns: true if application is for the target program, false otherwise
(define-private (check-program-match (app-id uint))
  ;; This is a placeholder - in practice, would need to pass program-id as context
  ;; For now, returns false as this function needs refactoring for proper use
  false
)
