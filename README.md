# Smart Contract System for Student Scholarship and Grant Distribution

A blockchain-based platform built on the Stacks blockchain that revolutionizes scholarship and grant distribution through transparent, immutable, and efficient fund management. This system automates the entire lifecycle from application submission through fund disbursement while maintaining compliance with educational privacy regulations and providing complete auditability.

## Features

- **Automated Scholarship Management**: Create and manage multiple scholarship programs with custom criteria and funding goals
- **Multi-Stage Review Workflow**: Implement configurable review processes with role-based reviewer assignments and scoring rubrics
- **Transparent Fund Distribution**: Immutable transaction records on the Stacks blockchain ensure complete transparency and fraud prevention
- **Multi-Signature Approvals**: Require multiple approvals for large transactions, providing governance and security
- **Real-Time Application Tracking**: Students and administrators can monitor application status and fund disbursement in real-time
- **Compliance Audit Trail**: Automatic logging of all system actions for regulatory compliance (FERPA, HIPAA, audit requirements)
- **Donor Dashboard**: Enable donors to track fund usage, set allocation criteria, and receive impact reports
- **Role-Based Access Control**: Secure access management for students, administrators, reviewers, and donors

## Architecture Overview

This system is built on the Stacks blockchain, a Layer 1 blockchain connected to Bitcoin that enables smart contracts and decentralized applications while leveraging Bitcoin's security. The architecture consists of five core Clarity smart contracts that manage different aspects of the scholarship distribution process.

**Stacks Blockchain**: Stacks uses Proof of Transfer (PoX) consensus and its native STX token to power smart contract execution. By connecting to Bitcoin, Stacks provides enhanced security and enables Bitcoin-backed financial applications.

**Clarity Smart Contracts**: Clarity is a functional programming language designed specifically for smart contracts on Stacks. It prioritizes security and predictability, making it ideal for financial applications where correctness is critical.

**System Components**:
- Smart contracts for program management, applications, reviews, fund distribution, and compliance
- Backend API for off-chain data management and user authentication
- Frontend application for user interaction and real-time updates
- PostgreSQL database for off-chain data storage
- Stacks blockchain for immutable transaction records and fund transfers

## Prerequisites

Before setting up this project, ensure you have the following installed:

- **Node.js**: Version 18.0.0 or higher (check with `node --version`)
- **npm**: Version 9.0.0 or higher (included with Node.js)
- **Clarinet**: Version 2.0.0 or higher (Stacks smart contract development tool)
  - Install with: `npm install -g @hirosystems/clarinet`
- **Git**: For version control and cloning the repository
- **Stacks Wallet**: Hiro Wallet or similar for testnet/mainnet interactions
  - Download from: https://www.hiro.so/wallet
- **Docker** (optional): For running local Stacks devnet
  - Download from: https://www.docker.com/products/docker-desktop

Verify Clarinet installation:
```bash
clarinet --version
```

## Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/yourusername/Smart-Contract-System-for-Student-Scholarship-and-Grant-Distribution.git
cd Smart-Contract-System-for-Student-Scholarship-and-Grant-Distribution
```

Install Node.js dependencies:

```bash
npm install
```

Verify the installation by checking the Clarinet project:

```bash
clarinet check
```

This command validates all Clarity smart contracts for syntax and type errors.

## Smart Contracts

The system consists of five core Clarity smart contracts, each managing a specific aspect of the scholarship distribution process:

### ScholarshipProgram Contract
Manages scholarship program creation, configuration, and fund management. Stores program metadata including name, description, funding goals, and eligibility criteria. Tracks fund allocation and disbursement status for each program.

**Key Functions**: `create-program`, `update-program`, `get-program`, `list-programs`, `deposit-to-program`

### ApplicationManagement Contract
Handles student scholarship applications and status tracking. Stores application data with encrypted sensitive fields to maintain privacy. Manages the application workflow from submission through funding.

**Key Functions**: `submit-application`, `update-application-status`, `get-application`, `list-applications`, `get-student-applications`

### ReviewWorkflow Contract
Implements the multi-stage review process for scholarship applications. Manages reviewer assignments, scoring, and approval decisions. Supports configurable review criteria and scoring rubrics.

**Key Functions**: `assign-reviewer`, `submit-review`, `approve-application`, `reject-application`, `get-reviews`

### FundDistribution Contract
Manages fund transfers and disbursements to scholarship recipients. Implements multi-signature approval requirements for large transactions. Tracks fund balances and pending disbursements.

**Key Functions**: `request-disbursement`, `approve-disbursement`, `execute-disbursement`, `get-balance`, `get-pending-disbursements`

### ComplianceAudit Contract
Maintains an immutable audit trail of all system actions with timestamps. Generates compliance reports for regulatory requirements. Logs all transactions, approvals, and status changes.

**Key Functions**: `log-action`, `get-audit-trail`, `generate-report`, `get-action-count`

## Development

### Running Tests

Execute the test suite using Vitest:

```bash
npm test
```

Run tests in watch mode for continuous development:

```bash
npm run test:watch
```

Generate coverage and cost reports:

```bash
npm run test:report
```

This generates detailed reports on test coverage and smart contract execution costs.

### Local Development with Devnet

Start a local Stacks devnet for development:

```bash
clarinet devnet start
```

This starts a local blockchain environment with pre-funded test accounts. The devnet includes:
- Local Stacks node
- Bitcoin node
- Stacks API
- Stacks Explorer (http://localhost:8000)

Deploy contracts to devnet:

```bash
clarinet contract deploy
```

Interact with contracts using the Clarinet REPL:

```bash
clarinet repl
```

### Checking Contract Syntax

Validate all contracts without running them:

```bash
clarinet check
```

## Testing

The project uses Vitest with the Clarinet SDK for comprehensive smart contract testing. Tests are written in TypeScript and run against a simulated Stacks network (Simnet).

### Test Structure

Tests are located in the `tests/` directory and follow the naming convention `*.test.ts`. Each test file corresponds to a smart contract and tests its functions and state changes.

### Running Specific Tests

Run tests for a specific contract:

```bash
npm test -- tests/scholarship-program.test.ts
```

Run tests matching a pattern:

```bash
npm test -- --grep "create-program"
```

### Test Coverage

Generate coverage reports:

```bash
npm run test:report
```

Coverage reports show which functions and code paths are tested, helping identify gaps in test coverage.

## Deployment

### Deploying to Testnet

Configure your testnet account in `settings/Testnet.toml`:

```toml
[network]
name = "testnet"
stacks_node_rpc_address = "https://api.testnet.hiro.so"
deployment_fee_rate = 10

