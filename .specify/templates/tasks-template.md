# Tasks: [FEATURE NAME]

**Input**: Design documents from `/specs/[###-feature-name]/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `data-model.md`, `contracts/`

**Format**: `[ID] [P?] [Story] Description with file path`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story label (e.g., `US1`, `US2`)

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Initialize feature scaffolding per `plan.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T002 Create database migrations and RLS policies

---

## Phase 3: User Story 1 - [Title] (Priority: P1)

**Goal**: [Story goal]  
**Independent Test**: [How to verify independently]

- [ ] T003 [US1] Implement domain logic and tests

---

## Final Phase: Polish & Cross-Cutting Concerns

- [ ] T999 Verify acceptance scenarios, accessibility, and constitution compliance
