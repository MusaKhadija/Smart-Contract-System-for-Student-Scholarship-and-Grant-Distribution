import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

/**
 * ApplicationManagement Contract Test Suite
 *
 * This test suite validates the ApplicationManagement contract functionality including:
 * - Application submission and validation
 * - Status updates and transitions
 * - Score management
 * - Feedback system
 * - Application withdrawal
 * - Read-only functions for querying application data
 */

describe("ApplicationManagement Contract", () => {

  describe("Contract Initialization", () => {
    it("ensures simnet is well initialized", () => {
      expect(simnet.blockHeight).toBeDefined();
    });

    it("initializes with zero applications", () => {
      const { result } = simnet.callReadOnlyFn(
        "application-management",
        "get-application-count",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(0));
    });
  });

  describe("submit-application", () => {
    it("successfully submits an application with valid inputs", () => {
      const programId = 1;
      const documents = [
        Cl.stringAscii("QmHash1234567890abcdef"),
        Cl.stringAscii("QmHash0987654321fedcba")
      ];

      const { result } = simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      expect(result).toBeOk(Cl.uint(1));
    });

    it("increments application counter correctly", () => {
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      // Submit first application
      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Submit second application
      const { result } = simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet2
      );

      expect(result).toBeOk(Cl.uint(2));
    });

    it("stores application data correctly", () => {
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      const { result: submitResult } = simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      expect(submitResult).toBeOk(Cl.uint(1));

      // Verify application data
      const { result: application } = simnet.callReadOnlyFn(
        "application-management",
        "get-application",
        [Cl.uint(1)],
        deployer
      );

      expect(application).not.toBeNone();
    });

    it("stores documents correctly", () => {
      const programId = 1;
      const documents = [
        Cl.stringAscii("QmHash1"),
        Cl.stringAscii("QmHash2")
      ];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      const { result: storedDocs } = simnet.callReadOnlyFn(
        "application-management",
        "get-application-documents",
        [Cl.uint(1)],
        deployer
      );

      expect(storedDocs).not.toBeNone();
    });

    it("fails with invalid program ID (zero)", () => {
      const documents = [Cl.stringAscii("QmHash1")];

      const { result } = simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(0), Cl.list(documents)],
        wallet1
      );

      expect(result).toBeErr(Cl.uint(202)); // ERR-INVALID-PROGRAM
    });

    it("fails with empty documents list", () => {
      const programId = 1;
      const documents: any[] = [];

      const { result } = simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      expect(result).toBeErr(Cl.uint(205)); // ERR-INVALID-DOCUMENTS
    });
  });

  describe("update-application-status", () => {
    it("allows contract owner to update status", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Update status
      const { result } = simnet.callPublicFn(
        "application-management",
        "update-application-status",
        [Cl.uint(1), Cl.stringAscii("under_review")],
        deployer
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it("fails when non-owner tries to update status", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Try to update status as non-owner
      const { result } = simnet.callPublicFn(
        "application-management",
        "update-application-status",
        [Cl.uint(1), Cl.stringAscii("approved")],
        wallet2
      );

      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("fails with invalid status", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Try to update with invalid status
      const { result } = simnet.callPublicFn(
        "application-management",
        "update-application-status",
        [Cl.uint(1), Cl.stringAscii("invalid_status")],
        deployer
      );

      expect(result).toBeErr(Cl.uint(203)); // ERR-INVALID-STATUS
    });

    it("fails for non-existent application", () => {
      const { result } = simnet.callPublicFn(
        "application-management",
        "update-application-status",
        [Cl.uint(999), Cl.stringAscii("approved")],
        deployer
      );

      expect(result).toBeErr(Cl.uint(201)); // ERR-APPLICATION-NOT-FOUND
    });
  });

  describe("set-application-score", () => {
    it("allows contract owner to set score", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Set score
      const { result } = simnet.callPublicFn(
        "application-management",
        "set-application-score",
        [Cl.uint(1), Cl.uint(85)],
        deployer
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it("fails when non-owner tries to set score", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Try to set score as non-owner
      const { result } = simnet.callPublicFn(
        "application-management",
        "set-application-score",
        [Cl.uint(1), Cl.uint(85)],
        wallet2
      );

      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("fails with score above maximum", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Try to set score above 100
      const { result } = simnet.callPublicFn(
        "application-management",
        "set-application-score",
        [Cl.uint(1), Cl.uint(101)],
        deployer
      );

      expect(result).toBeErr(Cl.uint(207)); // ERR-INVALID-SCORE
    });
  });

  describe("add-application-feedback", () => {
    it("allows contract owner to add feedback", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Add feedback
      const { result } = simnet.callPublicFn(
        "application-management",
        "add-application-feedback",
        [Cl.uint(1), Cl.stringAscii("Excellent application")],
        deployer
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it("fails when non-owner tries to add feedback", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Try to add feedback as non-owner
      const { result } = simnet.callPublicFn(
        "application-management",
        "add-application-feedback",
        [Cl.uint(1), Cl.stringAscii("Feedback")],
        wallet2
      );

      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });
  });

  describe("withdraw-application", () => {
    it("allows student to withdraw their own application", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Withdraw application
      const { result } = simnet.callPublicFn(
        "application-management",
        "withdraw-application",
        [Cl.uint(1)],
        wallet1
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it("fails when different student tries to withdraw", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Try to withdraw as different student
      const { result } = simnet.callPublicFn(
        "application-management",
        "withdraw-application",
        [Cl.uint(1)],
        wallet2
      );

      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("fails when trying to withdraw approved application", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Approve the application
      simnet.callPublicFn(
        "application-management",
        "approve-application",
        [Cl.uint(1)],
        deployer
      );

      // Try to withdraw approved application
      const { result } = simnet.callPublicFn(
        "application-management",
        "withdraw-application",
        [Cl.uint(1)],
        wallet1
      );

      expect(result).toBeErr(Cl.uint(203)); // ERR-INVALID-STATUS
    });
  });

  describe("approve-application", () => {
    it("allows contract owner to approve application", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Approve application
      const { result } = simnet.callPublicFn(
        "application-management",
        "approve-application",
        [Cl.uint(1)],
        deployer
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it("fails when non-owner tries to approve", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Try to approve as non-owner
      const { result } = simnet.callPublicFn(
        "application-management",
        "approve-application",
        [Cl.uint(1)],
        wallet2
      );

      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });
  });

  describe("reject-application", () => {
    it("allows contract owner to reject application", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Reject application
      const { result } = simnet.callPublicFn(
        "application-management",
        "reject-application",
        [Cl.uint(1)],
        deployer
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it("fails when non-owner tries to reject", () => {
      // First submit an application
      const programId = 1;
      const documents = [Cl.stringAscii("QmHash1")];

      simnet.callPublicFn(
        "application-management",
        "submit-application",
        [Cl.uint(programId), Cl.list(documents)],
        wallet1
      );

      // Try to reject as non-owner
      const { result } = simnet.callPublicFn(
        "application-management",
        "reject-application",
        [Cl.uint(1)],
        wallet2
      );

      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });
  });
});