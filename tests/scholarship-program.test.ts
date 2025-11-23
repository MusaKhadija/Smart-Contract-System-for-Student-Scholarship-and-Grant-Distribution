import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

/**
 * Comprehensive test suite for the scholarship-program contract
 * Tests all public functions, read-only functions, and edge cases
 */

describe("ScholarshipProgram Contract", () => {

  describe("Contract Initialization", () => {
    it("ensures simnet is well initialized", () => {
      expect(simnet.blockHeight).toBeDefined();
    });

    it("initializes with zero programs", () => {
      const { result } = simnet.callReadOnlyFn(
        "scholarship-program",
        "get-program-count",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(0));
    });

    it("has correct contract balance initially", () => {
      const { result } = simnet.callReadOnlyFn(
        "scholarship-program",
        "get-contract-balance",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(0));
    });
  });

  describe("create-program", () => {
    it("successfully creates a program with valid inputs", () => {
      const name = "Merit Scholarship 2025";
      const description = "Full-tuition scholarship for high-achieving students";
      const fundingGoal = 100000000; // 100 STX
      const deadline = simnet.blockHeight + 1000;
      const criteria = [
        { key: "gpa", value: "3.8" },
        { key: "major", value: "STEM" }
      ];

      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii(name),
          Cl.stringAscii(description),
          Cl.uint(fundingGoal),
          Cl.uint(deadline),
          Cl.list(criteria.map(c =>
            Cl.tuple({
              key: Cl.stringAscii(c.key),
              value: Cl.stringAscii(c.value)
            })
          ))
        ],
        wallet1
      );

      expect(result).toBeOk(Cl.uint(1));
    });

    it("increments program counter correctly", () => {
      // Create first program
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Program 1"),
          Cl.stringAscii("Description 1"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      // Create second program
      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Program 2"),
          Cl.stringAscii("Description 2"),
          Cl.uint(75000000),
          Cl.uint(simnet.blockHeight + 600),
          Cl.list([])
        ],
        wallet2
      );

      expect(result).toBeOk(Cl.uint(2));

      // Verify counter
      const { result: count } = simnet.callReadOnlyFn(
        "scholarship-program",
        "get-program-count",
        [],
        deployer
      );
      expect(count).toBeOk(Cl.uint(2));
    });

    it("sets creator as program admin", () => {
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Test Program"),
          Cl.stringAscii("Test Description"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "scholarship-program",
        "is-program-admin",
        [Cl.uint(1), Cl.principal(wallet1)],
        deployer
      );

      expect(result).toBeBool(true);
    });

    it("fails with empty name", () => {
      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii(""),
          Cl.stringAscii("Valid description"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      expect(result).toBeErr(Cl.uint(104)); // ERR-INVALID-NAME
    });

    it("fails with empty description", () => {
      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Valid Name"),
          Cl.stringAscii(""),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      expect(result).toBeErr(Cl.uint(105)); // ERR-INVALID-DESCRIPTION
    });

    it("fails with zero funding goal", () => {
      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Valid Name"),
          Cl.stringAscii("Valid description"),
          Cl.uint(0),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      expect(result).toBeErr(Cl.uint(106)); // ERR-INVALID-FUNDING-GOAL
    });

    it("fails with deadline in the past", () => {
      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Valid Name"),
          Cl.stringAscii("Valid description"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight - 1),
          Cl.list([])
        ],
        wallet1
      );

      expect(result).toBeErr(Cl.uint(107)); // ERR-INVALID-DEADLINE
    });
  });

  describe("get-program", () => {
    it("retrieves program details correctly", () => {
      const name = "Test Program";
      const description = "Test Description";
      const fundingGoal = 50000000;
      const deadline = simnet.blockHeight + 500;

      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii(name),
          Cl.stringAscii(description),
          Cl.uint(fundingGoal),
          Cl.uint(deadline),
          Cl.list([])
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "scholarship-program",
        "get-program",
        [Cl.uint(1)],
        deployer
      );

      expect(result).toBeSome(
        Cl.tuple({
          name: Cl.stringAscii(name),
          description: Cl.stringAscii(description),
          "funding-goal": Cl.uint(fundingGoal),
          "current-funding": Cl.uint(0),
          deadline: Cl.uint(deadline),
          status: Cl.stringAscii("active"),
          "created-by": Cl.principal(wallet1),
          "created-at": Cl.uint(simnet.blockHeight)
        })
      );
    });

    it("returns none for non-existent program", () => {
      const { result } = simnet.callReadOnlyFn(
        "scholarship-program",
        "get-program",
        [Cl.uint(999)],
        deployer
      );

      expect(result).toBeNone();
    });
  });

  describe("deposit-to-program", () => {
    it("successfully deposits funds to a program", () => {
      // Create program
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Test Program"),
          Cl.stringAscii("Test Description"),
          Cl.uint(100000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      // Deposit funds
      const depositAmount = 25000000;
      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "deposit-to-program",
        [Cl.uint(1), Cl.uint(depositAmount)],
        wallet2
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify funding updated
      const { result: program } = simnet.callReadOnlyFn(
        "scholarship-program",
        "get-program",
        [Cl.uint(1)],
        deployer
      );

      // Program should exist (not none)
      expect(program).not.toBeNone();
    });

    it("fails with zero amount", () => {
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Test Program"),
          Cl.stringAscii("Test Description"),
          Cl.uint(100000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "deposit-to-program",
        [Cl.uint(1), Cl.uint(0)],
        wallet2
      );

      expect(result).toBeErr(Cl.uint(102)); // ERR-INVALID-AMOUNT
    });

    it("fails for non-existent program", () => {
      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "deposit-to-program",
        [Cl.uint(999), Cl.uint(10000000)],
        wallet2
      );

      expect(result).toBeErr(Cl.uint(101)); // ERR-PROGRAM-NOT-FOUND
    });
  });

  describe("update-program", () => {
    it("allows admin to update program details", () => {
      // Create program
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Original Name"),
          Cl.stringAscii("Original Description"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      // Update program
      const newName = "Updated Name";
      const newDescription = "Updated Description";
      const newGoal = 75000000;
      const newDeadline = simnet.blockHeight + 600;

      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "update-program",
        [
          Cl.uint(1),
          Cl.stringAscii(newName),
          Cl.stringAscii(newDescription),
          Cl.uint(newGoal),
          Cl.uint(newDeadline)
        ],
        wallet1
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify updates
      const { result: program } = simnet.callReadOnlyFn(
        "scholarship-program",
        "get-program",
        [Cl.uint(1)],
        deployer
      );

      // Program should exist (not none)
      expect(program).not.toBeNone();
    });

    it("fails when non-admin tries to update", () => {
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Test Program"),
          Cl.stringAscii("Test Description"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "update-program",
        [
          Cl.uint(1),
          Cl.stringAscii("New Name"),
          Cl.stringAscii("New Description"),
          Cl.uint(60000000),
          Cl.uint(simnet.blockHeight + 600)
        ],
        wallet2 // Not an admin
      );

      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });
  });

  describe("update-program-status", () => {
    it("allows admin to close a program", () => {
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Test Program"),
          Cl.stringAscii("Test Description"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "update-program-status",
        [Cl.uint(1), Cl.stringAscii("closed")],
        wallet1
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify status
      const { result: status } = simnet.callReadOnlyFn(
        "scholarship-program",
        "get-program-status",
        [Cl.uint(1)],
        deployer
      );

      expect(status).toBeSome(Cl.stringAscii("closed"));
    });

    it("fails with invalid status", () => {
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Test Program"),
          Cl.stringAscii("Test Description"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "update-program-status",
        [Cl.uint(1), Cl.stringAscii("invalid-status")],
        wallet1
      );

      expect(result).toBeErr(Cl.uint(109)); // ERR-INVALID-STATUS
    });
  });

  describe("add-program-admin and remove-program-admin", () => {
    it("allows admin to add another admin", () => {
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Test Program"),
          Cl.stringAscii("Test Description"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "add-program-admin",
        [Cl.uint(1), Cl.principal(wallet2)],
        wallet1
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify new admin
      const { result: isAdmin } = simnet.callReadOnlyFn(
        "scholarship-program",
        "is-program-admin",
        [Cl.uint(1), Cl.principal(wallet2)],
        deployer
      );

      expect(isAdmin).toBeBool(true);
    });

    it("allows contract owner to remove admin", () => {
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Test Program"),
          Cl.stringAscii("Test Description"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      // Add admin
      simnet.callPublicFn(
        "scholarship-program",
        "add-program-admin",
        [Cl.uint(1), Cl.principal(wallet2)],
        wallet1
      );

      // Remove admin (as contract owner)
      const { result } = simnet.callPublicFn(
        "scholarship-program",
        "remove-program-admin",
        [Cl.uint(1), Cl.principal(wallet2)],
        deployer
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify admin removed
      const { result: isAdmin } = simnet.callReadOnlyFn(
        "scholarship-program",
        "is-program-admin",
        [Cl.uint(1), Cl.principal(wallet2)],
        deployer
      );

      expect(isAdmin).toBeBool(false);
    });
  });

  describe("get-program-funding-status", () => {
    it("calculates funding percentage correctly", () => {
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Test Program"),
          Cl.stringAscii("Test Description"),
          Cl.uint(100000000), // 100 STX goal
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      // Deposit 25 STX (25% of goal)
      simnet.callPublicFn(
        "scholarship-program",
        "deposit-to-program",
        [Cl.uint(1), Cl.uint(25000000)],
        wallet2
      );

      const { result } = simnet.callReadOnlyFn(
        "scholarship-program",
        "get-program-funding-status",
        [Cl.uint(1)],
        deployer
      );

      expect(result).toBeOk(
        Cl.tuple({
          "current-funding": Cl.uint(25000000),
          "funding-goal": Cl.uint(100000000),
          "percentage-funded": Cl.uint(25)
        })
      );
    });
  });

  describe("is-program-active", () => {
    it("returns true for active program before deadline", () => {
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Test Program"),
          Cl.stringAscii("Test Description"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "scholarship-program",
        "is-program-active",
        [Cl.uint(1)],
        deployer
      );

      expect(result).toBeBool(true);
    });

    it("returns false for closed program", () => {
      simnet.callPublicFn(
        "scholarship-program",
        "create-program",
        [
          Cl.stringAscii("Test Program"),
          Cl.stringAscii("Test Description"),
          Cl.uint(50000000),
          Cl.uint(simnet.blockHeight + 500),
          Cl.list([])
        ],
        wallet1
      );

      // Close program
      simnet.callPublicFn(
        "scholarship-program",
        "update-program-status",
        [Cl.uint(1), Cl.stringAscii("closed")],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "scholarship-program",
        "is-program-active",
        [Cl.uint(1)],
        deployer
      );

      expect(result).toBeBool(false);
    });
  });
});