[accounts.deployer]
mnemonic = "<YOUR TESTNET MNEMONIC HERE>"
```

Deploy to testnet:

```bash
clarinet contract deploy --network testnet
```

### Deploying to Mainnet

Configure your mainnet account in `settings/Mainnet.toml`:

```toml
[network]
name = "mainnet"
stacks_node_rpc_address = "https://api.mainnet.stacks.co"
deployment_fee_rate = 10

[accounts.deployer]
mnemonic = "<YOUR MAINNET MNEMONIC HERE>"
```

Deploy to mainnet:

```bash
clarinet contract deploy --network mainnet
```

**Important**: Before mainnet deployment, ensure:
- All contracts have passed security audits
- Comprehensive testing on testnet is complete
- Multi-signature requirements are properly configured
- Compliance requirements are met

## Usage

### Interacting with Smart Contracts

Use the Clarinet REPL to interact with contracts:

```bash
clarinet repl
```

Example: Create a scholarship program

```clarity
(contract-call? .scholarship-program create-program
  "Merit Scholarship 2025"
  "Full-tuition scholarship for high-achieving students"
  u100000000
  (list {key: "gpa", value: "3.8"} {key: "major", value: "STEM"}))
```

Example: Submit a scholarship application

```clarity
(contract-call? .application-management submit-application
  u1
  (list "transcript.pdf" "essay.pdf"))
```

Example: Request fund disbursement

```clarity
(contract-call? .fund-distribution request-disbursement
  'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM
  u50000000
  "Scholarship award for student")
```

### Reading Contract State

Query contract state without making transactions:

```clarity
(contract-call? .scholarship-program get-program u1)
(contract-call? .application-management get-application u1)
(contract-call? .fund-distribution get-balance)
```

## Project Structure

```
.
├── README.md                          # This file
├── PRD.md                             # Product Requirements Document
├── Clarinet.toml                      # Clarinet project configuration
├── package.json                       # Node.js dependencies and scripts
├── tsconfig.json                      # TypeScript configuration
├── vitest.config.js                   # Vitest configuration
├── contracts/                         # Clarity smart contracts
│   ├── scholarship-program.clar       # Program management contract
│   ├── application-management.clar    # Application handling contract
│   ├── review-workflow.clar           # Review process contract
│   ├── fund-distribution.clar         # Fund transfer contract
│   └── compliance-audit.clar          # Audit trail contract
├── tests/                             # Test files
│   ├── scholarship-program.test.ts    # Program contract tests
│   ├── application-management.test.ts # Application contract tests
│   ├── review-workflow.test.ts        # Review workflow tests
│   ├── fund-distribution.test.ts      # Fund distribution tests
│   └── compliance-audit.test.ts       # Compliance audit tests
└── settings/                          # Network configuration
    ├── Devnet.toml                    # Local devnet configuration
    ├── Testnet.toml                   # Stacks testnet configuration
    └── Mainnet.toml                   # Stacks mainnet configuration
```

## Contributing

Contributions are welcome. Please follow these guidelines:

1. Fork the repository and create a feature branch
2. Write tests for new functionality
3. Ensure all tests pass: `npm test`
4. Validate contracts: `clarinet check`
5. Submit a pull request with a clear description of changes

For major changes, please open an issue first to discuss proposed modifications.

## Security

This project handles financial transactions and sensitive student data. Security is paramount.

**Smart Contract Audits**: Before mainnet deployment, all smart contracts must undergo a professional security audit by a qualified blockchain security firm. Audit reports should be reviewed and all findings addressed.

**Security Considerations**:
- All sensitive student data is encrypted at rest and in transit
- Multi-signature requirements protect large transactions
- Immutable audit trails enable fraud detection
- Role-based access control restricts unauthorized actions
- Regular security updates and patches are applied

**Reporting Security Issues**: If you discover a security vulnerability, please email security@example.com instead of using the issue tracker. Do not publicly disclose the vulnerability until it has been addressed.

## License

This project is licensed under the ISC License. See LICENSE file for details.

## Documentation

For detailed requirements, specifications, and architecture decisions, refer to the Product Requirements Document:

- **PRD.md**: Comprehensive product requirements including functional specifications, technical architecture, user personas, smart contract specifications, security requirements, and project timeline.

Additional resources:
- Stacks Documentation: https://docs.stacks.co
- Clarity Language Guide: https://clarity-lang.org
- Hiro Developer Tools: https://www.hiro.so/developers
- Stacks Community: https://community.stacks.org

